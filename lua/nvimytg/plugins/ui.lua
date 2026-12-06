-- 深色主题沿用终端底色，亮色主题让当前窗口和分屏使用自身的底色。
local function apply_light_background(highlights, colors)
	highlights.Normal.bg = colors.bg
	highlights.NormalNC.bg = colors.bg
end

require("solarized-osaka").setup({
	style = "vivid",
	transparent = true,
	on_highlights = function(highlights, colors)
		if require("solarized-osaka.config").is_light() then
			apply_light_background(highlights, colors)
		end
	end,
})
require("tokyonight").setup({
	style = "storm",
	transparent = true,
	on_highlights = function(highlights, colors)
		if vim.o.background == "light" then
			apply_light_background(highlights, colors)
		end
	end,
})

local function apply_custom_hl()
	NvimYtg.tabline.setup()
	-- 给路径中的文件名单独定义粗体，目录部分沿用状态栏颜色
	vim.api.nvim_set_hl(0, "NvimYtgStatusFilename", { bold = true })
	vim.api.nvim_set_hl(0, "NvimYtgMagnoliaPetal", { fg = "#fdf6e3", bold = true })
	vim.api.nvim_set_hl(0, "NvimYtgMagnoliaBlush", { fg = "#f4a4c0" })
	vim.api.nvim_set_hl(0, "NvimYtgMagnoliaStamen", { fg = "#e9c46a", bold = true })
	vim.api.nvim_set_hl(0, "NvimYtgMagnoliaStem", { fg = "#85b865" })
	vim.api.nvim_set_hl(0, "NvimYtgMagnoliaMotto", { fg = "#c2b89b", italic = true })
end

vim.api.nvim_create_autocmd("ColorScheme", {
	group = vim.api.nvim_create_augroup("NvimYtgTheme", { clear = true }),
	callback = apply_custom_hl,
})

-- 主题选项准备好后，恢复上次记住的配色（默认 solarized-osaka）
local theme_file = vim.fs.joinpath(vim.fn.stdpath("state"), "theme.txt")
local theme_ok, theme_lines = pcall(vim.fn.readfile, theme_file)
local saved_theme = (theme_ok and theme_lines[1] == "tokyonight-storm") and "tokyonight-storm" or "solarized-osaka"
vim.cmd.colorscheme(saved_theme)
apply_custom_hl()

-- 初始化文件图标，setup()会创建全局表MiniIcons。
require("mini.icons").setup()
-- 让调用nvim-web-devicons的插件也从mini.icons获取图标
MiniIcons.mock_nvim_web_devicons()

-- 设置标签栏的显示与渲染方式（高亮已由 apply_custom_hl 处理）
vim.opt.showtabline = 1
vim.opt.tabline = "%!v:lua.NvimYtg.tabline.render()"

-- 按:时，让输入框横向居中，放在离顶部约20%的位置。
local tiny_cmdline = require("tiny-cmdline")
tiny_cmdline.setup({
	position = {
		y = "20%",
	},
	-- 命令行窗口移动时，同步补全菜单的位置
	on_reposition = tiny_cmdline.adapters.blink,
})

local status = NvimYtg.lualine
local icons = NvimYtg.icons

require("lualine").setup({
	options = {
		theme = "auto",
		globalstatus = true,
		disabled_filetypes = {
			statusline = { "dashboard", "alpha", "ministarter", "snacks_dashboard" },
		},
		refresh = {
			events = {
				"WinEnter",
				"BufEnter",
				"BufWritePost",
				"SessionLoadPost",
				"FileChangedShellPost",
				"VimResized",
				"Filetype",
				"CursorMoved",
				"CursorMovedI",
				"ModeChanged",
				"RecordingEnter",
				"RecordingLeave",
			},
		},
	},
	sections = {
		lualine_a = { "mode" },
		lualine_b = { "branch" },
		lualine_c = {
			{ status.root_name, icon = "󱉭", color = "Special" },
			{ "filetype", icon_only = true, separator = "", padding = { left = 1, right = 0 } },
			status.pretty_path,
		},
		lualine_x = {
			{
				status.macro_register,
				icon = "󰑋",
				color = function()
					local error_hl = vim.api.nvim_get_hl(0, { name = "DiagnosticError", link = false })
					return { fg = error_hl.fg and ("#%06x"):format(error_hl.fg), gui = "bold" }
				end,
			},
			{
				"diagnostics",
				symbols = {
					error = icons.diagnostics.Error,
					warn = icons.diagnostics.Warn,
					info = icons.diagnostics.Info,
					hint = icons.diagnostics.Hint,
				},
			},
			{ "diff", symbols = icons.git, source = status.git_diff },
		},
		lualine_y = { { "progress", separator = " ", padding = 1 } },
		lualine_z = { { "location", padding = 1 } },
	},
})

require("incline").setup({
	window = {
		-- 使用默认的右上角位置，贴着窗口顶部，右侧留一列
		margin = { vertical = 0, horizontal = 1 },
		-- 浮窗重叠时，数值更大的浮窗显示在上面。
		zindex = 10,
	},
	-- 当前窗口的光标或可视区真的碰到标签时，临时隐藏标签
	hide = { cursorline = "smart" },

	render = function(props)
		-- props.buf是正在绘制标签的那个窗口所显示的缓冲区
		local path = vim.api.nvim_buf_get_name(props.buf)
		local filename = vim.fn.fnamemodify(path, ":t")
		local icon, icon_hl = MiniIcons.get("file", filename)
		local marker = vim.bo[props.buf].modified and "[+ ] " or ""

		-- 分成两段，让图标使用自己的高亮组
		return {
			{ icon, group = icon_hl },
			{ " " .. marker .. filename },
		}
	end,
})

local showkeys = require("showkeys")
showkeys.setup({
	position = "top-right",
	maxkeys = 3,
	show_count = true,
	winopts = { focusable = false },
})
vim.api.nvim_create_autocmd("VimEnter", {
	once = true,
	callback = function()
		if not require("showkeys.state").visible then
			showkeys.open()
		end
	end,
	desc = "启动时开启右上角按键浮窗",
})

local magnolia_header = {
	{ "            ▄                   \n", hl = "NvimYtgMagnoliaPetal" },
	{ "           ▄█▄                  \n", hl = "NvimYtgMagnoliaPetal" },
	{ "      ▄   █████   ▄             \n", hl = "NvimYtgMagnoliaPetal" },
	{ "    ▄██▌ ▐█████▌ ▐██▄           \n", hl = "NvimYtgMagnoliaPetal" },
	{ "   █████ ███████ █████          \n", hl = "NvimYtgMagnoliaPetal" },
	{ "   ██████▄▀███▀▄██████          \n", hl = "NvimYtgMagnoliaPetal" },
	{ "   ▀██████", hl = "NvimYtgMagnoliaPetal" },
	{ "▒", hl = "NvimYtgMagnoliaBlush" },
	{ "░█░", hl = "NvimYtgMagnoliaStamen" },
	{ "▒", hl = "NvimYtgMagnoliaBlush" },
	{ "██████▀          \n", hl = "NvimYtgMagnoliaPetal" },
	{ "    ▀█████", hl = "NvimYtgMagnoliaPetal" },
	{ "▒", hl = "NvimYtgMagnoliaBlush" },
	{ "░░░", hl = "NvimYtgMagnoliaStamen" },
	{ "▒", hl = "NvimYtgMagnoliaBlush" },
	{ "█████▀         ▄ \n", hl = "NvimYtgMagnoliaPetal" },
	{ "     ▀█████████████▀         ▄█▄\n", hl = "NvimYtgMagnoliaPetal" },
	{ "       ▀▀███████▀▀     ▄     ▀█▀\n", hl = "NvimYtgMagnoliaPetal" },
	{ "          ▀███▀       ▄█▄    ", hl = "NvimYtgMagnoliaPetal" },
	{ "▄▀ \n", hl = "NvimYtgMagnoliaStem" },
	{ "            ", hl = "NvimYtgMagnoliaPetal" },
	{ "█", hl = "NvimYtgMagnoliaStem" },
	{ "         ", hl = "NvimYtgMagnoliaPetal" },
	{ "▀█▀", hl = "NvimYtgMagnoliaPetal" },
	{ "  ", hl = "NvimYtgMagnoliaStem" },
	{ "▄▀   \n", hl = "NvimYtgMagnoliaStem" },
	{ "         ▄▀▀█▀▀▄▄▄▄▄▄▄▄█▄▄▀     \n", hl = "NvimYtgMagnoliaStem" },
	{ "      ▀▀▀                       ", hl = "NvimYtgMagnoliaStem" },
}

local lazygit_utils = require("nvimytg.utils.lazygit")
local diagnostics_utils = NvimYtg.diagnostics

require("snacks").setup({
	-- 启动首页：双花苞玉兰 + 花语 + 常用入口
	dashboard = {
		enabled = true,
		preset = {
			keys = {
				{
					icon = " ",
					label = { ";f", hl = "key" },
					desc = "查找文件",
					action = ":lua Snacks.picker.files()",
				},
				{
					icon = " ",
					label = { ";r", hl = "key" },
					desc = "搜索内容",
					action = ":lua Snacks.picker.grep()",
				},
				{
					icon = " ",
					label = { "sf", hl = "key" },
					desc = "文件浏览",
					action = ":lua require('oil').open_float(nil, { preview = {} })",
				},
				{
					icon = " ",
					label = { ";g", hl = "key" },
					desc = "Lazygit",
					action = ":lua require('nvimytg.utils.lazygit').open()",
				},
				{
					icon = " ",
					label = { "空格 ks", hl = "key" },
					desc = "快捷键速查",
					action = ":lua NvimYtg.cheatsheet.start()",
				},
				{ icon = " ", key = "q", desc = "退出 Neovim", action = ":qa" },
			},
		},
		sections = {
			{ align = "center", padding = 1, text = magnolia_header },
			{
				align = "center",
				padding = 2,
				text = { { "素心如玉 · 柔中藏骨", hl = "NvimYtgMagnoliaMotto" } },
			},
			{ section = "keys", gap = 1, padding = 1 },
			{ icon = " ", title = "最近文件", section = "recent_files", limit = 5, indent = 2, padding = 1 },
		},
	},
	-- 在代码缩进处画竖线，方便看清嵌套层级
	indent = { enabled = true },
	-- 让vim.notify()的通知显示为浮窗
	notifier = { enabled = true },
	-- 组织编辑区左侧的行号、诊断、折叠和Git标记。
	statuscolumn = { enabled = true },
	-- 用语言服务器高亮光标所在符号在当前文件中的引用
	words = { enabled = true },
	-- 沿用Neovim自己的滚动方式
	scroll = { enabled = false },
	-- 让文件和内容搜索都包含以点开头的隐藏文件；在输入框按一次 Esc 直接关闭选择器。
	picker = {
		enabled = true,
		sources = {
			files = { hidden = true },
			grep = { hidden = true },
		},
		layouts = {
			default = { layout = { width = 0.9, height = 0.9 } },
		},
		win = {
			input = {
				keys = {
					["<Esc>"] = { "close", mode = { "n", "i" } },
				},
			},
		},
	},
	lazygit = {
		enabled = true,
		configure = true, -- 同步主题，并允许Lazygit把文件交回Neovim
		config = {
			os = {
				edit = lazygit_utils.edit_command(),
				editAtLine = lazygit_utils.edit_command({ at_line = true }),
			},
		},
		theme = {
			-- 当前面板的边框使用警告色并加粗
			activeBorderColor = { fg = "WarningMsg", bold = true },
		},
	},
})

NvimYtg.whichkey.setup()

require("codediff").setup({
	explorer = {
		width = 50,
		auto_open_on_cursor = true, -- 光标移到哪个文件，就打开哪个文件
		view_mode = "tree",
		line_stats = { enabled = true }, -- 文件名旁显示增加和删除的行数
	},
	diff = {
		compact = false, -- 显示完整文件 diff，避免与 Neovim 0.12.6 treesitter 折叠冲突
		compact_context_lines = 8,
		compact_sync_folds = true, -- 一侧折叠时，另一侧跟着折叠
	},
	keymaps = {
		view = {}, -- 视图里的按键由下面的快捷键负责
	},
})

local severity = vim.diagnostic.severity

vim.diagnostic.config({
	-- 给出问题的代码范围加下划线
	underline = true,
	-- 退出插入模式后再刷新诊断， 避免提示再输入时跳动
	update_in_insert = false,
	-- 按严重程度排列，让同一行的错误标记优先于警告。
	severity_sort = true,
	-- 关闭行内虚拟行，保持代码排版稳定；详情通过 gl 浮窗或 ;e 列表查看
	virtual_lines = false,
	-- 在代码行尾显示简短诊断文字，过长或多行时自动省略
	virtual_text = {
		spacing = 4, -- 在代码和提示之间留4个空格
		prefix = "●", -- 在提示文字前显示圆点
		source = "if_many", -- 当前缓冲区有多个诊断来源时才显示来源名
		format = diagnostics_utils.format_virtual_text,
	},
	-- gl 打开的诊断浮窗：显示来源、自动折行并限制最大宽度
	float = {
		border = "rounded",
		source = true,
		header = "",
		wrap = true,
		max_width = 100,
	},
	-- 编辑区左侧的标记复用状态栏已经在用的图标
	signs = {
		text = {
			[severity.ERROR] = icons.diagnostics.Error,
			[severity.WARN] = icons.diagnostics.Warn,
			[severity.INFO] = icons.diagnostics.Info,
			[severity.HINT] = icons.diagnostics.Hint,
		},
	},
})
