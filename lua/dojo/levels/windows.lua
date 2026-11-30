local M = { id = "windows", chapter = 4, title = "窗口、缓冲区与标签页", levels = {} }
local api = vim.api
local check = require("dojo.check")
local words = require("dojo.words")

local maps = {
	horizontal = { "n", "ss", rhs = "<Cmd>split<CR>" },
	vertical = { "n", "sv", rhs = "<Cmd>vsplit<CR>" },
	tab = { "n", "te", rhs = "<Cmd>tabedit<CR>" },
	next = { "n", "<Tab>", rhs = "<Cmd>tabnext<CR>" },
	close = { "n", "sc", rhs = "<C-W>c" },
}

local function level(id, title, requires, gen, judge, hints)
	M.levels[#M.levels + 1] = {
		id = id,
		title = title,
		scoring = "keys",
		generate = gen,
		check = judge,
		requires = requires,
		hints = hints,
		medals = { gold = 25, silver = 50, bronze = 110 },
	}
end

local function initial(rng, count)
	local names = rng:sample(words.identifiers, count)
	local paths, files = {}, {}
	for i, name in ipairs(names) do
		paths[i] = name .. ".txt"
		files[paths[i]] = ("%s=%d\n"):format(name, rng:int(100, 999))
	end
	return paths, files
end

local function edit(path)
	return ":e " .. path .. "<CR>"
end

level("4-1", "分屏与穿梭", { maps.horizontal, maps.vertical }, function(rng)
	local kind = rng:int(1, 3)
	local p, files = initial(rng, kind + 1)
	local solve, goal, shape
	if kind == 1 then
		shape, solve = { "row", { p[1], p[2] } }, "sv" .. edit(p[2])
		goal = "左右分屏。左边 " .. p[1] .. "，右边 " .. p[2] .. "。"
	elseif kind == 2 then
		shape = { "col", { p[1], { "row", { p[2], p[3] } } } }
		solve = "ss" .. edit(p[2]) .. "sv" .. edit(p[3])
		goal = ("上方 %s，下方左右并排 %s、%s。"):format(unpack(p))
	else
		shape = { "row", { { "col", { p[1], p[3] } }, { "col", { p[2], p[4] } } } }
		solve = "sv" .. edit(p[2]) .. "ss" .. edit(p[4]) .. "shskss" .. edit(p[3])
		goal = ("左右各一列。左边从上到下 %s、%s，右边从上到下 %s、%s。"):format(
			p[1],
			p[3],
			p[2],
			p[4]
		)
	end
	return { files = files, open = p[1], goal = goal, solution = solve, shape = shape }
end, function(ctx)
	return check.layout(ctx, ctx.puzzle.shape)
end, {
	"先读清楚布局是左右还是上下，再决定分屏顺序。",
	"ss 向下分屏，sv 向右分屏，sh/sj/sk/sl 切换窗口。",
})

level("4-2", "标签页", { maps.tab, maps.next, { "n", "<S-Tab>", rhs = "<Cmd>tabprevious<CR>" } }, function(rng)
	local kind = rng:int(1, 3)
	local p, files = initial(rng, kind == 3 and 3 or 2)
	local target, solve = {}, ""
	local flag = ({ "通过", "归档", "交接" })[kind] .. rng:int(10, 99)
	for i, path in ipairs(p) do
		target[path] = files[path]:gsub("\n$", " " .. flag .. "\n")
		if i > 1 then
			solve = solve .. "te" .. edit(path)
		end
	end
	solve = solve .. ("<S-Tab>"):rep(#p - 1)
	for i = 1, #p do
		solve = solve .. "A " .. flag .. "<Esc>" .. (i < #p and "<Tab>" or "")
	end
	return {
		files = files,
		open = p[1],
		target = target,
		tabs = p,
		solution = solve,
		goal = ("按顺序各开一个标签页：%s。每个文件的行尾加空格和「%s」。"):format(
			table.concat(p, "、"),
			flag
		),
	}
end, function(ctx)
	local ok, why = check.tabs(ctx, ctx.puzzle.tabs)
	if not ok then
		return ok, why
	end
	return check.files(ctx)
end, {
	"用标签页分别保存各组窗口，再逐个修改。",
	"te 新开标签页，Tab 向后切换，Shift+Tab 向前切换。",
})

level(
	"4-3",
	"缓冲区",
	{ { "n", "<leader>bd", desc = "关闭隐藏缓冲区" }, { "n", "\\\\", desc = "选择缓冲区" } },
	function(rng)
		local kind = rng:int(1, 3)
		local p, files = initial(rng, rng:int(11, 15))
		local dirty_index = kind + 2
		local preserved = files[p[dirty_index]]:gsub("\n$", " 待保存\n")
		local initial_map = "<leader>bd"
		return {
			files = files,
			open = p[1],
			target = { [p[dirty_index]] = preserved },
			keep = { p[2], p[dirty_index] },
			goal = ("切到 %s，清理所有其他未修改的隐藏缓冲区，保留 %s 中未保存的改动。"):format(
				p[2],
				p[dirty_index]
			),
			solution = edit(p[2]) .. initial_map,
			setup = function(ctx)
				for i, path in ipairs(p) do
					if i > 1 then
						local b = vim.fn.bufadd(vim.fs.joinpath(ctx.dir, path))
						vim.fn.bufload(b)
						vim.bo[b].buflisted = true
						if i == dirty_index then
							api.nvim_buf_set_lines(b, 0, -1, false, { preserved:sub(1, -2) })
						end
					end
				end
				-- 原映射按全局已列出缓冲区工作，临时过滤列表可保护日常工作。
				local configured = vim.fn.maparg(initial_map, "n", false, true).callback
				for b in pairs(ctx.buffers) do
					vim.keymap.set("n", initial_map, function()
						local hidden = {}
						for _, info in ipairs(vim.fn.getbufinfo({ buflisted = 1 })) do
							if not ctx.buffers[info.bufnr] then
								hidden[#hidden + 1] = info.bufnr
								vim.bo[info.bufnr].buflisted = false
							end
						end
						local ok = pcall(configured)
						for _, buf in ipairs(hidden) do
							if api.nvim_buf_is_valid(buf) then
								vim.bo[buf].buflisted = true
							end
						end
						if not ok then
							vim.notify("Dojo：未能执行缓冲区清理映射。", vim.log.levels.WARN)
						end
					end, { buffer = b, desc = "关闭隐藏缓冲区" })
				end
			end,
		}
	end,
	function(ctx)
		local ok, why = check.current_file(ctx, ctx.puzzle.keep[1])
		if not ok then
			return ok, why
		end
		local dirty = check.buffer(ctx, ctx.puzzle.keep[2])
		if dirty <= 0 or not vim.bo[dirty].modified or not check.files(ctx) then
			return false, "待保存的改动需要完整保留"
		end
		for b in pairs(ctx.buffers) do
			if api.nvim_buf_is_valid(b) and vim.bo[b].buflisted and b ~= api.nvim_get_current_buf() and b ~= dirty then
				return false, "仍有可关闭的隐藏缓冲区"
			end
		end
		return true
	end,
	{
		"找出活动缓冲区与未保存的缓冲区。",
		"按两次反斜杠选择缓冲区，再按 <leader>bd 清理隐藏项。",
	}
)

level(
	"4-4",
	"浮窗工具",
	{ { "n", "<C-_>", desc = "显示或收起项目终端" }, { "n", "<leader>j", desc = "浮窗打开 package.json" } },
	function(rng)
		local kind = rng:int(1, 3)
		local name = rng:pick(words.identifiers)
		local command = "echo " .. name .. "-" .. rng:int(100, 999)
		local script = ({ "verify", "check", "prepare" })[kind] .. rng:int(1, 9)
		local version = ("%d.%d.%d"):format(rng:int(1, 9), rng:int(1, 9), rng:int(1, 9))
		local ask = kind == 2 and script or version
		local answer = command:sub(6) .. " " .. ask
		return {
			files = {
				["ANSWER.md"] = "待填写\n",
				["package.json"] = vim.json.encode({ name = name, version = version, scripts = { [script] = command } })
					.. "\n",
			},
			open = "ANSWER.md",
			target = { ["ANSWER.md"] = answer .. "\n" },
			goal = ("用浮动终端运行 %s。从 package.json 读出%s，将「终端输出 %s」写入 ANSWER.md，收起终端。"):format(
				command,
				kind == 2 and "脚本名" or "版本号",
				kind == 2 and "脚本名" or "版本号"
			),
			solution = {
				{
					keys = "<C-_>",
					wait = function()
						return vim.bo.buftype == "terminal"
					end,
				},
				{
					keys = command .. "<CR>",
					wait = function()
						return table.concat(api.nvim_buf_get_lines(0, 0, -1, false), "\n"):find(command:sub(6), 1, true)
					end,
				},
				"<C-_><leader>jqcc" .. answer .. "<Esc>",
			},
		}
	end,
	function(ctx)
		for _, tab in ipairs(api.nvim_list_tabpages()) do
			if ctx.tabs[tab] then
				for _, win in ipairs(api.nvim_tabpage_list_wins(tab)) do
					if vim.bo[api.nvim_win_get_buf(win)].buftype == "terminal" then
						return false, "请收起终端"
					end
				end
			end
		end
		return check.files(ctx)
	end,
	{
		"终端和包配置都是临时视图，读到答案后收起。",
		"<C-/> 切换终端，<leader>j 查看 package.json，q 关闭包配置。",
	}
)

level("4-B", "布局大师", { maps.vertical, maps.tab }, function(rng)
	local kind = rng:int(1, 3)
	local p, files = initial(rng, 3)
	local one = rng:int(100, 999)
	local key = ({ "retries", "workers", "timeout" })[kind]
	files[p[1]], files[p[2]], files[p[3]] =
		key .. "=" .. one .. "\n", key .. "=" .. (one - rng:int(1, 70)) .. "\n", key .. "=" .. one .. "\n"
	return {
		files = files,
		open = p[1],
		target = { [p[2]] = files[p[1]] },
		goal = ("左右对照 %s 和 %s，另开标签页核对 %s。统一 %s 后留下原标签页和左右两窗。"):format(
			p[1],
			p[2],
			p[3],
			key
		),
		solution = "sv" .. edit(p[2]) .. "te" .. edit(p[3]) .. ":tabclose<CR>0f=lc$" .. one .. "<Esc>",
		layout = { "row", { p[1], p[2] } },
	}
end, function(ctx)
	local ok, why = check.layout(ctx, ctx.puzzle.layout)
	if not ok then
		return ok, why
	end
	local count = 0
	for tab in pairs(ctx.tabs) do
		if api.nvim_tabpage_is_valid(tab) then
			count = count + 1
		end
	end
	if count ~= 1 then
		return false, "还有多余的练习标签页"
	end
	return check.files(ctx)
end, {
	"为对照保留两个窗口，核对组放到单独的标签页。",
	"用 sv、te 查看各文件，核对过后用 :tabclose 关闭临时标签页。",
})

return M
