local M = {}
local engine = require("dojo.engine")
local keys = require("dojo.keys")

local api = vim.api

local function trace(...)
	if vim.env.DOJO_TEST_TRACE == "1" then
		io.stderr:write(table.concat(vim.tbl_map(tostring, { ... }), " "), "\n")
		io.stderr:flush()
	end
end

local function serializable(value)
	if type(value) == "function" then
		return "<函数>"
	end
	if type(value) ~= "table" then
		return value
	end
	local result = {}
	for k, v in pairs(value) do
		result[k] = serializable(v)
	end
	return result
end

local function wait_for(condition, timeout, message)
	assert(
		vim.wait(timeout, function()
			return not not condition()
		end, 12),
		message
	)
end

local function drive(ctx, sequence)
	local index, draining, finished, failure, queued = 0, false, false, nil, false
	local original_select = vim.ui.select

	local function finish(err)
		trace("结束", ctx.level.id, index, err or "完成", api.nvim_get_mode().mode)
		finished, failure = true, err
		vim.ui.select = original_select
		if draining then
			local mode = api.nvim_get_mode().mode:sub(1, 1)
			local cancel = ({ i = "<Esc>", t = "<C-\\><C-n>", c = "<C-c>" })[mode]
			if cancel then
				api.nvim_feedkeys(keys.expand(cancel), "n", false)
			end
		end
	end

	local function advance()
		if ctx.closed or finished then
			return
		end
		index = index + 1
		local item = sequence[index]
		if not item then
			finish()
			return
		end
		trace("步骤", ctx.level.id, index, api.nvim_get_mode().mode, vim.bo.filetype)
		local step = type(item) == "table" and item or { keys = item }
		local input = type(step.keys) == "function" and step.keys(ctx) or step.keys
		if step.prompt then
			api.nvim_create_autocmd("CmdlineEnter", {
				group = ctx.group,
				pattern = "@",
				once = true,
				callback = function()
					api.nvim_feedkeys(keys.expand(step.prompt), "t", false)
				end,
			})
		end
		if step.select then
			vim.ui.select = function(items, options, choice)
				vim.ui.select = original_select
				local selection = step.select.keys
				for i, item in ipairs(items) do
					local name = options.format_item and options.format_item(item) or tostring(item)
					if name:find(step.select.title, 1, true) then
						selection = i .. "<CR>"
						break
					end
				end
				api.nvim_feedkeys(keys.expand(selection), "t", false)
				return original_select(items, options, choice)
			end
		end
		local deadline = vim.uv.hrtime() + (step.timeout or 5000) * 1e6
		local function poll()
			if ctx.closed or finished then
				return
			end
			local ok, ready = pcall(function()
				if queued and not draining then
					return false
				end
				if step.wait and not step.wait(ctx) then
					return false
				end
				if ctx.puzzle.points and not ctx.result then
					engine.check(ctx)
				end
				return true
			end)
			if not ok then
				finish(ready)
			elseif ready then
				local advanced, err = pcall(advance)
				if not advanced then
					finish(err)
				end
			elseif vim.uv.hrtime() >= deadline then
				finish("参考步骤未完成：" .. tostring(input))
			else
				vim.defer_fn(poll, 18)
			end
		end
		vim.defer_fn(poll, 18)
		if input and input ~= "" then
			api.nvim_feedkeys(keys.expand(input), "mt", false)
			queued = true
		end
	end
	vim.schedule(function()
		local ok, err = pcall(advance)
		if not ok then
			finish(err)
		end
	end)
	local deadline = vim.uv.hrtime() + 45e9
	while not finished and vim.uv.hrtime() < deadline do
		vim.wait(50, function()
			return queued or finished
		end, 5)
		if queued and not finished then
			queued, draining = false, true
			-- 在测试主循环消费按键。事件回调只追加按键，避免重入输入循环。
			api.nvim_feedkeys("", "x!", false)
			draining = false
		end
	end
	vim.ui.select = original_select
	assert(finished, "参考解法未能结束")
	assert(not failure, failure)
end

local function trial(level, seed)
	trace("开局", level.id, seed)
	local ctx = engine.test(level, seed)
	wait_for(function()
		return ctx.started or ctx.closed
	end, 19000, "语言服务器或沙盒未在 19 秒内就绪")
	trace("就绪", level.id, seed)
	assert(not ctx.open_error, ctx.open_error)
	assert(ctx.par and ctx.par > 0, "标准杆必须大于零")
	assert(not engine.check(ctx), "起始状态已经通关")
	local sequence = type(ctx.puzzle.solution) == "string" and { ctx.puzzle.solution } or ctx.puzzle.solution
	drive(ctx, sequence)
	wait_for(function()
		assert(not ctx.test_error, ctx.test_error)
		return ctx.result or engine.check(ctx)
	end, 6500, "参考解法未能通关")
	assert(ctx.result.passed, "参考解法没有达成目标")
	assert(ctx.keys >= 1, "参考解法没有统计到实际按键")
	engine.quit()
	assert(not vim.uv.fs_stat(ctx.dir), "退出后仍有沙盒目录")
end

local function isolate_clipboard()
	local previous, registers = vim.g.clipboard, {}
	local provider = { name = "道场测试", copy = {}, paste = {}, cache_enabled = 0 }
	for _, name in ipairs({ "+", "*" }) do
		registers[name] = { {}, "v" }
		provider.copy[name] = function(lines, kind)
			registers[name] = { lines, kind }
		end
		provider.paste[name] = function()
			return registers[name]
		end
	end
	vim.g.clipboard = provider
	vim.fn["provider#clipboard#Executable"]()
	return function()
		vim.g.clipboard = previous
		vim.fn["provider#clipboard#Executable"]()
	end
end

local function run_selected(fast, selected, trials)
	local failures, passed, skipped = {}, 0, 0
	local restore_clipboard = isolate_clipboard()
	for _, id in ipairs(selected or engine.ids()) do
		local level = engine.level(id)
		if level then
			local available, reason = engine.available(level)
			local needs = level.needs or {}
			if fast and (vim.list_contains(needs, "git") or vim.list_contains(needs, "vtsls")) then
				skipped = skipped + 1
			elseif not available then
				failures[#failures + 1] = id .. " " .. reason
			else
				local distinct = {}
				for i = 1, (trials or 10) do
					local seed = 9931 * i + 20261130
					local ok, err = pcall(function()
						local a = serializable(engine.generate(level, seed))
						local b = serializable(engine.generate(level, seed))
						assert(vim.deep_equal(a, b), "同一种子的题目不同")
						for _, other in ipairs(distinct) do
							assert(not vim.deep_equal(other, a.files), "不同种子产生了相同的初始文件")
						end
						distinct[#distinct + 1] = a.files
						trial(level, seed)
					end)
					if ok then
						passed = passed + 1
					else
						local active = engine.current()
						if vim.env.DOJO_TEST_DEBUG == "1" and active then
							local check = require("dojo.check")
							io.stderr:write(
								vim.inspect({
									mode = api.nvim_get_mode().mode,
									cwd = vim.fn.getcwd(),
									buf = api.nvim_buf_get_name(0),
									lines = api.nvim_buf_get_lines(0, 0, -1, false),
								}),
								"\n"
							)
							local snacks = package.loaded.snacks
							if snacks then
								io.stderr:write(vim.inspect(snacks.notifier.get_history({ count = 4 })), "\n")
							end
							for path, target in pairs(active.puzzle.target or {}) do
								api.nvim_err_writeln(
									vim.inspect({ path = path, actual = check.text(active, path), target = target })
								)
							end
						end
						if active and active.status then
							err = tostring(err) .. "（" .. active.status .. "）"
						end
						engine.quit()
						pcall(vim.cmd, "stopinsert")
						failures[#failures + 1] = ("%s 种子 %d：%s"):format(
							id,
							seed,
							tostring(err):gsub("^.-:%d+: ", "")
						)
						-- 继续下一关，避免同一类依赖故障让无界面测试等待十次。
						break
					end
				end
			end
		end
	end
	restore_clipboard()
	for _, error_message in ipairs(failures) do
		api.nvim_err_writeln(error_message)
	end
	api.nvim_out_write(
		("Dojo 测试：%d 局通过，%d 项失败，%d 关按模式跳过。\n"):format(passed, #failures, skipped)
	)
	if #failures > 0 and #api.nvim_list_uis() == 0 then
		vim.cmd.cquit()
	end
end

function M.run(fast, selected, trials)
	if selected then
		return run_selected(fast, selected, trials)
	end
	local runnable, failures, skipped = {}, {}, 0
	for _, id in ipairs(engine.ids()) do
		local level = engine.level(id)
		if not level then
			failures[#failures + 1] = id .. " 缺少关卡定义"
		elseif
			fast and (vim.list_contains(level.needs or {}, "git") or vim.list_contains(level.needs or {}, "vtsls"))
		then
			skipped = skipped + 1
		else
			runnable[#runnable + 1] = id
		end
	end
	local passed = 0
	-- 各章插件拥有自己的进程和文件监听，测试子进程退出时会统一释放它们。
	local config = vim.env.MYVIMRC or vim.fs.joinpath(vim.fn.stdpath("config"), "init.lua")
	for first = 1, #runnable, 3 do
		local completed, jobs = {}, {}
		for _, id in ipairs(vim.list_slice(runnable, first, first + 2)) do
			local command = ("+lua require('dojo.tests').run(false,{%q})"):format(id)
			jobs[#jobs + 1] = id
			local okay, err = pcall(
				vim.system,
				{ vim.v.progpath, "--headless", "-i", "NONE", "-u", config, command, "+qa!" },
				{ timeout = 150000, text = true },
				vim.schedule_wrap(function(result)
					completed[id] = result
				end)
			)
			if not okay then
				completed[id] = { code = 1, stderr = tostring(err) }
			end
		end
		local ready = vim.wait(155000, function()
			return vim.tbl_count(completed) == #jobs
		end, 25)
		for _, id in ipairs(jobs) do
			local result = completed[id] or { code = 1, stderr = ready and "" or "测试子进程超时" }
			local output = (result.stdout or "") .. "\n" .. (result.stderr or "")
			local count = tonumber(output:match("Dojo 测试：(%d+) 局通过")) or 0
			passed = passed + count
			if result.code ~= 0 or count ~= 10 then
				local detail = output:match(vim.pesc(id) .. " 种子 [^\n\r]+")
					or output:match(vim.pesc(id) .. " 缺[^\n\r]+")
				failures[#failures + 1] = detail
					or ("%s：子进程退出码 %s，完成 %d/10 局。%s"):format(
						id,
						result.code,
						count,
						vim.trim((result.stderr or ""):sub(-550))
					)
			end
		end
	end
	for _, failure in ipairs(failures) do
		api.nvim_err_writeln(failure)
	end
	api.nvim_out_write(
		("Dojo 测试：%d 局通过，%d 项失败，%d 关按模式跳过。\n"):format(passed, #failures, skipped)
	)
	if #failures > 0 and #api.nvim_list_uis() == 0 then
		vim.cmd.cquit()
	end
end

return M
