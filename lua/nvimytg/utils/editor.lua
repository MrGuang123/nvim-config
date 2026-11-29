-- 模块对外提供的函数放在M这张表里
local M = {}

function M.delete_hidden_buffers()
	local deleted = 0
	local skipped = 0

	-- 只遍历:ls默认列出的缓冲区
	for _, buffer in ipairs(vim.fn.getbufinfo({ buflisted = 1 })) do
		-- 窗口列表为空，说明没有窗口正在显示这个缓冲区。
		if #buffer.windows == 0 then
			-- changed为0才尝试关闭。空选项表表示按默认方式关闭
			local closed = buffer.changed == 0 and pcall(vim.api.nvim_buf_delete, buffer.bufnr, {})

			if closed then
				deleted = deleted + 1
			else
				skipped = skipped + 1
			end
		end
	end

	vim.notify(("已关闭%d个隐藏缓冲区，跳过%d个"):format(deleted, skipped))
end

-- 赋值相对于当前工作目录的文件路径和光标行号
function M.yank_relative_path_with_line()
	local path = vim.fn.expand("%:.") .. "#L" .. vim.fn.line(".")
	vim.fn.setreg("+", path)
	vim.notify("已复制: " .. path, vim.log.levels.INFO)
end

-- 赋值相对于当前工作目录的文件路径和光标行号
function M.yank_absolute_path_with_line()
	local path = vim.fn.expand("%:p") .. "#L" .. vim.fn.line(".")
	vim.fn.setreg("+", path)
	vim.notify("已复制: " .. path, vim.log.levels.INFO)
end

-- 从文件所在目录向上查找这些标记，用它们确定项目根目录。
local project_root_markers = {
	".git",
	"lua",
	"package.json",
	"Makefile",
	"Cargo.toml",
	"go.mod",
	"pyproject.toml",
}

-- 将 Neovim 的文件类型换成 Markdown 代码围栏里常用的语言名。
local codeblock_languages = {
	typescript = "ts",
	typescriptreact = "tsx",
	javascript = "js",
	javascriptreact = "jsx",
}

function M.copy_as_codeblock()
	local filename = vim.api.nvim_buf_get_name(0)
	if filename == "" then
		vim.notify("当前缓冲区没有文件名", vim.log.levels.WARN)
		return
	end

	-- '< 和 '> 是选区的起止标记。取行 API 的起点从 0 算，终点不包含。
	local first = vim.fn.line("'<")
	local last = vim.fn.line("'>")
	local lines = vim.api.nvim_buf_get_lines(0, first - 1, last, false)

	-- 先解析符号链接，再计算文件相对于项目根目录的路径。
	local file = vim.uv.fs_realpath(filename) or filename
	local root = vim.fs.root(file, { project_root_markers }) or vim.fn.getcwd()
	root = vim.uv.fs_realpath(root) or root
	local path = vim.fs.relpath(root, file) or file

	-- 拼好开头、代码正文和结尾，再写入系统剪贴板。
	local filetype = vim.bo.filetype
	local lang = codeblock_languages[filetype] or filetype
	local opening = ('```%s filename="%s" line=%d'):format(lang, path, first)
	local block = opening .. "\n" .. table.concat(lines, "\n") .. "\n```"
	vim.fn.setreg("+", block)
	vim.notify(("已复制 %d 行为 Markdown 代码块"):format(#lines))
end

-- 按缓冲区编号记住已经打开的浮窗，重复按快捷键时回到原浮窗。
local package_windows = {}

function M.open_package_json()
	local root = vim.fs.root(0, { project_root_markers }) or vim.fn.getcwd()
	local path = vim.fs.joinpath(root, "package.json")
	if vim.fn.filereadable(path) == 0 then
		vim.notify("项目根目录下找不到 package.json\n" .. root, vim.log.levels.WARN)
		return
	end

	-- bufadd 取得缓冲区编号，bufload 将文件读入缓冲区。
	local buf = vim.fn.bufadd(path)
	local existing = package_windows[buf]
	if existing then
		vim.api.nvim_set_current_win(existing)
		return
	end
	vim.fn.bufload(buf)

	-- 浮窗占编辑器宽、高的 80%，剩余空间各留一半来居中。
	local width = math.floor(vim.o.columns * 0.8)
	local height = math.floor(vim.o.lines * 0.8)
	local win = vim.api.nvim_open_win(buf, true, {
		relative = "editor",
		width = width,
		height = height,
		col = math.floor((vim.o.columns - width) / 2),
		row = math.floor((vim.o.lines - height) / 2),
		border = "rounded",
		style = "minimal",
		title = " package.json ",
		title_pos = "center",
	})
	package_windows[buf] = win
	vim.wo[win].cursorline = true
	vim.wo[win].winblend = 0

	-- 只有焦点在这个浮窗里时，才把 q 和 Esc 当作关闭窗口。
	local close_keys = { "q", "<Esc>" }
	for _, key in ipairs(close_keys) do
		vim.keymap.set("n", key, function()
			return vim.api.nvim_get_current_win() == win and "<Cmd>close<CR>" or key
		end, { buffer = buf, expr = true, nowait = true })
	end

	-- 窗口关闭时，清理窗口记录和缓冲区上的临时映射。
	vim.api.nvim_create_autocmd("WinClosed", {
		pattern = tostring(win),
		once = true,
		callback = function()
			package_windows[buf] = nil
			if vim.api.nvim_buf_is_valid(buf) then
				for _, key in ipairs(close_keys) do
					vim.keymap.del("n", key, { buffer = buf })
				end
			end
		end,
	})
end

return M
