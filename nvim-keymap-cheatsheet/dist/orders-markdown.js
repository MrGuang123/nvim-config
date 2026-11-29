"use strict";

const OrdersMarkdown = (() => {
  const linkPattern = () => /\[([^\]\n]+)\]\(([^\s)]+)\)/g;
  const anchor = (heading) => heading.trim().toLowerCase().replace(/[^\p{L}\p{N}\s_-]/gu, "").replace(/\s+/g, "-");

  function parse(markdown) {
    const blocks = [];
    let fence;
    for (const line of markdown.split("\n")) {
      const marker = /^\s*(`{3,}|~{3,})(.*)$/.exec(line);
      if (fence) {
        if (marker && marker[1][0] === fence.marker[0] && marker[1].length >= fence.marker.length && !marker[2].trim()) {
          blocks.push(fence);
          fence = null;
        } else fence.lines.push(line);
      } else if (marker) {
        fence = { type: "code", marker: marker[1], lines: [] };
      } else {
        const heading = /^(#{1,6})\s+(.*)$/.exec(line);
        blocks.push(heading ? { type: "heading", depth: heading[1].length, text: heading[2] }
          : { type: "line", text: line });
      }
    }
    return { blocks, balanced: !fence };
  }

  function resolve(file, target, files) {
    const base = "https://docs.invalid";
    let link, path;
    try {
      link = new URL(target, base + "/" + file);
      path = decodeURIComponent(link.pathname).slice(1);
    } catch { return null; }
    if (link.origin !== base) return null;
    if (["/orders", "/customers", "/api/v1/orders", "/api/v2/orders"].includes(link.pathname)) {
      return { route: link.pathname + link.search };
    }
    if (!path.endsWith(".md") || !Object.hasOwn(files, path)) return null;
    let id;
    try { id = decodeURIComponent(link.hash.slice(1)); } catch { return null; }
    if (id && !parse(files[path]).blocks.some((block) => block.type === "heading" && anchor(block.text) === id)) return null;
    return { file: path, id };
  }

  function inspect(level, files, options = {}) {
    const main = level === "orders" ? "docs/orders.md" : "docs/api.md";
    const paths = level === "orders" ? [main] : [main, "docs/runbook.md", "docs/changelog.md"];
    const legacyTarget = (options.legacyRequest || "GET /api/v1/orders?state=paid").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const legacyPattern = new RegExp("^\\s*" + legacyTarget + "(?:\\s+HTTP\\/[0-9.]+)?\\s*$");
    const links = [];
    const prose = [];
    const requests = [];
    let legacy = false;
    let validLinks = true;
    let changelog = false;
    for (const file of paths) {
      const parsed = parse(files[file]);
      validLinks &&= parsed.balanced;
      for (const block of parsed.blocks) {
        if (block.type === "code" && file === main) {
          legacy ||= block.lines.some((line) => legacyPattern.test(line));
          requests.push(...block.lines.map((line) => /^\s*GET\s+(\/api\/v2\/orders\?\S+)(?:\s+HTTP\/[0-9.]+)?\s*$/.exec(line)?.[1]).filter(Boolean));
        }
        if (block.type === "code") continue;
        if (file === main) prose.push(block.text);
        for (const match of block.text.matchAll(linkPattern())) {
          const target = resolve(file, match[2], files);
          validLinks &&= Boolean(target);
          if (file === main && target?.route) links.push(target.route);
          if (file === "docs/changelog.md" && target?.file === main && target.id.includes("v2")) changelog = true;
        }
      }
    }
    const paragraphs = prose.join("\n");
    return {
      level, links, legacy, requests, validLinks, changelog,
      defaultAll: /(?:默认|省略|未提供|不传|缺省|default|omit)[^。\n]{0,60}(?:全部|所有|all)/i.test(paragraphs),
      invalidAll: /(?:非法|不支持|未知|无效|unknown|invalid)[^。\n]{0,60}(?:全部|所有|all)/i.test(paragraphs),
      beforePage: /(?:先(?:按状态)?筛选[^。\n]{0,30}(?:再|后)分页|(?:筛选|filter)[^。\n]{0,30}(?:分页前|before pagin))/i.test(paragraphs),
    };
  }

  function render(file, files, root, navigate, targetId = "") {
    const { blocks, balanced } = parse(files[file]);
    root.replaceChildren();
    const appendInline = (parent, text) => {
      let start = 0;
      for (const match of text.matchAll(linkPattern())) {
        parent.append(text.slice(start, match.index));
        const target = resolve(file, match[2], files);
        const label = document.createElement(target ? "a" : "span");
        label.textContent = target ? match[1] : match[1] + "（链接无效）";
        if (target) {
          label.href = target.route ? "#preview=" + encodeURIComponent(target.route) : "#" + (target.id || "document");
          label.addEventListener("click", (event) => { event.preventDefault(); navigate(target); });
        }
        parent.append(label);
        start = match.index + match[0].length;
      }
      parent.append(text.slice(start).replace(/`([^`]+)`/g, "$1"));
    };
    for (let index = 0; index < blocks.length; index++) {
      const block = blocks[index];
      if (block.type === "code") {
        const pre = document.createElement("pre");
        pre.textContent = block.lines.join("\n");
        root.append(pre);
        continue;
      }
      if (!block.text.trim()) continue;
      if (block.type === "line" && block.text.startsWith("|")) {
        const table = document.createElement("table");
        let rowIndex = 0;
        while (blocks[index]?.type === "line" && blocks[index].text.startsWith("|")) {
          const cells = blocks[index++].text.trim().replace(/^\|/, "").replace(/\|$/, "").split("|");
          if (cells.every((cell) => /^\s*:?-+:?\s*$/.test(cell))) continue;
          const row = table.insertRow();
          for (const content of cells) {
            const cell = document.createElement(rowIndex === 0 ? "th" : "td");
            appendInline(cell, content.trim());
            row.append(cell);
          }
          rowIndex++;
        }
        index--;
        root.append(table);
        continue;
      }
      const element = document.createElement(block.type === "heading" ? "h" + Math.max(2, block.depth) : "p");
      if (block.type === "heading") element.dataset.anchor = anchor(block.text);
      appendInline(element, block.text);
      root.append(element);
    }
    if (!balanced) root.append("Markdown 围栏未闭合");
    if (targetId) [...root.querySelectorAll("[data-anchor]")].find((node) => node.dataset.anchor === targetId)?.scrollIntoView();
  }
  return { inspect, render };
})();
