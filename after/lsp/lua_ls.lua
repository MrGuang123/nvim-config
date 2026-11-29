return {
  settings = {
    Lua = {
      workspace = {
        checkThirdParty = false, -- 关闭第三方库配置建议
        library = { vim.env.VIMRUNTIME }, -- 让Lu啊LS读取Neovim自带的Lua库
      },
      hint = {
        enable = true,
        paramType = true, -- 在函数定义的参数旁提示类型
        setType = false, -- 减少赋值位置的类型提示
        paramName = "Disable", -- 减少调用处的参数名提示
        semicolon = "Disable",
        arrayIndex = "Disable",
      },
      doc = {
        privateName = { "^_" }, -- 温昂中以下划线开头的名字视为私有
      },
      type = {
        castNumberToInteger = true, -- 类型检查允许number转为integer
      },
      diagnostics = {
        disable = { "incomplete-signature-doc", "trailing-space" },
        groupSeverity = {
          strong = "Warning",
          strict = "Warning",
        },
        -- Opened表示只检查已打开的文件，None表示停用该组
        groupFileStatus = {
          ambiguity = "Opened",
          await = "Opened",
          codestyle = "None",
          duplicate = "Opened",
          global = "Opened",
          luadoc = "Opened",
          redefined = "Opened",
          strict = "Opened",
          strong = "Opened",
          ["type-check"] = "Opened",
          unbalanced = "Opened",
          unused = "Opened",
        },
        unusedLocalExclude = { "_*" }, -- 忽略以_开头的未使用局部变量
      },
    },
  },
}

