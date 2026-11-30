local M = {}
local api, uv = vim.api, vim.uv
local dir = vim.fs.joinpath(vim.fn.stdpath("state"), "dojo")
local marker = vim.fs.joinpath(dir, "track-on")
local active

local shortcuts = {
	{ "]]", 5 },
	{ "[[", 4 },
	{ ";f", 5 },
	{ ";r", 5 },
	{ ";;", 3 },
	{ "sf", 4 },
	{ "<leader>gh", 2 },
	{ "<leader>cr", 1 },
	{ "<leader>go", 2 },
	{ "<leader>ca", 2 },
	{ "gd", 5 },
	{ "gr", 4 },
	{ "K", 3 },
	{ "<C-o>", 5, true },
	{ "*", 4, true },
	{ ".", 5, true },
	{ "ciw", 4, true },
	{ "f", 5, true },
	{ "%", 4, true },
	{ "zz", 4, true },
}
local achievements = {
	["no-arrows"] = "戒掉方向键",
	["search-fifty"] = "搜索达人",
	["cross-file-rename"] = "跨文件重命名",
	["stage-hunk"] = "精确提交",
	["git-archaeology"] = "考古学家",
}

local function date(offset)
	local now = os.date("*t")
	now.hour, now.min, now.sec, now.day = 12, 0, 0, now.day + (offset or 0)
	return os.date("%Y-%m-%d", os.time(now))
end

local function read(name)
	local path = vim.fs.joinpath(dir, name)
	if uv.fs_stat(path) then
		local ok, value = pcall(function()
			return vim.json.decode(table.concat(vim.fn.readfile(path), "\n"))
		end)
		if ok and type(value) == "table" then
			return value
		end
	end
	return {}
end

local function write(name, payload)
	vim.fn.mkdir(dir, "p", 448)
	local path = vim.fs.joinpath(dir, name)
	local temp = path .. "." .. uv.os_getpid() .. ".tmp"
	local ok = vim.fn.writefile({ vim.json.encode(payload) }, temp) == 0
	if ok then
		ok = uv.fs_rename(temp, path)
	end
	if not ok then
		uv.fs_unlink(temp)
		vim.notify("Dojo：无法写入日常统计，请检查状态目录权限。", vim.log.levels.WARN)
	end
	return ok
end

local function raw(lhs)
	return vim.keycode(lhs:gsub("<[Ll]eader>", function()
		return vim.g.mapleader or "\\"
	end))
end

function M.key(lhs)
	return vim.fn.keytrans(raw(lhs)):gsub("^ ", "<Space>")
end

local function award(id)
	local data = read("save.json")
	data.version = data.version or 1
	data.achievements = data.achievements or {}
	if not data.achievements[id] then
		data.achievements[id] = date()
		if write("save.json", data) then
			vim.notify("Dojo 成就 · " .. achievements[id])
		end
	end
end

local function registered(lhs)
	return not vim.tbl_isempty(vim.fn.maparg(lhs, "n", false, true))
end

local function rebuild(state)
	state.mapping, state.arrows, state.typed = {}, {}, ""
	for _, mode in ipairs({ "n", "i", "x", "v" }) do
		state.mapping[mode] = {}
		for _, map in ipairs(api.nvim_get_keymap(mode)) do
			if mode ~= "i" or map.lhs:match("^<[^<>]+>") then
				state.mapping[mode][raw(map.lhs)] = M.key(map.lhs)
			end
		end
	end
	for _, entry in ipairs(shortcuts) do
		if entry[3] or registered(entry[1]) then
			state.mapping.n[raw(entry[1])] = M.key(entry[1])
		end
	end
	for _, arrow in ipairs({ "<Up>", "<Down>", "<Left>", "<Right>" }) do
		state.arrows[raw(arrow)] = arrow
	end
	state.rename, state.stage, state.history = M.key("<leader>cr"), M.key("<leader>gh"), M.key("<leader>go")
	state.search = M.key(";r")
	state.sandbox = vim.fs.joinpath(vim.fn.stdpath("cache"), "dojo", "sandbox") .. "/"
end

local function day_counts(state, day)
	local counts = vim.deepcopy(state.base[day] or {})
	for name, count in pairs(state.delta[day] or {}) do
		counts[name] = (counts[name] or 0) + count
	end
	return counts
end

local function flush(state)
	if not next(state.delta) then
		return
	end
	local counts = read("stats.json")
	local today = date()
	for day, delta in pairs(state.delta) do
		counts[day] = counts[day] or {}
		for name, count in pairs(delta) do
			counts[day][name] = (counts[day][name] or 0) + count
		end
	end
	for day in pairs(counts) do
		if day < date(-89) then
			counts[day] = nil
		end
	end
	if not write("stats.json", counts) then
		return
	end
	state.base, state.delta = counts, {}
	local days_without_arrows = 0
	for i = 0, 6 do
		local day = counts[date(-i)]
		local arrows = day
			and ((day["<Up>"] or 0) + (day["<Down>"] or 0) + (day["<Left>"] or 0) + (day["<Right>"] or 0))
		if arrows ~= 0 then
			break
		end
		days_without_arrows = days_without_arrows + 1
	end
	if days_without_arrows == 7 then
		award("no-arrows")
	end
	if ((counts[today] or {})[state.search] or 0) >= 50 then
		award("search-fifty")
	end
end

local function watch_rename(state)
	local original = {}
	for _, buf in ipairs(api.nvim_list_bufs()) do
		if api.nvim_buf_is_loaded(buf) then
			original[buf] = api.nvim_buf_get_changedtick(buf)
		end
	end
	local tab = api.nvim_get_current_tabpage()
	local root = vim.fs.root(0, { ".git", "tsconfig.json", "package.json", "Cargo.toml" }) or vim.fn.getcwd()
	local function poll(remaining)
		if active ~= state or api.nvim_get_current_tabpage() ~= tab then
			return
		end
		local changed = 0
		for _, buf in ipairs(api.nvim_list_bufs()) do
			local path = api.nvim_buf_get_name(buf)
			if
				vim.startswith(path, root .. "/")
				and api.nvim_buf_is_loaded(buf)
				and vim.bo[buf].buftype == ""
				and api.nvim_buf_get_changedtick(buf) ~= (original[buf] or api.nvim_buf_get_changedtick(buf))
			then
				changed = changed + 1
			end
		end
		if changed >= 2 then
			award("cross-file-rename")
		elseif remaining > 0 then
			vim.defer_fn(function()
				poll(remaining - 1)
			end, 500)
		end
	end
	vim.defer_fn(function()
		poll(20)
	end, 500)
end

local function watch_stage(state)
	local cwd = vim.fs.root(0, ".git")
	local file = cwd and vim.fs.relpath(cwd, api.nvim_buf_get_name(0))
	if not file or vim.fn.executable("git") ~= 1 then
		return
	end
	local command = { "git", "diff", "--cached", "--", file }
	vim.system(command, { cwd = cwd, text = true }, function(before)
		vim.defer_fn(function()
			if active ~= state or before.code ~= 0 then
				return
			end
			vim.system(
				command,
				{ cwd = cwd, text = true },
				vim.schedule_wrap(function(after)
					if
						active == state
						and after.code == 0
						and after.stdout ~= before.stdout
						and after.stdout:find("\n@@", 1, true)
					then
						award("stage-hunk")
					end
				end)
			)
		end, 750)
	end)
end

local function watch_history(state)
	local tab = api.nvim_get_current_tabpage()
	vim.defer_fn(function()
		local name = api.nvim_buf_get_name(0)
		if active == state and api.nvim_get_current_tabpage() ~= tab and name:match("^gitsigns://") then
			award("git-archaeology")
		end
	end, 800)
end

function M.setup()
	if active then
		return
	end
	local state = { base = read("stats.json"), delta = {}, day = date() }
	state.ns = api.nvim_create_namespace("dojo.track")
	state.group = api.nvim_create_augroup("DojoTrack", { clear = true })
	active = state
	rebuild(state)
	api.nvim_create_autocmd("VimEnter", {
		group = state.group,
		once = true,
		callback = function()
			rebuild(state)
		end,
	})
	api.nvim_create_autocmd("VimLeavePre", {
		group = state.group,
		callback = function()
			flush(state)
		end,
	})
	state.timer = assert(uv.new_timer())
	state.timer:start(
		30000,
		30000,
		vim.schedule_wrap(function()
			if active == state then
				state.day = date()
				flush(state)
			end
		end)
	)
	vim.on_key(function(_, typed)
		if typed == "" then
			return
		end
		local game = package.loaded["dojo.engine"]
		local ctx = game and game.current()
		if ctx and ctx.tabs and ctx.tabs[api.nvim_get_current_tabpage()] then
			return
		end
		local mode = api.nvim_get_mode().mode:sub(1, 1)
		local keys = state.mapping[mode]
		if not keys then
			state.typed = ""
			return
		end
		local name = state.arrows[typed] or keys[typed]
		if not name and mode == "n" then
			-- 只识别白名单的原生命令，插入和命令行输入从不进入这里。
			state.typed = (state.typed .. typed):sub(-3)
			if state.typed:sub(-3) == "ciw" then
				name = "ciw"
				state.typed = ""
			elseif state.typed:sub(-2) == "zz" then
				name = "zz"
				state.typed = ""
			end
		else
			state.typed = ""
		end
		if name then
			local day = state.day
			state.delta[day] = state.delta[day] or {}
			state.delta[day][name] = (state.delta[day][name] or 0) + 1
			if name == state.rename then
				vim.schedule(function()
					watch_rename(state)
				end)
			end
			if name == state.stage then
				vim.schedule(function()
					watch_stage(state)
				end)
			end
			if name == state.history then
				local tab = api.nvim_get_current_tabpage()
				vim.schedule(function()
					if api.nvim_get_current_tabpage() == tab then
						watch_history(state)
					end
				end)
			end
		end
	end, state.ns)
end

function M.set(option)
	if option == "on" then
		vim.fn.mkdir(dir, "p", 448)
		assert(vim.fn.writefile({}, marker) == 0, "无法保存日常统计开关")
		M.setup()
		vim.notify("Dojo：已开启日常快捷键统计。")
	elseif option == "off" then
		if uv.fs_stat(marker) then
			assert(uv.fs_unlink(marker), "无法删除日常统计开关")
		end
		if active then
			local state = active
			active = nil
			vim.on_key(nil, state.ns)
			state.timer:stop()
			state.timer:close()
			api.nvim_del_augroup_by_id(state.group)
			flush(state)
		end
		vim.notify("Dojo：已关闭日常快捷键统计。")
	else
		vim.notify("Dojo：使用 :Dojo track on 或 :Dojo track off。")
	end
end

function M.counts()
	local result = {}
	local base = active and active.base or read("stats.json")
	for day, keys in pairs(base) do
		if day >= date(-89) then
			for name, count in pairs(keys) do
				result[name] = (result[name] or 0) + count
			end
		end
	end
	for _, keys in pairs(active and active.delta or {}) do
		for name, count in pairs(keys) do
			result[name] = (result[name] or 0) + count
		end
	end
	return result
end

function M.task_lines()
	if not active then
		return {}
	end
	local day = date()
	local tasks = active.tasks
	if not tasks or active.task_day ~= day then
		local old, options = {}, {}
		for d, entries in pairs(active.base) do
			if d < day then
				for key, count in pairs(entries) do
					old[key] = (old[key] or 0) + count
				end
			end
		end
		for _, spec in ipairs(shortcuts) do
			if spec[3] or registered(spec[1]) then
				local key = M.key(spec[1])
				options[#options + 1] = { key, spec[2], old[key] or 0 }
			end
		end
		table.sort(options, function(a, b)
			return a[3] == b[3] and a[1] < b[1] or a[3] < b[3]
		end)
		tasks = {}
		local first_count = options[1] and options[1][3] or 0
		local ties = 0
		for _, row in ipairs(options) do
			if row[3] ~= first_count then
				break
			end
			ties = ties + 1
		end
		if ties > 1 then
			for _ = 1, tonumber(day:sub(-2)) % ties do
				table.insert(options, ties, table.remove(options, 1))
			end
		end
		for i = 1, math.min(3, #options) do
			tasks[i] = options[i]
		end
		active.tasks, active.task_day = tasks, day
	end
	local counts = day_counts(active, day)
	return vim.tbl_map(function(task)
		return ("日常任务 · %s  %d/%d"):format(task[1], math.min(counts[task[1]] or 0, task[2]), task[2])
	end, tasks)
end

function M.progress_line()
	local tasks = M.task_lines()
	return #tasks > 0 and table.concat(tasks, "\n") or nil
end

return M
