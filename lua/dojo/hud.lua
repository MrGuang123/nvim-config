local M = {}
local api = vim.api
local keys = require("dojo.keys")

local function set_lines(buf, lines)
	vim.bo[buf].modifiable = true
	api.nvim_buf_set_lines(buf, 0, -1, false, lines)
	vim.bo[buf].modifiable = false
end

local function new_buffer()
	local buf = api.nvim_create_buf(false, true)
	vim.bo[buf].bufhidden = "wipe"
	vim.bo[buf].swapfile = false
	vim.bo[buf].undofile = false
	return buf
end

function M.hide(ctx)
	if ctx.hud_win and api.nvim_win_is_valid(ctx.hud_win) then
		pcall(api.nvim_win_close, ctx.hud_win, true)
	end
	if ctx.result_win and api.nvim_win_is_valid(ctx.result_win) then
		pcall(api.nvim_win_close, ctx.result_win, true)
	end
	ctx.hud_win, ctx.hud_buf, ctx.result_win = nil, nil, nil
	ctx.drawn, ctx.draw_config = nil, nil
end

function M.draw(ctx)
	if ctx.test or ctx.result or not ctx.tab or not ctx.tabs[api.nvim_get_current_tabpage()] then
		return
	end
	local width = math.max(12, math.min(58, vim.o.columns - 4))
	local elapsed = ctx.started and math.floor((vim.uv.hrtime() - ctx.started) / 1e9) or 0
	local lines = { ("%s  %s"):format(ctx.level.id, ctx.level.title) }
	local goal = ctx.puzzle.points and ctx.puzzle.points[(ctx.step or 0) + 1]
	if not (ctx.rules and ctx.rules.blind and elapsed >= 5) then
		vim.list_extend(lines, vim.split(goal and goal.goal or ctx.puzzle.goal, "\n", { plain = true }))
	else
		lines[#lines + 1] = "目标已隐藏"
	end
	lines[#lines + 1] = ("按键 %d / %d    %s    种子 %.0f"):format(
		ctx.keys or 0,
		ctx.par,
		ctx.started and (elapsed .. " 秒") or "准备中",
		ctx.seed
	)
	if ctx.status and not ctx.status:find("目标位置", 1, true) and not ctx.status:find("目标文件", 1, true) then
		lines[#lines + 1] = ctx.status
	end
	if ctx.puzzle.peek then
		local peek = ctx.puzzle.peek(ctx)
		lines[#lines + 1] = peek
	end
	if not (ctx.rules and ctx.rules["no-hint"]) then
		if ctx.hint_text then
			lines[#lines + 1] = "提示 · " .. ctx.hint_text
		elseif ctx.advice then
			lines[#lines + 1] = "建议 · " .. ctx.advice
		end
	end
	if ctx.extra then
		lines[#lines + 1] = ctx.extra
	end
	local loaded_track = package.loaded["dojo.track"]
	if loaded_track and loaded_track.progress_line then
		local progress = loaded_track.progress_line()
		if progress then
			vim.list_extend(lines, vim.split(progress, "\n", { plain = true }))
		end
	end
	local height = 0
	for _, line in ipairs(lines) do
		height = height + math.max(1, math.ceil(vim.fn.strdisplaywidth(line) / width))
	end
	height = math.max(1, math.min(height, math.floor(vim.o.lines * 0.45)))
	local bottom = ctx.settings.hud == "bottomright"
	local row = bottom and (vim.o.lines - 2) or 1
	local showkeys = package.loaded["showkeys.state"]
	if not bottom and showkeys and showkeys.visible and showkeys.config.position == "top-right" then
		-- 预留按键浮窗和边框的高度，避免按键时遮住关卡目标。
		local winopts = showkeys.config.winopts
		local reserved_row = winopts.row + winopts.height + 2
		row = math.min(reserved_row, math.max(1, vim.o.lines - height - 2))
	end
	local config = {
		relative = "editor",
		anchor = bottom and "SE" or "NE",
		row = row,
		col = vim.o.columns - 1,
		width = width,
		height = height,
		style = "minimal",
		border = "rounded",
		focusable = false,
		zindex = 30,
	}
	if
		ctx.drawn
		and vim.deep_equal(ctx.drawn, lines)
		and vim.deep_equal(ctx.draw_config, config)
		and api.nvim_win_is_valid(ctx.hud_win)
	then
		return
	end
	if not ctx.hud_win or not api.nvim_win_is_valid(ctx.hud_win) then
		ctx.hud_buf = new_buffer()
		ctx.hud_win = api.nvim_open_win(ctx.hud_buf, false, config)
		vim.wo[ctx.hud_win].wrap = true
	else
		api.nvim_win_set_config(ctx.hud_win, config)
	end
	set_lines(ctx.hud_buf, lines)
	ctx.drawn, ctx.draw_config = lines, config
end

function M.panel(title, lines, actions, on_close)
	local buf = new_buffer()
	local width = math.max(12, math.min(78, vim.o.columns - 4))
	local height = math.max(1, math.min(#lines, vim.o.lines - 6))
	set_lines(buf, lines)
	local win = api.nvim_open_win(buf, true, {
		relative = "editor",
		row = math.max(0, math.floor((vim.o.lines - height - 2) / 2)),
		col = math.max(0, math.floor((vim.o.columns - width - 2) / 2)),
		width = width,
		height = height,
		style = "minimal",
		border = "rounded",
		title = " " .. title .. " ",
		title_pos = "center",
		zindex = 50,
	})
	vim.wo[win].wrap = true
	vim.wo[win].cursorline = actions ~= nil
	local function close()
		if api.nvim_win_is_valid(win) then
			api.nvim_win_close(win, true)
		end
		if on_close then
			on_close()
		end
	end
	for _, key in ipairs({ "q", "<Esc>" }) do
		vim.keymap.set("n", key, close, { buffer = buf, nowait = true })
	end
	if actions then
		vim.keymap.set("n", "<CR>", function()
			local action = actions[api.nvim_win_get_cursor(win)[1]]
			if action then
				action()
			end
		end, { buffer = buf, nowait = true })
		local first = math.min(unpack(vim.tbl_keys(actions)))
		api.nvim_win_set_cursor(win, { first, 0 })
	end
	return buf, win
end

local function flatten(solution, ctx)
	local result = {}
	for _, item in ipairs(type(solution) == "string" and { solution } or solution) do
		local sequence = type(item) == "table" and item.keys or item
		if type(sequence) == "function" then
			sequence = sequence(ctx)
		end
		vim.list_extend(
			result,
			keys.tokens(
				keys.expand(
					(sequence or "")
						.. (type(item) == "table" and (item.prompt or (item.select and item.select.keys)) or "")
				)
			)
		)
	end
	return result
end

function M.solution(ctx)
	return flatten(ctx.puzzle.solution, ctx)
end

function M.compare(ctx)
	local expected, actual = M.solution(ctx), ctx.input
	local shorten = 4000
	local changes = vim.diff(
		table.concat(expected, "\n") .. "\n",
		table.concat(vim.list_slice(actual, 1, shorten), "\n") .. "\n",
		{ result_type = "indices" }
	)
	local rows =
		{ "参考按键", table.concat(expected, " "), "", "你的按键（新增或替换的按键已高亮）" }
	if #actual > shorten then
		rows[#rows + 1] = "仅展示前 4000 个按键"
	end
	local base = #rows
	local excess = {}
	for _, change in ipairs(changes) do
		for i = change[3], change[3] + change[4] - 1 do
			excess[i] = true
		end
	end
	for i = 1, math.min(#actual, shorten), 12 do
		rows[#rows + 1] = table.concat(vim.list_slice(actual, i, i + 11), " ")
	end
	local buf = M.panel("参考解法", rows)
	for i in pairs(excess) do
		if i > 0 and actual[i] then
			local row = base + math.floor((i - 1) / 12)
			local start = i - ((i - 1) % 12)
			local col = 0
			for k = start, i - 1 do
				col = col + #actual[k] + 1
			end
			api.nvim_buf_set_extmark(buf, ctx.namespace, row, col, { end_col = col + #actual[i], hl_group = "DiffAdd" })
		end
	end
end

function M.settlement(ctx, actions)
	M.hide(ctx)
	local result = ctx.result
	local rows = {
		result.passed and string.rep("★", result.stars) or "本局失败 · " .. (result.reason or "未通关"),
		("按键 %d / %d   用时 %.1f 秒   坏习惯 %d 次"):format(ctx.keys, ctx.par, result.seconds, ctx.bad),
		("种子 %.0f   得分 %d   词缀倍率 ×%.2f"):format(ctx.seed, result.score, result.multiplier),
	}
	if result.medal then
		rows[#rows + 1] = "用时奖牌 · "
			.. ({ gold = "金牌", silver = "银牌", bronze = "铜牌" })[result.medal]
	end
	if result.record then
		rows[#rows + 1] = "刷新个人纪录"
	end
	rows[#rows + 1] = ""
	local callbacks = {}
	for _, action in ipairs(actions) do
		rows[#rows + 1] = action[1]
		callbacks[#rows] = action[2]
	end
	local _, win = M.panel("Dojo 结算", rows, callbacks, function()
		require("dojo.engine").quit()
	end)
	ctx.result_win = win
end

return M
