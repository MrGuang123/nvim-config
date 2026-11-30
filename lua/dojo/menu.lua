local M = {}
local engine = require("dojo.engine")
local store = require("dojo.store")
local hud = require("dojo.hud")

local function open_panel(title, choices, text)
	local lines, actions, win = vim.deepcopy(text or {}), {}, nil
	for _, choice in ipairs(choices) do
		lines[#lines + 1] = choice[1]
		if choice[2] then
			actions[#lines] = function()
				if vim.api.nvim_win_is_valid(win) then
					vim.api.nvim_win_close(win, true)
				end
				choice[2]()
			end
		end
	end
	local _, panel = hud.panel(title, lines, next(actions) and actions or nil)
	win = panel
end

local function choose_chapter(number)
	local chapter = engine.chapter(number)
	local save = store.load()
	local choices = {}
	for _, level in ipairs(chapter.levels) do
		local unlocked, why = engine.unlocked(level.id, save)
		local available, missing = engine.available(level)
		local stars = (save.levels[level.id] or {}).stars or 0
		local label = ("%s  %s  %s"):format(level.id, level.title, string.rep("★", stars))
		if unlocked and available then
			local id = level.id
			choices[#choices + 1] = {
				label,
				function()
					engine.play(id)
				end,
			}
			if stars == 3 then
				choices[#choices + 1] = {
					"    添加词缀重玩",
					function()
						require("dojo.modifiers").choose(id)
					end,
				}
			end
		else
			choices[#choices + 1] = { label .. "（" .. (not available and missing or why) .. "）" }
		end
	end
	if number < 7 and engine.unlocked(number .. "-1", save) then
		choices[#choices + 1] = {
			"跳级测试 · 连续三关",
			function()
				require("dojo.review").skip(number)
			end,
		}
	end
	choices[#choices + 1] = { "返回主菜单", M.open }
	open_panel(chapter.title, choices)
end

function M.open()
	local save = store.load()
	local choices = {}
	local text = { "用 j / k 选择，按回车打开，q 返回。", "" }
	local track = package.loaded["dojo.track"]
	if track and track.task_lines then
		vim.list_extend(text, track.task_lines())
	end
	for number, chapter in ipairs(engine.chapters) do
		local n = number
		local unlocked, reason = engine.unlocked(n .. "-1", save)
		local title = ("%d  %s"):format(n, chapter[2])
		if unlocked then
			choices[#choices + 1] = {
				title,
				function()
					choose_chapter(n)
				end,
			}
		else
			choices[#choices + 1] = { title .. "（" .. reason .. "）" }
		end
	end
	choices[#choices + 1] = {
		"每日挑战",
		function()
			require("dojo.review").start("daily")
		end,
	}
	choices[#choices + 1] = {
		"复习队列",
		function()
			require("dojo.review").start("review")
		end,
	}
	choices[#choices + 1] = {
		"远征",
		function()
			require("dojo.run").start()
		end,
	}
	choices[#choices + 1] = { "战绩", M.stats }
	choices[#choices + 1] = {
		"在浏览器中打开战绩",
		function()
			require("dojo.report").open()
		end,
	}
	open_panel("Dojo · 练习道场", choices, text)
end

function M.stats()
	local data = store.load()
	local lines = {
		("连续打卡 %d 天，最长 %d 天"):format(data.streak.current or 0, data.streak.best or 0),
		("远征最高 %d 层，最高 %d 分"):format(data.runs.best_floor or 0, data.runs.best_score or 0),
		"",
	}
	for n, chapter in ipairs(engine.chapters) do
		local ids = engine.ids(n)
		local cleared = 0
		local records = {}
		for _, id in ipairs(ids) do
			local level = data.levels[id]
			if level and level.stars then
				cleared = cleared + 1
				records[#records + 1] = ("%s  %s  %d 键 / %.1f 秒　复习 %s"):format(
					id,
					string.rep("★", level.stars),
					level.best_keys or 0,
					level.best_time or 0,
					level.next_review or "—"
				)
			end
		end
		lines[#lines + 1] = ("%s  %d/%d"):format(chapter[2], cleared, #ids)
		vim.list_extend(lines, records)
	end
	local achievement = require("dojo.achievements")
	lines[#lines + 1] = ""
	lines[#lines + 1] = "已解锁成就"
	for _, id in ipairs(vim.fn.sort(vim.tbl_keys(data.achievements))) do
		lines[#lines + 1] = (achievement.names[id] or id) .. " · " .. data.achievements[id]
	end
	local mastery = require("dojo.report").mastery()
	lines[#lines + 1] = ""
	lines[#lines + 1] = "快捷键掌握程度（最近 90 天）"
	for _, item in ipairs(mastery) do
		lines[#lines + 1] = ("%s · %s · %d 次"):format(item.key, item.band, item.count)
	end
	hud.panel("Dojo 战绩", lines)
end

return M
