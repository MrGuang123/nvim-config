-- Neovim的内置选项，例如缩进和行号

-- <Leader>是通用快捷键的前缀，<LocalLeader>常用于特定文件类型的快捷键
-- 根入口先加载options.lua，再加载keymaps.lua，让映射注册时用上这里的空格。
vim.g.mapleader = " "
vim.g.maplocalleader = " "

-- 把鼠标启用的模式列表清空，使用键盘操作Neovim
vim.opt.mouse = ""

-- 让默认的复制和粘贴与系统剪贴板互通
vim.opt.clipboard:append("unnamedplus")

-- 文件中已有的Tab按2列的制表位显示
vim.opt.tabstop = 2
-- 用>>或<<调整缩进时，每次移动2列
vim.opt.shiftwidth = 2
-- 插入模式下，Tab和缩进处的退格按2列处理
vim.opt.softtabstop = 2
-- 按Tab时插入空格
vim.opt.expandtab = true
-- 为类似C的代码结构调整换行后的缩进，例如在{后多缩进一级
vim.opt.smartindent = true

-- 让foo-bar这样的CSS类名或变量能被viw一次选中
vim.opt.iskeyword:append("-")

-- 两种行号一起开：当前行显示实际行号，其余行显示离光标有几行。
vim.opt.number = true
vim.opt.relativenumber = true
-- 高亮光标做在行，让实现更容易跟上光标
vim.opt.cursorline = true
-- 长行保持在一行显示，超出窗口时可以横向滚动。
vim.opt.wrap = false
-- 滚动时，尽可能在光标上下保留10行、左右保留8列
vim.opt.scrolloff = 10
vim.opt.sidescrolloff = 8

-- 常驻左侧标记列。以后出现Git或诊断标记时，正文的位置保持稳定
vim.opt.signcolumn = "yes"
-- 平时给命令行预留0行，按:时仍可以输出命令
vim.opt.cmdheight = 0
-- 整个界面共用底部的一条状态栏，分屏时也只显示一条。
vim.opt.laststatus = 3

-- 默认给浮动窗口使用圆角边框
vim.opt.winborder = "rounded"
-- 补全菜单最多显示10行，并带一点透明效果
vim.opt.pumheight = 10
vim.opt.pumblend = 10

-- 输入右括号时短暂显示匹配的左括号。2表示0.2秒。
vim.opt.showmatch = true
vim.opt.matchtime = 2
-- 允许Neovim更新终端标题，例如显示当前文件名
vim.opt.title = true
-- 在Diff模式下，用斜线填充为对齐两边内容而留出的空行
vim.opt.fillchars:append("diff:/")

-- 搜索默认忽略大小写。如果搜索含有大写字母，就区分大小写。
vim.opt.ignorecase = true
vim.opt.smartcase = true
-- 在文件查找路径中加入**，让:find也搜索子目录
vim.opt.path:append("**")
-- 第一次Tab补全公共前缀并显示候选，继续按Tab可以逐项切换
vim.opt.wildmode = "longest:full,full"
-- 让文件名补全跳过依赖目录和常见编译产物
vim.opt.wildignore:append({
	"*/node_modules/*",
	"*.o",
	"*.obj",
	"*.pyc",
	"*.class",
	"*.jar",
})

-- 关闭交换文件，同时放弃用交换文件恢复崩溃前的未保存编辑。
vim.opt.swapfile = false
-- 保存时不创建用于保护本次写入的临时本分
vim.opt.writebackup = false
-- 保存文件时也把撤销历史写到磁盘，下次打开还能用u。
-- 撤销目录沿用当前实例的默认值，用:set undodir?查看。
vim.opt.undofile = true
-- 关闭详细日志，例如保存时显示的撤销文件路径
vim.opt.verbose = 0

-- 停止输入约300毫秒后，可以触发CursorHold事件
vim.opt.updatetime = 300
-- 多键映射只按了前半段时，最多等500毫秒看后续按键。
vim.opt.timeoutlen = 500
-- 收到终端键码开头后，额外等待后续字节的事件设为0
vim.opt.ttimeoutlen = 0

-- :split把新窗口开在当前窗口下方
vim.opt.splitbelow = true
-- :vsplit把新窗口开在当前窗口右边
vim.opt.splitright = true

-- 用表达式计算每一行的折叠层级
vim.opt.foldmethod = "expr"
-- v:lua，让Neovim调用Lua函数，有Tree-sitter根据语法结构计算层级。
vim.opt.foldexpr = "v:lua.vim.treesitter.foldexpr()"
-- 初始折叠层级设的足够高，打开代码时先显示完整内容。
vim.opt.foldlevel = 99

-- 开启Neovim 0.12的实验性消息界面。
require("vim._core.ui2").enable({
	enable = true,
	msg = {
		targets = {
			-- msg是短时弹窗。[""]表示消息的类型名为空字符串。
			[""] = "msg",
			bufwrite = "msg",
			echo = "msg",
			echomsg = "msg",
			lua_print = "msg",
			quickfix = "msg",
			shell_ret = "msg",
			undo = "msg",
			progress = "msg",

			-- cmd是命令区，用于搜索、补全和手动输入命令后的输出
			empty = "cmd",
			confirm = "cmd",
			completion = "cmd",
			search_cmd = "cmd",
			search_count = "cmd",
			-- typed_cmd = "cmd",
			wildlist = "cmd",
			wmsg = "cmd",

			-- pager是可滚动的消息窗口，用于查看长输出和错误详情
			emsg = "pager",
			echoerr = "pager",
			list_cmd = "pager",
			lua_error = "pager",
			rpc_error = "pager",
			shell_cmd = "pager",
			shell_err = "pager",
			shell_out = "pager",
			verbose = "pager",
		},

		-- 高度是编辑器高度的比例，停留时间用毫秒表示
		cmd = { height = 0.5 },
		dialog = { height = 0.5 },
		msg = { height = 0.3, timeout = 5000 },
		pager = { height = 0.5 },
	},
})

-- 是否默认启用底部快捷键提示浮窗（which-key）。不想开启时改为 false 重启，或用 :ToggleWhichKey 临时切换。
if vim.g.nvimytg_which_key == nil then
	vim.g.nvimytg_which_key = true
end

-- 让支持真彩色的终端显示主题指定的24位RGB颜色
vim.opt.termguicolors = true
