local M = {}

local HOST = "127.0.0.1"
local PORT = 18765
local URL = ("http://%s:%d/"):format(HOST, PORT)

local function dist_dir()
	return vim.fs.joinpath(vim.fn.stdpath("config"), "nvim-keymap-cheatsheet", "dist")
end

local function state_file()
	return vim.fs.joinpath(vim.fn.stdpath("state"), "keymap-cheatsheet.json")
end

local function read_state()
	local path = state_file()
	local ok, lines = pcall(vim.fn.readfile, path)
	if not ok or #lines == 0 then
		return nil
	end
	local decoded_ok, data = pcall(vim.json.decode, table.concat(lines, "\n"))
	if not decoded_ok or type(data) ~= "table" then
		return nil
	end
	return data
end

local function write_state(data)
	local path = state_file()
	vim.fn.mkdir(vim.fs.dirname(path), "p")
	vim.fn.writefile({ vim.json.encode(data) }, path)
end

local function clear_state()
	local path = state_file()
	if vim.fn.filereadable(path) == 1 then
		vim.fn.delete(path)
	end
end

local function pid_alive(pid)
	if type(pid) ~= "number" or pid <= 0 then
		return false
	end
	local ok, res = pcall(vim.uv.kill, pid, 0)
	return ok and res == 0
end

local function normalize_owners(owners, exclude_pid)
	local result = {}
	local seen = {}
	if type(owners) ~= "table" then
		return result
	end
	for _, pid in ipairs(owners) do
		if pid ~= exclude_pid and type(pid) == "number" and pid > 0 and pid % 1 == 0 and not seen[pid] and pid_alive(pid) then
			seen[pid] = true
			table.insert(result, pid)
		end
	end
	return result
end

local function add_owner(owners, pid)
	local result = normalize_owners(owners)
	if type(pid) == "number" and pid > 0 and pid % 1 == 0 then
		for _, existing in ipairs(result) do
			if existing == pid then
				return result
			end
		end
		table.insert(result, pid)
	end
	return result
end

local function terminate_pid(pid)
	if not pid_alive(pid) then
		return
	end
	pcall(vim.uv.kill, pid, "sigterm")
	vim.wait(600, function()
		return not pid_alive(pid)
	end, 30)
	if pid_alive(pid) then
		pcall(vim.uv.kill, pid, "sigkill")
	end
end

local function port_open(host, port)
	local tcp = vim.uv.new_tcp()
	if not tcp then
		return false
	end
	local done = false
	local ok = false
	tcp:connect(host, port, function(err)
		ok = (err == nil)
		done = true
		if not tcp:is_closing() then
			tcp:close()
		end
	end)
	vim.wait(150, function()
		return done
	end, 10)
	if not tcp:is_closing() then
		tcp:close()
	end
	return ok
end

local function chrome_applescript(target_url)
	local prefix = ("http://%s:%d"):format(HOST, PORT)
	return ([[
tell application "System Events"
  set chromeRunning to (name of processes) contains "Google Chrome"
end tell
if chromeRunning then
  tell application "Google Chrome"
    repeat with w in windows
      set tabIdx to 0
      repeat with t in tabs of w
        set tabIdx to tabIdx + 1
        if (URL of t as text) starts with %q then
          set active tab index of w to tabIdx
          set index of w to 1
          activate
          return "reused"
        end if
      end repeat
    end repeat
    if (count of windows) = 0 then
      make new window
    end if
    set URL of (make new tab at end of tabs of front window) to %q
    activate
    return "opened"
  end tell
end if
return "not_running"
]]):format(prefix, target_url)
end

local function open_in_chrome(target_url)
	if vim.fn.has("mac") ~= 1 then
		vim.ui.open(target_url)
		return "opened"
	end
	local res = vim.system({ "osascript", "-e", chrome_applescript(target_url) }, { text = true }):wait(2000)
	local status = res and res.code == 0 and vim.trim(res.stdout or "") or ""
	if status == "reused" or status == "opened" then
		return status
	end
	vim.system({ "open", "-a", "Google Chrome", target_url }, { detach = true })
	return "opened"
end

--- 启动本地速查静态服务并在 Google Chrome 中打开或复用标签页。
function M.start(opts)
	local dir = dist_dir()
	if vim.fn.isdirectory(dir) == 0 then
		vim.notify("找不到速查静态目录：" .. dir, vim.log.levels.ERROR)
		return false
	end

	local state = read_state()
	local alive = state and pid_alive(state.pid)
	local listening = port_open(HOST, PORT)
	local started_new = false
	local same_dir = state and state.dir == dir
	local self_pid = vim.fn.getpid()

	if not (alive and listening and same_dir) then
		if listening and not alive then
			vim.notify(("端口 %d 已被其他进程占用，无法启动速查服务"):format(PORT), vim.log.levels.ERROR)
			return false
		end
		if alive then
			terminate_pid(state.pid)
		end
		clear_state()

		local server_script = [=[
import signal
import sys
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

directory, host, port = sys.argv[1], sys.argv[2], int(sys.argv[3])

class Server(ThreadingHTTPServer):
    daemon_threads = True
    allow_reuse_address = True

class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=directory, **kwargs)

    def end_headers(self):
        self.send_header("Cache-Control", "no-cache, must-revalidate")
        super().end_headers()

    def log_message(self, fmt, *args):
        return

signal.signal(signal.SIGTERM, lambda *_: sys.exit(0))

server = Server((host, port), Handler)
try:
    server.serve_forever()
finally:
    server.server_close()
]=]
		local job = vim.fn.jobstart({
			"python3",
			"-c",
			server_script,
			dir,
			HOST,
			tostring(PORT),
		}, { detach = true })

		if job <= 0 then
			vim.notify("无法启动 python3 静态服务", vim.log.levels.ERROR)
			return false
		end

		local pid = vim.fn.jobpid(job)
		local ready = vim.wait(2000, function()
			return port_open(HOST, PORT)
		end, 40)

		if not ready then
			terminate_pid(pid)
			vim.notify("快捷键速查服务启动超时", vim.log.levels.ERROR)
			return false
		end

		write_state({ pid = pid, port = PORT, dir = dir, owners = { self_pid } })
		started_new = true
	else
		state.owners = add_owner(state.owners, self_pid)
		write_state(state)
	end

	if opts and opts.no_browser then
		return true
	end

	local browser_state = open_in_chrome(URL)
	if started_new then
		vim.notify(("已启动快捷键速查服务 (%s)"):format(URL), vim.log.levels.INFO)
	elseif browser_state == "reused" then
		vim.notify("已切换到 Chrome 中打开的快捷键速查标签页", vim.log.levels.INFO)
	else
		vim.notify(("已在 Chrome 打开快捷键速查 (%s)"):format(URL), vim.log.levels.INFO)
	end
	return true
end

--- 停止由本模块启动的本地速查服务，未运行时幂等返回。
function M.stop(opts)
	local silent = opts and opts.silent
	local state = read_state()
	if not state or not pid_alive(state.pid) then
		clear_state()
		if not silent then
			vim.notify("快捷键速查服务未运行", vim.log.levels.INFO)
		end
		return false
	end

	terminate_pid(state.pid)
	clear_state()
	if not silent then
		vim.notify("已停止快捷键速查服务", vim.log.levels.INFO)
	end
	return true
end

--- Neovim 退出前从活跃使用者中移除当前进程，最后一个实例退出时静默关闭服务。
function M.on_vim_leave()
	local state = read_state()
	if not state or type(state.owners) ~= "table" then
		return
	end

	local self_pid = vim.fn.getpid()
	local is_owner = false
	for _, pid in ipairs(state.owners) do
		if pid == self_pid then
			is_owner = true
			break
		end
	end
	if not is_owner then
		return
	end

	local remaining = normalize_owners(state.owners, self_pid)

	if #remaining > 0 then
		state.owners = remaining
		write_state(state)
		return
	end

	M.stop({ silent = true })
end

local group = vim.api.nvim_create_augroup("NvimYtgCheatsheet", { clear = true })
vim.api.nvim_create_autocmd("VimLeavePre", {
	group = group,
	callback = function()
		M.on_vim_leave()
	end,
})

M.url = URL
M.port = PORT
M.chrome_applescript = chrome_applescript

return M
