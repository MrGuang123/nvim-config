local M = {}
local store = require("dojo.store")
local rng = require("dojo.rng")
local engine = require("dojo.engine")

function M.schedule(entry, stars, day)
	local previous = entry.interval or 0
	local interval = stars <= 1 and 1 or stars == 2 and 3 or math.min(30, math.max(3, previous) * 2)
	entry.interval, entry.next_review = interval, store.date(interval, day)
end

local function playable(ids, data)
	return vim.tbl_filter(function(id)
		if not engine.unlocked(id, data) then
			return false
		end
		local level = engine.level(id)
		return level and engine.available(level)
	end, ids)
end

function M.due(data, day, limit)
	local ids = {}
	local seen = (data.reviews or {})[day] or {}
	for id, entry in pairs(data.levels) do
		if entry.next_review and entry.next_review <= day and not vim.list_contains(seen, id) then
			ids[#ids + 1] = id
		end
	end
	table.sort(ids, function(a, b)
		return data.levels[a].next_review < data.levels[b].next_review
			or (data.levels[a].next_review == data.levels[b].next_review and a < b)
	end)
	return vim.list_slice(playable(ids, data), 1, math.max(0, limit - #seen))
end

function M.daily(data, day)
	local chosen = data.daily[day]
	if chosen and chosen.levels and chosen.seeds then
		return chosen.levels, chosen.seeds
	end
	local generator = rng.new(tonumber((day:gsub("-", ""))))
	local ids = chosen and chosen.levels or generator:sample(playable(engine.ids(), data), 3)
	local seeds = {}
	for i = 1, #ids do
		seeds[i] = generator:int(1, 2147483647)
	end
	return ids, seeds
end

local function mark_daily(data, day, score)
	local entry = data.daily[day]
	entry.score = math.max(entry.score or 0, score)
	local days = vim.tbl_keys(data.daily)
	table.sort(days)
	local previous, count, best = nil, 0, 0
	for _, date in ipairs(days) do
		if data.daily[date].score then
			count = previous and store.date(1, previous) == date and count + 1 or 1
			previous, best = date, math.max(count, best)
		end
	end
	data.streak = { current = count, best = math.max(data.streak.best or 0, best), last = previous }
end

local function sequence(kind, ids, seeds, day, chapter)
	local total, score, cleared = #ids, 0, 0
	local labels = { daily = "每日挑战", review = "复习队列", skip = "跳级测试" }
	local function play(index)
		local flow = {
			extra = ("%s · %d/%d"):format(labels[kind], index, total),
			label = index == total and "结束并返回主菜单" or "继续下一关",
			no_restart = kind ~= "review",
		}
		function flow.record(ctx, data)
			if ctx.result.passed then
				cleared = cleared + 1
				score = score + ctx.result.score
			end
			if kind == "review" then
				data.reviews = data.reviews or {}
				data.reviews[day] = data.reviews[day] or {}
				if not vim.list_contains(data.reviews[day], ctx.level.id) then
					table.insert(data.reviews[day], ctx.level.id)
				end
				for date in pairs(data.reviews) do
					if date < day then
						data.reviews[date] = nil
					end
				end
			elseif index == total and cleared == total then
				if kind == "daily" then
					mark_daily(data, day, score)
				elseif chapter + 1 < 8 then
					local name = engine.chapters[chapter + 1][1]
					data.chapters[name] = vim.tbl_extend("force", data.chapters[name] or {}, { unlocked = true })
				end
			end
		end
		function flow.next(ctx)
			if index < total and (kind == "review" or ctx.result.passed) then
				play(index + 1)
			else
				vim.notify(
					("Dojo：%s结束，通关 %d/%d，得分 %d。"):format(labels[kind], cleared, total, score)
				)
				require("dojo.menu").open()
			end
		end
		engine.play(ids[index], seeds and seeds[index], nil, flow)
	end
	play(1)
end

function M.start(kind)
	local day, data = store.date(), store.load()
	local ids, seeds
	if kind == "daily" then
		ids, seeds = M.daily(data, day)
		if #ids < 3 then
			return vim.notify(
				"Dojo：每日挑战需要三关可用，先开启更多关卡或安装已有配置所需的工具。"
			)
		end
		if not data.daily[day] or not data.daily[day].seeds then
			data.daily[day] = vim.tbl_extend("force", data.daily[day] or {}, { levels = ids, seeds = seeds })
			store.save(data)
		end
	elseif kind == "review" then
		ids = M.due(data, day, store.settings().review_limit)
	end
	if not ids or #ids == 0 then
		return vim.notify("Dojo：今天没有待复习关卡。")
	end
	sequence(kind, ids, seeds, day)
end

function M.skip(chapter)
	if not chapter or chapter < 1 or chapter >= 7 then
		return vim.notify("Dojo：第 8 章需通过前七章所有 Boss 关，不能通过跳级解锁。")
	end
	local ids = vim.tbl_filter(function(id)
		return id:sub(-1) ~= "B"
	end, playable(engine.ids(chapter), store.load()))
	ids = rng.new(rng.seed()):sample(ids, 3)
	if #ids < 3 then
		return vim.notify("Dojo：跳级需要本章有三关可用。")
	end
	sequence("skip", ids, nil, store.date(), chapter)
end

return M
