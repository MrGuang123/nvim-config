"use strict";

(() => {
  const files = {
    "README.md": `# order-desk

订单列表和客户列表共用分页与排序约定。数据在本地沙盒中。
在项目根目录运行 npm test，或用 curl '/api/v2/orders?...' 核对 API。
`,
    "package.json": '{"name":"order-desk","scripts":{"test":"node tests/orders.test.js"}}\n',
    "src/pages/orders.js": `const { listOrders } = require("/src/api/orders.js");

exports.openOrders = (url) => {
  const result = listOrders(url.searchParams);
  return { ...result, status: "all", filters: [] };
};

exports.selectStatus = (url, status) => {
  return new URL(url);
};
`,
    "src/pages/customers.js": `// Example: derive state from a link and preserve unrelated params.
exports.openCustomers = (url) => url.searchParams.get("tier") || "all";
exports.selectTier = (url, tier) => {
  const next = new URL(url);
  if (tier === "all") next.searchParams.delete("tier");
  else next.searchParams.set("tier", tier);
  next.searchParams.delete("page");
  return next;
};
`,
    "src/api/orders.js": `const { queryOrders } = require("/src/store/orders.js");

exports.listOrders = (params) => {
  const sort = params.get("sort") === "asc" ? "asc" : "desc";
  const page = Math.max(1, Number.parseInt(params.get("page"), 10) || 1);
  return queryOrders({ sort, page });
};
`,
    "src/store/orders.js": `const orders = require("/data/orders.json");
const pageSize = 3;

exports.queryOrders = ({ sort, page }, source = orders) => {
  const sorted = [...source].sort((a, b) => sort === "asc" ? a.id - b.id : b.id - a.id);
  const start = (page - 1) * pageSize;
  return { rows: sorted.slice(start, start + pageSize), total: sorted.length, page, pageSize, sort };
};
`,
    "data/orders.json": JSON.stringify(Array.from({ length: 15 }, (_, i) => ({
      id: 101 + i, status: ["pending", "paid", "cancelled"][i % 3],
    })), null, 2) + "\n",
    "tests/orders.test.js": `test("旧版无筛选链接仍支持翻页和升序", () => {
  const list = open("/orders?sort=asc&page=2");
  assert(list.rows[0].id === 104 && list.total === 15);
});
// Add a regression that fails on the baseline and passes after your fix.
`,
    "docs/orders.md": `# 订单列表

## 旧链接示例

[全部订单第 2 页](/orders?sort=asc&page=2)

`,
    "docs/api.md": `# 订单接口

## v1 旧版

\`\`\`http
GET /api/v1/orders?state=paid
\`\`\`

旧版使用 state，保留此示例供运维使用。

## v2 当前版

\`\`\`http
GET /api/v2/orders
\`\`\`

| 参数 | 说明 |
| --- | --- |
| sort | asc 或 desc |
`,
    "docs/runbook.md": `# 运维手册

故障排查参见 [v1 旧版](api.md#v1-旧版)。
`,
    "docs/changelog.md": "# 变更记录\n",
    "notes/debug.txt": "临时排查：客户列表的演示数据需要更新。\n",
  };

  const committed = (snapshot) => ({ ...snapshot, "notes/debug.txt": "本地调试草稿\n" });
  const orderFiles = ["src/pages/orders.js", "src/api/orders.js", "src/store/orders.js", "tests/orders.test.js", "docs/orders.md"];
  const docFiles = ["docs/api.md", "docs/changelog.md"];
  const fixed = {
    ...files,
    "src/pages/orders.js": files["src/pages/orders.js"]
      .replace('status: "all", filters: []', 'status: result.status, filters: ["all", "pending", "paid", "cancelled"]')
      .replace("return new URL(url);", `const next = new URL(url);
  if (status === "all") next.searchParams.delete("status");
  else next.searchParams.set("status", status);
  next.searchParams.delete("page");
  return next;`),
    "src/api/orders.js": files["src/api/orders.js"]
      .replace("return queryOrders({ sort, page });", `const raw = params.get("status");
  const status = ["pending", "paid", "cancelled"].includes(raw) ? raw : "all";
  return { ...queryOrders({ sort, page, status }), status };`),
    "src/store/orders.js": files["src/store/orders.js"]
      .replace("{ sort, page }", "{ sort, page, status }")
      .replace("const sorted = [...source]", `const matching = source.filter((order) => status === "all" || order.status === status);
  const sorted = [...matching]`),
  };

  const ordersVariantData = JSON.stringify(Array.from({ length: 15 }, (_, i) => ({
    id: 201 + i, status: ["pending", "paid", "cancelled"][i % 3],
  })), null, 2) + "\n";
  const ordersVariantFiles = {
    ...files,
    "data/orders.json": ordersVariantData,
    "src/lib/customer-filter.js": `exports.readTier = (url) => url.searchParams.get("tier") || "all";
exports.withTier = (url, tier) => {
  const next = new URL(url);
  if (tier === "all") next.searchParams.delete("tier");
  else next.searchParams.set("tier", tier);
  next.searchParams.delete("page");
  return next;
};
`,
    "src/pages/customers.js": `// Example: derive state from a link and preserve unrelated params.
const { readTier, withTier } = require("/src/lib/customer-filter.js");
exports.openCustomers = (url) => readTier(url);
exports.selectTier = (url, tier) => withTier(url, tier);
`,
    "tests/orders.test.js": `test("旧版无筛选链接仍支持翻页和升序", () => {
  const list = open("/orders?sort=asc&page=2");
  assert(list.rows[0].id === 204 && list.total === 15);
});
// Add a regression that fails on the baseline and passes after your fix.
`,
  };
  const docsVariantFiles = {
    ...fixed,
    "docs/api.md": fixed["docs/api.md"]
      .replace("## v1 旧版", "## v1 历史接口")
      .replace("GET /api/v1/orders?state=paid", "GET /api/v1/orders?filter_state=paid")
      .replace("旧版使用 state，保留此示例供运维使用。", "旧版使用 filter_state，保留此示例供运维使用。"),
    "docs/runbook.md": `# 运维手册

故障排查参见 [v1 历史接口](api.md#v1-历史接口)。
`,
  };

  const levels = {
    orders: {
      title: "订单列表支持状态筛选", ticket: "增加全部、待支付、已支付、已取消。链接可分享，切换筛选回第一页，保留已有排序。",
      base: files, head: committed(files), allowed: orderFiles,
      variants: [
        { label: "默认批次 #101–#115", base: files, head: committed(files) },
        { label: "新批次 #201–#215（客户逻辑迁至 lib）", base: ordersVariantFiles, head: committed(ordersVariantFiles) },
      ],
      steps: [
        ["确认现状", "对照订单和客户列表，确认已有页面如何保存与恢复筛选。",
          "在应用预览切到客户列表，选一个客户等级后打开分享链接，再对照订单列表。",
          "客户列表可通过 URL 恢复已选条件，订单列表仍只有翻页和排序。",
          "观察客户列表点击筛选后项目 URL 发生了什么变化，以及订单页为什么没有状态下拉框。",
          "在编辑器用 ;r 搜索 searchParams 找已有筛选逻辑；在 listOrders 上按 gd 追踪调用链。",
          "聚焦普通模式按 ;r 输入 searchParams；或在 src/pages/orders.js 的 listOrders 上按 gd，再用 Ctrl+o 返回。"],
        ["建立基线", "理清状态参数从 URL 到查询层与分页的数据流，跑出失败基线。",
          "思考：刷新或分享链接后，筛选状态从哪里恢复？应该先筛选还是先分页？",
          "目标测试报告缺失筛选、分享和回第一页行为，旧排序和翻页仍然通过。",
          "对照页面、API、数据层与测试文件，看哪一层目前完全没有读取 status 参数。",
          "把测试或参考文件与当前实现分屏并排，然后在终端跑一次只针对状态筛选的测试。",
          "普通模式按 sv 分屏，sh/sl 切换窗口。按 Ctrl+/ 打开终端，执行 npm test -- status。"],
        ["实现与验证", "修改代码、保存磁盘并验证列表筛选、分享链接、边界状态与回归用例。",
          "先做可验证的最小改动再保存；预览与测试都只读取已保存文件。",
          "筛选作用于分页前的数据，总数与结果准确；切筛选回第一页并保留排序；非法状态回退全部。",
          "页面负责读取 URL 与构造 next URL（切换筛选时清除 page）；API 规范化非法 status；查询或预筛选在分页前过滤。",
          "保存后除了跑全量测试，还要在预览里测试从第 2 页切换筛选和访问 status=unknown，并在 tests/orders.test.js 补一条回归用例。",
          "按 Ctrl+s（或 :w）保存，按 Ctrl+/ 跑 npm test；测试 curl '/api/v2/orders?status=paid&sort=asc&page=2' 与打开 /orders?status=unknown&sort=asc&page=2。"],
        ["补使用文档", "在文档补充可打开的筛选链接与默认行为说明，保留原有示例。",
          "对照预览中的真实分享链接填写文档参数，保留原有旧链接示例。",
          "文档中的筛选链接可直接打开并符合筛选/排序结果，默认行为说明清晰，旧示例仍可用。",
          "检查 docs/orders.md 中原有示例是否完整保留，并说明省略 status 时的默认行为。",
          "打开 docs/orders.md 编辑，用 Markdown 预览点击新加链接验证是否能跳到目标列表。",
          "可追加：省略 status 时显示全部，以及 [按编号升序查看已支付订单](/orders?status=paid&sort=asc)。保存后执行 npm run docs。"],
        ["提交评审", "检查工作区与暂存区差异，只暂存本次功能、测试和文档后提交评审。",
          "先观察工作区是否有与本次工单无关的调试草稿，核对后再暂存。",
          "全部回归、文档检查和提交范围通过，无关调试草稿保留在工作区。",
          "评审会额外验证「跳到第 2 页后切换筛选」和「未知状态」，确认测试与实现均已覆盖。",
          "在终端用 git status / git diff 或打开差异面板逐个文件核对改动范围。",
          "普通模式按 空格 d v（或 ;g）打开差异与评审面板，只暂存功能、测试和文档后填写评审说明并提交。"],
      ],
    },
    docs: {
      title: "给订单接口写可验证的使用手册", ticket: "让同事按 v2 示例筛选、翻页，并能诊断不支持的参数。现有运维引用和 v1 示例仍应可用。",
      base: fixed, head: committed(fixed), allowed: docFiles,
      variants: [
        { label: "默认 · v1 使用 state 参数", base: fixed, head: committed(fixed), legacyRequest: "GET /api/v1/orders?state=paid" },
        { label: "变体 · v1 标题与 filter_state 参数", base: docsVariantFiles, head: committed(docsVariantFiles), legacyRequest: "GET /api/v1/orders?filter_state=paid" },
      ],
      steps: [
        ["确认版本与引用", "比对实际路由、API 代码、现有接口文档和仓库内运维引用。",
          "从稳定的路由前缀或参数名搜索全库，先搞清 v1 与 v2 的差异以及谁引用了旧标题。",
          "v1 参数与标题存在入站引用；v2 路由使用 status、sort 和 page。",
          "对比 src/api/orders.js、docs/api.md 和 docs/runbook.md，注意切勿盲目全局替换破坏 v1 示例。",
          "用项目内容搜索同时查找旧路由前缀与 status，确认所有入站锚点。",
          "聚焦普通模式按 ;r，分别搜索 /api/v1 和 status；打开 docs/runbook.md 查看锚点目标。"],
        ["执行请求与整理示例", "在终端或预览核验真实响应，把可运行的 v2 筛选与翻页示例写入文档。",
          "从一个具体状态（如 paid）与第 2 页请求开始，用真实返回核对文档示例。",
          "v2 围栏请求在第二页保留排序，返回条目全部属于同一状态且总计准确。",
          "在终端实测 v2 请求结果，确保围栏里的 GET 请求与实际路径、排序和页码完全一致。",
          "把实际验证过的请求整理进 docs/api.md 的 v2 代码围栏，并保留 v1 围栏与标题不变。",
          "在终端执行 curl '/api/v2/orders?status=paid&sort=asc&page=2'；在 docs/api.md 的 v2 围栏写入 GET /api/v2/orders?status=paid&sort=asc&page=2。"],
        ["补边界与变更记录", "补齐默认行为、非法状态回退、先筛选再分页规则，以及可点击的变更记录链接。",
          "比较不传 status 与传入 status=unknown 的返回，然后把结论与可点击链接写进文档。",
          "文档围栏、v2 可点击链接、默认/非法/分页说明、变更记录相对锚点与运维旧引用全部通过检查。",
          "docs/api.md 需要同时包含围栏 GET 请求和可点击 Markdown 链接；docs/changelog.md 需要用相对路径锚点链向 v2。",
          "使用 Markdown 预览依次点击 docs/changelog.md 到 v2 的链接、docs/api.md 的 v2 请求链接以及 docs/runbook.md 的旧版锚点。",
          "在 docs/api.md 补充省略 status 默认返回全部、非法状态回退全部、先筛选再分页及链接；在 docs/changelog.md 加 [v2 当前版](api.md#v2-当前版)；保存后运行 npm run docs。"],
        ["提交评审", "对照文档差异、代码围栏和真实请求结果，暂存两份文档并提交评审。",
          "自审改动范围，确认未改动 v1 围栏与无关调试文件。",
          "旧版围栏、现有引用、新请求、参数说明和提交范围全部通过。",
          "可以顺手把需要评审复核的文件路径和行号复制到评审说明里。",
          "在目标文档行用位置复制或可视行代码块复制，再打开差异面板查看暂存内容。",
          "普通模式按 空格 y f 复制位置（或 V 选行后 空格 c c），按 空格 d v 打开差异面板，暂存两份文档并提交评审。"],
      ],
    },
  };

  OrdersDaily.install(levels, fixed);
  OrdersOps.install(levels, fixed);
  globalThis.OrdersProject = { levels, files, statuses: { all: "全部", pending: "待支付", paid: "已支付", cancelled: "已取消" } };
})();
