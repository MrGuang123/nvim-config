local M = {}
local store = require("dojo.store")

M.names = {
	["first-clear"] = "初入道场",
	["under-par"] = "一杆进洞",
	["chapter-master"] = "满堂红",
	["seed-collector"] = "种子收藏家",
	["floor-ten"] = "永不言弃",
	["no-arrows"] = "戒掉方向键",
	["search-fifty"] = "搜索达人",
	["cross-file-rename"] = "跨文件重命名",
	["stage-hunk"] = "精确提交",
	["git-archaeology"] = "考古学家",
	["streak-7"] = "打卡 7 天",
	["streak-30"] = "打卡 30 天",
	forged = "锻造师",
}

function M.award(data, id)
	if not data.achievements[id] then
		data.achievements[id] = store.date()
		vim.notify("Dojo 成就 · " .. M.names[id])
		return true
	end
end

function M.game(ctx, data)
	if ctx.result.passed then
		M.award(data, "first-clear")
		if ctx.keys < ctx.par then
			M.award(data, "under-par")
		end
		if #(data.levels[ctx.level.id].seeds or {}) >= 10 then
			M.award(data, "seed-collector")
		end
		local ids = require("dojo.engine").ids(ctx.level.chapter)
		if vim.iter(ids):all(function(id)
			return (data.levels[id] or {}).stars == 3
		end) then
			M.award(data, "chapter-master")
		end
	end
	if (data.streak.best or 0) >= 7 then
		M.award(data, "streak-7")
	end
	if (data.streak.best or 0) >= 30 then
		M.award(data, "streak-30")
	end
end

function M.forge()
	local data = store.load()
	if (data.levels["8-B"] or {}).stars and M.award(data, "forged") then
		store.save(data)
	end
end

return M
