"use strict";

(() => {
  const $ = (id) => document.getElementById("order-" + id);
  const { levels, statuses } = OrdersProject;
  const editor = $("code");
  const key = "nvim-ytg-order-workshop-1";
  const sharedRoute = () => new URLSearchParams(location.hash.slice(1)).get("preview");
  const initial = (level, variant = 0) => {
    const chosen = levels[level].variants?.[variant];
    return {
      file: "README.md", saved: { ...(chosen?.base ?? levels[level].base) }, buffers: {}, staged: {}, log: [],
      guide: 0, hints: {}, route: levels[level].route || "/orders", checkpoint: null, review: null, commit: null,
      variant,
    };
  };
  let progress = {};
  try { progress = JSON.parse(localStorage.getItem(key) || "{}") || {}; } catch { /* session only */ }
  const requestedLevel = new URLSearchParams(location.search).get("level");
  let id = Object.hasOwn(levels, requestedLevel) ? requestedLevel
    : Object.hasOwn(levels, progress.active) ? progress.active : "orders";
  let state;
  let mode = "普通";
  let strokes = "";
  let undo = {};
  let jumps = [];
  let searchMode = "";
  let recentSearch = null;
  let previewSequence = 0;
  let working = false;
  let mark;
  let visualLine;
  const activeVariant = (level = id, v = state?.variant || 0) => levels[level].variants?.[v];
  const activeExpectedRows = () => {
    const raw = activeVariant()?.base?.["data/orders.json"] ?? OrdersProject.files["data/orders.json"];
    return JSON.parse(raw);
  };
  const changes = (base, head) => [...new Set([...Object.keys(base), ...Object.keys(head)])].filter((file) => base[file] !== head[file]);
  const stored = (file) => state.ops ? OpsShell.read(opsContext(), file) : state.saved[file];
  const version = (file) => state.buffers[file] ?? stored(file);
  const dailyPath = (level = id) => levels[level].daily ? OrdersDaily.probeURL(levels[level], "") : "";
  const execute = (files, request, level = id) => OrdersRuntime(files, {
    ...request, level, daily: dailyPath(level), expectedRows: activeExpectedRows(),
  });
  const baseline = () => activeVariant()?.head ?? levels[id].head;
  const head = () => state.commit || baseline();
  const index = () => ({ ...head(), ...state.staged });
  const dirty = (file) => version(file) !== stored(file);
  const opsContext = () => ({ level: id, state, ops: state.ops, files: state.saved, head, baseline: baseline(), changes, dirty, statusText });
  const operationalRoute = (path) => state.ops && /^\/(health|version|data|ci|release)$/.test(path);

  const node = (tag, text = "") => {
    const element = document.createElement(tag);
    element.textContent = text;
    return element;
  };
  function button(text, action) {
    const element = node("button", text);
    element.type = "button";
    element.addEventListener("click", action);
    return element;
  }
  function persist() {
    progress.active = id;
    progress[id] = state;
    try { localStorage.setItem(key, JSON.stringify(progress)); }
    catch { $("notice").textContent = "浏览器存储不可用，当前工单保留在本次页面内。"; }
  }
  const notice = (text) => { $("notice").textContent = text; };

  function syncCompare(preferred = "") {
    const names = Object.keys(state.saved);
    const previous = $("compare").value;
    $("compare").replaceChildren(...names.map((name) => new Option(name, name)));
    const fallback = levels[id].compare || (id === "orders" ? "tests/orders.test.js" : "docs/runbook.md");
    $("compare").value = names.includes(preferred) ? preferred
      : names.includes(previous) ? previous
        : (names.includes(fallback) ? fallback : names[0]);
    renderCompare();
  }

  function enter(level) {
    id = level;
    state = Object.assign(initial(level), progress[level]);
    const current = levels[level];
    if (current.operations) state.ops ??= OpsShell.init(level, state.saved, current.head);
    undo = {};
    jumps = [];
    recentSearch = null;
    $("second").hidden = true;
    $("review-feedback").textContent = state.review ? "评审通过 · " + state.review.message + "\n" + state.review.evidence : "";
    $("message").value = "";
    syncCompare(current.compare || (level === "orders" ? "tests/orders.test.js" : "docs/runbook.md"));
    $("daily-select").value = levels[level].daily ? level : "";
    $("ops-select").value = current.operations ? level : "";
    $("variant").hidden = !(current.variants?.length > 1);
    $("probes").hidden = !current.daily && !current.operations;
    const routes = current.operations ? level.startsWith("ci-") || state.ops.git ? [current.route]
      : level.startsWith("proxy-") ? ["/health"] : ["/version", "/health", "/data"] : [];
    $("probes").replaceChildren(...routes.map((path) => button(path, () => navigate(path))),
      ...(current.probes || []).map(([label, query]) => button(label, () => navigate(OrdersDaily.probeURL(current, query)))));
    $("shell-help").textContent = current.operations
      ? "输入分层提示中的命令。支持 pwd、cd、ls、cat、nvim；普通模式 : 打开编辑器命令。"
      : "终端支持 pwd、ls、cat、npm test、npm test -- status、npm run docs、curl、git status、git diff、git diff --cached 和 clear。";
    $("ops-probe").hidden = !current.operations;
    $("ops-probe").textContent = level.startsWith("ci-") ? "运行洁净 CI" : "执行案例探针";
    for (const control of document.querySelectorAll("[data-order-command]")) {
      control.hidden = current.operations && control.dataset.orderCommand !== "git status";
    }
    $("sources").hidden = !current.operations;
    $("sources").replaceChildren(...(current.refs || []).map(([label, href]) => {
      const link = node("a", label);
      link.href = href;
      if (/^https?:\/\//.test(href)) {
        link.target = "_blank";
        link.rel = "noopener noreferrer";
      }
      return link;
    }));
    for (const tab of document.querySelectorAll("[data-order-level]")) {
      tab.setAttribute("aria-pressed", String(tab.dataset.orderLevel === id));
    }
    openFile(Object.hasOwn(state.saved, state.file) ? state.file : "README.md", null, false);
    if (location.protocol === "file:") {
      notice("检测到 file:// 打开方式，订单沙盒需通过本地 HTTP 服务访问（python3 -m http.server 8765 --bind 127.0.0.1 --directory dist）。");
    }
    renderGuide();
    renderLog();
    showPreview(sharedRoute() || state.route);
  }

  function renderTree() {
    $("tree").replaceChildren(...Object.keys(state.saved).map((name) => {
      const entry = button(name + (dirty(name) ? " *" : ""), () => openFile(name));
      entry.setAttribute("aria-pressed", String(name === state.file));
      return entry;
    }));
  }
  function setMode(next) {
    mode = next;
    editor.readOnly = next !== "插入";
    $("edit").textContent = next === "插入" ? "退出编辑" : "编辑";
    $("mode").textContent = next + " · " + (dirty(state.file) ? "未保存" : "已保存");
    strokes = "";
  }
  function openFile(name, line = null, focus = true) {
    state.file = name;
    editor.value = version(name);
    editor.setSelectionRange(0, 0);
    editor.scrollLeft = 0;
    editor.scrollTop = 0;
    mark = undefined;
    setMode("普通");
    renderTree();
    renderCompare();
    $("file").textContent = name;
    $("render-doc").disabled = !name.endsWith(".md");
    notice("预览和测试读取已保存文件。");
    if (line !== null) {
      const lines = editor.value.split("\n");
      const offset = lines.slice(0, line).reduce((sum, part) => sum + part.length + 1, 0);
      editor.setSelectionRange(offset, offset + lines[line].length);
      editor.scrollTop = line * 23;
    }
    persist();
    if (focus) editor.focus();
  }
  function updateBuffer() {
    if (editor.value === stored(state.file)) delete state.buffers[state.file];
    else state.buffers[state.file] = editor.value;
    $("mode").textContent = mode + " · " + (dirty(state.file) ? "未保存" : "已保存");
    renderTree();
    renderCompare();
    persist();
  }
  function remember() {
    const stack = undo[state.file] ??= [];
    stack.push({ text: editor.value, start: editor.selectionStart });
    if (stack.length > 60) stack.shift();
  }
  function undoEdit() {
    const previous = undo[state.file]?.pop();
    if (!previous) { notice("当前文件没有可撤销的编辑。"); return; }
    editor.value = previous.text;
    editor.setSelectionRange(previous.start, previous.start);
    updateBuffer();
    notice("已撤销编辑。保存后应用预览才会读取该版本。");
  }
  function save() {
    const changed = dirty(state.file);
    try {
      if (state.ops) OpsShell.write(opsContext(), state.file, editor.value);
      else state.saved[state.file] = editor.value;
    } catch (error) {
      notice(error.message);
      return;
    }
    delete state.buffers[state.file];
    if (changed && levels[id].allowed.includes(state.file)) state.review = null;
    setMode("普通");
    renderTree();
    if (state.ops) refreshOps();
    else renderGuide();
    persist();
    notice("已保存 " + state.file);
    if (changed) showPreview(state.route);
  }
  function renderCompare() {
    $("compare-code").textContent = version($("compare").value) || "";
  }
  function split() {
    $("second").hidden = !$("second").hidden;
    renderCompare();
  }

  function coachNodes(coach, step) {
    const kicker = (text) => {
      const label = node("p", text);
      label.className = "guide-kicker";
      return label;
    };
    const copyText = async (text, pre, control) => {
      try {
        await navigator.clipboard.writeText(text);
        notice("已复制");
        control.textContent = "已复制";
      } catch {
        const range = document.createRange();
        range.selectNodeContents(pre);
        const selection = getSelection();
        selection.removeAllRanges();
        selection.addRange(range);
        notice("剪贴板不可用，已选中这段文字。");
        control.textContent = "已选中";
      }
      setTimeout(() => { control.textContent = "复制"; }, 1600);
    };
    const elements = [kicker("做什么"), node("p", coach.action)];
    if (coach.snippets?.length) {
      const details = document.createElement("details");
      details.className = "guide-code";
      const summary = document.createElement("summary");
      summary.textContent = "查看本步命令与代码";
      details.append(summary);
      details.addEventListener("toggle", () => {
        if (!details.open || state.hints[step]) return;
        state.hints[step] = 1;
        persist();
      });
      for (const snippet of coach.snippets) {
        const block = document.createElement("div");
        block.className = "guide-snippet";
        const where = node("p", snippet.file + (snippet.line ? ":" + snippet.line : "") + (snippet.note ? " · " + snippet.note : ""));
        where.className = "guide-file";
        const pre = document.createElement("pre");
        pre.textContent = snippet.text;
        const copy = button("复制", () => copyText(snippet.text, pre, copy));
        block.append(where, pre, copy);
        details.append(block);
      }
      elements.push(details);
    }
    elements.push(kicker("Neovim 省键"), node("p", coach.tip), kicker("完成标志"), node("p", coach.done));
    return elements;
  }
  function renderGuide() {
    const level = levels[id];
    const step = state.review ? level.steps.length : state.guide;
    const variant = activeVariant();
    $("title").textContent = level.title + (state.variant && variant ? "（" + variant.label + "）" : "");
    $("ticket").textContent = level.ticket;
    $("steps").replaceChildren(...level.steps.map(([title], number) => {
      const item = node("li", (number < step ? "✓ " : "") + title);
      if (number === step) item.setAttribute("aria-current", "step");
      return item;
    }));
    $("guide-next").hidden = step !== 0;
    $("checkpoint").disabled = !state.checkpoint;
    const task = $("task");
    if (state.review) {
      $("hint").hidden = true;
      delete task.dataset.guideLevel;
      delete task.dataset.guideStep;
      const assisted = Object.values(state.hints).reduce((sum, count) => sum + count, 0);
      task.replaceChildren(node("strong", assisted ? "有提示完成" : "独立完成"),
        node("p", state.review.message), node("p", state.review.evidence),
        node("p", "展开参考 " + assisted + " 次。"));
      if (!level.operations) task.append(button("复练本关技巧", () => PracticeReview.open(id)));
      return;
    }
    const coach = globalThis.OrderGuides?.[id]?.[step];
    if (coach && !state.ops) {
      const sameGuide = task.dataset.guideLevel === id && task.dataset.guideStep === String(step);
      const opened = sameGuide && Boolean(task.querySelector(".guide-code")?.open);
      task.dataset.guideLevel = id;
      task.dataset.guideStep = String(step);
      $("hint").hidden = true;
      task.replaceChildren(...coachNodes(coach, step));
      const details = task.querySelector(".guide-code");
      if (details && opened) details.open = true;
      return;
    }
    delete task.dataset.guideLevel;
    delete task.dataset.guideStep;
    const [, goal, lead, evidence, ...hints] = level.steps[step];
    $("hint").hidden = (state.hints[step] || 0) >= hints.length;
    const elements = [node("strong", "目标"), node("p", goal), node("strong", "开工线索"),
      node("p", lead), node("strong", "预期证据"), node("p", evidence)];
    for (const [number, hint] of hints.entries()) {
      if (number < (state.hints[step] || 0)) elements.push(node("p", "提示 " + (number + 1) + " · " + hint));
    }
    if (state.ops && step > 0) {
      const pending = OpsShell.evidence(opsContext());
      elements.push(node("p", pending || "当前现场通过验证，可以在差异面板提交验收。"));
    }
    $("task").replaceChildren(...elements);
  }
  function refreshOps() {
    if (state.review && OpsShell.evidence(opsContext())) state.review = null;
    if (!OpsShell.evidence(opsContext())) advance(2);
    else if (state.ops.visited) advance(1);
    renderGuide();
  }
  function advance(step) {
    if (step <= state.guide) return;
    state.guide = Math.min(step, levels[id].steps.length - 1);
    state.checkpoint = { saved: { ...state.saved }, staged: { ...state.staged }, commit: state.commit, guide: state.guide, route: state.route, variant: state.variant,
      ...(state.ops ? { ops: structuredClone(state.ops) } : {}) };
    renderGuide();
    persist();
  }

  function routeURL(path) {
    const link = new URL(location.href);
    link.searchParams.set("level", id);
    link.hash = "preview=" + encodeURIComponent(path);
    return link.href;
  }
  function localRoute(path) {
    if (!/^\/(orders|customers|api\/v[12]\/orders)(?:\?|$)/.test(path)
      && path.split("?")[0] !== dailyPath() && !operationalRoute(path)) throw Error("请输入当前工单内的应用或 API 路径。");
    return path;
  }
  function navigate(path, restore = "") {
    try {
      path = localRoute(path.trim());
      if (operationalRoute(path)) probePreview(path);
      const link = new URL(routeURL(path));
      if (location.hash !== link.hash) location.hash = link.hash;
      showPreview(path, restore);
    } catch (error) { $("preview").replaceChildren(node("p", error.message)); }
  }
  async function showPreview(path, restore = "") {
    const generation = ++previewSequence;
    const output = $("preview");
    state.route = path;
    $("url").value = path;
    $("share").href = routeURL(path);
    persist();
    output.replaceChildren(node("p", "读取已保存的项目…"));
    try {
      if (operationalRoute(path)) {
        const [code, body] = OpsShell.preview(opsContext(), path);
        output.replaceChildren(node("pre", "HTTP " + code + "\n" + JSON.stringify(body, null, 2)));
        return;
      }
      const result = await execute(state.saved, { type: "preview", link: localRoute(path) });
      if (generation !== previewSequence) return;
      if (path.startsWith("/customers")) {
        const select = picker("客户等级", { all: "全部", gold: "金级", standard: "普通" }, result.tier, choose);
        output.replaceChildren(select, node("p", "当前等级 · " + result.tier));
        if (id === "orders" && result.tier !== "all") advance(1);
      } else if (path.startsWith("/api/")) {
        const daily = dailyPath() && path.split("?")[0] === dailyPath();
        output.replaceChildren(node("pre", daily && result.format === "text/csv" ? result.data : JSON.stringify(daily ? result.data : result, null, 2)));
        if (id === "docs" && path.startsWith("/api/v2") && result.page === 2 && result.total < 15) advance(2);
      } else {
        renderOrders(output, result, path);
      }
      if (restore && document.activeElement === document.body) {
        output.querySelector('[data-preview-control="' + restore + '"]')?.focus({ preventScroll: true });
      }
    } catch (error) {
      if (generation === previewSequence) {
        const message = node("p", "预览失败 · " + error.message);
        message.className = "order-error";
        output.replaceChildren(message);
      }
    }
  }
  function picker(label, options, value, update) {
    const field = node("label", label + " ");
    const select = node("select");
    for (const [key, text] of Object.entries(options)) select.add(new Option(text, key));
    select.value = value;
    select.dataset.previewControl = label;
    select.addEventListener("change", () => update(select.value, label));
    field.append(select);
    return field;
  }
  function renderOrders(output, result, path) {
    const controls = node("div");
    controls.className = "order-preview-controls";
    if (result.filters.length) {
      controls.append(picker("状态", Object.fromEntries(result.filters.map((status) => [status, statuses[status]])), result.status, choose));
    }
    controls.append(picker("排序", { desc: "编号降序", asc: "编号升序" }, result.sort,
      (sort, label) => setQuery("sort", sort, label)));
    const previous = button("上一页", () => setQuery("page", result.page - 1, result.page === 2 ? "下一页" : "上一页"));
    const next = button("下一页", () => setQuery("page", result.page + 1,
      (result.page + 1) * result.pageSize >= result.total ? "上一页" : "下一页"));
    previous.dataset.previewControl = "上一页";
    next.dataset.previewControl = "下一页";
    previous.disabled = result.page <= 1;
    next.disabled = result.page * result.pageSize >= result.total;
    controls.append(previous, next, node("span", "第 " + result.page + " 页 · 共 " + result.total + " 条"));
    const table = node("table");
    const head = table.createTHead().insertRow();
    head.append(node("th", "编号"), node("th", "状态"));
    const body = table.createTBody();
    for (const order of result.rows) body.insertRow().append(node("td", "#" + order.id), node("td", statuses[order.status]));
    output.replaceChildren(controls, result.rows.length ? table : node("p", "本页没有订单。当前链接 " + path));
  }
  function setQuery(name, value, restore) {
    const path = new URL(state.route, "https://order-desk.invalid");
    path.searchParams.set(name, value);
    navigate(path.pathname + path.search, restore);
  }
  async function choose(value, restore) {
    const route = state.route;
    const active = state;
    try {
      const selected = await execute(active.saved, { type: "select", link: route, state: value });
      if (state === active && route === state.route) navigate(selected, restore);
    } catch (error) { $("preview").append(node("p", error.message)); }
  }

  const reportText = (checks) => checks.map(({ name, ok, detail }) => (ok ? "PASS " : "FAIL ") + name + (detail ? "\n     " + detail : "")).join("\n");
  function renderLog() {
    $("shell-heading").textContent = "终端 · /" + (state.ops?.cwd || "order-desk");
    const output = $("log");
    output.textContent = state.log.join("\n\n") || "order-desk · 输入命令或使用下方按钮。";
    output.scrollTop = output.scrollHeight;
  }
  function showDialog(dialog, focus) {
    if (!dialog.open) dialog.showModal();
    focus?.focus();
  }
  function terminal() {
    const dialog = $("terminal-panel");
    if (dialog.open) dialog.close();
    else showDialog(dialog, $("command"));
  }
  async function run(command) {
    command = command.trim();
    if (!command || working) return;
    working = true;
    $("shell").setAttribute("aria-busy", "true");
    $("shell").querySelector("button").disabled = true;
    const active = state;
    const snapshot = { ...active.saved };
    $("command").value = "";
    try {
      const response = await shell(command, snapshot);
      if (state !== active) return;
      if (command === "clear") active.log = [];
      else active.log.push("$ " + command + "\n" + (response.output ?? response));
      if (response.open) {
        $("terminal-panel").close();
        openFile(response.open);
        notice(response.output);
      }
    } catch (error) {
      if (state !== active) return;
      active.log.push("$ " + command + "\n错误 · " + error.message);
    } finally {
      working = false;
      $("shell").setAttribute("aria-busy", "false");
      $("shell").querySelector("button").disabled = false;
      if (state === active) {
        active.log = active.log.slice(-36);
        renderLog();
        if (active.ops) {
          if (!Object.hasOwn(active.saved, active.file)) openFile("README.md", null, false);
          else if (!dirty(active.file)) editor.value = version(active.file);
          renderTree();
          syncCompare();
          refreshOps();
          showPreview(active.route);
        }
        persist();
      }
    }
  }
  const listPaths = (files) => files.length ? files.join(", ") : "无";
  function statusText(snapshot = state.saved) {
    return "未保存缓冲区 · " + listPaths(Object.keys(state.buffers)) + "\n已保存、未暂存 · " + listPaths(changes(index(), snapshot))
      + "\n已暂存 · " + listPaths(changes(head(), index())) + (state.review ? "\n提交 · " + state.review.message : "");
  }
  async function shell(command, snapshot) {
    const active = state;
    const isCurrent = () => active === state && !changes(snapshot, state.saved).length;
    if (active.ops) {
      const context = opsContext();
      const result = OpsShell.run(context, command);
      if (result?.verifyWorkspace) {
        let report = "";
        let passed = false;
        try {
          const checks = await execute(snapshot, { type: "tests", ciWorkspace: true }, context.level);
          passed = checks.results.every(({ ok }) => ok);
          report = reportText(checks.results);
        } catch (error) { report = "FAIL " + error.message; }
        const outcome = OpsCI.finish(context, result.verifyWorkspace, passed);
        return result.output + "\n" + report + "\n" + outcome;
      }
      if (result !== undefined) return result;
    }
    if (command === "pwd") return "/order-desk";
    if (command === "ls") return Object.keys(snapshot).join("\n");
    if (command === "clear") return "";
    if (command.startsWith("cat ")) {
      const name = command.slice(4).trim().replace(/^(\.\/|\/order-desk\/)/, "");
      if (!Object.hasOwn(snapshot, name)) throw Error("找不到文件 " + name);
      return snapshot[name];
    }
    if (command === "npm test" || command === "npm test -- status") {
      const focus = command.endsWith("status");
      const outcome = await execute(snapshot, { type: "tests", focus });
      const report = focus ? outcome : outcome.results;
      if (isCurrent() && id === "orders") {
        const passes = report.every((item) => item.ok);
        advance(!focus && passes ? 3 : 2);
      }
      if (isCurrent() && levels[id].daily) advance(report.every((item) => item.ok) ? 2 : 1);
      return reportText(report);
    }
    if (command === "npm run docs") {
      if (levels[id].daily) throw Error("本工单使用 npm test 验收。");
      const checks = await execute(snapshot, { type: "docs", ...OrdersMarkdown.inspect(id, snapshot, { legacyRequest: activeVariant()?.legacyRequest }) });
      if (isCurrent() && checks.every(({ ok }) => ok)) advance(levels[id].steps.length - 1);
      return reportText(checks);
    }
    if (command.startsWith("curl ")) {
      const link = localRoute(command.slice(5).trim().replace(/^(["'])(.*)\1$/, "$2"));
      const result = await execute(snapshot, { type: "preview", link });
      if (isCurrent() && id === "docs" && link.startsWith("/api/v2/") && result.page === 2 && result.total < 15) advance(2);
      if (dailyPath() && link.split("?")[0] === dailyPath()) return "HTTP " + result.status + "\n" +
        (result.format === "text/csv" ? result.data : JSON.stringify(result.data, null, 2));
      return "HTTP 200\n" + JSON.stringify(result, null, 2);
    }
    if (command === "git status") return statusText(snapshot);
    if (command === "git diff" || command === "git diff --cached") {
      const cached = command.endsWith("--cached");
      const before = cached ? head() : index();
      const after = cached ? index() : snapshot;
      return changes(before, after).map((file) => diff(file, before[file], after[file])).join("\n\n") || "无差异";
    }
    throw Error("此沙盒未实现该命令。可查看工单下方的命令清单。");
  }

  // Bounded line diff. Very large rewrites fall back to a full replacement.
  function diff(file, previous, next) {
    const a = (previous ?? "").split("\n"), b = (next ?? "").split("\n");
    const lines = ["--- a/" + file, "+++ b/" + file];
    if ((a.length + 1) * (b.length + 1) > 90000) {
      return [...lines, ...a.map((line) => "-" + line), ...b.map((line) => "+" + line)].join("\n");
    }
    const lengths = Array.from({ length: a.length + 1 }, () => new Uint16Array(b.length + 1));
    for (let i = a.length - 1; i >= 0; i--) {
      for (let j = b.length - 1; j >= 0; j--) {
        lengths[i][j] = a[i] === b[j] ? 1 + lengths[i + 1][j + 1] : Math.max(lengths[i + 1][j], lengths[i][j + 1]);
      }
    }
    let i = 0, j = 0;
    while (i < a.length || j < b.length) {
      if (i < a.length && j < b.length && a[i] === b[j]) { lines.push(" " + a[i++]); j++; }
      else if (i < a.length && (j === b.length || lengths[i + 1][j] >= lengths[i][j + 1])) lines.push("-" + a[i++]);
      else lines.push("+" + b[j++]);
    }
    return lines.join("\n");
  }
  function renderReview() {
    const staged = index();
    const body = $("changes");
    body.replaceChildren();
    for (const [title, before, after] of [["工作区 · 已保存", staged, state.saved], ["暂存区", head(), staged]]) {
      body.append(node("h4", title));
      const files = changes(before, after);
      if (!files.length) body.append(node("p", "无差异"));
      for (const file of files) {
        const details = node("details");
        details.append(node("summary", file));
        const comparison = node("pre");
        for (const line of diff(file, before[file], after[file]).split("\n")) {
          const row = node("span", line + "\n");
          row.className = line.startsWith("+") ? "order-add" : line.startsWith("-") ? "order-remove" : "";
          comparison.append(row);
        }
        details.append(comparison);
        const inIndex = after === staged;
        body.append(details);
        if (state.ops && (file.startsWith("tmp/") || (!inIndex && !Object.hasOwn(state.saved, file)))) continue;
        body.append(button((inIndex ? "撤销暂存 " : "暂存 ") + file, () => {
          if (inIndex) delete state.staged[file];
          else state.staged[file] = state.saved[file];
          persist();
          renderReview();
          body.querySelector("button")?.focus();
        }));
      }
    }
    $("review-form").hidden = Boolean(state.review);
  }
  function reviewOperations(message) {
    const current = levels[id];
    const feedback = $("review-feedback");
    const issue = OpsShell.evidence(opsContext());
    if (issue) { feedback.textContent = issue; return; }
    const staged = changes(head(), index());
    if (staged.some((file) => !current.allowed.includes(file)) || state.ops.git && staged.length) {
      feedback.textContent = "请撤销无关或尚未提交的暂存改动。";
      return;
    }
    if (id.startsWith("ci-")) {
      const changed = changes(head(), state.saved).filter((file) => current.allowed.includes(file));
      if (changed.some((file) => dirty(file) || state.saved[file] !== index()[file])) {
        feedback.textContent = "请暂存本次已验证的工作流或依赖改动。";
        return;
      }
      state.commit = index();
      state.staged = {};
    }
    state.review = { message, evidence: current.evidence };
    feedback.textContent = "评审通过 · " + message + "\n" + current.evidence;
    renderGuide();
    renderReview();
    persist();
  }

  async function review(event) {
    event.preventDefault();
    const message = $("message").value.trim();
    if (!message || working) return;
    if (state.ops) {
      reviewOperations(message);
      return;
    }
    working = true;
    const active = state;
    const feedback = $("review-feedback");
    const snapshot = index();
    const level = id;
    feedback.textContent = "评审正在验证暂存区与已保存项目…";
    try {
      const files = changes(head(), snapshot);
      const wrong = files.filter((file) => !levels[level].allowed.includes(file));
      if (!files.length) throw Error("暂存区没有待提交改动。");
      if (wrong.length) throw Error("先撤销无关暂存 · " + wrong.join(", "));
      const required = levels[level].required ?? (level === "orders" ? ["tests/orders.test.js", "docs/orders.md"] : levels[level].allowed);
      const missing = required.filter((file) => snapshot[file] === baseline()[file]);
      const stale = levels[level].allowed.filter((file) => dirty(file) || state.saved[file] !== snapshot[file]);
      if (stale.length) throw Error("本次改动需要保存并暂存最新版本 · " + stale.join(", "));
      if (missing.length) throw Error("缺少本次应提交的文件 · " + missing.join(", "));
      const [tests, docs] = await Promise.all([
        execute(snapshot, { type: "tests" }, level),
        levels[level].daily ? [] : execute(snapshot, { type: "docs", ...OrdersMarkdown.inspect(level, snapshot, { legacyRequest: activeVariant(level)?.legacyRequest }) }, level),
      ]);
      if (state !== active) return;
      if (changes(snapshot, index()).length) throw Error("暂存区已变更，请重新提交评审。");
      const failures = [...tests.results, ...docs].filter((item) => !item.ok);
      if (failures.length) throw Error(reportText(failures));
      if (level === "orders") {
        const baselineRun = await OrdersRuntime({ ...baseline(), "tests/orders.test.js": snapshot["tests/orders.test.js"] }, {
          type: "tests", expectedRows: activeExpectedRows(),
        });
        const regression = baselineRun.results.some((item) => item.name.startsWith("项目用例") && !item.ok);
        if (!regression) throw Error("新增项目用例应在旧版重现问题，并在当前版本通过。");
      }
      if (state !== active) return;
      if (changes(snapshot, index()).length || levels[level].allowed.some((file) => dirty(file) || state.saved[file] !== snapshot[file])) {
        throw Error("评审期间文件有变更，请重新提交当前版本。");
      }
      const skills = {
        orders: ["grep-content", "save-control", "git-diff", "go-definition"],
        docs: ["grep-content", "native-visual-line", "copy-code", "git-diff"],
        csv: ["go-definition", "signature-normal", "terminal-hide", "git-diff"],
        notes: ["vertical-split", "save-control", "terminal-hide", "git-diff"],
        timeout: ["go-definition", "terminal-hide", "git-diff"],
        component: ["go-references", "vertical-split", "git-diff"],
        handoff: ["git-diff", "grep-content", "terminal-hide"],
      };
      PracticeReview.record(level, skills[level], Object.values(state.hints).reduce((total, count) => total + count, 0));
      state.commit = snapshot;
      state.staged = {};
      state.review = { message, evidence: tests.results.length + " 条行为与回归" + (docs.length ? "、" + docs.length + " 条文档检查" : "") + "通过。已提交 " + files.length + " 个文件。" };
      feedback.textContent = "评审通过 · " + message + "\n" + state.review.evidence;
      renderGuide();
      renderReview();
      persist();
    } catch (error) {
      if (state === active) feedback.textContent = error.message;
    } finally { working = false; }
  }

  // Resolve exported members and destructured imports in the fixture's module convention.
  function symbolLocations(symbol, definitionsOnly) {
    if (!/^[A-Za-z_$][\w$]*$/.test(symbol)) return [];
    const sources = Object.keys(state.saved).filter((file) => file.startsWith("src/"));
    const escaped = symbol.replaceAll("$", "\\$");
    const exported = new RegExp("^(?:\\s*)exports\\." + escaped + "\\s*=");
    const definitions = [];
    for (const name of sources) {
      const lines = version(name).split("\n");
      const line = lines.findIndex((text) => exported.test(text));
      if (line !== -1) definitions.push({ name, line, text: lines[line] });
    }
    const currentSource = version(state.file);
    const dependency = (text, file) => {
      const declaration = /^\s*(?:const|let|var)\s+\{([^}]+)\}\s*=\s*require\(\s*(["'])([^"']+)\2/.exec(text);
      if (!declaration || !declaration[1].split(",").some((member) => member.trim() === symbol)) return null;
      try {
        return new URL(declaration[3], "https://order-desk.invalid/" + file).pathname.slice(1);
      } catch { return null; }
    };
    const importedFrom = currentSource.split("\n").map((text) => dependency(text, state.file)).find(Boolean);
    const hits = importedFrom ? definitions.filter(({ name }) => name === importedFrom) : definitions;
    if (definitionsOnly) return hits;
    const targets = new Set(hits.map(({ name }) => name));
    const references = [...hits];
    const call = new RegExp("(^|[^\\w$.])" + escaped + "\\s*\\(");
    for (const name of sources) {
      const lines = version(name).split("\n");
      const importLine = lines.findIndex((text) => targets.has(dependency(text, name)));
      if (importLine === -1) continue;
      lines.forEach((text, line) => {
        if (line !== importLine && call.test(text) && !/^\s*\/\//.test(text)) references.push({ name, line, text });
      });
    }
    return references;
  }
  function jump(name, line) {
    jumps.push({ name: state.file, offset: editor.selectionStart });
    if ($("search-panel").open) $("search-panel").close();
    openFile(name, line);
  }
  function selectedSymbol() {
    const selected = editor.value.slice(editor.selectionStart, editor.selectionEnd).trim();
    if (/^[\w$]+$/.test(selected)) return selected;
    const before = editor.value.slice(0, editor.selectionStart).match(/[\w$]*$/)[0];
    return before + editor.value.slice(editor.selectionStart).match(/^[\w$]*/)[0];
  }
  function showSearch(kind, value = "") {
    searchMode = kind;
    $("search-heading").textContent = { file: "按文件名查找", text: "搜索项目内容", ref: "符号定义与引用", local: "文件内查找 · " + state.file }[kind];
    $("search").value = value;
    renderSearch();
    showDialog($("search-panel"), $("search"));
  }
  function renderSearch() {
    const text = $("search").value.trim();
    if (searchMode !== "local") recentSearch = { kind: searchMode, text };
    const hits = [];
    if (searchMode === "ref") hits.push(...symbolLocations(text, false));
    else if (searchMode === "local") {
      if (text) version(state.file).split("\n").forEach((source, line) => {
        if (source.toLowerCase().includes(text.toLowerCase())) hits.push({ name: state.file, line, text: source.trim() });
      });
    } else for (const name of Object.keys(state.saved)) {
      if (searchMode === "file" && name.toLowerCase().includes(text.toLowerCase())) hits.push({ name, line: null });
      if (searchMode === "text" && text) version(name).split("\n").forEach((source, line) => {
        if (source.toLowerCase().includes(text.toLowerCase())) hits.push({ name, line, text: source.trim() });
      });
    }
    $("search-results").replaceChildren(...hits.slice(0, 100).map(({ name, line, text: source }) =>
      button(name + (line === null ? "" : ":" + (line + 1) + " · " + source), () => jump(name, line))));
    if (!hits.length) $("search-results").append(node("p", text ? "没有结果" : "输入要查找的内容"));
  }
  function docs(file = state.file, anchor = "") {
    if (!file.endsWith(".md")) { notice("当前缓冲区不是 Markdown。"); return; }
    OrdersMarkdown.render(file, state.saved, $("doc-body"), (target) => {
      if (target.route) {
        $("doc-panel").close();
        navigate(target.route);
        $("url").focus();
      } else docs(target.file, target.id);
    }, anchor);
    showDialog($("doc-panel"), $("doc-panel").querySelector("button"));
  }
  async function copyPosition(block = false) {
    const first = editor.value.slice(0, editor.selectionStart).split("\n").length;
    const last = editor.value.slice(0, editor.selectionEnd).split("\n").length;
    const path = state.file + "#L" + first;
    const fence = String.fromCharCode(96).repeat(3);
    const text = block ? fence + state.file.split(".").at(-1) + ' filename="' + state.file + '" line=' + first + "\n"
      + editor.value.split("\n").slice(first - 1, last).join("\n") + "\n" + fence : path;
    try { await navigator.clipboard.writeText(text); notice("已复制 " + path); }
    catch { notice(path + " · 可手动复制"); }
    if ($("message").value === "") $("message").value = path + " ";
  }

  const actions = {
    ";f": () => showSearch("file"), ";r": () => showSearch("text"),
    ";;": () => recentSearch ? showSearch(recentSearch.kind, recentSearch.text) : notice("还没有项目搜索。"),
    ";e": terminal,
    ";g": openReview, " dv": openReview, " w": save, " yf": () => copyPosition(),
    " cr": renameComponent,
    " cc": () => mode === "可视行" ? copyPosition(true) : notice("先用 V 选择整行。"),
    sv: split, sh: () => editor.focus(),
    sl: () => $("second").hidden ? notice("先用 sv 打开分屏。") : $("compare-code").focus(),
    K: () => describeSymbol(false), gK: () => describeSymbol(true),
    gd: () => {
      const definition = symbolLocations(selectedSymbol(), true)[0];
      if (definition) jump(definition.name, definition.line);
      else notice("光标处没有可解析的项目导出符号。");
    },
    gr: () => showSearch("ref", selectedSymbol()),
  };
  function renameComponent() {
    const name = selectedSymbol();
    const related = symbolLocations(name, false);
    if (id !== "component" || !related.some(({ name: file }) => file === "src/components/order-rows.js")) {
      notice("请在组件关把光标放在共享组件的导出或调用上。");
      return;
    }
    const paths = [...new Set(related.map(({ name }) => name))];
    const input = $("rename-name");
    const status = $("rename-status");
    status.textContent = paths.join(" · ");
    input.value = name;
    $("rename-form").onsubmit = (event) => {
      event.preventDefault();
      const next = input.value.trim();
      if (!/^[A-Za-z_$][\w$]*$/.test(next) || next === name) {
        status.textContent = "请输入不同的 JavaScript 标识符。";
        return;
      }
      const tokens = /\/\/[^\n]*|\/\*[\s\S]*?\*\/|(["'\x60])(?:\\.|(?!\1)[^\\])*\1|[A-Za-z_$][\w$]*/g;
      if (paths.some((path) => (version(path).match(tokens) || []).includes(next))) {
        status.textContent = "新符号名已出现在引用文件中。";
        return;
      }
      for (const path of paths) {
        const old = version(path);
        (undo[path] ??= []).push({ text: old, start: 0 });
        state.buffers[path] = old.replace(tokens, (token) => token === name ? next : token);
      }
      $("rename-panel").close();
      openFile(state.file);
      notice("已重命名 " + paths.length + " 个缓冲区中的组件标识符。请逐个保存；文件路径未变。");
    };
    showDialog($("rename-panel"), input);
    input.select();
  }

  function describeSymbol(signatureOnly) {
    const symbol = selectedSymbol();
    const definition = symbolLocations(symbol, true)[0];
    if (!definition) { notice("光标处没有可解析的项目符号。"); return; }
    const lines = version(definition.name).split("\n");
    const info = makeSymbolInfo(lines, definition.line, signatureOnly);
    $("search-heading").textContent = signatureOnly ? "函数签名" : "符号文档";
    $("search").value = symbol;
    $("search-results").replaceChildren(node("pre", info), button("打开定义 " + definition.name, () => jump(definition.name, definition.line)));
    showDialog($("search-panel"), $("search"));
  }
  function makeSymbolInfo(lines, line, signatureOnly) {
    const comment = [];
    for (let index = line - 1; /^\s*\/\//.test(lines[index] || ""); index--) comment.unshift(lines[index]);
    return [...(signatureOnly ? [] : comment), lines[line].split("=>")[0].trim()].join("\n");
  }
  function openReview() {
    renderReview();
    showDialog($("review-panel"), $("review-panel").querySelector("button"));
  }
  function lineSelect() {
    const lines = editor.value.split("\n");
    const low = Math.min(mark, visualLine);
    const high = Math.max(mark, visualLine);
    const start = lines.slice(0, low).reduce((total, line) => total + line.length + 1, 0);
    const end = lines.slice(low, high + 1).join("\n").length + start;
    editor.setSelectionRange(start, end);
  }
  editor.addEventListener("beforeinput", remember);
  editor.addEventListener("input", updateBuffer);
  editor.addEventListener("keydown", (event) => {
    if (event.isComposing) return;
    const k = event.key;
    function handle(action) { event.preventDefault(); action(); }
    if (event.ctrlKey && !event.metaKey && !event.altKey) {
      if (k.toLowerCase() === "s") handle(save);
      else if (k === "/" || k === "_") handle(terminal);
      else if (k.toLowerCase() === "c" && mode !== "普通") handle(() => setMode("普通"));
      else if (k === "o" && mode !== "插入") handle(() => {
        const previous = jumps.pop();
        if (!previous) { notice("没有上一处跳转。"); return; }
        openFile(previous.name);
        editor.setSelectionRange(previous.offset, previous.offset);
      });
      return;
    }
    if (event.metaKey || event.altKey) return;
    if (k === "Escape") { handle(() => setMode("普通")); return; }
    if (mode === "插入") return;
    if (k === ":" && !strokes) { handle(openEx); return; }
    if (k === "/" && !strokes) { handle(() => showSearch("local")); return; }
    if (k === "i" && !strokes) { handle(() => setMode("插入")); return; }
    if (k === "u" && !strokes) { handle(undoEdit); return; }
    if (k === "V" && !strokes) {
      handle(() => {
        mark = editor.value.slice(0, editor.selectionStart).split("\n").length - 1;
        visualLine = mark;
        setMode("可视行");
        lineSelect();
      });
      return;
    }
    if (mode === "可视行" && !strokes && ["j", "k", "ArrowDown", "ArrowUp"].includes(k)) {
      handle(() => {
        const direction = k === "j" || k === "ArrowDown" ? 1 : -1;
        visualLine = Math.max(0, Math.min(editor.value.split("\n").length - 1, visualLine + direction));
        lineSelect();
      });
      return;
    }
    if (k.length !== 1) { strokes = ""; return; }
    if (!strokes && !Object.keys(actions).some((sequence) => sequence.startsWith(k))) return;
    handle(() => {
      strokes += k;
      if (Object.hasOwn(actions, strokes)) {
        const action = actions[strokes];
        strokes = "";
        action();
      } else if (!Object.keys(actions).some((sequence) => sequence.startsWith(strokes))) {
        notice("当前模式下未实现按键 " + strokes.trim());
        strokes = "";
      }
    });
  });
  $("compare-code").addEventListener("keydown", (event) => {
    if (event.key === "Escape" || (event.key === "h" && $("compare-code").dataset.key === "s")) editor.focus();
    $("compare-code").dataset.key = event.key;
  });
  function switchLevel(level) {
    if (!level || level === id) return;
    const page = new URL(location.href);
    page.searchParams.set("level", level);
    page.hash = "";
    try { history.replaceState(null, "", page); }
    catch { if (location.hash) location.hash = ""; }
    enter(level);
  }
  for (const tab of document.querySelectorAll("[data-order-level]")) {
    tab.addEventListener("click", () => switchLevel(tab.dataset.orderLevel));
  }
  $("daily-select").append(...Object.entries(OrdersDaily.specs).map(([key, spec]) => new Option(spec.title, key)));
  $("daily-select").onchange = () => switchLevel($("daily-select").value);
  const operationGroups = new Map();
  for (const [level, { group, variant }] of Object.entries(OrdersOps.specs)) {
    if (!operationGroups.has(group)) {
      const optgroup = node("optgroup");
      optgroup.label = group;
      operationGroups.set(group, optgroup);
    }
    operationGroups.get(group).append(new Option(group + " · " + variant, level));
  }
  $("ops-select").append(...operationGroups.values());
  $("ops-select").onchange = () => switchLevel($("ops-select").value);
  $("ops-probe").onclick = () => run(id.startsWith("ci-") ? "ci run" : "curl " + levels[id].route);
  function openEx() {
    $("ex-input").value = "";
    $("ex-status").textContent = "";
    showDialog($("ex-panel"), $("ex-input"));
  }
  $("ex").onclick = openEx;
  function runLocalEx(raw) {
    const command = raw.trim().replace(/^:/, "");
    if (command === "w" || command === "write") return { save: true };
    if (command === "q" || command === "quit") {
      if (!$("second").hidden) { $("second").hidden = true; return { output: "已关闭右侧参考分屏。" }; }
      return { output: "主工作区已打开，可从左侧文件树切换文件。" };
    }
    const openMatch = /^e(?:dit)?\s+(\S+)$/.exec(command);
    if (openMatch) {
      const file = openMatch[1].replace(/^(\.\/|\/order-desk\/|\/)/, "");
      if (!Object.hasOwn(state.saved, file)) throw Error("找不到项目文件 " + openMatch[1]);
      return { open: file, output: "已打开 " + file };
    }
    const grepMatch = /^g\/([^/]+)\/p$/.exec(command);
    if (grepMatch) return { search: grepMatch[1] };
    throw Error("本关支持 :w、:e <文件>、:q、:g/<关键词>/p");
  }
  $("ex-form").onsubmit = (event) => {
    event.preventDefault();
    try {
      const result = state.ops ? OpsShell.ex(opsContext(), $("ex-input").value, editor.value) : runLocalEx($("ex-input").value);
      $("ex-panel").close();
      if (result.save) save();
      else if (result.search) showSearch("text", result.search);
      else {
        if (result.open) openFile(result.open);
        renderTree();
        syncCompare();
        if (state.ops) refreshOps();
        showPreview(state.route);
        notice(result.output);
      }
    } catch (error) {
      $("ex-status").textContent = error.message;
    }
  };
  $("pick").onclick = () => showSearch("file");
  $("grep").onclick = () => showSearch("text");
  $("split").onclick = split;
  $("compare").onchange = renderCompare;
  $("terminal").onclick = terminal;
  $("diff").onclick = openReview;
  $("edit").onclick = () => { setMode(mode === "插入" ? "普通" : "插入"); editor.focus(); };
  $("save").onclick = save;
  $("undo").onclick = undoEdit;
  $("location").onclick = () => copyPosition();
  $("render-doc").onclick = () => docs();
  $("open-orders").onclick = () => navigate("/orders");
  $("open-customers").onclick = () => navigate("/customers");
  function probePreview(path) {
    state.ops.visited = true;
    OpsShell.checkEndpoint(opsContext(), path);
    refreshOps();
  }
  $("refresh").onclick = () => {
    if (operationalRoute(state.route)) probePreview(state.route);
    showPreview(state.route);
  };
  $("url-form").onsubmit = (event) => { event.preventDefault(); navigate($("url").value); };
  $("shell").onsubmit = (event) => { event.preventDefault(); run($("command").value); };
  $("review-form").onsubmit = review;
  $("search").oninput = renderSearch;
  $("search").onkeydown = (event) => {
    if (event.key === "Enter") { event.preventDefault(); $("search-results").querySelector("button")?.click(); }
  };
  $("terminal-panel").onkeydown = (event) => {
    if (event.ctrlKey && (event.key === "/" || event.key === "_")) { event.preventDefault(); terminal(); }
  };
  $("hint").onclick = () => {
    state.hints[state.guide] = (state.hints[state.guide] || 0) + 1;
    renderGuide();
    persist();
    if ($("hint").hidden) {
      $("task").setAttribute("tabindex", "-1");
      $("task").focus();
    }
  };
  $("guide-next").onclick = () => advance(1);
  function confirmRestore(action) {
    if (action === "checkpoint" && !state.checkpoint) return;
    const dialog = $("reset-panel");
    const variants = levels[id].variants;
    const nextVariant = action === "variant" && variants?.length ? ((state.variant || 0) + 1) % variants.length : 0;
    $("reset-heading").textContent = action === "variant" ? "切换重玩变体"
      : action === "restart" ? "重开当前工单" : "恢复检查点";
    $("reset-detail").textContent = action === "variant"
      ? "将重置本关进度并切换到「" + variants[nextVariant].label + "」。"
      : action === "restart" ? "当前工单会回到默认初始文件和进度。"
        : "恢复记录的文件与暂存状态，清除这之后的缓冲区改动。";
    $("reset-confirm").textContent = action === "variant" ? "切换变体"
      : action === "restart" ? "确认重开" : "确认恢复";
    $("reset-confirm").onclick = () => {
      dialog.close();
      if (action === "variant") progress[id] = initial(id, nextVariant);
      else if (action === "restart") progress[id] = initial(id, 0);
      else Object.assign(state, structuredClone(state.checkpoint), { buffers: {}, review: null });
      if (location.hash) location.hash = "";
      enter(id);
      notice(action === "variant" ? "已切换到变体：" + variants[nextVariant].label
        : action === "restart" ? "已恢复初始项目。" : "已恢复检查点。");
    };
    showDialog(dialog, dialog.querySelector("[data-close-order-dialog]"));
  }
  $("checkpoint").onclick = () => confirmRestore("checkpoint");
  $("reset").onclick = () => confirmRestore("restart");
  $("variant").onclick = () => confirmRestore("variant");
  for (const control of document.querySelectorAll("[data-close-order-dialog]")) control.onclick = () => control.closest("dialog").close();
  for (const control of document.querySelectorAll("[data-order-command]")) control.onclick = () => run(control.dataset.orderCommand);
  window.addEventListener("hashchange", () => {
    const route = sharedRoute();
    if (route && route !== state.route) showPreview(route);
  });
  enter(id);
})();

