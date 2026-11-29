require("oil").setup({
  -- 用:edit打开一个目录时，交给Oil浏览
  default_file_explorer = true,

  -- 文件名前依次显示图标、权限、大小和修改时间
  columns = {
    "icon",
    { "permissions", highlight = "Type" },
    { "size", highlight = "String" },
    { "mtime", highlight = "Keyword" },
  },

  -- 这两个键只在Oil缓冲区里生效，nowait 避免等待全局 q: 的 timeoutlen 延迟
  keymaps = {
    ["h"] = { "actions.parent", mode = "n", nowait = true },
    ["q"] = { "actions.close", mode = "n", nowait = true },
  },
  view_options = { show_hidden = true },

  float = {
    border = "rounded",
    max_width = 200,
    win_options = { winblend = 0 },
  },
  preview_win = { update_on_cursor_moved = true },

  -- 重命名时给支持该功能的LSP一秒响应，并保存它返回的编辑
  lsp_file_methods = {
    enabled = true,
    timeout_ms = 1000,
    autosave_changes = true,
  },
})
