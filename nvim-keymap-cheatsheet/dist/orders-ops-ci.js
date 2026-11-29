"use strict";

const OpsCI = (() => {
  const { tools, dep, lock } = OrdersOps;
  const ciFile = ".github/workflows/ci.yml";
  const root = "package.json";
  const workspace = "packages/web/package.json";
  const structure = "packages/web/src/order-label.js";

  function manifest(files, file) {
    try { return JSON.parse(files[file]); }
    catch { throw Error("package.json 不存在或 JSON 无效：" + file); }
  }
  function declarations(files, manager) {
    const rootJson = manifest(files, root);
    const app = manifest(files, workspace);
    const workspacePresent = manager === "pnpm"
      ? /^\s*-\s*['"]?packages\/\*['"]?\s*$/m.test(files["pnpm-workspace.yaml"] || "")
      : rootJson.workspaces?.includes("packages/*");
    if (!workspacePresent) throw Error("没有找到包含 packages/web 的工作区声明");
    if (rootJson.packageManager !== manager + "@" + tools[manager].version) throw Error("packageManager 与此项目的工具版本不一致");
    return app;
  }
  function expectedDependencies(files, manager) {
    const app = declarations(files, manager);
    const needs = /require\(["']picocolors["']\)/.test(files[structure] || "");
    if (!needs || app.dependencies?.[dep.name] !== dep.version) {
      throw Error("@order-desk/web 直接引用 picocolors，需要在本工作区声明 " + dep.name + "@" + dep.version);
    }
  }
  function matchesLock(source, manager) {
    if (!source) return false;
    if (manager === "npm") {
      try {
        const parsed = JSON.parse(source);
        return parsed.packages?.["packages/web"]?.dependencies?.[dep.name] === dep.version &&
          parsed.packages?.["node_modules/" + dep.name]?.version === dep.version;
      } catch { return false; }
    }
    const v = "1\\.1\\.1";
    if (manager === "yarn") return new RegExp('^"picocolors@npm:' + v + '":\\n\\s+version: ' + v + '\\s*$', "m").test(source);
    return new RegExp("specifier: " + v + "\\s+version: " + v + "\\s*$", "m").test(source);
  }
  function unwanted(files, manager) {
    return Object.keys(files).filter((path) => Object.values(tools).some(({ lock }) => lock === path.split("/").at(-1))
      && path !== tools[manager].lock);
  }
  function frozen(files, manager, cwd, command) {
    if (cwd !== "order-desk") throw Error("工作目录 /" + cwd + " 找不到根工作区锁文件 " + tools[manager].lock);
    if (command !== tools[manager].install) throw Error("CI 应执行 " + tools[manager].install + "，当前是 " + command);
    expectedDependencies(files, manager);
    if (!matchesLock(files[tools[manager].lock], manager)) throw Error(tools[manager].lock + " 与依赖声明不同步；冻结安装拒绝更新锁文件");
    const extra = unwanted(files, manager);
    if (extra.length) throw Error("发现其他包管理器生成的锁文件：" + extra.join(", "));
  }
  function fingerprint(files, manager) {
    const inputs = Object.keys(files).filter((file) => /^(src|tests|data|packages)\//.test(file)).sort()
      .map((file) => [file, files[file]]);
    return JSON.stringify([files[root], files[tools[manager].lock], files[ciFile],
      files["pnpm-workspace.yaml"], unwanted(files, manager), inputs]);
  }
  function install(ctx, argv) {
    const [manager, operation, ...args] = argv;
    const active = ctx.level.slice(3);
    if (operation === "--version" || operation === "-v") return tools[manager].version;
    if (argv.join(" ") === tools[active].install) {
      frozen(ctx.files, active, ctx.ops.cwd, argv.join(" "));
      return "PASS 冻结安装，锁文件保持不变";
    }
    if (operation === "add" && manager === "pnpm" && active === manager && args.join() === dep.name + "@" + dep.version) {
      if (ctx.ops.cwd !== "order-desk/packages/web") throw Error("请在 packages/web 声明直接依赖");
      const file = manifest(ctx.files, workspace);
      file.dependencies = { ...file.dependencies, [dep.name]: dep.version };
      ctx.files[workspace] = JSON.stringify(file, null, 2) + "\n";
      ctx.files[tools[manager].lock] = lock(manager);
      return "packages/web 声明 " + dep.name + "@" + dep.version + "，根锁文件已更新";
    }
    if (operation === "install" && !args.length) {
      if (ctx.ops.cwd !== "order-desk") throw Error("更新根锁文件前请回到工作区根目录");
      if (manager === active) expectedDependencies(ctx.files, manager);
      ctx.files[tools[manager].lock] = lock(manager);
      return "已生成 " + tools[manager].lock + (manager === active ? "" : "；项目指定的是 " + active);
    }
    if (operation === "ci" || operation === "install") throw Error("冻结安装需要采用本项目锁定的管理器与命令：" + tools[active].install);
    throw Error("此工单支持 --version、项目的冻结安装，以及本地 install 或指定的 add");
  }
  function run(ctx) {
    const manager = ctx.level.slice(3);
    const workflow = ctx.files[ciFile] || "";
    const directory = /^\s*-?\s*working-directory:\s*([^\n]+)$/m.exec(workflow)?.[1].trim();
    const command = /^\s*run:\s*([^\n]+)$/m.exec(workflow)?.[1].trim();
    ctx.ops.ci = { ok: false, message: "工作流需指定 working-directory 与 run", fingerprint: null };
    if (!directory || !command) return "FAIL " + ctx.ops.ci.message;
    const cwd = directory === "." || directory === "./" ? "order-desk" : "order-desk/" + directory.replace(/^\.\//, "");
    const output = "洁净 CI · /" + cwd + "\n$ " + command + "\n";
    try {
      frozen(ctx.files, manager, cwd, command);
      ctx.ops.ci.message = "冻结安装完成，正在检验订单工作区";
      return { output: output + "PASS 冻结安装", verifyWorkspace: fingerprint(ctx.files, manager) };
    } catch (error) {
      ctx.ops.ci.message = error.message;
      return output + "FAIL " + ctx.ops.ci.message;
    }
  }
  function finish(ctx, expected, success) {
    const manager = ctx.level.slice(3);
    if (expected !== fingerprint(ctx.files, manager)) {
      ctx.ops.ci = { ok: false, message: "运行期间文件有变更，请重跑 CI", fingerprint: null };
    } else ctx.ops.ci = { ok: success, message: success ? "安装与订单工作区回归通过" : "订单工作区回归失败", fingerprint: expected };
    return (ctx.ops.ci.ok ? "PASS " : "FAIL ") + ctx.ops.ci.message;
  }
  function evidence(ctx) {
    const manager = ctx.level.slice(3);
    return ctx.ops.ci?.ok && ctx.ops.ci.fingerprint === fingerprint(ctx.files, manager) ? "" : "请用当前保存版本通过 ci run。";
  }
  return { install, run, finish, evidence, unwanted };
})();

