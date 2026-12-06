local M = { id = "git", chapter = 7, title = "Git 工作流", levels = {} }
local check = require("dojo.check")
local words = require("dojo.words")
local stage = { "n", "<leader>gh", desc = "切换当前改动块的暂存状态" }
local stage_all = { "n", "<leader>gs", desc = "切换整个文件的暂存状态" }
local browse = { "n", ";h", desc = "查看Git改动块" }
local lazygit = { "n", ";g", desc = "打开Lazygit" }

local function history(rng, special)
	local entries = {}
	local count = rng:int(10, 30)
	local error_at = rng:int(3, count - 1)
	for i = 1, count do
		entries[i] = {
			subject = rng:pick(words.commits) .. " " .. rng:int(100, 999) .. "-" .. i,
			author = rng:pick(words.authors),
			date = ("%d +0000"):format(1700000000 + i * 86400 + rng:int(30, 1800)),
			files = i == error_at and special or nil,
		}
	end
	return entries, entries[error_at].subject
end

local function project(rng, files, open, goal, options)
	local repo, introduced = history(rng, options.historical)
	local remote = rng:pick(words.identifiers) .. "-" .. rng:int(100, 999)
	local config = { history = repo, work = options.work, remote = remote }
	local solution = options.solution
	if type(solution) == "function" then
		solution = solution(introduced, remote)
	end
	return {
		files = files,
		open = open,
		goal = goal,
		solution = solution,
		target = options.target,
		remote = remote,
		introduced = introduced,
		subjects = options.subjects,
		commits = options.commits,
		git = config,
	}
end

local function level(id, title, requires, generate, hints, judge, needs)
	M.levels[#M.levels + 1] = {
		id = id,
		title = title,
		scoring = "both",
		needs = needs or { "git" },
		requires = requires,
		generate = generate,
		hints = hints,
		check = judge,
		poll = true,
		medals = { gold = 45, silver = 90, bronze = 180 },
	}
end

local function git_ready()
	local gitsigns = package.loaded.gitsigns
	return gitsigns and #(gitsigns.get_hunks() or {}) > 0
end

local function terminal_ready()
	return vim.bo.buftype == "terminal"
end

local function terminal_shows(text)
	return terminal_ready() and table.concat(vim.api.nvim_buf_get_lines(0, 0, -1, false), "\n"):find(text, 1, true)
end

local function commit_steps(subjects, paths)
	local steps = { {
		keys = ";g",
		wait = function()
			return terminal_shows(paths[1])
		end,
	} }
	for i, subject in ipairs(subjects) do
		local path = paths[i]
		steps[#steps + 1] = {
			keys = "2/" .. path .. "<CR>",
			wait = function()
				return terminal_shows("Filter: matches for '" .. path .. "'")
			end,
		}
		steps[#steps + 1] = {
			keys = "<Space>",
			wait = function(ctx)
				local staged = check.command(ctx, { "git", "diff", "--cached", "--name-only" }, { refresh = 100 })
				return staged and vim.trim(staged) == path
			end,
		}
		steps[#steps + 1] = {
			keys = "c",
			wait = function()
				return terminal_shows("Commit summary")
			end,
		}
		steps[#steps + 1] = {
			keys = subject .. "<CR>",
			wait = function(ctx)
				local actual = check.command(ctx, { "git", "log", "-1", "--format=%s" }, { refresh = 100 })
				return actual and vim.trim(actual) == subject
			end,
		}
		if paths[i + 1] then
			steps[#steps + 1] = {
				keys = "<Esc>",
				wait = function()
					return terminal_shows(paths[i + 1])
				end,
			}
		end
	end
	steps[#steps + 1] = {
		keys = "q",
		wait = function()
			return not terminal_ready()
		end,
	}
	return steps
end

level("7-1", "改动块巡航", { browse, { "n", "]c", desc = "Next hunk" } }, function(rng)
	local kind = rng:int(1, 3)
	local names = rng:sample(words.identifiers, rng:int(10, 15))
	local path = ({ "orders.txt", "invoices.txt", "routes.txt" })[kind]
	local initial, work = {}, {}
	local deleted = rng:int(1, #names)
	for i, name in ipairs(names) do
		initial[#initial + 1] = "function " .. name .. "()"
		if i ~= deleted then
			work[#work + 1] = "function " .. name .. "_v2()"
		end
		for j = 1, 8 do
			local line = ("记录 %d.%d"):format(i, j)
			initial[#initial + 1], work[#work + 1] = line, line
		end
	end
	local answer = #names .. " " .. names[deleted]
	return project(
		rng,
		{ [path] = words.lines(initial), ["ANSWER.md"] = "待填写\n" },
		path,
		"数出 " .. path .. " 的改动块，写「块数 被删除的函数名」到 ANSWER.md。",
		{
			work = { [path] = words.lines(work) },
			target = { ["ANSWER.md"] = answer .. "\n" },
			solution = {
				{
					keys = "]c;h",
					wait = function()
						return vim.bo.filetype == "snacks_picker_input"
					end,
				},
				"<Esc>:e ANSWER.md<CR>cc" .. answer .. "<Esc>",
			},
		}
	)
end, {
	"相邻变更可能属于同一个块，数差异块标题。",
	";h 列出所有改动块，]c、[c 在文件内巡航。",
}, check.files)

level("7-2", "精确暂存", { stage }, function(rng)
	local kind = rng:int(1, 3)
	local names = rng:sample(words.identifiers, rng:int(5, 8))
	local path = names[1] .. ".txt"
	local base, work, selected, rows = {}, {}, {}, {}
	local patches, target = {}, nil
	for i, name in ipairs(names) do
		local is_fix = (i + kind) % 3 == 0
		base[#base + 1] = name .. " 原值"
		work[#work + 1] = name .. (is_fix and " 修复" or " 调试")
		if is_fix then
			rows[#rows + 1] = #base
		end
		for j = 1, 9 do
			base[#base + 1], work[#work + 1] = "上下文 " .. j, "上下文 " .. j
		end
	end
	selected = vim.deepcopy(base)
	local solve = { { keys = "", wait = git_ready } }
	for _, row in ipairs(rows) do
		selected[row] = work[row]
		patches[row] = words.lines(selected)
		solve[#solve + 1] = {
			keys = row .. "G<leader>gh",
			wait = function(ctx)
				return check.git_file(ctx, path) == patches[row]
			end,
		}
	end
	target = { [path] = words.lines(selected) }
	return project(
		rng,
		{ [path] = words.lines(base) },
		path,
		"只暂存写着「修复」的改动块，调试块留在工作区。",
		{
			work = { [path] = words.lines(work) },
			target = target,
			solution = solve,
		}
	)
end, {
	"观察每个块的标签，暂存区只应包含修复。",
	"<leader>gh 切换光标所在块，<leader>gs 切换整文件。",
}, function(ctx)
	return check.git_staged(ctx, ctx.puzzle.target)
end)

level("7-3", "审查差异", { stage_all, { "n", "<leader>dv", desc = "查看Git差异" } }, function(rng)
	local kind = rng:int(1, 3)
	local name = rng:pick(words.identifiers)
	local path = name .. ".txt"
	local value = rng:int(100, 200)
	local key = ({ "limit", "ttl", "timeout" })[kind]
	local base = ("%s=%d\n状态=旧\n"):format(key, value)
	local work = ("%s=%d\n状态=新\n"):format(key, value - rng:int(20, 80))
	local desired = ("%s=%d\n状态=新\n"):format(key, value)
	return project(
		rng,
		{ [path] = base },
		path,
		"对照工作区和提交历史。保留新状态，把 " .. key .. " 恢复到旧值，再暂存。",
		{
			work = { [path] = work },
			target = { [path] = desired },
			solution = {
				{ keys = "", wait = git_ready },
				"<leader>gdggf=lc$" .. value .. "<Esc>:w<CR>",
				{
					keys = "",
					wait = function()
						local gitsigns = package.loaded.gitsigns
						for _, hunk in ipairs(gitsigns and gitsigns.get_hunks() or {}) do
							if
								(#hunk.added.lines == 1 or hunk.added.lines[1] == key .. "=" .. value)
								and hunk.added.lines[#hunk.added.lines] == "状态=新"
							then
								return true
							end
						end
					end,
				},
				"<leader>gs",
			},
		}
	)
end, {
	"对比已有版本，找出不该一起提交的改动。",
	"<leader>dv 查看差异，修好后用 <leader>gs 暂存文件。",
}, function(ctx)
	return check.git_staged(ctx, ctx.puzzle.target)
end)

level("7-4", "提交", { lazygit }, function(rng)
	local kind = rng:int(1, 3)
	local a, b = unpack(rng:sample(words.identifiers, 2))
	local left, right = "a-" .. a .. ".txt", "b-" .. b .. ".txt"
	local target_a = a .. "=" .. rng:int(100, 999) .. "\n"
	local target_b = b .. "=" .. rng:int(100, 999) .. "\n"
	local verbs = ({ { "fix", "docs" }, { "refactor", "test" }, { "feat", "chore" } })[kind]
	local first, last = verbs[1] .. ": " .. a, verbs[2] .. ": " .. b
	return project(
		rng,
		{ [left] = a .. "=" .. rng:int(1, 99) .. "\n", [right] = b .. "=" .. rng:int(1, 99) .. "\n" },
		left,
		("拆成两次提交。先提交 %s，信息「%s」。再提交 %s，信息「%s」。"):format(
			left,
			first,
			right,
			last
		),
		{
			work = { [left] = target_a, [right] = target_b },
			subjects = { last, first },
			commits = { { [right] = target_b }, { [left] = target_a } },
			solution = commit_steps({ first, last }, { left, right }),
		}
	)
end, {
	"两个提交应各自包含一个文件。",
	";g 打开 Lazygit，在文件列表用 / 筛出文件，按空格暂存，再按 c 提交。提交后按 Esc 清除筛选。",
}, function(ctx)
	return check.git_log(ctx, ctx.puzzle.subjects, ctx.puzzle.commits)
end, { "git", "lazygit" })

level(
	"7-5",
	"考古与链接",
	{ { "n", "<leader>gb", desc = "查看当前行的Git历史" }, { "n", "<leader>gl", rhs = "<Cmd>GitLink<CR>" } },
	function(rng)
		local kind = rng:int(1, 3)
		local name, other = unpack(rng:sample(words.identifiers, 2))
		local path = name .. ".txt"
		local marker = ({ "retry", "cache", "queue" })[kind]
		local row = kind + 1
		local first = vim.tbl_map(function(i)
			return "上下文 " .. i
		end, { 1, 2, 3, 4, 5 })
		local original = marker .. "=" .. rng:int(10, 90)
		first[row] = original
		local p = project(
			rng,
			{ [path] = other .. " " .. rng:int(100, 999) .. "\n", ["ANSWER.md"] = "待填写\n" },
			path,
			("找 %s 第 %d 行是谁引入的。ANSWER.md 第一行写提交标题，第二行写当时文本。复制此行的永久链接。"):format(
				path,
				row
			),
			{
				historical = { [path] = words.lines(first) },
				solution = function(subject)
					return {
						row .. "G",
						{
							keys = "",
							wait = function()
								return vim.b.gitsigns_head ~= nil
							end,
						},
						"<leader>gb<leader>gl:e ANSWER.md<CR>cc" .. subject .. "<Esc>o" .. original .. "<Esc>",
					}
				end,
			}
		)
		p.target = { ["ANSWER.md"] = p.introduced .. "\n" .. original .. "\n" }
		p.path, p.row = path, row
		return p
	end,
	{
		"用 blame 找这行的引入提交，历史页可以查看当时文本。",
		"<leader>gb 查看当前行历史，<leader>go 或 <leader>dh 查旧版本，<leader>gl 复制永久链接。",
	},
	function(ctx)
		local ok, why = check.files(ctx)
		if not ok then
			return ok, why
		end
		local p = ctx.puzzle
		local commit, code = check.command(ctx, { "git", "rev-parse", "HEAD" }, { once = true })
		if code ~= 0 then
			return false, "正在核对提交号"
		end
		local exact = ("https://github.com/dojo-practice/%s/blob/%s/%s"):format(p.remote, vim.trim(commit), p.path)
		local url = vim.fn.getreg("+")
		return vim.startswith(url, exact) and vim.endswith(url, "#L" .. p.row),
			"剪贴板中的永久链接不符合目标"
	end
)

level(
	"7-B",
	"事故响应",
	{ stage, lazygit, { "n", ";r", desc = "搜索文件内容" }, { "n", "gd", desc = "跳到定义" } },
	function(rng)
		local kind = rng:int(1, 3)
		local a, b = unpack(rng:sample(words.identifiers, 2))
		local incident = "INC-" .. rng:int(100, 999)
		local path = "src/" .. a .. ".ts"
		local key = ({ "cap", "cooldown", "retries" })[kind]
		local value = rng:int(12, 40)
		local base = ("export const %s = 0; // %s\n"):format(key, incident)
			.. ("// 订单上下文\n"):rep(9)
			.. "export const trace = false;\n"
		local work = base:gsub("trace = false", "trace = true")
		local desired = base:gsub(" = 0;", " = " .. value .. ";")
		local message = "fix: " .. incident
		local handler = "handle_" .. b .. rng:int(10, 99)
		local probe = ".dojo-ready.ts"
		local p = project(
			rng,
			{
				["REPORT.md"] = ("# %s\n订单重试异常。入口 %s。\n%s 应为 %d。提交信息 %s。只提交修复，保留调试改动。\n"):format(
					incident,
					handler,
					key,
					value,
					message
				),
				["main.ts"] = ('import { %s } from "./src/%s.js";\nexport function %s() {\n  return %s;\n}\n'):format(
					key,
					a,
					handler,
					key
				),
				[path] = "export const " .. key .. " = 1;\n",
				["package.json"] = '{"type":"module","private":true}\n',
				["tsconfig.json"] = '{"compilerOptions":{"strict":true,"noEmit":true,"module":"NodeNext"},"include":["**/*.ts"]}\n',
				[probe] = 'export const dojoReady: number = "等待诊断";\n',
			},
			"REPORT.md",
			"根据事故报告搜索入口并追到定义，用 blame 审查后修复，精确暂存并提交。",
			{
				historical = { [path] = base },
				work = { [path] = work },
				subjects = { message },
				commits = { { [path] = desired } },
				solution = {
					{
						keys = ";r",
						wait = function()
							return vim.bo.filetype == "snacks_picker_input"
						end,
					},
					{
						keys = handler .. " -- -g main.ts",
						wait = function()
							local picker = package.loaded.snacks.picker.get()[1]
							return picker and picker:current() and vim.endswith(picker:current().file or "", "main.ts")
						end,
					},
					{
						keys = "<CR>",
						wait = function(ctx)
							return check.current_file(ctx, "main.ts")
								and #vim.lsp.get_clients({ bufnr = 0, name = "vtsls" }) > 0
						end,
					},
					{
						keys = "j^wgd",
						wait = function(ctx)
							return check.current_file(ctx, path) and git_ready()
						end,
					},
					"<leader>gbggf0cw" .. value .. "<Esc>:w<CR>",
					{
						keys = "",
						wait = function()
							local gitsigns = package.loaded.gitsigns
							local first = (gitsigns and gitsigns.get_hunks() or {})[1]
							return first and table.concat(first.added.lines, "\n"):find(" = " .. value .. ";", 1, true)
						end,
					},
					{
						keys = "gg<leader>gh",
						wait = function(ctx)
							return check.git_file(ctx, path) == desired
						end,
					},
					{
						keys = ";g",
						wait = function()
							return terminal_shows(a .. ".ts")
						end,
					},
					{
						keys = "c",
						wait = function()
							return terminal_shows("Commit summary")
						end,
					},
					{
						keys = message .. "<CR>",
						wait = function(ctx)
							local actual = check.command(ctx, { "git", "log", "-1", "--format=%s" }, { refresh = 100 })
							return actual and vim.trim(actual) == message
						end,
					},
					"q",
				},
			}
		)
		p.lsp, p.probe = "vtsls", probe
		return p
	end,
	{
		"从入口符号追到定义，用历史找出引入这一行的提交。",
		";r 搜入口，gd 跳到定义，<leader>gb 看历史，<leader>gh 精确暂存，;g 提交。",
	},
	function(ctx)
		return check.git_log(ctx, ctx.puzzle.subjects, ctx.puzzle.commits)
	end,
	{ "git", "lazygit", "rg", "node", "vtsls" }
)

return M
