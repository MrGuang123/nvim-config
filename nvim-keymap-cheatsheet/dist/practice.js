(() => {
  "use strict";

  const byId = (id) => document.getElementById(id);
  const make = (tag, text, className) => {
    const node = document.createElement(tag);
    if (text) node.textContent = text;
    if (className) node.className = className;
    return node;
  };
  const readableKey = (key) => key === " " ? "空格" : key;
  const readableKeys = (keys) => keys.map(readableKey).join(" ");
  const shortcutKey = (event) => {
    if (event.isComposing || event.metaKey || event.altKey) return null;
    if (event.ctrlKey) {
      if (event.key === " " || event.code === "Space") return "Ctrl+Space";
      if (event.key === "/" || event.key === "_") return "Ctrl+/";
      if (event.key === "\\") return "Ctrl+\\";
      if (event.key.length === 1) return "Ctrl+" + event.key.toLowerCase();
      return null;
    }
    if (event.key === "Tab") return event.shiftKey ? "Shift+Tab" : "Tab";
    if (event.key === "ArrowUp") return "Up";
    if (event.key === "ArrowLeft") return "Left";
    if (event.key === "ArrowRight") return "Right";
    if (event.key === "ArrowDown") return "Down";
    if (event.key === " ") return " ";
    return event.key.length === 1 ? event.key : null;
  };

  const policyFile = "src/session/recovery-policy.ts";
  const traceFile = "src/trace.ts";
  const consumers = {
    foreground: "src/pages/workspace.ts",
    background: "src/jobs/renew-session.ts",
  };
  function refresh(session) {
    if (session.expired) return { status: 401, code: "TOKEN_EXPIRED" };
    if (session.busy) return { status: 503, code: "UPSTREAM_BUSY" };
    return { status: 200, code: "REFRESHED" };
  }
  function recoverSession(request, policy) {
    const response = refresh(request.session);
    return { ...response, decision: policy[response.code] ?? "continue" };
  }
  const fixtures = Object.keys(consumers).flatMap((entry, index) => [
    { id: "REQ-" + (2041 + index * 2), entry, session: { expired: true }, expected: "reauth" },
    { id: "REQ-" + (2042 + index * 2), entry, session: { busy: true }, expected: "retry" },
  ]);
  const files = {
    "README.md": [
      "# INC-204 · 会话刷新事故",
      "",
      "复现：打开闲置一晚的页面，刷新请求持续重试。",
      "GET /workspace 正常；请求卡在会话恢复流程。",
      "",
      "POST /api/session/refresh",
      ...fixtures.map(({ id, entry, session }) => id + " · " + entry + " · " + refresh(session).status + " " + refresh(session).code),
      "在终端执行 replay REQ-2041，或 trace REQ-2041 查看调用链。",
      "",
      "对照：服务暂忙（503 UPSTREAM_BUSY）仍应自动重试。",
      "回归命令：npm test",
    ],
    "src/routes/session.ts": ("export " + refresh.toString()).split("\n"),
    "src/session/recovery.ts": [
      'import { refresh } from "../routes/session";',
      ...("export " + recoverSession.toString()).split("\n"),
    ],
    ...Object.fromEntries(Object.entries(consumers).map(([entry, file]) => [file, [
      'import { recoverSession } from "../session/recovery";',
      'import { ' + entry + ' } from "../session/recovery-policy";',
      'export const run = (request) => recoverSession(request, ' + entry + ');',
    ]])),
    [policyFile]: [
      "export const foreground = {",
      '  TOKEN_EXPIRED: "retry",',
      '  UPSTREAM_BUSY: "retry",',
      "};",
      "",
      "export const background = {",
      '  TOKEN_EXPIRED: "retry",',
      '  UPSTREAM_BUSY: "retry",',
      "};",
    ],
    "tests/session-recovery.spec.ts": [
      "// Two entry points use the session recovery policy.",
      ...fixtures.map(({ id, entry, expected }) => 'check("' + id + '", ' + entry + ', "' + expected + '");'),
    ],
    "docs/session.md": [
      "# Session contract",
      "401 TOKEN_EXPIRED: 会话已失效，要求用户重新登录。",
      "503 UPSTREAM_BUSY: 暂时不可用，退避后可以重试。",
    ],
    [traceFile]: ["export const debug = true;"],
  };

  const steps = [
    {
      title: "追踪故障",
      task: "根据请求记录和回归结果，找到决定下一步动作的代码。",
      hint: "用 replay REQ-2041 重放请求，trace REQ-2041 查看入口、路由和策略，再用 ;r 搜索 recoverSession 对照调用方。",
      action: "重放 REQ-2041，顺着入口找到决定重试还是重新登录的策略文件。",
      snippets: [
        { file: "终端", line: 1, text: "replay REQ-2041\ntrace REQ-2041" },
      ],
      tip: "普通模式按 ;r，搜索 recoverSession，对照调用方和 src/session/recovery-policy.ts。",
      done: "终端能看到这次请求的入口，并且已经打开策略文件。两处 TOKEN_EXPIRED 目前都是 retry。",
    },
    {
      title: "控制修改范围",
      task: "让已过期的会话进入重新登录，同时保留服务暂忙时的重试。",
      hint: '用 /TOKEN_EXPIRED 定位，ci" 改引号内的动作，退出插入后用 n. 重复。要批量改，可以先用 :g/TOKEN_EXPIRED/p 看命中范围，再执行 :g/TOKEN_EXPIRED/s/retry/reauth/。用 u 撤销误改，改完记得保存。',
      action: "把 foreground 和 background 里的 TOKEN_EXPIRED 从 retry 改成 reauth。UPSTREAM_BUSY 保持 retry。",
      snippets: [
        {
          file: "src/session/recovery-policy.ts",
          line: 2,
          note: "两处 TOKEN_EXPIRED 改成 reauth，两处 UPSTREAM_BUSY 不要动",
          text: [
            "export const foreground = {",
            '  TOKEN_EXPIRED: "reauth",',
            '  UPSTREAM_BUSY: "retry",',
            "};",
            "",
            "export const background = {",
            '  TOKEN_EXPIRED: "reauth",',
            '  UPSTREAM_BUSY: "retry",',
            "};",
          ].join("\n"),
        },
        { file: "命令行", line: 1, note: "只改 TOKEN_EXPIRED 那两行，不要用 :%s 把所有 retry 一起换掉", text: ":g/TOKEN_EXPIRED/s/retry/reauth/\n:w" },
      ],
      tip: '按 /TOKEN_EXPIRED 定位，ci" 改引号里的词，Esc 后按 n. 再改下一处。也可以先 :g/TOKEN_EXPIRED/p 看命中，再执行 :g/TOKEN_EXPIRED/s/retry/reauth/。改错按 u。插入模式按 Ctrl+s 保存并回到普通模式。',
      done: "两处 TOKEN_EXPIRED 都是 reauth，两处 UPSTREAM_BUSY 仍是 retry，文件状态是已保存。",
    },
    {
      title: "验证回归",
      task: "验证前台和后台的会话恢复，以及 503 的重试行为。",
      hint: "保存后用 Ctrl+/ 打开终端，运行 npm test。对照失败用例中的预期动作和实际动作。",
      action: "保存后跑回归，确认过期会话改为重新登录，服务暂忙仍然重试。",
      snippets: [
        { file: "终端", line: 1, text: "npm test" },
      ],
      tip: "Ctrl+/ 打开或收起终端。测试失败时回到策略文件，用 / 和 n 核对是不是把 UPSTREAM_BUSY 也改掉了。",
      done: "npm test 通过。401 要求重新登录，503 仍然可以重试。",
    },
    {
      title: "审查变更",
      task: "检查工作区的每份改动，判断哪些属于这次事故。",
      hint: "按空格 d v，查看列表中两份文件的差异。可以用 j/k 切换。终端里也可以执行 git diff。",
      action: "看清工作区里的两份差异：策略修复属于这次事故，src/trace.ts 的调试开关不属于。",
      snippets: [
        { file: "终端", line: 1, text: "git diff" },
      ],
      tip: "普通模式按 空格 d v。j / k 切换文件。终端里也可以执行 git diff。",
      done: "差异列表里能看到 src/session/recovery-policy.ts 和 src/trace.ts，并且两份都已经看过。",
    },
    {
      title: "创建提交",
      task: "只暂存本次修复，并为它创建一个提交。",
      hint: "按 ;g 打开模拟 Lazygit。用 j/k 选择文件，空格切换暂存，c 输入提交说明，回车提交。",
      action: "只暂存策略文件并提交。src/trace.ts 留在工作区。",
      snippets: [
        {
          file: "Lazygit",
          line: 1,
          text: ";g\nj / k 选中 src/session/recovery-policy.ts\n空格 暂存\nc\n填写提交说明后回车\n不要暂存 src/trace.ts",
        },
      ],
      tip: "按 ;g 打开 Lazygit。j / k 选择文件，空格切换暂存，c 写提交说明，回车提交。",
      done: "提交完成。401 走重新登录，503 仍可重试。src/trace.ts 还在工作区。",
    },
  ];

  const screen = byId("game-screen");
  const panelContent = byId("panel-content");
  const commandBar = byId("editor-command");
  const commandInput = byId("editor-command-input");
  let game;
  const incidentKey = "nvim-ytg-incident-2";
  function loadIncident() {
    try {
      const value = JSON.parse(localStorage.getItem(incidentKey) || "null");
      if (!value || !Object.hasOwn(files, value.file)) return null;
      if (![value.policy, value.saved].every((lines) => Array.isArray(lines) && lines.length === files[policyFile].length
        && lines.every((line) => typeof line === "string"))) return null;
      return value;
    } catch { return null; }
  }
  function saveIncident() {
    const { file, row, col, policy, saved, investigated, tested, reviewed, staged, commit, terminal, hintCount } = game;
    try { localStorage.setItem(incidentKey, JSON.stringify({
      file, row, col, policy, saved, investigated, tested, commit, hintCount,
      reviewed: [...reviewed], staged: [...staged], terminal: terminal.slice(-90),
    })); } catch { /* session only */ }
  }

  function resetGame(focus = false, snapshot = null) {
    game = {
      file: "README.md", policy: [...files[policyFile]], saved: [...files[policyFile]],
      row: 0, col: 0, mode: "普通", keys: [], lastKeys: "", panel: "",
      investigated: false, tested: false, reviewed: new Set(), staged: new Set(), commit: "",
      terminal: [], hintCount: 0, selection: 0, lastEdit: null, insertion: null, notice: "",
      prompt: "", search: null, undo: [],
    };
    if (snapshot) {
      Object.assign(game, snapshot, { reviewed: new Set(snapshot.reviewed), staged: new Set(snapshot.staged) });
    }
    commandBar.hidden = true;
    setMissionHint(false);
    closePanel(focus);
  }

  function missionStep() {
    if (game.commit) return steps.length;
    if (!recoveryChecks(game.saved).every((check) => check.ok)) return game.investigated ? 1 : 0;
    if (!game.tested) return 2;
    if (changedFiles().some((file) => !game.reviewed.has(file))) return 3;
    return 4;
  }

  const dirty = () => game.policy.join("\n") !== game.saved.join("\n");
  const linesInEditor = () => game.file === policyFile ? game.policy : files[game.file];
  const isWord = (char = "") => /[A-Za-z0-9_]/.test(char);
  const literalPattern = (text, global = true) => new RegExp(
    text.replace(/[.*+?^{}()|[\]\\$]/g, "\\$&"),
    (global ? "g" : "") + (/[A-Z]/.test(text) ? "" : "i"),
  );

  function drawLine(line, cursor, pattern) {
    const content = make("code");
    const appendRange = (node, start, end) => {
      if (cursor >= start && cursor < end) {
        node.append(line.slice(start, cursor), make("span", line[cursor], "cursor"), line.slice(cursor + 1, end));
      } else {
        node.append(line.slice(start, end));
      }
    };
    let offset = 0;
    if (pattern) {
      for (const match of line.matchAll(pattern)) {
        appendRange(content, offset, match.index);
        const highlight = make("mark", "", "search-match");
        offset = match.index + match[0].length;
        appendRange(highlight, match.index, offset);
        content.append(highlight);
      }
    }
    appendRange(content, offset, line.length);
    if (cursor === line.length) content.append(make("span", " ", "cursor"));
    return content;
  }

  function redrawEditor() {
    byId("file-name").textContent = game.file;
    const mode = byId("mode");
    mode.textContent = game.prompt ? "命令行" : game.panel === "终端" ? "终端" : game.mode;
    mode.dataset.mode = mode.textContent;
    const searching = game.prompt === "/" || game.prompt === "?";
    const text = searching ? commandInput.value || game.search?.text : game.search?.text;
    const pattern = text ? literalPattern(text) : null;
    byId("code").replaceChildren(...linesInEditor().map((line, index) => {
      const row = make("div", "", "code-row");
      row.classList.toggle("current", index === game.row);
      const cursor = index === game.row ? Math.min(game.col, line.length) : -1;
      const content = drawLine(line, cursor, pattern);
      row.append(make("span", String(index + 1), "gutter"), content);
      row.addEventListener("click", () => {
        if (game.panel || game.prompt || game.mode === "插入") return;
        game.row = index;
        game.col = Math.min(game.col, Math.max(0, line.length - 1));
        redrawEditor();
        screen.focus();
      });
      return row;
    }));
    byId("file-status").textContent = game.notice || (game.file === policyFile && dirty() ? "有未保存的改动" : "已保存");
    byId("game-keys").textContent = game.keys.length ? readableKeys(game.keys) + " …" : game.lastKeys;
  }

  async function copyGuideText(text, pre, button) {
    try {
      await navigator.clipboard.writeText(text);
      button.textContent = "已复制";
    } catch {
      const range = document.createRange();
      range.selectNodeContents(pre);
      getSelection().removeAllRanges();
      getSelection().addRange(range);
      button.textContent = "已选中";
    }
    setTimeout(() => { button.textContent = "复制"; }, 1600);
  }

  function guideElements(parts, onOpen) {
    const nodes = [make("p", "做什么", "guide-kicker"), make("p", parts.action || parts.task)];
    if (parts.snippets?.length) {
      const details = make("details", "", "guide-code");
      details.append(make("summary", "查看本步命令与代码"));
      details.addEventListener("toggle", () => { if (details.open) onOpen?.(); });
      for (const snippet of parts.snippets) {
        const block = make("div", "", "guide-snippet");
        block.append(make("p", snippet.file + (snippet.line ? ":" + snippet.line : "") + (snippet.note ? " · " + snippet.note : ""), "guide-file"));
        const pre = make("pre", snippet.text);
        const copy = make("button", "复制", "practice-button");
        copy.type = "button";
        copy.addEventListener("click", () => copyGuideText(snippet.text, pre, copy));
        block.append(pre, copy);
        details.append(block);
      }
      nodes.push(details);
    }
    nodes.push(make("p", "Neovim 省键", "guide-kicker"), make("p", parts.tip || parts.hint),
      make("p", "完成标志", "guide-kicker"), make("p", parts.done || parts.task));
    return nodes;
  }

  function redrawMission() {
    const current = missionStep();
    const list = byId("mission-steps");
    if (list.dataset.step !== String(current)) {
      list.dataset.step = current;
      list.replaceChildren(...steps.map((step, index) => {
        const item = make("li");
        if (current === index) item.setAttribute("aria-current", "step");
        item.classList.toggle("done", index < current);
        item.append(make("span", index < current ? "✓" : String(index + 1), "step-marker"), step.title);
        return item;
      }));
      setMissionHint(false);
    }
    byId("mission-hint-button").hidden = true;
    byId("mission-hint").hidden = true;
    byId("incident-review").hidden = !game.commit;
    const host = byId("current-task");
    if (game.commit) {
      if (host.dataset.step !== "done") {
        host.dataset.step = "done";
        host.textContent = "事故修复完成。401 触发重新登录，503 仍可重试。已提交「" + game.commit + "」，本地调试改动仍在工作区。";
      }
    } else if (host.dataset.step !== String(current) || !host.childElementCount) {
      host.dataset.step = String(current);
      host.replaceChildren(...guideElements(steps[current], () => {
        if (game.guideOpened?.[current]) return;
        game.guideOpened = Object.assign({}, game.guideOpened, { [current]: true });
        game.hintCount += 1;
        saveIncident();
      }));
    }
    redrawEditor();
    saveIncident();
  }

  function setMissionHint(expanded) {
    const hint = byId("mission-hint");
    hint.hidden = !expanded;
    hint.textContent = expanded ? steps[missionStep()]?.hint || "" : "";
    byId("mission-hint-button").setAttribute("aria-expanded", String(expanded));
    byId("mission-hint-button").textContent = expanded ? "收起提示" : "查看提示";
  }

  function closePanel(focus = true) {
    game.panel = "";
    byId("game-overlay").hidden = true;
    panelContent.replaceChildren();
    redrawMission();
    if (focus) screen.focus();
  }

  function showPanel(title) {
    game.panel = title;
    game.selection = 0;
    byId("panel-title").textContent = title;
    byId("game-overlay").hidden = false;
    panelContent.replaceChildren();
    redrawMission();
  }

  function listPanel(rows, list, onClick) {
    list.replaceChildren(...rows.map((row, index) => {
      const selected = index === game.selection;
      const button = make("button", row);
      button.type = "button";
      button.classList.toggle("selected", selected);
      button.setAttribute("aria-current", String(selected));
      button.addEventListener("click", () => onClick(index));
      return button;
    }));
  }

  function moveSelection(delta, length) {
    if (length) {
      game.selection = (game.selection + delta + length) % length;
    }
  }

  function openFile(file, row, col) {
    game.file = file;
    game.row = row;
    game.col = col;
    game.notice = "";
    closePanel();
  }

  function commandForm(label, placeholder, onSubmit) {
    const form = make("form");
    const input = make("input");
    input.autocomplete = "off";
    input.spellcheck = false;
    input.placeholder = placeholder;
    input.setAttribute("aria-label", label);
    form.append(input);
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      onSubmit(input.value.trim(), input);
    });
    return { form, input };
  }

  function openPicker(searchContent) {
    showPanel(searchContent ? "搜索文件内容" : "查找文件");
    let matches = [];
    const list = make("div", "", "game-list");
    const openResult = (index) => {
      const match = matches[index];
      if (match) openFile(match.file, match.row, match.col);
    };
    const { form, input } = commandForm("搜索关键词", searchContent ? "搜索内容" : "文件名", () => openResult(game.selection));
    const update = () => {
      const needle = input.value.trim();
      const pattern = literalPattern(needle, false);
      matches = Object.entries(files).flatMap(([file, baseLines]) => {
        if (!searchContent) return pattern.test(file) ? [{ file, row: 0, col: 0, label: file }] : [];
        if (!needle) return [];
        const lines = file === policyFile ? game.policy : baseLines;
        return lines.flatMap((line, row) => {
          const col = line.search(pattern);
          return col < 0 ? [] : [{ file, row, col, label: file + ":" + (row + 1) + " · " + line.trim() }];
        });
      });
      if (game.selection >= matches.length) game.selection = 0;
      const rows = matches.map((match) => match.label);
      listPanel(rows, list, openResult);
      if (!rows.length && needle) list.textContent = "没有匹配项";
    };
    input.addEventListener("input", () => { game.selection = 0; update(); });
    input.addEventListener("keydown", (event) => {
      if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
      event.preventDefault();
      moveSelection(event.key === "ArrowDown" ? 1 : -1, matches.length);
      update();
    });
    panelContent.append(form, list, make("p", "↑/↓ 选择 · Enter 打开 · Esc 返回", "panel-help"));
    update();
    input.focus();
  }

  function recoveryChecks(lines) {
    const policies = Object.create(null);
    let entry;
    for (const line of lines) {
      const declaration = line.match(/^export const (\w+) = \{$/);
      if (declaration) entry = policies[declaration[1]] = Object.create(null);
      if (line === "};") entry = undefined;
      const rule = line.match(/^\s*(\w+)\s*:\s*"([^"]*)",?\s*$/);
      if (entry && rule) entry[rule[1]] = rule[2];
    }
    return fixtures.map((request) => {
      const { status, code, decision } = recoverSession(request, policies[request.entry] || {});
      return { ...request, status, code, actual: decision, ok: decision === request.expected };
    });
  }

  function replay(command) {
    const [verb, id] = command.split(/\s+/);
    const result = recoveryChecks(game.saved).find((record) => record.id === id);
    if (!result) return "未知请求。可用 REQ-2041、REQ-2042、REQ-2043、REQ-2044。";
    game.investigated = true;
    const response = result.id + " · " + result.entry + " · HTTP " + result.status + " " + result.code + " → " + result.actual;
    if (verb === "replay") return response;
    return [consumers[result.entry] + " → src/session/recovery.ts",
      "src/routes/session.ts → HTTP " + result.status,
      policyFile + " → " + result.entry + "[" + result.code + "]", response].join("\n");
  }

  function openTerminal() {
    showPanel("终端");
    const output = make("pre", game.terminal.join("\n"), "terminal-log");
    const { form, input } = commandForm("模拟终端命令", "输入命令并回车", (command, field) => {
      if (!command) return;
      game.terminal.push("$ " + command);
      if (/^(replay|trace)(?:\s|$)/.test(command)) {
        game.terminal.push(replay(command));
      } else if (command === "npm test") {
        game.investigated = true;
        const checks = recoveryChecks(game.saved);
        game.tested = checks.every((check) => check.ok);
        for (const { entry, code, status, expected, actual, ok } of checks) {
          const label = entry + " · " + status + " " + code;
          game.terminal.push(ok ? "PASS  " + label + " → " + expected
            : "FAIL  " + label + "  预期 " + expected + "，实际 " + (actual ?? "缺少规则"));
        }
        if (dirty()) game.terminal.push("以上结果来自磁盘上已保存的版本。");
      } else if (command === "git diff" || command === "git diff --staged") {
        const staged = command.endsWith("--staged");
        for (const file of changedFiles().filter((path) => game.staged.has(path) === staged)) {
          game.terminal.push("diff --git a/" + file + " b/" + file, ...diffLines(file));
          game.reviewed.add(file);
        }
      } else if (command === "git status --short") {
        game.terminal.push(...changedFiles().map((file) => (game.staged.has(file) ? "M  " : " M ") + file));
      } else if (command === "clear") {
        game.terminal = [];
      } else {
        game.terminal.push("本关支持 replay REQ-2041、trace REQ-2041、npm test、git diff、git status --short 和 clear。");
      }
      output.textContent = game.terminal.join("\n");
      output.scrollTop = output.scrollHeight;
      field.value = "";
      redrawMission();
    });
    panelContent.append(output, form, make("p", "Ctrl+/ 收起 · 再次打开会保留输出", "panel-help"));
    output.scrollTop = output.scrollHeight;
    input.focus();
  }

  function changedFiles() {
    return game.commit ? [traceFile] : [policyFile, traceFile].filter((file) =>
      file === traceFile || game.saved.some((line, index) => line !== files[policyFile][index]));
  }

  function showDiff() {
    showPanel("Git 差异");
    redrawReview();
    screen.focus();
  }

  function openGit() {
    showPanel("Lazygit · 练习仓库");
    redrawReview();
    screen.focus();
  }

  function diffLines(file) {
    const before = file === policyFile ? files[policyFile] : ["export const debug = false;"];
    const after = file === policyFile ? game.saved : files[traceFile];
    return after.flatMap((line, index) => {
      if (before[index] === line) return [];
      const row = index + 1;
      return ["@@ -" + row + " +" + row + " @@", "- " + before[index], "+ " + line];
    });
  }

  function redrawReview() {
    if (!panelContent.firstChild) {
      panelContent.append(make("div", "", "game-list"), make("pre", "", "diff-text"), make("p", "", "panel-help"));
    }
    const [list, detail, help] = panelContent.children;
    const changed = changedFiles();
    const isDiff = game.panel === "Git 差异";
    listPanel(changed.map((file) => (isDiff ? "" : game.staged.has(file) ? "已暂存 · " : "未暂存 · ") + file), list, (index) => {
      game.selection = index;
      redrawReview();
      screen.focus();
    });
    const file = changed[game.selection];
    detail.replaceChildren();
    if (file) {
      game.reviewed.add(file);
      detail.append(...diffLines(file).map((line) => make("span", line + "\n",
        line.startsWith("+") ? "diff-add" : line.startsWith("-") ? "diff-delete" : "panel-help")));
    }
    help.textContent = isDiff ? "j/k 查看其他文件 · Esc 返回" : "j/k 选择 · 空格切换暂存 · c 提交 · Esc 返回";
    redrawMission();
  }

  function openCommit() {
    showPanel("创建提交");
    const feedback = make("p", "", "hint");
    feedback.setAttribute("role", "status");
    const { form, input } = commandForm("提交说明", "输入提交说明，回车确认", (message) => {
      if (!message) {
        feedback.textContent = "请输入提交说明。";
      } else if (missionStep() !== 4 || dirty()) {
        feedback.textContent = "先保存修复、通过测试并查看差异。按 Esc 返回。";
      } else if (game.staged.size !== 1 || !game.staged.has(policyFile)) {
        feedback.textContent = "请只暂存会话恢复策略的修复。按 Esc 返回暂存列表。";
      } else {
        game.commit = message;
        PracticeReview.record("incident", ["grep-content", "native-ciquote", "native-repeat", "git-diff"], game.hintCount);
        game.staged.clear();
        game.notice = "已提交 · main";
        closePanel();
      }
    });
    panelContent.append(form, feedback, make("p", "Esc 返回暂存列表", "panel-help"));
    input.focus();
  }

  function wordRange() {
    const line = linesInEditor()[game.row];
    let start = game.col;
    let end = start;
    if (!isWord(line[start])) return null;
    while (isWord(line[start - 1])) start -= 1;
    while (isWord(line[end])) end += 1;
    return { start, end };
  }

  function quoteRange() {
    const line = linesInEditor()[game.row];
    const match = [...line.matchAll(/"[^"]*"/g)].find((pair) => pair.index + pair[0].length > game.col);
    return match ? { start: match.index + 1, end: match.index + match[0].length - 1 } : null;
  }

  function rememberEdit() {
    game.undo.push({ lines: [...game.policy], row: game.row, col: game.col });
  }

  function undoEdit() {
    if (game.file !== policyFile || game.commit) return;
    const previous = game.undo.pop();
    if (!previous) {
      game.notice = "没有可撤销的修改";
      return;
    }
    game.policy = previous.lines;
    game.row = previous.row;
    game.col = previous.col;
    game.notice = "已撤销上一次修改";
  }

  function changeText(object, replacement = null) {
    if (game.file !== policyFile || game.commit) return;
    const range = object === '"' ? quoteRange() : wordRange();
    if (!range) {
      game.notice = object === '"' ? "当前行找不到可修改的一对引号。" : "把光标移到要修改的词上。";
      return;
    }
    rememberEdit();
    const line = game.policy[game.row];
    const prefix = line.slice(0, range.start);
    if (replacement === null) {
      game.insertion = { object, start: range.start, text: "" };
      game.mode = "插入";
    }
    game.policy[game.row] = prefix + (replacement || "") + line.slice(range.end);
    game.col = range.start + Math.max(0, (replacement?.length ?? 0) - 1);
    game.notice = "";
  }

  function leaveInsert() {
    if (game.mode !== "插入") return;
    game.lastEdit = { object: game.insertion.object, text: game.insertion.text };
    game.insertion = null;
    game.mode = "普通";
    game.col = Math.max(0, game.col - 1);
  }

  function insertKey(key) {
    const line = game.policy[game.row];
    if (key === "Backspace" && game.col > game.insertion.start) {
      game.policy[game.row] = line.slice(0, game.col - 1) + line.slice(game.col);
      game.insertion.text = game.insertion.text.slice(0, -1);
      game.col -= 1;
    } else if (/^[\x20-\x7e]$/.test(key)) {
      game.policy[game.row] = line.slice(0, game.col) + key + line.slice(game.col);
      game.insertion.text += key;
      game.col += 1;
    }
  }

  function saveFile() {
    leaveInsert();
    if (game.file === policyFile && dirty()) {
      game.saved = [...game.policy];
      game.tested = false;
      game.reviewed.delete(policyFile);
      game.staged.delete(policyFile);
    }
    game.notice = "已保存";
  }

  function repeatSearch(reverse = false) {
    if (!game.search) {
      game.notice = "先用 / 或 ? 输入搜索内容。";
      return;
    }
    const { text, direction } = game.search;
    const pattern = literalPattern(text);
    const matches = linesInEditor().flatMap((line, row) =>
      Array.from(line.matchAll(pattern), (match) => ({ row, col: match.index })));
    if (!matches.length) {
      game.notice = "未找到「" + text + "」";
      return;
    }
    const delta = (match) => match.row - game.row || match.col - game.col;
    const forward = reverse ? direction < 0 : direction > 0;
    const match = forward
      ? matches.find((entry) => delta(entry) > 0) || matches[0]
      : matches.findLast((entry) => delta(entry) < 0) || matches.at(-1);
    game.row = match.row;
    game.col = match.col;
    game.notice = "「" + text + "」· " + (matches.indexOf(match) + 1) + "/" + matches.length;
  }

  function openCommand(prefix) {
    game.prompt = prefix;
    byId("editor-command-prefix").textContent = prefix;
    commandInput.setAttribute("aria-label", prefix === ":" ? "编辑器命令" : "文件内搜索");
    commandInput.value = "";
    commandBar.hidden = false;
    commandInput.focus();
  }

  function closeCommand() {
    game.prompt = "";
    commandBar.hidden = true;
    screen.focus();
  }

  function runEditorCommand(command) {
    if (!command) return;
    if (command === "w" || command === "write") {
      saveFile();
      return;
    }
    const preview = command.match(/^g\/([^/]+)\/p$/);
    if (preview) {
      const filter = literalPattern(preview[1], false);
      const matches = linesInEditor().flatMap((line, row) => filter.test(line) ? [(row + 1) + "  " + line] : []);
      showPanel("匹配行");
      panelContent.append(make("pre", matches.join("\n") || "没有匹配项", "diff-text"), make("p", "Esc 返回", "panel-help"));
      return;
    }
    const substitution = command.match(/^(?:(%)|g\/([^/]+)\/)?s\/([^/]+)\/([^/]*)(?:\/(g?))?$/);
    if (!substitution) {
      game.notice = "本关支持 :w、:s/旧词/新词/、:%s/旧词/新词/g 和 :g/条件/s/旧词/新词/。";
      return;
    }
    if (game.file !== policyFile || game.commit) {
      game.notice = "这份文件在本关不可修改。";
      return;
    }
    const [, allLines, scope, text, replacement, flag] = substitution;
    const pattern = literalPattern(text, flag === "g");
    const filter = scope ? literalPattern(scope, false) : null;
    const singleLine = !allLines && !scope;
    let count = 0;
    let lastRow = game.row;
    const changedLines = game.policy.map((line, row) => {
      if (singleLine && row !== game.row) return line;
      if (filter && !filter.test(line)) return line;
      return line.replace(pattern, () => {
        count += 1;
        lastRow = row;
        return replacement;
      });
    });
    if (!count) {
      game.notice = "未找到「" + text + "」";
      return;
    }
    rememberEdit();
    game.policy = changedLines;
    game.row = lastRow;
    game.col = Math.max(0, game.policy[game.row].search(/\S/));
    game.search = { text, direction: 1 };
    game.notice = "替换了 " + count + " 处 · 尚未保存";
  }

  commandInput.addEventListener("input", redrawEditor);
  commandBar.addEventListener("submit", (event) => {
    event.preventDefault();
    const prefix = game.prompt;
    const value = commandInput.value;
    game.lastKeys = prefix + value;
    game.notice = "";
    closeCommand();
    if (prefix === ":") {
      runEditorCommand(value.trim());
    } else {
      const text = value || game.search?.text;
      if (text) game.search = { text, direction: prefix === "/" ? 1 : -1 };
      repeatSearch();
    }
    redrawMission();
  });

  function moveCursor(key) {
    const lines = linesInEditor();
    const line = lines[game.row];
    if (key === "j" || key === "k") {
      game.row = Math.max(0, Math.min(lines.length - 1, game.row + (key === "j" ? 1 : -1)));
    } else if (key === "w") {
      let next = game.col;
      if (isWord(line[next])) while (isWord(line[next])) next += 1;
      else while (next < line.length && line[next] !== " " && !isWord(line[next])) next += 1;
      while (line[next] === " ") next += 1;
      if (next < line.length) {
        game.col = next;
      } else if (game.row < lines.length - 1) {
        game.row += 1;
        game.col = Math.max(0, lines[game.row].search(/\S/));
      }
    } else {
      game.col += key === "l" ? 1 : -1;
    }
    game.col = Math.min(Math.max(0, lines[game.row].length - 1), Math.max(0, game.col));
  }

  const normalActions = new Map([
    ["/", () => openCommand("/")],
    ["?", () => openCommand("?")],
    [":", () => openCommand(":")],
    ["n", () => repeatSearch()],
    ["N", () => repeatSearch(true)],
    [";r", () => openPicker(true)],
    [";f", () => openPicker(false)],
    [" dv", showDiff],
    [";g", openGit],
    [" w", saveFile],
    ["gg", () => { game.row = 0; game.col = 0; }],
    ["u", undoEdit],
    ["ciw", () => changeText("w")],
    ['ci"', () => changeText('"')],
  ]);

  function gameKey(key) {
    if (game.prompt) {
      if (key === "Escape" || key === "Ctrl+c") {
        closeCommand();
        game.lastKeys = key;
        redrawEditor();
      }
      return;
    }
    if (key === "Escape" || (key === "Ctrl+c" && !game.panel)) {
      game.keys = [];
      if (game.panel === "创建提交") openGit();
      else if (game.panel) closePanel();
      else {
        leaveInsert();
        game.lastKeys = key;
        screen.focus();
      }
    } else if (key === "Ctrl+/" && (!game.panel || game.panel === "终端")) {
      game.keys = [];
      game.lastKeys = key;
      if (game.panel) closePanel();
      else openTerminal();
    } else if (game.panel === "Git 差异" || game.panel === "Lazygit · 练习仓库") {
      const changed = changedFiles();
      if (key === "j" || key === "k") moveSelection(key === "j" ? 1 : -1, changed.length);
      if (game.panel === "Lazygit · 练习仓库" && !game.commit) {
        const selected = changed[game.selection];
        if (key === " " && selected && !game.staged.delete(selected)) game.staged.add(selected);
        if (key === "c") { openCommit(); return; }
      }
      redrawReview();
    } else if (!game.panel) {
      game.notice = "";
      if (key === "Ctrl+s") {
        game.keys = [];
        game.lastKeys = key;
        saveFile();
      } else if (game.mode === "插入") {
        insertKey(key);
      } else {
        game.keys.push(key);
        const sequence = game.keys.join("");
        const action = normalActions.get(sequence);
        if (action) {
          game.lastKeys = readableKeys(game.keys);
          game.keys = [];
          action();
        } else if (![...normalActions.keys()].some((binding) => binding.startsWith(sequence))) {
          game.keys = [];
          if (sequence === key && ["h", "j", "k", "l", "w"].includes(key)) moveCursor(key);
          if (sequence === "." && game.lastEdit) changeText(game.lastEdit.object, game.lastEdit.text);
        }
      }
    }
    redrawMission();
  }

  screen.addEventListener("keydown", (event) => {
    const key = shortcutKey(event);
    if (key === "Tab" || key === "Shift+Tab" || key === "Up" || key === "Left" || key === "Right" || key === "Down") return;
    const editingInput = event.target instanceof HTMLInputElement;
    if (editingInput && event.key !== "Escape" &&
        !(event.target === commandInput && key === "Ctrl+c") &&
        !(game.panel === "终端" && key === "Ctrl+/")) return;
    const specialKey = ["Escape", "Backspace"].includes(event.key) ? event.key : null;
    if (!key && !specialKey) return;
    if (event.target instanceof HTMLButtonElement && key === " ") return;
    event.preventDefault();
    gameKey(key || specialKey);
  });

  byId("mission-hint-button").addEventListener("click", () => {
    if (byId("mission-hint").hidden) game.hintCount++;
    saveIncident();
    setMissionHint(byId("mission-hint").hidden);
  });
  byId("incident-review").addEventListener("click", () => PracticeReview.open("incident"));
  byId("reset-mission").addEventListener("click", () => resetGame(true));
  function focusEditor() {
    (game.prompt ? commandInput : panelContent.querySelector("input") || screen).focus();
  }
  byId("focus-game").addEventListener("click", focusEditor);
  document.querySelectorAll("[data-game-key]").forEach((button) => {
    button.addEventListener("click", () => {
      gameKey(button.dataset.gameKey);
      focusEditor();
    });
  });

  // quiz-pure:start
  const namedKeys = ["Shift+Tab", "Ctrl+Space", "Ctrl+\\", "Ctrl+/", "Ctrl+_", "Tab", "Enter", "Escape", "Esc", "Up", "Left", "Right", "Down", "空格"];
  for (let code = 97; code <= 122; code += 1) namedKeys.push("Ctrl+" + String.fromCharCode(code));
  namedKeys.sort((left, right) => right.length - left.length);
  const commandAlias = { w: "write", write: "write", sp: "split", split: "split", vs: "vsplit", vsplit: "vsplit", colo: "colorscheme" };

  function normalizeSpec(spec) {
    return String(spec)
      .replace(/<leader>|<space>/gi, "空格")
      .replace(/\bspace\b/gi, "空格")
      .replace(/shift\s*\+\s*tab/gi, "Shift+Tab")
      .replace(/ctrl\s*\+\s*(space|空格)/gi, "Ctrl+Space")
      .replace(/ctrl\s*\+\s*_/gi, "Ctrl+/")
      .replace(/ctrl\s*\+\s*\\/gi, "Ctrl+\\")
      .replace(/<c-([a-z/\\_ ])>/gi, (_, key) => "Ctrl+" + (key === " " ? "Space" : key === "_" ? "/" : key.toLowerCase()))
      .replace(/ctrl\s*\+\s*/gi, "Ctrl+");
  }

  function tokenize(spec) {
    const tokens = [];
    let rest = normalizeSpec(spec).trim();
    while (rest) {
      rest = rest.trimStart();
      if (!rest) break;
      const named = namedKeys.find((name) => {
        if (!rest.startsWith(name)) return false;
        if (rest.length === name.length || rest[name.length] === " ") return true;
        return !/[A-Za-z]/.test(name.at(-1)) || !/[A-Za-z]/.test(rest[name.length]);
      });
      if (named) {
        const token = named === "Ctrl+_" ? "Ctrl+/" : named === "Escape" ? "Esc" : named === "空格" ? " " : named;
        tokens.push(token);
        rest = rest.slice(named.length);
      } else {
        tokens.push(rest[0]);
        rest = rest.slice(1);
      }
    }
    return tokens;
  }

  function keySequence(keys) {
    return keys.flatMap((part) => tokenize(part));
  }

  function commandName(raw) {
    const text = String(raw || "").trim().replace(/^[:：]\s*/, "");
    const [first, ...args] = text.split(/\s+/);
    const name = first.split("/")[0];
    const command = commandAlias[name] || name;
    return command === "colorscheme" ? [command, ...args].join(" ") : command;
  }

  function isCommandKey(keys) {
    return keys?.length === 1 && /^:[A-Za-z]/.test(keys[0]);
  }

  function isBareApi(entry) {
    const raw = String(entry.keys?.[0] || "");
    if (raw.startsWith(":")) return false;
    return /^[A-Za-z_][\w]*(\.[A-Za-z_][\w]*)+\(?\)?$/.test(raw);
  }

  function shuffle(items) {
    const copy = items.slice();
    for (let index = copy.length - 1; index > 0; index -= 1) {
      const swap = Math.floor(Math.random() * (index + 1));
      const held = copy[index];
      copy[index] = copy[swap];
      copy[swap] = held;
    }
    return copy;
  }

  function drawQuestions(pool, count, random) {
    const unique = [];
    const seen = new Set();
    for (const question of pool) {
      if (!question?.id || seen.has(question.id)) continue;
      seen.add(question.id);
      unique.push(question);
    }
    const limit = count === "all" ? unique.length : Math.min(unique.length, count);
    return (random ? shuffle(unique) : unique).slice(0, limit);
  }
  // quiz-pure:end

  const commonIds = new Set([
    "save-control", "find-file", "grep-content", "terminal", "git-diff", "copy-code", "open-package", "lazygit",
    "vertical-split", "horizontal-split", "window-left", "window-below", "window-above", "window-right", "window-close",
    "next-tab", "prev-tab", "tab-edit", "go-definition", "go-references", "signature-normal", "rename-symbol",
    "save-leader", "copy-relative-position", "resume-picker", "terminal-hide",
    "native-ciw", "native-ciquote", "native-repeat", "native-undo", "native-visual-line", "native-jump-back",
    "native-search", "native-search-prev", "native-search-word", "native-paste-zero", "native-redo", "native-window-close",
    "motion-top", "motion-bottom", "change-lines", "yank-line", "toggle-theme", "native-vimgrep", "show-registers",
  ]);
  const conflictKeys = new Set(["Ctrl+w", "Ctrl+r", "Ctrl+n", "Ctrl+\\", "Ctrl+Space", "Tab", "Shift+Tab"]);
  const modeFlags = {
    n: ["普通", "普通"],
    i: ["插入", "插入"],
    v: ["可视", "可视"],
    x: ["可视", "可视"],
    o: ["操作符", "普通"],
    c: ["命令行", "命令行"],
    t: ["终端", "终端"],
  };
  const deckGroups = [
    ["综合刷题", [["common", "常用高频"], ["all", "全部混合"], ["config", "我的配置"], ["native", "Neovim 原生"], ["commands", "命令专项"]]],
    ["按用途专练", ["文件与缓冲区", "编辑与寄存器", "窗口与标签页", "查找与选择器", "代码与诊断", "Git 与差异", "终端与消息组织"].map((name) => [name, name])],
    ["巩固与场景", [["favorites", "我的收藏"], ["mistakes", "待复习错题"], ["panels", "面板局部键"], ["recent", "最近关卡技巧"]]],
  ];
  const choiceQuestions = [
    {
      id: "codediff-select", kind: "choice", source: "插件 · codediff.nvim", category: "Git 与差异",
      scope: "CodeDiff 文件列表", local: true, modes: [{ label: "普通", data: "普通" }],
      title: "在目录行按 Enter 会发生什么？",
      context: "光标位于 CodeDiff 文件列表的目录节点。普通编辑区里的 Enter 不是这个含义。",
      choices: ["展开或收起目录", "关闭差异标签页", "跳到下一个改动块"],
      answers: [["1"]], commands: [], hint: "目录节点可以展开，文件行才会打开差异。",
      explain: "Enter 在目录行切换展开，在文件行打开差异。",
    },
    {
      id: "oil-parent", kind: "choice", source: "我的配置", category: "文件与缓冲区",
      scope: "Oil 缓冲区", local: true, modes: [{ label: "普通", data: "普通" }],
      title: "在 Oil 目录中按 h 会发生什么？",
      context: "普通文件里的 h 仍是向左移动。这一题只看 Oil 面板。",
      choices: ["向左移动一个字符", "返回上一级目录", "打开文件预览"],
      answers: [["2"]], commands: [], hint: "这是 Oil 的局部映射。",
      explain: "Oil 中 h 回到上一级目录。",
    },
  ];
  const settingsKey = "nvim-ytg-quiz-settings";
  let settings = { count: 36, random: true };
  try {
    const saved = JSON.parse(localStorage.getItem(settingsKey) || "null");
    if (saved?.count === "all" || (Number.isInteger(saved?.count) && saved.count > 0)) settings.count = saved.count;
    if (typeof saved?.random === "boolean") settings.random = saved.random;
  } catch { /* keep defaults */ }
  let reviewLevel;
  let previousMistakes = {};
  try { previousMistakes = JSON.parse(localStorage.getItem("nvim-ytg-quiz-mistakes") || "{}") || {}; }
  catch { /* session only */ }
  let deckKind = "common";
  let skillHold = null;
  let quiz;
  const quizCapture = byId("quiz-capture");

  function saveSettings() {
    try { localStorage.setItem(settingsKey, JSON.stringify({ count: settings.count, random: settings.random })); }
    catch { /* session only */ }
  }
  function saveMistakes() {
    try { localStorage.setItem("nvim-ytg-quiz-mistakes", JSON.stringify(previousMistakes)); }
    catch { /* session only */ }
  }
  function needsReview(question) {
    const entry = previousMistakes[question.id];
    return Boolean(entry && !entry.resolved);
  }
  function rememberMistake(question, attempt) {
    previousMistakes[question.id] = { keys: attempt, explain: question.explain };
    saveMistakes();
  }
  function sourceLabel(entry) {
    if (entry.plugin) return "插件 · " + entry.plugin;
    if (entry.source === "插件预设" || entry.source === "锁定插件版本") return "插件 · " + (entry.plugin || "插件");
    if (entry.source === "Neovim 0.12.6") return "Neovim 原生";
    return "我的配置";
  }
  function isLocal(scope) {
    return Boolean(scope) && !["全局", "原生", "当前会话", "当前缓冲区"].includes(scope);
  }
  function modesOf(entry) {
    const seen = new Set();
    const modes = [];
    for (const flag of entry.modes || "") {
      const info = modeFlags[flag];
      if (!info || seen.has(info[0])) continue;
      seen.add(info[0]);
      modes.push({ label: info[0], data: info[1] });
    }
    if (modes.length) return modes;
    const label = String(entry.mode || "普通").replace(/模式$/, "") || "普通";
    const known = { "普通": "普通", "插入": "插入", "可视": "可视", "选择": "可视", "命令行": "命令行", "终端": "终端", "操作符": "普通" };
    return [{ label, data: known[label] || "普通" }];
  }
  function scrub(text, entry) {
    let next = text || "";
    const needles = [];
    const add = (value) => { if (value && String(value).length > 1) needles.push(String(value)); };
    for (const key of entry.keys || []) add(key === " " ? "空格" : key);
    add((entry.keys || []).map((key) => key === " " ? "空格" : key).join(" "));
    if (entry.command && entry.command !== "false") add(entry.command);
    for (const alias of entry.aliases || []) add(alias);
    for (const needle of needles.sort((left, right) => right.length - left.length)) next = next.split(needle).join("这个操作");
    return next;
  }
  function sequencesFor(entry) {
    const lists = [keySequence(entry.keys || [])];
    for (const alias of entry.aliases || []) {
      if (!alias.startsWith("<") && !alias.startsWith(":")) lists.push(keySequence([alias]));
    }
    const unique = [];
    const seen = new Set();
    for (const list of lists) {
      const id = list.join("\0");
      if (!list.length || seen.has(id)) continue;
      seen.add(id);
      unique.push(list);
    }
    return unique;
  }
  function questionFrom(entry) {
    if (!entry?.id || !Array.isArray(entry.keys) || !entry.keys.length || isBareApi(entry)) return null;
    const command = isCommandKey(entry.keys);
    const answers = command ? [] : sequencesFor(entry);
    if (!command && !answers.length) return null;
    const scope = entry.scope || (entry.source === "Neovim 0.12.6" ? "原生" : "全局");
    const question = {
      id: entry.id,
      kind: command ? "command" : "keys",
      source: sourceLabel(entry),
      category: entry.category || "终端与消息组织",
      scope,
      local: isLocal(scope),
      modes: modesOf(entry),
      title: entry.title || entry.id,
      context: [scrub(entry.description || "", entry), "作用域：" + scope, entry.location ? "位置 " + entry.location : ""].filter(Boolean).join(" "),
      answers,
      commands: command ? [commandName(entry.keys[0])] : [],
      commandLabel: command ? entry.keys[0] : "",
      choices: null,
    };
    question.explain = (command ? entry.keys[0] : readableKeys(answers[0])) + " · " + question.title;
    question.hint = command ? "这是一条 Ex 命令，带不带冒号都可以。" : "共 " + answers[0].length + " 步，作用域是" + scope + "。";
    return question;
  }
  function customEntries() {
    try {
      const data = JSON.parse(localStorage.getItem("nvim-ytg-shortcut-data") || "null");
      return Array.isArray(data?.customShortcuts) ? data.customShortcuts : [];
    } catch { return []; }
  }
  function bank() {
    const map = new Map();
    for (const entry of [...configurationMappings, ...referenceMappings, ...pinnedPluginMappings, ...customEntries()]) {
      const question = questionFrom(entry);
      if (question && !map.has(question.id)) map.set(question.id, question);
    }
    for (const question of choiceQuestions) map.set(question.id, question);
    return [...map.values()];
  }
  function favoriteIds() {
    try {
      const data = JSON.parse(localStorage.getItem("nvim-ytg-shortcut-data") || "null");
      const favorites = data?.favorites ?? JSON.parse(localStorage.getItem("nvim-ytg-shortcut-favorites") || "[]");
      return new Set(Array.isArray(favorites) ? favorites : []);
    } catch { return new Set(); }
  }
  function poolFor(kind) {
    if (kind === "skill" && skillHold) return [skillHold];
    const all = bank();
    if (kind === "common") return all.filter((question) => commonIds.has(question.id));
    if (kind === "all") return all;
    if (kind === "config") return all.filter((question) => question.source === "我的配置");
    if (kind === "native") return all.filter((question) => question.source === "Neovim 原生");
    if (kind === "commands") return all.filter((question) => question.kind === "command");
    if (kind === "favorites") {
      const favorites = favoriteIds();
      return all.filter((question) => favorites.has(question.id)
        || (question.id === "terminal-hide" && favorites.has("terminal"))
        || (question.id === "terminal" && favorites.has("terminal-hide")));
    }
    if (kind === "mistakes") return all.filter(needsReview);
    if (kind === "panels") return all.filter((question) => question.kind === "choice" || question.local);
    if (kind === "recent") {
      const ids = new Set(PracticeReview.skills(reviewLevel));
      return all.filter((question) => ids.has(question.id));
    }
    return all.filter((question) => question.category === kind);
  }
  function emptyMessage(kind) {
    if (kind === "favorites") return "还没有收藏。在速查页给快捷键加星后，回到这里会只练那些键。";
    if (kind === "mistakes") return "没有待复习的错题。答错的题目会留在这里，独立答对后自动移出。";
    if (kind === "recent") return "还没有最近关卡的技巧。完成事故关或订单工单后再来，会按那一关用到的键出题。";
    return "这个题库现在是空的。";
  }
  function shownAnswer(question) {
    if (question.kind === "choice") return question.choices[Number(question.answers[0][0]) - 1];
    if (question.kind === "command") return question.commandLabel;
    return readableKeys(question.answers[0]);
  }
  function activeQuestion() { return quiz?.deck?.[quiz.index]; }
  function feedback(message, result) {
    const status = byId("quiz-feedback");
    status.textContent = message;
    status.dataset.result = result;
  }
  function syncSettings() {
    for (const button of document.querySelectorAll("[data-quiz-count]")) {
      const value = button.dataset.quizCount === "all" ? "all" : Number(button.dataset.quizCount);
      button.setAttribute("aria-pressed", String(value === settings.count));
    }
    byId("quiz-count-input").value = settings.count === "all" ? "" : String(settings.count);
    byId("quiz-random").checked = settings.random;
  }
  function renderDecks() {
    const nav = byId("quiz-decks");
    nav.replaceChildren();
    for (const [label, items] of deckGroups) {
      nav.append(make("p", label, "quiz-group-label"));
      const row = make("div", "", "quiz-tab-row");
      row.setAttribute("role", "group");
      row.setAttribute("aria-label", label);
      for (const [id, name] of items) {
        const button = make("button", name, "practice-button quiz-tab");
        button.type = "button";
        button.dataset.deck = id;
        button.setAttribute("aria-pressed", String(id === deckKind));
        button.append(make("span", String(poolFor(id).length), "quiz-count"));
        button.addEventListener("click", () => {
          deckKind = id;
          skillHold = null;
          startRound(true);
        });
        row.append(button);
      }
      nav.append(row);
    }
  }
  function syncDeckCounts() {
    for (const button of document.querySelectorAll("#quiz-decks [data-deck]")) {
      const count = button.querySelector(".quiz-count");
      if (count) count.textContent = String(poolFor(button.dataset.deck).length);
    }
  }
  function focusQuiz() {
    if (byId("quiz").hidden) return;
    if (byId("quiz-card").hidden) {
      byId("quiz-reset").focus();
      return;
    }
    const question = activeQuestion();
    if (!question) return;
    if (question.kind === "choice") byId("quiz-choices").querySelector("button")?.focus();
    else if (question.kind === "command") byId("quiz-command-input").focus();
    else quizCapture.focus();
  }
  function showEmpty(message) {
    clearTimeout(quiz?.timer);
    quiz = { deck: [], total: 0, index: 0, keys: [], mistakes: new Set(), assisted: new Set(), correct: false, timer: null };
    byId("quiz-card").hidden = false;
    byId("quiz-result").hidden = true;
    byId("quiz-meta").replaceChildren();
    byId("quiz-progress").textContent = "题库共 0 题";
    byId("quiz-title").textContent = "这一组还没有题目";
    byId("quiz-context").textContent = message;
    byId("quiz-choices").hidden = true;
    byId("quiz-capture").hidden = true;
    byId("quiz-command").hidden = true;
    byId("quiz-fallbacks").hidden = true;
    byId("quiz-fallback-text").hidden = true;
    byId("quiz-next").hidden = true;
    byId("quiz-hint").disabled = true;
    feedback("", "");
  }
  function startQuiz(deck, total, focus = true) {
    clearTimeout(quiz?.timer);
    quiz = { deck, total, index: 0, keys: [], mistakes: new Set(), assisted: new Set(), correct: false, timer: null };
    byId("quiz-card").hidden = false;
    byId("quiz-result").hidden = true;
    renderQuestion(focus);
  }
  function renderQuestion(focus = true) {
    const question = activeQuestion();
    const meta = byId("quiz-meta");
    meta.replaceChildren(make("span", question.source, "quiz-source"));
    for (const mode of question.modes) {
      const badge = make("span", mode.label, "mode");
      badge.dataset.mode = mode.data;
      meta.append(badge);
    }
    const scope = make("span", question.scope, "scope-badge" + (question.local ? " is-local" : ""));
    meta.append(scope);
    byId("quiz-progress").textContent = "第 " + (quiz.index + 1) + " / " + quiz.deck.length + " 题（题库共 " + quiz.total + " 题）";
    byId("quiz-title").textContent = question.title;
    byId("quiz-context").textContent = question.context;
    const choices = byId("quiz-choices");
    const isChoice = question.kind === "choice";
    choices.hidden = !isChoice;
    choices.replaceChildren(...(question.choices || []).map((label, index) => {
      const choice = make("button", label, "practice-button");
      choice.type = "button";
      choice.addEventListener("click", () => answerQuestion([String(index + 1)]));
      return choice;
    }));
    quizCapture.hidden = question.kind !== "keys";
    byId("quiz-command").hidden = question.kind !== "command";
    byId("quiz-command-input").value = "";
    byId("quiz-fallback-text").hidden = isChoice;
    const fallbacks = byId("quiz-fallbacks");
    const tokens = [...new Set((question.answers || []).flat().filter((token) => conflictKeys.has(token)))];
    fallbacks.hidden = !tokens.length;
    fallbacks.replaceChildren(...tokens.map((token) => {
      const button = make("button", readableKey(token), "practice-button");
      button.type = "button";
      button.addEventListener("click", () => {
        quizCapture.focus();
        pushKey(token);
      });
      return button;
    }));
    byId("quiz-keys").textContent = "等待输入";
    byId("quiz-answer").value = "";
    byId("quiz-next").hidden = true;
    byId("quiz-hint").disabled = false;
    feedback("", "");
    if (focus) focusQuiz();
  }
  function sceneHref(id) {
    const routes = {
      "native-repeat": "./practice.html?play=incident",
      "native-ciquote": "./practice.html?play=incident",
      "native-visual-line": "./practice.html?level=docs",
      "copy-code": "./practice.html?level=docs",
      "signature-normal": "./practice.html?level=csv",
      "go-references": "./practice.html?level=component",
      "codediff-select": "./practice.html?level=orders",
    };
    if (Object.hasOwn(routes, id)) return routes[id];
    const target = [...configurationMappings, ...referenceMappings, ...pinnedPluginMappings].find((entry) => entry.id === id)?.practice;
    if (!target) return "";
    return target === "incident" ? "./practice.html?play=incident" : "./practice.html?level=" + target;
  }
  function nextQuestion() {
    if (!quiz?.correct) return;
    clearTimeout(quiz.timer);
    quiz.correct = false;
    quiz.keys = [];
    quiz.index += 1;
    if (quiz.index < quiz.deck.length) {
      renderQuestion(!byId("quiz").hidden);
      return;
    }
    const review = [...new Set([...quiz.mistakes, ...quiz.assisted])];
    byId("quiz-card").hidden = true;
    byId("quiz-result").hidden = false;
    byId("quiz-score").textContent = "独立一次答对 " + (quiz.deck.length - review.length) + " / " + quiz.deck.length + "。" + (review.length ? "可以再练下面这些题。" : "本轮全部命中。");
    byId("quiz-review").replaceChildren(...review.map((question) => {
      const attempt = previousMistakes[question.id];
      const item = make("li", question.title + " ");
      item.append(make("code", shownAnswer(question)));
      item.append(make("p", (attempt ? "曾输入 " + attempt.keys + "。" : "") + question.explain));
      const reference = make("a", "速查条目");
      reference.href = "./index.html?entry=" + question.id;
      item.append(reference);
      const scene = sceneHref(question.id);
      if (scene) {
        const mission = make("a", "相关场景");
        mission.href = scene;
        item.append(" · ", mission);
      }
      return item;
    }));
    byId("quiz-retry").hidden = !review.length;
    if (!byId("quiz").hidden) byId(review.length ? "quiz-retry" : "quiz-reset").focus();
  }
  function markCorrect(question) {
    quiz.correct = true;
    if (needsReview(question) && !quiz.mistakes.has(question) && !quiz.assisted.has(question)) {
      previousMistakes[question.id].resolved = true;
      saveMistakes();
      syncDeckCounts();
    }
    feedback("答对了。" + question.explain, "correct");
    byId("quiz-hint").disabled = true;
    byId("quiz-next").hidden = false;
    quiz.timer = setTimeout(nextQuestion, 1750);
  }
  function markWrong(question, attempt) {
    quiz.mistakes.add(question);
    rememberMistake(question, attempt);
    syncDeckCounts();
    feedback("刚才的回答不匹配。" + question.hint + " 可以直接再答一次。", "wrong");
  }
  function answerQuestion(keys) {
    if (!quiz?.deck?.length || quiz.correct || !keys.length) return;
    const question = activeQuestion();
    byId("quiz-keys").textContent = readableKeys(keys);
    quiz.keys = [];
    const matched = question.answers.some((answer) => answer.length === keys.length && answer.every((key, index) => key === keys[index]));
    if (matched) markCorrect(question);
    else markWrong(question, question.kind === "choice" ? question.choices[Number(keys[0]) - 1] || readableKeys(keys) : readableKeys(keys));
  }
  function gradeCommand(raw) {
    const question = activeQuestion();
    const name = commandName(raw);
    if (!question || quiz.correct || !name) return;
    byId("quiz-keys").textContent = ":" + raw.trim().replace(/^[:：]\s*/, "");
    if (question.commands.includes(name)) markCorrect(question);
    else markWrong(question, raw.trim());
  }
  function accepts(key) {
    const question = activeQuestion();
    if (!question || question.kind !== "keys") return false;
    return question.answers.some((answer) => answer[quiz.keys.length] === key && quiz.keys.every((part, index) => answer[index] === part));
  }
  function pushKey(key) {
    if (!quiz?.deck?.length || quiz.correct || !key) return;
    quiz.keys.push(key);
    const question = activeQuestion();
    const candidates = question.answers.filter((answer) => quiz.keys.every((part, index) => answer[index] === part));
    if (!candidates.length || candidates.some((answer) => answer.length === quiz.keys.length)) answerQuestion(quiz.keys.slice());
    else byId("quiz-keys").textContent = readableKeys(quiz.keys) + " …";
  }
  function parseAnswer(raw) {
    return tokenize(raw);
  }
  function startRound(focus) {
    const pool = poolFor(deckKind);
    const round = drawQuestions(pool, settings.count, settings.random);
    renderDecks();
    syncSettings();
    if (!round.length) showEmpty(emptyMessage(deckKind));
    else startQuiz(round, pool.length, focus);
  }

  quizCapture.addEventListener("keydown", (event) => {
    const blocked = event.key === "Tab"
      || (event.ctrlKey && !event.metaKey && !event.altKey
        && (event.code === "Space" || [" ", "w", "r", "n", "s", "\\", "/", "_"].includes(event.key.toLowerCase())));
    if (blocked) event.preventDefault();
    if (!quiz?.deck?.length) return;
    if (event.key === "Enter" && quiz.correct) {
      event.preventDefault();
      nextQuestion();
      return;
    }
    if (event.key === "Backspace") {
      if (quiz.correct) return;
      event.preventDefault();
      quiz.keys.pop();
      byId("quiz-keys").textContent = readableKeys(quiz.keys) || "等待输入";
      return;
    }
    if (event.key === "Escape") {
      if (quiz.correct) return;
      event.preventDefault();
      if (quiz.keys.length) {
        quiz.keys = [];
        byId("quiz-keys").textContent = "等待输入";
        return;
      }
      if (accepts("Esc")) pushKey("Esc");
      return;
    }
    const key = event.key === "Enter" ? "Enter" : shortcutKey(event);
    if (!key) return;
    event.preventDefault();
    if (quiz.correct || event.repeat) return;
    if (key === "Enter" && !quiz.keys.length && !accepts("Enter")) return;
    pushKey(key);
  });
  byId("quiz-command").addEventListener("submit", (event) => {
    event.preventDefault();
    gradeCommand(byId("quiz-command-input").value);
  });
  byId("quiz-form").addEventListener("submit", (event) => {
    event.preventDefault();
    const question = activeQuestion();
    if (!question || quiz.correct) return;
    if (question.kind === "command") gradeCommand(byId("quiz-answer").value);
    else answerQuestion(parseAnswer(byId("quiz-answer").value));
  });
  byId("quiz-hint").addEventListener("click", () => {
    const question = activeQuestion();
    if (!question) return;
    quiz.assisted.add(question);
    feedback(question.hint + " 参考：" + shownAnswer(question), "hint");
    focusQuiz();
  });
  byId("quiz-next").addEventListener("click", nextQuestion);
  byId("quiz-settings").addEventListener("submit", (event) => event.preventDefault());
  for (const button of document.querySelectorAll("[data-quiz-count]")) {
    button.addEventListener("click", () => {
      settings.count = button.dataset.quizCount === "all" ? "all" : Number(button.dataset.quizCount);
      saveSettings();
      startRound(false);
    });
  }
  byId("quiz-count-input").addEventListener("change", () => {
    const value = Number(byId("quiz-count-input").value);
    if (!Number.isInteger(value) || value < 1) {
      syncSettings();
      return;
    }
    settings.count = value;
    saveSettings();
    startRound(false);
  });
  byId("quiz-random").addEventListener("change", () => {
    settings.random = byId("quiz-random").checked;
    saveSettings();
    startRound(false);
  });
  byId("quiz-reshuffle").addEventListener("click", () => startRound(true));
  byId("quiz-reset").addEventListener("click", () => startRound(true));
  byId("quiz-retry").addEventListener("click", () => {
    const retry = quiz.deck.filter((question) => quiz.mistakes.has(question) || quiz.assisted.has(question));
    if (retry.length) startQuiz(retry, retry.length, true);
  });
  document.addEventListener("practice-review", (event) => {
    reviewLevel = event.detail;
    deckKind = "recent";
    skillHold = null;
    startRound(false);
    document.querySelector('.practice-tabs [aria-controls="quiz"]').click();
  });

  const tabs = [...document.querySelectorAll(".practice-tabs button")];
  for (const tab of tabs) {
    tab.addEventListener("click", () => {
      for (const button of tabs) {
        const selected = button === tab;
        button.setAttribute("aria-pressed", String(selected));
        byId(button.getAttribute("aria-controls")).hidden = !selected;
      }
      if (tab.getAttribute("aria-controls") === "order-workshop") return;
      if (tab.getAttribute("aria-controls") === "mission") focusEditor();
      else focusQuiz();
    });
  }

  resetGame(false, loadIncident());
  const options = new URLSearchParams(location.search);
  const play = options.get("play");
  const chosen = bank().find((question) => question.id === options.get("skill"));
  if (chosen) {
    deckKind = "skill";
    skillHold = chosen;
  }
  startRound(false);
  if (play === "incident") tabs.find((tab) => tab.getAttribute("aria-controls") === "mission").click();
  else if (options.get("level") && play !== "quiz") tabs.find((tab) => tab.getAttribute("aria-controls") === "order-workshop").click();
})();
