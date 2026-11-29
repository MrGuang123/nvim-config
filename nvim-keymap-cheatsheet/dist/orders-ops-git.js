"use strict";

const OpsGit = (() => {
  const { behavior, behaviorFile } = OrdersOps;
  const tag = "v1.1.0";
  const remoteParent = "0db001";
  const remoteWork = "0db002";

  function init(level, head) {
    const tree = (text) => ({ ...head, [behaviorFile]: text });
    const base = { id: remoteParent, parents: [], message: "orders: initial release", files: tree(behavior(false, 1)) };
    const upstream = { id: remoteWork, parents: [remoteParent], message: "orders: retry twice", files: tree(behavior(false, 2)) };
    const diverged = level === "release-diverged";
    const local = { id: "1ab001", parents: [diverged ? remoteParent : remoteWork],
      message: diverged ? "orders: status filter" : "orders: status filter with upstream retries",
      files: head };
    return { head: local.id, remote: upstream.id, tracking: diverged ? base.id : upstream.id,
      counter: 1, localTags: {}, remoteTags: {}, pending: null, tested: null,
      commits: Object.fromEntries([base, upstream, local].map((item) => [item.id, item])) };
  }
  const owns = (entries, id) => Object.hasOwn(entries, id);
  const lookup = (git, ref) => ref === "HEAD" || ref === "main" ? git.head : ref === "origin/main" ? git.tracking
    : git.localTags[ref] || (owns(git.commits, ref) ? ref : undefined);
  function ancestors(git, ref) {
    const seen = new Set();
    const queue = [ref];
    while (queue.length) {
      const id = queue.pop();
      if (!id || seen.has(id)) continue;
      seen.add(id);
      queue.push(...git.commits[id].parents);
    }
    return seen;
  }
  function behaviorProblem(tree) {
    try {
      const current = JSON.parse(tree[behaviorFile]);
      if (current.statusFilter !== true || current.retries !== 2) return "状态筛选与两次重试需要同时保留。";
    } catch { return "发布配置有冲突标记或 JSON 语法错误。"; }
    return "";
  }
  function test(ctx) {
    const git = ctx.ops.git;
    const problem = behaviorProblem(ctx.files);
    git.tested = problem ? null : ctx.files[behaviorFile];
    return problem ? "FAIL " + problem : "PASS 状态筛选\nPASS 上游重试次数为 2";
  }
  function record(ctx, files, parents, message) {
    const git = ctx.ops.git;
    const id = "2bc" + String(git.counter++).padStart(3, "0");
    git.commits[id] = { id, files, parents, message };
    git.head = id;
    ctx.state.commit = files;
    ctx.state.staged = {};
    return "[main " + id + "] " + message;
  }
  function checkoutTree(ctx, next) {
    for (const path of ctx.changes(ctx.head(), next)) {
      if (Object.hasOwn(next, path)) ctx.files[path] = next[path];
      else delete ctx.files[path];
    }
    ctx.state.commit = next;
  }
  function merge(ctx, target) {
    const git = ctx.ops.git;
    if (git.pending) throw Error("正在合并，请先完成或 git merge --abort");
    const incoming = lookup(git, target);
    if (!incoming) throw Error("找不到提交 " + target);
    if (ancestors(git, git.head).has(incoming)) return "Already up to date.";
    if (Object.keys(ctx.state.staged).length || ctx.dirty(behaviorFile) || ctx.files[behaviorFile] !== ctx.head()[behaviorFile]) {
      throw Error("合并前请提交或恢复发布配置的本地修改，现有草稿可以保留。");
    }
    if (ancestors(git, incoming).has(git.head)) {
      checkoutTree(ctx, git.commits[incoming].files);
      git.head = incoming;
      return "Fast-forward · main → " + incoming;
    }
    const ours = git.commits[git.head].files[behaviorFile].trimEnd();
    const theirs = git.commits[incoming].files[behaviorFile].trimEnd();
    git.pending = incoming;
    ctx.files[behaviorFile] = "<<<<<<< HEAD\n" + ours + "\n=======\n" + theirs + "\n>>>>>>> " + target + "\n";
    return "CONFLICT (content): " + behaviorFile + "\n解决冲突后 git add 并 git commit。";
  }
  function status(ctx) {
    const git = ctx.ops.git;
    const ours = ancestors(git, git.head), theirs = ancestors(git, git.tracking);
    const ahead = [...ours].filter((id) => !theirs.has(id)).length;
    const behind = [...theirs].filter((id) => !ours.has(id)).length;
    return "## main...origin/main [ahead " + ahead + ", behind " + behind + "]" +
      (git.pending ? "\n合并进行中 · " + git.pending : "") + "\n" + ctx.statusText();
  }
  function run(ctx, args, helpers) {
    const git = ctx.ops.git;
    const [verb, ...argv] = args;
    if (verb === "status" && argv.every((word) => ["--short", "-sb"].includes(word))) return status(ctx);
    if (verb === "fetch" && argv.join() === "origin") {
      git.tracking = git.remote;
      return "fetched origin/main → " + git.tracking;
    }
    if (verb === "merge" && argv.length === 1) {
      if (argv[0] !== "--abort") return merge(ctx, argv[0]);
      if (!git.pending) throw Error("当前没有正在进行的合并");
      ctx.files[behaviorFile] = ctx.head()[behaviorFile];
      delete ctx.state.buffers[behaviorFile];
      delete ctx.state.staged[behaviorFile];
      git.pending = null;
      return "merge aborted";
    }
    if (verb === "add" && argv.length) {
      const entries = argv.join() === "." ? ctx.changes(ctx.head(), ctx.files).filter((path) => !path.startsWith("tmp/"))
        : argv.map((path) => helpers.key(helpers.path(path)));
      for (const name of entries) if (!owns(ctx.files, name)) throw Error("未找到 " + name);
      for (const name of entries) ctx.state.staged[name] = ctx.files[name];
      return "已暂存 · " + (entries.join(", ") || "无变动");
    }
    if ((verb === "restore" || verb === "reset") && argv.length >= 2 && ["--staged", "HEAD"].includes(argv[0])) {
      for (const target of argv.slice(1).filter((part) => part !== "--")) delete ctx.state.staged[helpers.key(helpers.path(target))];
      return "已撤销选定文件的暂存";
    }
    if (verb === "commit" && argv.length === 2 && argv[0] === "-m" && argv[1].trim()) {
      const index = { ...ctx.head(), ...ctx.state.staged };
      const changed = ctx.changes(ctx.head(), index);
      if (git.pending && (!owns(ctx.state.staged, behaviorFile) || /^(<<<<<<<|=======|>>>>>>>)/m.test(index[behaviorFile]))) {
        throw Error("合并冲突尚未解决并暂存");
      }
      if (!git.pending && !changed.length) throw Error("没有已暂存的改动");
      const result = record(ctx, index, [git.head, ...(git.pending ? [git.pending] : [])], argv[1]);
      git.pending = null;
      return result;
    }
    if (verb === "revert" && argv.length === 1) {
      const target = git.commits[lookup(git, argv[0])];
      if (!target || target.id !== git.head || target.parents.length !== 1) throw Error("练习支持回退当前非合并提交");
      if (Object.keys(ctx.state.staged).length || ctx.changes(ctx.head(), ctx.files).some((path) => path === behaviorFile)) {
        throw Error("回退前请清理功能文件的工作区和暂存区");
      }
      const files = git.commits[target.parents[0]].files;
      checkoutTree(ctx, files);
      return record(ctx, files, [git.head], "Revert " + target.message);
    }
    if (verb === "log" && argv.every((word) => ["--oneline", "--graph", "--all", "--decorate"].includes(word))) {
      const reachable = ancestors(git, git.head);
      if (argv.includes("--all")) for (const item of ancestors(git, git.tracking)) reachable.add(item);
      return [...reachable].map((id) => {
        const item = git.commits[id];
        const names = [id === git.head && "HEAD -> main", id === git.tracking && "origin/main",
          ...Object.entries(git.localTags).filter(([, commit]) => commit === id).map(([name]) => name)].filter(Boolean);
        return (argv.includes("--graph") ? "* " : "") + id + (names.length ? " (" + names.join(", ") + ")" : "")
          + " " + item.message + (item.parents.length ? " [父提交 " + item.parents.join(", ") + "]" : "");
      }).join("\n");
    }
    if (verb === "show" && argv.length <= 1 && lookup(git, argv[0] || "HEAD")) {
      const item = git.commits[lookup(git, argv[0] || "HEAD")];
      return "commit " + item.id + "\n" + item.message + "\n" + behaviorFile + "\n" + item.files[behaviorFile];
    }
    if (verb === "ls-remote" && argv.join(" ") === "--refs origin") {
      return [git.remote + "\trefs/heads/main", ...Object.entries(git.remoteTags).map(([name, id]) => id + "\trefs/tags/" + name)].join("\n");
    }
    if (verb === "tag" && !argv.length) return Object.keys(git.localTags).join("\n") || "无本地标签";
    if (verb === "tag" && argv.length === 2 && argv[0] === "-d" && argv[1] === tag) {
      if (!owns(git.localTags, tag)) throw Error("本地标签不存在");
      delete git.localTags[tag];
      return "Deleted tag " + tag;
    }
    if (verb === "tag" && argv[0] === tag && argv.length <= 2) {
      if (owns(git.localTags, tag)) throw Error("本地标签已存在");
      const id = lookup(git, argv[1] || "HEAD");
      if (!id) throw Error("标签目标不存在");
      git.localTags[tag] = id;
      return tag + " → " + id;
    }
    if (verb === "push" && argv[0] === "origin") {
      if (argv.length === 2 && argv[1] === "main") {
        if (!ancestors(git, git.head).has(git.remote)) throw Error("[rejected] main -> main (non-fast-forward)。先 fetch 并合并远端。");
        git.remote = git.head;
        git.tracking = git.head;
        return "main -> origin/main · " + git.remote;
      }
      if (argv.length === 2 && argv[1] === tag) {
        const target = git.localTags[tag];
        if (!target) throw Error("本地标签不存在");
        if (owns(git.remoteTags, tag) && git.remoteTags[tag] !== target) throw Error("远端标签已存在且指向不同提交");
        git.remoteTags[tag] = target;
        return tag + " -> origin · " + target;
      }
      if (argv.join(" ") === "origin --delete " + tag && owns(git.remoteTags, tag)) {
        delete git.remoteTags[tag];
        return "已删除模拟远端标签 " + tag;
      }
    }
    throw Error("未实现此 Git 命令。工单提示列出了可用命令。");
  }
  function evidence(ctx) {
    const git = ctx.ops.git;
    if (git.pending || git.remote !== git.head || git.remoteTags[tag] !== git.remote) return "远端 main 和 " + tag + " 仍未对齐当前发布提交。";
    const remote = git.commits[git.remote].files;
    const problem = behaviorProblem(remote);
    if (problem) return problem;
    if (git.tested !== remote[behaviorFile] || ctx.files[behaviorFile] !== remote[behaviorFile]) return "请测试当前待发布版本。";
    const extras = ctx.changes(ctx.baseline, remote).filter((file) => file !== behaviorFile);
    return extras.length ? "发布包含无关文件：" + extras.join(", ") : "";
  }
  return { init, run, test, evidence };
})();

