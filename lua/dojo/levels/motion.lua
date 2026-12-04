local M = { id = "motion", chapter = 1, title = "移动", levels = {} }
local check = require("dojo.check")
local words = require("dojo.words")

local function level(id, title, template, hints)
	M.levels[#M.levels + 1] = {
		id = id,
		title = title,
		scoring = "keys",
		generate = template,
		check = check.points,
		hints = hints,
		medals = { gold = 15, silver = 35, bronze = 65 },
	}
end

local function point(row, col, goal, mark)
	return { row = row, col = col, goal = goal, mark = mark }
end

local function puzzle(name, lines, points, solution, cursor)
	local path = name .. ".txt"
	return {
		files = { [path] = words.lines(lines) },
		open = path,
		cursor = cursor or { 1, 0 },
		points = points,
		solution = solution,
		goal = points[1].goal,
		mark = function(ctx)
			for _, p in ipairs(points) do
				if p.col then
					local line = lines[p.row]
					local last = vim.str_utf_end(line, p.col + 1)
					vim.api.nvim_buf_set_extmark(ctx.buf, ctx.namespace, p.row - 1, p.col, {
						end_col = p.col + last + 1,
						hl_group = "Search",
					})
				else
					vim.api.nvim_buf_set_extmark(ctx.buf, ctx.namespace, p.row - 1, 0, { line_hl_group = "CursorLine" })
				end
			end
		end,
	}
end

level("1-1", "词间跳跃", function(rng)
	local kind = rng:int(1, 3)
	local names = rng:sample(words.identifiers, 7)
	local sep = kind == 2 and "." or (" "):rep(rng:int(1, 3))
	local fields, starts, col = {}, {}, 0
	for i = 1, 6 do
		starts[i] = col
		fields[i] = names[i] .. (kind == 3 and (":" .. rng:int(1, 9)) or "")
		col = col + #fields[i] + #sep
	end
	local points, solve = {}, {}
	for i = 2, 6 do
		local index = kind == 3 and (7 - i) or i
		points[#points + 1] = point(1, starts[index], "跳到词首 " .. names[index])
		solve[#solve + 1] = ({ "w", "2w", "B" })[kind]
	end
	return puzzle(names[7], { table.concat(fields, sep) }, points, solve, { 1, kind == 3 and starts[6] or 0 })
end, {
	"标点会把 w 的停靠点拆开。",
	"w、b 按词移动，W、B 按空白分隔的词移动，e、E 到词尾。",
})

level("1-2", "行内狙击", function(rng)
	local kind = rng:int(1, 3)
	local names = rng:sample(words.identifiers, 5)
	local text, points, solve
	if kind == 1 then
		local char = rng:pick({ "@", "#", "%", "Q", "Z" })
		local chunks = { names[1], names[2], names[3], names[4] }
		text = table.concat(chunks, char)
		local a = #chunks[1]
		local b = a + #chunks[2] + 1
		local c = b + #chunks[3] + 1
		points = {
			point(1, c, ("跳到第 3 个 %s 上（第 %d 列）。"):format(char, c + 1)),
			point(1, b, ("反向回到第 2 个 %s 上（第 %d 列）。"):format(char, b + 1)),
			point(1, a, ("继续反向回到第 1 个 %s 上（第 %d 列）。"):format(char, a + 1)),
		}
		solve = { "3f" .. char, ",", "," }
	elseif kind == 2 then
		local d1, d2, d3 = unpack(rng:sample({ ":", "=", "@", "#", "%" }, 3))
		text = names[1] .. d1 .. names[2] .. d2 .. names[3] .. d3 .. names[4]
		local a = #names[1]
		local b = a + #names[2] + 1
		local c = b + #names[3] + 1
		points = {
			point(1, a, ("跳到字符 %s 上（第 %d 列）。"):format(d1, a + 1)),
			point(1, c - 1, ("跳到字符 %s 前一格（第 %d 列）。"):format(d3, c)),
			point(1, b + 1, ("向左跳到字符 %s 后一格（第 %d 列）。"):format(d2, b + 2)),
			point(1, a, ("向左回到字符 %s 上（第 %d 列）。"):format(d1, a + 1)),
		}
		solve = { "f" .. d1, "t" .. d3, "T" .. d2, "F" .. d1 }
	else
		local char = rng:pick({ "@", "#", "%", "Q", "Z" })
		local chunks = { names[1], names[2], names[3], names[4] }
		text = table.concat(chunks, char)
		local a = #chunks[1]
		local b = a + #chunks[2] + 1
		local c = b + #chunks[3] + 1
		points = {
			point(1, a - 1, ("跳到第 1 个 %s 前一格（第 %d 列）。"):format(char, a)),
			point(1, b - 1, ("跳到第 2 个 %s 前一格（第 %d 列）。"):format(char, b)),
			point(1, c - 1, ("跳到第 3 个 %s 前一格（第 %d 列）。"):format(char, c)),
		}
		solve = { "t" .. char, "2t" .. char, "2t" .. char }
	end
	return puzzle(names[5], { text }, points, solve, { 1, 0 })
end, {
	"本配置把 ; 留给了选择器前缀，行内多次命中可用计数加 f/t，反向折返用 ,。",
	"f/F 落在字符上，t/T 停在字符旁一格；停在字符前一格继续往右跳可用 2t 加字符。",
})

level("1-3", "纵向跳转", function(rng)
	local kind = rng:int(1, 3)
	local n = rng:int(190, 210)
	local name = rng:pick(words.identifiers)
	local lines = {}
	for i = 1, n do
		lines[i] = ("行 %03d · %s"):format(i, name)
	end
	local first = rng:int(30, 55)
	local close = first + rng:int(3, 8)
	local last = rng:int(n - 22, n - 10)
	local rows = ({ { first, close, last }, { last, close, first }, { n, first, close, 1 } })[kind]
	local previous, solve, points = 1, {}, {}
	for i, row in ipairs(rows) do
		local delta = row - previous
		local key = math.abs(delta) < 10 and (math.abs(delta) .. (delta < 0 and "k" or "j"))
			or row == 1 and "gg"
			or row == n and "G"
			or row .. "G"
		solve[i], points[i] = key, point(row, nil, "到第 " .. row .. " 行。")
		previous = row
	end
	return puzzle(name, lines, points, solve)
end, {
	"屏幕内看相对行号，屏幕外看绝对行号。",
	"计数加 j/k，或用行号加 G。gg 到顶，G 到底，zz 居中。",
})

level("1-4", "搜索跳转", function(rng)
	local kind = rng:int(1, 3)
	local n = rng:int(3, 5)
	local name, spare = unpack(rng:sample(words.identifiers, 2))
	local lines, rows = { "入口 " .. spare }, {}
	for i = 1, n do
		lines[#lines + 1] = "间隔 " .. rng:int(100, 999)
		lines[#lines + 1] = name .. "(" .. rng:int(100, 999) .. ")"
		rows[#rows + 1] = #lines
	end
	lines[#lines + 1] = "结束"
	local reverse = kind == 2
	local i, j = reverse and n or 1, reverse and n - 1 or 2
	local first = (reverse and "G?" or "/") .. name .. "<CR>"
	local points = {
		point(rows[i], 0, "搜索 " .. name .. " 并停在第 " .. i .. " 次出现处。"),
		point(rows[j], 0, "跳到第 " .. j .. " 次出现处。"),
	}
	local solve = { first, "n" }
	if kind == 3 then
		points[#points + 1] = point(rows[j], #lines[rows[j]] - 1, "跳到这一行的右括号。")
		solve[#solve + 1] = "f(%"
	end
	return puzzle(spare, lines, points, solve)
end, {
	"先找到一个出现处，再沿同一搜索方向继续。",
	"/ 向前搜，? 向后搜，n 继续，N 反向，% 到配对括号。",
})

level("1-5", "跳转往返", function(rng)
	local kind = rng:int(1, 3)
	local letters = rng:sample({ "a", "b", "c", "d", "e", "f", "g", "h", "i", "m", "n" }, 2)
	local name = rng:pick(words.identifiers)
	local a, b = rng:int(10, 25), rng:int(35, 65)
	if kind == 2 then
		a, b = b, a
	end
	local lines = {}
	for i = 1, 72 + rng:int(1, 15) do
		lines[i] = ("%s %03d"):format(name, i)
	end
	local points = {
		point(a, 0, ("到第 %d 行并设置标记 %s（m + 字母）。"):format(a, letters[1]), letters[1]),
		point(b, 0, ("到第 %d 行并设置标记 %s（m + 字母）。"):format(b, letters[2]), letters[2]),
		point(a, 0, "回到刚才的较旧位置（跳转列表后退）。"),
		point(b, 0, ("回到标记 %s 的位置（反引号或单引号 + 字母）。"):format(letters[2])),
	}
	local solve = { a .. "Gm" .. letters[1], b .. "Gm" .. letters[2], "<C-o>", "`" .. letters[2] }
	if kind == 3 then
		points[#points + 1] = point(a, 0, ("回到标记 %s 的位置（反引号或单引号 + 字母）。"):format(letters[1]))
		solve[#solve + 1] = "'" .. letters[1]
	end
	return puzzle(name, lines, points, solve)
end, {
	"标记相当于书签：先用 行号+G 跳到目标行，再按 m 加字母留标记（:marks 可查看）。",
	"m 加字母留标记，反引号(`)加字母精确返回，单引号(')加字母到行首，<C-o> 回到较旧位置。",
})

level("1-B", "寻宝", function(rng)
	local kind = rng:int(1, 3)
	local names = rng:sample(words.identifiers, 9)
	local lines, points, solve = {}, {}, {}
	for i = 1, 300 do
		lines[i] = ("[%03d] 巡查记录"):format(i)
	end
	for i = 1, 8 do
		local row = i * 32 + rng:int(-9, 9)
		local name = names[i]
		lines[row] = ("return %s(%d)"):format(name, rng:int(1, 99))
		local mode = (kind + i) % 3
		local col = mode == 0 and #lines[row] - 1 or mode == 1 and (7 + #name) or 7
		points[i] = point(
			row,
			col,
			("宝箱 %d/8 · 有 %s 的一行，找%s。"):format(
				i,
				name,
				({ "右括号", "左括号", "标识符开头" })[mode + 1]
			)
		)
		solve[i] = "/" .. name .. "<CR>" .. ({ "$", "f(", "" })[mode + 1]
	end
	local order = rng:shuffle({ 1, 2, 3, 4, 5, 6, 7, 8 })
	local result = puzzle(
		names[9],
		lines,
		vim.tbl_map(function(i)
			return points[i]
		end, order),
		vim.tbl_map(function(i)
			return solve[i]
		end, order)
	)
	result.mark = nil
	for index, clue in ipairs(result.points) do
		clue.goal = clue.goal:gsub("^宝箱 %d+", "宝箱 " .. index)
	end
	result.goal = result.points[1].goal
	return result
end, {
	"宝箱顺序和文件顺序不同，先从线索提取唯一关键词。",
	"搜索搜到标识符，再用 f、$ 或 % 到指定列。",
})

return M
