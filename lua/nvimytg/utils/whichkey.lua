local M = {}

local disabled_bts = { "", "acwrite", "help", "nofile", "nowrite", "quickfix", "terminal", "prompt" }
local default_triggers = {
	{ "<auto>", mode = "nxso" },
	{ ";", mode = "n" },
	{ "s", mode = "n" },
}

local spec = {
	{ "<leader>b", group = "缓冲区" },
	{ "<leader>c", group = "代码与复制" },
	{ "<leader>d", group = "差异与历史" },
	{ "<leader>g", group = "Git" },
	{ "<leader>k", group = "快捷键速查" },
	{ "<leader>y", group = "复制路径与诊断" },
	{ ";", group = "选择器与工具" },
	{ "s", group = "窗口与文件浏览" },
	{ "g", group = "跳转与定义" },
	{ "[", group = "上一个" },
	{ "]", group = "下一个" },
}

local function apply_state(enabled)
	local Config = require("which-key.config")
	if not Config.loaded then
		vim.schedule(function()
			if Config.loaded then
				apply_state(vim.g.nvimytg_which_key ~= false)
			end
		end)
		return
	end
	local Buf = require("which-key.buf")
	local State = require("which-key.state")
	local Mappings = require("which-key.mappings")

	if enabled then
		Config.options.disable.bt = {}
		local parsed = Mappings.parse(vim.deepcopy(default_triggers))
		local modes = {}
		local mappings = vim.tbl_filter(function(m)
			if m.lhs == "<auto>" then
				modes[m.mode] = true
				return false
			end
			return true
		end, parsed)
		Config.triggers = { mappings = mappings, modes = modes }
		Buf.get({ update = true })
	else
		State.stop()
		Config.triggers = { mappings = {}, modes = {} }
		Config.options.disable.bt = vim.deepcopy(disabled_bts)
		Buf.clear()
	end
end

function M.setup()
	local enabled = vim.g.nvimytg_which_key ~= false
	require("which-key").setup({
		preset = "classic",
		delay = 250,
		triggers = enabled and vim.deepcopy(default_triggers) or {},
		disable = {
			ft = {},
			bt = enabled and {} or vim.deepcopy(disabled_bts),
		},
		spec = spec,
		win = {
			border = "rounded",
		},
	})
end

function M.toggle()
	local next_state = vim.g.nvimytg_which_key == false
	vim.g.nvimytg_which_key = next_state
	apply_state(next_state)
	vim.notify(next_state and "已开启底部快捷键提示浮窗" or "已关闭底部快捷键提示浮窗", vim.log.levels.INFO)
	return next_state
end

return M
