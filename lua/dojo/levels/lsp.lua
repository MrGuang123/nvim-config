local M = { id = "lsp", chapter = 6, title = "代码智能", levels = {} }
local check = require("dojo.check")
local words = require("dojo.words")

local function project(name, files, open, cursor, goal, target, solution)
	files["package.json"] = '{"name":"' .. name .. '","private":true,"type":"module"}\n'
	files["tsconfig.json"] =
		'{"compilerOptions":{"strict":true,"noEmit":true,"module":"NodeNext","target":"ES2022"},"include":["**/*.ts"]}\n'
	files["README.md"] = "# 订单练习项目\n"
	if open ~= "values.ts" then
		-- 无错文件未必收到空的诊断通知，因此用隔离的类型错误确认服务就绪。
		files[".dojo-ready.ts"] = 'export const dojoReady: number = "等待诊断"\n'
	end
	return {
		files = files,
		open = open,
		cursor = cursor,
		goal = goal,
		target = target,
		solution = solution,
		lsp = "vtsls",
		probe = files[".dojo-ready.ts"] and ".dojo-ready.ts",
	}
end

local function level(id, title, requires, generate, hints, judge)
	M.levels[#M.levels + 1] = {
		id = id,
		title = title,
		scoring = "both",
		needs = { "node", "vtsls" },
		requires = requires,
		generate = generate,
		hints = hints,
		check = judge or check.files,
		medals = { gold = 35, silver = 75, bronze = 150 },
	}
end

level(
	"6-1",
	"定义与引用",
	{ { "n", "gd", desc = "跳到定义" }, { "n", "gr", desc = "查找引用" } },
	function(rng)
		local kind = rng:int(1, 3)
		local name, path = unpack(rng:sample(words.identifiers, 2))
		local n = rng:int(2, 5)
		local def = ("export function %s(value: number): number { return value * %d }\n"):format(name, rng:int(2, 9))
		local file = ({ "src/", "lib/", "app/" })[kind] .. path .. ".ts"
		local lines = { ("import { %s } from './%s.js'"):format(name, file:sub(1, -4)) }
		for i = 1, n do
			lines[#lines + 1] = ("export const result%d = %s(%d)"):format(i, name, rng:int(10, 99))
		end
		local target = file .. " " .. n
		return project(
			name,
			{ [file] = def, ["main.ts"] = words.lines(lines), ["ANSWER.md"] = "待填写\n" },
			"main.ts",
			{ 2, #"export const result1 = " },
			("找出 %s 的定义文件和调用次数（不含导入）。在 ANSWER.md 写「相对路径 次数」。"):format(
				name
			),
			{ ["ANSWER.md"] = target .. "\n" },
			{
				{
					keys = "gd",
					wait = function(ctx)
						return check.current_file(ctx, file)
					end,
				},
				":e ANSWER.md<CR>cc" .. target .. "<Esc>",
			}
		)
	end,
	{ "先找定义，再数调用位置。", "gd 跳到定义，gr 列出引用，<C-o> 回到原处。" }
)

level(
	"6-4",
	"诊断清零",
	{ { "n", ";e", desc = "查看诊断" }, { "n", "<C-j>", desc = "调到下一条诊断" } },
	function(rng)
		local kind = rng:int(1, 3)
		local names = rng:sample(words.identifiers, rng:int(3, 6))
		local lines, target, solution = {}, {}, {}
		for i, name in ipairs(names) do
			local value = tostring(rng:int(10, 99))
			local prefix = "export const " .. name .. ": number = "
			local wrong = ({ '"' .. value .. '"', "false", "'" .. value .. "'" })[kind]
			lines[i] = prefix .. wrong
			target[i] = prefix .. value
			solution[i] = ("%dG0f=2lc$%s<Esc>"):format(i, value)
		end
		local puzzle = project(
			names[1],
			{ ["values.ts"] = words.lines(lines), ["index.ts"] = "export * from './values.js'\n" },
			"values.ts",
			{ 1, 0 },
			"将所有错误值改为数字，让项目无错误诊断。布尔值所在行改为对应提示中的数字。\n目标数字："
				.. table.concat(
					vim.tbl_map(function(line)
						return line:match("%d+$")
					end, target),
					"、"
				),
			{ ["values.ts"] = words.lines(target) },
			table.concat(solution)
		)
		return puzzle
	end,
	{ "用诊断列表定位不符合类型的值。", ";e 打开诊断列表，<C-j> 跳到下一条。" },
	function(ctx)
		local ok, why = check.files(ctx)
		if not ok then
			return ok, why
		end
		return check.diagnostics(ctx, 0)
	end
)

level(
	"6-6",
	"重命名符号与文件",
	{ { "n", "<leader>cr", desc = "重命名符号" }, { "n", "<leader>cR", desc = "重命名文件" } },
	function(rng)
		local kind = rng:int(1, 3)
		local name, new, old_path, new_path = unpack(rng:sample(words.identifiers, 4))
		local dir = ({ "src", "lib", "internal" })[kind]
		local old_file, new_file = dir .. "/" .. old_path .. ".ts", dir .. "/" .. new_path .. ".ts"
		local value = rng:int(1, 50)
		local definition = function(symbol)
			return ("export function %s(): number {\n  return %d;\n}\n"):format(symbol, value)
		end
		local usage = function(symbol, file)
			return ('import { %s } from "./%s/%s.js";\nexport const result = %s();\n'):format(symbol, dir, file, symbol)
		end
		return project(
			name,
			{ [old_file] = definition(name), ["main.ts"] = usage(name, old_path) },
			old_file,
			{ 1, #"export function " },
			("将 %s 改为 %s，将 %s 改为 %s，更新导入。"):format(name, new, old_file, new_file),
			{ [new_file] = definition(new), ["main.ts"] = usage(new, new_path) },
			{
				{
					keys = "<leader>cr",
					prompt = "<C-u>" .. new .. "<CR>",
					wait = function(ctx)
						return (check.text(ctx, old_file) or ""):find(new, 1, true)
					end,
				},
				":wa<CR>",
				{
					keys = "<leader>cR",
					prompt = "<C-u>" .. new_file .. "<CR>",
					wait = function(ctx)
						return vim.uv.fs_stat(vim.fs.joinpath(ctx.dir, new_file))
					end,
				},
			}
		)
	end,
	{
		"先改符号名称，再改文件路径。",
		"<leader>cr 重命名符号，<leader>cR 重命名文件并更新引用。",
	},
	function(ctx)
		local ok, why = check.files(ctx)
		if not ok then
			return ok, why
		end
		if vim.uv.fs_stat(vim.fs.joinpath(ctx.dir, ctx.puzzle.open)) then
			return false, "原文件仍然存在"
		end
		return check.diagnostics(ctx, 0)
	end
)

level(
	"6-2",
	"源码定义与调用者",
	{ { "n", "gI", desc = "调到源码定义或实现" }, { "n", ";c", desc = "查看谁调用了当前函数" } },
	function(rng)
		local kind = rng:int(1, 3)
		local name, mod, first, second = unpack(rng:sample(words.identifiers, 4))
		local dir = ({ "adapter", "local", "sdk" })[kind]
		local file = dir .. "/" .. mod .. ".js"
		local numeric = rng:int(2, 9)
		local source = ("export function %s(value) { return value * %d }\n"):format(name, numeric)
		local declaration = ("export declare function %s(value: number): number;\n"):format(name)
		local main = ("import { %s } from './%s'\nexport function %s() { return %s(1) }\nexport function %s() { return %s(2) }\n"):format(
			name,
			file,
			first,
			name,
			second,
			name
		)
		local names = { first, second }
		table.sort(names)
		local answer = file .. " " .. table.concat(names, " ")
		return project(
			mod,
			{
				[file] = source,
				[file:gsub("%.js$", ".d.ts")] = declaration,
				["main.ts"] = main,
				["ANSWER.md"] = "待填写\n",
			},
			"main.ts",
			{ 1, 9 },
			("找 %s 的 JavaScript 实现和直接调用它的函数。在 ANSWER.md 写「实现路径 调用者1 调用者2」，调用者按字母排序。"):format(
				name
			),
			{ ["ANSWER.md"] = answer .. "\n" },
			{
				{
					keys = "gI",
					wait = function(ctx)
						return check.current_file(ctx, file)
					end,
				},
				":e ANSWER.md<CR>cc" .. answer .. "<Esc>",
			}
		)
	end,
	{ "类型声明里可能没有真实函数体。", "gI 找源码定义，;c 查看谁调用了该函数。" }
)

level(
	"6-3",
	"引用巡航与文档",
	{ { "n", "]]", desc = "调到下一处符号引用" }, { "n", "K", desc = "查看文档" } },
	function(rng)
		local kind = rng:int(1, 3)
		local name, wrong, good = unpack(rng:sample(words.identifiers, 3))
		local typename = ({ "string", "number", "boolean" })[kind]
		local literal = ({ '"ready"', tostring(rng:int(10, 99)), "true" })[kind]
		local start = ("export function %s(%s: %s): %s { return %s }"):format(name, good, typename, typename, good)
		local lines = { start }
		for i = 1, rng:int(15, 23) do
			lines[i + 1] = ("export const value%d = %s(%s)"):format(i, name, i % (kind + 2) == 0 and wrong or literal)
		end
		local text = words.lines(lines)
		local fixture = project(
			name,
			{ ["main.ts"] = text, ["ANSWER.md"] = "待填写\n" },
			"main.ts",
			{ 1, #"export function " },
			("巡查 %s 的调用，把未声明的参数 %s 改为 %s。再在 ANSWER.md 写出参数类型。"):format(
				name,
				wrong,
				literal
			),
			{ ["main.ts"] = text:gsub(wrong, literal), ["ANSWER.md"] = typename .. "\n" },
			":%s/\\<"
				.. wrong
				.. "\\>/"
				.. (literal:gsub('"', '<C-v>"'))
				.. "/g<CR>:hide e ANSWER.md<CR>cc"
				.. typename
				.. "<Esc>"
		)
		return fixture
	end,
	{
		"把光标放在函数名上巡查引用，再看签名。",
		"]] 和 [[ 巡航，K 看文档，gK 或插入模式 <C-k> 看参数。",
	}
)

level("6-5", "代码操作", { { "n", "<leader>ca", desc = "查看代码操作" } }, function(rng)
	local kind = rng:int(1, 3)
	local name, alt = unpack(rng:sample(words.identifiers, 2))
	local dir = ({ "lib", "src", "internal" })[kind]
	local file = dir .. "/" .. alt .. ".ts"
	local val = rng:int(2, 9)
	local source = ("export const %s = (x: number) => x + %d;\n"):format(name, val)
	local main = ("export const result = %s(%d);\n"):format(name, rng:int(10, 99))
	local target = ('import { %s } from "./%s/%s.js";\n\n'):format(name, dir, alt) .. main
	return project(
		name,
		{ [file] = source, ["main.ts"] = main },
		"main.ts",
		{ 1, #"export const result = " },
		("main.ts 缺少 %s 的导入。用代码操作修复，不要改计算结果。"):format(name),
		{ ["main.ts"] = target },
		{
			{
				keys = "",
				wait = function()
					return #vim.diagnostic.get(0, { severity = vim.diagnostic.severity.ERROR }) > 0
				end,
			},
			{
				keys = "<leader>ca",
				select = { keys = "1<CR>", title = "Add import from" },
				wait = function(ctx)
					return (check.text(ctx, "main.ts") or ""):find("import", 1, true)
				end,
			},
		}
	)
end, {
	"将光标放到未解析符号上，只修复缺少的导入。",
	"<leader>ca 打开可用操作，选择从正确模块添加导入。",
}, function(ctx)
	local have, expected = check.text(ctx, "main.ts"), ctx.puzzle.target["main.ts"]
	local function normalize(text)
		return (text:gsub("[%s;]", ""):gsub("'", '"'))
	end
	if not have or normalize(have) ~= normalize(expected) then
		return false, "缺少正确导入，或原计算已经改变"
	end
	return check.diagnostics(ctx, 0)
end)

level("6-7", "补全与格式化", { { "n", "<leader>f", desc = "理解格式化" } }, function(rng)
	local kind = rng:int(1, 3)
	local a, b = unpack(rng:sample(words.identifiers, 2))
	local methods = ({ "calculate", "render", "prepare" })[kind]
	local number = rng:int(20, 99)
	local init = ("import { %s } from './interface.js'\nexport const %s=%s.%s\n"):format(a, b, a, methods:sub(1, 2))
	local lib = ("export const %s = {\n  %s(value: number): number { return value + %d }\n}\n"):format(
		a,
		methods,
		rng:int(1, 8)
	)
	local expected = ('import { %s } from "./interface.js";\nexport const %s = %s.%s(%d);\n'):format(
		a,
		b,
		a,
		methods,
		number
	)
	local format_expected = methods:sub(3) .. "(" .. number .. ")"
	local p = project(
		a,
		{
			["interface.ts"] = lib,
			["main.ts"] = init,
			[".prettierrc"] = '{"semi":true,"singleQuote":false}\n',
			[".oxfmtrc.json"] = '{"semi":true,"singleQuote":false}\n',
		},
		"main.ts",
		{ 2, 0 },
		("完成 %s.%s(%d) 的调用。然后按项目规则格式化。"):format(a, methods, number),
		{ ["main.ts"] = expected },
		"A" .. words.literal(format_expected) .. "<Esc><leader>f"
	)
	return p
end, {
	"先用类型提示找出待补全的方法和参数。",
	"Blink 回车接受候选，<leader>f 格式化。:ToggleFormatter 切换保存时格式化。",
}, function(ctx)
	if vim.fn.executable("oxfmt") == 1 or vim.fn.executable("prettier") == 1 or vim.fn.executable("prettierd") == 1 then
		return check.files(ctx)
	end
	local function normalize(text)
		return (text:gsub("[%s;]", ""):gsub("'", '"'))
	end
	local text = check.text(ctx, "main.ts") or ""
	return normalize(text) == normalize(ctx.puzzle.target["main.ts"]), "请完成方法调用"
end)

level(
	"6-B",
	"重构",
	{ { "n", "<leader>cr", desc = "重命名符号" }, { "n", "<leader>ca", desc = "查看代码操作" } },
	function(rng)
		local kind = rng:int(1, 3)
		local name, helper = unpack(rng:sample(words.identifiers, 2))
		local method = ({ "total", "estimate", "calculate" })[kind] .. name:gsub("^%l", string.upper)
		local extra = rng:int(2, 9)
		local initial = "export function oldTotal(amount: number): number { return String(amount) }\n"
		local target = ("export function %s(amount: number): number { return amount * %d }\nexport function %s(amount: number): number { return %s(amount) }\n"):format(
			helper,
			extra,
			method,
			helper
		)
		local tests = (
			"import test from 'node:test';\nimport assert from 'node:assert/strict';\nimport { %s,%s } from './orders.ts';\n"
			.. "test('order amount',()=> { assert.equal(%s(3),%d); assert.equal(%s(5),%d); assert.equal(%s(0),0); });\n"
		):format(method, helper, method, extra * 3, helper, extra * 5, method)
		local p = project(
			name,
			{ ["orders.ts"] = initial, ["orders.test.mjs"] = tests },
			"orders.ts",
			{ 1, #"export function " },
			("将 oldTotal 重命名为 %s，提取并导出 %s，实现金额乘以 %d，保留 number 签名，通过诊断和项目测试。"):format(
				method,
				helper,
				extra
			),
			{ ["orders.ts"] = target },
			words.replace(target) .. ":w<CR>"
		)
		p.guide = {
			("1. 用 <leader>cr 将 oldTotal 重命名为 %s"):format(method),
			("2. 提取并导出函数 %s(amount: number): number（返回 amount * %d）"):format(helper, extra),
			"3. 保存（:w），确保无错误诊断并通过测试",
		}
		return p
	end,
	{
		"从测试提取行为，再把重复的金额逻辑放进公共函数。",
		"可以先用 <leader>cr 重命名，再用代码操作或文本编辑提取函数。保存后可运行 node --experimental-strip-types --test。",
	},
	function(ctx)
		local source = check.text(ctx, "orders.ts", true)
		if source == ctx.puzzle.files["orders.ts"] or (source or ""):find("oldTotal", 1, true) then
			return false, "请完成重构并保存"
		end
		local ok, why = check.diagnostics(ctx, 0)
		if not ok then
			return ok, why
		end
		return check.command_ok(ctx, { "node", "--experimental-strip-types", "--test" })
	end
)

return M
