-- 如果单管Neovim提供vim.loader，就启用Lua模块加载缓存
if vim.loader then
	vim.loader.enable()
end

-- 加载lua/nvimytg/utils/init.lua，把返回的工具表保存为全局变量。
_G.NvimYtg = require("nvimytg.utils")

-- 先设选项，再注册快捷键、自动命令和自定义命令，最后加载兼容处理
require("nvimytg.config.options")
require("nvimytg.config.keymaps")
require("nvimytg.config.autocmds")
require("nvimytg.config.commands")
require("nvimytg.config.workarounds")

-- 加载lua/nvimytg/plugins/init.lua，用它管理插件和插件快捷键
require("nvimytg.plugins")
