local M = {}

local commands = {
	"clean",
	"guide",
	"daily",
	"hint",
	"keep",
	"play",
	"quit",
	"report",
	"restart",
	"review",
	"run",
	"set",
	"stats",
	"test",
	"track",
}

function M.complete(arg, line)
	local words = vim.split(vim.trim(line), "%s+")
	local candidates = commands
	if #words > 2 or (#words == 2 and line:match("%s$")) then
		candidates = ({
			clean = { "all" },
			track = { "on", "off" },
			test = { "fast" },
			set = { "hud", "guide", "debounce", "review_limit", "keep_limit" },
		})[words[2]] or {}
	end
	if words[2] == "set" and words[3] == "hud" and (#words > 3 or line:match("%s$")) then
		candidates = { "topright", "bottomright" }
	elseif words[2] == "set" and words[3] == "guide" and (#words > 3 or line:match("%s$")) then
		candidates = { "on", "off" }
	end
	return vim.tbl_filter(function(item)
		return vim.startswith(item, arg)
	end, candidates)
end

local function dispatch(args)
	local cmd = args[1]
	if cmd == "test" then
		return require("dojo.tests").run(args[2] == "fast")
	end
	if cmd == "track" then
		return require("dojo.track").set(args[2])
	end
	if cmd == "set" then
		return require("dojo.store").set(args[2], args[3])
	end
	if cmd == "report" then
		return require("dojo.report").open()
	end
	local engine = require("dojo.engine")
	engine.setup()
	if cmd == nil then
		require("dojo.menu").open()
	elseif cmd == "play" then
		engine.play(args[2], args[3])
	elseif cmd == "daily" or cmd == "review" then
		require("dojo.review").start(cmd)
	elseif cmd == "run" then
		require("dojo.run").start(args[2])
	elseif cmd == "stats" then
		require("dojo.menu").stats()
	elseif cmd == "hint" or cmd == "restart" or cmd == "keep" or cmd == "quit" then
		engine[cmd]()
	elseif cmd == "guide" then
		engine.toggle_guide()
	elseif cmd == "clean" and (#args == 1 or (#args == 2 and args[2] == "all")) then
		require("dojo.sandbox").clean(args[2] == "all")
	else
		vim.notify("Dojo：未知命令或参数。输入 :Dojo 后按 Tab 查看子命令。", vim.log.levels.WARN)
	end
end

function M.command(args)
	local ok, err = pcall(dispatch, args)
	if not ok then
		vim.notify(
			"Dojo：操作失败。请检查 Dojo 目录权限和相关工具是否可用。\n"
				.. tostring(err):gsub("^.-:%d+: ", ""),
			vim.log.levels.ERROR
		)
	end
end

return M
