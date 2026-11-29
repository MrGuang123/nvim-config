"use strict";

const OrdersDaily = (() => {
  const specs = {
    csv: {
      title: "导出筛选后的订单",
      ticket: "导出全部命中订单。保持筛选与排序，并处理 CSV 引号、逗号、换行、中文和空结果。",
      route: "/api/export?status=paid&sort=asc&page=2",
      probes: [["筛选导出", "?status=paid&sort=asc&page=2"], ["特殊字符", "?example=special"], ["空数据", "?example=empty"]],
      lead: "对比列表的一页和导出的全部结果。先读查询与 CSV 编码器的接口。",
      work: "让 exports.exportOrders(params, source) 返回 CSV 字符串。source 可选，传入时用作数据集。",
      evidence: "paid 升序包含 5 条记录；空结果仍有表头；字段中的引号、逗号与换行可以解析。",
      files: {
        "src/lib/csv.js": "exports.encode = (records) => records.map((fields) => fields.map((field) => {\n  const text = String(field ?? \"\");\n  return /[\",\\r\\n]/.test(text) ? '\"' + text.replaceAll('\"', '\"\"') + '\"' : text;\n}).join(\",\")).join(\"\\n\") + \"\\n\";\n",
        "src/api/export.js": "const { listOrders } = require('/src/api/orders.js');\nconst { queryOrders } = require('/src/store/orders.js');\nconst { encode } = require('/src/lib/csv.js');\n\nexports.exportOrders = (params, source) => {\n  const { rows } = listOrders(params);\n  return encode([['id', 'status', 'note'], ...rows.map(row => [row.id, row.status, row.note])]);\n};\n",
      },
      allowed: ["src/api/export.js"],
    },
    notes: {
      title: "保存订单备注",
      ticket: "保存后重开仍能读到备注。校验和 API 失败时保留输入，重复点击只产生一次写入。",
      route: "/api/notes?example=success",
      probes: [["保存并重开", "?example=success"], ["无效输入", "?example=invalid"], ["写入失败", "?example=failure"], ["重复点击", "?example=duplicate"]],
      lead: "查表单、备注存储接口和已有断言，找到谁负责校验、写入和回显。",
      work: "调整 createNoteForm(store, id)。公开 input、reload() 和 save()。save 返回 true/false，失败不清空 input。",
      evidence: "重开能读到成功写入的内容，失败时输入保留，同时保存只写一次。",
      files: {
        "src/store/notes.js": "// Adapter contract: await store.read(id) returns text; await store.write(id, text) saves or rejects.\nexports.validNote = (text) => text.trim().length > 0 && text.length <= 120;\n",
        "src/pages/note-form.js": "const { validNote } = require('/src/store/notes.js');\n\nexports.createNoteForm = (store, id) => ({\n  input: '',\n  async reload() {},\n  async save() {\n    await store.write(id, this.input);\n    this.input = '';\n    return true;\n  },\n});\n",
      },
      allowed: ["src/pages/note-form.js"],
    },
    timeout: {
      title: "给上游请求加超时",
      ticket: "给订单同步加超时，区分用户取消、超时和正常响应，及时清理定时器和监听器。",
      route: "/api/sync?example=success",
      probes: [["正常响应", "?example=success"], ["上游超时", "?example=timeout"], ["用户取消", "?example=cancelled"], ["上游报错", "?example=failure"]],
      lead: "看现有调用入口和上游适配器签名。先把正常响应作为回归基线。",
      work: "实现 fetchOrders(upstream, { signal, timeoutMs, clock })。失败用 error.code 区分 TIMEOUT、CANCELLED，上游错误原样传播。",
      evidence: "超时和取消能通知上游中止；响应、异常和中止后均无剩余定时器。",
      files: {
        "src/api/sync.js": "// upstream({ signal }) resolves with the result or rejects.\n// clock.setTimeout(fn, ms) / clock.clearTimeout(handle) behave like browser timers.\nexports.fetchOrders = async (upstream, { signal, timeoutMs, clock }) => upstream({ signal });\n",
      },
      allowed: ["src/api/sync.js"],
    },
    component: {
      title: "拆分订单组件",
      ticket: "把订单行展示从订单页提取成共享组件，同时让打印预览使用同一个组件。",
      route: "/api/rows?status=paid&sort=asc&page=2",
      probes: [["订单与打印", "?status=paid&sort=asc&page=2"], ["取消订单", "?status=cancelled"]],
      lead: "比较页面和打印调用边界，找出重复的编号、状态标签与高亮逻辑。",
      work: "在组件中导出一个接收 rows 的函数，让订单页与打印分别导入并调用。可从 formatRows 命名开始。",
      evidence: "同一个组件服务两个入口，订单页筛选、分享、分页与打印输出均保持。",
      files: {
        "src/components/order-rows.js": "// Return [{ number, label, highlight }] for the supplied rows.\nexports.formatRows = (rows) => [];\n",
        "src/pages/print.js": "exports.openPrint = (rows) => rows.map(row => ({ number: '#' + row.id, label: row.status, highlight: row.status === 'pending' }));\n",
      },
      allowed: ["src/components/order-rows.js", "src/pages/orders.js", "src/pages/print.js"],
    },
    handoff: {
      title: "接手同事写到一半的功能",
      ticket: "完成订单最低金额筛选。保留同事的草稿，金额与状态组合先于分页，非法值沿用当前列表。",
      route: "/api/totals?status=paid&sort=asc&minTotal=1050&page=2",
      probes: [["组合筛选第 2 页", "?status=paid&sort=asc&minTotal=1050&page=2"], ["无匹配", "?minTotal=99999"], ["无效金额", "?minTotal=1100oops"]],
      lead: "先看 Git 差异和失败用例。区分半成品入口与正在讨论的草稿。",
      work: "完成 listByTotal(params)。以 id × 10 表示样例金额（分），接受大于等于零的整数。",
      evidence: "边界金额包含在内，筛选后的总数与页码一致，无效门槛不影响旧行为。",
      files: {
        "src/api/totals.js": "const { listOrders } = require('/src/api/orders.js');\n\nexports.listByTotal = (params) => listOrders(params);\n",
      },
      draft: {
        "src/api/totals.js": "const { listOrders } = require('/src/api/orders.js');\n\nexports.listByTotal = (params) => {\n  const minTotal = parseInt(params.get('minTotal'), 10);\n  const list = listOrders(params);\n  return { ...list, rows: list.rows.filter(row => !(row.id * 10 < minTotal)) };\n};\n",
        "notes/handoff.md": "# 同事草稿\n\n金额单位和报表设计还在讨论，先保留这份记录。\n",
      },
      allowed: ["src/api/totals.js"],
    },
  };

  function install(levels, fixed) {
    for (const [key, spec] of Object.entries(specs)) {
      const committed = { ...fixed, ...spec.files };
      if (key === "component") {
        committed["src/pages/orders.js"] = committed["src/pages/orders.js"].replace(
          'status: result.status, filters:', "displayRows: result.rows.map(row => ({ number: '#' + row.id, label: row.status, highlight: row.status === 'pending' })), status: result.status, filters:");
      }
      if (key === "handoff") committed["notes/handoff.md"] = "# 同事草稿\n";
      const testFile = "tests/" + key + ".test.js";
      committed[testFile] = "// Use test(name, callback), assert(condition) and await probe(query).\n"
        + "test('工单可运行', async () => assert((await probe('')).status === 200));\n";
      levels[key] = {
        ...spec, daily: true, compare: testFile, required: [],
        head: { ...committed, "notes/debug.txt": "本地调试草稿\n" },
        base: { ...committed, ...spec.draft },
        allowed: [...spec.allowed, testFile],
        steps: [
          ["调查工单", spec.ticket, spec.lead, "运行测试并观察预览中的样例，确认当前缺失的行为。",
            "先用终端跑一次测试看哪些断言失败，并在应用预览里切换几个典型参数。",
            "用 ;r 搜索相关导出函数，或按 sv 把测试文件与源码并排对照。",
            "按 Ctrl+/ 打开终端运行 npm test；在编辑区按 ;f 定位本关源文件。"],
          ["实现与验证", spec.work, "对照预览样例与测试文件逐项修正，改完先保存再复跑。", spec.evidence,
            "检查函数签名、边界输入和返回值格式，确认是否依赖其他模块。",
            "在相关符号上用 gd/K/gK 查定义与参数，修改后按 Ctrl+s（或 :w）写入沙盒磁盘。",
            "Ctrl+s 保存后，在终端运行 npm test 或 curl '<预览中的项目 URL>' 核对输出。"],
          ["提交评审", "核对暂存差异与工作区范围，只暂存本关改动后提交评审。", "检查工作区是否保留了原有的调试或讨论草稿。", "相关行为和已有订单回归通过，无关草稿留在工作区。",
            "确认所有编辑过的缓冲区都已保存且已重新跑过测试。",
            "打开差异面板逐文件展开对比，不要暂存 notes/debug.txt 或草稿文件。",
            "普通模式按 空格 d v 打开评审，暂存本关改动后填写说明并提交。"],
        ],
      };
    }
  }

  function probeURL(spec, query) { return spec.route.split("?")[0] + query; }
  return { specs, install, probeURL };
})();

