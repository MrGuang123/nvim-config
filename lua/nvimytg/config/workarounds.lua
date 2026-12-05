-- 针对具体版本或环境问题的临时兼容处理

-- Neovim 0.12.6 中 vim/treesitter/_fold.lua 在 OptionSet(foldminlines/foldnestmax) 时
-- 未检查 foldinfos 里的 bufnr 是否仍有效；codediff.nvim 紧凑模式切换历史版本时会反复
-- 创建/销毁缓冲区并设置 foldminlines = 1，从而触发 Invalid buffer id 报错。
local function find_upvalue(fn, target_name)
	local i = 1
	while true do
		local name, value = debug.getupvalue(fn, i)
		if not name then
			return nil
		end
		if name == target_name then
			return value
		end
		i = i + 1
	end
end

if not vim.g.nvimytg_ts_fold_workaround then
	vim.g.nvimytg_ts_fold_workaround = true

	local orig_foldexpr = vim.treesitter.foldexpr
	vim.treesitter.foldexpr = function(lnum)
		local bufnr = vim.api.nvim_get_current_buf()
		if not vim.api.nvim_buf_is_valid(bufnr) or vim.bo[bufnr].buftype ~= "" then
			return "0"
		end

		local bufname = vim.api.nvim_buf_get_name(bufnr)
		if vim.startswith(bufname, "codediff://") then
			return "0"
		end

		return orig_foldexpr(lnum)
	end
end

if pcall(require, "vim.treesitter._fold") then
	local matched = {}
	for _, au in ipairs(vim.api.nvim_get_autocmds({
		event = "OptionSet",
		pattern = { "foldminlines", "foldnestmax" },
	})) do
		if au.desc == "Refresh treesitter folds" and type(au.callback) == "function" then
			matched[#matched + 1] = au
		end
	end

	if #matched > 0 then
		local orig_cb = matched[1].callback
		local foldinfos = find_upvalue(orig_cb, "foldinfos")
		if type(foldinfos) ~= "table" then
			foldinfos = nil
		end

		for _, au in ipairs(matched) do
			vim.api.nvim_del_autocmd(au.id)
		end

		local group = vim.api.nvim_create_augroup("NvimYtgTreesitterFoldWorkaround", { clear = true })
		vim.api.nvim_create_autocmd("OptionSet", {
			group = group,
			pattern = { "foldminlines", "foldnestmax" },
			desc = "Refresh treesitter folds (safe)",
			callback = function()
				if foldinfos then
					for bufnr in pairs(foldinfos) do
						if not vim.api.nvim_buf_is_valid(bufnr) or not vim.api.nvim_buf_is_loaded(bufnr) then
							foldinfos[bufnr] = nil
						end
					end
				end
				pcall(orig_cb)
			end,
		})
	end
end
