"use strict";

const configurationMappings = [
  {"id": "black-hole-x", "category": "编辑与寄存器", "keys": ["x"], "mode": "普通模式", "modes": "n", "title": "删除光标下字符", "description": "把删除的字符放入黑洞寄存器，保留之前复制的文字。", "command": "\"_x", "scope": "全局", "source": "我的配置", "location": "lua/nvimytg/config/keymaps.lua:7"},
  {"id": "black-hole-delete", "category": "编辑与寄存器", "keys": ["空格", "d"], "mode": "普通、可视／选择模式", "modes": "nv", "title": "删除并保留寄存器", "description": "删除内容但不覆盖剪贴板（丢进黑洞寄存器），普通模式需接删除范围，可视模式直接删选区。", "command": "\"_d", "scope": "全局", "source": "我的配置", "location": "lua/nvimytg/config/keymaps.lua:8"},
  {"id": "black-hole-delete-tail", "category": "编辑与寄存器", "keys": ["空格", "D"], "mode": "普通、可视／选择模式", "modes": "nv", "title": "用黑洞寄存器执行 D", "description": "从光标删到行尾，同时保留之前复制的剪贴板内容（不覆盖寄存器）。", "command": "\"_D", "scope": "全局", "source": "我的配置", "location": "lua/nvimytg/config/keymaps.lua:9"},
  {"id": "black-hole-change", "category": "编辑与寄存器", "keys": ["空格", "c"], "mode": "普通、可视／选择模式", "modes": "nv", "title": "改写并保留寄存器", "description": "删掉指定范围并进入插入模式，同时不覆盖你刚才复制的剪贴板。", "command": "\"_c", "scope": "全局", "source": "我的配置", "location": "lua/nvimytg/config/keymaps.lua:10"},
  {"id": "black-hole-change-tail", "category": "编辑与寄存器", "keys": ["空格", "C"], "mode": "普通、可视／选择模式", "modes": "nv", "title": "用黑洞寄存器执行 C", "description": "从光标删到行尾并进入插入模式，不覆盖之前复制的剪贴板。", "command": "\"_C", "scope": "全局", "source": "我的配置", "location": "lua/nvimytg/config/keymaps.lua:11"},
  {"id": "yank-zero-paste", "category": "编辑与寄存器", "keys": ["空格", "p"], "mode": "普通、可视／选择模式", "modes": "nv", "title": "粘贴最近一次 yank", "description": "只粘贴最近一次复制（yank）的文字，忽略中间删除操作覆盖掉的内容。", "command": "\"0p", "scope": "全局", "source": "我的配置", "location": "lua/nvimytg/config/keymaps.lua:14"},
  {"id": "native-put-before", "category": "编辑与寄存器", "keys": ["空格", "P"], "mode": "普通模式", "modes": "n", "title": "从未命名寄存器向前粘贴", "description": "按 P 的规则在光标前或当前行上方粘贴。", "command": "\"P", "scope": "全局", "source": "我的配置", "location": "lua/nvimytg/config/keymaps.lua:15"},
  {"id": "black-hole-dw", "category": "编辑与寄存器", "keys": ["d", "w"], "mode": "普通模式", "modes": "n", "title": "向词首选取并删除", "description": "从光标向左删到词首且不覆盖剪贴板（适合光标在词尾时往回删词）。", "command": "vb\"_d", "scope": "全局", "source": "我的配置", "location": "lua/nvimytg/config/keymaps.lua:18"},
  {"id": "increment-number", "category": "编辑与寄存器", "keys": ["+"], "mode": "普通模式", "modes": "n", "title": "递增数字", "description": "把当前行光标处（或向右最近的）数字加 1，前面可加次数。", "command": "<C-a>", "scope": "全局", "source": "我的配置", "location": "lua/nvimytg/config/keymaps.lua:21"},
  {"id": "decrement-number", "category": "编辑与寄存器", "keys": ["-"], "mode": "普通模式", "modes": "n", "title": "递减数字", "description": "把当前行光标处（或向右最近的）数字减 1，前面可加次数。", "command": "<C-x>", "scope": "全局", "source": "我的配置", "location": "lua/nvimytg/config/keymaps.lua:22"},
  {"id": "select-file", "category": "编辑与寄存器", "keys": ["Ctrl+a"], "mode": "普通模式", "modes": "n", "title": "按行选中整个文件", "description": "全选整个文件的所有行（等价于常规编辑器的全选）。", "command": "ggVG", "scope": "全局", "source": "我的配置", "location": "lua/nvimytg/config/keymaps.lua:25"},
  {"id": "tab-edit", "category": "窗口与标签页", "keys": ["t", "e"], "mode": "普通模式", "modes": "n", "title": "打开空标签页", "description": "新建一个空白标签页（类似浏览器新建标签页）。", "command": ":tabedit", "scope": "全局", "source": "我的配置", "location": "lua/nvimytg/config/keymaps.lua:28"},
  {"id": "next-tab", "category": "窗口与标签页", "keys": ["Tab"], "mode": "普通模式", "modes": "n", "title": "切换到下一标签页", "description": "切换到右侧下一个标签页。", "command": ":tabnext", "scope": "全局", "source": "我的配置", "location": "lua/nvimytg/config/keymaps.lua:29"},
  {"id": "prev-tab", "category": "窗口与标签页", "keys": ["Shift+Tab"], "mode": "普通模式", "modes": "n", "title": "切换到上一标签页", "description": "切换到左侧上一个标签页。", "command": ":tabprevious", "scope": "全局", "source": "我的配置", "location": "lua/nvimytg/config/keymaps.lua:30"},
  {"id": "horizontal-split", "category": "窗口与标签页", "keys": ["s", "s"], "mode": "普通模式", "modes": "n", "title": "水平分屏", "description": "在当前窗口下方新开一个水平分屏。", "command": ":split", "scope": "全局", "source": "我的配置", "location": "lua/nvimytg/config/keymaps.lua:33"},
  {"id": "vertical-split", "category": "窗口与标签页", "keys": ["s", "v"], "mode": "普通模式", "modes": "n", "title": "垂直分屏", "description": "在当前窗口右侧新开一个垂直分屏。", "command": ":vsplit", "scope": "全局", "source": "我的配置", "location": "lua/nvimytg/config/keymaps.lua:34", "practice": "orders"},
  {"id": "window-left", "category": "窗口与标签页", "keys": ["s", "h"], "mode": "普通模式", "modes": "n", "title": "聚焦左侧窗口", "description": "执行 Ctrl+w h。", "command": "<C-w>h", "scope": "全局", "source": "我的配置", "location": "lua/nvimytg/config/keymaps.lua:37", "practice": "orders"},
  {"id": "window-below", "category": "窗口与标签页", "keys": ["s", "j"], "mode": "普通模式", "modes": "n", "title": "聚焦下方窗口", "description": "执行 Ctrl+w j。", "command": "<C-w>j", "scope": "全局", "source": "我的配置", "location": "lua/nvimytg/config/keymaps.lua:38"},
  {"id": "window-above", "category": "窗口与标签页", "keys": ["s", "k"], "mode": "普通模式", "modes": "n", "title": "聚焦上方窗口", "description": "执行 Ctrl+w k。", "command": "<C-w>k", "scope": "全局", "source": "我的配置", "location": "lua/nvimytg/config/keymaps.lua:39"},
  {"id": "window-right", "category": "窗口与标签页", "keys": ["s", "l"], "mode": "普通模式", "modes": "n", "title": "聚焦右侧窗口", "description": "执行 Ctrl+w l。", "command": "<C-w>l", "scope": "全局", "source": "我的配置", "location": "lua/nvimytg/config/keymaps.lua:40", "practice": "orders"},
  {"id": "window-close", "category": "窗口与标签页", "keys": ["s", "c"], "mode": "普通模式", "modes": "n", "title": "关闭当前窗口", "description": "执行 Ctrl+w c，仅剩一个窗口时保留不退出。", "command": "<C-w>c", "scope": "全局", "source": "我的配置", "location": "lua/nvimytg/config/keymaps.lua:41"},
  {"id": "insert-line-end", "category": "编辑与寄存器", "keys": ["Ctrl+e"], "mode": "插入模式", "modes": "i", "title": "插入模式跳到行尾", "description": "插入模式下光标直接跳到行尾；若补全菜单正开着，先关闭补全。", "command": "<End>", "scope": "全局", "source": "我的配置", "location": "lua/nvimytg/config/keymaps.lua:44"},
  {"id": "newer-jump", "category": "窗口与标签页", "keys": ["Ctrl+m"], "mode": "普通模式", "modes": "n", "title": "前往较新的跳转位置", "description": "跳转「前进」，与 Ctrl+o（后退）配对，类似浏览器的前进与后退。", "command": "<C-i>", "scope": "全局", "source": "我的配置", "location": "lua/nvimytg/config/keymaps.lua:47"},
  {"id": "blank-after", "category": "编辑与寄存器", "keys": ["空格", "o"], "mode": "普通模式", "modes": "n", "title": "在下方新开空白行", "description": "在注释行下方开新行时去掉自动续写的注释符号（如 //、--、*），并保留缩进。", "command": "o<Esc>^Da", "scope": "全局", "source": "我的配置", "location": "lua/nvimytg/config/keymaps.lua:50"},
  {"id": "blank-before", "category": "编辑与寄存器", "keys": ["空格", "O"], "mode": "普通模式", "modes": "n", "title": "在上方新开空白行", "description": "在注释行上方开新行时去掉自动续写的注释符号（如 //、--、*），并保留缩进。", "command": "O<Esc>^Da", "scope": "全局", "source": "我的配置", "location": "lua/nvimytg/config/keymaps.lua:51"},
  {"id": "close-hidden-buffers", "category": "文件与缓冲区", "keys": ["空格", "b", "d"], "mode": "普通模式", "modes": "n", "title": "关闭隐藏缓冲区", "description": "一键关闭后台未显示在任何窗口里的文件缓冲区，未保存文件会自动跳过。", "command": "delete_hidden_buffers", "scope": "全局", "source": "我的配置", "location": "lua/nvimytg/config/keymaps.lua:54"},
  {"id": "enter-command", "category": "终端与消息组织", "keys": ["q", ":"], "mode": "普通模式", "modes": "n", "title": "进入命令行", "description": "直接进入底部 : 命令行，防止想退出时手滑按反弹出命令历史窗口。", "command": ":", "scope": "全局", "source": "我的配置", "location": "lua/nvimytg/config/keymaps.lua:59"},
  {"id": "copy-relative-position", "category": "文件与缓冲区", "keys": ["空格", "y", "f"], "mode": "普通模式", "modes": "n", "title": "复制相对路径和行号", "description": "复制当前文件的相对路径与行号到剪贴板，方便发给同事或 AI 定位代码。", "command": "yank_relative_path_with_line", "scope": "全局", "source": "我的配置", "location": "lua/nvimytg/config/keymaps.lua:62", "practice": "docs"},
  {"id": "copy-absolute-position", "category": "文件与缓冲区", "keys": ["空格", "y", "p"], "mode": "普通模式", "modes": "n", "title": "复制绝对路径和行号", "description": "复制当前文件的完整绝对路径与行号到剪贴板。", "command": "yank_absolute_path_with_line", "scope": "全局", "source": "我的配置", "location": "lua/nvimytg/config/keymaps.lua:67"},
  {"id": "copy-line-diagnostics", "category": "代码与诊断", "keys": ["空格", "y", "d"], "mode": "普通模式", "modes": "n", "title": "复制当前行诊断", "description": "把当前行的报错或警告全文（含路径、行号、错误码）复制到剪贴板，方便贴给 AI 排查。", "command": "NvimYtg.diagnostics.yank_line", "scope": "全局", "source": "我的配置", "location": "lua/nvimytg/config/keymaps.lua:72"},
  {"id": "copy-code", "category": "编辑与寄存器", "keys": ["空格", "c", "c"], "mode": "可视／选择模式", "modes": "v", "title": "复制选区为代码块", "description": "把可视模式选中的代码包装成带语言、路径和行号的 Markdown 代码块并复制。", "command": "copy_as_codeblock", "scope": "全局", "source": "我的配置", "location": "lua/nvimytg/config/keymaps.lua:77", "practice": "docs"},
  {"id": "open-package", "category": "文件与缓冲区", "keys": ["空格", "j"], "mode": "普通模式", "modes": "n", "title": "查看 package.json", "description": "在居中浮窗里快速打开当前项目根目录的 package.json，查脚本或依赖不用切文件。", "command": "open_package_json", "scope": "全局", "source": "我的配置", "location": "lua/nvimytg/config/keymaps.lua:82"},
  {"id": "save-leader", "category": "文件与缓冲区", "keys": ["空格", "w"], "mode": "普通模式", "modes": "n", "title": "保存当前文件", "description": "保存当前文件；若已配格式化工具且未暂停，会自动格式化。", "command": ":write", "scope": "全局", "source": "我的配置", "location": "lua/nvimytg/config/keymaps.lua:87", "practice": "orders"},
  {"id": "save-control", "category": "文件与缓冲区", "keys": ["Ctrl+s"], "mode": "普通、插入模式", "modes": "ni", "title": "保存当前文件", "description": "保存当前文件；在插入模式下按会自动退回普通模式并保存。", "command": ":write", "scope": "全局", "source": "我的配置", "location": "lua/nvimytg/config/keymaps.lua:88–91", "practice": "orders", "runtime": "已在 Neovim 0.12.6 的匹配模式与缓冲区核对。"},
  {"id": "next-symbol-reference", "category": "代码与诊断", "keys": ["]", "]"], "mode": "普通、终端输入模式", "modes": "nt", "title": "跳到下一处符号引用", "description": "在当前文件里跳到光标所在变量或函数的下一处使用位置（支持前置计数）。", "command": "Snacks.words.jump", "scope": "全局", "source": "我的配置", "location": "lua/nvimytg/plugins/keymaps.lua:6"},
  {"id": "prev-symbol-reference", "category": "代码与诊断", "keys": ["[", "["], "mode": "普通、终端输入模式", "modes": "nt", "title": "跳到上一处符号引用", "description": "在当前文件里跳到光标所在变量或函数的上一处使用位置。", "command": "Snacks.words.jump", "scope": "全局", "source": "我的配置", "location": "lua/nvimytg/plugins/keymaps.lua:11"},
  {"id": "find-file", "category": "查找与选择器", "keys": [";", "f"], "mode": "普通模式", "modes": "n", "title": "按文件名查找", "description": "按文件名模糊查找项目文件（类似 VS Code 的 Cmd+P，包含隐藏文件）。", "command": "Snacks.picker.files", "scope": "全局", "source": "我的配置", "location": "lua/nvimytg/plugins/keymaps.lua:18", "practice": "orders", "runtime": "已在 Neovim 0.12.6 的匹配模式与缓冲区核对。"},
  {"id": "grep-content", "category": "查找与选择器", "keys": [";", "r"], "mode": "普通模式", "modes": "n", "title": "搜索文件内容", "description": "全文搜索项目代码内容（类似 VS Code 的全局搜索，包含隐藏文件）。", "command": "Snacks.picker.grep", "scope": "全局", "source": "我的配置", "location": "lua/nvimytg/plugins/keymaps.lua:19", "practice": "orders"},
  {"id": "resume-picker", "category": "查找与选择器", "keys": [";", ";"], "mode": "普通模式", "modes": "n", "title": "恢复上次搜索", "description": "重新打开上一次关掉的搜索面板，保留刚才的关键词和光标位置。", "command": "Snacks.picker.resume", "scope": "全局", "source": "我的配置", "location": "lua/nvimytg/plugins/keymaps.lua:20", "practice": "orders"},
  {"id": "picker-diagnostics", "category": "代码与诊断", "keys": [";", "e"], "mode": "普通模式", "modes": "n", "title": "查看诊断", "description": "打开报错与警告汇总面板（类似 VS Code 底部「问题 / Problems」列表）。", "command": "Snacks.picker.diagnostics", "scope": "全局", "source": "我的配置", "location": "lua/nvimytg/plugins/keymaps.lua:21"},
  {"id": "notifications", "category": "终端与消息组织", "keys": [";", "n"], "mode": "普通模式", "modes": "n", "title": "查看通知历史", "description": "回看之前一闪而过的右上角通知消息历史。", "command": "Snacks.picker.notifications", "scope": "全局", "source": "我的配置", "location": "lua/nvimytg/plugins/keymaps.lua:22"},
  {"id": "picker-diff", "category": "Git 与差异", "keys": [";", "h"], "mode": "普通模式", "modes": "n", "title": "查找 Git 改动块", "description": "列出 Git 仓库里所有改过的代码块（hunk），预览并快速跳转。", "command": "Snacks.picker.git_diff", "scope": "全局", "source": "我的配置", "location": "lua/nvimytg/plugins/keymaps.lua:23"},
  {"id": "buffers-picker", "category": "文件与缓冲区", "keys": ["\\", "\\"], "mode": "普通模式", "modes": "n", "title": "选择缓冲区", "description": "列出当前会话已打开的文件（缓冲区）并快速切换，已在分屏显示的直接聚焦。", "command": "Snacks.picker.buffers", "scope": "全局", "source": "我的配置", "location": "lua/nvimytg/plugins/keymaps.lua:27"},
  {"id": "browse-files", "category": "文件与缓冲区", "keys": ["s", "f"], "mode": "普通模式", "modes": "n", "title": "打开文件浏览器", "description": "以可编辑文本浮窗打开当前目录（Oil），像改文本一样新建、重命名、删文件。", "command": "oil.open_float", "scope": "全局", "source": "我的配置", "location": "lua/nvimytg/plugins/keymaps.lua:54"},
  {"id": "source-definition", "category": "代码与诊断", "keys": ["g", "I"], "mode": "普通模式", "modes": "n", "title": "跳到源码定义或实现", "description": "跳过 .d.ts 类型声明直达真实源码实现（TS/JS），其他语言跳到接口实现。", "command": "typescript.goToSourceDefinition", "scope": "全局", "source": "我的配置", "location": "lua/nvimytg/plugins/keymaps.lua:59"},
  {"id": "go-definition", "category": "代码与诊断", "keys": ["g", "d"], "mode": "普通模式", "modes": "n", "title": "跳到定义", "description": "跳到光标所在函数、变量或组件的定义处（类似 VS Code 的 F12 / Cmd+点击）。", "command": "Snacks.picker.lsp_definitions", "scope": "全局", "source": "我的配置", "location": "lua/nvimytg/plugins/keymaps.lua:82", "practice": "orders", "runtime": "已在 Neovim 0.12.6 的匹配模式与缓冲区核对。"},
  {"id": "go-declaration", "category": "代码与诊断", "keys": ["g", "D"], "mode": "普通模式", "modes": "n", "title": "跳到声明", "description": "跳到当前符号的声明处（如声明与实现分离时查看声明）。", "command": "Snacks.picker.lsp_declarations", "scope": "全局", "source": "我的配置", "location": "lua/nvimytg/plugins/keymaps.lua:85"},
  {"id": "go-type", "category": "代码与诊断", "keys": ["g", "y"], "mode": "普通模式", "modes": "n", "title": "跳到类型定义", "description": "跳到当前变量对应「类型」的定义处（例如光标在变量上，直接跳到它的 interface/type）。", "command": "Snacks.picker.lsp_type_definitions", "scope": "全局", "source": "我的配置", "location": "lua/nvimytg/plugins/keymaps.lua:86"},
  {"id": "go-references", "category": "代码与诊断", "keys": ["g", "r"], "mode": "普通模式", "modes": "n", "title": "查找符号引用", "description": "在面板里列出整个项目中所有引用到当前符号的位置（类似 VS Code 的 Shift+F12）。", "command": "Snacks.picker.lsp_references", "scope": "全局", "source": "我的配置", "location": "lua/nvimytg/plugins/keymaps.lua:87", "practice": "orders", "runtime": "已在 Neovim 0.12.6 的匹配模式与缓冲区核对。"},
  {"id": "incoming-calls", "category": "代码与诊断", "keys": [";", "c"], "mode": "普通模式", "modes": "n", "title": "查看上游调用", "description": "反查调用链：列出有哪些函数调用了当前函数（Call Hierarchy）。", "command": "Snacks.picker.lsp_incoming_calls", "scope": "全局", "source": "我的配置", "location": "lua/nvimytg/plugins/keymaps.lua:88"},
  {"id": "hover-doc", "category": "代码与诊断", "keys": ["K"], "mode": "普通模式", "modes": "n", "title": "查看符号文档", "description": "浮窗查看光标处符号的类型签名和注释文档（类似 VS Code 鼠标悬停提示）。", "command": "vim.lsp.buf.hover", "scope": "全局", "source": "我的配置", "location": "lua/nvimytg/plugins/keymaps.lua:90"},
  {"id": "signature-normal", "category": "代码与诊断", "keys": ["g", "K"], "mode": "普通模式", "modes": "n", "title": "查看函数参数", "description": "普通模式下浮窗查看当前函数调用的参数列表和类型说明。", "command": "vim.lsp.buf.signature_help", "scope": "全局", "source": "我的配置", "location": "lua/nvimytg/plugins/keymaps.lua:91", "practice": "csv"},
  {"id": "signature-insert", "category": "代码与诊断", "keys": ["Ctrl+k"], "mode": "插入模式", "modes": "i", "title": "查看函数参数", "description": "插入模式填函数参数时，浮窗提示参数列表和当前参数位置。", "command": "vim.lsp.buf.signature_help", "scope": "全局", "source": "我的配置", "location": "lua/nvimytg/plugins/keymaps.lua:92"},
  {"id": "line-diagnostic-float", "category": "代码与诊断", "keys": ["g", "l"], "mode": "普通模式", "modes": "n", "title": "查看当前行的完整诊断", "description": "用浮窗展开当前行的完整报错或警告（行尾提示被截断时用它看全文）。", "command": "NvimYtg.diagnostics.open_float", "scope": "全局", "source": "我的配置", "location": "lua/nvimytg/plugins/keymaps.lua:93"},
  {"id": "next-diagnostic", "category": "代码与诊断", "keys": ["Ctrl+j"], "mode": "普通模式", "modes": "n", "title": "跳到下一条诊断", "description": "在当前文件里跳到下一处报错或警告，并自动弹出诊断详情浮窗。", "command": "vim.diagnostic.jump", "scope": "全局", "source": "我的配置", "location": "lua/nvimytg/plugins/keymaps.lua:94"},
  {"id": "code-action", "category": "代码与诊断", "keys": ["空格", "c", "a"], "mode": "普通、可视模式", "modes": "nx", "title": "查看代码操作", "description": "弹出快速修复与重构菜单（相当于 VS Code 光标旁的小灯泡 💡）。", "command": "vim.lsp.buf.code_action", "scope": "全局", "source": "我的配置", "location": "lua/nvimytg/plugins/keymaps.lua:98"},
  {"id": "rename-symbol", "category": "代码与诊断", "keys": ["空格", "c", "r"], "mode": "普通模式", "modes": "n", "title": "重命名符号", "description": "按语义全项目重命名变量、函数或类型（相当于 VS Code 的 F2），自动同步所有引用。", "command": "vim.lsp.buf.rename", "scope": "全局", "source": "我的配置", "location": "lua/nvimytg/plugins/keymaps.lua:99"},
  {"id": "rename-file", "category": "代码与诊断", "keys": ["空格", "c", "R"], "mode": "普通模式", "modes": "n", "title": "重命名文件", "description": "重命名当前文件，并通知语言服务器自动更新其他文件里的 import 路径。", "command": "Snacks.rename.rename_file", "scope": "全局", "source": "我的配置", "location": "lua/nvimytg/plugins/keymaps.lua:100"},
  {"id": "lsp-config", "category": "代码与诊断", "keys": ["空格", "c", "l"], "mode": "普通模式", "modes": "n", "title": "查看 LSP 配置", "description": "查看当前已注册和运行中的语言服务器配置，排查某语言补全/跳转为何未生效。", "command": "Snacks.picker.lsp_config", "scope": "全局", "source": "我的配置", "location": "lua/nvimytg/plugins/keymaps.lua:101"},
  {"id": "format-code", "category": "代码与诊断", "keys": ["空格", "f"], "mode": "普通、可视模式", "modes": "nx", "title": "运行格式化", "description": "立即手动格式化整个文件（或可视选中的局部代码），优先外部格式化器，否则回退 LSP。", "command": "conform.format", "scope": "全局", "source": "我的配置", "location": "lua/nvimytg/plugins/keymaps.lua:103"},
  {"id": "git-blame", "category": "Git 与差异", "keys": ["空格", "g", "b"], "mode": "普通模式", "modes": "n", "title": "查看当前行的提交信息", "description": "浮窗查看当前行是谁在什么时候、哪次提交改的（Git Blame）。", "command": "gitsigns.blame_line", "scope": "全局", "source": "我的配置", "location": "lua/nvimytg/plugins/keymaps.lua:108"},
  {"id": "git-blame-file", "category": "Git 与差异", "keys": ["空格", "g", "B"], "mode": "普通模式", "modes": "n", "title": "查看整个文件的提交信息", "description": "在左侧边栏显示整个文件每一行的作者与提交记录，按 q 关闭。", "command": "gitsigns.blame", "scope": "全局", "source": "我的配置", "location": "lua/nvimytg/plugins/keymaps.lua:113"},
  {"id": "git-historical-line", "category": "Git 与差异", "keys": ["空格", "g", "o"], "mode": "普通模式", "modes": "n", "title": "查看这一行的历史版本", "description": "在新标签页打开「最后一次修改当前行的那次提交」时的完整文件并定位到该行。", "command": "gitsigns.actions.diffthis", "scope": "全局", "source": "我的配置", "location": "lua/nvimytg/plugins/keymaps.lua:118"},
  {"id": "git-stage-buffer", "category": "Git 与差异", "keys": ["空格", "g", "s"], "mode": "普通模式", "modes": "n", "title": "切换文件的暂存状态", "description": "暂存（git add）整个当前文件；已全部暂存时再按一次取消暂存。", "command": "gitsigns.stage_buffer", "scope": "全局", "source": "我的配置", "location": "lua/nvimytg/plugins/keymaps.lua:158"},
  {"id": "git-stage-hunk", "category": "Git 与差异", "keys": ["空格", "g", "h"], "mode": "普通模式", "modes": "n", "title": "切换改动块的暂存状态", "description": "只暂存光标所在的这一小块改动（hunk）；已暂存的块再按一次取消暂存。", "command": "gitsigns.stage_hunk", "scope": "全局", "source": "我的配置", "location": "lua/nvimytg/plugins/keymaps.lua:168"},
  {"id": "mini-diff-overlay", "category": "Git 与差异", "keys": ["空格", "g", "d"], "mode": "普通模式", "modes": "n", "title": "切换改动覆盖层", "description": "在当前编辑区原地内联展开修改前的旧代码对照，再按一次收起。", "command": "mini.diff.toggle_overlay", "scope": "全局", "source": "我的配置", "location": "lua/nvimytg/plugins/keymaps.lua:173"},
  {"id": "git-permalink", "category": "Git 与差异", "keys": ["空格", "g", "l"], "mode": "普通、可视模式", "modes": "nx", "title": "复制 Git 永久链接", "description": "生成当前行（或可视选中多行）在远程仓库网页上的永久链接并复制到剪贴板。", "command": ":GitLink", "scope": "全局", "source": "我的配置", "location": "lua/nvimytg/plugins/keymaps.lua:178", "runtime": "已在 Neovim 0.12.6 的匹配模式与缓冲区核对。"},
  {"id": "git-open-permalink", "category": "Git 与差异", "keys": ["空格", "g", "L"], "mode": "普通、可视模式", "modes": "nx", "title": "打开 Git 永久链接", "description": "直接在浏览器中打开当前行（或可视选中多行）在远程仓库上的对应页面。", "command": ":GitLink!", "scope": "全局", "source": "我的配置", "location": "lua/nvimytg/plugins/keymaps.lua:181", "runtime": "已在 Neovim 0.12.6 的匹配模式与缓冲区核对。"},
  {"id": "git-diff", "category": "Git 与差异", "keys": ["空格", "d", "v"], "mode": "普通模式", "modes": "n", "title": "查看 Git 差异", "description": "打开全屏双栏 Git 差异视图（CodeDiff），左侧选文件，右侧对照未提交改动。", "command": ":CodeDiff", "scope": "全局", "source": "我的配置", "location": "lua/nvimytg/plugins/keymaps.lua:184", "practice": "orders", "runtime": "已在 Neovim 0.12.6 的匹配模式与缓冲区核对。"},
  {"id": "git-file-history", "category": "Git 与差异", "keys": ["空格", "d", "h"], "mode": "普通模式", "modes": "n", "title": "查看当前文件历史", "description": "在 CodeDiff 视图里按时间线浏览当前文件的历次提交与改动。", "command": ":CodeDiff history %", "scope": "全局", "source": "我的配置", "location": "lua/nvimytg/plugins/keymaps.lua:187"},
  {"id": "git-repo-history", "category": "Git 与差异", "keys": ["空格", "d", "H"], "mode": "普通模式", "modes": "n", "title": "查看仓库历史", "description": "在 CodeDiff 视图里浏览整个 Git 仓库的提交历史。", "command": ":CodeDiff history", "scope": "全局", "source": "我的配置", "location": "lua/nvimytg/plugins/keymaps.lua:190"},
  {"id": "lazygit", "category": "Git 与差异", "keys": [";", "g"], "mode": "普通模式", "modes": "n", "title": "打开 Lazygit", "description": "在浮窗打开 Lazygit 图形化终端工具，集中完成提交、切分支、交互式变基等操作。", "command": "NvimYtg.utils.lazygit.open", "scope": "全局", "source": "我的配置", "location": "lua/nvimytg/plugins/keymaps.lua:193", "practice": "orders"},
  {"id": "terminal", "category": "终端与消息组织", "keys": ["Ctrl+/"], "mode": "普通、插入模式", "modes": "ni", "title": "显示或收起项目终端", "description": "弹出或收起居中浮窗终端；收起只是隐藏，正在运行的命令和服务不会中断。", "command": "Snacks.terminal.toggle", "scope": "全局", "source": "我的配置", "location": "lua/nvimytg/plugins/keymaps.lua:220–221", "practice": "orders", "aliases": ["Ctrl+_", "<C-/>", "<C-_>"], "runtime": "已在 Neovim 0.12.6 的匹配模式与缓冲区核对。"},
  {"id": "terminal-hide", "category": "终端与消息组织", "keys": ["Ctrl+/"], "mode": "终端输入模式", "modes": "t", "title": "收起当前 Snacks 终端浮窗", "description": "在终端浮窗正在输入命令时，把浮窗收起并回到代码编辑区。", "command": "hide", "scope": "Snacks 终端缓冲区", "source": "我的配置", "location": "lua/nvimytg/plugins/keymaps.lua:211–214", "practice": "orders", "aliases": ["Ctrl+_", "<C-/>", "<C-_>"], "runtime": "已在 Neovim 0.12.6 的匹配模式与缓冲区核对。"},
  {"id": "oil-parent", "category": "文件与缓冲区", "keys": ["h"], "mode": "普通模式", "modes": "n", "title": "回到上级目录", "description": "在 Oil 文件浏览浮窗里退回上一级目录；普通代码文件里的左移不受影响。", "command": "actions.parent", "scope": "Oil 缓冲区", "source": "我的配置", "location": "lua/nvimytg/plugins/util.lua:15", "runtime": "已在 Neovim 0.12.6 的匹配模式与缓冲区核对（nowait=1）。"},
  {"id": "oil-close", "category": "文件与缓冲区", "keys": ["q"], "mode": "普通模式", "modes": "n", "title": "关闭 Oil 并恢复原缓冲区", "description": "关闭 Oil 文件浏览浮窗并回到原文件；不影响普通文件里的录制宏。", "command": "actions.close", "scope": "Oil 缓冲区", "source": "我的配置", "location": "lua/nvimytg/plugins/util.lua:16", "runtime": "已在 Neovim 0.12.6 的匹配模式与缓冲区核对（nowait=1）。"},
  {"id": "package-close-q", "category": "文件与缓冲区", "keys": ["q"], "mode": "普通模式", "modes": "n", "title": "关闭 package.json 浮窗", "description": "关闭 package.json 浮窗（仅在该浮窗内生效，不影响其他窗口）。", "command": ":close", "scope": "package.json 浮窗", "source": "我的配置", "location": "lua/nvimytg/utils/editor.lua:125–129", "runtime": "已在 Neovim 0.12.6 的匹配模式与缓冲区核对。"},
  {"id": "package-close-esc", "category": "文件与缓冲区", "keys": ["Esc"], "mode": "普通模式", "modes": "n", "title": "退出 package.json 浮窗", "description": "关闭 package.json 浮窗。", "command": ":close", "scope": "package.json 浮窗", "source": "我的配置", "location": "lua/nvimytg/utils/editor.lua:125–129", "runtime": "已在 Neovim 0.12.6 的匹配模式与缓冲区核对。"},
  {"id": "mini-diff-next", "category": "Git 与差异", "keys": ["]", "c"], "mode": "普通、可视、操作符等待模式", "modes": "nxo", "title": "跳到下一个 MiniDiff 改动块", "description": "在当前文件里跳到下一处 Git 改动块（hunk），无需打开 Diff 面板。", "command": "goto_next", "scope": "全局", "source": "我的配置", "location": "lua/nvimytg/plugins/editor.lua:177", "runtime": "n / x / o 的 maparg 均显示全局。"},
  {"id": "mini-diff-prev", "category": "Git 与差异", "keys": ["[", "c"], "mode": "普通、可视、操作符等待模式", "modes": "nxo", "title": "跳到上一个 MiniDiff 改动块", "description": "在当前文件里跳到上一处 Git 改动块（hunk）。", "command": "goto_prev", "scope": "全局", "source": "我的配置", "location": "lua/nvimytg/plugins/editor.lua:178", "runtime": "n / x / o 的 maparg 均显示全局。"},
  {"id": "blink-cmd-left", "category": "终端与消息组织", "keys": ["Left"], "mode": "命令行模式", "modes": "c", "title": "命令行左键移动光标", "description": "在底部 : 命令行里按左方向键正常向左移动光标（取消补全插件对方向键的占用）。", "command": "false", "scope": "Blink 命令行覆盖", "source": "配置覆盖", "location": "lua/nvimytg/plugins/editor.lua:39"},
  {"id": "blink-cmd-right", "category": "终端与消息组织", "keys": ["Right"], "mode": "命令行模式", "modes": "c", "title": "命令行右键移动光标", "description": "在底部 : 命令行里按右方向键正常向右移动光标（取消补全插件对方向键的占用）。", "command": "false", "scope": "Blink 命令行覆盖", "source": "配置覆盖", "location": "lua/nvimytg/plugins/editor.lua:40"},
  {"id": "showkeys-toggle", "category": "终端与消息组织", "keys": ["空格", "k", "w"], "mode": "普通模式", "modes": "n", "title": "开关右上角按键浮窗", "description": "开关右上角的实时按键显示浮窗（默认开启，停按 3 秒自动隐藏）。", "command": ":ShowkeysToggle", "scope": "当前会话", "source": "我的配置", "location": "lua/nvimytg/plugins/keymaps.lua:24", "aliases": [":ShowkeysToggle"]},
  {"id": "insert-enter", "category": "编辑与寄存器", "keys": ["Enter"], "mode": "插入模式", "modes": "i", "title": "接受补全或在配对标签间换行", "description": "有补全候选项时确认补全；光标在配对标签中间时拆成带缩进的三行；其余正常换行。", "command": "accept → tag_newline.split → fallback", "scope": "全局", "source": "我的配置", "location": "lua/nvimytg/plugins/editor.lua:10"},
  {"id": "toggle-formatter", "category": "代码与诊断", "keys": [":ToggleFormatter"], "mode": "命令行模式", "modes": "c", "title": "切换当前缓冲区保存格式化", "description": "临时暂停或恢复当前文件的「保存时自动格式化」（改老文件不想整页重排时用）。", "command": ":ToggleFormatter", "scope": "当前缓冲区", "source": "自定义命令", "location": "lua/nvimytg/config/commands.lua:3"},
  {"id": "cheatsheet-start", "category": "终端与消息组织", "keys": ["空格", "k", "s"], "mode": "普通模式", "modes": "n", "title": "启动并在 Chrome 打开快捷键速查", "description": "启动或复用本地 18765 静态服务，在 Google Chrome 复用或新建标签页打开速查网页。", "command": "NvimYtg.cheatsheet.start", "scope": "全局", "source": "我的配置", "location": "lua/nvimytg/config/keymaps.lua:94"},
  {"id": "cheatsheet-stop", "category": "终端与消息组织", "keys": ["空格", "k", "e"], "mode": "普通模式", "modes": "n", "title": "停止快捷键速查服务", "description": "安全停止本地快捷键速查服务并清理状态，不会强关浏览器标签页。", "command": "NvimYtg.cheatsheet.stop", "scope": "全局", "source": "我的配置", "location": "lua/nvimytg/config/keymaps.lua:95"},
  {"id": "toggle-which-key", "category": "终端与消息组织", "keys": [":ToggleWhichKey"], "mode": "命令行模式", "modes": "c", "title": "切换底部快捷键提示浮窗", "description": "即时开启或关闭 which-key 自动弹出（也可通过 vim.g.nvimytg_which_key 默认关闭）。", "command": ":ToggleWhichKey", "scope": "当前会话", "source": "自定义命令", "location": "lua/nvimytg/config/commands.lua:11"},
  {"id": "toggle-theme", "category": "终端与消息组织", "keys": [":ToggleTheme"], "mode": "命令行模式", "modes": "c", "title": "切换两款 Neovim 深色主题", "description": "在 Solarized Osaka 与 Tokyo Night Storm 之间切换并记住上次选择。", "command": ":ToggleTheme", "scope": "当前会话", "source": "自定义命令", "location": "lua/nvimytg/config/commands.lua:17"},
  {"id": "theme-tokyonight-day", "category": "终端与消息组织", "keys": [":colorscheme tokyonight-day"], "mode": "命令行模式", "modes": "c", "title": "切换到 Tokyo Night Day 亮色主题", "description": "仅在当前 Neovim 会话使用 Tokyo Night Day 的浅色编辑区底色。", "command": ":colorscheme tokyonight-day", "scope": "当前会话", "source": "我的配置", "location": "lua/nvimytg/plugins/ui.lua:16", "aliases": [":colo tokyonight-day"]},
  {"id": "theme-solarized-osaka-light", "category": "终端与消息组织", "keys": [":colorscheme solarized-osaka-light"], "mode": "命令行模式", "modes": "c", "title": "切换到 Solarized Osaka Light 亮色主题", "description": "仅在当前 Neovim 会话使用 Solarized Osaka Light 的浅色编辑区底色。", "command": ":colorscheme solarized-osaka-light", "scope": "当前会话", "source": "我的配置", "location": "lua/nvimytg/plugins/ui.lua:7", "aliases": [":colo solarized-osaka-light"]},
];

const installedPlugins = [
  {"name": "blink.cmp", "description": "插入与命令行补全", "rev": "78336bc89ee5365633bcf754d93df01678b5c08f", "src": "https://github.com/saghen/blink.cmp", "version": "1.0.0 - 2.0.0"},
  {"name": "codediff.nvim", "description": "工作区、历史与冲突差异", "rev": "eee54e78e6f152a6eb03b090e95f7576c96a5ad9", "src": "https://github.com/esmuellert/codediff.nvim"},
  {"name": "conform.nvim", "description": "代码格式化", "rev": "016802de402556da54c36bd7359b441266b01cdd", "src": "https://github.com/stevearc/conform.nvim"},
  {"name": "gitlinker.nvim", "description": "生成 Git 永久链接", "rev": "e035542b103876f7ecafaf5c7f1ff4764ca6ff55", "src": "https://github.com/linrongbin16/gitlinker.nvim"},
  {"name": "gitsigns.nvim", "description": "改动块、暂存与 blame", "rev": "c0862d382a35b7b45757d8d151a6a634c09bf3ce", "src": "https://github.com/lewis6991/gitsigns.nvim"},
  {"name": "incline.nvim", "description": "窗口内文件标签", "rev": "debd628e9395f7a9da57bdc31ce75ca6b40a880b", "src": "https://github.com/b0o/incline.nvim"},
  {"name": "lualine.nvim", "description": "状态栏", "rev": "221ce6b2d999187044529f49da6554a92f740a96", "src": "https://github.com/nvim-lualine/lualine.nvim"},
  {"name": "mason-tool-installer.nvim", "description": "管理外部工具安装", "rev": "443f1ef8b5e6bf47045cb2217b6f748a223cf7dc", "src": "https://github.com/WhoIsSethDaniel/mason-tool-installer.nvim"},
  {"name": "mason.nvim", "description": "管理 LSP 与开发工具", "rev": "2a6940af80375532e5e9e7c1f2fc6319a1b7a69d", "src": "https://github.com/mason-org/mason.nvim"},
  {"name": "mini.diff", "description": "缓冲区差异与改动覆盖层", "rev": "da3ab33e65015819874de00f4ad8c35f45ad3f64", "src": "https://github.com/craftzdog/mini.diff", "version": "'feat/grouping'"},
  {"name": "mini.icons", "description": "文件图标", "rev": "5d58117d176c133f4cb5585ec8cb3450881c89a0", "src": "https://github.com/nvim-mini/mini.icons"},
  {"name": "mini.pairs", "description": "成对符号输入", "rev": "e332261859814c307e72458222070f84b6d6f4e8", "src": "https://github.com/nvim-mini/mini.pairs"},
  {"name": "nvim-highlight-colors", "description": "颜色值预览", "rev": "e4c7af0211866162d999ce0bdd6a029302e19139", "src": "https://github.com/brenoprata10/nvim-highlight-colors"},
  {"name": "nvim-lspconfig", "description": "语言服务器配置", "rev": "4648fd8ba5c678d7e2db75ae44ffac269bb589d8", "src": "https://github.com/neovim/nvim-lspconfig"},
  {"name": "nvim-treesitter", "description": "语法解析", "rev": "37e52c733ada9d8d544d53a763140ef1ba404353", "src": "https://github.com/nvim-treesitter/nvim-treesitter", "version": "'main'"},
  {"name": "nvim-ts-autotag", "description": "自动补上 HTML 与 JSX 的闭合标签", "rev": "d7220b55e16ed3c04e88086256def5d282429493", "src": "https://github.com/windwp/nvim-ts-autotag", "version": "'d7220b55e16ed3c04e88086256def5d282429493'"},
  {"name": "oil.nvim", "description": "目录缓冲区与预览", "rev": "d3733d933833a0e59b813ecec99341527adf0c28", "src": "https://github.com/stevearc/oil.nvim"},
  {"name": "showkeys", "description": "右上角按键浮窗与重复计数", "rev": "cb0a50296f11f1e585acffba8c253b9e8afc1f84", "src": "https://github.com/nvzone/showkeys"},
  {"name": "snacks.nvim", "description": "选择器、终端、通知与 Lazygit", "rev": "882c996cf28183f4d63640de0b4c02ec886d01f2", "src": "https://github.com/folke/snacks.nvim"},
  {"name": "solarized-osaka.nvim", "description": "配色主题", "rev": "a21176efde15fab21fabda0bf2ba123ed6d7332d", "src": "https://github.com/craftzdog/solarized-osaka.nvim"},
  {"name": "tiny-cmdline.nvim", "description": "命令行浮窗", "rev": "ac9c6557c66da6308eb523643df8778f3cbe652f", "src": "https://github.com/rachartier/tiny-cmdline.nvim"},
  {"name": "todo-comments.nvim", "description": "注释标记", "rev": "31e3c38ce9b29781e4422fc0322eb0a21f4e8668", "src": "https://github.com/folke/todo-comments.nvim"},
  {"name": "tokyonight.nvim", "description": "Tokyo Night 配色主题", "rev": "cdc07ac78467a233fd62c493de29a17e0cf2b2b6", "src": "https://github.com/folke/tokyonight.nvim"},
  {"name": "treesitter-autoinstall.nvim", "description": "按文件类型安装语法解析器", "rev": "b60bd6b84ec9bd3ce6447e51bff6ffc6142f60b7", "src": "https://github.com/mks-h/treesitter-autoinstall.nvim"},
  {"name": "which-key.nvim", "description": "底部快捷键提示浮窗", "rev": "3aab2147e74890957785941f0c1ad87d0a44c15a", "src": "https://github.com/folke/which-key.nvim"},
];

// Selected references. The built-in help and pinned plugin documentation contain the full bindings.
const referenceMappings = [
  ["native-ciw", "ciw", "编辑与寄存器", "n", "改写光标所在的词", "c 是改写操作符，iw 选中词内部；例如把 HTTP 方法参数的一个词换掉。", "ciw", "change.txt · :help ciw", "orders"],
  ["native-ciquote", 'ci"', "编辑与寄存器", "n", "改写双引号内文本", 'c 加 i" 作用于引号内，保留两侧引号。', 'ci"', 'motion.txt · :help i"', "incident"],
  ["native-repeat", ".", "编辑与寄存器", "n", "重复上一次修改", "在新位置按点重复上次修改；n. 组合可逐处处理。", ".", "repeat.txt · :help .", "incident"],
  ["native-undo", "u", "编辑与寄存器", "n", "撤销编辑", "撤销一个改动；Ctrl+r 重做。", "u", "undo.txt · :help undo", "orders"],
  ["native-visual-line", "V", "编辑与寄存器", "n", "按行启动可视选择", "选择整行，适合复制示例或结构化代码块。", "V", "visual.txt · :help linewise-visual", "docs"],
  ["native-paste-zero", '"0p', "编辑与寄存器", "n", "粘贴最近复制的文字", "普通 yank 进入 0 号寄存器，删除可改写未命名寄存器。", '"0p', "change.txt · :help quote0"],
  ["native-format-paragraph", "gqap", "编辑与寄存器", "n", "重排当前段落", "gq 加 ap，重排当前段落。操作前确认边界，避免把表格或围栏选进去。", "gqap", "change.txt · :help gq"],
  ["native-jump-back", "Ctrl+o", "窗口与标签页", "n", "回到较早的跳转位置", "用跳转列表从定义或搜索结果返回。", "<C-o>", "motion.txt · :help CTRL-O", "orders"],
  ["native-search", "/", "查找与选择器", "n", "向前搜索文件", "输入模式后回车。n 按原方向找下一处，N 反向。", "/", "pattern.txt · :help /", "incident"],
  ["native-vimgrep", ":vimgrep", "查找与选择器", "c", "把跨文件匹配放入 quickfix", "例如 :vimgrep /status/ src/**/*.js，然后 :copen 查看、:cnext 前进。", ":vimgrep", "quickfix.txt · :help :vimgrep"],
  ["native-command", ":", "终端与消息组织", "n", "进入命令行", "输入 :write 或其它 Ex 命令。", ":write", "cmdline.txt · :help :"],
  ["native-window-next", "Ctrl+w", "窗口与标签页", "n", "使用窗口命令前缀", "例如 Ctrl+w w 切换窗口，Ctrl+w h 聚焦左侧窗口。", "<C-w>w", "windows.txt · :help CTRL-W_w"],
].map(([id, key, category, modes, title, description, command, location, practice]) => ({
  id, keys: [key], category, modes, title, description, command, location, practice, scope: "原生", source: "Neovim 0.12.6",
}));

const pinnedPluginMappings = [
  ["codediff-select", "Enter", "CodeDiff 文件列表", "n", "选择文件或切换目录展开", "在目录行展开或收起；在文件行打开差异。", "explorer.select", "lua/codediff/ui/explorer/keymaps.lua:29"],
  ["codediff-preview-down", "j", "CodeDiff 文件列表", "n", "移动光标并预览", "配置启用了自动打开，移到文件行便更新预览。k、上下方向键也按方向移动。", "auto_open_on_cursor", "lua/codediff/ui/explorer/render.lua:96"],
  ["codediff-next-hunk", "]c", "CodeDiff 差异窗口", "n", "下一个差异块", "在 CodeDiff 的差异窗口切到下一块；[c 回上一块。", "view.next_hunk", "lua/codediff/config.lua:112"],
  ["codediff-history-select", "Enter", "CodeDiff 历史列表", "n", "选择历史或切换展开", "在历史面板按当前条目打开提交或文件，也可展开节点。", "history.select", "lua/codediff/config.lua:152"],
  ["codediff-conflict-incoming", "<leader>ct", "CodeDiff 冲突结果", "n", "接受当前块传入改动", "在合并冲突视图选取传入一侧的变化。", "conflict.accept_incoming", "lua/codediff/config.lua:167"],
  ["blink-enter", "Enter", "Blink 插入补全", "i", "确认当前补全项", "enter 预设有选中项时确认，否则触发回车回退。", "keymap.preset = enter", "lua/blink/cmp/keymap/presets.lua:76", "blink.cmp"],
  ["blink-cmd-tab", "Tab", "Blink 命令行补全", "c", "显示、插入或选择补全项", "cmdline 预设尝试显示并插入或接受唯一候选，否则选择下一项。", "cmdline.keymap.preset", "lua/blink/cmp/keymap/presets.lua:27", "blink.cmp"],
].map(([id, key, scope, modes, title, description, command, location, plugin = "codediff.nvim"]) => ({
  id, keys: key.startsWith("<leader>") ? ["空格", ...key.slice(8)] : [key],
  category: plugin === "codediff.nvim" ? "Git 与差异" : "代码与诊断",
  title, description, command, location, plugin, scope, source: "插件预设", modes,
  practice: plugin === "codediff.nvim" && ["codediff-select", "codediff-preview-down"].includes(id) ? "orders" : undefined,
}));

const nativeMore = [
  ["motion-word", "w", "编辑与寄存器", "n", "移动到下个词首", "和 d、c 等操作符组合。此配置另有自定义 dw；可在原生帮助查看 d 与 w 的组合。", "w", "motion.txt"],
  ["motion-end-word", "e", "编辑与寄存器", "n", "移动到词尾", "可先到词尾观察再做修改。", "e", "motion.txt"],
  ["motion-line-end", "$", "编辑与寄存器", "n", "移动到行尾", "计数大于 1 时可到后续行的行尾。", "$", "motion.txt"],
  ["motion-match", "%", "代码与诊断", "n", "寻找配对项", "在括号上检查与之配对的另一端。", "%", "motion.txt"],
  ["motion-top", "gg", "文件与缓冲区", "n", "回到文件开头", "输入行号再按 gg 可跳到特定行。", "gg", "motion.txt"],
  ["motion-bottom", "G", "文件与缓冲区", "n", "跳到文件末尾", "输入行号再按 G 可跳到特定行。", "G", "motion.txt"],
  ["operator-word", "iw", "编辑与寄存器", "o", "选词内部", "与 c、d、y 等操作符组合。ciw 修改，diw 删除，yiw 复制。", "iw", "motion.txt"],
  ["change-lines", "dd", "编辑与寄存器", "n", "删除当前行", "计数如 3dd 删除三行，也可先选寄存器。", "dd", "change.txt"],
  ["yank-line", "yy", "编辑与寄存器", "n", "复制当前行", '可输入 "ayy 把当前行存到 a 寄存器。', "yy", "change.txt"],
  ["put-register", '"ap', "编辑与寄存器", "n", "从命名寄存器粘贴", "从 a 寄存器粘贴。p 的位置依寄存器中的内容类型而定。", "p", "change.txt"],
  ["show-registers", ":registers", "编辑与寄存器", "c", "查看寄存器内容", "例如 :registers a 0 比较 a 与最近一次 yank。", ":registers", "change.txt"],
  ["native-redo", "Ctrl+r", "编辑与寄存器", "n", "重做改动", "与 u 往返核对修改范围。", "CTRL-R", "undo.txt"],
  ["native-insert-cw", "Ctrl+w", "编辑与寄存器", "i", "插入时删除前一个词", "光标前的词被删除，保留插入模式。", "i_CTRL-W", "insert.txt"],
  ["native-search-prev", "?", "查找与选择器", "n", "向后搜索文件", "用 n 继续向后，用 N 反向。", "?", "pattern.txt"],
  ["native-search-word", "*", "查找与选择器", "n", "搜索当前词", "向前搜索光标所在完整单词。与语言服务器引用查询的语义不同。", "star", "pattern.txt"],
  ["native-find-character", "f", "查找与选择器", "n", "定位本行字符", "例如 f, 跳到下一个逗号。原生 ; 重复查找，同键前缀可能受用户映射影响。", "f", "motion.txt"],
  ["native-qf-open", ":copen", "查找与选择器", "c", "打开 quickfix 列表", "运行 :vimgrep 后用列表查看文件和行号。", ":copen", "quickfix.txt"],
  ["native-qf-next", ":cnext", "查找与选择器", "c", "打开下一个 quickfix 项", "也可用 :cprevious 回到上一项。", ":cnext", "quickfix.txt"],
  ["native-global-print", ":g", "查找与选择器", "c", "对匹配行执行命令", "先用 :g/模式/p 预览，确认命中范围后改用替换命令。", ":global", "repeat.txt", "incident"],
  ["native-substitute", ":s", "编辑与寄存器", "c", "替换指定范围的匹配", "默认当前行，% 指整个缓冲区。c 标志逐项确认。", ":substitute", "change.txt", "incident"],
  ["native-split", ":split", "窗口与标签页", "c", "打开水平分屏", "可带文件名。该配置另有 ss。", ":split", "windows.txt"],
  ["native-vsplit", ":vsplit", "窗口与标签页", "c", "打开垂直分屏", "可带文件名。该配置另有 sv。", ":vsplit", "windows.txt"],
  ["native-window-close", "Ctrl+w c", "窗口与标签页", "n", "关闭当前窗口", "保留其他窗口和需要复用的缓冲区。", "CTRL-W_c", "windows.txt"],
  ["native-terminal-normal", "Ctrl+\\ Ctrl+n", "终端与消息组织", "t", "退出终端输入模式", "切到终端缓冲区的普通模式，再使用窗口命令。", "t_CTRL-\\_CTRL-N", "intro.txt"],
  ["native-command-history", "Up", "终端与消息组织", "c", "访问上一条命令", "已输入前缀时匹配历史中该前缀。", "c_<Up>", "cmdline.txt"],
  ["native-macro", "qa", "编辑与寄存器", "n", "录制宏到寄存器 a", "按 q 结束录制，用 @a 回放。确认动作步骤可重复，再加计数。", "q", "repeat.txt"],

  // 1. 进入插入模式
  ["native-insert-before", "i", "编辑与寄存器", "n", "在光标前开始输入", "在当前字符左侧进入插入模式，最常用的编辑入口。", "i", "insert.txt"],
  ["native-insert-line-start", "I", "编辑与寄存器", "n", "跳到行首非空处输入", "跳过行首缩进空格，直接把光标移到本行第一个有效字符前开始输入。", "I", "insert.txt"],
  ["native-append", "a", "编辑与寄存器", "n", "在光标后开始输入", "在当前字符右侧进入插入模式，适合在词尾补充内容。", "a", "insert.txt"],
  ["native-append-line-end", "A", "编辑与寄存器", "n", "跳到行尾追加输入", "直接跳到本行最末尾并进入插入模式，常用于行尾补分号或逗号。", "A", "insert.txt"],
  ["native-open-below", "o", "编辑与寄存器", "n", "在下方新开一行输入", "在当前行下面插入新行，自动对齐缩进并进入插入模式。", "o", "insert.txt"],
  ["native-open-above", "O", "编辑与寄存器", "n", "在上方新开一行输入", "在当前行上面插入新行，自动对齐缩进并进入插入模式。", "O", "insert.txt"],

  // 2. 行内 / 词级 / 段落 / 屏幕移动
  ["motion-line-start-zero", "0", "编辑与寄存器", "n", "跳到行首第 1 列", "无视缩进，直接把光标移到当前行最左端第 1 列。", "0", "motion.txt"],
  ["motion-first-nonblank", "^", "编辑与寄存器", "n", "跳到行首第一个非空字符", "跳过前面的缩进空格，停在代码真正的第一个字符上。", "^", "motion.txt"],
  ["motion-back-word", "b", "编辑与寄存器", "n", "向左跳到上一个词首", "按单词边界往回跳，遇到标点符号也会停顿。", "b", "motion.txt"],
  ["motion-big-word", "W", "编辑与寄存器", "n", "跳到下一个大词首", "只按空格或制表符分隔，一口气跳过带点号、连字符的完整标识或路径。", "W", "motion.txt"],
  ["motion-big-back-word", "B", "编辑与寄存器", "n", "向左跳到上一个大词首", "只按空白分隔往回跳，直接跨过符号与标点。", "B", "motion.txt"],
  ["motion-big-end-word", "E", "编辑与寄存器", "n", "跳到当前或下个大词尾", "只按空白分隔，跳到完整非空片段的最后一个字符。", "E", "motion.txt"],
  ["motion-prev-paragraph", "{", "编辑与寄存器", "n", "跳到上一个空行（段落开头）", "按空行分块快速向上跨段移动。", "{", "motion.txt"],
  ["motion-next-paragraph", "}", "编辑与寄存器", "n", "跳到下一个空行（段落结尾）", "按空行分块快速向下跨段移动。", "}", "motion.txt"],
  ["motion-screen-top", "H", "编辑与寄存器", "n", "跳到当前屏幕顶部", "光标直接移到可视窗口最上方（High），不滚屏。", "H", "motion.txt"],
  ["motion-screen-mid", "M", "编辑与寄存器", "n", "跳到当前屏幕正中", "光标直接移到可视窗口中间一行（Middle）。", "M", "motion.txt"],
  ["motion-screen-bot", "L", "编辑与寄存器", "n", "跳到当前屏幕底部", "光标直接移到可视窗口最下方（Low），不滚屏。", "L", "motion.txt"],

  // 3. 翻页与滚屏定位
  ["scroll-half-down", "Ctrl+d", "文件与缓冲区", "n", "向下滚动半屏", "阅读长文件时最常用的半屏下翻，光标随页面一起往下。", "CTRL-D", "scroll.txt"],
  ["scroll-half-up", "Ctrl+u", "文件与缓冲区", "n", "向上滚动半屏", "阅读长文件时最常用的半屏上翻，光标随页面一起往上。", "CTRL-U", "scroll.txt"],
  ["scroll-page-down", "Ctrl+f", "文件与缓冲区", "n", "向下翻一整页", "整屏向下翻页（Forward）。", "CTRL-F", "scroll.txt"],
  ["scroll-page-up", "Ctrl+b", "文件与缓冲区", "n", "向上翻一整页", "整屏向上翻页（Backward）。", "CTRL-B", "scroll.txt"],
  ["scroll-center", "zz", "文件与缓冲区", "n", "把当前行滚到屏幕正中", "保持光标所在行不变，把视野居中对齐。", "zz", "scroll.txt"],
  ["scroll-top", "zt", "文件与缓冲区", "n", "把当前行滚到屏幕顶部", "把当前行推到窗口上方（保留 scrolloff 留白），方便往下多看后续代码。", "zt", "scroll.txt"],
  ["scroll-bottom", "zb", "文件与缓冲区", "n", "把当前行滚到屏幕底部", "把当前行放到窗口下方，方便往上看上文代码。", "zb", "scroll.txt"],
  ["scroll-line-down", "Ctrl+e", "文件与缓冲区", "n", "画面向下滚动一行", "只微调屏幕视野往下移一行，光标尽量留在原代码行上。", "CTRL-E", "scroll.txt"],
  ["scroll-line-up", "Ctrl+y", "文件与缓冲区", "n", "画面向上滚动一行", "只微调屏幕视野往上移一行，光标尽量留在原代码行上。", "CTRL-Y", "scroll.txt"],

  // 4. 编辑操作符、删改粘贴、缩进、大小写、注释与宏
  ["native-delete-op", "d", "编辑与寄存器", "n", "删除操作符（接范围）", "后接移动或文本对象即可删除对应范围，如删到行尾或删掉括号内内容。", "d", "change.txt"],
  ["native-delete-eol", "D", "编辑与寄存器", "n", "从光标删到行尾", "一次性清空当前光标位置及右侧这一整段直到行尾。", "D", "change.txt"],
  ["native-change-op", "c", "编辑与寄存器", "n", "改写操作符（接范围）", "删掉指定范围的内容后立刻进入插入模式，最适合就地替换片段。", "c", "change.txt"],
  ["native-change-eol", "C", "编辑与寄存器", "n", "改写从光标到行尾", "删掉光标到行尾的文字并直接进入插入模式重新输入。", "C", "change.txt"],
  ["native-change-line", "cc", "编辑与寄存器", "n", "改写整行内容", "清空当前行原有文字但保留原本的缩进空格，并进入插入模式。", "cc", "change.txt"],
  ["native-yank-op", "y", "编辑与寄存器", "n", "复制操作符（接范围）", "后接移动或文本对象即可复制对应范围，如复制当前词或括号内文本。", "y", "change.txt"],
  ["native-yank-eol", "Y", "编辑与寄存器", "n", "复制到行尾", "在 Neovim 默认行为中复制从当前光标到本行末尾的内容。", "Y", "change.txt"],
  ["native-put-after", "p", "编辑与寄存器", "n", "在光标后或下方粘贴", "字符内容贴在光标右侧，整行内容贴在当前行下一行。", "p", "change.txt"],
  ["native-put-before-native", "P", "编辑与寄存器", "n", "在光标前或上方粘贴", "字符内容贴在光标左侧，整行内容贴在当前行上一行。", "P", "change.txt"],
  ["native-replace-char", "r", "编辑与寄存器", "n", "替换光标下单个字符", "按下后接着按一个新字符即可原地替换，完成后仍停留在普通模式。", "r", "change.txt"],
  ["native-replace-mode", "R", "编辑与寄存器", "n", "进入连续覆盖模式", "后续输入的每一个字符都会直接覆写光标处原字符，按 Esc 退出。", "R", "insert.txt"],
  ["native-delete-char", "x", "编辑与寄存器", "n", "删除光标下的字符", "原地删掉光标所在单个字符（本配置已将此键改用黑洞寄存器，不污染剪贴板）。", "x", "change.txt"],
  ["native-delete-prev-char", "X", "编辑与寄存器", "n", "删除光标前一个字符", "相当于在普通模式下执行一次退格删除。", "X", "change.txt"],
  ["native-join-lines", "J", "编辑与寄存器", "n", "把下一行合并到当前行", "去掉换行符并自动补一个空格，把下一行拼接到本行末尾。", "J", "change.txt"],
  ["native-toggle-case", "~", "编辑与寄存器", "n", "切换光标字母大小写", "把当前字母的大小写反转并将光标右移一格。", "~", "change.txt"],
  ["native-lowercase-op", "gu", "编辑与寄存器", "n", "转为小写操作符", "后接范围或重复本键，把选定词或整行字母全部转为小写。", "gu", "change.txt"],
  ["native-uppercase-op", "gU", "编辑与寄存器", "n", "转为大写操作符", "后接范围或重复本键，把变量名或常量快速改为全大写。", "gU", "change.txt"],
  ["native-indent-right", ">>", "编辑与寄存器", "n", "当前行向右缩进一级", "把当前行整行右移一个缩进宽度（shiftwidth），前面可加行数。", ">>", "change.txt"],
  ["native-indent-left", "<<", "编辑与寄存器", "n", "当前行向左缩进一级", "把当前行整行左移减少一个缩进宽度，前面可加行数。", "<<", "change.txt"],
  ["native-auto-indent", "==", "编辑与寄存器", "n", "自动对齐当前行缩进", "按当前文件类型的语法规则重新计算并修正本行缩进。", "==", "change.txt"],
  ["native-increment", "Ctrl+a", "编辑与寄存器", "n", "原生递增光标处数字", "把本行当前或右侧第一个整数加 1（注意：本配置已改绑为全选，递增请用 +）。", "CTRL-A", "change.txt"],
  ["native-decrement", "Ctrl+x", "编辑与寄存器", "n", "原生递减光标处数字", "把本行当前或右侧第一个整数减 1（本配置也绑了更顺手的 -）。", "CTRL-X", "change.txt"],
  ["native-macro-replay", "@a", "编辑与寄存器", "n", "回放寄存器 a 的宏", "把先前录在寄存器 a 里的动作重新执行一遍，之后按两次 @ 可继续重复。", "@", "repeat.txt"],
  ["native-comment-line", "gcc", "代码与诊断", "n", "切换当前行注释", "按当前语言注释格式给本行加上或去掉注释（Neovim 原生内置，支持计数）。", "gcc", "various.txt"],
  ["native-comment-op", "gc", "代码与诊断", "n", "注释操作符（接范围）", "后接移动或段落等文本对象，批量切换多行代码的注释状态。", "gc", "various.txt"],

  // 5. 可视模式入口（n）与可视模式操作（x）
  ["native-visual-char", "v", "编辑与寄存器", "n", "启动按字符可视选择", "从光标处开始按字符逐格拉出选区，适合精准选中词或片段。", "v", "visual.txt"],
  ["native-visual-block", "Ctrl+v", "编辑与寄存器", "n", "启动列块矩形选择", "拉出矩形列选区（列编辑），方便多行同时对齐、批量加前缀或尾部分号。", "CTRL-V", "visual.txt"],
  ["native-reselect-visual", "gv", "编辑与寄存器", "n", "重新选中上次的可视选区", "刚才操作完退出了可视模式，用它一键恢复上一次选中的区域。", "gv", "visual.txt"],
  ["visual-yank", "y", "编辑与寄存器", "x", "复制选中内容", "把可视模式下高亮选中的文字复制进寄存器并回到普通模式。", "v_y", "visual.txt"],
  ["visual-delete", "d", "编辑与寄存器", "x", "删除选中内容", "删掉可视选区内的文字（若不想覆盖剪贴板，本配置可用 空格 d）。", "v_d", "visual.txt"],
  ["visual-change", "c", "编辑与寄存器", "x", "删掉选区并进入输入", "清空选区文字并立刻切换到插入模式改写。", "v_c", "visual.txt"],
  ["visual-put", "p", "编辑与寄存器", "x", "用剪贴板内容替换选区", "直接把剪贴板文字覆盖贴到当前选中的文字上。", "v_p", "visual.txt"],
  ["visual-indent-right", ">", "编辑与寄存器", "x", "选中行向右缩进", "把当前选中的所有行统一向右移动一级缩进。", "v_>", "visual.txt"],
  ["visual-indent-left", "<", "编辑与寄存器", "x", "选中行向左缩进", "把当前选中的所有行统一向左减少一级缩进。", "v_<", "visual.txt"],
  ["visual-auto-indent", "=", "编辑与寄存器", "x", "自动对齐选中行缩进", "按语言缩进规则一次性整理所选多行的缩进。", "v_=", "visual.txt"],
  ["visual-swap-end", "o", "编辑与寄存器", "x", "切到选区另一端调整边界", "在可视模式下把光标跳到选区另一头，方便微调起点位置。", "v_o", "visual.txt"],
  ["visual-block-insert", "I", "编辑与寄存器", "x", "列块多行行首同时插入", "矩形选中多行后按下它，输入内容并按 Esc 即可在每行同一列同时插入。", "v_b_I", "visual.txt"],
  ["visual-block-append", "A", "编辑与寄存器", "x", "列块多行行尾同时追加", "矩形选中多行后按下它，输入内容并按 Esc 即可在每行选区右侧同时追加。", "v_b_A", "visual.txt"],
  ["visual-comment", "gc", "代码与诊断", "x", "切换所选代码注释", "对可视模式下选中的全部行批量加上或取消注释。", "v_gc", "various.txt"],

  // 6. 操作符等待模式 — 文本对象（o）
  ["textobj-aw", "aw", "编辑与寄存器", "o", "选中整个词含邻接空格", "搭配删除或复制操作符使用，连同单词旁的一个空格一并选入。", "aw", "motion.txt"],
  ["textobj-i-paren", "i(", "编辑与寄存器", "o", "选中小括号内部内容", "搭配改写、删除或复制操作符，只操作圆括号里面的参数而不碰括号本身。", "i(", "motion.txt"],
  ["textobj-a-paren", "a(", "编辑与寄存器", "o", "选中整个小括号含括号", "搭配操作符一起选中圆括号及里面全部内容，适合整组删除括号表达式。", "a(", "motion.txt"],
  ["textobj-i-brace", "i{", "编辑与寄存器", "o", "选中大括号内部代码块", "搭配操作符只处理花括号里面的代码块内容，保留两侧花括号。", "i{", "motion.txt"],
  ["textobj-a-brace", "a{", "编辑与寄存器", "o", "选中整个大括号含括号", "搭配操作符连同两侧花括号一起选中整个块或对象字面量。", "a{", "motion.txt"],
  ["textobj-i-bracket", "i[", "编辑与寄存器", "o", "选中方括号内部内容", "搭配操作符只修改或删除数组、索引方括号里的内容，保留方括号。", "i[", "motion.txt"],
  ["textobj-i-single-quote", "i'", "编辑与寄存器", "o", "选中单引号内部文字", "搭配操作符一键清空或替换单引号字符串里面的内容，保留单引号。", "i'", "motion.txt"],
  ["textobj-i-double-quote", 'i"', "编辑与寄存器", "o", "选中双引号内部文字", "搭配操作符一键清空或替换双引号字符串里面的内容，保留双引号。", 'i"', "motion.txt"],
  ["textobj-i-backtick", "i`", "编辑与寄存器", "o", "选中反引号内部文字", "搭配操作符修改模板字符串或行内代码里的内容，保留两侧反引号。", "i`", "motion.txt"],
  ["textobj-it", "it", "编辑与寄存器", "o", "选中标签内部内容", "搭配操作符改写或删除 HTML/JSX/XML 开闭标签中间的内容，保留标签外壳。", "it", "motion.txt"],
  ["textobj-at", "at", "编辑与寄存器", "o", "选中整个标签含起止标签", "搭配操作符连同开闭标签整个一起选中删除或复制。", "at", "motion.txt"],
  ["textobj-ip", "ip", "编辑与寄存器", "o", "选中当前连续段落", "搭配操作符把空行隔开的整个代码段或文字块一次选中，不含前后空行。", "ip", "motion.txt"],

  // 7. 插入模式常用键（i）
  ["insert-escape", "Esc", "编辑与寄存器", "i", "退出插入模式", "结束文字输入并回到普通模式，以便执行移动或编辑命令。", "i_<Esc>", "insert.txt"],
  ["insert-ctrl-c", "Ctrl+c", "编辑与寄存器", "i", "快速退回普通模式", "立即中止插入状态回到普通模式（不触发部分插入离开事件或缩写展开）。", "i_CTRL-C", "insert.txt"],
  ["insert-delete-line", "Ctrl+u", "编辑与寄存器", "i", "删除光标前本行内容", "在插入模式下把本行光标左侧写错的内容一次性删光。", "i_CTRL-U", "insert.txt"],
  ["insert-delete-char", "Ctrl+h", "编辑与寄存器", "i", "删除光标前一个字符", "在插入模式下向后删一个字符，效果等同于退格键 Backspace。", "i_CTRL-H", "insert.txt"],
  ["insert-indent", "Ctrl+t", "编辑与寄存器", "i", "插入时当前行右缩进", "不用退出插入模式，直接把当前整行向右推进一级缩进。", "i_CTRL-T", "insert.txt"],
  ["insert-dedent", "Ctrl+d", "编辑与寄存器", "i", "插入时当前行左缩进", "不用退出插入模式，直接把当前整行向左退回一级缩进。", "i_CTRL-D", "insert.txt"],
  ["insert-paste-reg", "Ctrl+r", "编辑与寄存器", "i", "在插入模式下粘贴寄存器", "紧接着按寄存器名（如 + 贴系统剪贴板、0 贴最近复制），免切模式直接贴入。", "i_CTRL-R", "insert.txt"],
  ["insert-single-normal", "Ctrl+o", "编辑与寄存器", "i", "临时执行一条普通命令", "输完紧接着的 1 条普通模式动作（如居中或行尾粘贴）后自动切回插入模式。", "i_CTRL-O", "insert.txt"],

  // 8. 查找、行内定位、Quickfix 与标记
  ["native-find-char-back", "F", "查找与选择器", "n", "向左查找本行字符", "输入字符后光标往左跳到当前行上一个匹配的字符上。", "F", "motion.txt"],
  ["native-till-char", "t", "查找与选择器", "n", "跳到本行指定字符前一格", "输入目标字符后停在它前面一格，常与删除或改写组合做到某符号前。", "t", "motion.txt"],
  ["native-till-char-back", "T", "查找与选择器", "n", "向左跳到指定字符后一格", "往左找到目标字符后停在它右侧紧邻的一格上。", "T", "motion.txt"],
  ["native-find-repeat", ";", "查找与选择器", "n", "原生重复上次行内查找", "原生按同方向重复 f/F/t/T 查找（注意：本配置已将 ; 用作选择器前缀）。", ";", "motion.txt"],
  ["native-find-reverse", ",", "查找与选择器", "n", "反方向重复行内查找", "跳过了头时用它反方向退回上一个 f/F/t/T 命中的字符。", ",", "motion.txt"],
  ["native-search-next", "n", "查找与选择器", "n", "跳到下一处搜索匹配", "使用 / 或 * 或 # 搜索后，按原方向跳到下一个匹配结果。", "n", "pattern.txt"],
  ["native-search-prev-match", "N", "查找与选择器", "n", "跳到上一处搜索匹配", "使用 / 或 * 或 # 搜索后，按反方向回到上一个匹配结果。", "N", "pattern.txt"],
  ["native-search-word-back", "#", "查找与选择器", "n", "向上搜索当前完整单词", "以光标所在完整单词为关键字往文件上方查找（与 * 方向相反）。", "#", "pattern.txt"],
  ["native-nohl", ":noh", "查找与选择器", "c", "清除搜索高亮背景", "搜索结束后敲这条命令，立刻消除屏幕上残留的黄色/高亮匹配块。", ":nohlsearch", "pattern.txt"],
  ["native-qf-prev", ":cprev", "查找与选择器", "c", "打开上一条 quickfix 项", "在 quickfix 结果列表里往回跳到上一个匹配位置。", ":cprevious", "quickfix.txt"],
  ["native-qf-close", ":cclose", "查找与选择器", "c", "关闭 quickfix 列表窗口", "看完或处理完 quickfix 匹配列表后收起底部列表窗口。", ":cclose", "quickfix.txt"],
  ["native-cdo", ":cdo", "查找与选择器", "c", "对 quickfix 每条命中执行命令", "对 quickfix 列表中每一条匹配所在位置批量运行一次 Ex 命令（如跨文件替换）。", ":cdo", "quickfix.txt"],
  ["native-mark-set", "ma", "文件与缓冲区", "n", "在当前位置打上标记 a", "小写字母标记记在当前文件内；大写字母（如 mA）可作为跨文件全局书签。", "m", "motion.txt"],
  ["native-mark-jump", "`a", "文件与缓冲区", "n", "精确跳回标记 a 位置", "反引号加字母回到记录的行和列（单引号加字母则只跳到该行行首）。", "`", "motion.txt"],
  ["native-jump-forward", "Ctrl+i", "窗口与标签页", "n", "原生跳转前进到较新位置", "和回退配对的原生前进键（传统终端与 Tab 冲突，本配置另提供了前进键）。", "CTRL-I", "motion.txt"],
  ["native-last-edit-jump", "g;", "文件与缓冲区", "n", "回到上次编辑修改的位置", "沿着修改历史列表（changelist）跳回刚才写过或改过代码的地方。", "g;", "motion.txt"],

  // 9. 文件、缓冲区、窗口与标签页
  ["native-write", ":w", "文件与缓冲区", "c", "保存当前文件", "将当前缓冲区写入磁盘；后面加路径可另存为新文件。", ":write", "editing.txt"],
  ["native-write-all", ":wa", "文件与缓冲区", "c", "保存全部已修改文件", "一次性把当前会话里所有改动过的缓冲区全部写入磁盘。", ":wall", "editing.txt"],
  ["native-quit", ":q", "文件与缓冲区", "c", "关闭当前窗口或退出", "存在未保存修改时会拦截提醒；最后一个窗口关闭即退出编辑器。", ":quit", "editing.txt"],
  ["native-quit-force", ":q!", "文件与缓冲区", "c", "放弃修改并强制关闭", "丢弃当前未保存改动直接关闭窗口（写错或临时缓冲区不想保存时用）。", ":quit", "editing.txt"],
  ["native-write-quit", ":wq", "文件与缓冲区", "c", "保存并关闭当前窗口", "先写入文件再关闭当前窗口（普通模式下按 ZZ 也有同样效果）。", ":wq", "editing.txt"],
  ["native-edit-file", ":e", "文件与缓冲区", "c", "打开或重载文件", "后接文件路径可打开文件；不带参数时可从磁盘重新加载当前文件。", ":edit", "editing.txt"],
  ["native-buf-list", ":ls", "文件与缓冲区", "c", "列出所有已打开缓冲区", "在底部显示当前会话里所有缓冲区编号、路径以及是否已修改标记。", ":ls", "windows.txt"],
  ["native-buf-delete", ":bd", "文件与缓冲区", "c", "关闭并释放当前缓冲区", "把当前文件从内存缓冲区列表里卸载关闭。", ":bdelete", "windows.txt"],
  ["native-buf-next", ":bn", "文件与缓冲区", "c", "切换到下一个缓冲区", "在已打开的文件列表里切到下一份（输入 :bp 则切回上一份）。", ":bnext", "windows.txt"],
  ["native-goto-file", "gf", "文件与缓冲区", "n", "打开光标下的文件路径", "把光标停在代码里的路径字符串（如 import 路径）上直接跳进对应文件。", "gf", "editing.txt"],
  ["native-file-info", "Ctrl+g", "文件与缓冲区", "n", "查看当前文件路径与进度", "在底部状态消息区显示完整文件路径、修改状态、总行数与当前百分比。", "CTRL-G", "editing.txt"],
  ["native-win-split", "Ctrl+w s", "窗口与标签页", "n", "原生水平分屏", "把当前窗口上下拆成两个分屏显示同一文件（本配置也绑了 ss）。", "CTRL-W_s", "windows.txt"],
  ["native-win-vsplit", "Ctrl+w v", "窗口与标签页", "n", "原生垂直分屏", "把当前窗口左右拆成两个分屏显示同一文件（本配置也绑了 sv）。", "CTRL-W_v", "windows.txt"],
  ["native-win-only", "Ctrl+w o", "窗口与标签页", "n", "只保留当前窗口", "一键关掉同一标签页里除当前焦点外的其余所有分屏窗口。", "CTRL-W_o", "windows.txt"],
  ["native-win-equal", "Ctrl+w =", "窗口与标签页", "n", "均分所有分屏尺寸", "分屏拖动或开关多次后，把各个窗口一键恢复成等宽等高。", "CTRL-W_=", "windows.txt"],
  ["native-win-exchange", "Ctrl+w r", "窗口与标签页", "n", "顺时针轮换窗口位置", "把当前页里的几个分屏窗口按顺时针或向下方向交换位置。", "CTRL-W_r", "windows.txt"],
  ["native-win-to-tab", "Ctrl+w T", "窗口与标签页", "n", "把当前分屏移到新标签页", "把当前小分屏抽出来放到一个全新标签页里全屏查看。", "CTRL-W_T", "windows.txt"],
  ["native-tab-next", "gt", "窗口与标签页", "n", "原生切换到下一标签页", "跳到下一个标签页（按 gT 切回上一个，前面加数字可直接跳第 N 个标签页）。", "gt", "tabpage.txt"],
  ["native-tab-close", ":tabclose", "窗口与标签页", "c", "关闭当前整个标签页", "关闭当前标签页及其内部的窗口布局。", ":tabclose", "tabpage.txt"],

  // 10. 代码折叠、原生诊断与大纲
  ["native-fold-toggle", "za", "代码与诊断", "n", "切换当前代码块折叠", "如果当前函数或语法块是折叠的就展开，已展开就收起。", "za", "fold.txt"],
  ["native-fold-close", "zc", "代码与诊断", "n", "折叠当前代码块", "把光标所在的函数、对象或分支块收起成单行摘要。", "zc", "fold.txt"],
  ["native-fold-open", "zo", "代码与诊断", "n", "展开当前代码块", "把光标所在的折叠块展开还原。", "zo", "fold.txt"],
  ["native-fold-close-all", "zM", "代码与诊断", "n", "折叠文件内全部代码块", "一次性把当前文件里的所有层级折叠全部收起。", "zM", "fold.txt"],
  ["native-fold-open-all", "zR", "代码与诊断", "n", "展开文件内全部代码块", "一次性把当前文件里的所有折叠全部展开。", "zR", "fold.txt"],
  ["native-diag-next", "]d", "代码与诊断", "n", "原生跳到下一条诊断", "Neovim 原生内置，跳到当前文件下一处错误或警告（本配置另绑了 Ctrl+j）。", "]d", "diagnostic.txt"],
  ["native-diag-prev", "[d", "代码与诊断", "n", "原生跳到上一条诊断", "Neovim 原生内置，跳回当前文件上一处错误或警告。", "[d", "diagnostic.txt"],
  ["native-lsp-symbols", "gO", "代码与诊断", "n", "列出当前文件文档大纲", "Neovim 原生内置，在底部列表显示当前文件的函数、类或标题结构目录。", "gO", "lsp.txt"],

  // 11. 原生 Diff 模式
  ["native-diff-get", "do", "Git 与差异", "n", "从另一栏拉取改动（Diff）", "在对比模式下把对面窗口的差异块内容拉取覆盖到当前窗口。", "do", "diff.txt"],
  ["native-diff-put", "dp", "Git 与差异", "n", "把当前改动推送到另一栏", "在对比模式下把当前窗口的差异块推送覆盖到对面窗口。", "dp", "diff.txt"],
  ["native-diff-next", "]c", "Git 与差异", "n", "跳到下一处差异块", "原生在 Diff 视图跳往下一处变更（本配置全局已交由 MiniDiff 接管）。", "]c", "diff.txt"],
  ["native-diff-prev", "[c", "Git 与差异", "n", "跳到上一处差异块", "原生在 Diff 视图跳回上一处变更（本配置全局已交由 MiniDiff 接管）。", "[c", "diff.txt"],
  ["native-diff-this", ":diffthis", "Git 与差异", "c", "将当前窗口加入 Diff 对比", "在两个分屏窗口里分别执行此命令，即可用原生方式并排对比两份文件内容。", ":diffthis", "diff.txt"],
  ["native-diff-off", ":diffoff", "Git 与差异", "c", "关闭当前窗口 Diff 模式", "退出当前窗口的对比高亮与同步滚动（加叹号可一次性关掉全部分屏的对比）。", ":diffoff", "diff.txt"],

  // 12. 命令行与系统帮助
  ["native-cmd-down", "Down", "终端与消息组织", "c", "访问下一条历史命令", "在底部命令行按方向下键翻找较新输过的命令（输入前缀后只匹配该前缀）。", "c_<Down>", "cmdline.txt"],
  ["native-cmd-word-back", "Ctrl+w", "终端与消息组织", "c", "命令行删除前一个词", "在输入冒号命令或搜索词时，快速删掉光标前面刚打错的那个词。", "c_CTRL-W", "cmdline.txt"],
  ["native-cmd-clear", "Ctrl+u", "终端与消息组织", "c", "清空命令行光标前内容", "命令输长了想重写时，一键删光光标前面已输入的整串命令。", "c_CTRL-U", "cmdline.txt"],
  ["native-cmd-paste-word", "Ctrl+r Ctrl+w", "终端与消息组织", "c", "把光标下的词插入命令行", "在命令行或搜索栏里直接把编辑器光标停着的单词带进来，省去手敲拼写。", "c_CTRL-R_CTRL-W", "cmdline.txt"],
  ["native-help", ":help", "终端与消息组织", "c", "打开内置帮助文档", "打开 Neovim 官方手册（后接关键词、命令或按键名，如查插入模式或某个映射）。", ":help", "helphelp.txt"],
  ["native-messages", ":messages", "终端与消息组织", "c", "查看历史消息与报错", "一闪而过的通知或报错没看清时，用它列出完整历史消息记录。", ":messages", "message.txt"],
  ["native-checkhealth", ":checkhealth", "终端与消息组织", "c", "运行环境健康检查", "一键体检环境，检查剪贴板、Python/Node、LSP、Treesitter、插件依赖等是否正常。", ":checkhealth", "health.txt"],
  ["native-terminal-cmd", ":terminal", "终端与消息组织", "c", "在当前窗口打开内置终端", "原生直接在窗口里启动一个交互式终端（本配置日常更推荐按 Ctrl+/ 浮窗）。", ":terminal", "terminal.txt"],
];

referenceMappings.push(...nativeMore.map(([id, key, category, modes, title, description, command, file, practice]) => ({
  id, keys: [key], category, modes, title, description, command, location: file + " · :help " + command,
  helpFile: file, practice, scope: "原生", source: "Neovim 0.12.6",
})));

const pluginMore = [
  ["codediff-prev-hunk", "[c", "Git 与差异", "CodeDiff 差异窗口", "上一处改动", "与 ]c 一起审查变更范围。", "view.prev_hunk", "codediff.nvim", "lua/codediff/config.lua", "n"],
  ["codediff-help", "g?", "Git 与差异", "CodeDiff 差异窗口", "查看可用的差异操作", "在差异窗口打开快捷键帮助浮窗。", "view.show_help", "codediff.nvim", "lua/codediff/config.lua", "n"],
  ["codediff-stage", "-", "Git 与差异", "CodeDiff 文件列表与差异窗口", "切换文件暂存", "在 Git 工作区差异里以当前文件为单位切换。", "view.toggle_stage", "codediff.nvim", "lua/codediff/config.lua", "n"],
  ["codediff-history-tree", "i", "Git 与差异", "CodeDiff 历史列表", "切换列表或目录树", "在历史面板改变显示方式。", "history.toggle_view_mode", "codediff.nvim", "lua/codediff/config.lua", "n"],
  ["codediff-conflict-next", "]x", "Git 与差异", "CodeDiff 冲突结果", "定位下一个冲突", "只在合并冲突结果视图处理冲突。", "conflict.next_conflict", "codediff.nvim", "lua/codediff/config.lua", "n"],
  ["oil-select", "Enter", "文件与缓冲区", "Oil 缓冲区", "打开目录或文件", "按光标所在文件系统条目浏览。", "actions.select", "oil.nvim", "lua/oil/config.lua", "n"],
  ["oil-help", "g?", "文件与缓冲区", "Oil 缓冲区", "显示 Oil 局部映射", "在 Oil 打开可用键帮助，也会显示配置覆盖。", "actions.show_help", "oil.nvim", "lua/oil/config.lua", "n"],
  ["oil-save", ":write", "文件与缓冲区", "Oil 缓冲区", "应用目录缓冲区修改", "编辑目录条目后写入，操作前检查 Oil 显示的变更。", ":write", "oil.nvim", "doc/oil.txt", "c"],
  ["blink-select-next", "Ctrl+n", "代码与诊断", "Blink 插入补全", "选下一个补全项", "enter 预设中的 select_next，随后按预设规则回退。", "select_next", "blink.cmp", "lua/blink/cmp/keymap/presets.lua", "i"],
  ["blink-show-cmd", "Ctrl+Space", "代码与诊断", "Blink 命令行补全", "打开命令行候选", "当前配置采用 cmdline 预设，在命令行请求显示候选。", "show", "blink.cmp", "lua/blink/cmp/keymap/presets.lua", "c"],
  ["minidiff-hunk", "gh", "Git 与差异", "MiniDiff · 有差异数据的缓冲区", "选中改动块文本对象", "可与 v 或 y 组合操作改动块。", "MiniDiff.textobject()", "mini.diff", "doc/mini-diff.txt", "o"],
  ["snacks-terminal-command", "Snacks.terminal.toggle", "终端与消息组织", "Snacks 终端", "切换终端显示", "当前配置调用此 API 并指定居中浮窗。按其配置可隐藏并保留会话。", "Snacks.terminal.toggle", "snacks.nvim", "doc/snacks.nvim-terminal.txt", "n"],
  ["todo-quickfix", ":TodoQuickFix", "查找与选择器", "项目命令行", "在 quickfix 中查看 TODO 注释", "用于浏览匹配到的标记；配置调用默认 setup。", ":TodoQuickFix", "todo-comments.nvim", "README.md", "c"],
  ["conform-info", ":ConformInfo", "代码与诊断", "项目命令行", "查看格式化器和日志路径", "排查当前缓冲区有哪些可用格式化器。", ":ConformInfo", "conform.nvim", "doc/conform.txt", "c"],
  ["showkeys-command", ":ShowkeysToggle", "终端与消息组织", "全局", "用命令开关按键浮窗", "浮窗显示最近的输入，当前配置在启动时开启 Showkeys。", ":ShowkeysToggle", "showkeys", "README.md", "c"],
  ["autotag-close", ">", "编辑与寄存器", "HTML／JSX 编辑区", "自动补上闭合标签", "输入开标签的右尖括号时自动补上对应的闭合标签。", "enable_close", "nvim-ts-autotag", "README.md", "i"],
];

pinnedPluginMappings.push(...pluginMore.map(([id, key, category, scope, title, description, command, plugin, location, modes]) => ({
  id, keys: [key], category, scope, title, description, command, plugin, location, modes,
  source: "锁定插件版本",
})));

const mappingGuides = {
  // 1. 编辑与寄存器
  "black-hole-x": {
    tryIt: "先按 yy 复制一行，再对某字符按 x，最后按 p，粘贴出来的仍是刚才复制的整行。",
    compare: "原生 x 会把删掉的单个字符放进剪贴板，覆盖掉你之前复制的内容。",
  },
  "black-hole-delete": {
    when: "普通模式下后面必须再跟移动范围或文本对象（如 空格 d d 删整行、空格 d i w 删单词）；可视模式下直接删选区。",
    example: "空格 d d   → 删当前行，保留之前复制的内容\n空格 d i \" → 删双引号内文字，保留剪贴板",
    compare: "原生 dd / d 会覆盖默认剪贴板；空格 d 丢进黑洞寄存器，适合“先复制 A，再删掉 B，然后把 A 贴过去”。",
  },
  "black-hole-delete-tail": {
    compare: "原生 D 会把光标到行尾删掉并覆盖剪贴板；空格 D 同样删到行尾，但保留剪贴板。",
  },
  "black-hole-change": {
    example: "空格 c i w → 删掉当前词并进入插入模式输入新词，剪贴板不变",
    compare: "原生 c 会把被替换的旧词放进剪贴板（下次 p 会贴出旧词）；空格 c 不覆盖，改完后还能继续用 p 贴之前复制的内容。",
  },
  "yank-zero-paste": {
    when: "只要之前用 y / yy 复制过内容，哪怕中间又用原生 dd / d 删过别的东西，0 号寄存器里仍保留那次复制。",
    tryIt: "先 yy 复制第 1 行 → 去第 2 行按 dd 删除（此时普通 p 会贴出第 2 行）→ 按 空格 p，仍能贴回第 1 行。",
    compare: "p 贴“最近一次复制或删除”（易被 dd 顶掉）；空格 p 永远只贴“最近一次 y 复制”。",
  },
  "native-put-before": {
    note: "当前 lua/nvimytg/config/keymaps.lua:15 绑定的是 \"P（少了 0 或第二个双引号），在普通模式按下后会进入等待寄存器的状态而非直接粘贴；如需与 空格 p 配对往前贴最近 yank，可将其改为 \"0P。",
  },
  "black-hole-dw": {
    example: "光标在 r：hello wor|ld → 按 dw → hello ld\n光标在词尾 d：hello worl|d → 按 dw → hello ",
    compare: "原生 dw 是从光标向右删到下个词首；本配置的 dw（vb\"_d）是向左删到词首，且不覆盖剪贴板。",
  },
  "increment-number": {
    when: "光标停在数字上，或当前行光标右侧存在整数（如 port: 3000）。",
    example: "port: 3000 → 按 + → port: 3001\nport: 3000 → 按 5 + → port: 3005",
  },
  "decrement-number": {
    example: "count = 10 → 按 - → count = 9\ncount = 10 → 按 3 - → count = 7",
  },
  "insert-line-end": {
    when: "仅在插入模式下生效。",
    compare: "若 Blink 补全菜单正开着，第一次按会先收起菜单，再按一次才跳到行尾；菜单未开时直接跳到行尾。",
  },
  "blank-after": {
    when: "光标所在行是会自动续写注释的语言行（如 Lua 的 --、JS/TS/C 的 // 或 /* */），想要开新行写普通代码而不是继续写注释时。",
    example: "原行：  // 注释\n按原生 o →   // |\n按 空格 o →   |",
    tryIt: "打开任意 .lua 或 .js/.ts 文件，写一行带缩进的注释（如   -- test），按 空格 o 对比原生 o。",
    note: "在普通有缩进的代码行（非注释）上按 空格 o 会丢失自动缩进（因中间退出插入模式清空了空白行），且其中的 D 会把被清掉的注释符号写入剪贴板。普通代码行建议用原生 o。",
  },
  "blank-before": {
    when: "在带自动注释续写的行上方新开一行，并希望去掉自动带出的注释前缀。",
    example: "原行：  // 注释\n按原生 O →   // |\n按 空格 O →   |",
    note: "与 空格 o 相同：普通缩进行建议用原生 O，以免丢失缩进或把注释符号写入剪贴板。",
  },
  "copy-code": {
    when: "需先在可视模式（v / V）选中至少一行，且当前缓冲区是已保存的文件。",
    example: "选中第 10–12 行按 空格 c c → 剪贴板得到：\n```ts filename=\"src/index.ts\" line=10\n...\n```",
    tryIt: "打开项目里的代码文件，按 V j 选中两行，按 空格 c c，再粘贴出来看效果。",
  },
  "insert-enter": {
    when: "处于 HTML / JSX / TSX 文件，且光标正好夹在紧邻的开闭标签中间 >< 之间；或者补全菜单当前有选中项。",
    example: "<div>|</div> → 按 Enter →\n<div>\n  |\n</div>",
  },

  // 2. 窗口、标签与跳转
  "next-tab": {
    note: "在传统终端里 Tab 与 Ctrl+i 共用编码，把 Tab 绑定为切标签页后，原生的向前跳转 Ctrl+i 会被占用，因此本配置改用 Ctrl+m 前进跳转。",
  },
  "newer-jump": {
    when: "你必须先做过大跨度跳转（如 G、gg、/ 搜索、gd 跳定义），并且用 Ctrl+o「后退」过；如果已经在跳转历史最新位置，按了不会动。",
    tryIt: "打开一个 20 行以上的文件：gg（首行）→ G（末行）→ Ctrl+o（退回首行）→ Ctrl+m（前进回末行）。",
    compare: "Ctrl+o = 浏览器「后退」；Ctrl+m = 浏览器「前进」。只有跨行/跨文件跳转（:jumps 可查看）才会进历史，h/j/k/l 不会。",
    note: "在 Neovim 中映射 <C-m> 会同时关联普通模式 Enter（Oil 等局部映射缓冲区除外）；另外在 Ghostty/Kitty/WezTerm 等支持现代键盘协议的终端里，原生 Ctrl+i 通常也能直接用。",
  },
  "native-jump-back": {
    tryIt: "按 gd 跳到函数定义后，按 Ctrl+o 立刻回到刚才调用的地方。",
    compare: "Ctrl+o 退回较早位置，本配置用 Ctrl+m（或支持现代键盘协议时的 Ctrl+i）前进到较新位置。",
  },

  // 3. 文件与缓冲区
  "close-hidden-buffers": {
    when: "用 :ls 查看发现后台积累了很多已经没在窗口里显示的文件时使用。",
    tryIt: "依次打开 3 个文件（:e），再打开 :ls 确认前两个在后台，按 空格 b d 后右上角会提示关闭了几个、跳过了几个未保存文件。",
  },
  "copy-relative-position": {
    example: "剪贴板结果：lua/nvimytg/config/keymaps.lua#L62",
  },
  "copy-absolute-position": {
    example: "剪贴板结果：/Users/ytg/.config/nvim/lua/nvimytg/config/keymaps.lua#L67",
  },
  "open-package": {
    when: "当前文件所在项目根目录（向上查找 .git / package.json 等）存在 package.json 时弹出浮窗；不存在会提示警告。",
  },
  "buffers-picker": {
    compare: "\\\\ 只搜当前 Neovim 已经打开过的文件（缓冲区）；;f 搜硬盘上的整个项目文件。",
  },
  "browse-files": {
    tryIt: "按 s f 打开当前目录，像编辑普通文本一样改文件名或用 o 新增一行写新文件名，然后 :w 确认应用，按 q 关闭。",
    compare: "s f（Oil）适合整理/新建/重命名/删除目录里的文件；;f 适合按文件名模糊直达某个文件。",
  },
  "oil-save": {
    when: "在 Oil 目录缓冲区里新增行（建文件，行末加 / 建目录）、改行（重命名）或 dd 删行后。",
    tryIt: "在 Oil 缓冲区新建一行 foo.txt → 输入 :w 回车 → 在确认弹窗点确认即可创建文件。",
  },

  // 4. 查找、代码与诊断
  "next-symbol-reference": {
    when: "当前文件已连接支持高亮引用的 LSP（如 lua_ls、vtsls、rust_analyzer），且光标正停在出现过多次的变量/函数/参数名上（其它出现位置已被自动高亮）。",
    tryIt: "打开 lua/nvimytg/config/keymaps.lua，把光标移到第 4 行的 map 上，等高亮出现后按 ]]，光标会依次跳到下面每一处 map。",
    compare: "]] / [[ 只在当前文件内跳同一个变量/函数；gr 查整个项目所有文件里的引用；Ctrl+j 跳报错/警告诊断（三者完全不同）。",
  },
  "prev-symbol-reference": {
    when: "当前文件已连接 LSP 且光标停在有高亮引用的符号上。",
    compare: "[[ 往文件上方跳上一处引用，]] 往下方跳；与 [c（上一处 Git 改动块）不同。",
  },
  "resume-picker": {
    when: "当前 Neovim 会话里至少打开过一次 ;f / ;r / ;e / gr 等 Snacks 选择器。",
    tryIt: "按 ;r 搜一个词并打开某结果 → 按 ; ; 直接回到刚才的搜索结果列表接着挑下一条。",
  },
  "picker-diagnostics": {
    when: "当前打开的文件存在 LSP、ESLint 或 oxlint 报出的错误/警告时列表中才有内容。",
    compare: ";e 列出全部诊断列表供筛选跳转；Ctrl+j 直接跳到当前文件下一条报错；gl 展开当前行的完整报错浮窗。",
  },
  "source-definition": {
    when: "在 TS/JS 项目里 gd 往往只跳进 .d.ts 类型声明文件时，用 gI 穿透到真正的实现源码。",
    compare: "gd 跳定义（TS 常停在 .d.ts）；gI 在 TS 里优先跳源码实现，其他语言跳接口实现；gy 跳变量的类型定义。",
  },
  "go-definition": {
    when: "光标停在函数调用、变量或导入模块名上，且对应语言的 LSP 已就绪（可用 :LspInfo 查看）。",
    tryIt: "把光标移到任意函数调用名上按 gd 跳过去，看完按 Ctrl+o 返回。",
    compare: "gd 跳到定义处；gr 反向查找谁引用了它；K 只在原地浮窗看文档不跳走。",
  },
  "go-declaration": {
    when: "主要在 C/C++/Rust/TS 等「声明与实现分开写」的语言里查看前置声明（如 .h 头文件或 .d.ts 声明）。",
    compare: "多数日常场景直接用 gd（跳定义）即可；只有区分声明与实现时才用 gD。",
  },
  "go-type": {
    when: "光标停在变量或返回值上，想看它所属的 interface / type / struct 定义时。",
    example: "const user = getUser()  // 光标停在 user 上按 g y → 直接跳到 interface User { ... }",
    compare: "gd 跳到 const user 的赋值处；gy 跳过变量直接跳到 User 类型的定义处。",
  },
  "go-references": {
    when: "想确认某个函数或变量在全项目还有哪些文件在调用，删改前做影响评估。",
    compare: "gr 搜整个项目的引用（弹窗列表）；]] / [[ 只在当前文件内上下跳。",
  },
  "incoming-calls": {
    when: "光标停在函数名上，且所用 LSP 支持 Call Hierarchy（如 vtsls、lua_ls、rust_analyzer）。",
    compare: "gr 列出所有文本引用（含 import、类型注解等）；;c 只列出真正「调用」了它的上层函数。",
  },
  "hover-doc": {
    when: "光标停在变量、函数或配置项上，且 LSP 已启动；再按一次 K 可把焦点切进浮窗里上下滚动阅读。",
  },
  "signature-normal": {
    when: "光标位于函数调用的括号内部时才会弹出参数签名（光标在函数名上按 gK 通常没内容，要移进括号内）。",
    example: "formatDate(|a, b)  // 光标在括号内按 g K → 浮窗高亮显示当前第 1 个参数类型",
  },
  "signature-insert": {
    when: "插入模式下光标在函数调用括号内输参数时按 Ctrl+k。",
    compare: "与普通模式 gK 功能相同，只是不用退出插入模式就能看参数提示。",
  },
  "line-diagnostic-float": {
    when: "当前行有报错或警告，尤其是行尾虚拟文本被截断显示成 … 时。",
    compare: "gl 原地看当前行诊断全文（浮窗聚焦后按 q 或 Esc 关闭）；空格 y d 直接把同样内容复制到剪贴板；Ctrl+j 跳去下一条。",
  },
  "next-diagnostic": {
    when: "当前缓冲区有至少一条诊断（红/黄波浪线或行尾报错提示）时；只有 0 条诊断时按了没反应。",
    compare: "Ctrl+j 跳下一条错误/警告；]] 跳下一个同名变量/函数；]c 跳下一处 Git 修改块。",
  },
  "copy-line-diagnostics": {
    when: "当前行存在至少一条诊断（否则提示“当前行没有诊断信息”）。",
    tryIt: "在带波浪线报错的那一行按 空格 y d，然后粘贴到聊天框即可看到文件路径、行号、错误来源、错误码和完整报错正文。",
    compare: "gl 用来眼睛看浮窗，空格 y d 用来一键复制到剪贴板。",
  },
  "code-action": {
    when: "光标在有修复建议的报错上（如缺 import、未用变量、ESLint 可自动修复项），或可视模式选中一段代码准备提取函数/重构时；无可用操作时语言服务器会提示没有可执行的 action。",
    tryIt: "在 TS/JS 文件里随便写一个未导入的函数调用（或未使用的变量），把光标移到红线处按 空格 c a，就能弹出修复菜单。",
    compare: "对应 VS Code 的小灯泡 💡 / Cmd+.；空格 c r 是专门重命名；空格 f 是纯粹格式化排版。",
  },
  "rename-symbol": {
    when: "光标停在变量、函数、属性或类型名上，且 LSP 已启动。",
    tryIt: "光标移到局部函数或变量名上按 空格 c r → 输入新名字回车 → 同文件及跨文件引用会一并改掉。",
    compare: "空格 c r 重命名代码里的变量/函数（F2）；空格 c R 重命名磁盘上的文件名。",
  },
  "rename-file": {
    compare: "空格 c R 改文件名（Snacks 弹窗并同步更新 import）；空格 c r 改代码里的符号名。",
  },
  "format-code": {
    when: "当前文件类型配置了格式化器（如 stylua / prettier / oxfmt / shfmt）或连接了支持格式化的 LSP；可用 :ConformInfo 查看。",
    note: "平时按 空格 w / Ctrl+s 保存时已会自动格式化；这个键适合不保存时提前排版，或可视选中几行局部格式化。",
  },
  "toggle-formatter": {
    when: "改老旧项目文件不想一保存就把无关行全部自动重新格式化时，先执行 :ToggleFormatter 暂停。",
    compare: "只对当前文件（缓冲区）生效；再执行一次恢复自动格式化。",
  },

  // 5. Git 与差异
  "picker-diff": {
    when: "当前处于 Git 仓库且工作区有未提交修改时。",
    compare: ";h 用选择器列表逐块挑改动跳转；空格 d v 用 CodeDiff 全屏双栏对比文件；]c / [c 在当前文件内跳改动块。",
  },
  "git-blame": {
    when: "当前文件已被 Git 追踪，且光标所在行已经提交过（刚新写的未提交行会显示 Not Committed Yet）。",
    compare: "空格 g b 只看当前行提交气泡；空格 g B 看整个文件左侧逐行作者；空格 g o 直接打开最后改这一行时的历史快照。",
  },
  "git-historical-line": {
    when: "光标所在行必须已有 Git 提交记录（未提交的新行会提示“这一行还没有提交”）。",
    compare: "空格 g b 看“谁改的、提交说明是什么”；空格 g o 直接看“那次提交时这整份文件长什么样”。",
  },
  "git-stage-buffer": {
    when: "当前文件在 Git 仓库中且有改动（或已暂存想撤销）。",
    compare: "空格 g s 一次暂存/撤回整个文件；空格 g h 只暂存/撤回光标所在那一小块（hunk）。",
  },
  "git-stage-hunk": {
    when: "当前文件在 Git 仓库内，且光标位于红色/绿色修改标记（hunk）附近。",
    tryIt: "在一个 Git 文件里改两处地方，光标停在第一处按 空格 g h，用 ;g 打开 Lazygit 可看到只暂存了这一块。",
  },
  "mini-diff-overlay": {
    when: "当前文件相对 Git HEAD 有改动。",
    tryIt: "修改已提交文件的某几行后按 空格 g d，改动上方会原地浮出删除线样式的旧代码；再按一次 空格 g d 收起。",
    compare: "空格 g d 在当前编辑窗口原地对照；空格 d v 打开专门的双栏 Diff 视图。",
  },
  "git-permalink": {
    when: "当前文件在 Git 仓库且已配置远程仓库（如 GitHub 或 GitLab）。",
    compare: "空格 g l 复制链接到剪贴板；空格 g L 直接在浏览器打开该链接。",
  },
  "git-diff": {
    when: "当前处于 Git 仓库且有工作区改动或暂存区改动时，左侧文件树才会有列表。",
    compare: "空格 d v 看当前未提交的工作区改动；空格 d h 看当前文件的历次提交历史；;g 打开完整 Lazygit。",
  },
  "lazygit": {
    when: "需要系统安装 lazygit 命令且当前在 Git 仓库内；在 Lazygit 里按 e 编辑文件时，会自动切回原来的 Neovim 窗口打开。",
  },
  "mini-diff-next": {
    when: "当前文件相对 Git 有未提交修改，或者正处于 CodeDiff 差异窗口内。",
    compare: "]c 跳 Git 改动块；]] 跳同名符号引用；Ctrl+j 跳报错/警告诊断。",
  },
  "mini-diff-prev": {
    when: "当前文件相对 Git 有未提交修改，或处于 CodeDiff 差异窗口内。",
    compare: "[c 回上一处 Git 改动块；[[ 回上一处符号引用。",
  },
  "minidiff-hunk": {
    when: "必须在操作符（v / y / d / c）后面作为文本对象使用，且光标所在位置属于一个 Git 改动块。",
    example: "v g h → 选中当前 Git 改动块\ny g h → 复制当前改动块\nd g h → 删除当前改动块",
  },
  "codediff-conflict-incoming": {
    when: "只在 Git 合并冲突状态下，通过 CodeDiff 打开冲突视图时生效。",
  },

  // 6. 终端与命令行
  "enter-command": {
    compare: "原生 q: 会弹出一个让人措手不及的命令行历史窗口；本配置把它改成直接输入 :，避免按错顺序（想按 :q 却按成 q:）卡住。",
  },
  "terminal": {
    note: "部分终端（如默认配置的 macOS Terminal/部分 SSH 会话）会把 Ctrl+/ 发送成 Ctrl+_，两者都已绑定，任按其一或对照终端设置即可；按 Ctrl+/ 收起后后台进程（如 dev server）会继续运行。",
  },
  "native-terminal-normal": {
    when: "处于内置终端的「终端输入模式」（光标在命令行里可直接敲 shell 命令）时，想用普通模式复制终端输出或用 s h/j/k/l 切窗口。",
    tryIt: "在终端浮窗里按 Ctrl+\\ 然后松开再按 Ctrl+n，即可像普通文件一样用 j/k 上下翻看并 y 复制日志，按 i 回到输入状态。",
  },

  // 7. Neovim 原生高频指南
  "native-open-below": {
    compare: "在普通缩进代码行用原生 o 会自动对齐缩进；在带注释前缀的行用原生 o 会自动续写 // 或 --，若想跳出注释写普通代码改按 空格 o。",
  },
  "native-open-above": {
    compare: "在带注释前缀的行上方想保留缩进但去掉注释符号时，用本配置提供的 空格 O；普通代码行用原生 O 即可保留缩进。",
  },
  "motion-line-start-zero": {
    example: "原行：    const a = 1\n按 0 → |    const a = 1\n按 ^ →     |const a = 1",
    compare: "0 永远回到最左边第 1 列；^ 会跳过前导空格停在第一个真实字符上。",
  },
  "motion-first-nonblank": {
    example: "原行：    const a = 1\n按 ^ →     |const a = 1",
    compare: "^ 跳到缩进后的首个非空字符；0 跳到第 1 列。",
  },
  "motion-big-word": {
    example: "代码：foo-bar.baz next\n按 w：foo → - → bar → . → baz → next\n按 W：foo-bar.baz → next",
    compare: "小写 w 在标点符号（如 . - / :）处也会停；大写 W 只认空格/Tab，跳过 URL、文件路径或带连字符的标识符极快。",
  },
  "scroll-half-down": {
    tryIt: "浏览长文件时用 Ctrl+d / Ctrl+u 翻屏，比狂按 j/k 更不跟丢位置；配 zz 居中更舒服。",
  },
  "scroll-center": {
    when: "跳转到文件底部、搜索命中行或翻屏后，当前行贴在窗口最底/最顶边看上下文不方便时。",
    tryIt: "按 G 跳到最后一行后按 zz，当前行会立刻移到屏幕正中央。",
  },
  "native-delete-op": {
    when: "单按 d 不会立刻删除，它会等待你指定范围（例如移动命令或文本对象）。",
    example: "dd    → 删整行\ndiw   → 删当前单词\ndt,   → 删到本行下一个逗号前\ndi(   → 清空小括号内参数",
    compare: "原生 d 会把删掉的内容放进剪贴板；如果只是想清除垃圾代码且保留之前复制的文字，用本配置的 空格 d。",
  },
  "native-change-op": {
    example: "ciw   → 改写当前单词\nci\"   → 清空双引号内文字并直接开始输入\nc$    → 改写到行尾",
    compare: "原生 c 会把被删掉的旧文本覆盖进剪贴板；想改写同时保留原剪贴板，用本配置的 空格 c。",
  },
  "native-yank-op": {
    example: "yy    → 复制整行\nyiw   → 复制光标所在单词\ny$    → 复制到行尾\nyi{   → 复制花括号内部代码块",
  },
  "native-delete-char": {
    note: "本配置在 lua/nvimytg/config/keymaps.lua:7 已将 x 重映射为 \"_x（丢进黑洞寄存器），日常删单个错字不会再覆盖剪贴板。",
  },
  "native-increment": {
    note: "本配置在 lua/nvimytg/config/keymaps.lua:25 将 Ctrl+a 改绑为 ggVG（全选整个文件），数字递增请改按 +（支持前置计数，如 5+）。",
  },
  "native-decrement": {
    note: "本配置另外也把 - 映射为 Ctrl+x（数字递减），普通模式下直接按 - 更顺手。",
  },
  "native-comment-line": {
    when: "在带正确 filetype 的代码文件（Lua/JS/TS/Python/Rust 等）中使用，Neovim 0.10+ 原生自带。",
    example: "gcc   → 注释/取消注释当前行\n3gcc  → 切换接下来 3 行注释",
  },
  "native-comment-op": {
    example: "gcip  → 注释当前连续段落\ngc2j  → 注释当前行及下方 2 行\n可视选中后按 gc → 切换选区注释",
  },
  "native-macro-replay": {
    tryIt: "按 qa 开始录制 → 做一组编辑（如 A;<Esc>j）→ 按 q 结束 → 按 5@a 一口气在下面 5 行重复相同改造。",
  },
  "native-visual-block": {
    tryIt: "按 Ctrl+v → 用 j/k 向下选多行 → 按 I（大写）→ 输入前缀（如 // ）→ 按 Esc，等待 1 秒所有选中行会同时加上前缀。",
  },
  "visual-block-insert": {
    when: "必须先用 Ctrl+v 进入「列块可视模式」并跨多行选中后，再按大写 I。",
    tryIt: "Ctrl+v 选中 4 行首列 → 按 I → 输入 const  → 按 Esc，4 行同时插入相同前缀。",
    note: "用 Esc 退出插入后才会同步应用到其余行；若用 Ctrl+c 取消则只改第一行。",
  },
  "visual-block-append": {
    when: "必须先用 Ctrl+v 进入「列块可视模式」；若每行长度不同，可先按 $ 把右边界延伸到各行末尾。",
    tryIt: "Ctrl+v 选中多行 → 按 $ 到行尾 → 按 A → 输入 ; → 按 Esc，所有行末尾同时补上分号。",
  },
  "visual-swap-end": {
    when: "在可视模式拉选区时发现起点的位置选错（多选或少选了几格），不想取消重选时。",
    tryIt: "按 v l l l 往右选几个字 → 按 o 切到选区左端 → 按 h 往左扩一格 → 再按 o 切回右端。",
  },
  "textobj-i-paren": {
    when: "属于「操作符等待模式」，不能单独按，必须跟在 d / c / y / v 等操作符后面。",
    example: "ci(   → 清空 (a, b) 括号里的参数并进入输入\ndi(   → 删掉括号里的参数，保留 ()\nyi(   → 复制括号里的全部内容",
    compare: "i( 只选括号「里面」；a( 连同左右小括号 ( 和 ) 一起选中。",
  },
  "textobj-a-paren": {
    when: "必须跟在 d / c / y / v 后面使用。",
    example: "da(   → 连同圆括号一起删掉整个 (foo, bar)\nva(   → 选中整个括号表达式",
  },
  "textobj-i-brace": {
    when: "必须跟在 d / c / y / v 后面使用。",
    example: "di{   → 清空函数体 { ... } 内部代码，保留大括号\nyi{   → 复制对象或代码块内部内容",
  },
  "textobj-it": {
    when: "必须在 HTML / JSX / TSX / XML 等带开闭标签的文件里，且跟在 d / c / y / v 后面使用。",
    example: "<div>hello world</div> → 光标在标签上或内部按 cit → 清空 hello world 并进入插入模式",
    compare: "it 只改标签里面的内容（保留 <div></div>）；at 连同 <div>...</div> 整个标签一起选中。",
  },
  "textobj-ip": {
    when: "必须跟在 d / c / y / v / gq / gc 等操作符后面使用。",
    example: "vip   → 选中当前连续段落\nyip   → 复制整个函数/配置段落\ngcip  → 注释当前连续段落",
  },
  "insert-paste-reg": {
    when: "在插入模式下打字到一半，想直接粘贴而不切回普通模式时。",
    example: "Ctrl+r + → 在光标处直接插入系统剪贴板内容\nCtrl+r 0 → 插入最近一次 y 复制的内容",
  },
  "insert-single-normal": {
    example: "Ctrl+o zz → 居中屏幕并继续打字\nCtrl+o A; → 去行尾补分号并回到原插入状态",
  },
  "native-till-char": {
    example: "代码：const name = 'abc';\n光标在 n 上按 dt= → 变成 const = 'abc';（停在 = 前保留 =）",
    compare: "f 会停在目标字符「上面」（df= 会连 = 一起删）；t 会停在目标字符「前一格」（dt= 保留 =）。",
  },
  "native-find-repeat": {
    note: "原生 ; 会重复上一次 f/F/t/T 查找，但本配置将 ; 映射为选择器前缀（如 ;f、;r、;;），因此直接按 ; 会等待第二个键；反向回退逗号 , 仍可直接用。",
  },
  "native-find-reverse": {
    tryIt: "按 f, 跳到第 2 个逗号想退回第 1 个逗号时，直接按 , 即可往回跳。",
  },
  "native-cdo": {
    when: "先通过 :vimgrep 或 LSP 引用将匹配结果放进 quickfix 列表后。",
    example: ":vimgrep /oldName/ src/**/*.ts\n:cdo s/oldName/newName/g | update",
    note: "会直接修改多个文件，执行前先确认 git 工作区干净，或先把命令中的 update 去掉预览后再 :wa 保存。",
  },
  "native-mark-set": {
    tryIt: "在重要函数处按 ma（当前文件标记）或 mA（跨文件标记），去别处看完代码后按 `a 或 `A 瞬间跳回。",
  },
  "native-mark-jump": {
    compare: "`a（反引号）精确跳回当初打标记的行和列；'a（单引号）只跳到该行第一个非空字符。",
  },
  "native-jump-forward": {
    compare: "在传统终端里 Tab 与 Ctrl+i 键码相同，本配置把 Tab 设为切标签页，因此请用 Ctrl+m 前进跳转（与 Ctrl+o 后退配对）；现代终端若开启键盘增强协议则原生 Ctrl+i 也可直接触发。",
  },
  "native-last-edit-jump": {
    tryIt: "刚在某处改完代码，又用 / 或 G 跑去别处看文件，按 g; 立刻精准跳回刚才修改的那一行。",
    compare: "Ctrl+o 按「跳转历史」回退（看过的每一处）；g; 只按「实际修改过的位置」回退。",
  },
  "native-goto-file": {
    when: "光标停在文本中出现的文件相对路径上（如 ./utils/helper.lua），且该路径相对当前工作区或 path 选项存在。",
  },
  "native-buf-delete": {
    compare: ":q 关闭当前窗口（分屏消失）；:bd 卸载文件缓冲区；想一键清理后台没在显示的旧缓冲区可用 空格 b d。",
  },
  "native-win-only": {
    tryIt: "开了三四个分屏、Quickfix 或帮助窗太乱时，聚焦到想保留的窗口按 Ctrl+w o，立刻恢复单屏全屏。",
  },
  "native-win-equal": {
    when: "关闭或调整过分屏尺寸导致各窗口大小不均时。",
  },
  "native-fold-toggle": {
    when: "本配置默认设置 foldlevel = 99（打开文件全部展开），需要先按 zc 或 zM 折叠后，再用 za 切换展开。",
    tryIt: "打开一个带多行函数的代码文件，把光标停在函数体内部按 zc 折叠，再按 za 展开。",
  },
  "native-fold-close-all": {
    tryIt: "看大文件结构时先按 zM 一键全部收起只看函数签名，再用 zo 展开目标函数，看完按 zR 全部恢复。",
  },
  "native-fold-open-all": {
    when: "文件里被手动或自动折叠了代码块，想一口气全部展开看完整代码时。",
  },
  "native-diag-next": {
    compare: "Neovim 0.11+ 原生提供 ]d / [d；本配置还把 Ctrl+j 绑定为跳到下一条诊断并自动弹出详情浮窗。",
  },
  "native-lsp-symbols": {
    when: "当前文件已连接 LSP（如 lua_ls、vtsls）或启用了支持文档符号的客户端，类似其他编辑器的 Outline 侧栏。",
  },
  "native-diff-get": {
    when: "只在使用原生 :diffthis（或 vimdiff）开启的并排对比窗口内有效。",
    compare: "do 把对面窗口的差异拉过来（obtain）；dp 把当前窗口的改动推过去（put）。",
  },
  "native-diff-put": {
    when: "只在原生 Diff 对比模式下有效。",
  },
  "native-diff-next": {
    note: "在普通文件里，本配置的 MiniDiff（lua/nvimytg/plugins/editor.lua:177）已全局接管 ]c / [c，不用进入 Diff 模式也能直接跳 Git 改动块。",
  },
  "native-diff-this": {
    tryIt: "用 sv 垂直分屏打开两份待比对的文件，在两边窗口分别输入 :diffthis 回车，即可高亮所有差异行，完成后输入 :diffoff! 退出。",
  },
  "native-cmd-paste-word": {
    tryIt: "把光标移到代码里的某个长变量名上，按 / 进入搜索，接着按 Ctrl+r 然后按 Ctrl+w，该变量名会自动填进搜索栏，回车即可搜索。",
  },
  "native-checkhealth": {
    tryIt: "遇到剪贴板不互通、LSP 没反应或插件报错时，输入 :checkhealth 回车，按顺序排查高亮的 ERROR 或 WARNING 项。",
  },
};

for (const list of [configurationMappings, referenceMappings, pinnedPluginMappings]) {
  for (const entry of list) {
    if (mappingGuides[entry.id]) entry.guide = mappingGuides[entry.id];
  }
}

