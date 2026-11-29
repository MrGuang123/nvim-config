"use strict";

const OrdersOps = (() => {
  const compose = (context = ".", mount = "./deploy/orders.json", memory = "128m") =>
    "services:\n  orders:\n    image: order-desk:local\n    build:\n      context: " + context +
    "\n    command: [\"node\", \"/app/server.js\"]\n    mem_limit: " + memory +
    "\n    volumes:\n      - orders-data:/app/data\n      - " + mount + ":/app/config.json:ro\nvolumes:\n  orders-data:\n";
  const dockerfile = "FROM node:22 AS build\nWORKDIR /src\nCOPY . .\nRUN npm run build\nFROM node:22-slim\nWORKDIR /app\nCOPY --from=build /src/dist/ /app/\n";
  const config = (port = 8080) => JSON.stringify({ port, dataDir: "/app/data" }, null, 2) + "\n";
  const proxy = (port) => "server {\n  listen 80;\n  location / {\n    proxy_pass http://orders:" + port + ";\n  }\n}\n";
  const physical = "etc/nginx/conf.d/orders.conf";
  const volume = "orders-data";
  const behaviorFile = "release/behavior.json";
  const behavior = (status, retries) => JSON.stringify({ statusFilter: status, retries }) + "\n";
  const sources = {
    npm: "https://docs.npmjs.com/cli/v11/commands/npm-ci/",
    yarn: "https://yarnpkg.com/cli/install",
    pnpm: "https://pnpm.io/cli/install",
    restart: "https://docs.docker.com/reference/cli/docker/compose/restart/",
    up: "https://docs.docker.com/reference/cli/docker/compose/up/",
    exec: "https://docs.docker.com/reference/cli/docker/container/exec/",
    cp: "https://docs.docker.com/reference/cli/docker/container/cp/",
    mounts: "https://docs.docker.com/engine/storage/bind-mounts/",
    nginx: "https://nginx.org/en/docs/switches.html",
    sudoedit: "https://man7.org/linux/man-pages/man8/sudoedit.8.html",
    push: "https://git-scm.com/docs/git-push",
    merge: "https://git-scm.com/docs/git-merge",
  };
  const tools = { npm: { version: "11.4.2", lock: "package-lock.json", install: "npm ci" },
    yarn: { version: "4.9.2", lock: "yarn.lock", install: "yarn install --immutable" },
    pnpm: { version: "10.11.0", lock: "pnpm-lock.yaml", install: "pnpm install --frozen-lockfile" } };
  const dep = { name: "picocolors", version: "1.1.1" };
  function manifest(name, manager, dependencies = {}) {
    return JSON.stringify({ name, private: true, packageManager: manager + "@" + tools[manager].version,
      ...(manager !== "pnpm" && name === "order-desk" ? { workspaces: ["packages/*"] } : {}), dependencies }, null, 2) + "\n";
  }
  function lock(manager, version = dep.version) {
    if (manager === "npm") return JSON.stringify({ name: "order-desk", lockfileVersion: 3, packages: {
      "": { name: "order-desk", workspaces: ["packages/*"] },
      "packages/web": { name: "@order-desk/web", dependencies: { [dep.name]: version } },
      ["node_modules/" + dep.name]: { version },
    } }, null, 2) + "\n";
    if (manager === "yarn") return '__metadata:\n  version: 8\n\n"picocolors@npm:' + version + '":\n  version: ' + version + "\n";
    return "lockfileVersion: '9.0'\nimporters:\n  .: {}\n  packages/web:\n    dependencies:\n      picocolors:\n        specifier: " + version + "\n        version: " + version + "\n";
  }
  const specs = {};
  function add(id, group, variant, ticket, opening, action, evidence, hints, refs, files, route = "/health") {
    specs[id] = { group, variant, ticket, opening, action, evidence, hints, refs: refs.map((key) => [key, sources[key]]), files, route };
  }
  for (const [manager, { lock: file, install }] of Object.entries(tools)) {
    add("ci-" + manager, "本地能跑，CI 装不上", { npm: "npm · 工作目录", yarn: "Yarn · 过期锁文件", pnpm: "pnpm · 未声明依赖" }[manager],
      "让订单工作区从干净环境按锁文件安装并通过测试。保留团队约定的包管理器。",
      "运行 ci run，核对失败命令与当前工作目录。",
      "根据 packageManager、工作区和锁文件修复失败判定。", "ci run 通过且仓库只包含指定包管理器的锁文件。",
      ["先查 .github/workflows/ci.yml 和根目录 package.json，再核对子工作区。",
        "当前项目使用 " + install + "。本地的缓存不会用于模拟 CI。",
        { npm: "把 CI 的 working-directory 指到根目录，再运行 ci run。",
          yarn: "在根目录运行 yarn install 更新锁文件，比较差异，再运行 yarn install --immutable 与 ci run。",
          pnpm: "进入 packages/web，执行 pnpm add picocolors@1.1.1，随后运行 ci run。" }[manager]], [manager], {
        "package.json": manifest("order-desk", manager),
        "packages/web/package.json": manifest("@order-desk/web", manager, manager === "pnpm" ? {} : { [dep.name]: dep.version }),
        "packages/web/src/order-label.js": 'const colors = require("picocolors");\nexports.label = (status) => colors.green(status);\n',
        ".github/workflows/ci.yml": "name: order-desk\njobs:\n  verify:\n    steps:\n      - working-directory: " + (manager === "npm" ? "packages/web" : ".") + "\n        run: " + install + "\n",
        [file]: lock(manager, manager === "yarn" ? "1.0.0" : dep.version),
        ...(manager === "pnpm" ? { "pnpm-workspace.yaml": "packages:\n  - 'packages/*'\n" } : {}),
      }, "/ci");
  }
  for (const variant of ["stale", "context", "copy"]) {
    add("image-" + variant, "镜像构建完成，运行的还是旧版本",
      { stale: "旧容器", context: "构建上下文", copy: "多阶段复制" }[variant],
      "让订单服务运行 1.1.0，验证健康端点并保留订单数据卷。",
      "比较 /version、运行中的容器镜像 ID 和本地最新镜像。",
      "定位未重建的容器或构建产物来源，按证据修复。",
      "运行中镜像与本地正确镜像一致，版本为 1.1.0，健康端点通过，卷数据保留。",
      ["使用 docker compose ps、docker inspect orders 和 docker image inspect order-desk:local。",
        "docker compose restart 复用旧容器。先确认镜像内的版本，再决定是否重建。",
        "核对 compose.yaml 的 context 与 Dockerfile 最后一条 COPY。修复后可执行 docker compose up -d --build orders。"],
      ["restart", "up", "exec"], {
        "compose.yaml": compose(variant === "context" ? "./legacy" : "."),
        "Dockerfile": variant === "copy" ? dockerfile.replace("/src/dist/", "/src/legacy/dist/") : dockerfile,
        "dist/VERSION": "1.1.0\n",
        "legacy/dist/VERSION": "1.0.0\n",
        "deploy/orders.json": config(),
      }, "/version");
  }
  for (const variant of ["host", "mount"]) {
    add("proxy-" + variant, "Nginx 502 与写权限", variant === "host" ? "宿主机权限" : "只读绑定挂载",
      "从代理侧找出 502 根因，验证配置后恢复入口。保留编辑过的内容。",
      "查询代理端口、上游端口和生效配置。",
      "在正确的源文件修改 proxy_pass，先语法检查再重载。",
      "入口 /health 返回 200，实际加载的是当前已检查的配置。",
      ["先 curl http://orders:8081/health，再看 nginx -T。旧上游指向 8080。",
        "如果已编辑却无法保存，用 :w /tmp/orders.conf 保留副本。根据挂载信息或授权选择正确的源。",
        variant === "host" ? "执行 sudoedit /etc/nginx/conf.d/orders.conf，编辑临时副本，用 :wq 应用。然后 nginx -t 和 nginx -s reload。"
          : "docker inspect proxy 查看 Source。编辑 deploy/orders.conf，执行 nginx -t，再执行 nginx -s reload。"],
      ["mounts", "nginx", "sudoedit"], {
        [physical]: proxy(8080), ...(variant === "mount" ? { "deploy/orders.conf": proxy(8080),
          "compose.yaml": "services:\n  proxy:\n    image: nginx:1.27\n    volumes:\n      - ./deploy/orders.conf:/etc/nginx/conf.d/orders.conf:ro\n" } : {}),
      });
  }
  for (const variant of ["config", "mount", "memory"]) {
    add("exit-" + variant, "容器启动即退出，镜像无 Shell",
      { config: "启动配置", mount: "挂载路径", memory: "资源限制" }[variant],
      "恢复订单服务，保留已有数据卷。运行镜像为无 Shell 的发布镜像。",
      "观察启动退出码、启动命令、配置挂载和日志。",
      "判断是配置文件、挂载路径还是资源预算，修复并重新启动。",
      "新容器健康可读，启动参数正确，已有数据仍在。",
      ["docker compose ps -a；docker logs orders；docker inspect orders。",
        "docker cp orders:/app/config.json /tmp/startup.json 可读已退出容器的文件（文件存在时）。",
        "修复正确文件后用 docker compose up -d --force-recreate orders；最后 curl /health 和 /data。"],
      ["up", "exec", "cp", "mounts"], {
        "compose.yaml": compose(".", variant === "mount" ? "./deploy/missing.json" : "./deploy/orders.json", variant === "memory" ? "32m" : "128m"),
        "Dockerfile": dockerfile,
        "dist/VERSION": "1.1.0\n",
        "deploy/orders.json": variant === "config" ? '{ "port": "oops", "dataDir": "/app/data" }\n' : config(),
      });
  }
  for (const variant of ["diverged", "clean"]) {
    add("release-" + variant, "推送被拒、合并后发布", variant === "diverged" ? "双边冲突" : "干净发布",
      "将保留状态筛选和两次重试的订单版本发到模拟远端 main，并创建 v1.1.0。",
      "核对工作区、提交、上游分支与发布用例。",
      variant === "diverged" ? "获取远端提交、处理冲突并提交合并。" : "确认待发布提交和发布前测试。",
      "远端 main 与 v1.1.0 指向同一个通过发布测试的提交。",
      ["git status；git log --oneline --graph --all；git ls-remote --refs origin。",
        "用 git fetch origin 获取远端，再用 git merge origin/main 处理分叉。命中冲突时编辑实际文件与两侧行为。",
        "npm test；git push origin main；git tag v1.1.0；git push origin v1.1.0。错误暂存可用 git restore --staged <path>。"],
      ["push", "merge"], { [behaviorFile]: variant === "diverged" ? behavior(true, 1) : behavior(true, 2),
        "notes/release.md": "# 发布草稿\n\n保留这里的内部讨论。\n" }, "/release");
  }

  function install(levels, fixed) {
    for (const [id, spec] of Object.entries(specs)) {
      const base = { ...fixed, ...spec.files };
      const head = { ...base, "notes/debug.txt": "本地调试草稿\n" };
      if (id.startsWith("release-")) head["notes/release.md"] = "# 发布草稿\n";
      levels[id] = {
        ...spec, operations: true, title: spec.group + " · " + spec.variant, base, head, allowed: Object.keys(spec.files), required: [],
        compare: Object.keys(spec.files)[0],
        steps: [
          ["调查现场", spec.ticket, spec.opening, "在终端或应用预览复现当前异常，确认需要检查与修改的配置源。",
            spec.hints[0], "结合当前工作目录、容器/代理检查或 Git 历史输出判断真正生效的位置。", spec.hints[1]],
          ["修复并验证", spec.action, "完成配置或工作区修正并保存后，在终端重新验证运行态。", spec.evidence,
            spec.hints[1], "留意运行结果只反映已保存、已重载或已重建的实例状态。", spec.hints[2]],
          ["检查交付", "核对运行证据、差异与提交范围后提交评审。", "打开差异与评审面板确认只包含本次必要改动。", spec.evidence,
            "确认无关调试文件或临时草稿未被误暂存或误提交。",
            "查看 git status / 差异面板，对非本次必需的暂存文件先撤销暂存。",
            "按 空格 d v（或 ;g）打开评审面板核对改动范围，填写说明并提交评审。"],
        ],
      };
    }
  }

  return { specs, install, tools, dep, config, proxy, physical, volume, behaviorFile, behavior, lock };
})();

