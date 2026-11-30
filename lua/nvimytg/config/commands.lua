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

-- Dojo 练习游戏的入口。游戏代码在 lua/dojo/，输入 :Dojo 时才加载。
vim.api.nvim_create_user_command("Dojo", function(opts)
	require("dojo").command(opts.fargs)
end, {
	nargs = "*",
	complete = function(...)
		return require("dojo").complete(...)
	end,
	desc = "打开 Neovim 练习游戏",
})

-- 执行过 :Dojo track on 才会有这个标记文件，有它才加载日常统计
if vim.uv.fs_stat(vim.fn.stdpath("state") .. "/dojo/track-on") then
	require("dojo.track").setup()
end
