local M = {}
local uv = vim.uv
local root = vim.fs.joinpath(vim.fn.stdpath("state"), "dojo")
local defaults = { hud = "topright", guide = true, debounce = 200, review_limit = 5, keep_limit = 20 }
local version = 1

local function empty_save()
	return {
		version = version,
		levels = vim.empty_dict(),
		chapters = vim.empty_dict(),
		daily = vim.empty_dict(),
		streak = { current = 0, best = 0 },
		runs = { best_floor = 0, best_score = 0 },
		achievements = vim.empty_dict(),
	}
end

function M.path(name)
	return vim.fs.joinpath(root, name)
end

function M.date(offset, date)
	local y, m, d = (date or os.date("%Y-%m-%d")):match("^(%d%d%d%d)%-(%d%d)%-(%d%d)$")
	-- 用当地中午跨天，避免夏令时切换时跳过或重复日期。
	return os.date("%Y-%m-%d", os.time({ year = y, month = m, day = tonumber(d) + (offset or 0), hour = 12 }))
end

function M.read(name, default)
	local path = M.path(name)
	if not uv.fs_stat(path) then
		return default
	end
	local ok, lines = pcall(vim.fn.readfile, path, "b")
	local parsed, value = false, nil
	if ok then
		parsed, value = pcall(vim.json.decode, table.concat(lines, "\n"))
	end
	if parsed and type(value) == "table" and not vim.islist(value) then
		return value
	end
	local backup = path .. ".坏档-" .. tostring(uv.hrtime()):gsub("ULL$", "")
	local moved, err = uv.fs_rename(path, backup)
	assert(moved, "无法备份损坏的 " .. name .. "。" .. (err or ""))
	vim.notify("Dojo：已备份损坏的 " .. name .. "，将重新建立数据。", vim.log.levels.WARN)
	M.write(name, default)
	return default
end

function M.write(name, value)
	vim.fn.mkdir(root, "p", 448)
	local path = M.path(name)
	local temp = path .. "." .. uv.os_getpid() .. "." .. tostring(uv.hrtime()):gsub("ULL$", "") .. ".tmp"
	local data = vim.json.encode(value)
	local fd, err = uv.fs_open(temp, "wx", 384)
	assert(fd, "无法创建存档临时文件。" .. (err or ""))
	local written, write_error = uv.fs_write(fd, data, 0)
	local closed = uv.fs_close(fd)
	if written ~= #data or not closed then
		uv.fs_unlink(temp)
		error("无法写入存档。" .. (write_error or ""), 0)
	end
	local renamed, rename_error = uv.fs_rename(temp, path)
	if not renamed then
		uv.fs_unlink(temp)
		error("无法替换存档。" .. (rename_error or ""), 0)
	end
end

function M.load()
	local empty = empty_save()
	local data = M.read("save.json", empty)
	assert(not data.version or data.version <= version, "存档来自更新版本，请先更新 Dojo。")
	-- 旧版本缺少的新字段使用默认值，已有纪录随迁移一并保留。
	data = vim.tbl_deep_extend("keep", data, empty)
	data.version = version
	return data
end

function M.save(data)
	M.write("save.json", data)
end

function M.settings()
	local settings = M.read("settings.json", vim.deepcopy(defaults))
	return vim.tbl_extend("force", defaults, settings)
end

function M.set(option, value)
	local parsed = value
	local range = { debounce = { 0, 5000 }, review_limit = { 1, 5 }, keep_limit = { 1, 1000 } }
	if range[option] then
		parsed = tonumber(value)
		local bounds = range[option]
		if not parsed or parsed % 1 ~= 0 or parsed < bounds[1] or parsed > bounds[2] then
			vim.notify(
				("Dojo：%s 需要 %d 到 %d 之间的整数。"):format(option, bounds[1], bounds[2]),
				vim.log.levels.WARN
			)
			return
		end
	elseif option == "guide" then
		if value == "on" or value == "true" then
			parsed = true
		elseif value == "off" or value == "false" then
			parsed = false
		else
			vim.notify("Dojo：guide 需要设置为 on 或 off。", vim.log.levels.WARN)
			return
		end
	elseif option ~= "hud" or (value ~= "topright" and value ~= "bottomright") then
		vim.notify(
			"Dojo：使用 :Dojo set hud topright、:Dojo set guide on|off，或设置 debounce、review_limit、keep_limit。",
			vim.log.levels.WARN
		)
		return
	end
	local settings = M.settings()
	settings[option] = parsed
	M.write("settings.json", settings)
	vim.notify("Dojo：已保存设置 " .. option .. " = " .. tostring(parsed))
end

return M
