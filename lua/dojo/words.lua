local M = {}

M.identifiers = {
	"amber",
	"birch",
	"cedar",
	"delta",
	"ember",
	"fern",
	"grove",
	"hazel",
	"iris",
	"juniper",
	"kelp",
	"larch",
	"maple",
	"north",
	"opal",
	"pine",
	"quartz",
	"reed",
	"sage",
	"thorn",
	"umber",
	"vale",
	"willow",
}
M.verbs = { "read", "build", "load", "parse", "merge", "check", "find", "count", "send", "apply", "render", "update" }
M.domains = { "Order", "Invoice", "Ticket", "User", "Route", "Cart", "Receipt", "Stock" }
M.directories = { "src", "app", "lib", "internal", "shared", "packages", "modules" }
M.authors = { "Lin", "Chen", "Xu", "Zhou", "Wang", "Han", "Yun", "Gu", "Qi", "Fan" }
M.commits = {
	"梳理订单字段",
	"整理请求元数据",
	"调整缓存键",
	"拆分转换逻辑",
	"记录追踪信息",
	"补足测试样例",
	"归并默认值",
}
M.errors =
	{ "missing invoice", "stale customer", "invalid status", "duplicate order", "unexpected retry", "empty total" }

function M.lines(items)
	return table.concat(items, "\n") .. "\n"
end

function M.literal(text)
	-- 字面输入绕过自动配对，并保留小于号的原意。
	return (
		text:gsub(".", function(char)
			if char == "\n" then
				return "<CR>"
			end
			if char == "<" then
				return "<lt>"
			end
			if char:match("[\"'()`{}%[%]]") then
				return "<C-v>" .. char
			end
			return char
		end)
	)
end

function M.replace(text)
	return ":setlocal noautoindent nosmartindent indentexpr= formatoptions-=r formatoptions-=o<CR>ggcG"
		.. M.literal(text:gsub("\n$", ""))
		.. "<Esc>"
end

return M
