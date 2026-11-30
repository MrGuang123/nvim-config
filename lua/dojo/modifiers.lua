local M = {}
local rules = {
	{ id = "no-hjkl", title = "禁用 hjkl", multiplier = 1.3 },
	{ id = "timed", title = "限时", multiplier = 1.3 },
	{ id = "short-insert", title = "短插入", multiplier = 1.2 },
	{ id = "no-hint", title = "无提示", multiplier = 1.1 },
	{ id = "blind", title = "盲目标", multiplier = 1.4 },
	{ id = "one-undo", title = "一次机会", multiplier = 1.5 },
}
M.rules = rules

function M.multiplier(selected)
	local value = 1
	for _, rule in ipairs(rules) do
		if selected[rule.id] then
			value = value * rule.multiplier
		end
	end
	return value
end

function M.titles(selected)
	local titles = {}
	for _, rule in ipairs(rules) do
		if selected[rule.id] then
			titles[#titles + 1] = rule.title
		end
	end
	return titles
end

function M.failure(ctx)
	local now = vim.uv.hrtime()
	if ctx.rules.timed and (now - ctx.started) / 1e9 > (ctx.level.medals or {}).gold then
		return "已超过金牌时限"
	end
	if ctx.rules["short-insert"] and ctx.insert_started and (now - ctx.insert_started) / 1e9 > 3 then
		return "插入模式超过三秒"
	end
end

function M.choose(id)
	local store = require("dojo.store")
	if (store.load().levels[id] or {}).stars ~= 3 then
		return vim.notify("Dojo：三星通关后可以添加词缀。")
	end
	local engine, hud = require("dojo.engine"), require("dojo.hud")
	local selected = {}
	local function panel()
		local lines, actions, win = { "选择要叠加的词缀。回车切换，q 取消。", "" }, {}, nil
		local function close()
			if vim.api.nvim_win_is_valid(win) then
				vim.api.nvim_win_close(win, true)
			end
		end
		for _, rule in ipairs(rules) do
			local current = rule.id
			lines[#lines + 1] = (selected[current] and "✓ " or "  ")
				.. ("%s ×%.1f"):format(rule.title, rule.multiplier)
			actions[#lines] = function()
				selected[current] = not selected[current] or nil
				close()
				panel()
			end
		end
		lines[#lines + 1] = ("开始 · 总倍率 ×%.2f"):format(M.multiplier(selected))
		actions[#lines] = function()
			close()
			engine.play(id, nil, selected)
		end
		local _, opened = hud.panel("Dojo 词缀", lines, actions)
		win = opened
	end
	panel()
end

return M
