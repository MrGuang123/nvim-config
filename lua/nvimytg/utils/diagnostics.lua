local icons = require("nvimytg.utils.icons")

local M = {}

local MAX_VIRTUAL_TEXT_CHARS = 50

local SEVERITY_META = {
	[vim.diagnostic.severity.ERROR] = { label = "ERROR", icon = icons.diagnostics.Error, hl = "DiagnosticError" },
	[vim.diagnostic.severity.WARN] = { label = "WARN", icon = icons.diagnostics.Warn, hl = "DiagnosticWarn" },
	[vim.diagnostic.severity.INFO] = { label = "INFO", icon = icons.diagnostics.Info, hl = "DiagnosticInfo" },
	[vim.diagnostic.severity.HINT] = { label = "HINT", icon = icons.diagnostics.Hint, hl = "DiagnosticHint" },
}

--- 将文本按显示宽度折行，保留前导缩进并尽量在空格处断开。
---@param text string
---@param max_width integer
---@return string[]
local function wrap_line(text, max_width)
	local indent, rest = text:match("^(%s*)(.*)$")
	indent = indent or ""
	rest = rest or ""

	if rest == "" then
		return { text }
	end

	local indent_width = vim.fn.strdisplaywidth(indent)
	if indent_width >= max_width - 10 then
		indent = "  "
		indent_width = 2
	end

	local avail = math.max(10, max_width - indent_width)
	local total = vim.fn.strchars(rest)
	local pos = 0
	local out = {}

	while pos < total do
		-- 二分找到当前行能容纳的最大字符数
		local lo, hi = 1, total - pos
		local best = 1
		while lo <= hi do
			local mid = math.floor((lo + hi) / 2)
			local slice = vim.fn.strcharpart(rest, pos, mid)
			if vim.fn.strdisplaywidth(slice) <= avail then
				best = mid
				lo = mid + 1
			else
				hi = mid - 1
			end
		end

		local next_pos = pos + best
		if next_pos < total then
			local slice = vim.fn.strcharpart(rest, pos, best)
			local space_idx = slice:match("^.*()%s")
			if space_idx and space_idx > 1 then
				local prefix = slice:sub(1, space_idx - 1)
				if prefix:find("%S") then
					best = vim.fn.strchars(prefix)
					next_pos = pos + best
				end
			end
		end

		local chunk = vim.fn.strcharpart(rest, pos, best)
		out[#out + 1] = indent .. chunk

		pos = next_pos
		while pos < total and vim.fn.strcharpart(rest, pos, 1):match("%s") do
			pos = pos + 1
		end
	end

	return out
end

--- 构建用于预览区行下的虚拟行内容。
---@param diag vim.Diagnostic
---@param max_width integer
---@return table[]
local function build_virt_lines(diag, max_width)
	local meta = SEVERITY_META[diag.severity] or SEVERITY_META[vim.diagnostic.severity.INFO]
	local hl = meta.hl
	local virt_lines = {}

	local header = {
		{ "  ╭─ ", hl },
		{ meta.icon .. meta.label, hl },
	}
	local details = {}
	if diag.source and diag.source ~= "" then
		details[#details + 1] = diag.source
	end
	if diag.code ~= nil and diag.code ~= "" then
		details[#details + 1] = string.format("[%s]", tostring(diag.code))
	end
	if #details > 0 then
		header[#header + 1] = { "  " .. table.concat(details, " "), "Comment" }
	end
	virt_lines[#virt_lines + 1] = header

	local msg_lines = vim.split(diag.message or "", "\n", { plain = true })
	for _, raw_line in ipairs(msg_lines) do
		for _, wrapped in ipairs(wrap_line(raw_line, max_width)) do
			virt_lines[#virt_lines + 1] = {
				{ "  │ ", hl },
				{ wrapped, hl },
			}
		end
	end

	local related = vim.tbl_get(diag, "user_data", "lsp", "relatedInformation")
	if type(related) == "table" then
		for _, info in ipairs(related) do
			local location = info.location
			local uri = location and location.uri
			local fname = uri and vim.uri_to_fname(uri) or ""
			local base = fname ~= "" and vim.fs.basename(fname) or "[unknown]"
			local start = location and location.range and location.range.start or {}
			local lnum = (start.line or 0) + 1
			local col = (start.character or 0) + 1
			local rel_text = string.format("↳ %s:%d:%d: %s", base, lnum, col, info.message or "")
			for i, wrapped in ipairs(wrap_line(rel_text, max_width)) do
				virt_lines[#virt_lines + 1] = {
					{ "  │ ", hl },
					{ wrapped, i == 1 and "@string.special.path" or "DiagnosticInfo" },
				}
			end
		end
	end

	virt_lines[#virt_lines + 1] = {
		{ "  ╰" .. string.rep("─", math.min(max_width, 48)), hl },
	}

	return virt_lines
end

--- 格式化行尾简短虚拟文本，仅保留第一行关键信息并在截断或存在更多内容时加省略号。
---@param diagnostic vim.Diagnostic
---@return string
function M.format_virtual_text(diagnostic)
	local raw_lines = vim.split(diagnostic.message or "", "\n", { plain = true })
	local first_line = ""
	local has_extra_lines = false

	for _, line in ipairs(raw_lines) do
		local trimmed = vim.trim(line)
		if trimmed ~= "" then
			if first_line == "" then
				first_line = trimmed
			else
				has_extra_lines = true
				break
			end
		end
	end

	local related = vim.tbl_get(diagnostic, "user_data", "lsp", "relatedInformation")
	local has_related = type(related) == "table" and #related > 0
	local has_more = has_extra_lines or has_related

	local char_count = vim.fn.strchars(first_line)
	local truncated = char_count > MAX_VIRTUAL_TEXT_CHARS
	local body = truncated and vim.fn.strcharpart(first_line, 0, MAX_VIRTUAL_TEXT_CHARS) or first_line

	if truncated or has_more then
		body = body .. "…"
	end

	local code = diagnostic.code
	if code == nil or code == "" then
		return body
	end
	return string.format("%s [%s]", body, tostring(code))
end

--- 打开可聚焦的当前行诊断浮窗，并为浮窗绑定 q / Esc 关闭快捷键。
---@return integer? float_bufnr
---@return integer? float_winid
function M.open_float()
	local float_bufnr, float_winid = vim.diagnostic.open_float(nil, {
		scope = "line",
		focusable = true,
	})

	if float_bufnr and vim.api.nvim_buf_is_valid(float_bufnr) then
		local function close_float()
			if float_winid and vim.api.nvim_win_is_valid(float_winid) then
				pcall(vim.api.nvim_win_close, float_winid, true)
			end
		end

		for _, lhs in ipairs({ "q", "<Esc>" }) do
			vim.keymap.set("n", lhs, close_float, {
				buffer = float_bufnr,
				nowait = true,
				silent = true,
				desc = "关闭诊断浮窗",
			})
		end
	end

	return float_bufnr, float_winid
end

--- 为 Snacks 诊断选择器渲染代码预览及报错行下方的完整多行诊断说明。
---@param ctx snacks.picker.preview.ctx
function M.picker_preview(ctx)
	local item = ctx.item
	local path = Snacks.picker.util.path(item)
	local lines, ft, title

	if item.buf and vim.api.nvim_buf_is_valid(item.buf) and vim.api.nvim_buf_is_loaded(item.buf) then
		lines = vim.api.nvim_buf_get_lines(item.buf, 0, -1, false)
		ft = vim.bo[item.buf].filetype
		local name = vim.api.nvim_buf_get_name(item.buf)
		title = (name ~= "" and vim.fn.fnamemodify(name, ":t")) or item.preview_title or item.title or "[No Name]"
	elseif path then
		local stat = vim.uv.fs_stat(path)
		if not stat or stat.type ~= "file" or stat.size > 1024 * 1024 then
			return Snacks.picker.preview.file(ctx)
		end
		local ok, read_lines = pcall(vim.fn.readfile, path)
		if not ok then
			return Snacks.picker.preview.file(ctx)
		end
		lines = read_lines
		ft = vim.filetype.match({ filename = path })
		title = item.preview_title or item.title or vim.fn.fnamemodify(path, ":t")
	else
		return Snacks.picker.preview.file(ctx)
	end

	if #lines == 0 then
		lines = { "" }
	end

	ctx.preview:reset()
	ctx.preview:set_title(title)
	ctx.preview:set_lines(lines)
	ctx.preview:highlight({
		file = path,
		ft = (ft and ft ~= "") and ft or nil,
		buf = ctx.buf,
	})
	ctx.preview:loc()

	local diag = item.item
	if type(diag) == "table" and diag.message then
		local row = math.max(0, math.min(diag.lnum or 0, math.max(0, #lines - 1)))
		local win_width = vim.api.nvim_win_get_width(ctx.win)
		local max_width = math.max(30, win_width - 14)

		vim.api.nvim_buf_set_extmark(ctx.buf, ctx.preview:ns(), row, 0, {
			virt_lines = build_virt_lines(diag, max_width),
			virt_lines_above = false,
		})

		if vim.api.nvim_win_is_valid(ctx.win) then
			vim.api.nvim_win_call(ctx.win, function()
				local win_h = vim.api.nvim_win_get_height(ctx.win)
				local topline = math.max(1, (row + 1) - math.min(3, math.floor(win_h / 5)))
				vim.fn.winrestview({ lnum = row + 1, topline = topline })
			end)
		end
	end
end

return M
