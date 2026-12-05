-- 只依赖Neovim自身的快捷键

-- 给映射函数取一个文件内的简称。参数依次是模式、按键、执行的动作。
local map = vim.keymap.set

-- "_ 是黑洞寄存器。把删除内容丢进去，手头复制的文字就不会被覆盖
map("n", "x", '"_x')
map({ "n", "v" }, "<leader>d", '"_d')
map({ "n", "v" }, "<leader>D", '"_D')
map({ "n", "v" }, "<leader>c", '"_c')
map({ "n", "v" }, "<leader>C", '"_C')

-- “0 是最近一次普通yank的寄存器，粘贴时明确从这里取文字
map({ "n", "v" }, "<leader>p", '"0p')
map("n", "<leader>P", '"P')

-- 先用v进入可视模式，再用b向前选到词首，最后丢进黑洞寄存器
map("n", "dw", 'vb"_d')

-- 用+和-调用原生的数字递增、递减
map("n", "+", "<C-a>")
map("n", "-", "<C-x>")

-- gg到第一行，V开始按行选择，G把选区延伸到左后一行。
map("n", "<C-a>", "ggVG")

-- <Cmd> 直接执行命令，<CR> 结束这条命令
map("n", "te", "<Cmd>tabedit<CR>")
map("n", "<Tab>", "<Cmd>tabnext<CR>")
map("n", "<S-Tab>", "<Cmd>tabprevious<CR>")

-- 新窗口的方向沿用1.5的设置，下方分屏和右侧分屏
map("n", "ss", "<Cmd>split<CR>")
map("n", "sv", "<Cmd>vsplit<CR>")

-- h,j,k,l分别移动到左、下、上、右边的窗口，c 关闭当前窗口
map("n", "sh", "<C-w>h")
map("n", "sj", "<C-w>j")
map("n", "sk", "<C-w>k")
map("n", "sl", "<C-w>l")
map("n", "sc", "<C-w>c", { desc = "关闭当前窗口" })

-- Blink 没有取消补全时，回退到这条插入模式映射。
map("i", "<C-e>", "<End>", { desc = "跳到行尾" })

-- Ctrl-o 原本就能回到较旧的跳转位置。用Ctrl-m前往较新的位置。
map("n", "<C-m>", "<C-i>")
-- o 在下方新开行，O 在上方新开行
-- 退出插入模式后，用^到第一个非空字符，用D清到行尾，再用a开始输入。
map("n", "<leader>o", "o<Esc>^Da")
map("n", "<leader>O", "O<Esc>^Da")

-- 把函数交给映射，等按下空格bd时再执行
map("n", "<leader>bd", NvimYtg.editor.delete_hidden_buffers, {
	desc = "关闭隐藏缓冲区",
})

-- 避免误按q:时打开命令历史窗口，直接进入命令行
map("n", "q:", ":", { desc = "进入命令行" })

-- 复制当前文件的相对路径和行号
map("n", "<leader>yf", NvimYtg.editor.yank_relative_path_with_line, {
	desc = "复制相对路径和行号",
})

-- 复制当前文件的绝对路径和行号
map("n", "<leader>yp", NvimYtg.editor.yank_absolute_path_with_line, {
	desc = "复制绝对路径和行号",
})

-- 复制当前行的文件路径、行号和完整诊断信息
map("n", "<leader>yd", NvimYtg.diagnostics.yank_line, {
	desc = "复制当前行诊断信息",
})

-- 从选区进入命令行，把选中的整行复制为 Markdown 代码块。
map("v", "<leader>cc", ":<C-u>lua NvimYtg.editor.copy_as_codeblock()<CR>", {
	desc = "复制选区为 Markdown 代码块",
})

-- 在普通模式下，用浮窗打开当前项目的 package.json。
map("n", "<leader>j", NvimYtg.editor.open_package_json, {
	desc = "浮窗打开 package.json",
})

-- 普通模式下，空格 w 和 Ctrl+s 都执行保存。
map("n", "<leader>w", "<Cmd>write<CR>", { desc = "保存当前文件" })
map("n", "<C-s>", "<Cmd>write<CR>", { desc = "保存当前文件" })

-- 插入模式下，Ctrl+s 先退出插入模式，再保存。
map("i", "<C-s>", "<Esc><Cmd>write<CR>", { desc = "保存并回到普通模式" })

-- 启动或复用 Chrome 打开本地快捷键速查页，以及停止后台服务。
map("n", "<leader>ks", NvimYtg.cheatsheet.start, { desc = "打开快捷键速查网页" })
map("n", "<leader>ke", NvimYtg.cheatsheet.stop, { desc = "停止快捷键速查服务" })
