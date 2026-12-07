local M = {}
local api, uv = vim.api, vim.uv
local rng = require("dojo.rng")
local store = require("dojo.store")
local sandbox = require("dojo.sandbox")
local keys = require("dojo.keys")
local hud = require("dojo.hud")
local active, initialized
local chapters = {
	{ "motion", "移动", 5 },
	{ "edit", "编辑语法", 5 },
	{ "registers", "寄存器", 5 },
	{ "windows", "窗口、缓冲区与标签页", 4 },
	{ "navigate", "项目导航", 5 },
	{ "lsp", "代码智能", 7 },
	{ "git", "Git 工作流", 5 },
	{ "forge", "锻造配置", 5 },
}
M.chapters = chapters

local function notify(message, level)
	vim.notify("Dojo：" .. message, level)
end

function M.setup()
	if not initialized then
		initialized = true
		sandbox.clean(false, true)
		sandbox.filter_oldfiles()
	end
end

function M.current()
	return active
end

function M.ids(chapter)
	local ids = {}
	for n, spec in ipairs(chapters) do
		if not chapter or n == chapter then
			for i = 1, spec[3] do
				ids[#ids + 1] = n .. "-" .. i
			end
			ids[#ids + 1] = n .. "-B"
		end
	end
	return ids
end

function M.chapter(number)
	local item = chapters[number]
	if item then
		return require("dojo.levels." .. item[1])
	end
end

function M.level(id)
	local number = id and tonumber(id:match("^(%d+)%-"))
	local chapter = number and M.chapter(number)
	for _, level in ipairs(chapter and chapter.levels or {}) do
		if level.id == id then
			level.chapter = number
			return level
		end
	end
end

function M.unlocked(id, data)
	data = data or store.load()
	local n, index = id:match("^(%d+)%-(%w+)$")
	n = tonumber(n)
	if not n or not chapters[n] then
		return false, "找不到这一关"
	end
	if n == 8 then
		for i = 1, 7 do
			if (data.levels[i .. "-B"] or {}).stars == nil then
				return false, "需通过前七章的所有 Boss 关"
			end
		end
	elseif
		n > 1
		and not (data.levels[(n - 1) .. "-B"] or {}).stars
		and not (data.chapters[chapters[n][1]] or {}).unlocked
	then
		return false, "需先通过上一章 Boss 或跳级测试"
	end
	if index == "B" then
		local stars = 0
		for i = 1, chapters[n][3] do
			if ((data.levels[n .. "-" .. i] or {}).stars or 0) >= 2 then
				stars = stars + 1
			end
		end
		if stars < math.ceil(chapters[n][3] / 2) then
			return false, "需本章至少一半普通关达到两星"
		end
	end
	return true
end

function M.available(level)
	for _, executable in ipairs(level.needs or {}) do
		if vim.fn.executable(executable) == 0 then
			return false, "缺少依赖 " .. executable
		end
	end
	for _, map in ipairs(level.requires or {}) do
		local actual = vim.fn.maparg(map[2], map[1], false, true)
		if vim.tbl_isempty(actual) or (map.rhs and actual.rhs ~= map.rhs) or (map.desc and actual.desc ~= map.desc) then
			return false, "需要更新快捷键 " .. map[2]
		end
	end
	return true
end

local function close_timer(timer)
	if timer and not timer:is_closing() then
		timer:stop()
		timer:close()
	end
end

local function safely(message, callback, ...)
	local ok, value = pcall(callback, ...)
	if not ok then
		notify(message, vim.log.levels.ERROR)
	end
	return ok, value
end

local function teardown(ctx, leaving)
	if active == ctx then
		active = nil
	end
	ctx.closed = true
	close_timer(ctx.timer)
	close_timer(ctx.debounce)
	if ctx.group then
		pcall(api.nvim_del_augroup_by_id, ctx.group)
	end
	for _, process in pairs(ctx.processes or {}) do
		pcall(function()
			process:kill(15)
		end)
	end
	hud.hide(ctx)
	keys.stop(ctx)
	sandbox.close(ctx, leaving)
end

local function result_for(ctx, passed, reason)
	local ms = ctx.started and (uv.hrtime() - ctx.started) / 1e6 or 0
	local seconds = ms / 1000
	local medals = ctx.level.medals or { gold = 20, silver = 45, bronze = 90 }
	local medal = seconds <= medals.gold and "gold"
		or seconds <= medals.silver and "silver"
		or seconds <= medals.bronze and "bronze"
		or nil
	local stars = passed and 1 or 0
	local hints = ctx.hints or 0
	local habits = ctx.level.chapter == 8 and 0 or ctx.bad
	if passed then
		local par = ctx.keys <= ctx.par
		local near = ctx.keys <= math.floor(ctx.par * 1.5)
		if ctx.level.scoring == "time" then
			par, near = medal == "gold", medal == "gold" or medal == "silver"
		end
		if ctx.level.chapter == 8 then
			par, near = true, true
		end
		if near and hints <= 1 then
			stars = 2
		end
		if par and hints == 0 and habits == 0 then
			stars = 3
		end
	end
	local multiplier = ctx.puzzle.multiplier or 1
	if ctx.rules then
		multiplier = require("dojo.modifiers").multiplier(ctx.rules)
	end
	local time_factor = ({ gold = 1, silver = 0.9, bronze = 0.75 })[medal] or 0.6
	local key_factor = math.min(1, ctx.par / math.max(1, ctx.keys))
	if ctx.level.scoring == "time" or ctx.level.chapter == 8 then
		key_factor = 1
	end
	if ctx.level.chapter == 8 then
		time_factor = 1
	end
	return {
		passed = passed,
		stars = stars,
		seconds = seconds,
		medal = passed and medal or nil,
		multiplier = multiplier,
		score = passed and math.max(
			0,
			math.floor(1000 * key_factor * time_factor * multiplier - hints * 100 - habits * 25 + 0.5)
		) or 0,
		reason = reason,
	}
end

local function record(ctx)
	local result = ctx.result
	local data = store.load()
	local id = ctx.level.id
	local entry = data.levels[id] or { plays = 0, seeds = {}, modifiers_cleared = {} }
	entry.last_played = store.date()
	if result.passed then
		result.record = not entry.best_keys
			or ctx.keys < entry.best_keys
			or result.seconds < (entry.best_time or math.huge)
			or result.stars > (entry.stars or 0)
		entry.stars = math.max(entry.stars or 0, result.stars)
		entry.best_keys = math.min(entry.best_keys or math.huge, ctx.keys)
		entry.best_time = math.min(entry.best_time or math.huge, result.seconds)
		entry.plays = (entry.plays or 0) + 1
		entry.seeds = entry.seeds or {}
		if #entry.seeds < 10 and not vim.list_contains(entry.seeds, ctx.seed) then
			entry.seeds[#entry.seeds + 1] = ctx.seed
		end
		if result.record and result.medal then
			local rank = { gold = 3, silver = 2, bronze = 1 }
			if not entry.medal or rank[result.medal] > (rank[entry.medal] or 0) then
				entry.medal = result.medal
			end
		end
		entry.modifiers_cleared = entry.modifiers_cleared or {}
		for rule in pairs(ctx.rules or {}) do
			if not vim.list_contains(entry.modifiers_cleared, rule) then
				entry.modifiers_cleared[#entry.modifiers_cleared + 1] = rule
			end
		end
		if id:sub(-1) == "B" then
			data.chapters[chapters[ctx.level.chapter][1]] = { unlocked = true, boss_cleared = true }
		end
	end
	data.levels[id] = entry
	require("dojo.review").schedule(entry, result.stars)
	if ctx.flow and ctx.flow.record then
		ctx.flow.record(ctx, data)
	end
	require("dojo.achievements").game(ctx, data)
	store.save(data)
end

local function settlement(ctx)
	local actions = {
		{
			"查看参考解法和按键对比",
			function()
				hud.compare(ctx)
			end,
		},
		{ "另存这一局", M.keep },
	}
	if ctx.flow then
		actions[#actions + 1] = {
			ctx.flow.label or "继续",
			function()
				teardown(ctx)
				ctx.flow.next(ctx)
			end,
		}
	else
		actions[#actions + 1] = {
			"再来一局（新种子）",
			function()
				M.play(ctx.level.id, nil, ctx.rules)
			end,
		}
		actions[#actions + 1] = { "重玩同一题", M.restart }
		local ids = M.ids()
		for i, id in ipairs(ids) do
			if id == ctx.level.id and ids[i + 1] and M.unlocked(ids[i + 1]) then
				local next_id = ids[i + 1]
				actions[#actions + 1] = {
					"下一关 · " .. next_id,
					function()
						M.play(next_id)
					end,
				}
				break
			end
		end
		local data = store.load()
		if ((data.levels[ctx.level.id] or {}).stars or 0) == 3 then
			actions[#actions + 1] = {
				"添加词缀重玩",
				function()
					require("dojo.modifiers").choose(ctx.level.id)
				end,
			}
		end
		actions[#actions + 1] = {
			"返回本章关卡列表",
			function()
				local chapter = ctx.level.chapter
				teardown(ctx)
				if chapter then
					require("dojo.menu").chapter(chapter)
				else
					require("dojo.menu").open()
				end
			end,
		}
	end
	if ctx.level.id == "8-B" and ctx.result.passed then
		actions[#actions + 1] = {
			"复制 forge.lua",
			function()
				local code = require("dojo.check").text(ctx, "forge.lua")
				if code then
					M.quit()
					-- 先恢复本局现场，再执行玩家明确选择的导出。
					vim.fn.setreg("+", code)
					notify("已退出道场并复制锻造代码")
				end
			end,
		}
		actions[#actions + 1] = {
			"确认已迁入个人配置",
			function()
				require("dojo.achievements").forge()
			end,
		}
	end
	actions[#actions + 1] = { "退出道场", M.quit }
	hud.settlement(ctx, actions)
end

local function finish(ctx, passed, reason)
	if ctx.result or ctx.closed then
		return
	end
	ctx.result = result_for(ctx, passed, reason)
	keys.stop(ctx)
	if ctx.test then
		return
	end
	safely("未能保存本局成绩，请检查状态目录权限。", record, ctx)
	settlement(ctx)
end

function M.check(ctx)
	if ctx.closed or ctx.result or not ctx.started or not (ctx.tabs or {})[api.nvim_get_current_tabpage()] then
		return false
	end
	if ctx.rules then
		local reason = require("dojo.modifiers").failure(ctx)
		if reason then
			finish(ctx, false, reason)
			return false
		end
	end
	local ok, passed, status = pcall(ctx.level.check, ctx)
	if not ok then
		ctx.status = "检查题目失败。可重开本关或检查依赖。"
		if ctx.test then
			ctx.test_error = passed
		end
		return false
	end
	ctx.status = status
	if passed then
		finish(ctx, true)
		return true
	end
	return false
end

local function schedule(ctx)
	if ctx.closed or ctx.result or ctx.test then
		return
	end
	close_timer(ctx.debounce)
	ctx.debounce = vim.defer_fn(function()
		M.check(ctx)
		hud.draw(ctx)
	end, ctx.settings.debounce)
end

local function start_clock(ctx)
	ctx.started = ctx.started or uv.hrtime()
	ctx.status = nil
	if ctx.puzzle.mark then
		ctx.puzzle.mark(ctx)
	end
end

local function listen(ctx)
	local function events(event, callback)
		api.nvim_create_autocmd(event, { group = ctx.group, callback = callback })
	end
	local watch = {
		"TextChanged",
		"TextChangedI",
		"TextChangedP",
		"CursorMoved",
		"CursorMovedI",
		"BufEnter",
		"BufWritePost",
		"WinEnter",
		"TabEnter",
		"TermClose",
		"DirChanged",
	}
	if vim.fn.exists("##MarkSet") == 1 then
		watch[#watch + 1] = "MarkSet"
	end
	events(watch, function(event)
		if ctx.tabs and ctx.tabs[api.nvim_get_current_tabpage()] then
			if
				event.event ~= "BufEnter"
				and (event.event:find("TextChanged", 1, true) or event.event == "CursorMovedI")
			then
				keys.edit(ctx, event)
			end
			schedule(ctx)
		end
	end)
	events({ "LspAttach", "DiagnosticChanged" }, function(event)
		if ctx.puzzle.lsp and ctx.dir and sandbox.contains(ctx.dir, api.nvim_buf_get_name(event.buf)) then
			local client = vim.lsp.get_clients({ bufnr = event.buf, name = ctx.puzzle.lsp })[1]
			if client and event.event == "DiagnosticChanged" then
				ctx.lsp_ready = true
				if not ctx.started then
					start_clock(ctx)
				end
			end
			schedule(ctx)
		end
	end)
	events("ModeChanged", function()
		if ctx.tabs and ctx.tabs[api.nvim_get_current_tabpage()] then
			local mode = api.nvim_get_mode().mode
			if mode:sub(1, 1) == "i" then
				ctx.insert_started = uv.hrtime()
			elseif ctx.insert_started then
				if ctx.rules and ctx.rules["short-insert"] and (uv.hrtime() - ctx.insert_started) / 1e9 > 3 then
					vim.schedule(function()
						finish(ctx, false, "插入模式超过三秒")
					end)
				end
				ctx.insert_started = nil
			end
			schedule(ctx)
		end
	end)
	events("TabClosed", function()
		vim.schedule(function()
			if active == ctx and ctx.tab and not api.nvim_tabpage_is_valid(ctx.tab) then
				M.quit()
			end
		end)
	end)
	events("VimLeavePre", function()
		M.quit(true)
	end)
end

function M.generate(level, seed)
	local puzzle = level.generate(rng.new(seed))
	assert(puzzle.files and puzzle.files[puzzle.open] and puzzle.goal and puzzle.solution, "题目数据不完整")
	return puzzle
end

local function open_round(ctx)
	if ctx.closed then
		return
	end
	sandbox.open(ctx)
	keys.start(ctx)
	ctx.par = ctx.puzzle.par or ctx.level.par or #hud.solution(ctx)
	if ctx.puzzle.lsp then
		assert(vim.lsp.is_enabled(ctx.puzzle.lsp), "请在 Neovim 配置中启用 " .. ctx.puzzle.lsp)
		if ctx.puzzle.probe then
			local probe = vim.fn.bufadd(vim.fs.joinpath(ctx.dir, ctx.puzzle.probe))
			vim.fn.bufload(probe)
		end
	else
		start_clock(ctx)
	end
	if not ctx.test then
		ctx.timer = assert(uv.new_timer())
		ctx.timer:start(
			1000,
			1000,
			vim.schedule_wrap(function()
				if ctx.closed or ctx.result then
					return
				end
				if ctx.started and ctx.rules then
					local failure = require("dojo.modifiers").failure(ctx)
					if failure then
						finish(ctx, false, failure)
						return
					end
				elseif not ctx.started and (uv.hrtime() - ctx.created) / 1e9 > 25 then
					ctx.status =
						"语言服务器尚未就绪。请检查 :checkhealth vim.lsp，或执行 :Dojo restart。"
				end
				hud.draw(ctx)
				if ctx.level.poll then
					M.check(ctx)
				end
			end)
		)
		hud.draw(ctx)
		schedule(ctx)
	end
end

local function begin(level, seed, rules, flow, test)
	if active then
		if active.result then
			teardown(active)
		else
			M.quit()
		end
	end
	local settings = store.settings()
	local ctx = {
		level = level,
		seed = seed,
		rules = rules,
		flow = flow,
		test = test,
		created = uv.hrtime(),
		settings = settings,
		show_guide = settings.guide ~= false,
		processes = {},
		hints = 0,
		keys = 0,
		bad = 0,
	}
	ctx.puzzle = M.generate(level, seed)
	ctx.group = api.nvim_create_augroup("Dojo", { clear = false })
	ctx.extra = flow and flow.extra
	ctx.free_hints = flow and flow.free_hints
	ctx.schedule = function()
		schedule(ctx)
	end
	active = ctx
	local function opened(err)
		if ctx.closed then
			return
		end
		local ok = not err
			and safely("无法打开题目。检查练习目录权限和语言服务器。", open_round, ctx)
		if not ok then
			ctx.open_error = err or "无法打开题目"
			if err and not test then
				notify(err, vim.log.levels.ERROR)
			end
			teardown(ctx)
		end
	end
	listen(ctx)
	local ok, err = pcall(sandbox.create, ctx)
	if not ok then
		opened(tostring(err))
	elseif ctx.puzzle.git then
		sandbox.git(ctx, ctx.puzzle.git, opened)
	else
		opened()
	end
	return ctx
end

function M.play(id, seed, rules, flow)
	M.setup()
	local level = M.level(id)
	if not level then
		return notify("使用 :Dojo play <关卡编号> [种子]，例如 :Dojo play 1-1。", vim.log.levels.WARN)
	end
	local unlocked, reason = M.unlocked(id)
	if not unlocked and not (flow and flow.skip_lock) then
		return notify(reason, vim.log.levels.WARN)
	end
	local available, missing = M.available(level)
	if not available then
		return notify(missing, vim.log.levels.WARN)
	end
	local parsed = (seed == nil and rng.seed()) or tonumber(seed)
	if not parsed or parsed % 1 ~= 0 or math.abs(parsed) > 9007199254740991 then
		return notify("种子需要是可精确表示的整数。", vim.log.levels.WARN)
	end
	return begin(level, parsed, rules, flow, false)
end

function M.test(level, seed)
	return begin(level, seed, nil, nil, true)
end

function M.quit(leaving)
	local ctx = active
	if not ctx then
		return
	end
	if not ctx.result and not ctx.test and not (leaving and ctx.flow and ctx.flow.suspend) then
		ctx.result = result_for(ctx, false, "已放弃")
		safely("未能保存放弃记录，请检查状态目录权限。", record, ctx)
	end
	teardown(ctx, leaving)
end

function M.restart()
	local ctx = active
	if ctx then
		if ctx.flow and ctx.flow.no_restart then
			return notify("请用结算面板继续当前挑战。")
		end
		return begin(ctx.level, ctx.seed, ctx.rules, ctx.flow, ctx.test)
	end
	notify("当前没有要重开的关卡。")
end

function M.keep()
	local ctx = active
	if ctx and ctx.dir then
		local ok, path = safely("无法另存代码，请检查数据目录权限。", sandbox.keep, ctx)
		if ok then
			notify("练习代码已另存到 " .. path)
		end
	else
		notify("当前没有可另存的练习代码。")
	end
end

function M.toggle_guide()
	local ctx = active
	if not ctx or ctx.result then
		return notify("进入关卡后可以切换参考面板。")
	end
	if ctx.rules and ctx.rules["no-hint"] then
		return notify("本局词缀已关闭提示与参考面板。")
	end
	ctx.show_guide = not ctx.show_guide
	hud.draw(ctx)
end

function M.hint()
	local ctx = active
	if not ctx or ctx.result then
		return notify("进入关卡后可以使用提示。")
	end
	if ctx.rules and ctx.rules["no-hint"] then
		return notify("本局词缀已关闭提示。")
	end
	local hints = ctx.puzzle.hints
		or ctx.level.hints
		or { "先观察目标位置和给出的文本。", "可从菜单查看本关练习的动作。" }
	local stage = (ctx.hint_stage or 0) + 1
	ctx.hint_stage = math.min(stage, #hints + 1)
	if stage <= #hints + 1 then
		if ctx.free_hints and ctx.free_hints > 0 then
			ctx.free_hints = ctx.free_hints - 1
		else
			ctx.hints = ctx.hints + 1
		end
	end
	local hint = hints[ctx.hint_stage]
	hint = type(hint) == "function" and hint(ctx) or hint
	ctx.hint_text = hint or table.concat(hud.solution(ctx), " ")
	for _, mapping in ipairs(ctx.level.requires or {}) do
		if mapping[2]:find("<leader>", 1, true) then
			local actual = vim.fn.maparg(mapping[2], mapping[1], false, true)
			if actual.lhs then
				ctx.hint_text = ctx.hint_text:gsub(vim.pesc(mapping[2]), function()
					return actual.lhs
				end)
			end
		end
	end
	hud.draw(ctx)
	notify(ctx.hint_text)
end

return M
