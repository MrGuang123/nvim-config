-- 初始化Mason，让Neovim能在PATH里找到它安装的工具
require("mason").setup()

require("mason-tool-installer").setup({
  ensure_installed = {
    -- 语言服务器和可以作为语言服务器运行的检查工具
    "lua-language-server",
    "vtsls",
    "eslint-lsp",
    "oxlint",
    "tailwindcss-language-server",
    "css-lsp",
    "rust-analyzer",
    "copilot-language-server",

    -- 提前安装格式化工具，5.6 会把它们接到保存动作上。
    "prettier",
    "prettierd",
    "oxfmt",
    "stylua",
    "shfmt",
  },
  run_on_start = true,
  auto_update = false,
})

-- 所有已启用的语言服务器都使用这组通用能力
local capabilities = {
  workspace = {
    fileOperations = {
      willRename = true,
      didRename = true,
    },
  },
}
vim.lsp.config("*", {
  capabilities = require("blink.cmp").get_lsp_capabilities(capabilities),
})

-- 启用配置后，Neovim会为匹配的文件和项目启动对应的服务器
vim.lsp.enable({
  "lua_ls",
  "vtsls",
  "eslint",
  "oxlint",
  "tailwindcss",
  "cssls",
  "rust_analyzer",
})
