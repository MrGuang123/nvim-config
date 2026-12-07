local M = {}
local api = vim.api
local keys = require("dojo.keys")
local ref_ns = api.nvim_create_namespace("dojo_ref")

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

local function close_ref(ctx)
	if ctx.ref_win and api.nvim_win_is_valid(ctx.ref_win) then
		pcall(api.nvim_win_close, ctx.ref_win, true)
	end
	ctx.ref_win, ctx.ref_buf, ctx.ref_drawn, ctx.ref_config = nil, nil, nil, nil
end

function M.hide(ctx)
	if ctx.hud_win and api.nvim_win_is_valid(ctx.hud_win) then
		pcall(api.nvim_win_close, ctx.hud_win, true)
	end
	close_ref(ctx)
	if ctx.compare_win and api.nvim_win_is_valid(ctx.compare_win) then
		pcall(api.nvim_win_close, ctx.compare_win, true)
	end
	if ctx.result_win and api.nvim_win_is_valid(ctx.result_win) then
		pcall(api.nvim_win_close, ctx.result_win, true)
	end
	ctx.hud_win, ctx.hud_buf, ctx.compare_win, ctx.result_win = nil, nil, nil, nil
	ctx.drawn, ctx.draw_config = nil, nil
end

local function leader_text()
	if vim.g.mapleader == " " then
		return "空格"
	end
	if vim.g.mapleader == nil or vim.g.mapleader == "" then
		return "\\"
	end
	return tostring(vim.g.mapleader)
end

local function replace_leader(text)
	return (text:gsub("<[Ll]eader>", function()
		return leader_text()
	end))
end

local function wrapped_rows(line, width)
	return math.max(1, math.ceil(math.max(1, vim.fn.strdisplaywidth(line)) / width))
end

local function build_reference(ctx, width, max_height)
	local lines, highlights = {}, {}
	local used_rows = 0

	local function push(text, hl)
		lines[#lines + 1] = text
		used_rows = used_rows + wrapped_rows(text, width)
		if hl then
			highlights[#highlights + 1] = { #lines - 1, hl }
		end
	end

	if ctx.puzzle.guide and #ctx.puzzle.guide > 0 then
		push("【参考解法】", "Title")
		for _, line in ipairs(ctx.puzzle.guide) do
			push(replace_leader(line))
		end
	else
		local hints = ctx.puzzle.hints or ctx.level.hints or {}
		local hint_lines = {}
		for _, item in ipairs(hints) do
			local text = type(item) == "function" and item(ctx) or item
			if type(text) == "string" and text ~= "" then
				hint_lines[#hint_lines + 1] = replace_leader(text)
			end
		end
		if #hint_lines > 0 then
			push("【思路】", "Title")
			for _, line in ipairs(hint_lines) do
				push(line)
			end
		end
		local ok, tokens = pcall(M.solution, ctx)
		if ok and tokens and #tokens > 0 then
			if #lines > 0 then
				push("")
			end
			push("【参考按键】", "Title")
			push(table.concat(tokens, " "))
		end
	end

	local targets = ctx.puzzle.preview or ctx.puzzle.target
	if type(targets) == "table" then
		local paths = {}
		for path, content in pairs(targets) do
			if type(content) == "string" and content ~= "" then
				paths[#paths + 1] = path
			end
		end
		table.sort(paths)
		if #paths > 0 and max_height - used_rows >= 3 then
			if #lines > 0 then
				push("")
			end
			push("【目标结果】", "Title")
			local entries = {}
			local show_path = #paths > 1 or paths[1] ~= ctx.puzzle.open
			for index, path in ipairs(paths) do
				if index > 1 then
					entries[#entries + 1] = { "" }
				end
				if show_path then
					entries[#entries + 1] = { "[" .. path .. "]", "Comment" }
				end
				local trimmed = (targets[path]:gsub("\n$", ""))
				for _, line in ipairs(vim.split(trimmed, "\n", { plain = true })) do
					entries[#entries + 1] = { line }
				end
			end
			for index, entry in ipairs(entries) do
				local need = wrapped_rows(entry[1], width)
				local has_more = index < #entries
				if used_rows + need + (has_more and 1 or 0) > max_height then
					local remaining = #entries - index + 1
					push(("……（其余 %d 行已省略）"):format(remaining), "Comment")
					break
				end
				push(entry[1], entry[2])
			end
		end
	end

	return lines, highlights
end

local function draw_ref(ctx, width, hud_row, hud_height, bottom, showkeys, elapsed)
	if not ctx.show_guide or (ctx.rules and ctx.rules["no-hint"]) or (ctx.rules and ctx.rules.blind and elapsed >= 5) then
		close_ref(ctx)
		return
	end
	local ref_row, max_ref_height, anchor
	if not bottom then
		ref_row = hud_row + hud_height + 2
		max_ref_height = vim.o.lines - ref_row - 4
		anchor = "NE"
	else
		local top_limit = (showkeys and showkeys.visible and showkeys.config.position == "top-right")
				and (showkeys.config.winopts.row + showkeys.config.winopts.height + 2)
			or 1
		ref_row = hud_row - hud_height - 2
		max_ref_height = ref_row - top_limit - 2
		anchor = "SE"
	end
	if max_ref_height < 3 then
		close_ref(ctx)
		return
	end
	local ref_lines, highlights = build_reference(ctx, width, max_ref_height)
	if #ref_lines == 0 then
		close_ref(ctx)
		return
	end
	local ref_height = 0
	for _, line in ipairs(ref_lines) do
		ref_height = ref_height + wrapped_rows(line, width)
	end
	ref_height = math.max(1, math.min(ref_height, max_ref_height))
	local ref_config = {
		relative = "editor",
		anchor = anchor,
		row = ref_row,
		col = vim.o.columns - 1,
		width = width,
		height = ref_height,
		style = "minimal",
		border = "rounded",
		title = (" 参考与目标 · %s? 隐藏 "):format(leader_text()),
		title_pos = "center",
		focusable = false,
		zindex = 30,
	}
	if
		ctx.ref_drawn
		and vim.deep_equal(ctx.ref_drawn, ref_lines)
		and vim.deep_equal(ctx.ref_config, ref_config)
		and api.nvim_win_is_valid(ctx.ref_win)
	then
		return
	end
	if not ctx.ref_win or not api.nvim_win_is_valid(ctx.ref_win) then
		ctx.ref_buf = new_buffer()
		ctx.ref_win = api.nvim_open_win(ctx.ref_buf, false, ref_config)
		vim.wo[ctx.ref_win].wrap = true
	else
		api.nvim_win_set_config(ctx.ref_win, ref_config)
	end
	set_lines(ctx.ref_buf, ref_lines)
	api.nvim_buf_clear_namespace(ctx.ref_buf, ref_ns, 0, -1)
	for _, item in ipairs(highlights) do
		local row_idx, hl_group = item[1], item[2]
		local line = ref_lines[row_idx + 1]
		if line and #line > 0 then
			api.nvim_buf_set_extmark(ctx.ref_buf, ref_ns, row_idx, 0, {
				end_col = #line,
				hl_group = hl_group,
			})
		end
	end
	ctx.ref_drawn, ctx.ref_config = ref_lines, ref_config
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
	if not ctx.show_guide and not (ctx.rules and ctx.rules["no-hint"]) and not (ctx.rules and ctx.rules.blind and elapsed >= 5) then
		lines[#lines + 1] = ("参考已隐藏 · 按 %s? 或 :Dojo guide 展开"):format(leader_text())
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
		not (
			ctx.drawn
			and vim.deep_equal(ctx.drawn, lines)
			and vim.deep_equal(ctx.draw_config, config)
			and api.nvim_win_is_valid(ctx.hud_win)
		)
	then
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
	draw_ref(ctx, width, row, height, bottom, showkeys, elapsed)
end

local function leave_to_normal()
	local mode = api.nvim_get_mode().mode
	local head = mode:sub(1, 1)
	if head == "i" or head == "R" or head == "t" or mode:sub(1, 2) == "ni" then
		pcall(vim.cmd.stopinsert)
	elseif head ~= "n" and head ~= "c" then
		api.nvim_feedkeys(vim.keycode("<C-\\><C-n>"), "ni", false)
	end
end

function M.panel(title, lines, actions, on_close)
	leave_to_normal()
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
	rows[#rows + 1] = ""
	rows[#rows + 1] = "按 q 或 Esc 返回结算面板"
	local result_win = ctx.result_win
	local compare_win, restored = nil, false
	local function restore()
		if restored then
			return
		end
		restored = true
		if ctx.compare_win == compare_win then
			ctx.compare_win = nil
		end
		if not ctx.closed and result_win and api.nvim_win_is_valid(result_win) then
			pcall(api.nvim_win_set_config, result_win, { hide = false })
			pcall(api.nvim_set_current_win, result_win)
		end
	end
	local buf, win = M.panel("参考解法", rows, nil, restore)
	compare_win = win
	ctx.compare_win = win
	if result_win and api.nvim_win_is_valid(result_win) then
		pcall(api.nvim_win_set_config, result_win, { hide = true })
	end
	api.nvim_create_autocmd("WinClosed", {
		pattern = tostring(win),
		once = true,
		callback = function()
			vim.schedule(restore)
		end,
	})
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
