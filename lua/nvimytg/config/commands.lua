-- 自定义的冒号命令

vim.api.nvim_create_user_command("ToggleFormatter", function()
  -- 第一次执行时，未设置的值会变成true，暂停保存格式化
  local disabled = not vim.b.disable_autoformat
  vim.b.disable_autoformat = disabled

  vim.notify(disabled and "当前缓冲区已暂停保存格式化" or "当前缓冲区已开启保存格式化")
end, { desc = "切换当前缓冲区的保存格式化" })

vim.api.nvim_create_user_command("ToggleWhichKey", function()
  NvimYtg.whichkey.toggle()
end, { desc = "切换底部快捷键提示浮窗" })

local theme_file = vim.fs.joinpath(vim.fn.stdpath("state"), "theme.txt")

vim.api.nvim_create_user_command("ToggleTheme", function()
  local next_theme = vim.g.colors_name == "tokyonight-storm" and "solarized-osaka" or "tokyonight-storm"
  vim.cmd.colorscheme(next_theme)
  vim.fn.mkdir(vim.fs.dirname(theme_file), "p")
  vim.fn.writefile({ next_theme }, theme_file)
  vim.notify("已切换主题：" .. next_theme)
end, { desc = "在 solarized-osaka 与 tokyonight-storm 间切换主题" })
