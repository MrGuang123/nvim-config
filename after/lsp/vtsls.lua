return {
  on_attach = function(client)
    -- 附着到缓冲区是关闭关闭按可见范围请求语义高亮，保留整文件请求
    local tokens = client.server_capabilities.semanticTokensProvider
    if tokens then
      tokens.range = false
    end
  end,

  settings = {
    vtsls ={
      autoUseWorkspaceTsdk = true, -- 项目有自己的Typescript时优先使用它
      enableMoveToFileCodeAction = true, -- 启用将代码移到其它文件的操作
      experimental ={
        maxInlayHintLength = 30, -- 限制单条嵌入提示的长度
        completion = {
          enableServerSideFuzzyMatch = true, -- 由服务器做模糊匹配
        },
      },
    },
    typescript = {
      updateImportsOnFileMove = { enabled = "always" },
      suggest = {
        completeFunctionCalls = true, -- 补全函数调用时带上参数占位
      },
      preferences = {
        useAliasesForRenames = false, -- 重命名时避免为对象简写属性引入别名
      },
      inlayHints = {
        enumMemberValues = { enabled = true },
        functionLikeReturnTypes = { enabled = true },
        parameterNames = { enabled = "literals" }, -- 如greet("Hi")中的参数名
        parameterTypes = { enabled = true },
        propertyDeclarationTypes = { enabled = true },
        variableTypes = { enabled = false },
      },
    },
  }
}
