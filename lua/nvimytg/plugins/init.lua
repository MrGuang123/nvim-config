-- 先让内置插件管理器安装插件，并让require()能找到它。
vim.pack.add({
	{ src = "https://github.com/craftzdog/solarized-osaka.nvim" },
	{ src = "https://github.com/folke/tokyonight.nvim" },
	{ src = "https://github.com/nvim-mini/mini.icons" },
	{ src = "https://github.com/rachartier/tiny-cmdline.nvim" },
	{ src = "https://github.com/nvim-lualine/lualine.nvim" },
	{ src = "https://github.com/b0o/incline.nvim" },
	{ src = "https://github.com/nvzone/showkeys" },
	{ src = "https://github.com/folke/snacks.nvim" },
	{ src = "https://github.com/stevearc/oil.nvim" },
	{ src = "https://github.com/nvim-treesitter/nvim-treesitter", version = "main" },
	{ src = "https://github.com/mks-h/treesitter-autoinstall.nvim" },
	{ src = "https://github.com/folke/todo-comments.nvim" },
	{ src = "https://github.com/brenoprata10/nvim-highlight-colors" },
	{ src = "https://github.com/mason-org/mason.nvim" },
	{ src = "https://github.com/WhoIsSethDaniel/mason-tool-installer.nvim" },
	{ src = "https://github.com/neovim/nvim-lspconfig" },
	{ src = "https://github.com/saghen/blink.cmp", version = vim.version.range("^1") },
	{ src = "https://github.com/nvim-mini/mini.pairs" },
	{ src = "https://github.com/stevearc/conform.nvim" },
	{ src = "https://github.com/lewis6991/gitsigns.nvim" },
	{ src = "https://github.com/craftzdog/mini.diff", version = "feat/grouping" },
	{ src = "https://github.com/esmuellert/codediff.nvim" },
	{ src = "https://github.com/linrongbin16/gitlinker.nvim" },
	{ src = "https://github.com/folke/which-key.nvim" },
	{ src = "https://github.com/windwp/nvim-ts-autotag", version = "d7220b55e16ed3c04e88086256def5d282429493" },
})

-- 插件可用之后，再执行这一组见面的setup()
require("nvimytg.plugins.ui")
require("nvimytg.plugins.treesitter")
require("nvimytg.plugins.editor")
require("nvimytg.plugins.lsp")
require("nvimytg.plugins.util")

-- 以后把各组创建的配置放在这里。等插件设置好，再加载插件快捷键。
require("nvimytg.plugins.keymaps")
