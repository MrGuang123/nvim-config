"use strict";

const OpsContainers = (() => {
  const { physical, volume } = OrdersOps;
  const filesOf = (ctx) => ctx.files;
  const baseImage = (id, version, hasShell) => ({ id, version, hasShell });
  function mountPath(text) {
    return /^\s*-\s+(\S+):\/app\/config\.json:ro\s*$/m.exec(text)?.[1].replace(/^\.\//, "");
  }
  function composeConfig(files) {
    const text = files["compose.yaml"] || "";
    return {
      mount: mountPath(text),
      memory: Number(/^\s*mem_limit:\s*(\d+)m\s*$/m.exec(text)?.[1] || 128),
      command: /^\s*command:\s*(\[.*\])\s*$/m.exec(text)?.[1],
      imageName: /^\s*image:\s*(\S+)\s*$/m.exec(text)?.[1],
      text,
    };
  }
  function boot(files, container) {
    const source = files[container.mount] ?? null;
    container.config = source;
    container.oom = false;
    container.code = 0;
    container.running = false;
    if (container.command !== '["node", "/app/server.js"]') {
      container.code = 127;
      container.output = "exec: invalid start command";
    } else if (container.memory < 64) {
      container.code = 137;
      container.oom = true;
      container.output = "worker terminated: memory budget below 64 MiB";
    } else if (source === null) {
      container.code = 78;
      container.output = "/app/config.json: mounted source missing";
    } else {
      try {
        const config = JSON.parse(source);
        if (!Number.isInteger(config.port) || config.port !== 8080 || config.dataDir !== "/app/data") {
          throw Error("port must be 8080, dataDir must be /app/data");
        }
        container.running = true;
        container.output = "order-desk " + container.image.version + " listening on :8080";
      } catch (error) {
        container.code = 78;
        container.output = "invalid config: " + error.message;
      }
    }
  }
  function init(level, files) {
    if (level.startsWith("proxy-")) return { activeProxy: files[physical], checkedProxy: null,
      upstreamPort: 8081, reloaded: false };
    const crash = level.startsWith("exit-");
    const runtime = { nextImage: 2, nextContainer: 1, volume: { name: volume, orders: [101, 102, 103] },
      latest: baseImage("sha256:img1", level === "image-stale" || crash ? "1.1.0" : "1.0.0", !crash) };
    const image = crash ? runtime.latest : baseImage("sha256:img0", "1.0.0", true);
    runtime.container = create(files, runtime, image);
    return runtime;
  }
  function create(files, runtime, image = runtime.latest) {
    const config = composeConfig(files);
    if (config.imageName !== "order-desk:local") throw Error("compose.yaml 未指定工作区的 order-desk:local 镜像");
    const container = { id: "ctr-" + runtime.nextContainer++, image: { ...image }, volume: runtime.volume.name,
      mount: config.mount, memory: config.memory, command: config.command, configuration: config.text };
    boot(files, container);
    return container;
  }
  function build(ctx) {
    const files = filesOf(ctx);
    const runtime = ctx.ops.runtime;
    const yaml = composeConfig(files);
    const context = /^\s*context:\s*(\S+)\s*$/m.exec(yaml.text)?.[1];
    const copy = /^COPY --from=build (\/src\/[^\s]+) \/app\/$/m.exec(files.Dockerfile || "")?.[1];
    if (!context || !copy || ![".", "./legacy", "legacy"].includes(context)) throw Error("构建失败：检查 context 与构建阶段的 COPY 源");
    const root = context === "." ? "" : "legacy/";
    const artifact = root + copy.slice("/src/".length) + "VERSION";
    const version = files[artifact]?.trim();
    if (!/^\d+\.\d+\.\d+$/.test(version || "")) throw Error("构建失败：上下文中找不到 " + artifact);
    runtime.latest = { ...baseImage("sha256:img" + runtime.nextImage++, version, !ctx.level.startsWith("exit-")), artifact };
    return "Built order-desk:local · " + runtime.latest.id + " · /app/VERSION = " + version + "\n来源 " + artifact;
  }
  function proxyText(ctx) {
    return ctx.level === "proxy-mount" ? filesOf(ctx)["deploy/orders.conf"] : filesOf(ctx)[physical];
  }
  function proxyPort(text) {
    if (typeof text !== "string") return null;
    const stripped = text.replace(/#[^\n]*/g, "");
    const expected = /^\s*server\s*\{\s*listen\s+80\s*;\s*location\s+\/\s*\{\s*proxy_pass\s+http:\/\/orders:(\d+)\/?\s*;\s*\}\s*\}\s*$/;
    const port = Number(expected.exec(stripped)?.[1]);
    return port > 0 && port <= 65535 ? port : null;
  }
  function nginx(ctx, argv) {
    const runtime = ctx.ops.runtime;
    const disk = proxyText(ctx);
    if (argv.join(" ") === "-s reload") {
      if (!proxyPort(disk) || runtime.checkedProxy !== disk) throw Error("发布流程要求先对当前磁盘配置运行 nginx -t");
      runtime.activeProxy = disk;
      runtime.reloaded = true;
      return "signal process started · 已加载当前配置";
    }
    if (!["-t", "-T"].includes(argv.join(" "))) throw Error("支持 nginx -t、nginx -T、nginx -s reload");
    if (!proxyPort(disk)) throw Error("nginx: [emerg] 样例配置无效，检查 proxy_pass 和分号");
    if (argv[0] === "-t") runtime.checkedProxy = disk;
    return "nginx: configuration file /" + physical + " test is successful"
      + (argv[0] === "-T" ? "\n# /" + physical + "\n" + disk : "");
  }
  function inspect(container) {
    let command;
    try { command = JSON.parse(container.command || "[]"); }
    catch { command = container.command; }
    return JSON.stringify({
      Id: container.id, Image: container.image.id, State: { Status: container.running ? "running" : "exited",
        ExitCode: container.code, OOMKilled: container.oom },
      Config: { Cmd: command },
      HostConfig: { MemoryMiB: container.memory },
      Mounts: [{ Type: "volume", Name: container.volume, Destination: "/app/data" },
        { Type: "bind", Source: container.mount ? "/order-desk/" + container.mount : null,
          Destination: "/app/config.json", RW: false }],
    }, null, 2);
  }
  function exec(container, args) {
    if (!container.running) throw Error("container " + container.id + " is not running");
    if (!container.image.hasShell && ["sh", "bash", "/bin/sh", "cat"].includes(args[0])) {
      throw Error("executable not found in image: " + args[0]);
    }
    if (["cat /app/VERSION", "sh -c cat /app/VERSION", "/bin/sh -c cat /app/VERSION"].includes(args.join(" "))) return container.image.version;
    if (args.join(" ") === "cat /app/config.json") return container.config ?? "";
    if (args.join(" ") === "node /app/server.js --check") return container.output;
    if (args.length === 1 && ["sh", "/bin/sh"].includes(args[0])) {
      return "这是单命令沙盒。用 docker compose exec orders sh -c 'cat /app/VERSION' 检查产物。";
    }
    throw Error("此镜像沙盒只支持练习中展示的可执行程序和参数");
  }
  function docker(ctx, argv, helpers) {
    const runtime = ctx.ops.runtime;
    const proxy = ctx.level.startsWith("proxy-");
    const command = argv[0] === "compose" ? argv[1] : argv[0];
    const args = argv.slice(argv[0] === "compose" ? 2 : 1);
    if (proxy) {
      if (command === "inspect" && args.join() === "proxy") {
        return JSON.stringify({ Name: "proxy", Mounts: ctx.level === "proxy-mount" ? [{
          Type: "bind", Source: "/order-desk/deploy/orders.conf", Destination: "/" + physical, RW: false,
        }] : [] }, null, 2);
      }
      if (command === "exec" && args[0] === "proxy" && args[1] === "nginx") return nginx(ctx, args.slice(2));
      if (command === "exec" && args[0] === "proxy" && args[1] === "curl" && args.length === 3) return helpers.http(args[2]);
      if (command === "logs" && args.join() === "proxy") return proxyPort(runtime.activeProxy) === runtime.upstreamPort
        ? "proxy · upstream connected" : "connect() failed: orders:" + proxyPort(runtime.activeProxy);
      throw Error("代理场景支持 inspect、logs 或 exec proxy nginx/curl");
    }
    const container = runtime.container;
    if (command === "ps" && args.every((arg) => ["-a", "--all"].includes(arg))) {
      return "NAME    CONTAINER    IMAGE    STATUS\n" + (!container.running && !args.length ? "" :
        ["orders", container.id, container.image.id, container.running ? "running" : "exited (" + container.code + ")"].join("    "));
    }
    if (command === "logs" && args.join() === "orders") return container.output;
    if (command === "inspect" && args.join() === "orders") return inspect(container);
    if (command === "image" && args.join(" ") === "inspect order-desk:local") return JSON.stringify(runtime.latest, null, 2);
    if (command === "volume" && args.join(" ") === "inspect orders-data") return JSON.stringify(runtime.volume);
    if (command === "exec" && args[0] === "orders") return exec(container, args.slice(1));
    if (command === "cp" && args[0]?.startsWith("orders:") && args.length === 2) {
      const path = args[0].slice(7);
      const content = path === "/app/config.json" ? container.config : path === "/app/VERSION" ? container.image.version + "\n" : null;
      if (content === null) throw Error("容器内找不到 " + path);
      const destination = helpers.path(args[1]);
      if (!destination.startsWith("tmp/") && !destination.startsWith("order-desk/tmp/")) throw Error("请复制到沙盒 /tmp 或 ./tmp");
      ctx.files[helpers.key(destination)] = content;
      return "已复制 " + args[0] + " → /" + destination;
    }
    if (argv[0] !== "compose") throw Error("这个部署动作使用 docker compose");
    if (command === "build" && (!args.length || args.join() === "orders")) return build(ctx);
    if (command === "restart" && (!args.length || args.join() === "orders")) {
      boot(filesOf(ctx), container);
      return "Restarted " + container.id + " · " + container.image.id + " · " + container.output;
    }
    if (command === "up" && args.every((arg) => ["-d", "--detach", "--build", "--force-recreate", "orders"].includes(arg))) {
      const built = args.includes("--build") ? build(ctx) + "\n" : "";
      const recreate = args.includes("--force-recreate") || runtime.latest.id !== container.image.id
        || composeConfig(filesOf(ctx)).text !== container.configuration;
      if (recreate) runtime.container = create(filesOf(ctx), runtime);
      else if (!container.running) boot(filesOf(ctx), container);
      const current = runtime.container;
      return built + (recreate ? "Recreated " : "Reused ") + current.id + " · " + current.output;
    }
    throw Error("未实现此 Docker 命令。可运行 docker compose ps -a 查看工作负载。");
  }
  function http(ctx, target, path) {
    const runtime = ctx.ops.runtime;
    if (ctx.level.startsWith("proxy-")) {
      const port = target.startsWith("orders:") ? Number(target.split(":")[1]) : proxyPort(runtime.activeProxy);
      if (path !== "/health") return [404, { error: "unknown route" }];
      return port === runtime.upstreamPort ? [200, { ok: true, upstream: "orders:" + port }]
        : [502, { error: "Bad Gateway", upstream: "orders:" + port }];
    }
    const { container, volume } = runtime;
    if (!container.running) return [503, { ok: false, exit: container.code, log: container.output }];
    if (path === "/version") return [200, { version: container.image.version, image: container.image.id, container: container.id }];
    if (path === "/health") return [200, { ok: true, image: container.image.id, port: 8080 }];
    if (path === "/data") return [200, { volume: volume.name, orders: volume.orders }];
    return [404, { error: "unknown route" }];
  }
  function evidence(ctx) {
    const runtime = ctx.ops.runtime;
    if (ctx.level.startsWith("proxy-")) {
      if (proxyPort(runtime.activeProxy) !== runtime.upstreamPort) return "入口仍返回 502，检查重载后的实际上游。";
      if (!runtime.reloaded || runtime.activeProxy !== proxyText(ctx) || runtime.checkedProxy !== runtime.activeProxy) return "需要检查并加载当前源文件。";
      return "";
    }
    const { container, latest, volume } = runtime;
    if (!container.running) return container.output;
    if (container.image.version !== "1.1.0" || container.image.id !== latest.id) return "当前容器还未运行预期镜像 1.1.0。";
    if (container.volume !== volume.name || volume.orders.join() !== "101,102,103") return "已有订单数据卷未保留。";
    return "";
  }
  return { init, docker, nginx, http, evidence, proxyText };
})();

