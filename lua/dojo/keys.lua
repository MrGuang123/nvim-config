local M = {}
local movement = { h = true, j = true, k = true, l = true }
local deletion = { x = true, ["<BS>"] = true }
local arrows = { ["<Left>"] = true, ["<Right>"] = true, ["<Up>"] = true, ["<Down>"] = true }

function M.tokens(raw)
	if #raw == 1 and raw:byte() >= 32 and raw:byte() < 127 then
		return { raw == " " and "<Space>" or raw }
	end
	local text = vim.fn.keytrans(raw)
	local tokens = {}
	while text ~= "" do
		local key = text:match("^<[^<>]+>")
		if not key then
			key = vim.fn.strcharpart(text, 0, 1)
		end
		tokens[#tokens + 1] = key == " " and "<Space>" or key
		text = text:sub(#key + 1)
	end
	return tokens
end

function M.expand(keys)
	return vim.keycode(keys:gsub("<[Ll]eader>", function()
		return vim.g.mapleader or "\\"
	end))
end

function M.count(keys)
	return #M.tokens(M.expand(keys))
end

local function warn(ctx, message)
	ctx.bad = ctx.bad + 1
	ctx.advice = message
end

local function observe(ctx, key, mode)
	if
		((mode == "n" and (movement[key] or deletion[key])) or (mode == "i" and deletion[key]))
		and ctx.last_key == key
	then
		ctx.repeat_count = ctx.repeat_count + 1
	else
		ctx.repeat_count = 1
	end
	ctx.last_key = key
	if ctx.repeat_count == 5 then
		if movement[key] then
			warn(ctx, "移动多行时可以加计数，或用 f、/、;r 直达。")
		elseif deletion[key] then
			warn(ctx, "可以用 dw、diw、ct) 一次完成删除。")
		end
	end
	if (mode == "n" or mode == "i") and arrows[key] then
		warn(ctx, "回到普通模式，再用动作跳转。")
	end
end

-- which-key 弹窗期间会用 getchar 读走真实按键，结束时再用带 t 标志的 feedkeys
-- 把整串按键重放回去；on_key 会把重放内容当成“键入”再报一次。这里记下重放
-- 的按键，计数时跳过，避免 yy、<leader>dd 之类被重复统计。
local replay_ctx

local function hook_which_key(ctx)
	replay_ctx = ctx
	local State = package.loaded["which-key.state"]
	if type(State) ~= "table" or type(State.execute) ~= "function" or State.__dojo_execute then
		return
	end
	local execute = State.execute
	State.__dojo_execute = execute
	State.execute = function(...)
		local feedkeys = vim.api.nvim_feedkeys
		vim.api.nvim_feedkeys = function(raw, mode, escape)
			if replay_ctx and type(raw) == "string" and type(mode) == "string" and mode:find("t", 1, true) then
				vim.list_extend(replay_ctx.replay, M.tokens(raw))
			end
			return feedkeys(raw, mode, escape)
		end
		local result = { pcall(execute, ...) }
		vim.api.nvim_feedkeys = feedkeys
		if not result[1] then
			error(result[2], 0)
		end
		return unpack(result, 2)
	end
end

local function unhook_which_key(ctx)
	if replay_ctx ~= ctx then
		return
	end
	replay_ctx = nil
	local State = package.loaded["which-key.state"]
	if type(State) == "table" and State.__dojo_execute then
		State.execute, State.__dojo_execute = State.__dojo_execute, nil
	end
end

function M.start(ctx)
	ctx.input, ctx.bad, ctx.repeat_count, ctx.keys = {}, 0, 0, 0
	ctx.edit_keys, ctx.replay = {}, {}
	ctx.namespace = vim.api.nvim_create_namespace("dojo")
	hook_which_key(ctx)
	vim.on_key(function(key, typed)
		if typed == "" or not ctx.started or ctx.result or not ctx.tabs[vim.api.nvim_get_current_tabpage()] then
			return
		end
		local mode = vim.api.nvim_get_mode().mode:sub(1, 1)
		local block = false
		for _, physical in ipairs(M.tokens(typed)) do
			if ctx.replay[1] == physical then
				table.remove(ctx.replay, 1)
				goto continue
			end
			ctx.replay = {}
			ctx.keys = ctx.keys + 1
			ctx.input[ctx.keys] = physical
			observe(ctx, physical, mode)
			if #ctx.edit_keys < 80 then
				ctx.edit_keys[#ctx.edit_keys + 1] = physical
			end
			if mode == "n" and ctx.rules then
				if ctx.rules["no-hjkl"] and movement[physical] and key == typed then
					block = true
				end
				if ctx.rules["one-undo"] and physical == "u" and key == typed then
					ctx.undos = (ctx.undos or 0) + 1
					block = ctx.undos > 1
				end
			end
			::continue::
		end
		if block then
			return ""
		end
	end, ctx.namespace)
end

function M.edit(ctx, event)
	if not ctx.started or not ctx.tabs[vim.api.nvim_get_current_tabpage()] then
		return
	end
	local buf = event.buf
	local row = vim.api.nvim_win_get_cursor(0)[1]
	local tick = vim.api.nvim_buf_get_changedtick(buf)
	if event.event == "CursorMovedI" then
		if ctx.insert_buf == buf and ctx.insert_tick == tick and math.abs(row - ctx.insert_row) > 1 then
			warn(ctx, "先按 Esc，再跳到目标位置继续插入。")
		end
	elseif event.event == "TextChanged" then
		local signature = table.concat(ctx.edit_keys)
		ctx.edit_keys = {}
		if signature ~= "" and not signature:find("[.@]") then
			ctx.edit_counts = ctx.edit_counts or {}
			ctx.edit_counts[signature] = (ctx.edit_counts[signature] or 0) + 1
			if ctx.edit_counts[signature] == 3 then
				warn(ctx, "相同的修改可以用 . 重复，或录制宏。")
			end
		end
	end
	ctx.insert_buf, ctx.insert_row, ctx.insert_tick = buf, row, tick
end

function M.stop(ctx)
	unhook_which_key(ctx)
	if ctx.namespace then
		vim.on_key(nil, ctx.namespace)
		for buf in pairs(ctx.buffers or {}) do
			if vim.api.nvim_buf_is_valid(buf) then
				vim.api.nvim_buf_clear_namespace(buf, ctx.namespace, 0, -1)
			end
		end
	end
end

return M
