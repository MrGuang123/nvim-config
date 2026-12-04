local TS = require("nvim-treesitter")

-- 启动时后台安装清单里的解析器和查询文件，已安装的会跳过
local parsers = {
	"astro",
	"bash",
	"c",
	"cmake",
	"cpp",
	"css",
	"diff",
	"fish",
	"gitignore",
	"go",
	"graphql",
	"html",
	"http",
	"java",
	"javascript",
	"jsdoc",
	"json",
	"lua",
	"luadoc",
	"luap",
	"markdown",
	"markdown_inline",
	"php",
	"printf",
	"python",
	"query",
	"regex",
	"rust",
	"scss",
	"sql",
	"svelte",
	"toml",
	"tsx",
	"typescript",
	"vim",
	"vimdoc",
	"xml",
	"yaml",
}
TS.install(parsers)

-- 文件类型保留为mdx，解析时复用Markdown解析器
vim.filetype.add({ extension = { mdx = "mdx" } })
vim.treesitter.language.register("markdown", "mdx")

-- 打开文件时按需不装解析器，并启用Tree-sitter高亮
require("treesitter-autoinstall").setup()

local group = vim.api.nvim_create_augroup("NvimYtgTreesitter", { clear = true })

-- 文件类型确定后，先试着加载对应解析器，再设置当前缓冲区的缩进表达式
-- vim.api.nvim_create_autocmd("FileType", {
--   group = group,
--   callback = function(event)
--     local lang = vim.treesitter.language.get_lang(event.match)
--     if lang and vim.treesitter.language.add(lang) then
--       vim.bo[event.buf].indentexpr = "v:lua.require'nvim-treesitter'.indentexpr()"
--     end
--   end,
-- })
function NvimYtg.tsx_indent()
	local indent = TS.indentexpr()
	if
		indent == -1
		and vim.fn.getline(vim.v.lnum - 1):match("^%s*return%s*%(%s*$")
		and vim.fn.exists("*GetTypescriptIndent") == 1
	then
		return vim.fn.GetTypescriptIndent()
	end
	return indent
end

vim.api.nvim_create_autocmd("FileType", {
	group = group,
	callback = function(event)
		local lang = vim.treesitter.language.get_lang(event.match)
		if lang and vim.treesitter.language.add(lang) then
			if event.match == "typescriptreact" then
				vim.bo[event.buf].indentexpr = "v:lua.NvimYtg.tsx_indent()"
			else
				vim.bo[event.buf].indentexpr = "v:lua.require'nvim-treesitter'.indentexpr()"
			end
		end
	end,
})

-- 只在nvim-treesitter插件更新后同步已安装的解析器
vim.api.nvim_create_autocmd("PackChanged", {
	group = group,
	callback = function(event)
		if event.data.spec.name == "nvim-treesitter" and event.data.kind == "update" then
			vim.cmd.TSUpdate()
		end
	end,
})
