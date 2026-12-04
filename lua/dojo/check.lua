local M = {}
local api = vim.api

function M.buffer(ctx, path)
	return vim.fn.bufnr(vim.fs.joinpath(ctx.dir, path), false)
end

function M.text(ctx, path, disk)
	local full = vim.fs.joinpath(ctx.dir, path)
	local buf = M.buffer(ctx, path)
	if not disk and buf > 0 and api.nvim_buf_is_loaded(buf) then
		local lines = api.nvim_buf_get_lines(buf, 0, -1, false)
		return table.concat(lines, "\n") .. (vim.bo[buf].endofline and "\n" or "")
	end
	if vim.fn.filereadable(full) == 1 then
		return table.concat(vim.fn.readfile(full, "b"), "\n")
	end
end

function M.file_equals(ctx, path, disk)
	if M.text(ctx, path, disk) == ctx.puzzle.target[path] then
		return true
	end
	return false, path .. " 的内容还未达到目标"
end

function M.files(ctx, disk)
	for _, path in ipairs(vim.tbl_keys(ctx.puzzle.target)) do
		local ok, message = M.file_equals(ctx, path, disk)
		if not ok then
			return false, message
		end
	end
	return true
end

function M.cursor_at(ctx, row, col)
	local actual = api.nvim_win_get_cursor(0)
	if actual[1] == row and (col == nil or actual[2] == col) then
		return true
	end
	return false, "光标还没到目标位置"
end

function M.mark_at(_, name, row, col)
	local actual = api.nvim_buf_get_mark(0, name)
	if actual[1] == row and (col == nil or actual[2] == col) then
		return true
	end
	return false, "标记 " .. name .. " 还没设在目标位置"
end

function M.current_file(ctx, path)
	local current = api.nvim_buf_get_name(0)
	local target = vim.fs.joinpath(ctx.dir, path)
	return current == target, "请打开目标文件 " .. path
end

function M.register(_, name, text)
	return vim.fn.getreg(name) == text, "寄存器 " .. name .. " 尚未保存所需内容"
end

function M.diagnostics(ctx, max)
	if not ctx.started or not ctx.lsp_ready then
		return false, "正在等待语言服务器"
	end
	local errors = 0
	for buf in pairs(ctx.buffers) do
		if
			api.nvim_buf_is_valid(buf)
			and api.nvim_buf_get_name(buf) ~= vim.fs.joinpath(ctx.dir, ctx.puzzle.probe or "")
		then
			errors = errors + (vim.diagnostic.count(buf)[vim.diagnostic.severity.ERROR] or 0)
		end
	end
	return errors <= max, ("还有 %d 条错误诊断"):format(errors)
end

function M.points(ctx)
	local step = (ctx.step or 0) + 1
	local point = ctx.puzzle.points[step]
	while point do
		local file_ok = not point.file or M.current_file(ctx, point.file)
		local pos_ok
		if point.mark then
			pos_ok = M.mark_at(ctx, point.mark, point.row, point.col)
		else
			pos_ok = not point.row or M.cursor_at(ctx, point.row, point.col)
		end
		if not (file_ok and pos_ok) then
			break
		end
		ctx.step = step
		if step == #ctx.puzzle.points then
			return true
		end
		step = step + 1
		point = ctx.puzzle.points[step]
	end
	if not point then
		return true
	end
	return false, point.goal
end

local function layout_node(ctx, item)
	if item[1] == "leaf" then
		local name = api.nvim_buf_get_name(api.nvim_win_get_buf(item[2]))
		return vim.fs.relpath(ctx.dir, name) or name
	end
	return { item[1], vim.tbl_map(function(child)
		return layout_node(ctx, child)
	end, item[2]) }
end

function M.layout(ctx, shape)
	return vim.deep_equal(layout_node(ctx, vim.fn.winlayout()), shape),
		"分屏方向、顺序或文件还不符合目标"
end

function M.tabs(ctx, expected)
	local actual = {}
	for _, tab in ipairs(api.nvim_list_tabpages()) do
		if ctx.tabs[tab] then
			local win = api.nvim_tabpage_get_win(tab)
			local name = api.nvim_buf_get_name(api.nvim_win_get_buf(win))
			actual[#actual + 1] = vim.fs.relpath(ctx.dir, name) or name
		end
	end
	return vim.deep_equal(actual, expected), "练习标签页的数量或文件还不符合目标"
end

function M.fs_tree(ctx, expected)
	local actual = {}
	for path, kind in vim.fs.dir(ctx.dir, { depth = 8 }) do
		if not vim.startswith(path, ".dojo-") then
			actual[#actual + 1] = path .. (kind == "directory" and "/" or "")
		end
	end
	table.sort(actual)
	local sorted = vim.deepcopy(expected)
	table.sort(sorted)
	return vim.deep_equal(actual, sorted), "沙盒文件树还不符合目标"
end

function M.command(ctx, argv, opts)
	opts = opts or {}
	ctx.commands = ctx.commands or {}
	local key = opts.key or table.concat(argv, "\0")
	local entry = ctx.commands[key]
	local now = vim.uv.hrtime()
	if not entry or (not entry.running and not opts.once and (now - entry.time) / 1e6 >= (opts.refresh or 700)) then
		entry = { running = true, time = now, result = entry and entry.result }
		ctx.commands[key] = entry
		local process
		process = vim.system(
			argv,
			{ cwd = ctx.dir, timeout = opts.timeout or 8000, text = true, env = opts.env },
			vim.schedule_wrap(function(result)
				ctx.processes[process] = nil
				if ctx.closed then
					return
				end
				entry.running, entry.result, entry.time = false, result, vim.uv.hrtime()
				if ctx.schedule then
					ctx.schedule()
				end
			end)
		)
		ctx.processes[process] = process
	end
	local result = entry.result
	if result then
		return result.stdout, result.code, result.stderr
	end
end

function M.command_ok(ctx, argv)
	local _, code = M.command(ctx, argv)
	return code == 0, code == nil and "正在运行项目检查" or "项目检查未通过"
end

function M.git_file(ctx, path, stage)
	local output, code = M.command(ctx, { "git", "show", (stage or "") .. ":" .. path })
	if code == 0 then
		return output
	end
end

function M.git_staged(ctx, files)
	local paths, code = M.command(ctx, { "git", "diff", "--cached", "--name-only" })
	if code == nil then
		return false, "正在检查暂存区"
	end
	local expected = vim.tbl_keys(files)
	table.sort(expected)
	if paths ~= table.concat(expected, "\n") .. "\n" then
		return false, "暂存区文件不符合目标"
	end
	for _, path in ipairs(expected) do
		if M.git_file(ctx, path) ~= files[path] then
			return false, path .. " 的暂存改动还不符合目标"
		end
	end
	return true
end

function M.git_log(ctx, subjects, changes)
	for i, subject in ipairs(subjects) do
		local rev = "HEAD~" .. (i - 1)
		local info, code = M.command(ctx, { "git", "show", "-s", "--format=%s", rev })
		if code == nil then
			return false, "正在检查提交"
		end
		if vim.trim(info or "") ~= subject then
			return false, "提交信息或顺序不符合要求"
		end
		if changes and changes[i] then
			local paths = M.command(ctx, { "git", "diff-tree", "--no-commit-id", "--name-only", "-r", rev })
			local expected = vim.tbl_keys(changes[i])
			table.sort(expected)
			if paths ~= table.concat(expected, "\n") .. "\n" then
				return false, "提交包含的文件不匹配"
			end
			for _, path in ipairs(expected) do
				if M.git_file(ctx, path, rev) ~= changes[i][path] then
					return false, "提交中的内容不匹配"
				end
			end
		end
	end
	return true
end

function M.keymap(_, mode, lhs)
	return not vim.tbl_isempty(vim.fn.maparg(lhs, mode, false, true)), "指定映射尚未注册"
end

function M.forge(ctx, spec)
	local code = M.text(ctx, "forge.lua")
	if not code or code == ctx.puzzle.files["forge.lua"] or not loadstring(code) then
		return false, "forge.lua 还没有可验证的 Lua 实现"
	end
	local digest = vim.fn.sha256(code)
	if ctx.forge_running and ctx.forge_running ~= digest then
		local entry = ctx.commands and ctx.commands[ctx.forge_running]
		if entry and entry.running then
			return false, "正在验证上一版实现"
		end
		if entry then
			ctx.commands[ctx.forge_running] = nil
		end
	end
	local sandbox = require("dojo.sandbox")
	local probe = [[
local function run()
	local api = vim.api
	local lhs = %s
	local prior = lhs and vim.fn.maparg(lhs, "n", false, true) or nil
	local function load()
		local implementation = assert(loadfile(".dojo-candidate.lua"))
		return implementation()
	end
	local candidate = load()
	%s
end
local ok, err = pcall(run)
if not ok then io.stderr:write(tostring(err), "\n"); vim.cmd("cquit 9") end
]]
	if ctx.forge_running ~= digest then
		sandbox.write(ctx.dir, ".dojo-candidate.lua", code)
		sandbox.write(
			ctx.dir,
			".dojo-probe.lua",
			probe:format(spec.lhs and string.format("%q", spec.lhs) or "nil", spec.verify)
		)
		ctx.forge_running = digest
	end
	local config = vim.env.MYVIMRC or vim.fs.joinpath(vim.fn.stdpath("config"), "init.lua")
	local _, status, diagnostic = M.command(
		ctx,
		{ vim.v.progpath, "--headless", "-n", "-i", "NONE", "-u", config, "-l", ".dojo-probe.lua" },
		{
			key = digest,
			once = true,
			timeout = 14000,
			env = {
				XDG_STATE_HOME = vim.fs.joinpath(ctx.dir, ".dojo-state"),
				XDG_CACHE_HOME = vim.fs.joinpath(ctx.dir, ".dojo-cache"),
				NVIM_LOG_FILE = vim.fs.joinpath(ctx.dir, ".dojo-child.log"),
			},
		}
	)
	if ctx.test and vim.env.DOJO_TEST_DEBUG == "1" and status and status ~= 0 then
		ctx.test_error = diagnostic
	end
	return status == 0,
		status and "子进程中的行为检查未通过，请检查题目要求" or "正在验证 forge.lua"
end

return M
