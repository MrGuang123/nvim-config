local M = { id = "forge", chapter = 8, title = "锻造配置", levels = {} }
local check = require("dojo.check")
local words = require("dojo.words")

local function level(id, title, generate, hints, judge, needs)
	M.levels[#M.levels + 1] = {
		id = id,
		title = title,
		scoring = "time",
		generate = generate,
		check = judge or function(ctx)
			return check.forge(ctx, ctx.puzzle.spec)
		end,
		hints = hints,
		needs = needs,
		medals = { gold = 90, silver = 180, bronze = 300 },
	}
end

local function forge(goal, code, initial, verify, extra)
	local data = extra or {}
	data.files = data.files or {}
	data.files["forge.lua"] = initial
	data.open, data.goal, data.solution, data.spec =
		"forge.lua", goal, words.replace(code), { lhs = data.lhs, verify = verify }
	data.preview = { ["forge.lua"] = code }
	data.guide = { "参考下方「目标结果」实现 forge.lua，保存或编辑后自动验证。" }
	return data
end

level("8-1", "读懂配置", function(rng)
	local kind = rng:int(1, 3)
	local suffix = rng:pick(words.identifiers) .. rng:int(10, 99)
	local path = "ANSWER-" .. suffix .. ".md"
	local questions = {
		{
			question = "用 :verbose map dw 查找定义。写下定义文件相对配置根目录的路径和行号（空格分隔）。",
			get = function()
				local map = vim.fn.maparg("dw", "n", false, true)
				local script = vim.fn.getscriptinfo({ sid = map.sid })[1]
				return (vim.fs.relpath(vim.fn.stdpath("config"), script.name) or script.name) .. " " .. map.lnum
			end,
		},
		{
			question = "用 :verbose set shiftwidth? 查看值。只写缩进宽度（整数）。",
			get = function()
				return tostring(vim.bo.shiftwidth)
			end,
		},
		{
			question = "查询 clipboard 的值。把选项值原样写入答案。",
			get = function()
				return vim.o.clipboard
			end,
		},
	}
	local selected = questions[kind]
	return {
		files = { [path] = "待填写 " .. suffix .. "\n" },
		open = path,
		goal = selected.question .. " 答案文件 " .. path,
		target = {},
		setup = function(ctx)
			ctx.puzzle.target[path] = selected.get() .. "\n"
		end,
		solution = {
			{
				keys = function(ctx)
					return "cc" .. words.literal(vim.trim(ctx.puzzle.target[path])) .. "<Esc>"
				end,
			},
		},
	}
end, {
	"先分清题目要的是映射来源，还是最终选项值。",
	"用 :verbose map、:verbose set 或 :lua =vim.o.选项 查询。",
}, check.files)

level("8-2", "写映射", function(rng)
	local kind = rng:int(1, 3)
	local name = rng:pick(words.identifiers)
	local lhs = "<F" .. rng:int(6, 10) .. ">"
	local description = "锻造 " .. name .. " " .. rng:int(1000, 9999)
	local definitions = {
		{
			desc = "把当前行移到它下面一行之后",
			rhs = '"<Cmd>move .+1<CR>"',
			options = "",
			expected = "{'second','first'}",
		},
		{
			desc = "只在当前缓冲区把当前词转大写",
			rhs = '"gUiw"',
			options = ", buffer = true",
			expected = "{'FIRST','second'}",
		},
		{
			desc = "用 expr 在行尾添加一个叹号",
			rhs = 'function() return "A!<Esc>" end',
			options = ", expr = true",
			expected = "{'first!','second'}",
		},
	}
	local selected = definitions[kind]
	local code = ('vim.keymap.set("n", %q, %s, { desc = %q%s })\n'):format(
		lhs,
		selected.rhs,
		description,
		selected.options
	)
	local verify = ([[
assert(vim.tbl_isempty(prior), "原有映射冲突")
local actual = vim.fn.maparg(lhs, "n", false, true)
assert(actual.desc and actual.desc ~= "")
%s
api.nvim_buf_set_lines(0, 0, -1, false, {"first", "second"})
api.nvim_win_set_cursor(0, {1, 0})
api.nvim_feedkeys(vim.keycode(lhs), "mx", false)
assert(vim.deep_equal(api.nvim_buf_get_lines(0, 0, -1, false), %s))
]]):format(
		kind == 2 and "assert(actual.buffer == 1)" or kind == 3 and "assert(actual.expr == 1)" or "",
		selected.expected
	)
	return forge(
		"在普通模式映射 " .. lhs .. "，" .. selected.desc .. "。带 desc，保持已有映射。",
		code,
		"-- 在这里写映射 · " .. description .. "\n",
		verify,
		{ lhs = lhs }
	)
end, {
	"先用 :map 或 maparg 检查目标键。",
	"vim.keymap.set 接受模式、键、动作和选项。buffer 与 expr 都放在选项里。",
})

level("8-3", "自动命令与用户命令", function(rng)
	local kind = rng:int(1, 3)
	local word = rng:pick(words.identifiers)
	local group = "Forge" .. word:gsub("^%l", string.upper)
	local count = rng:int(2, 7)
	if kind == 2 then
		local command = "Count" .. word:gsub("^%l", string.upper)
		local code = ([[
vim.api.nvim_create_user_command(%q, function()
	local n = 0
	for _, line in ipairs(vim.api.nvim_buf_get_lines(0, 0, -1, false)) do
		local _, hits = line:gsub("TODO", "")
		n = n + hits
	end
	print(n)
end, {})
]]):format(command)
		local verify = ([[
load()
api.nvim_buf_set_lines(0, 0, -1, false, { %q })
assert(api.nvim_get_commands({ builtin = false })[%q])
local printed, original = {}, print
_G.print = function(value) printed[#printed + 1] = tostring(value) end
local output = api.nvim_exec2(%q, { output = true }).output
_G.print = original
assert(tonumber(vim.trim(output)) == %d or tonumber(printed[#printed]) == %d)
]]):format(("TODO "):rep(count), command, command, count, count)
		return forge(
			"实现 :" .. command .. "，统计当前文件所有 TODO 的出现次数，重复加载仍可执行。",
			code,
			"-- 在这里注册命令 · " .. word .. "\n",
			verify
		)
	end
	local ft, option, value = "markdown", "wrap", "true"
	if kind == 3 then
		ft, option, value = "json", "shiftwidth", tostring(count)
	end
	local assignment = kind == 1 and "vim.wo.wrap = true" or ("vim.bo[event.buf].shiftwidth = " .. count)
	local code = ([[
local group = vim.api.nvim_create_augroup(%q, { clear = true })
vim.api.nvim_create_autocmd("FileType", {
	group = group, pattern = %q,
	callback = function(event)
		%s
	end,
})
]]):format(group, ft, assignment)
	local inspect = kind == 1 and "vim.wo.wrap" or "vim.bo.shiftwidth"
	local verify = ([[
load()
assert(#api.nvim_get_autocmds({ group = %q, event = "FileType" }) == 1)
vim.bo.filetype = %q
assert(%s == %s)
]]):format(group, ft, inspect, value)
	return forge(
		("在 %s 组注册 FileType 自动命令。%s 文件的 %s 设为 %s，重复加载后仅注册一条。"):format(
			group,
			ft,
			option,
			value
		),
		code,
		"-- 在这里注册自动命令 · " .. word .. "\n",
		verify
	)
end, {
	"用单独的 augroup 管理自动命令，便于干净重载。",
	"FileType 的 pattern 匹配文件类型，局部选项通过 vim.bo 或 vim.wo 设置。",
})

local function picker_probe(paths)
	return ([[
assert(type(candidate) == "function")
local picker = candidate()
assert(picker and picker.items)
assert(vim.wait(4000, function() return not picker:is_active() end))
local files = {}
for _, item in ipairs(picker:items()) do
	if item.file then
		local file = vim.fs.relpath(vim.uv.cwd(), vim.fs.normalize(item.file)) or item.file
		files[#files + 1] = file:gsub("^%%./", "")
	end
end
table.sort(files)
picker:close()
assert(vim.deep_equal(files, %s))
]]):format(vim.inspect(paths))
end

level(
	"8-4",
	"自定义选择器",
	function(rng)
		local kind = rng:int(1, 3)
		local word, other = unpack(rng:sample(words.identifiers, 2))
		local dir = ({ "src", "app", "lib" })[kind]
		local keep = dir .. "/" .. word .. ".ts"
		local files = {
			[keep] = "export const value = 1;\n",
			[dir .. "/tests/" .. other .. ".ts"] = "export const value = 2;\n",
			[dir .. "/" .. other .. ".txt"] = "排除\n",
			["docs/" .. word .. ".ts"] = "export const value = 3;\n",
		}
		local code = ([[
return function()
	return Snacks.picker.files({
		cwd = vim.uv.cwd(), dirs = {%q}, exclude = {"**/tests/**", "*.txt"},
	})
end
]]):format(dir)
		return forge(
			"在 forge.lua 返回一个打开 Snacks 文件选择器的函数。只检索 "
				.. dir
				.. "/，排除 tests 目录和 .txt。",
			code,
			"-- 在这里返回选择器函数 · " .. word .. "\n",
			picker_probe({ keep }),
			{ files = files }
		)
	end,
	{ "限制根目录和排除规则可以一起使用。", "Snacks.picker.files 可指定 cwd、dirs、exclude。" },
	nil,
	{ "rg" }
)

level("8-5", "调试坏配置", function(rng)
	local kind = rng:int(1, 3)
	local name = rng:pick(words.identifiers)
	local n = rng:int(3, 7)
	local sets = {
		{
			bad = "vim.o.shiftwidht = " .. n,
			good = "vim.o.shiftwidth = " .. n,
			goal = "让缩进宽度成为 " .. n .. "。",
			verify = "assert(vim.o.shiftwidth == " .. n .. ")",
		},
		{
			bad = 'return require("dojoo.check")',
			good = 'return require("dojo.check")',
			goal = "让模块返回 Dojo 检查函数表。",
			verify = 'assert(type(candidate.file_equals) == "function")',
		},
		{
			bad = 'vim.keymap.set("n","<leader>w","<Cmd>quit<CR>")',
			good = 'vim.keymap.set("n","<F9>","<Cmd>write<CR>",{ desc = "保存" })',
			goal = "改用 F9 保存，保留原有保存映射。",
			verify = 'assert(vim.deep_equal(prior, vim.fn.maparg("<leader>w", "n", false, true))); assert(vim.fn.maparg("<F9>", "n") == "<Cmd>write<CR>")',
			lhs = "<leader>w",
		},
	}
	local selected = sets[kind]
	local comment = "-- 调试记录 " .. name .. "\n"
	return forge(
		"修复 forge.lua。" .. selected.goal,
		comment .. selected.good .. "\n",
		comment .. selected.bad .. "\n",
		selected.verify,
		{ lhs = selected.lhs }
	)
end, {
	"先看 :messages 和报错定位，再检查当前选项或映射。",
	"用 :verbose set、:verbose map、:checkhealth 或 :lua = 检查真实行为。",
})

level("8-B", "打造自己的工作流", function(rng)
	local kind = rng:int(1, 3)
	local name = rng:pick(words.identifiers)
	local title = "道场笔记 " .. name .. " " .. rng:int(100, 999)
	if kind == 1 then
		local code = [[
return function()
	local text = vim.api.nvim_get_current_line()
	local name = assert(text:match("function%s+([%w_.]+)"))
	local path = vim.fn.expand("%:.")
	vim.fn.setreg("+", name .. " " .. path)
end
]]
		local files = { [name .. ".lua"] = "local function " .. name .. "() end\n" }
		local verify = ([[
local clip = {{}, "v"}
vim.g.clipboard = {
	name = "道场验证", copy = {["+"] = function(lines, kind) clip = {lines, kind} end, ["*"] = function() end},
	paste = {["+"] = function() return clip end, ["*"] = function() return {{}, "v"} end},
	cache_enabled = 0,
}
vim.fn["provider#clipboard#Executable"]()
vim.cmd.edit(%q)
candidate()
assert(vim.fn.getreg("+") == %q)
]]):format(name .. ".lua", name .. " " .. name .. ".lua")
		return forge(
			"返回一个函数，调用时复制当前行的 Lua 函数名和相对路径，空格分隔。",
			code,
			"-- 工作流 · " .. title .. "\n",
			verify,
			{ files = files }
		)
	elseif kind == 2 then
		local code = ([[
return function(day)
	day = day or os.date("%%Y-%%m-%%d")
	local path = "notes/" .. day .. ".md"
	if vim.fn.filereadable(path) == 0 then
		vim.fn.mkdir("notes", "p")
		vim.fn.writefile({ %q }, path)
	end
	vim.cmd.edit(vim.fn.fnameescape(path))
end
]]):format("# " .. title)
		local verify = ([[
candidate("2026-11-30")
assert(vim.fn.expand("%%:.") == "notes/2026-11-30.md")
assert(api.nvim_get_current_line() == %q)
vim.fn.writefile({"保留现有笔记"}, "notes/2026-11-30.md")
candidate("2026-11-30")
assert(vim.fn.readfile("notes/2026-11-30.md")[1] == "保留现有笔记")
]]):format("# " .. title)
		return forge(
			"返回一个函数，打开 notes/日期.md，默认用今天。文件缺失时以「# "
				.. title
				.. "」建立模板；接收可选日期用于测试。",
			code,
			"-- 工作流 · " .. title .. "\n",
			verify
		)
	end
	local code = [[
return function()
	return Snacks.picker.git_status({ cwd = vim.uv.cwd() })
end
]]
	local file = name .. ".txt"
	local data = forge(
		"返回一个函数，打开 Snacks 选择器，只列出当前 Git 仓库的变更文件。",
		code,
		"-- 工作流 · " .. title .. "\n",
		picker_probe({ file }),
		{
			files = { [file] = "旧值\n", ["unchanged.txt"] = "未改变\n" },
		}
	)
	local work = { [file] = title .. "\n" }
	data.git = {
		history = { { subject = "准备工作流", author = "Dojo", date = "1700000000 +0000" } },
		work = work,
		remote = name,
	}
	return data
end, {
	"先定义工作流的输入、输出和会影响的文件范围。",
	"通过小函数组合公开 API，然后让验证器运行真实操作。",
}, nil, { "git", "rg" })

return M
