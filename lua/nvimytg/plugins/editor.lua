-- 用默认规则高亮 TODO: 、FIXME:等注释，并在左侧放标记
require("todo-comments").setup()

require("blink.cmp").setup({
	-- 用Neovim自带的片段引擎处理补全里的参数占位
	snippets = { preset = "default" },

	keymap = {
		preset = "enter", -- 回车接受已选中的候选
		["<CR>"] = { "accept", require("nvimytg.utils.tag_newline").split, "fallback" },
		-- ["<C-y>"] = { "select_and_accept", "fallback" },
	},

	appearance = {
		kind_icons = NvimYtg.icons.kinds,
	},

	completion = {
		accept = {
			-- 接受函数候选时自动补上调用括号
			auto_brackets = { enabled = true },
		},
		menu = {
			border = "none",
			draw = {
				treesitter = { "lsp" }, -- 用Tree-sitter给LSP候选上色
			},
		},
		documentation = {
			auto_show = true,
			auto_show_delay_ms = 200, -- 候选带有文档时，等待200毫秒再打开
		},
		ghost_text = { enabled = false }, -- 把编辑区的行内预览留给后面的Copilot
	},
	cmdline = {
		enabled = true,
		keymap = {
			preset = "cmdline",
			["<Left>"] = false, -- 左右键继续移动命令行光标
			["<Right>"] = false,
		},
		completion = {
			list = {
				selection = { preselect = false }, -- 菜单出现时先保持原输入
			},
			menu = {
				auto_show = function()
					return vim.fn.getcmdtype() == ":" -- 只在输入冒号命令时自动弹出
				end,
			},
			ghost_text = { enabled = true }, -- 命令行保留行内预览
		},
	},
})

require("mini.pairs").setup({
	modes = {
		insert = true, -- 写代码时自动补上右括号或结束引号
		command = true, -- 输入:lua等命令时也自动配对
		terminal = false, -- 内置终端里的按键交给shell或正在运行的程序
	},
})
require("nvim-ts-autotag").setup({
	opts = {
		enable_close = true,
		enable_rename = false,
		enable_close_on_slash = false,
	},
})

-- 颜色预览统一交给下面的插件，避免将来LSP接入后重复上色
vim.lsp.document_color.enable(false)

require("nvim-highlight-colors").setup({
	-- 直接给颜色值的文字加背景色
	render = "background",

	enable_hex = true, -- #268bd2
	enable_short_hex = true, -- #fff
	enable_rgb = true, -- rgb(220 50 47)
	enable_hsl = true, -- hsl(40deg 80% 60%)
	enable_hsl_without_function = true, -- 例如--muted: 180 50% 40%
	enable_ansi = true, -- 终端颜色的ANSI转义序列
	enable_var_usage = true, -- var(--accent)这一类CSS变量引用
	enable_tailwind = false, -- 关闭Tailwind类名的颜色预览
})

local util = require("conform.util")

-- 按顺序找第一个可用的工具，一个文件只运行其中一个
local web_formatters = {
	"oxfmt",
	"viteplus_fmt",
	"prettierd",
	"prettier",
	stop_after_first = true,
}

-- 向上找带有Vite+格式化设置的项目目录
local function viteplus_root(_, ctx)
	return vim.fs.root(ctx.dirname, function(name, dir)
		if not name:match("^vite%.config%.[cm]?[jt]s$") then
			return false
		end

		-- 读取配置文件文本，用vite-plus和fmt两个标记判断
		local ok, lines = pcall(vim.fn.readfile, vim.fs.joinpath(dir, name))
		if not ok then
			return false
		end

		local text = table.concat(lines, "\n")
		local uses_viteplus = text:find('"vite-plus"', 1, true) or text:find("'vite-plus'", 1, true)
		local has_fmt = text:match("%f[%w_]fmt%s*:") or text:match([[['"]fmt['"]%s*:]])
		return uses_viteplus ~= nil and has_fmt ~= nil
	end)
end

require("conform").setup({
	default_format_opts = {
		timeout_ms = 1000,
		lsp_format = "fallback", -- 没有可用的外部工具时，尝试LSP格式化
	},

	formatters_by_ft = {
		javascript = web_formatters,
		typescript = web_formatters,
		javascriptreact = web_formatters,
		typescriptreact = web_formatters,
		json = web_formatters,
		css = web_formatters,
		scss = web_formatters,
		less = web_formatters,
		html = web_formatters,
		markdown = web_formatters,
		mdx = web_formatters, -- 4.1 中给 .mdx 文件设置的 filetype。
		yaml = web_formatters,
		lua = { "stylua" },
		sh = { "shfmt" },
		fish = { "fish_indent" },
	},

	formatters = {
		oxfmt = {
			cwd = util.root_file({
				".oxfmtrc.json",
				".oxfmtrc.jsonc",
				"oxfmt.config.ts",
				"oxfmt.config.mts",
			}),
			require_cwd = true, -- 找到项目的Oxfmt配置才启用
		},
		viteplus_fmt = {
			command = util.from_node_modules("vp"),
			args = { "fmt", "--stdin-filepath", "$FILENAME" },
			stdin = true, -- 把缓冲区内容送给格式化工具
			cwd = viteplus_root,
			require_cwd = true,
		},
	},

	format_on_save = function(bufnr)
		if vim.b[bufnr].disable_autoformat then
			return -- 返回nil，这次保存跳过格式化
		end
		return {} -- 执行格式化，并沿用上面的默认选项
	end,
})

require("mini.diff").setup({
	view = {
		-- 旧内容整块放在信内容上方
		overlay_style = "hunk",
	},
	mappings = {
		-- 在改动块之间跳转
		goto_next = "]c",
		goto_prev = "[c",
	},
})

-- 在Git文件旁显示修改标记，并提供暂存和查看历史的功能
require("gitsigns").setup()

-- 只注册:GitLink，不占用已有快捷键
require("gitlinker").setup({
	router = {
		browse = {
			-- 匹配Git远程仓库的域名，用提交哈希、文件路径和行号拼出链接。
			["^code%.infervision%.com$"] = "https://code.infervision.com/"
				.. "{_A.ORG}/{_A.REPO}/-/blob/{_A.REV}/{_A.FILE}"
				.. "#L{_A.LSTART}"
				.. "{(_A.LEND > _A.LSTART and ('-' .. _A.LEND) or '')}",
			-- GitHub 的 SSH 主机对应 github.com 上的代码链接。
			["^ssh%.github%.com$"] = "https://github.com/"
				.. "{_A.ORG}/{_A.REPO}/blob/{_A.REV}/{_A.FILE}?plain=1"
				.. "#L{_A.LSTART}"
				.. "{(_A.LEND > _A.LSTART and ('-L' .. _A.LEND) or '')}",
		},
	},
})
