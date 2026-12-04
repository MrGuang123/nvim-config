local M = {}

local filetypes = {
	html = true,
	javascript = true,
	javascriptreact = true,
	typescriptreact = true,
}

local opening_types = { jsx_opening_element = true, start_tag = true }
local closing_types = { jsx_closing_element = true, end_tag = true }

local function ancestor(node, types)
	while node do
		if types[node:type()] then
			return node
		end
		node = node:parent()
	end
end

function M.split()
	local filetype = vim.bo.filetype
	if not filetypes[filetype] then
		return
	end

	local row, col = unpack(vim.api.nvim_win_get_cursor(0))
	local line = vim.api.nvim_get_current_line()
	if col == 0 or line:sub(col, col + 2) ~= "></" then
		return
	end

	local ok, opening, closing = pcall(function()
		-- 闭合标签刚插入时，同步解析当前行再取节点。
		vim.treesitter.get_parser(0):parse({ row - 1, row })
		local left = vim.treesitter.get_node({ pos = { row - 1, col - 1 } })
		local right = vim.treesitter.get_node({ pos = { row - 1, col } })
		return ancestor(left, opening_types), ancestor(right, closing_types)
	end)
	if not ok or not opening or not closing then
		return
	end

	local parent = opening:parent()
	local closing_parent = closing:parent()
	if not parent or not closing_parent or parent:id() ~= closing_parent:id() then
		return
	end

	local open_name = vim.treesitter.get_node_text(opening, 0):match("^<([%w_.:%-]*)")
	local close_name = vim.treesitter.get_node_text(closing, 0):match("^</([%w_.:%-]*)")
	if filetype == "html" and open_name and close_name then
		open_name, close_name = open_name:lower(), close_name:lower()
	end
	if not open_name or open_name ~= close_name then
		return
	end

	return vim.keycode("<CR><C-o>O")
end

return M
