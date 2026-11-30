local M = { id = "registers", chapter = 3, title = "寄存器", levels = {} }
local check = require("dojo.check")
local words = require("dojo.words")

local function level(id, title, requires, generate, hints, judge)
	M.levels[#M.levels + 1] = {
		id = id,
		title = title,
		scoring = "keys",
		requires = requires,
		generate = generate,
		hints = hints,
		check = judge or check.files,
		medals = { gold = 18, silver = 35, bronze = 70 },
	}
end

local function single(path, lines, target, goal, solution)
	return {
		files = { [path] = words.lines(lines) },
		target = { [path] = words.lines(target) },
		open = path,
		goal = goal,
		solution = solution,
	}
end

level("3-1", "黑洞删除", {
	{ "n", "x", rhs = [["_x]] },
	{ "n", "<leader>d", rhs = [["_d]] },
	{ "n", "<leader>D", rhs = [["_D]] },
}, function(rng)
	local kind = rng:int(1, 3)
	local name, junk = unpack(rng:sample(words.identifiers, 2))
	local token = ("%s=%d"):format(name, rng:int(11, 98))
	local lines = { token, "归档", "等待备份" }
	local goal, operation
	if kind == 1 then
		lines[2] = "!" .. lines[2]
		goal, operation = "删去第 2 行开头的叹号", "j0x"
	elseif kind == 2 then
		table.insert(lines, 2, "废弃：" .. junk)
		goal, operation = "删掉第 2 行的废弃项", "j<leader>dd"
	else
		lines[2] = lines[2] .. " " .. junk
		goal, operation = "清除第 2 行空格后的干扰文本，也删掉空格", "jf<Space><leader>D"
	end
	return single(
		name .. ".txt",
		lines,
		{ token, "归档", "等待备份", token },
		goal .. "，最后把第 1 行的备份粘贴到末尾。",
		"yy" .. operation .. "Gp"
	)
end, {
	"先复制要保留的内容，再处理干扰。",
	"x、<leader>d 和 <leader>D 会把删除内容送进黑洞寄存器。",
})

level("3-2", '"0 救援', { { "n", "<leader>p", rhs = [["0p]] } }, function(rng)
	local kind = rng:int(1, 3)
	local names = rng:sample(words.identifiers, 3)
	local label = ({ "回退记录", "发布参数", "备份条目" })[kind]
	local token = ("%s=%d"):format(names[1], rng:int(100, 999))
	local lines = { label .. " · " .. names[2], "记录结束 · " .. names[3] }
	local p = single(
		names[1] .. ".txt",
		lines,
		{ lines[1], lines[2], token },
		"刚才复制了 "
			.. token
			.. "，普通删除覆盖了默认寄存器。找回该行并粘贴到文件末尾。",
		"G<leader>p"
	)
	p.setup = function()
		vim.fn.setreg("0", { token }, "V")
		vim.fn.setreg("1", { "废弃 " .. names[3] }, "Vu")
		vim.fn.setreg("+", { "废弃 " .. names[3] }, "V")
	end
	return p
end, {
	"普通删除之后，最近一次复制还存在另一个寄存器里。",
	'用 "0p 或 <leader>p 从寄存器 0 粘贴。',
})

level("3-3", "具名寄存器", {}, function(rng)
	local kind, count = rng:int(1, 3), rng:int(3, 5)
	local names = rng:sample(words.identifiers, count * 2)
	local lines, selected, solution, rows = {}, {}, {}, {}
	for i = 1, count do
		lines[#lines + 1] = ("值 %s=%d"):format(names[i], rng:int(10, 99))
		rows[i] = #lines
		lines[#lines + 1] = "略过 " .. names[i + count]
		if kind == 3 then
			lines[#lines + 1] = "校验 " .. rng:int(10, 99)
		end
	end
	lines[#lines + 1] = "汇总"
	local ordered = {}
	for i = 1, count do
		ordered[i] = kind == 2 and count - i + 1 or i
	end
	if kind == 3 then
		ordered = rng:shuffle(ordered)
	end
	local goal = ({ "原顺序", "逆序", "给出的顺序" })[kind]
	local listing = {}
	for i, index in ipairs(ordered) do
		local row = rows[index]
		selected[#selected + 1] = lines[row]
		listing[#listing + 1] = names[index]
		solution[#solution + 1] = (row == 1 and "gg" or row .. "G") .. (i == 1 and '"ayy' or '"Ayy')
	end
	local target = vim.list_extend(vim.deepcopy(lines), selected)
	if kind == 3 then
		goal = goal .. "（" .. table.concat(listing, "、") .. "）"
	end
	return single(
		names[1] .. ".txt",
		lines,
		target,
		"将所有以「值」开头的行按" .. goal .. "汇总到末尾。",
		table.concat(solution) .. 'G"ap'
	)
end, { "用一个具名寄存器存多段内容。", '"ay 写入 a，"Ay 追加，"ap 粘贴。' })

level("3-4", "剪贴板与插入模式粘贴", {}, function(rng)
	local kind = rng:int(1, 3)
	local name = rng:pick(words.identifiers)
	local token = name .. "_" .. rng:int(10, 99)
	local a, b = rng:int(2, 9), rng:int(2, 9)
	local infix = ({ "+", "*", "-" })[kind]
	local value = ({ a + b, a * b, a - b })[kind]
	local formula = a .. infix .. b
	local base = { token, "码：", "结果：" }
	local p = single(
		name .. ".txt",
		base,
		{ token, "码：" .. token, "结果：" .. value },
		("将第 1 行内容字符复制到系统剪贴板，在插入模式粘到「码」后面。用表达式寄存器算 %s 并填到「结果」。"):format(
			formula
		),
		"0v" .. (#token - 1) .. 'l"+yjA<C-r>+<Esc>jA<C-r>=' .. formula .. "<CR><Esc>"
	)
	p.clipboard = token
	return p
end, {
	"插入模式也能读寄存器，无需先离开插入。",
	'用 "+y 复制到系统剪贴板，<C-r>+ 读取，<C-r>= 输入表达式。',
}, function(ctx)
	local ok, why = check.files(ctx)
	if not ok then
		return ok, why
	end
	return check.register(ctx, "+", ctx.puzzle.clipboard)
end)

level("3-5", "复制路径与代码块", {
	{ "n", "<leader>yf", desc = "复制相对路径和行号" },
	{ "n", "<leader>yp", desc = "复制绝对路径和行号" },
	{ "v", "<leader>cc", desc = "复制选区为 Markdown 代码块" },
}, function(rng)
	local kind = rng:int(1, 3)
	local name = rng:pick(words.identifiers)
	local dir = rng:pick(words.directories)
	local path = dir .. "/orders/" .. name .. ".txt"
	local row = rng:int(2, 5)
	local lines = {}
	for i = 1, row + 1 do
		lines[i] = ("item_%s_%d = %d"):format(name, i, rng:int(10, 99))
	end
	local target, copy, goal
	if kind == 3 then
		copy = "Vj<leader>cc"
		goal = ("在 %s 复制第 %d 到 %d 行为带路径的 Markdown 代码块，粘到 NOTES.md。"):format(
			path,
			row,
			row + 1
		)
		target = ('```text filename="%s" line=%d\n%s\n%s\n```\n'):format(path, row, lines[row], lines[row + 1])
	else
		copy = kind == 1 and "<leader>yf" or "<leader>yp"
		local qualifier = kind == 1 and "相对" or "绝对"
		goal = ("复制 %s 第 %d 行的%s路径和行号，粘到 NOTES.md。"):format(path, row, qualifier)
		target = path .. "#L" .. row .. "\n"
	end
	return {
		files = {
			[path] = words.lines(lines),
			["NOTES.md"] = "待填写\n",
			["package.json"] = '{"private":true}\n',
		},
		open = path,
		cursor = { row, 0 },
		goal = goal,
		target = { ["NOTES.md"] = target },
		setup = kind == 2 and function(ctx)
			ctx.puzzle.target["NOTES.md"] = vim.fs.joinpath(ctx.dir, target)
		end or nil,
		solution = copy .. ":e NOTES.md<CR>cc<C-r>+<Esc>",
	}
end, {
	"这三个映射都把内容送进系统剪贴板。",
	"<leader>yf 是相对路径，<leader>yp 是绝对路径，V 选行后 <leader>cc 复制代码块。",
})

level("3-B", "剪贴板保卫战", { { "n", "<leader>d", rhs = [["_d]] } }, function(rng)
	local kind = rng:int(1, 3)
	local names = rng:sample(words.identifiers, 3)
	local path = rng:pick(words.directories) .. ".txt"
	local source, preserved = {}, {}
	for i, name in ipairs(names) do
		preserved[i] = ("%s=%d"):format(name, rng:int(100, 999))
		source[#source + 1] = preserved[i]
		source[#source + 1] = ({ "废弃项", "删除", "临时项" })[kind] .. " " .. name
	end
	source[#source + 1] = "迁移结果"
	local p = single(
		path,
		source,
		{ "迁移结果", preserved[1], preserved[2], preserved[3] },
		"保留剪贴板中的三段代码，清理源区和干扰项，按原顺序粘到「迁移结果」下。",
		'"ayyj<leader>dd"Ayyj<leader>dd"Ayyj<leader>ddgg3<leader>ddG"ap'
	)
	p.setup = function()
		vim.fn.setreg("+", preserved, "V")
	end
	p.peek = function()
		local function piece(name)
			return vim.fn.getreg(name):gsub("\n", " "):sub(1, 30)
		end
		return ('"0 %s   "a %s   "+ %s'):format(piece("0"), piece("a"), piece("+"))
	end
	return p
end, {
	"把待搬运的内容集中到同一个具名寄存器。",
	'"A 可追加，用 <leader>d 避免覆盖剪贴板。',
})

return M
