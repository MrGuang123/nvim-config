-- 依赖插件的快捷键，在插件配置完成后加载。

local Snacks = require("snacks")

-- 正数往下一处引用跳，按键前可以带次数。
vim.keymap.set({ "n", "t" }, "]]", function()
	Snacks.words.jump(vim.v.count1)
end, { desc = "调到下一处符号引用" })

-- 负数往上一处引用跳
vim.keymap.set({ "n", "t" }, "[[", function()
	Snacks.words.jump(-vim.v.count1)
end, { desc = "调到上一处符号引用" })

local map = vim.keymap.set

-- 把函数交给映射，按键时才打开对应的选择器
map("n", ";f", Snacks.picker.files, { desc = "按文件名查找" })
map("n", ";r", Snacks.picker.grep, { desc = "搜索文件内容" })
map("n", ";;", Snacks.picker.resume, { desc = "恢复上次搜索" })
map("n", ";e", Snacks.picker.diagnostics, { desc = "查看诊断" })
map("n", ";n", Snacks.picker.notifications, { desc = "查看通知历史" })
map("n", ";h", Snacks.picker.git_diff, { desc = "查看Git改动块" })
map("n", "<leader>kw", "<Cmd>ShowkeysToggle<CR>", { desc = "开关右上角按键浮窗" })

-- Lua字符串里\\表示一个反斜杠，四个反斜杠对应实际按两次。
map("n", "\\\\", function()
	Snacks.picker.buffers({
		confirm = function(picker, item)
			picker:close()
			if not item then
				return
			end

			local buf = item.buf
			-- 等选择器完成收尾，再切换窗口或缓冲区
			vim.schedule(function()
				if not vim.api.nvim_buf_is_valid(buf) then
					return
				end

				local win = vim.fn.win_findbuf(buf)[1]
				if win then
					vim.api.nvim_set_current_win(win)
				else
					vim.api.nvim_set_current_buf(buf)
				end
			end)
		end,
	})
end, { desc = "选择缓冲区" })

-- nil让Oil从当前文件的父目录开始，preview = {}用默认设置打开预览
map("n", "sf", function()
	require("oil").open_float(nil, { preview = {} })
end, { desc = "打开文件浏览器和预览" })

-- TypeScript用vtsls查源码定义，其他语言走LSP的实现跳转
map("n", "gI", function()
	local client = vim.lsp.get_clients({ bufnr = 0, name = "vtsls" })[1]
	if not client then
		vim.lsp.buf.implementation()
		return
	end

	local encoding = "utf-16"
	local params = vim.lsp.util.make_position_params(0, encoding)
	client:request("workspace/executeCommand", {
		command = "typescript.goToSourceDefinition",
		arguments = { params.textDocument.uri, params.position },
	}, function(err, locations)
		if err then
			vim.notify(err.message, vim.log.levels.ERROR)
		elseif locations and #locations > 0 then
			vim.lsp.util.show_document(locations[1], encoding, { focus = true })
		else
			vim.notify("找不到源码定义")
		end
	end, 0)
end, { desc = "调到源码定义或实现" })

map("n", "gd", function()
	Snacks.picker.lsp_definitions({ jump = { reuse_win = false } })
end, { desc = "跳到定义" })
map("n", "gD", Snacks.picker.lsp_declarations, { desc = "跳到声明" })
map("n", "gy", Snacks.picker.lsp_type_definitions, { desc = "跳到类型定义" })
map("n", "gr", Snacks.picker.lsp_references, { desc = "查找引用" })
map("n", ";c", Snacks.picker.lsp_incoming_calls, { desc = "查看谁调用了当前函数" })

map("n", "K", vim.lsp.buf.hover, { desc = "查看文档" })
map("n", "gK", vim.lsp.buf.signature_help, { desc = "查看函数参数" })
map("i", "<C-k>", vim.lsp.buf.signature_help, { desc = "查看函数参数" })
map("n", "gl", NvimYtg.diagnostics.open_float, { desc = "查看当前行诊断详情" })
map("n", "<C-j>", function()
	vim.diagnostic.jump({ count = 1, float = true })
end, { desc = "调到下一条诊断" })

map({ "n", "x" }, "<leader>ca", vim.lsp.buf.code_action, { desc = "查看代码操作" })
map("n", "<leader>cr", vim.lsp.buf.rename, { desc = "重命名符号" })
map("n", "<leader>cR", Snacks.rename.rename_file, { desc = "重命名文件" })
map("n", "<leader>cl", Snacks.picker.lsp_config, { desc = "查看LSP配置" })

map({ "n", "x" }, "<leader>f", function()
	require("conform").format()
end, { desc = "理解格式化" })

-- 查看当前行的提交信息
map("n", "<leader>gb", function()
	require("gitsigns").blame_line()
end, { desc = "查看当前行的Git历史" })

-- 查看整个文件每一行的提交信息
map("n", "<leader>gB", function()
	require("gitsigns").blame()
end, { desc = "查看整个文件的Git历史" })

-- 在新标签页查看当前行最后一次修改时的文件
map("n", "<leader>go", function()
	local async = require("gitsigns.async")
	local cache = require("gitsigns.cache").cache

	async.run(function()
		local bufnr = vim.api.nvim_get_current_buf()
		local lnum = vim.api.nvim_win_get_cursor(0)[1]
		local buffer_cache = cache[bufnr]
		if not buffer_cache then
			return
		end

		buffer_cache:get_blame(lnum)
		local blame = buffer_cache.blame
		if not blame or not blame.entries or not blame.entries[lnum] then
			return
		end

		local info = blame.entries[lnum]
		local sha = info.commit.sha

		-- 全零的提交号标识这一行还没有提交
		if tonumber("0x" .. sha:sub(1, 8)) == 0 then
			vim.notify("这一行还没有提交", vim.log.levels.WARN)
			return
		end

		require("gitsigns.actions.diffthis").show(sha, {
			bufnr = bufnr,
			path = info.filename,
			open = "tabnew",
		})

		async.schedule()
		pcall(vim.api.nvim_win_set_cursor, 0, { info.orig_lnum or lnum, 0 })
	end)
end, { desc = "在新标签页查看这一行的历史版本" })

-- 文件还有未暂存的改动时，暂存整个文件。
-- 已经全部暂存时，再按一次，撤销该文件的暂存
map("n", "<leader>gs", function()
	local gs = require("gitsigns")
	if #(gs.get_hunks() or {}) > 0 then
		gs.stage_buffer()
	else
		gs.reset_buffer_index()
	end
end, { desc = "切换整个文件的暂存状态" })

-- 暂存或撤销暂存光标所在的改动块
map("n", "<leader>gh", function()
	require("gitsigns").stage_hunk()
end, { desc = "切换当前改动块的暂存状态" })

-- 显示或隐藏当前文件的改动覆盖层
map("n", "<leader>gd", function()
	require("mini.diff").toggle_overlay()
end, { desc = "切换Git改动覆盖显示" })

-- 普通模式复制当前行的链接，可视模式复制选中行的链接。
map({ "n", "x" }, "<leader>gl", "<Cmd>GitLink<CR>", { desc = "复制 Git 永久链接" })

-- 用大写 L，在浏览器直接打开同一个链接。
map({ "n", "x" }, "<leader>gL", "<Cmd>GitLink!<CR>", { desc = "打开 Git 永久链接" })

-- 打开或关闭Git改动对照
map("n", "<leader>dv", "<Cmd>CodeDiff<CR>", { desc = "查看Git差异" })

-- 查看当前文件的提交历史，%代表当前文件
map("n", "<leader>dh", "<Cmd>CodeDiff history %<CR>", { desc = "查看当前文件历史" })

-- 查看整个仓库的提交历史
map("n", "<leader>dH", "<Cmd>CodeDiff history<CR>", { desc = "查看仓库历史" })

-- 记住当前窗口，再打开Lazygit
map("n", ";g", function()
	require("nvimytg.utils.lazygit").open()
end, { desc = "打开Lazygit" })

-- 用居中的圆角浮窗显示终端。收起时保留 Shell 和正在执行的命令。
local function toggle_terminal()
	Snacks.terminal.toggle(nil, {
		win = {
			position = "float",
			relative = "editor",
			width = 0.8,
			height = 0.8,
			border = "rounded",
			title = " 终端 ",
			title_pos = "center",
			backdrop = false,
			wo = { winblend = 0 },
			keys = {
				-- 只在这个 Snacks 终端里拦截终端输入模式的 Ctrl+/。
				hide_ctrl_slash = { "<C-/>", "hide", mode = "t" },
				hide_ctrl_underscore = { "<C-_>", "hide", mode = "t" },
			},
		},
	})
end

-- 某些终端会把 Ctrl+/ 传成 Ctrl+_。
for _, key in ipairs({ "<C-/>", "<C-_>" }) do
	map({ "n", "i" }, key, toggle_terminal, { desc = "显示或收起项目终端" })
end
