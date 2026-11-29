local M = {}

-- 用两个斜角字型画出标签的左右边缘
local left_edge = ""
local right_edge = ""

-- 根据当前配色主题动态取色，创建标签正文、边缘和空白区的高亮组
function M.setup()
  local highlight = vim.api.nvim_set_hl
  local active_fg, active_bg, inactive_fg, inactive_bg

  if vim.g.colors_name and vim.g.colors_name:find("^tokyonight") then
    local colors = require("tokyonight.colors").setup({ style = "storm" })
    active_fg, active_bg = colors.bg_dark, colors.blue
    inactive_fg, inactive_bg = colors.fg_dark, colors.bg_highlight
  else
    local colors = require("solarized-osaka.colors").setup()
    active_fg, active_bg = colors.base4, colors.yellow
    inactive_fg, inactive_bg = colors.base0, colors.base02
  end

  highlight(0, "TabLineActive", { fg = active_fg, bg = active_bg, bold = true })
  highlight(0, "TabLineInactive", { fg = inactive_fg, bg = inactive_bg })

  -- 边缘字型的前景色跟标签底色一致，字型之外透出终端背景
  highlight(0, "TabLineSepActive", { fg = active_bg, bg = "NONE" })
  highlight(0, "TabLineSepInactive", { fg = inactive_bg, bg = "NONE" })
  highlight(0, "TabLineFill", { bg = "NONE" })
end

-- 根据缓冲区类型和文件名，生成标签上看到的文字。
local function buffer_label(buf)
  if vim.bo[buf].buftype == "terminal" then
    return "[Terminal]"
  end

  local path = vim.api.nvim_buf_get_name(buf)
  -- Oil标签页显示当前目录。路径过长时，保留靠右的目录名。
  if vim.bo[buf].filetype == "oil" then
    local dir = require("oil").get_current_dir(buf)
    local label = dir and vim.fn.fnamemodify(dir, ":~") or path
    local length = vim.fn.strchars(label, true)

    if length > 20 then
      label = "..." .. vim.fn.strcharpart(label, length - 17, 17, true)
    end
    return label
  end
  if path == "" then
    return "[No Name]"
  end

  -- :t 从路径中去最后一段，先用完整文件名查图标，再截短显示名
  local name = vim.fn.fnamemodify(path, ":t")
  local icon = MiniIcons.get("file", name)
  if vim.fn.strchars(name, true) > 20 then
    name = vim.fn.strcharpart(name, 0, 17, true) .. "..."
  end
  return icon .. " " .. name
end

local function render_tab(tab, number, active)
  -- 每个标签页取它当前选中的窗口，再取那个窗口里的缓冲区
  local win = vim.api.nvim_tabpage_get_win(tab)
  local buf = vim.api.nvim_win_get_buf(win)
  local label = buffer_label(buf)

  if vim.bo[buf].modified then
    label = "[+] " .. label
  end

  -- 标签栏用%开头表示格式指令。文件名里真的有%时，把它转义
  label = label:gsub("%%", "%%%%")
  local text_hl = active and "%#TabLineActive#" or "%#TabLineInactive#"
  local edge_hl = active and "%#TabLineSepActive#" or "%#TabLineSepInactive#"

  return table.concat({
    "%" .. number .. "T",
    edge_hl, left_edge,
    text_hl, "  ", label, "  ",
    edge_hl, right_edge,
    "%T",
  })
end

function M.render()
  local current = vim.api.nvim_get_current_tabpage()
  local parts = {}

  for number, tab in ipairs(vim.api.nvim_list_tabpages()) do
    parts[#parts + 1] = render_tab(tab, number, tab == current)
  end

  return table.concat(parts) .. "%#TabLineFill#"
end

return M
