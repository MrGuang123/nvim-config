local M = { id = "navigate", chapter = 5, title = "项目导航", levels = {} }
local check = require("dojo.check")
local words = require("dojo.words")
local pick = { "n", ";f", desc = "按文件名查找" }
local grep = { "n", ";r", desc = "搜索文件内容" }
local oil = { "n", "sf", desc = "打开文件浏览器和预览" }

local function level(id, title, requires, generate, hints, judge, poll)
	M.levels[#M.levels + 1] = {
		id = id,
		title = title,
		scoring = "both",
		needs = { "rg" },
		requires = requires,
		generate = generate,
		check = judge or check.files,
		hints = hints,
		poll = poll,
		medals = { gold = 30, silver = 65, bronze = 120 },
	}
end

local function source()
	local snacks = package.loaded.snacks
	return snacks and snacks.picker.get()[1]
end

local function open_picker()
	return vim.bo.filetype == "snacks_picker_input"
end

local function on_item(path)
	local picker = source()
	local item = picker and picker:current()
	return item and item.file and (item.file == path or vim.endswith(item.file, "/" .. path))
end

local function find_steps(action, query, path)
	return {
		{ keys = action, wait = open_picker },
		{
			keys = query,
			wait = function()
				return on_item(path)
			end,
		},
		{
			keys = "<CR>",
			wait = function(ctx)
				return check.current_file(ctx, path)
			end,
		},
	}
end

local function sample_files(rng, count)
	local names = rng:sample(words.identifiers, count)
	local files, paths = {}, {}
	for i, name in ipairs(names) do
		paths[i] = words.directories[(i % #words.directories) + 1] .. "/" .. name .. ".txt"
		files[paths[i]] = ("记录 %s %d\n"):format(name, rng:int(100, 999))
	end
	return files, paths
end

level("5-1", "按名找文件", { pick }, function(rng)
	local kind = rng:int(1, 3)
	local names = rng:sample(words.identifiers, 5)
	local files = { ["README.md"] = "# 搜索练习\n" }
	local count = rng:int(50, 100)
	for i = 1, count do
		local name = rng:pick(words.identifiers)
		local path = (i % 7 == 0 and ".assets/" or "src/") .. ("%s%03d.txt"):format(name, i)
		files[path] = ("构建 %d\n"):format(rng:int(1, 9999))
	end
	local points, solve = {}, {}
	for i = 1, kind + 1 do
		local dir = (i == 1 or kind == 2) and ".assets/" or "src/"
		local base = names[i] .. "-" .. rng:int(1001, 9999) .. ".txt"
		local target = dir .. base
		files[target] = ("目标文件 %s\n"):format(base)
		files["lib/" .. base:gsub("%.txt$", "-old.txt")] = "相似干扰文件\n"
		points[i] = { file = target, goal = "按文件名找到并打开 " .. target }
		if i == 1 then
			vim.list_extend(solve, find_steps(";f", "'" .. target, target))
		else
			solve[#solve + 1] = ":find " .. target .. "<CR>"
		end
	end
	return { files = files, open = "README.md", points = points, goal = points[1].goal, solution = solve }
end, {
	"部分目标藏在点开头的目录里，可按文件名直接过滤。",
	";f 打开文件选择器，输入带数字的文件名并回车。",
}, check.points)

level("5-2", "内容搜索", { grep }, function(rng)
	local kind = rng:int(1, 3)
	local files, paths = sample_files(rng, rng:int(5, 8))
	local path = paths[kind]
	local marker = ({ "invalid", "retry", "aborted" })[kind]
		.. "_"
		.. rng:pick(words.identifiers)
		.. "_"
		.. rng:int(100, 999)
	files[path] = files[path] .. "警告 " .. marker .. "\n正常结束\n"
	local goal = "搜索「" .. marker .. "」，并停在记录它的行。"
	return {
		files = files,
		open = paths[#paths],
		goal = goal,
		points = { { file = path, row = 2, goal = goal } },
		solution = find_steps(";r", marker, path),
	}
end, {
	"错误关键字在项目文件内容里，可直接搜索。",
	";r 支持正则表达式，输入这条唯一标识并回车。",
}, check.points)

local function quickfix_steps(query, resume, count)
	local matches = function()
		local picker = source()
		return picker and not picker:is_active() and #picker:items() == count
	end
	local steps = {
		{ keys = ";r", wait = open_picker },
		{ keys = query, wait = matches },
	}
	if resume then
		steps[#steps + 1] = "<Esc>"
		steps[#steps + 1] = {
			keys = ";;",
			wait = function()
				return open_picker() and matches()
			end,
		}
	end
	steps[#steps + 1] = {
		keys = function(ctx)
			ctx.previous_quickfix = vim.fn.getqflist({ id = 0 }).id
			return "<C-q>"
		end,
		wait = function(ctx)
			local list = vim.fn.getqflist({ id = 0, items = 0 })
			return list.id ~= ctx.previous_quickfix
				and #list.items == count
				and vim.iter(list.items):all(function(item)
					return vim.startswith(vim.api.nvim_buf_get_name(item.bufnr), ctx.dir .. "/")
				end)
		end,
	}
	return steps
end

level("5-3", "恢复搜索与批量修改", { grep, { "n", ";;", desc = "恢复上次搜索" } }, function(rng)
	local kind = rng:int(1, 3)
	local files, paths = sample_files(rng, rng:int(5, 8))
	local a, b = unpack(rng:sample(words.identifiers, 2))
	local old, new = "token_" .. a, "token_" .. b
	local prefix = ({ "live", "public", "release" })[kind]
	local target = {}
	for i, path in ipairs(paths) do
		local row = i % 2 == 1 and prefix or "test"
		files[path] = files[path] .. row .. " " .. old .. "\n"
		target[path] = row == prefix and files[path]:gsub(prefix .. " " .. old, prefix .. " " .. new) or files[path]
	end
	local solve = quickfix_steps(old, true, #paths)
	solve[#solve + 1] = (":cdo s/%s %s/%s %s/e | update<CR>"):format(prefix, old, prefix, new)
	return {
		files = files,
		open = paths[1],
		goal = ("只将 %s 行中的 %s 改为 %s，保留 test 行。"):format(prefix, old, new),
		target = target,
		solution = solve,
	}
end, {
	"先搜索旧标识符，保留结果供逐条审查。",
	";; 恢复搜索，选择器内 <C-q> 送入 quickfix，:cdo 修改匹配行。",
})

level("5-4", "Oil 文件管理", { oil }, function(rng)
	local kind = rng:int(1, 3)
	local dir = ({ "archive", "lib", "app" })[kind]
	local names = rng:sample(words.identifiers, 5)
	local a, b, move, removed, new =
		names[1] .. ".txt", names[2] .. ".txt", names[3] .. ".txt", names[4] .. ".txt", names[5] .. ".txt"
	local readme = dir .. "/NOTE.txt"
	return {
		files = { [readme] = "目录说明\n", [a] = "改名\n", [move] = "要移动\n", [removed] = "要删除\n" },
		open = readme,
		tree = { dir .. "/", readme, b, dir .. "/" .. move, new },
		goal = ("在 Oil 中将 %s 改为 %s，把 %s 移入 %s，删除 %s，新建 %s。"):format(
			a,
			b,
			move,
			dir,
			removed,
			new
		),
		solution = {
			{
				keys = "sf",
				wait = function()
					return vim.bo.filetype == "oil"
						and vim.bo.modifiable
						and table.concat(vim.api.nvim_buf_get_lines(0, 0, -1, false), "\n"):find("NOTE", 1, true)
				end,
			},
			{
				keys = "h",
				wait = function()
					return vim.bo.filetype == "oil"
						and vim.bo.modifiable
						and table.concat(vim.api.nvim_buf_get_lines(0, 0, -1, false), "\n"):find(a, 1, true)
				end,
			},
			{
				keys = (':%%s/%s/%s/<CR>:g/%s/d<CR>Go%s<Esc>:g/%s/normal! <C-v>"add<CR>:hide e %s/<CR>'):format(
					a,
					b,
					removed,
					new,
					move,
					dir
				),
				wait = function()
					return vim.bo.filetype == "oil"
						and vim.bo.modifiable
						and table.concat(vim.api.nvim_buf_get_lines(0, 0, -1, false), "\n"):find("NOTE", 1, true)
				end,
			},
			{
				keys = 'G"ap:w<CR>',
				wait = function()
					return vim.bo.filetype == "oil_preview" and vim.fn.maparg("y", "n", false, true).buffer == 1
				end,
			},
			{
				keys = "y",
				timeout = 10000,
				wait = function(ctx)
					return check.fs_tree(ctx, ctx.puzzle.tree)
				end,
			},
			"q",
		},
	}
end, {
	"Oil 把目录当作可编辑文本，保留行上的文件编号。",
	"sf 打开当前目录，h 到上级。编辑文件名后保存并确认，q 关闭。",
}, function(ctx)
	return check.fs_tree(ctx, ctx.puzzle.tree)
end, true)

level("5-5", "TODO 巡逻", { grep }, function(rng)
	local kind = rng:int(1, 3)
	local files, paths = sample_files(rng, rng:int(5, 8))
	local tag = ({ "P0", "P1", "URGENT" })[kind]
	local target, count = vim.deepcopy(files), 0
	for i, path in ipairs(paths) do
		if i % 2 == 1 then
			local line = "TODO: " .. tag .. " 清理 " .. rng:pick(words.identifiers)
			files[path] = line .. "\n" .. files[path]
			count = count + 1
		else
			files[path] = "FIXME: 稍后处理\n" .. files[path]
			target[path] = files[path]
		end
	end
	local solve = quickfix_steps("^TODO: " .. tag, false, count)
	solve[#solve + 1] = ":cdo d | update<CR>"
	return {
		files = files,
		open = paths[2],
		goal = "处理并删除优先级 " .. tag .. " 的 TODO，保留其他注释和内容。",
		target = target,
		solution = solve,
	}
end, {
	"先只筛选本次要处理的优先级。",
	"用 ;r 搜优先级，或用 :TodoQuickFix 查看全项目的 TODO，再逐条处理。",
})

level(
	"5-B",
	"一条报错",
	{ grep, pick, oil },
	function(rng)
		local kind = rng:int(1, 3)
		local files, paths = sample_files(rng, rng:int(6, 9))
		local path = paths[rng:int(2, #paths)]
		local name = rng:pick(words.identifiers)
		local marker = ("INC-%d"):format(rng:int(101, 998))
		local option = ({ "timeout", "attempts", "workers" })[kind]
		local value = rng:int(11, 99)
		local log = ("错误：%s\n跟踪标记：%s\n%s 应为 %d\n怀疑项：%s\n"):format(
			rng:pick(words.errors),
			marker,
			option,
			value,
			paths[1]
		)
		files["REPORT.txt"] = log
		files[path] = ("%s %s\n%s=%d\n"):format(marker, name, option, value - rng:int(2, 10))
		local solve = find_steps(";r", marker, path)
		-- 日志中也有标记，排除报告文件即可定位真正的实现。
		solve[2].keys = marker .. " -- -g !REPORT.txt"
		solve[#solve + 1] = "jf=lc$" .. value .. "<Esc>"
		return {
			files = files,
			open = "REPORT.txt",
			target = { [path] = (files[path]:gsub("=%d+\n$", "=" .. value .. "\n")) },
			goal = "根据 REPORT.txt 的跟踪标记定位并修复错误的配置值。",
			solution = solve,
		}
	end,
	{ "先区分用户报告和实现文件。", ";r 搜跟踪标记，选择器的 -- 后可传文件过滤条件。" }
)

return M
