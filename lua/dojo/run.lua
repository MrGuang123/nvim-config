local M = {}
local rng, store = require("dojo.rng"), require("dojo.store")
local engine, modifiers, hud = require("dojo.engine"), require("dojo.modifiers"), require("dojo.hud")

local function roster(data)
	return vim.tbl_filter(function(id)
		if not engine.unlocked(id, data) then
			return false
		end
		local level = engine.level(id)
		return level and engine.available(level)
	end, engine.ids())
end

function M.draw(state)
	local level_rng = rng.new((state.seed % 4294967296 + state.attempt * 104729) % 4294967296)
	local pool = state.pool
	if (state.cleared or 0) < 5 then
		local easy = vim.tbl_filter(function(id)
			return tonumber(id:match("^%d+")) <= 4 and id:sub(-1) ~= "B"
		end, pool)
		if #easy > 0 then
			pool = easy
		end
	end
	local id, seed = level_rng:pick(pool), level_rng:int(1, 2147483647)
	local options = (state.cleared or 0) < 5 and { "no-hint", "blind", "one-undo" }
		or vim.tbl_map(function(rule)
			return rule.id
		end, modifiers.rules)
	local count = math.min(
		#options,
		state.cleared < 5 and 1 or state.cleared < 10 and 2 or 3 + math.floor((state.cleared - 10) / 6)
	)
	local affixes = {}
	for _, rule in ipairs(level_rng:sample(options, count)) do
		if rule ~= state.immune then
			affixes[rule] = true
		end
	end
	return id, seed, affixes
end

local function save_state(state)
	local data = store.load()
	data.runs.active = state
	store.save(data)
end

local function summary(state)
	hud.panel("远征结束", {
		"生命耗尽",
		("通关 %d 层，得分 %d"):format(state.cleared, state.score),
		("种子 %.0f · :Dojo run %.0f 可重玩"):format(state.seed, state.seed),
		"",
		"按 q 返回编辑器",
	})
end

local function continue(state)
	if state.lives <= 0 then
		save_state(nil)
		return summary(state)
	end
	if state.boon then
		local options = {
			{
				"获得一次免费提示",
				function()
					state.hints = state.hints + 1
				end,
			},
			{
				"本次远征免除一个词缀",
				function()
					local index = rng.new((state.seed % 4294967296 + state.cleared * 233) % 4294967296)
						:int(1, #modifiers.rules)
					state.immune = modifiers.rules[index].id
					vim.notify("Dojo：已免除词缀 " .. modifiers.rules[index].title)
				end,
			},
			{
				"增加一条生命",
				function()
					state.lives = state.lives + 1
				end,
			},
		}
		local lines, actions, win = { ("通过第 %d 层，任选一个增益。"):format(state.cleared), "" }, {}, nil
		for _, option in ipairs(options) do
			lines[#lines + 1] = option[1]
			actions[#lines] = function()
				vim.api.nvim_win_close(win, true)
				option[2]()
				state.boon = nil
				save_state(state)
				continue(state)
			end
		end
		local _, opened = hud.panel("远征增益", lines, actions)
		win = opened
		return
	end
	local id, seed, affixes = M.draw(state)
	local flow = {
		no_restart = true,
		suspend = true,
		label = "继续远征",
		extra = ("远征第 %d 层 · %d 条命 · %s"):format(
			state.cleared + 1,
			state.lives,
			table.concat(modifiers.titles(affixes), "、")
		),
		free_hints = state.hints,
	}
	function flow.record(ctx, data)
		state.attempt = state.attempt + 1
		state.hints = ctx.free_hints or state.hints
		state.score = state.score + ctx.result.score
		if ctx.result.passed then
			state.cleared = state.cleared + 1
			if state.cleared % 3 == 0 then
				state.boon = true
			end
		else
			state.lives = state.lives - 1
		end
		if state.cleared > (data.runs.best_floor or 0) then
			data.runs.best_floor, data.runs.best_floor_seed = state.cleared, state.seed
		end
		if state.score > (data.runs.best_score or 0) then
			data.runs.best_score, data.runs.best_seed = state.score, state.seed
		end
		if state.lives <= 0 then
			data.runs.active = nil
			if state.cleared >= 10 then
				require("dojo.achievements").award(data, "floor-ten")
			end
		else
			data.runs.active = state
		end
	end
	function flow.next()
		continue(state)
	end
	vim.notify(("Dojo：远征种子 %.0f，%s"):format(state.seed, flow.extra))
	engine.play(id, seed, affixes, flow)
end

local function fresh(data, seed)
	local seed_key = ("%.0f"):format(seed)
	data.runs.seeds = data.runs.seeds or {}
	local known = data.runs.seeds[seed_key]
	local pool = known or roster(data)
	if #pool == 0 then
		return vim.notify("Dojo：没有可用于远征的已解锁关卡。")
	end
	data.runs.seeds[seed_key] = pool
	local state = { seed = seed, pool = pool, lives = 3, attempt = 1, cleared = 0, score = 0, hints = 0 }
	data.runs.active = state
	store.save(data)
	continue(state)
end

function M.start(value)
	if engine.current() then
		return vim.notify("Dojo：请先用 :Dojo quit 结束当前关卡。")
	end
	local data = store.load()
	if value ~= nil then
		local seed = tonumber(value)
		if not seed or seed % 1 ~= 0 or math.abs(seed) > 9007199254740991 then
			return vim.notify("Dojo：远征种子需要是可精确表示的整数。")
		end
		return fresh(data, seed)
	end
	local state = data.runs.active
	if not state then
		return fresh(data, rng.seed())
	end
	local win
	local function close()
		if vim.api.nvim_win_is_valid(win) then
			vim.api.nvim_win_close(win, true)
		end
	end
	local _, opened = hud.panel("Dojo 远征", {
		("有一局未完成的远征 · 第 %d 层 · 剩 %d 条命 · 种子 %.0f"):format(
			state.cleared + 1,
			state.lives,
			state.seed
		),
		"",
		"继续远征",
		"放弃远征并开始一局新的",
		"返回",
	}, {
		[3] = function()
			close()
			continue(state)
		end,
		[4] = function()
			close()
			fresh(data, rng.seed())
		end,
		[5] = close,
	})
	win = opened
end

return M
