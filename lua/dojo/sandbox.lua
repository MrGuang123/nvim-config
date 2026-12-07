local M = {}
local api, uv = vim.api, vim.uv
local root = vim.fs.joinpath(vim.fn.stdpath("cache"), "dojo", "sandbox")
local kept = vim.fs.joinpath(vim.fn.stdpath("data"), "dojo", "kept")
local pid_file = ".dojo-pid"

local function within(parent, path)
	return path == parent or vim.startswith(path, parent .. "/")
end

local function canonical(path)
	return uv.fs_realpath(path) or vim.fs.normalize(path)
end

function M.contains(dir, name)
	-- Oil 和插件历史缓冲区使用 URI，普通文件可能经过符号链接。
	if vim.startswith(name, "oil://") then
		name = name:sub(7):gsub("/$", "")
	end
	local path = canonical(name)
	return within(dir, path) or (name:match("^%w+://") and name:find(dir .. "/", 1, true) ~= nil)
end

local function relative(path)
	assert(type(path) == "string" and path ~= "" and not path:match("^[/~]"), "练习文件必须使用相对路径")
	for _, part in ipairs(vim.split(path, "/", { plain = true })) do
		assert(part ~= ".." and part ~= "." and part ~= "", "练习文件路径无效")
	end
	return path
end

function M.write(dir, path, content)
	local full = vim.fs.joinpath(dir, relative(path))
	vim.fn.mkdir(vim.fs.dirname(full), "p", 448)
	assert(
		vim.fn.writefile(vim.split(content, "\n", { plain = true }), full, "b") == 0,
		"无法写入练习文件 " .. path
	)
end

local function remove(path)
	return vim.fn.delete(path, "rf") == 0 or uv.fs_lstat(path) == nil
end

local function owner_alive(dir)
	local owner = vim.fs.joinpath(dir, pid_file)
	local stat = uv.fs_lstat(owner)
	local pid = stat and stat.type == "file" and tonumber(vim.fn.readfile(owner, "", 1)[1])
	if pid and pid > 0 and pid % 1 == 0 then
		local ok, _, code = uv.kill(pid, 0)
		return ok ~= nil or code == "EPERM"
	end
	local info = uv.fs_lstat(dir)
	-- 另一个进程可能正好刚建目录，还没有写好进程号。
	return info and os.difftime(os.time(), info.mtime.sec) < 30
end

local function disk_size(dir)
	local bytes = 0
	for name, kind in vim.fs.dir(dir) do
		local path = vim.fs.joinpath(dir, name)
		if kind == "directory" then
			bytes = bytes + disk_size(path)
		elseif kind == "file" then
			local stat = uv.fs_lstat(path)
			bytes = bytes + (stat and stat.size or 0)
		end
	end
	return bytes
end

function M.clean(all, quiet)
	local deleted, failed = 0, 0
	if uv.fs_stat(root) then
		if quiet and disk_size(root) > 200 * 1024 * 1024 then
			vim.notify(
				"Dojo：沙盒总大小超过 200 MB，可执行 :Dojo clean 清理残留。",
				vim.log.levels.WARN
			)
		end
		for name, kind in vim.fs.dir(root) do
			local dir = vim.fs.joinpath(root, name)
			if kind == "directory" and not owner_alive(dir) then
				if remove(dir) then
					deleted = deleted + 1
				else
					failed = failed + 1
				end
			end
		end
	end
	if all and uv.fs_stat(kept) and not remove(kept) then
		failed = failed + 1
	end
	if not quiet or failed > 0 then
		vim.notify(
			("Dojo：清理了 %d 个残留沙盒，%d 处清理失败。"):format(deleted, failed),
			failed > 0 and vim.log.levels.WARN or vim.log.levels.INFO
		)
	end
end

local function make_sandbox_directory(path)
	local ok, err, code = uv.fs_mkdir(path, 448)
	if code == "ENOENT" then
		make_sandbox_directory(vim.fs.dirname(path))
		ok, err, code = uv.fs_mkdir(path, 448)
	end
	-- 并行测试可能已经创建了同一个目录。
	assert(ok or (code == "EEXIST" and vim.fn.isdirectory(path) == 1), err)
end

function M.create(ctx)
	make_sandbox_directory(root)
	local dir, err = uv.fs_mkdtemp(vim.fs.joinpath(root, ctx.level.id .. "-XXXXXX"))
	assert(dir, "无法创建练习目录。" .. (err or ""))
	ctx.dir = canonical(dir)
	M.write(ctx.dir, pid_file, tostring(uv.os_getpid()) .. "\n")
	for name, contents in pairs(ctx.puzzle.files) do
		M.write(ctx.dir, name, contents)
	end
end

local function snapshot()
	local saved = {
		tab = api.nvim_get_current_tabpage(),
		win = api.nvim_get_current_win(),
		regs = {},
		shada = vim.o.shada,
		oldfiles = vim.deepcopy(vim.v.oldfiles),
		buffers = {},
	}
	for _, buf in ipairs(api.nvim_list_bufs()) do
		saved.buffers[buf] = true
	end
	for name in ('0123456789abcdefghijklmnopqrstuvwxyz-+*"/='):gmatch(".") do
		saved.regs[name] = vim.fn.getreginfo(name)
	end
	return saved
end

local function restore_registers(saved)
	for name, info in pairs(saved.regs) do
		if name ~= '"' then
			local value = info.regcontents and vim.tbl_extend("force", info, { isunnamed = false }) or {}
			pcall(vim.fn.setreg, name, value.regcontents and value or {})
		end
	end
	if saved.regs['"'].points_to then
		pcall(vim.fn.setreg, '"', { points_to = saved.regs['"'].points_to })
	end
end

local function protect_buffer(ctx, buf)
	if not api.nvim_buf_is_valid(buf) or ctx.saved.buffers[buf] then
		return
	end
	local name = api.nvim_buf_get_name(buf)
	if M.contains(ctx.dir, name) then
		ctx.buffers[buf] = true
		vim.bo[buf].swapfile = false
		vim.bo[buf].undofile = false
		if not ctx.test and not vim.b[buf].dojo_guide_map then
			vim.b[buf].dojo_guide_map = true
			vim.keymap.set("n", "<leader>?", function()
				require("dojo.engine").toggle_guide()
			end, { buffer = buf, desc = "显隐 Dojo 参考面板" })
		end
		if ctx.on_buffer then
			ctx.on_buffer(buf)
		end
	elseif (vim.bo[buf].buftype ~= "" or name == "") and ctx.tabs[api.nvim_get_current_tabpage()] then
		ctx.buffers[buf] = true
	end
end

local function protect_codediff(ctx)
	local previous = ctx.on_buffer
	local actions = {
		{
			"<leader>dv",
			{},
			function()
				require("mini.diff").toggle_overlay()
			end,
		},
		{
			"<leader>dh",
			{ "history", "%" },
			function()
				package.loaded.snacks.picker.git_log_file()
			end,
		},
		{
			"<leader>dH",
			{ "history" },
			function()
				package.loaded.snacks.picker.git_log()
			end,
		},
	}
	ctx.on_buffer = function(buf)
		if previous then
			previous(buf)
		end
		if vim.b[buf].dojo_codediff then
			return
		end
		vim.b[buf].dojo_codediff = true
		for _, action in ipairs(actions) do
			local configured = vim.fn.maparg(action[1], "n", false, true)
			if configured.rhs and configured.rhs:find("CodeDiff", 1, true) then
				vim.keymap.set("n", action[1], function()
					-- CodeDiff 已安装，但缺库时默认联网下载。仅约束本次沙盒调用。
					local old = vim.env.VSCODE_DIFF_NO_AUTO_INSTALL
					vim.env.VSCODE_DIFF_NO_AUTO_INSTALL = "1"
					local ok = pcall(api.nvim_cmd, { cmd = "CodeDiff", args = action[2] }, {})
					vim.env.VSCODE_DIFF_NO_AUTO_INSTALL = old
					if not ok then
						vim.notify("Dojo：CodeDiff 原生库不可用，已切到现有的差异或历史视图。")
						pcall(action[3])
					end
				end, { buffer = buf, desc = configured.desc })
			end
		end
	end
end

function M.open(ctx)
	ctx.saved = snapshot()
	ctx.tabs, ctx.buffers = {}, {}
	-- v:oldfiles 本身不控制下次 ShaDa 写入，所以也排除沙盒路径的文件标记。
	vim.opt.shada:append("r" .. ctx.dir)
	api.nvim_create_autocmd({ "BufReadPre", "BufNewFile", "BufEnter" }, {
		group = ctx.group,
		callback = function(event)
			protect_buffer(ctx, event.buf)
		end,
	})
	local from_game = false
	api.nvim_create_autocmd("TabLeave", {
		group = ctx.group,
		callback = function()
			from_game = ctx.tabs[api.nvim_get_current_tabpage()] == true
		end,
	})
	api.nvim_create_autocmd("TabNewEntered", {
		group = ctx.group,
		callback = function()
			local tab = api.nvim_get_current_tabpage()
			if from_game or not ctx.tab then
				ctx.tabs[tab] = true
				vim.cmd.tcd(vim.fn.fnameescape(ctx.dir))
				protect_buffer(ctx, api.nvim_get_current_buf())
			end
		end,
	})
	vim.cmd.tabnew()
	ctx.tab = api.nvim_get_current_tabpage()
	ctx.tabs[ctx.tab] = true
	vim.cmd.tcd(vim.fn.fnameescape(ctx.dir))
	if vim.list_contains(ctx.level.needs or {}, "lazygit") then
		local map = vim.fn.maparg(";g", "n", false, true)
		local configured = map.callback
		local prior = ctx.on_buffer
		ctx.on_buffer = function(buf)
			if prior then
				prior(buf)
			end
			if type(configured) ~= "function" or vim.b[buf].dojo_lazygit then
				return
			end
			vim.b[buf].dojo_lazygit = true
			vim.keymap.set("n", ";g", function()
				local snacks = package.loaded.snacks
				local options = snacks and snacks.config.lazygit
				if not options then
					return configured()
				end
				local before = { args = options.args, configure = options.configure }
				local dir = vim.fs.joinpath(ctx.dir, ".dojo-lazygit")
				vim.fn.mkdir(dir, "p", 448)
				M.write(
					dir,
					"config.yml",
					"git:\n  autoFetch: false\nupdate:\n  method: never\ndisableStartupPopups: true\n"
				)
				options.configure, options.args = false, { "--use-config-dir", dir }
				local ok = pcall(configured)
				options.configure, options.args = before.configure, before.args
				if not ok then
					vim.notify(
						"Dojo：无法打开 Lazygit，请检查可执行文件和沙盒权限。",
						vim.log.levels.WARN
					)
				end
			end, { buffer = buf, desc = map.desc })
		end
	end
	if ctx.level.chapter == 7 then
		protect_codediff(ctx)
	end
	local start = vim.fs.joinpath(ctx.dir, ctx.puzzle.open)
	vim.cmd.edit(vim.fn.fnameescape(start))
	ctx.buf = api.nvim_get_current_buf()
	ctx.win = api.nvim_get_current_win()
	protect_buffer(ctx, ctx.buf)
	api.nvim_win_set_cursor(ctx.win, ctx.puzzle.cursor or { 1, 0 })
	if ctx.puzzle.setup then
		ctx.puzzle.setup(ctx)
	end
end

function M.filter_oldfiles()
	local dirs = canonical(root)
	vim.v.oldfiles = vim.tbl_filter(function(path)
		return not within(dirs, canonical(path))
	end, vim.v.oldfiles)
end

function M.close(ctx, leaving)
	if ctx.saved then
		-- 先停掉工作区客户端，避免异步响应在已删除的题目上继续写。
		for _, client in ipairs(vim.lsp.get_clients()) do
			if client.root_dir and M.contains(ctx.dir, client.root_dir) then
				client:stop(true)
			end
		end
		local gitsigns = package.loaded.gitsigns
		if gitsigns and gitsigns.detach then
			for _, buf in ipairs(api.nvim_list_bufs()) do
				if not ctx.saved.buffers[buf] and (ctx.buffers[buf] or M.contains(ctx.dir, api.nvim_buf_get_name(buf))) then
					pcall(gitsigns.detach, buf)
				end
			end
		end
		for tab in pairs(ctx.tabs) do
			if api.nvim_tabpage_is_valid(tab) then
				pcall(vim.cmd, api.nvim_tabpage_get_number(tab) .. "tabclose!")
			end
		end
		for _, buf in ipairs(api.nvim_list_bufs()) do
			if not ctx.saved.buffers[buf] and (ctx.buffers[buf] or M.contains(ctx.dir, api.nvim_buf_get_name(buf))) then
				pcall(api.nvim_buf_delete, buf, { force = true })
			end
		end
		if api.nvim_win_is_valid(ctx.saved.win) then
			api.nvim_set_current_win(ctx.saved.win)
		elseif api.nvim_tabpage_is_valid(ctx.saved.tab) then
			api.nvim_set_current_tabpage(ctx.saved.tab)
		end
		restore_registers(ctx.saved)
		vim.o.shada = ctx.saved.shada
		vim.v.oldfiles = ctx.saved.oldfiles
	end
	if not leaving and ctx.puzzle and ctx.puzzle.git and package.loaded.gitsigns then
		vim.wait(300, function()
			return false
		end, 25)
	end
	if ctx.dir and not remove(ctx.dir) then
		vim.notify("Dojo：沙盒清理失败。检查目录权限后执行 :Dojo clean。", vim.log.levels.WARN)
	end
end

local function copy_tree(source, target)
	vim.fn.mkdir(target, "p", 448)
	for name, kind in vim.fs.dir(source) do
		if not vim.startswith(name, ".dojo-") and name ~= ".git" then
			local from = vim.fs.joinpath(source, name)
			local to = vim.fs.joinpath(target, name)
			if kind == "directory" then
				copy_tree(from, to)
			elseif kind == "file" then
				local copied, err = uv.fs_copyfile(from, to)
				assert(copied, "无法复制练习文件。" .. (err or ""))
			end
		end
	end
end

function M.keep(ctx)
	local stem = ("%s-%s-%.0f"):format(os.date("%Y-%m-%d"), ctx.level.id, ctx.seed)
	local target = vim.fs.joinpath(kept, stem)
	local suffix = 1
	while uv.fs_stat(target) do
		suffix = suffix + 1
		target = vim.fs.joinpath(kept, stem .. "-" .. suffix)
	end
	local ok, err = pcall(function()
		copy_tree(ctx.dir, target)
		for buf in pairs(ctx.buffers) do
			if api.nvim_buf_is_loaded(buf) and vim.bo[buf].buftype == "" then
				local path = vim.fs.relpath(ctx.dir, api.nvim_buf_get_name(buf))
				if path and path ~= "." and vim.bo[buf].modified then
					local text = table.concat(api.nvim_buf_get_lines(buf, 0, -1, false), "\n")
					M.write(target, path, text .. (vim.bo[buf].endofline and "\n" or ""))
				end
			end
		end
		M.write(
			target,
			"DOJO.txt",
			("关卡：%s\n种子：%.0f\n日期：%s\n得分：%s\n"):format(
				ctx.level.id,
				ctx.seed,
				os.date("%Y-%m-%d"),
				ctx.result and ctx.result.score or "未结算"
			)
		)
	end)
	if not ok then
		remove(target)
		error(err)
	end
	local dirs = {}
	for name, kind in vim.fs.dir(kept) do
		if kind == "directory" then
			local dir = vim.fs.joinpath(kept, name)
			local stat = uv.fs_lstat(dir)
			if stat then
				table.insert(dirs, { path = dir, time = stat.mtime.sec, ns = stat.mtime.nsec })
			end
		end
	end
	table.sort(dirs, function(a, b)
		return a.time > b.time or (a.time == b.time and a.ns > b.ns)
	end)
	for i = require("dojo.store").settings().keep_limit + 1, #dirs do
		remove(dirs[i].path)
	end
	return target
end

function M.git(ctx, spec, complete)
	local function command(args, callback, env)
		if ctx.closed then
			return
		end
		local argv = vim.list_extend({ "git", "-c", "commit.gpgsign=false", "-c", "core.autocrlf=false" }, args)
		local process
		process = vim.system(
			argv,
			{ cwd = ctx.dir, text = true, timeout = 8000, env = env },
			vim.schedule_wrap(function(result)
				ctx.processes[process] = nil
				if ctx.closed then
					return
				end
				if result.code == 0 then
					callback()
				else
					complete("无法生成 Git 历史。请检查 Git 和沙盒目录权限。")
				end
			end)
		)
		ctx.processes[process] = process
	end
	local function history(index)
		local entry = spec.history[index]
		if not entry then
			command({ "update-ref", "refs/remotes/origin/main", "HEAD" }, function()
				for path, contents in pairs(spec.work or {}) do
					M.write(ctx.dir, path, contents)
				end
				complete()
			end)
			return
		end
		if entry.files then
			for path, contents in pairs(entry.files) do
				M.write(ctx.dir, path, contents)
			end
		end
		M.write(ctx.dir, "HISTORY.txt", entry.subject .. "\n")
		command({ "add", "-A", "--", "." }, function()
			command({ "commit", "--quiet", "--allow-empty", "-m", entry.subject }, function()
				history(index + 1)
			end, {
				GIT_AUTHOR_NAME = entry.author,
				GIT_AUTHOR_EMAIL = "dojo@example.invalid",
				GIT_AUTHOR_DATE = entry.date,
				GIT_COMMITTER_DATE = entry.date,
			})
		end)
	end
	command({ "init", "--quiet", "--template=", "-b", "main" }, function()
		M.write(ctx.dir, ".git/info/exclude", ".dojo-*\n")
		command({ "config", "--local", "user.name", "Dojo" }, function()
			command({ "config", "--local", "user.email", "dojo@example.invalid" }, function()
				command({ "config", "--local", "core.hooksPath", ".git/dojo-hooks" }, function()
					command({ "config", "--local", "commit.gpgsign", "false" }, function()
						command(
							{ "remote", "add", "origin", "https://github.com/dojo-practice/" .. spec.remote .. ".git" },
							function()
								history(1)
							end
						)
					end)
				end)
			end)
		end)
	end)
end

return M
