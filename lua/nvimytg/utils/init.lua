-- 根init.lua会把这张表保存为NvimYtg，供其他配置模块调用
return {
  editor = require("nvimytg.utils.editor"),
  tabline = require("nvimytg.utils.tabline"),
  icons = require("nvimytg.utils.icons"),
  lualine = require("nvimytg.utils.lualine"),
  cheatsheet = require("nvimytg.utils.cheatsheet"),
  whichkey = require("nvimytg.utils.whichkey"),
  diagnostics = require("nvimytg.utils.diagnostics"),
}
