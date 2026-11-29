"use strict";

// Runs inside the same isolated worker as the original order project.
async function orderDailyWorker({ request, files, load, url, assert, equal, expectedRows, open }) {
  const level = request.level;
  const names = { csv: "/api/export", notes: "/api/notes", timeout: "/api/sync", component: "/api/rows", handoff: "/api/totals" };
  if (!Object.hasOwn(names, level)) throw Error("未知练习工单");
  const makePath = (query) => names[level] + query;
  function orderQuery(query) { return url(makePath(query)).searchParams; }
  const special = [{ id: 900, status: "paid", note: '上海, "复核"\n下一行' }];

  async function noteScenario(example) {
    const { createNoteForm } = load("/src/pages/note-form.js");
    const id = 102;
    const values = new Map([[id, "旧备注"]]);
    let writes = 0;
    let fail = example === "failure";
    const store = {
      read: async (orderId) => values.get(orderId) ?? "",
      write: async (orderId, text) => {
        writes++;
        await Promise.resolve();
        if (fail) throw Error("写入暂时失败");
        values.set(orderId, text);
      },
    };
    const form = createNoteForm(store, id);
    await form.reload();
    const initial = form.input;
    const entered = example === "invalid" ? "   " : "送货前联系";
    form.input = entered;
    const results = await Promise.allSettled(example === "duplicate" ? [form.save(), form.save()] : [form.save()]);
    const reopened = createNoteForm(store, id);
    await reopened.reload();
    const response = { initial, entered, input: form.input, saved: reopened.input, writes,
      outcomes: results.map((entry) => entry.status === "fulfilled" ? entry.value : "rejected") };
    if (fail) {
      fail = false;
      response.retry = await form.save().catch(() => false);
      await reopened.reload();
      response.savedAfterRetry = reopened.input;
    }
    return response;
  }

  async function syncScenario(example) {
    const caller = new AbortController();
    const subscriptions = new Map();
    const add = caller.signal.addEventListener.bind(caller.signal);
    const remove = caller.signal.removeEventListener.bind(caller.signal);
    caller.signal.addEventListener = (type, callback, options) => {
      if (type !== "abort" || !callback) return add(type, callback, options);
      if (subscriptions.has(callback)) return;
      const handler = (event) => {
        if (options?.once) subscriptions.delete(callback);
        if (typeof callback === "function") callback.call(caller.signal, event);
        else callback.handleEvent(event);
      };
      subscriptions.set(callback, handler);
      add(type, handler, options);
    };
    caller.signal.removeEventListener = (type, callback, options) => {
      const handler = type === "abort" && subscriptions.get(callback);
      if (handler) subscriptions.delete(callback);
      remove(type, handler || callback, options);
    };
    const timers = new Map();
    let next = 0;
    const clock = {
      setTimeout(fn, ms) { const handle = ++next; timers.set(handle, { fn, ms }); return handle; },
      clearTimeout(handle) { timers.delete(handle); },
    };
    let aborts = 0;
    let calls = 0;
    let settle = () => {};
    const upstream = ({ signal }) => {
      calls++;
      return new Promise((resolve, reject) => {
        signal?.addEventListener("abort", () => { aborts++; reject(Object.assign(Error("上游已中止"), { code: "UPSTREAM_ABORT" })); }, { once: true });
        settle = (failed) => failed ? reject(Object.assign(Error("上游异常"), { code: "UPSTREAM" })) : resolve({ count: 15 });
      });
    };
    if (example === "pre-cancelled") caller.abort();
    let outcome;
    const { fetchOrders } = load("/src/api/sync.js");
    const completion = Promise.resolve().then(() => fetchOrders(upstream, {
      signal: caller.signal, timeoutMs: 25, clock,
    })).then((value) => { outcome = { value }; }, (error) => { outcome = { code: error.code || error.name }; });
    const drain = async () => { for (let tick = 0; tick < 12; tick++) await Promise.resolve(); };
    await drain();
    if (example === "cancelled") caller.abort();
    else if (example === "timeout") {
      for (const [key, { fn, ms }] of [...timers]) {
        if (ms > 25) continue;
        timers.delete(key);
        fn();
      }
    } else if (example !== "pre-cancelled") settle(example === "failure");
    await drain();
    if (!outcome) { settle(false); await drain(); }
    if (outcome) await completion;
    return { ...outcome, aborts, calls, activeTimers: timers.size, subscriptions: subscriptions.size };
  }

  async function probe(query) {
    const params = orderQuery(query);
    const example = params.get("example");
    let data;
    if (level === "csv") {
      const source = example === "special" ? special : example === "empty" ? [] : undefined;
      if (example) params.delete("example");
      data = load("/src/api/export.js").exportOrders(params, source);
    } else if (level === "notes") data = await noteScenario(example || "success");
    else if (level === "timeout") data = await syncScenario(example || "success");
    else if (level === "component") {
      const list = open("/orders" + query);
      data = { list: list.displayRows, print: load("/src/pages/print.js").openPrint(list.rows) };
    } else data = load("/src/api/totals.js").listByTotal(params);
    return { status: 200, data, format: level === "csv" ? "text/csv" : "application/json" };
  }

  if (request.type === "preview") {
    const path = url(request.link);
    if (path.pathname !== names[level]) throw Error("此案例属于另一张工单");
    return probe(path.search);
  }

  const results = [];
  const suite = [];
  const test = (name, callback) => suite.push({ name, callback });
  const same = (actual, expected) => assert(equal(actual, expected),
    "预期 " + JSON.stringify(expected) + "，实际 " + JSON.stringify(actual));
  if (level === "csv") {
    test("导出全部已支付订单，忽略当前页", async () => {
      const { data } = await probe("?status=paid&sort=asc&page=2");
      const rows = data.trimEnd().split(/\r?\n/);
      same(rows[0], "id,status,note");
      same(rows.slice(1).map((line) => line.split(",")[0]), ["102", "105", "108", "111", "114"]);
      same((await probe("?status=cancelled&sort=desc&page=3")).data.trimEnd().split(/\r?\n/).slice(1).map((line) => line.split(",")[0]),
        ["115", "112", "109", "106", "103"]);
    });
    test("中文、逗号、引号和字段内换行", async () => {
      same((await probe("?example=special")).data.trimEnd(), 'id,status,note\n900,paid,"上海, ""复核""\n下一行"');
    });
    test("空数据只产生表头", async () => same((await probe("?example=empty")).data.trim(), "id,status,note"));
  } else if (level === "notes") {
    test("成功写入后重开读到同一备注", async () => {
      const { data } = await probe("?example=success");
      same([data.initial, data.saved, data.writes, data.outcomes[0]], ["旧备注", "送货前联系", 1, true]);
    });
    test("无效输入不写入并留在表单", async () => {
      const { data } = await probe("?example=invalid");
      same([data.input, data.saved, data.writes, data.outcomes[0]], ["   ", "旧备注", 0, false]);
    });
    test("API 写入失败时保留原值并可再次保存", async () => {
      const { data } = await probe("?example=failure");
      same([data.input, data.saved, data.outcomes[0], data.retry, data.savedAfterRetry],
        ["送货前联系", "旧备注", false, true, "送货前联系"]);
    });
    test("同时保存只写一次", async () => {
      const { data } = await probe("?example=duplicate");
      same([data.saved, data.writes], ["送货前联系", 1]);
      assert(data.outcomes.includes(true), "至少一次保存应成功");
    });
  } else if (level === "timeout") {
    for (const [example, code, aborts, calls] of [["success", undefined, 0, 1], ["timeout", "TIMEOUT", 1, 1],
      ["cancelled", "CANCELLED", 1, 1], ["pre-cancelled", "CANCELLED", 0, 0], ["failure", "UPSTREAM", 0, 1]]) {
      test("请求 · " + example, async () => {
        const { data } = await probe("?example=" + example);
        same([data.code, data.aborts, data.calls, data.activeTimers], [code, aborts, calls, 0]);
        assert(data.subscriptions === 0, "完成后应移除调用方的取消监听器");
        if (example === "success") same(data.value, { count: 15 });
      });
    }
  } else if (level === "component") {
    test("展示与打印保留结果、顺序和高亮", async () => {
      const { data } = await probe("?status=paid&sort=asc&page=2");
      same(data.list, [{ number: "#111", label: "paid", highlight: false }, { number: "#114", label: "paid", highlight: false }]);
      same(data.print, data.list);
      const { data: pending } = await probe("?status=pending");
      assert(pending.list.every((row) => row.highlight), "待支付订单应高亮");
    });
    test("页面和打印都实际调用共享组件", () => {
      const marker = [{ number: "通过组件返回", label: "marker", highlight: false }];
      const component = load("/src/components/order-rows.js");
      const fnNames = Object.keys(component).filter((name) => typeof component[name] === "function");
      assert(fnNames.length === 1, "共享组件应提供一个转换订单行的入口");
      const [name] = fnNames;
      const original = component[name];
      component[name] = () => marker;
      try {
        const page = load("/src/pages/orders.js", "/", true);
        const printing = load("/src/pages/print.js", "/", true);
        same(page.openOrders(url("/orders")).displayRows, marker);
        same(printing.openPrint([{ id: 1, status: "paid" }]), marker);
        same(original([]), []);
      } finally { component[name] = original; }
    });
  } else {
    test("最低金额和状态先于分页", async () => {
      const { data } = await probe("?status=paid&sort=asc&minTotal=1050");
      same([data.total, data.rows.map(({ id }) => id)], [4, [105, 108, 111]]);
      const second = (await probe("?status=paid&sort=asc&minTotal=1050&page=2")).data;
      same([second.page, second.total, second.rows.map(({ id }) => id)], [2, 4, [114]]);
    });
    test("空结果与下限", async () => {
      const empty = (await probe("?minTotal=99999")).data;
      same([empty.total, empty.rows], [0, []]);
      same((await probe("?minTotal=1150")).data.rows.map(({ id }) => id), [115]);
    });
    test("非法金额保持原行为", async () => {
      for (const raw of ["1100oops", "-10", "1020.5"]) {
        const { data } = await probe("?sort=asc&page=2&minTotal=" + raw);
        same([data.total, data.rows.map(({ id }) => id)], [15, [104, 105, 106]]);
      }
    });
  }
  test("订单回归 · 分享筛选和原有分页", () => {
    const list = open("/orders?status=paid&sort=asc&page=2");
    same([list.total, list.status, list.rows.map(({ id }) => id)], [5, "paid", [111, 114]]);
    same(open("/orders").total, expectedRows.length);
  });
  if (!request.focus) {
    const register = (name, callback) => test("项目用例 · " + name, callback);
    new Function("test", "assert", "probe", files["tests/" + level + ".test.js"])(register, assert, probe);
  }
  for (const { name, callback } of suite) {
    try { await callback(); results.push({ name, ok: true }); }
    catch (error) { results.push({ name, ok: false, detail: error.message }); }
  }
  return request.focus ? results : { results };
}

