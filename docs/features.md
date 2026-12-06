# Neovim 配置介绍

按 README 的步骤克隆后，使用 Neovim 0.12 启动。首次加载时，内置的 `vim.pack` 通过 Git 下载锁定版本的插件。 [安装步骤](../README.md#安装) · [插件锁文件](../nvim-pack-lock.json)

`<leader>` 是空格。下表中的快捷键默认在普通模式使用，其他模式会单独注明。按空格、`;` 或 `s` 后稍等，可以用 Which-key 查看后续按键。用 `:ToggleWhichKey` 开关本次会话的提示。

## 文件、窗口与终端

| 快捷键 | 功能 |
| --- | --- |
| `;f` / `;r` | 用 Snacks 按文件名查找或搜索内容，两者都包含隐藏文件。内容搜索需要 `rg` |
| `;;` / `;n` | 恢复上次选择器搜索或查看通知历史 |
| `\\` / `<leader>bd` | 按两次反斜杠选择缓冲区，或关闭没有显示且没有未保存改动的缓冲区 |
| `sf` | 从当前文件所在目录打开 Oil 浮窗和预览。在 Oil 中用 `h` 回到上级目录、`q` 关闭窗口 |
| `ss` / `sv` | 在下方或右侧分屏 |
| `sh` / `sj` / `sk` / `sl` / `sc` | 向左、下、上、右切换窗口，或关闭当前窗口 |
| `te` / `Tab` / `Shift+Tab` | 新建标签页、切换到下一个或上一个标签页 |
| `Ctrl+/` | 在普通或插入模式打开浮动终端。在该浮窗中用同一键收起终端，保留正在运行的 Shell |
| `<leader>j` | 在浮窗打开项目根目录下的 `package.json`，按 `q` 或 `Esc` 关闭 |

## 编辑与界面

| 快捷键或命令 | 功能 |
| --- | --- |
| `<leader>w` / `Ctrl+s` | 保存文件。插入模式下的 `Ctrl+s` 会先回到普通模式 |
| `x` / `<leader>d` / `<leader>c` | 使用黑洞寄存器删除或修改，保留之前复制的内容 |
| `<leader>p` | 粘贴最近一次普通复制的内容 |
| `<leader>yf` / `<leader>yp` / `<leader>yd` | 把当前文件的相对路径、绝对路径与行号，或当前行的完整诊断信息复制到系统剪贴板 |
| `<leader>cc` | 在可视模式将选区所覆盖的整行复制为 Markdown 代码块，附文件名和起始行号 |
| `<leader>kw` | 开关右上角按键浮窗，启动时默认开启。连续按同一个键时合并计数，例如连按六次 `j` 显示 `6 j` |
| `:ToggleTheme` | 在 Solarized Osaka 与 Tokyo Night Storm 之间切换，下次启动恢复上次选择 |

可用 `:colorscheme tokyonight-day` 或 `:colorscheme solarized-osaka-light` 临时切换到亮色主题。亮色主题的编辑区使用主题底色，深色主题的编辑区透出终端底色。

Snacks 启动页最多列出五个最近打开的文件，并提供文件查找、内容搜索、Oil、Lazygit 和快捷键速查入口。

界面提供相对行号、缩进参考线、标签栏和全局状态栏。状态栏展示当前模式、文件路径、Git 分支及诊断信息。Tree-sitter 提供语法高亮、折叠和缩进，编辑区也会标记 TODO、FIXME 等注释并预览颜色值。

## 补全、语言服务与格式化

Blink 在插入模式提供补全，回车确认选中的候选。输入 `:` 命令时也会显示补全。Mason 在启动时安装配置清单中缺失的工具，Neovim 会在匹配的文件和项目中启动对应的语言服务器。当前配置启用了 Lua、JavaScript / TypeScript、CSS / Tailwind CSS 和 Rust 的语言服务器，以及 ESLint 和 Oxlint 检查。

| 快捷键或命令 | 功能 |
| --- | --- |
| `gd` / `gD` / `gy` / `gr` | 查找定义、声明、类型定义或引用 |
| `gI` / `;c` | 通过 vtsls 跳到源码定义，或通过其他支持的 LSP 跳到实现。`;c` 查看调用当前函数的位置 |
| `]]` / `[[` | 跳到当前文件中同一符号的下一处或上一处引用 |
| `K` / `gK` | 查看符号文档或函数参数。插入模式用 `Ctrl+k` 查看函数参数 |
| `;e` / `gl` / `Ctrl+j` | 打开诊断列表、查看当前行诊断详情浮窗或跳到下一条诊断 |
| `<leader>ca` / `<leader>cr` / `<leader>cR` | 打开代码操作、重命名符号或重命名文件 |
| `<leader>f` / `:ToggleFormatter` | 手动格式化，或切换当前缓冲区的保存时格式化。前者也可用于可视模式 |

Conform 默认在保存时格式化，外部格式化工具不可用时尝试 LSP。Lua 使用 StyLua，Shell 脚本使用 shfmt，Fish 脚本使用 `fish_indent`。JavaScript、TypeScript、CSS、Markdown 等文件依次尝试 Oxfmt、Vite+、prettierd 和 Prettier，选择第一个可用的工具。Oxfmt 和 Vite+ 还要求项目包含对应的格式化配置。

## Git

| 快捷键 | 功能 |
| --- | --- |
| `;g` | 在浮窗打开 Lazygit，需要系统 PATH 中有 `lazygit` |
| `;h` / `]c` / `[c` | 浏览改动块，或跳到下一处、上一处改动 |
| `<leader>gs` / `<leader>gh` | 切换文件或光标所在改动块的暂存状态 |
| `<leader>gd` / `<leader>dv` | 切换当前文件的改动覆盖层，或用 CodeDiff 查看差异 |
| `<leader>gb` / `<leader>gB` / `<leader>go` | 查看当前行或整个文件的 blame，或在新标签页查看当前行对应的历史版本 |
| `<leader>dh` / `<leader>dH` | 查看当前文件或整个仓库的提交历史 |
| `<leader>gl` / `<leader>gL` | 复制或打开包含行号的 Git 永久链接。可视模式可链接到多行 |

## 修改配置

在 Neovim 中运行 `:echo stdpath('config')` 可查看实际配置目录。编辑 Lua 文件后重启 Neovim，使配置按启动顺序重新加载。 [启动入口](../init.lua)

| 要修改的内容 | 对应文件 |
| --- | --- |
| Leader 键、行号、缩进、剪贴板、分屏方向 | [config/options.lua](../lua/nvimytg/config/options.lua) |
| 保存、窗口、标签页和速查网页等基础快捷键 | [config/keymaps.lua](../lua/nvimytg/config/keymaps.lua) |
| 文件搜索、终端、LSP 和 Git 等插件快捷键 | [plugins/keymaps.lua](../lua/nvimytg/plugins/keymaps.lua) |
| 主题、首页、状态栏和浮动命令行 | [plugins/ui.lua](../lua/nvimytg/plugins/ui.lua) |
| 插件清单、语言工具清单、单个语言服务器设置 | [plugins/init.lua](../lua/nvimytg/plugins/init.lua)、[plugins/lsp.lua](../lua/nvimytg/plugins/lsp.lua)、[after/lsp/](../after/lsp/) |
| 补全、自动配对、保存格式化 | [plugins/editor.lua](../lua/nvimytg/plugins/editor.lua) |
| Tree-sitter 解析器和语言映射 | [plugins/treesitter.lua](../lua/nvimytg/plugins/treesitter.lua) |

`<leader>ks` 打开本地速查网页，`<leader>ke` 停止网页服务。网页的安装位置和使用方式见 [配置页介绍](config-page.md)。
