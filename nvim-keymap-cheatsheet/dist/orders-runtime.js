"use strict";

// Serialized into a short-lived Worker in the opaque-origin runner frame.
function orderWorker(daily) {
  self.onmessage = async ({ data: { files, request, expectedRows } }) => {
    const send = self.postMessage.bind(self);
    const origin = "https://order-desk.invalid";
    async function execute() {
      const modules = new Map();
      function load(path, from = "/", fresh = false) {
        const name = new URL(path, origin + from).pathname;
        if (!Object.hasOwn(files, name.slice(1))) throw Error("找不到 " + name);
        if (!fresh && modules.has(name)) return modules.get(name);
        const source = files[name.slice(1)];
        const exports = name.endsWith(".json") ? JSON.parse(source) : {};
        if (!fresh) modules.set(name, exports);
        if (!name.endsWith(".json")) {
          new Function("require", "exports", '"use strict";\n' + source + "\n//# sourceURL=" + name)(
            (dependency) => load(dependency, name), exports);
        }
        return exports;
      }
      const url = (path) => new URL(path, origin);
      const path = (link) => link.pathname + link.search;
      const page = load("/src/pages/orders.js");
      const api = (link) => load("/src/api/orders.js").listOrders(url(link).searchParams);
      const open = (link) => page.openOrders(url(link));
      const select = (link, state) => page.selectStatus(url(link), state);
      function assert(condition, detail = "断言失败") {
        if (!condition) throw Error(detail);
      }
      const equal = (actual, expected) => JSON.stringify(actual) === JSON.stringify(expected);
      const check = (actual, raw, direction, number) => {
        const state = ["paid", "pending", "cancelled"].includes(raw) ? raw : "all";
        const sorted = expectedRows.filter((row) => state === "all" || row.status === state)
          .sort((a, b) => direction === "asc" ? a.id - b.id : b.id - a.id);
        const rows = sorted.slice((number - 1) * 3, number * 3);
        assert(actual.total === sorted.length && actual.pageSize === 3,
          "预期总数 " + sorted.length + "、每页 3 条，实际总数 " + actual.total + "、每页 " + actual.pageSize);
        assert(actual.sort === direction && actual.page === number, "排序或页码错误");
        assert(equal(actual.rows.map(({ id, status }) => [id, status]), rows.map(({ id, status }) => [id, status])),
          "预期 ID " + rows.map((row) => row.id).join(", ") + "，实际 " + actual.rows.map((row) => row.id).join(", "));
      };
      if (request.daily && (request.type === "tests" || request.type === "preview" && request.link.startsWith(request.daily))) {
        return daily({ request, files, load, url, assert, equal, expectedRows, open });
      }
      if (request.type === "preview") {
        const link = url(request.link);
        if (link.pathname === "/customers") return { tier: load("/src/pages/customers.js").openCustomers(link) };
        if (link.pathname === "/api/v1/orders") {
          const state = link.searchParams.get("state");
          return { version: 1, state, rows: expectedRows.filter((row) => !state || row.status === state) };
        }
        if (link.pathname === "/api/v2/orders") return api(link);
        if (link.pathname === "/orders") return open(link);
        throw Error("404 未知路由 " + link.pathname);
      }
      if (request.type === "select") {
        const link = request.link.startsWith("/customers")
          ? load("/src/pages/customers.js").selectTier(url(request.link), request.state)
          : select(request.link, request.state);
        assert(link.origin === origin && ["/orders", "/customers"].includes(link.pathname), "筛选必须返回本项目 URL");
        return path(link);
      }

      const results = [];
      const test = (name, fn) => {
        try { fn(); results.push({ name, ok: true }); }
        catch (error) { results.push({ name, ok: false, detail: error.message }); }
      };
      if (request.type === "tests") {
        test("回归：全部、原有排序和第二页", () => {
          check(open("/orders"), null, "desc", 1);
          check(open("/orders?sort=asc&page=2"), null, "asc", 2);
        });
        test("筛选：四个选项、四种结果和准确计数", () => {
          const options = open("/orders").filters;
          assert(equal([...new Set(options)].sort(), ["all", "cancelled", "paid", "pending"]), "当前选项：" + options.join(", "));
          for (const state of ["all", "paid", "pending", "cancelled"]) {
            const list = open("/orders?status=" + state);
            check(list, state, "desc", 1);
            assert(list.status === state, "选中状态未恢复");
            check(api("/api/v2/orders?status=" + state + "&sort=asc&page=2"), state, "asc", 2);
          }
        });
        test("分享：打开筛选链接的第二页", () => {
          const link = "/orders?status=paid&sort=asc&page=2";
          const actual = open(link);
          check(actual, "paid", "asc", 2);
          assert(actual.status === "paid", "分享链接未恢复状态");
        });
        test("评审：第 2 页切换筛选，保留排序并回第 1 页", () => {
          const next = select("/orders?status=paid&sort=asc&page=2", "cancelled");
          assert(next.searchParams.get("status") === "cancelled", "分享 URL 缺少所选状态");
          check(open(path(next)), "cancelled", "asc", 1);
          const all = select(path(next), "all");
          check(open(path(all)), "all", "asc", 1);
        });
        test("评审：非法状态回退全部", () => {
          const link = "/orders?status=unknown&sort=asc&page=2";
          const result = open(link);
          check(result, "all", "asc", 2);
          assert(result.status === "all", "非法状态应显示为全部");
          check(api("/api/v2" + link), "all", "asc", 2);
        });
        if (request.ciWorkspace) {
          test("工作区依赖：订单标签能使用已安装的模块", () => {
            const exports = {};
            const dependency = (name) => {
              assert(name === "picocolors", "依赖未安装：" + name);
              return { green: (value) => "green:" + value };
            };
            new Function("require", "exports", files["packages/web/src/order-label.js"])(dependency, exports);
            for (const status of ["paid", "pending"]) {
              assert(exports.label(status) === "green:" + status, "订单标签输出错误：" + status);
            }
          });
        }
        if (request.focus) return results.filter(({ name }) => !name.startsWith("回归"));
        const regression = new Function("test", "assert", "open", "api", "select", files["tests/orders.test.js"]);
        const authored = [];
        regression((name, fn) => {
          authored.push(name);
          test("项目用例 · " + name, fn);
        }, assert, open, api, select);
        return { results, authored };
      }

      function checkExample(link, route, secondPage = false) {
        const parsed = url(link);
        const state = parsed.searchParams.get("status");
        assert(parsed.pathname === route && ["paid", "pending", "cancelled"].includes(state), "需要一个有效的状态链接");
        const sort = parsed.searchParams.get("sort");
        const number = Number(parsed.searchParams.get("page")) || 1;
        assert(["asc", "desc"].includes(sort), "链接应指定排序");
        if (secondPage) assert(number === 2, "v2 示例需展示第 2 页");
        check(route === "/orders" ? open(link) : api(link), state, sort, number);
      }
      if (request.level === "orders") {
        test("文档：旧链接仍有效", () => {
          assert(request.links.includes("/orders?sort=asc&page=2"), "旧示例缺失");
          check(open("/orders?sort=asc&page=2"), null, "asc", 2);
        });
        test("文档：筛选链接和默认行为", () => {
          assert(request.validLinks && request.defaultAll, "检查链接、围栏，并说明省略 status 时返回全部");
          const examples = request.links.filter((link) => link.startsWith("/orders?") && url(link).searchParams.has("status"));
          assert(examples.length, "缺少可点击的筛选链接");
          examples.forEach((link) => checkExample(link, "/orders"));
        });
      } else {
        test("文档：v1 围栏与运维锚点", () => assert(request.legacy && request.validLinks, "检查旧示例与相对路径锚点"));
        test("文档：v2 请求和链接可执行", () => {
          const examples = request.links.filter((link) => link.startsWith("/api/v2/orders?"));
          assert(examples.length && request.requests.length, "同时提供围栏内 GET 请求与可点击的 v2 链接");
          [...examples, ...request.requests].forEach((link) => checkExample(link, "/api/v2/orders", true));
        });
        test("文档：默认、非法值、分页及变更记录", () => {
          assert(request.defaultAll && request.invalidAll && request.beforePage && request.changelog,
            "说明默认全部、非法值回退及先筛选再分页；变更记录链接到 v2");
          check(api("/api/v2/orders"), "all", "desc", 1);
          check(api("/api/v2/orders?status=unknown"), "all", "desc", 1);
        });
      }
      return results;
    }
    try { send({ value: await execute() }); }
    catch (error) { send({ error: error.message }); }
  };
}

const OrdersRuntime = (() => {
  let frame;
  let loaded;
  function start() {
    frame = document.createElement("iframe");
    frame.hidden = true;
    frame.title = "隔离的订单练习运行器";
    frame.setAttribute("sandbox", "allow-scripts");
    frame.src = "./orders-runner.html";
    loaded = new Promise((resolve) => frame.addEventListener("load", resolve, { once: true }));
    document.body.append(frame);
  }
  return async (files, request) => {
    if (!frame) start();
    await loaded;
    const { expectedRows, ...payload } = request;
    return new Promise((resolve, reject) => {
      const channel = new MessageChannel();
      const finish = (error, value) => {
        clearTimeout(timer);
        channel.port1.close();
        if (error) {
          const hint = location.protocol === "file:"
            ? "（检测到 file:// 打开方式，请使用 python3 -m http.server 8765 --bind 127.0.0.1 --directory dist 后访问 http://127.0.0.1:8765/practice.html）"
            : "";
          reject(Error(error + hint));
        } else resolve(value);
      };
      const timer = setTimeout(() => finish("沙盒无响应，请检查代码或重新运行。"), 4000);
      channel.port1.onmessage = ({ data }) => finish(data.error, data.value);
      frame.contentWindow.postMessage({
        worker: "(" + orderWorker.toString() + ")(" + orderDailyWorker.toString() + ")", files, request: payload,
        expectedRows: expectedRows ?? JSON.parse(OrdersProject.files["data/orders.json"]),
      }, "*", [channel.port2]);
    });
  };
})();
