local M = { id = "edit", chapter = 2, title = "编辑语法", levels = {} }
local check = require("dojo.check")
local words = require("dojo.words")

local function level(id, title, generate, hints, requires)
	M.levels[#M.levels + 1] = {
		id = id,
		title = title,
		scoring = "keys",
		generate = generate,
		check = check.files,
		hints = hints,
		requires = requires,
		medals = { gold = 25, silver = 45, bronze = 90 },
	}
end

local function puzzle(path, lines, target, goal, solution, cursor)
	return {
		files = { [path] = words.lines(lines) },
		target = { [path] = words.lines(target) },
		open = path,
		cursor = cursor,
		goal = goal,
		solution = solution,
	}
end

level("2-1", "操作符组合", function(rng)
	local kind = rng:int(1, 3)
	local name, old, new = unpack(rng:sample(words.identifiers, 3))
	if kind == 1 then
		return puzzle(
			name .. ".txt",
			{ name .. " " .. old },
			{ name },
			"删掉空格和后面的废弃文本。",
			"f<Space>d$"
		)
	elseif kind == 2 then
		return puzzle(
			name .. ".txt",
			{ name .. "(" .. old .. ")" },
			{ name .. "(" .. new .. ")" },
			"将括号里的 " .. old .. " 改为 " .. new .. "。",
			"f(lct)" .. new .. "<Esc>"
		)
	end
	local tail = tostring(rng:int(21, 89))
	return puzzle(
		name .. ".txt",
		{ name .. " " .. old .. tail },
		{ name .. " " .. tail },
		"光标在临时前缀末尾，删去 " .. old .. "，保留后面的数字。",
		"dw",
		{ 1, #name + #old }
	)
end, {
	"操作符后面接移动动作，动作决定变化范围。",
	"删到行末用 d$，改到右括号前用 ct)。配置中的 dw 往词首删，包含当前字符。",
}, { { "n", "dw", rhs = [[vb"_d]] } })

level("2-2", "文本对象", function(rng)
	local kind = rng:int(1, 3)
	local name, a, b = unpack(rng:sample(words.identifiers, 3))
	if kind == 1 then
		return puzzle(
			name .. ".txt",
			{ name .. ' = "' .. a .. '"' },
			{ name .. ' = "' .. b .. '"' },
			"将引号内文字替换为 " .. b .. "。",
			'ci"' .. b .. "<Esc>",
			{ 1, #name + 5 }
		)
	elseif kind == 2 then
		return puzzle(
			name .. ".txt",
			{ name .. "(" .. a .. ",(" .. b .. "))" },
			{ name .. "(" .. a .. ",)" },
			"删掉内侧括号及其中的 " .. b .. "。",
			"da(",
			{ 1, #name + #a + 3 }
		)
	end
	return puzzle(
		name .. ".txt",
		{ "<" .. name .. ">" .. a .. "</" .. name .. ">" },
		{ "<" .. name .. ">" .. b .. "</" .. name .. ">" },
		"改标签内部文本为 " .. b .. "。",
		"cit" .. b .. "<Esc>",
		{ 1, #name + 2 }
	)
end, { "对象的边界由配对的符号决定。", 'i 选内部，a 包括边界。试试 ci"、da(、cit。' })

level("2-3", "点重复与宏", function(rng)
	local kind = rng:int(1, 3)
	local old, new = unpack(rng:sample(words.identifiers, 2))
	local lines, target = {}, {}
	local count = rng:int(10, 20)
	for i = 1, count do
		local value = rng:int(10, 90)
		local prefix, suffix = "", " = " .. value
		if kind == 1 then
			prefix, suffix = "[", "] " .. value
		end
		if kind == 3 then
			prefix, suffix = ("%d "):format(value), " 待处理"
		end
		lines[i], target[i] = prefix .. old .. suffix, prefix .. new .. suffix
	end
	local travel = ({ "0l", "0", "0w" })[kind]
	local solve = kind == 2 and ("ciw" .. new .. "<Esc>" .. ("j0."):rep(count - 1))
		or ("qa" .. travel .. "ciw" .. new .. "<Esc>jq" .. (count - 1) .. "@a")
	return puzzle(
		old .. ".txt",
		lines,
		target,
		"将每行的 " .. old .. " 换成 " .. new .. "，保留其余内容。",
		solve
	)
end, {
	"每行改动相同，可以复用第一遍。",
	". 重复最近修改。qa 录到 a，再按 q 停止，计数加 @a 批量执行。",
})

level("2-4", "可视模式与块编辑", function(rng)
	local kind = rng:int(1, 3)
	local name = rng:pick(words.identifiers)
	local count = rng:int(3, 8)
	local lines, target = {}, {}
	local text = ({ "- ", " /通过", "  " })[kind]
	for i = 1, count do
		lines[i] = name .. tostring(rng:int(100, 999))
		target[i] = kind == 2 and lines[i] .. text or text .. lines[i]
	end
	local n = count - 1
	local solve = ({
		"<C-v>" .. n .. "jI" .. text .. "<Esc>",
		"<C-v>" .. n .. "j$A" .. text .. "<Esc>",
		"V" .. n .. "j>",
	})[kind]
	local goal = ({
		"用一列插入把每行改成列表项。",
		"在每行末尾加上「 /通过」。",
		"将所有行向右缩进一层（两格）。",
	})[kind]
	return puzzle(name .. ".txt", lines, target, goal, solve)
end, { "想一想是按行选择还是按列选择。", "<C-v> 后 I/A 批量插入，V 后 > 批量缩进。" })

level("2-5", "替换与计数", function(rng)
	local kind = rng:int(1, 3)
	local a, b = unpack(rng:sample(words.identifiers, 2))
	local lines = { a .. "_title", a .. "_size", a .. "_level" }
	local target, solve, goal
	if kind == 1 then
		target = vim.tbl_map(function(line)
			return (line:gsub(a, b))
		end, lines)
		solve, goal = (":%%s/%s_/%s_/g<CR>"):format(a, b), "把所有键名前缀从 " .. a .. " 改成 " .. b .. "。"
	elseif kind == 2 then
		lines, target = {}, {}
		for i = 1, rng:int(3, 5) do
			local n = rng:int(10, 40)
			lines[i], target[i] = ("版本 %d"):format(n), ("版本 %d"):format(n + 1)
		end
		solve, goal = "+" .. ("j0+"):rep(#lines - 1), "将每行的版本号加一。"
	else
		target = vim.deepcopy(lines)
		table.insert(lines, 2, "DEBUG " .. b)
		table.insert(lines, "DEBUG " .. a)
		solve, goal = ":g/^DEBUG/d<CR>", "清除所有 DEBUG 行。"
	end
	return puzzle(a .. ".txt", lines, target, goal, solve)
end, {
	"根据共同的结构一次性定位多行。",
	":%s 改匹配内容，:g 在匹配行执行命令，+ 增加数字。",
}, { { "n", "+", rhs = "<C-a>" } })

level("2-B", "数据整形", function(rng)
	local kind = rng:int(1, 3)
	local name = rng:pick(words.domains)
	local fields = rng:sample(words.identifiers, rng:int(3, 6))
	local source, output, by_name = { "[" }, { "enum " .. name .. " {" }, {}
	local field, value = unpack(({ { "key", "code" }, { "name", "id" }, { "label", "number" } })[kind])
	for _, key in ipairs(fields) do
		local number = rng:int(10, 98)
		source[#source + 1] = ('  {"%s":"%s","%s":%d},'):format(field, key, value, number)
		by_name[key] = number
	end
	source[#source] = source[#source]:sub(1, -2)
	source[#source + 1] = "]"
	table.sort(fields)
	for _, key in ipairs(fields) do
		output[#output + 1] = ("  %s = %d,"):format(key, by_name[key])
	end
	output[#output + 1] = "}"
	output[#output + 1] = ""
	output[#output + 1] = "const lookup = {"
	for _, key in ipairs(fields) do
		output[#output + 1] = ("  %s: %s.%s,"):format(key, name, key)
	end
	output[#output + 1] = "}"
	-- 先按键名排序，再在宏中把一条原始记录改成枚举行。
	local last = #fields + 1
	local function lit(text)
		return (text:gsub("[\"'(){}%[%]]", function(c)
			return "<C-v>" .. c
		end))
	end
	local sub = ('%d,%ds/^  {"%s":"\\(\\w\\+\\)","%s":\\(\\d\\+\\)},\\?$/  \\1 = \\2,/'):format(2, last, field, value)
	local lookup = ("let text = map(getline(2,%d), 'split(v:val)[0]')"):format(last)
	local expression = ("call append(line('$'), ['','const lookup = {'] + map(text, '\"  \" . v:val . \": %s.\" . v:val . \",\"') + ['}'])"):format(
		name
	)
	local solve = (":2,%dsort<CR>:%s<CR>:1s/.*/enum %s %s/<CR>:$s/.*/%s/<CR>:%s<CR>:%s<CR>"):format(
		last,
		lit(sub),
		name,
		lit("{"),
		lit("}"),
		lit(lookup),
		lit(expression)
	)
	local p = puzzle(
		fields[1] .. ".txt",
		source,
		output,
		("把 JSON 按键名字典序转成 enum %s，再写 const lookup = { 键: %s.键, }。每项独占一行并缩进两格，枚举和查询表之间空一行。"):format(
			name,
			name
		),
		solve
	)
	p.guide = {
		("1. 排序数据行：:2,%dsort<CR>"):format(last),
		("2. 改首尾：第 1 行改为 enum %s {，末行改为 }"):format(name),
		("3. 第 2 行录宏：qa^df:xf\"cf: = <Esc>f}C,<Esc>jq，再 %d@a"):format(#fields - 1),
		("4. 复制第 2-%d 行：:2,%dy<CR>，文末空行写 const lookup = {，p 粘贴，末行补 }"):format(last, last),
		("5. 粘贴首行录宏：qb^yiwf<Space>C: %s.<C-r>0,<Esc>jq，再 %d@b"):format(name, #fields - 1),
	}
	return p
end, {
	"先对记录排序，再把每条记录提取成键和值。",
	"可以用范围加 :sort 排序，用替换捕获组复用键和值。",
})

return M
