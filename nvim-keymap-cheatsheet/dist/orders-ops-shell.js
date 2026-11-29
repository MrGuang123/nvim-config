"use strict";

const OpsShell = (() => {
  const { physical, tools } = OrdersOps;
  const elevated = "tmp/sudoedit-orders.conf";
  const endpoint = /^https?:\/\/(orders:\d+|proxy(?::80)?|localhost(?::\d+)?)(\/[a-z]+)$/;

  function init(level, files, head) {
    return {
      cwd: "order-desk", visited: false, checked: {}, ci: null, editor: null,
      runtime: /^(image|exit|proxy)-/.test(level) ? OpsContainers.init(level, files) : null,
      git: level.startsWith("release-") ? OpsGit.init(level, head) : null,
    };
  }
  function words(text) {
    const parts = text.match(/"[^"]*"|'[^']*'|[^\s"']+/g) || [];
    if (/["']/.test(text.replace(/"[^"]*"|'[^']*'/g, ""))) throw Error("引号未闭合");
    if (parts.some((part) => ["|", "&&", ";", ">", ">>", "||", "<"].includes(part))) throw Error("此终端逐条执行支持的命令");
    return parts.map((part) => /^["']/.test(part) ? part.slice(1, -1) : part);
  }
  function path(ctx, raw) {
    const names = raw.startsWith("/") ? [] : ctx.ops.cwd.split("/");
    for (const part of raw.split("/")) {
      if (!part || part === ".") continue;
      if (part === "..") names.pop();
      else if (/^[\w.-]+$/.test(part) && !["__proto__", "constructor", "prototype"].includes(part)) names.push(part);
      else throw Error("沙盒路径无效：" + raw);
    }
    return names.join("/");
  }
  const key = (name) => name.replace(/^order-desk\//, "");
  const inTmp = (name) => /^(?:order-desk\/)?tmp\/[^/]+$/.test(name);
  const repoAbsolute = (name) => /^(tmp|etc)\//.test(name) ? name : "order-desk/" + name;
  function read(ctx, name) {
    if (ctx.level === "proxy-mount" && name === physical) return OpsContainers.proxyText(ctx);
    return Object.hasOwn(ctx.files, name) ? ctx.files[name] : undefined;
  }
  function blocked(ctx, name) {
    if (name !== physical || !ctx.level.startsWith("proxy-")) return "";
    return ctx.level === "proxy-mount" ? "E212: 只读绑定挂载。用 docker inspect proxy 查看宿主机源文件。"
      : "E212: 权限不足。用 :w /tmp/orders.conf 保留缓冲区，然后使用授权的 sudoedit。";
  }
  function write(ctx, name, content) {
    const reason = blocked(ctx, name);
    if (reason) throw Error(reason);
    ctx.files[name] = content;
  }
  function ex(ctx, command, text) {
    const [verb, ...args] = words(command.trim().replace(/^:/, ""));
    const source = ctx.state.file;
    if (verb === "e" && args.length === 1) {
      const file = key(path(ctx, args[0]));
      if (read(ctx, file) === undefined) throw Error("未找到沙盒文件 " + args[0]);
      return { output: "已打开 " + args[0], open: file };
    }
    if (verb === "w" && args.length === 1) {
      const destination = path(ctx, args[0]);
      if (!inTmp(destination)) throw Error("另存副本支持 /tmp/<文件名> 或项目根目录的 tmp/<文件名>");
      write(ctx, key(destination), text);
      return { output: "已写入 /" + destination + "；原缓冲区保留。" };
    }
    if (verb === "wq" && !args.length && source === elevated && ctx.ops.editor) {
      if (ctx.files[physical] !== ctx.ops.editor.before) throw Error("宿主机配置已变更，需要重新打开 sudoedit");
      write(ctx, elevated, text);
      ctx.files[physical] = text;
      delete ctx.files[elevated];
      delete ctx.state.buffers[elevated];
      delete ctx.state.buffers[physical];
      ctx.ops.editor = null;
      return { output: "sudoedit 已应用临时副本到 /" + physical, open: physical };
    }
    if (verb === "w" && !args.length) return { save: true };
    throw Error("此编辑器命令支持 :w、:w /tmp/<文件>、:e <文件>；sudoedit 临时副本支持 :wq");
  }
  function preview(ctx, request) {
    const m = endpoint.exec(request);
    const location = m ? m[2] : request;
    const target = m ? m[1] : "";
    if (!["/health", "/version", "/data", "/ci", "/release"].includes(location)) {
      return [404, { error: "未知沙盒端点" }];
    }
    if (ctx.level.startsWith("ci-")) return location === "/ci" ? [ctx.ops.ci?.ok ? 200 : 503,
      { state: ctx.ops.ci?.ok ? "passed" : "failed", detail: ctx.ops.ci?.message || "尚未运行 CI" }] : [404, { error: "此关使用 /ci" }];
    if (ctx.ops.git) {
      const { git } = ctx.ops;
      const tree = git.commits[git.remote].files;
      const behavior = (() => { try { return JSON.parse(tree[OrdersOps.behaviorFile]); } catch { return "配置无效"; } })();
      return location === "/release" ? [200, { main: git.remote, tags: git.remoteTags, behavior }] : [404, { error: "此关使用 /release" }];
    }
    return OpsContainers.http(ctx, target, location);
  }
  function http(ctx, raw) {
    const [code, body] = preview(ctx, raw);
    const result = JSON.stringify(body, null, 2);
    if (code === 200) {
      const endpointName = endpoint.exec(raw)?.[2] || raw;
      const upstream = endpoint.exec(raw)?.[1]?.startsWith("orders:");
      if (!upstream) ctx.ops.checked[endpointName] = result;
    }
    return "HTTP " + code + "\n" + result;
  }
  function directoryExists(ctx, name) {
    return ["order-desk", "tmp", "order-desk/tmp"].includes(name) ||
      Object.keys(ctx.files).some((file) => repoAbsolute(file).startsWith(name + "/"));
  }
  function approve(ctx, args) {
    const name = args.length === 1 ? key(path(ctx, args[0])) : "";
    if (ctx.level !== "proxy-host" || name !== physical) throw Error("sudoedit 无授权，或该文件来自只读绑定挂载。");
    if (ctx.ops.editor) throw Error("已有 sudoedit 临时副本；打开 /" + elevated + " 继续");
    ctx.ops.editor = { before: ctx.files[physical] };
    ctx.files[elevated] = ctx.files[physical];
    return { output: "已打开可写临时副本。编辑后用 :wq 应用授权文件。", open: elevated };
  }
  const gitObserve = (cmd, args) => cmd === "git" && ["status", "diff", "show", "log", "ls-remote"].includes(args[0]);
  function run(ctx, text) {
    const [command, ...args] = words(text);
    const helpers = { path: (name) => path(ctx, name), key, http: (name) => http(ctx, name) };
    if (["curl", "docker", "nginx", "ci"].includes(command) || gitObserve(command, args)) ctx.ops.visited = true;
    if (command === "pwd" && !args.length) return "/" + ctx.ops.cwd;
    if (command === "cd" && args.length === 1) {
      const dir = path(ctx, args[0]);
      if (!directoryExists(ctx, dir)) throw Error("目录不存在：/" + dir);
      ctx.ops.cwd = dir;
      return "/" + dir;
    }
    if (command === "ls" && args.length <= 1) {
      const dir = args[0] ? path(ctx, args[0]) : ctx.ops.cwd;
      if (!directoryExists(ctx, dir)) throw Error("目录不存在：/" + dir);
      const files = Object.keys(ctx.files).map(repoAbsolute).filter((file) => file.startsWith(dir + "/"));
      return [...new Set(files.map((file) => file.slice(dir.length + 1).split("/")[0]))].sort().join("\n") || "目录为空";
    }
    if (command === "cat" && args.length === 1) {
      const file = read(ctx, key(path(ctx, args[0])));
      if (file === undefined) throw Error("找不到文件 " + args[0]);
      return file;
    }
    if (["nvim", "vim"].includes(command) && args.length === 1) {
      const file = key(path(ctx, args[0]));
      if (read(ctx, file) === undefined) throw Error("找不到文件 " + args[0]);
      return { output: "打开 " + args[0], open: file };
    }
    if (command === "curl" && args.length === 1) return http(ctx, args[0]);
    if (command === "sudoedit") return approve(ctx, args);
    if (ctx.level.startsWith("ci-")) {
      if (command === "ci" && args.join() === "run") return OpsCI.run(ctx);
      if (Object.hasOwn(tools, command)) return OpsCI.install(ctx, [command, ...args]);
      if (command === "rm" && args.length === 1) {
        const file = key(path(ctx, args[0]));
        if (!OpsCI.unwanted(ctx.files, ctx.level.slice(3)).includes(file)) throw Error("只能移除误生成的其他包管理器锁文件。");
        if (ctx.dirty(file)) throw Error("该锁文件有未保存的编辑，请先处理。");
        delete ctx.files[file];
        return "已移除误生成的 " + file;
      }
    }
    if (ctx.ops.runtime) {
      if (command === "docker") return OpsContainers.docker(ctx, args, helpers);
      if (command === "nginx" && ctx.level.startsWith("proxy-")) return OpsContainers.nginx(ctx, args);
    }
    if (ctx.ops.git) {
      if (command === "npm" && args.join() === "test") return OpsGit.test(ctx);
      if (command === "git" && args[0] !== "diff") return OpsGit.run(ctx, args, helpers);
    }
    if (command === "clear" || command === "git" && ["diff", "status"].includes(args[0])) return undefined;
    throw Error("此沙盒命令未收录。请看当前工单的分层提示。");
  }
  function evidence(ctx) {
    if (ctx.level.startsWith("ci-")) return OpsCI.evidence(ctx);
    if (ctx.ops.git) return OpsGit.evidence(ctx);
    const problem = OpsContainers.evidence(ctx);
    if (problem) return problem;
    const paths = ctx.level.startsWith("image-") ? ["/version", "/health", "/data"]
      : ctx.level.startsWith("exit-") ? ["/health", "/data"] : ["/health"];
    for (const route of paths) {
      const [status, body] = preview(ctx, route);
      if (status !== 200 || ctx.ops.checked[route] !== JSON.stringify(body, null, 2)) {
        return "请用 curl " + route + " 或在预览中打开该端点，验证当前实例。";
      }
    }
    return "";
  }
  return { init, read, run, write, ex, preview, evidence, checkEndpoint: http };
})();

