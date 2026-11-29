# nvim-config

## Neovim 配置

这套 Lua 配置使用 Neovim 内置的 `vim.pack` 管理插件，提供 Oil 文件浏览、Snacks 项目搜索、代码补全、保存时格式化和 Git 差异查看。 [Neovim 配置详细介绍](docs/features.md)

## 配置页

配置页是本地快捷键速查网页，启用后可在 Neovim 中按 `<leader>ks` 打开。默认的「我的配置」页支持按键和用途搜索，也可以收藏或新增速查条目。网页还提供原生按键、插件手册和练习场。 [配置页详细介绍](docs/config-page.md)

## 安装

在 macOS 或 Linux 上，将 `YOUR_GITHUB_USERNAME` 换成仓库所有者的 GitHub 用户名，然后运行下面的命令。

```sh
git clone https://github.com/YOUR_GITHUB_USERNAME/nvim-config.git "${XDG_CONFIG_HOME:-$HOME/.config}/nvim"
```

默认安装到 `~/.config/nvim`。如果设置了 `XDG_CONFIG_HOME`，则安装到该目录下的 `nvim/`。如果目标目录已有文件，请先备份并移走旧目录。
