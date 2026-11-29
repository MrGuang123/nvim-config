local M = {}

-- 打开Lazygit之前的窗口，里面按e时，文件回到这个窗口
local origin_win = nil

function M.open()
	origin_win = vim.api.nvim_get_current_win()
	Snacks.lazygit()
end

-- 供Lazygit的编辑器命令调用，把焦点送回原来的窗口
function M.focus_origin()
	if origin_win and vim.api.nvim_win_is_valid(origin_win) then
		pcall(vim.api.nvim_set_current_win, origin_win)
	end
end

-- $NVIM是这次Neovim的RPC地址
local nvim_server = 'nvim --server "$NVIM"'

local focus_launch_pane = nvim_server
	.. [[ --remote-send '<Cmd>lua require("nvimytg.utils.lazygit").focus_origin()<CR>']]

-- @param opts? { at_line?: boolean}
function M.edit_command(opts)
	local at_line = opts and opts.at_line

	-- 不在Neovim里启动时，直接打开文件
	local outside_neovim = at_line and "nvim +{{line}} -- {{filename}}" or "nvim -- {{filename}}"

	-- 在Neovim里：关掉Lazygit，回到原窗口，再打开文件
	local inside_neovim = {
		nvim_server .. ' --remote-send "q"',
		focus_launch_pane,
		nvim_server .. " --remote {{filename}}",
	}
	if at_line then
		inside_neovim[#inside_neovim + 1] = nvim_server .. ' --remote-send ":{{line}}<CR>"'
	end

	-- {{filename}}和{{line}} 由Lazygit填入。
	-- if,then,else,fi用zsh执行条件判断
	return ('if test -z "$NVIM"; then %s; else %s; fi'):format(outside_neovim, table.concat(inside_neovim, "; "))
end

return M
