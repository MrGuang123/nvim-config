-- 发生特定事件时自动执行的操作

-- 给复制高亮建一个组。重新执行这个文件时，先清掉同组的旧规则。
local yank_group = vim.api.nvim_create_augroup("NvimYtgYank", { clear = true })

-- 发生TextYankPost事件后，由Neovim短暂高亮刚复制的区域
vim.api.nvim_create_autocmd("TextYankPost", {
  group = yank_group,
  callback = function()
    vim.hl.on_yank()
  end,
})

-- 把控制光标行的规则放在同一组，重载时避免重复注册
local cursorline_group = vim.api.nvim_create_augroup("NvimYtgCursorLine", { clear = true })

-- 启动完成，进入窗口，或缓冲区显示到窗口时，打开当前窗口的光标行高亮
vim.api.nvim_create_autocmd({ "VimEnter", "WinEnter", "BufWinEnter" }, {
  group = cursorline_group,
  command = "setlocal cursorline",
})
-- 离开窗口时，关掉这个窗口的光标行高亮
vim.api.nvim_create_autocmd("WinLeave", {
  group = cursorline_group,
  command = "setlocal nocursorline",
})

