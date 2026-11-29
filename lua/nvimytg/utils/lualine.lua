local M = {}

local root_markers = {
  ".git", "lua", "package.json", "Makefile",
  "CMakeLists.txt", "go.mod", "pyproject.toml",
}

-- 和标签栏一样，文件名中的%要转义后才能玉洋显示。
local function escape_text(text)
  return (text:gsub("%%", "%%%%"))
end

function M.root_name()
  -- 0代表当前缓冲区，把标记放在同一组，优先选最近的匹配目录。
  local root = vim.fs.root(0, { root_markers })
  if not root or vim.fs.normalize(root) == vim.fs. normalize(vim.fn.getcwd()) then
    return ""
  end
  return escape_text(vim.fs.basename(root))
end

function M.pretty_path()
  local full_path = vim.api.nvim_buf_get_name(0)
  if full_path == "" then
    return ""
  end

  -- 文件位于工作目录下时显示相对路径，否则显示完整路径
  local path = vim.fs.relpath(vim.fn.getcwd(), full_path) or full_path
  local filename = vim.fs.basename(path)
  local directory = path:sub(1, #path - #filename)

  -- 文件名平时加粗，有未保存修改时换成MatchParen高亮
  local highlight = vim.bo.modified and "MatchParen" or "NvimYtgStatusFilename"
  local lock = (vim.bo.readonly or not vim.bo.modifiable) and " 󰌾 " or ""

  return escape_text(directory)
    .. "%#" .. highlight .. "#" .. escape_text(filename)
    .. "%#lualine_c_normal#" .. lock
end

-- 正在录制时返回寄存器名，平时返回空字符串
function M.macro_register()
  return vim.fn.reg_recording()
end

-- 把Gitsigns的changed字段转换成lualine要的modified。
function M.git_diff()
  local signs = vim.b.gitsigns_status_dict
  if signs then
    return { added = signs.added, modified = signs.changed, removed = signs.removed }
  end
end

return M
