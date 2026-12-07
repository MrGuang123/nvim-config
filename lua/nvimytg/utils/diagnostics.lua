local M = {}

local MAX_VIRTUAL_TEXT_CHARS = 50

local SEVERITY_LABELS = {
	[vim.diagnostic.severity.ERROR] = "ERROR",
	[vim.diagnostic.severity.WARN] = "WARN",
	[vim.diagnostic.severity.INFO] = "INFO",
	[vim.diagnostic.severity.HINT] = "HINT",
}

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

--- 复制当前行的相对路径、行号和完整诊断信息到系统剪贴板。
---@return string?
function M.yank_line()
	local lnum = vim.api.nvim_win_get_cursor(0)[1]
	local diagnostics = vim.diagnostic.get(0, { lnum = lnum - 1 })
	if #diagnostics == 0 then
		vim.notify("当前行没有诊断信息", vim.log.levels.INFO)
		return nil
	end

	table.sort(diagnostics, function(a, b)
		local sa = a.severity or vim.diagnostic.severity.HINT
		local sb = b.severity or vim.diagnostic.severity.HINT
		return sa < sb
	end)

	local path = vim.fn.expand("%:.")
	if path == "" then
		path = "[No Name]"
	end

	local lines = { string.format("%s:%d", path, lnum) }
	for _, diag in ipairs(diagnostics) do
		local label = SEVERITY_LABELS[diag.severity] or "INFO"
		local header_parts = { string.format("[%s]", label) }
		if diag.source and diag.source ~= "" then
			header_parts[#header_parts + 1] = diag.source
		end
		if diag.code ~= nil and diag.code ~= "" then
			header_parts[#header_parts + 1] = string.format("[%s]", tostring(diag.code))
		end
		lines[#lines + 1] = table.concat(header_parts, " ") .. ":"
		lines[#lines + 1] = diag.message or ""

		local related = vim.tbl_get(diag, "user_data", "lsp", "relatedInformation")
		if type(related) == "table" then
			for _, info in ipairs(related) do
				local location = info.location
				local uri = location and location.uri
				local fname = uri and vim.uri_to_fname(uri) or ""
				local base = fname ~= "" and vim.fs.basename(fname) or "[unknown]"
				local start = location and location.range and location.range.start or {}
				local rlnum = (start.line or 0) + 1
				local rcol = (start.character or 0) + 1
				lines[#lines + 1] = string.format("  ↳ %s:%d:%d: %s", base, rlnum, rcol, info.message or "")
			end
		end
	end

	local text = table.concat(lines, "\n")
	vim.fn.setreg("+", text)
	vim.notify(("已复制当前行 %d 条诊断信息"):format(#diagnostics), vim.log.levels.INFO)
	return text
end

return M
