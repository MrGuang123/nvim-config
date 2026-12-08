"use strict";

const nativeModes = { n: "普通模式", i: "插入模式", c: "命令行模式", o: "操作符等待模式", t: "终端输入模式", x: "可视模式" };
const modeLabels = { ...nativeModes, v: "可视／选择模式", s: "选择模式" };
const modeStyles = { n: "normal", i: "insert", v: "visual", x: "visual", s: "visual", c: "command", t: "command" };
const libraryEntries = {
  config: configurationMappings,
  native: referenceMappings.map((entry) => ({ ...entry, mode: nativeModes[entry.modes] })),
  plugins: pinnedPluginMappings.map((entry) => ({ ...entry, mode: nativeModes[entry.modes] })),
};
const libraryShortcuts = { 1: "config", 2: "native", 3: "plugins" };
const shortcuts = Object.values(libraryEntries).flat();
const preferred = ["save-control", "find-file", "grep-content", "terminal", "git-diff", "copy-code", "open-package", "lazygit"];
const legacyCategories = { "文件": "文件与缓冲区", "编辑": "编辑与寄存器", "终端": "终端与消息组织", "Git": "Git 与差异" };
const categoryOf = ({ category }) => legacyCategories[category] || category;
const guideFields = [
  ["when", "何时生效"],
  ["example", "效果示例"],
  ["tryIt", "怎么试"],
  ["compare", "区别对比"],
  ["note", "注意"],
];

function guideTexts(entry) {
  if (!entry.guide) return [];
  return guideFields.map(([key]) => entry.guide[key]).filter(Boolean);
}

function matchesPattern(text, pattern) {
  return Boolean(pattern && text && new RegExp(pattern.source, "iu").test(text));
}

const query = document.querySelector("#query");
const clearButton = document.querySelector("#clear-query");
const filters = [...document.querySelectorAll("[data-category]")];
const libraryButtons = [...document.querySelectorAll("[data-library]")];
const catalogAbout = document.querySelector("#catalog-about");
const expandGroupsButton = document.querySelector("#expand-groups");
const frequent = document.querySelector("#frequent");
const manualFilters = document.querySelector("#manual-filters");
const pluginIndex = document.querySelector("#plugin-index");
const resultCount = document.querySelector("#result-count");
const results = document.querySelector("#results");
const emptyState = document.querySelector("#empty-state");
const favoritesFilter = document.querySelector("#favorites-filter");
const storageNotice = document.querySelector("#storage-notice");
const actionStatus = document.querySelector("#action-status");
const copyDialog = document.querySelector("#manual-copy");
const copyValue = document.querySelector("#copy-value");
const newShortcutButton = document.querySelector("#new-shortcut");
const shortcutEditor = document.querySelector("#shortcut-editor");
const editorForm = document.querySelector("#shortcut-form");
const editorFields = editorForm.elements;
const editorTitle = document.querySelector("#editor-title");
const editorError = document.querySelector("#editor-error");
const deleteButton = document.querySelector("#delete-shortcut");
const deleteConfirmation = document.querySelector("#delete-confirmation");
const keepButton = document.querySelector("#keep-shortcut");
const openBackupButton = document.querySelector("#open-backup");
const backupDialog = document.querySelector("#backup-dialog");
const backupForm = document.querySelector("#backup-form");
const backupFile = document.querySelector("#backup-file");
const importButton = document.querySelector("#import-backup");
const backupResult = document.querySelector("#backup-result");

const dataStorageKey = "nvim-ytg-shortcut-data";
const legacyFavoritesKey = "nvim-ytg-shortcut-favorites";
const legacyCustomKey = "nvim-ytg-custom-shortcuts";
const backupVersion = 1;
const groups = filters.map((button) => button.dataset.category).filter((value) => value !== "all");
const categories = [...groups, ...Object.keys(legacyCategories)];
const categoryCounts = filters.map((button) => {
  const count = document.createElement("span");
  count.className = "category-count";
  button.append(" ", count);
  return [button.dataset.category, count];
});

for (const category of groups) {
  editorFields.category.add(new Option(category, category));
}

let activeCategory = "all";
let activeLibrary = "config";
let activePlugin = "";
let activeMode = "";
let activePanel = "";
let expanded = true;
const groupStates = new Map();
const openDetails = new Set();
let activeRow = null;
let favoritesOnly = false;
let copyInFlight = false;
let actionStatusTimer;
let editingId = null;
const savedData = readStoredData();
let customShortcuts = savedData.customShortcuts;
let favorites = new Set(savedData.favorites);

function allShortcuts() {
  return [...shortcuts, ...customShortcuts];
}

function readStoredJSON(key) {
  try {
    return JSON.parse(localStorage.getItem(key) ?? "null");
  } catch {
    return null;
  }
}

function readStoredData() {
  const data = readStoredJSON(dataStorageKey);
  if (isBackup(data)) {
    return data;
  }

  // 从旧版的两个存储位置读取已有记录，下次保存时使用新的格式。
  const previousShortcuts = readStoredJSON(legacyCustomKey);
  const previousFavorites = readStoredJSON(legacyFavoritesKey);
  const custom = Array.isArray(previousShortcuts) ? previousShortcuts.filter(isCustomShortcut) : [];
  const ids = new Set([...shortcuts, ...custom].map(({ id }) => id));

  return {
    customShortcuts: custom,
    favorites: Array.isArray(previousFavorites) ? previousFavorites.filter((id) => ids.has(id)) : [],
  };
}

function isCustomShortcut(shortcut) {
  return typeof shortcut?.id === "string" && /^custom-[0-9]+-[0-9]+$/.test(shortcut.id)
    && categories.includes(shortcut.category)
    && Array.isArray(shortcut.keys) && shortcut.keys.length === 1 && typeof shortcut.keys[0] === "string"
    && shortcut.keys[0].trim().length > 0 && shortcut.keys[0].length <= 48
    && typeof shortcut.title === "string" && shortcut.title.trim().length > 0 && shortcut.title.length <= 64
    && typeof shortcut.mode === "string" && shortcut.mode.trim().length > 0 && shortcut.mode.length <= 32
    && typeof shortcut.description === "string" && shortcut.description.length <= 200;
}

function isBackup(data) {
  if (data?.version !== backupVersion || !Array.isArray(data.customShortcuts) || !Array.isArray(data.favorites)) {
    return false;
  }

  const ids = new Set(shortcuts.map(({ id }) => id));
  for (const shortcut of data.customShortcuts) {
    if (!isCustomShortcut(shortcut) || ids.has(shortcut.id)) {
      return false;
    }
    ids.add(shortcut.id);
  }
  return data.favorites.every((id) => ids.has(id));
}

function backupData() {
  return { version: backupVersion, customShortcuts, favorites: [...favorites] };
}

function saveData() {
  try {
    localStorage.setItem(dataStorageKey, JSON.stringify(backupData()));
    storageNotice.hidden = true;
    return true;
  } catch {
    storageNotice.hidden = false;
    return false;
  }
}

function showBackupResult(message, isError = false) {
  backupResult.dataset.error = String(isError);
  backupResult.textContent = message;
}

function exportBackup() {
  const json = JSON.stringify(backupData(), null, 2) + "\n";
  const url = URL.createObjectURL(new Blob([json], { type: "application/json" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = "nvim-ytg-shortcuts.json";
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  showBackupResult("已生成备份文件。");
}

function mergeBackup(data) {
  const current = allShortcuts();
  const byId = new Map(current.map((shortcut) => [shortcut.id, shortcut]));
  const byBinding = new Map(current.filter((entry) => !entry.scope || entry.scope === "全局")
    .map((shortcut) => [bindingKey(shortcut), shortcut]));
  const aliases = new Map();
  const additions = [];

  for (const entry of data.customShortcuts) {
    const binding = bindingKey(entry);
    const existing = byId.get(entry.id) ?? byBinding.get(binding);
    if (existing) {
      aliases.set(entry.id, existing.id);
      continue;
    }

    const shortcut = {
      id: entry.id,
      category: entry.category,
      keys: [entry.keys[0]],
      title: entry.title,
      mode: entry.mode,
      description: entry.description,
    };
    additions.push(shortcut);
    byId.set(shortcut.id, shortcut);
    byBinding.set(binding, shortcut);
  }

  const nextFavorites = new Set(favorites);
  for (const id of data.favorites) {
    nextFavorites.add(aliases.get(id) ?? id);
  }

  const addedFavorites = nextFavorites.size - favorites.size;
  customShortcuts = [...customShortcuts, ...additions];
  favorites = nextFavorites;
  return { addedShortcuts: additions.length, addedFavorites };
}

async function importBackup(event) {
  event.preventDefault();
  const file = backupFile.files[0];
  if (!file || importButton.disabled) {
    return;
  }

  importButton.disabled = true;
  backupFile.disabled = true;
  try {
    let data;
    try {
      data = JSON.parse(await file.text());
    } catch {
      showBackupResult("无法读取 JSON 备份，请选择有效的 JSON 文件。", true);
      return;
    }

    if (!isBackup(data)) {
      showBackupResult("备份的版本或内容不符合要求。", true);
      return;
    }

    const { addedShortcuts, addedFavorites } = mergeBackup(data);
    const saved = saveData();
    render();
    const result = "导入完成，新增 " + addedShortcuts + " 条自定义快捷键和 " + addedFavorites + " 个收藏。";
    showBackupResult(saved ? result : result + " 本次打开期间有效，可以重新导出备份。");
  } finally {
    importButton.disabled = false;
    backupFile.disabled = false;
  }
}

function showStatus(message) {
  clearTimeout(actionStatusTimer);
  actionStatus.textContent = message;
  actionStatusTimer = setTimeout(() => {
    actionStatus.textContent = "";
  }, 2400);
}

function toggleFavorite(id, button) {
  const section = button.closest("#frequent") ?? results;
  const focusedRow = document.activeElement === activeRow;
  const previousIndex = focusedRow ? visibleRows().indexOf(activeRow) : -1;
  if (favorites.has(id)) {
    favorites.delete(id);
  } else {
    favorites.add(id);
  }

  saveData();
  render();
  if (focusedRow) {
    const rows = visibleRows();
    const nextRow = activeRow ?? rows[Math.min(previousIndex, rows.length - 1)];
    if (nextRow) highlightRow(nextRow, true);
    else favoritesFilter.focus();
    return;
  }

  // 列表重绘后恢复键盘焦点。被筛掉的条目退回收藏筛选按钮。
  const target = [...section.querySelectorAll('[data-favorite-id="' + id + '"]')]
    .find((item) => item.offsetParent !== null && (!item.closest("details") || item.closest("details").open)) ?? favoritesFilter;
  target.focus();
}

async function copyShortcut(shortcut, button) {
  if (copyInFlight || copyDialog.open) {
    return;
  }

  const separator = shortcut.keys[0] === "空格" ? " " : "";
  const text = shortcut.keys.join(separator);
  copyInFlight = true;
  try {
    await navigator.clipboard.writeText(text);
    showStatus("已复制 " + text);
  } catch {
    copyValue.value = text;
    // 让浏览器在对话框关闭后恢复到触发它的控件。
    (button.isConnected ? button : query).focus({ preventScroll: true });
    copyDialog.showModal();
    copyValue.select();
  } finally {
    copyInFlight = false;
  }
}

function setDeleteConfirmation(visible) {
  deleteConfirmation.hidden = !visible;
  deleteButton.setAttribute("aria-expanded", String(visible));
}

function openEditor(shortcut, trigger) {
  editingId = shortcut?.id ?? null;
  editorForm.reset();
  editorTitle.textContent = shortcut ? "编辑快捷键" : "新增快捷键";
  editorFields.keys.value = shortcut?.keys[0] ?? "";
  editorFields.title.value = shortcut?.title ?? "";
  editorFields.category.value = shortcut ? categoryOf(shortcut) : (activeCategory === "all" ? groups[0] : activeCategory);
  editorFields.mode.value = shortcut?.mode ?? "普通模式";
  editorFields.description.value = shortcut?.description ?? "";

  editorError.hidden = true;
  deleteButton.hidden = !shortcut;
  setDeleteConfirmation(false);
  trigger.focus({ preventScroll: true });
  shortcutEditor.showModal();
  editorFields.keys.focus();
}

function finishEditing(id, message) {
  shortcutEditor.close();
  if (activeLibrary !== "config") setLibrary("config");
  const entry = customShortcuts.find((item) => item.id === id);
  if (entry) groupStates.set(categoryOf(entry), true);
  render();
  const target = results.querySelector('[data-edit-id="' + id + '"]') ?? newShortcutButton;
  target.focus({ preventScroll: true });
  showStatus(message);
}

function normalizedKeys(value) {
  return value.trim().replace(/<leader>|<space>|\bspace\b/gi, "空格")
    .replace(/<c-([^>]+)>/gi, "Ctrl+$1")
    .replace(/ctrl\s*\+/gi, "Ctrl+")
    .replace(/Ctrl\+([A-Z])/g, (_, ch) => "Ctrl+" + ch.toLowerCase())
    .replace(/Ctrl\+_/g, "Ctrl+/")
    .replace(/\s+/g, "");
}

function bindingKey({ keys, mode }) {
  return JSON.stringify([normalizedKeys(keys.join("")), mode]);
}

function modesFor(shortcut) {
  if (shortcut.modes) return new Set(shortcut.modes.replace("v", "xs"));
  const names = { n: "普通", i: "插入", x: "可视", s: "选择", c: "命令行", t: "终端", o: "操作符等待" };
  return new Set(Object.entries(names).filter(([, name]) => shortcut.mode.includes(name)).map(([key]) => key));
}

function conflictingBinding(current, keys, mode) {
  if (current.scope && current.scope !== "全局") return false;
  if (normalizedKeys(current.keys.join("")) !== normalizedKeys(keys.join(""))) return false;
  const modes = modesFor({ mode });
  return current.mode === mode || [...modesFor(current)].some((value) => modes.has(value));
}

function saveShortcut(event) {
  event.preventDefault();
  const values = {};
  for (const [name, value] of new FormData(editorForm)) {
    values[name] = value.trim();
  }
  const missing = ["keys", "title", "mode"].find((name) => !values[name]);
  if (missing) {
    editorError.textContent = "请填写按键、用途和适用模式。";
    editorError.hidden = false;
    editorFields[missing].focus();
    return;
  }

  const keys = [values.keys];
  const conflict = allShortcuts().find((shortcut) => shortcut.id !== editingId && conflictingBinding(shortcut, keys, values.mode));
  if (conflict) {
    editorError.textContent = "与「" + conflict.title + "」的按键和模式相撞（" + (conflict.scope || "自定义记录") + "）。";
    editorError.hidden = false;
    editorFields.keys.focus();
    return;
  }

  const id = editingId ?? "custom-" + crypto.getRandomValues(new Uint32Array(2)).join("-");
  const shortcut = {
    id,
    category: values.category,
    keys,
    title: values.title,
    mode: values.mode,
    description: values.description,
  };
  customShortcuts = editingId
    ? customShortcuts.map((entry) => entry.id === editingId ? shortcut : entry)
    : [...customShortcuts, shortcut];

  saveData();
  finishEditing(id, editingId ? "已保存 " + values.title : "已添加 " + values.title);
}

function deleteShortcut() {
  customShortcuts = customShortcuts.filter(({ id }) => id !== editingId);
  favorites.delete(editingId);
  saveData();
  finishEditing(editingId, "已删除快捷键");
}

function appendHighlighted(element, text, pattern) {
  if (!pattern) {
    element.textContent = text;
    return;
  }

  let offset = 0;
  for (const match of text.matchAll(pattern)) {
    const mark = document.createElement("mark");
    mark.textContent = match[0];
    element.append(text.slice(offset, match.index), mark);
    offset = match.index + match[0].length;
  }
  element.append(text.slice(offset));
}

function makeShortcut(shortcut, compact = false, pattern) {
  const row = document.createElement("li");
  row.className = "shortcut";
  row.dataset.entryId = shortcut.id;
  if (!compact) row.tabIndex = -1;

  const keys = document.createElement("span");
  keys.className = "keys";
  for (const key of shortcut.keys) {
    const keycap = document.createElement("kbd");
    keycap.textContent = key;
    if (/^空格$|^(Ctrl|Shift|Alt|Meta|Cmd|Option)\+/i.test(key)) keycap.className = "key-modifier";
    keys.append(keycap);
  }

  const title = document.createElement(compact ? "button" : "strong");
  title.className = "shortcut-title";
  appendHighlighted(title, shortcut.title, pattern);

  const favorite = document.createElement("button");
  const isFavorite = favorites.has(shortcut.id);
  favorite.type = "button";
  favorite.className = "favorite-button";
  favorite.dataset.favoriteId = shortcut.id;
  favorite.setAttribute("aria-label", "收藏「" + shortcut.title + "」");
  favorite.setAttribute("aria-pressed", String(isFavorite));
  favorite.title = isFavorite ? "取消收藏" : "收藏";
  favorite.textContent = isFavorite ? "★" : "☆";
  favorite.addEventListener("click", () => toggleFavorite(shortcut.id, favorite));

  const actions = document.createElement("div");
  actions.className = "shortcut-actions";
  if (compact) {
    title.type = "button";
    title.addEventListener("click", () => {
      query.value = shortcut.keys.join("");
      query.focus();
      render();
    });
    actions.append(favorite);
    row.append(keys, title, actions);
    return row;
  }

  const info = document.createElement("div");
  info.className = "shortcut-info";
  info.append(title);
  if (shortcut.description) {
    const description = document.createElement("p");
    description.className = "description";
    appendHighlighted(description, shortcut.description, pattern);
    info.append(description);
  }
  if (shortcut.location || shortcut.guide) {
    const detail = document.createElement("details");
    detail.className = "mapping-details";
    const hasGuide = guideTexts(shortcut).length > 0;
    if (hasGuide) detail.classList.add("has-guide");
    const autoOpen = Boolean(pattern && guideTexts(shortcut).some((text) => matchesPattern(text, pattern)));
    let suppressAutoToggle = autoOpen && !openDetails.has(shortcut.id);
    detail.open = openDetails.has(shortcut.id) || autoOpen;
    detail.addEventListener("toggle", () => {
      if (!detail.isConnected) return;
      if (suppressAutoToggle) {
        suppressAutoToggle = false;
        if (detail.open) return;
      }
      if (detail.open) openDetails.add(shortcut.id);
      else openDetails.delete(shortcut.id);
    });
    const label = document.createElement("summary");
    label.textContent = hasGuide ? "用法与来源" : "来源与条件";
    detail.append(label);
    if (hasGuide) {
      const guideList = document.createElement("dl");
      guideList.className = "mapping-guide";
      for (const [fieldKey, fieldLabel] of guideFields) {
        const value = shortcut.guide[fieldKey];
        if (!value) continue;
        const item = document.createElement("div");
        item.className = "guide-item";
        item.dataset.field = fieldKey;
        const term = document.createElement("dt");
        term.textContent = fieldLabel;
        const desc = document.createElement("dd");
        if (fieldKey === "example") desc.className = "guide-example";
        appendHighlighted(desc, value, pattern);
        item.append(term, desc);
        guideList.append(item);
      }
      detail.append(guideList);
    }
    const meta = document.createElement("div");
    meta.className = "mapping-meta";
    if (shortcut.location) {
      const source = document.createElement("p");
      source.textContent = shortcut.source + " · " + shortcut.location;
      const command = document.createElement("code");
      appendHighlighted(command, shortcut.command ?? "", pattern);
      meta.append(source, command);
    }
    if (shortcut.runtime) {
      const status = document.createElement("p");
      status.textContent = "运行态 · " + shortcut.runtime;
      meta.append(status);
    }
    if (shortcut.practice) {
      const link = document.createElement("a");
      link.textContent = "相关练习";
      link.href = shortcut.practice === "incident" ? "./practice.html?play=incident" : "./practice.html?level=" + shortcut.practice;
      meta.append(link);
    }
    if (shortcut.source === "Neovim 0.12.6") {
      const file = shortcut.helpFile || shortcut.location.split(".txt")[0] + ".txt";
      addReferenceLink(meta, "打开原生帮助", "https://neovim.io/doc/user/" + file.replace(/\.txt$/, ".html"));
    }
    if (shortcut.plugin) {
      const plugin = installedPlugins.find(({ name }) => name === shortcut.plugin);
      if (plugin) addReferenceLink(meta, "打开锁定版本来源", plugin.src + "/blob/" + plugin.rev + "/" + shortcut.location.split(":")[0]);
    }
    if (["git-diff","find-file","grep-content","save-control","terminal-hide","native-repeat","go-definition","go-references",
      "signature-normal","native-visual-line","copy-code","native-ciquote","vertical-split","save-leader","codediff-select","oil-parent"].includes(shortcut.id)) {
      addReferenceLink(meta, "练这一题", "./practice.html?play=quiz&skill=" + shortcut.id);
    }
    detail.append(meta);
    info.append(detail);
  }

  const context = document.createElement("div");
  context.className = "shortcut-context";
  const modes = document.createElement("div");
  modes.className = "shortcut-modes";
  const modeEntries = shortcut.modes
    ? [...shortcut.modes].map((mode) => [mode, modeLabels[mode]])
    : [[modesFor(shortcut).values().next().value, shortcut.mode]];
  for (const [mode, label] of modeEntries) {
    const badge = document.createElement("span");
    badge.className = "mode";
    badge.dataset.mode = modeStyles[mode] ?? "other";
    badge.textContent = label;
    modes.append(badge);
  }
  context.append(modes);
  if (shortcut.scope) {
    const scope = document.createElement("span");
    scope.className = "scope-badge";
    if (shortcut.scope !== "全局" && shortcut.scope !== "原生") scope.classList.add("is-local");
    scope.textContent = shortcut.scope;
    context.append(scope);
  }

  const copy = document.createElement("button");
  copy.type = "button";
  copy.className = "copy-button";
  copy.textContent = "复制";
  copy.setAttribute("aria-label", "复制「" + shortcut.title + "」的按键");
  copy.addEventListener("click", () => copyShortcut(shortcut, copy));

  actions.append(copy, favorite);
  if (shortcut.id.startsWith("custom-")) {
    row.classList.add("custom-shortcut");
    const edit = document.createElement("button");
    edit.type = "button";
    edit.className = "edit-button";
    edit.dataset.editId = shortcut.id;
    edit.textContent = "编辑";
    edit.setAttribute("aria-label", "编辑「" + shortcut.title + "」");
    edit.addEventListener("click", () => openEditor(shortcut, edit));
    actions.append(edit);
  }
  row.append(keys, info, context, actions);
  return row;
}

function makeGroup(category, entries, open) {
  const group = document.createElement("details");
  group.className = "group catalog-group";
  group.open = open;
  const heading = document.createElement("summary");
  heading.textContent = category + " · " + entries.length;
  const list = document.createElement("ul");
  list.append(...entries.map((entry) => makeShortcut(entry)));
  group.append(heading, list);
  heading.addEventListener("click", () => {
    groupStates.set(category, !group.open);
  });
  group.addEventListener("toggle", () => {
    if (!group.open && group.contains(activeRow)) highlightRow(null);
  });
  return group;
}

function visibleRows() {
  return [...results.querySelectorAll(".catalog-group[open] .shortcut, .catalog-search-results .shortcut")];
}

function highlightRow(row, focus = false) {
  if (activeRow && activeRow !== row) {
    activeRow.classList.remove("shortcut-highlighted");
    activeRow.removeAttribute("aria-current");
  }
  activeRow = row;
  if (!row) return;
  row.classList.add("shortcut-highlighted");
  row.setAttribute("aria-current", "true");
  if (focus) {
    row.focus({ preventScroll: true });
    row.scrollIntoView({ block: "nearest" });
  }
}

function rank(entry, raw, key) {
  const sequences = [entry.keys.join(""), ...(entry.aliases || [])].map(normalizedKeys);
  if (sequences.includes(key)) return 0;
  if (entry.command === raw) return 1;
  if (entry.keys[0] === "空格" && entry.keys.slice(1).join("") === key) return 1;
  if (sequences.some((sequence) => sequence.startsWith(key))) return 2;
  if (sequences.some((sequence) => !sequence.startsWith(":") && sequence.includes(key))) return 2.5;
  if (/^[\x20-\x7e]{1,2}$/.test(raw)) return Infinity;
  const needle = raw.toLowerCase();
  if (entry.title?.toLowerCase().includes(needle)) return 3;
  if ([categoryOf(entry), entry.category, entry.plugin, entry.scope, entry.mode].some((field) => field?.toLowerCase().includes(needle))) return 4;
  if ([entry.command, entry.description].some((field) => field?.toLowerCase().includes(needle))) return 5;
  if (guideTexts(entry).some((field) => field.toLowerCase().includes(needle))) return 5.5;
  if ((raw.length >= 3 || /[/.:]/.test(raw)) && entry.location?.toLowerCase().includes(needle)) return 6;
  return Infinity;
}

function addReferenceLink(container, title, href) {
  const link = document.createElement("a");
  link.href = href;
  link.textContent = title;
  if (/^https?:\/\//.test(href)) {
    link.target = "_blank";
    link.rel = "noopener noreferrer";
  }
  container.append(link);
}

const helpDocs = {
  "blink.cmp": "doc/blink-cmp.txt", "codediff.nvim": "doc/codediff.txt", "conform.nvim": "doc/conform.txt",
  "gitsigns.nvim": "doc/gitsigns.txt", "incline.nvim": "doc/incline.nvim.txt", "lualine.nvim": "doc/lualine.txt",
  "mason.nvim": "doc/mason.nvim.txt", "mini.diff": "doc/mini-diff.txt", "mini.icons": "doc/mini-icons.txt",
  "mini.pairs": "doc/mini-pairs.txt", "nvim-lspconfig": "doc/configs.txt", "nvim-treesitter": "doc/nvim-treesitter.txt",
  "oil.nvim": "doc/oil.txt", "snacks.nvim": "doc/snacks.nvim.txt", "solarized-osaka.nvim": "doc/solarized-osaka.nvim.txt",
  "todo-comments.nvim": "doc/todo-comments.nvim.txt", "which-key.nvim": "doc/which-key.nvim.txt",
};

function librarySelect(target, label, values, previous, refresh) {
  const select = document.createElement("select");
  const caption = document.createElement("label");
  const name = document.createElement("span");
  name.textContent = label;
  select.dataset.filter = label;
  select.append(...values.map(([value, text]) => new Option(text, value)));
  select.value = previous;
  select.addEventListener("change", () => {
    refresh(select.value);
    render();
    target.querySelector('select[data-filter="' + label + '"]')?.focus();
  });
  caption.append(name, select);
  target.append(caption);
}

function setCategory(category) {
  activeCategory = category;
  for (const button of filters) {
    button.setAttribute("aria-pressed", String(button.dataset.category === category));
  }
}

function setPlugin(plugin) {
  activePlugin = plugin;
  activePanel = "";
  if (plugin) {
    expanded = true;
    groupStates.clear();
  }
}

function renderLibrary(raw) {
  manualFilters.hidden = activeLibrary === "config";
  manualFilters.replaceChildren();
  pluginIndex.hidden = activeLibrary !== "plugins";
  if (activeLibrary === "config") {
    catalogAbout.textContent = `2026-12-06 配置快照 · Neovim 0.12.6 · ${configurationMappings.length} 条内置记录`;
  } else if (activeLibrary === "native") {
    catalogAbout.textContent = `Neovim 0.12.6 · 日常高频原生快捷键（${referenceMappings.length} 条）· 完整帮助 `;
    addReferenceLink(catalogAbout, ":help quickref", "https://neovim.io/doc/user/quickref.html");
    addReferenceLink(catalogAbout, ":help index", "https://neovim.io/doc/user/index.html");
    librarySelect(manualFilters, "按模式", [["", "全部模式"], ...Object.entries(nativeModes)], activeMode, (value) => { activeMode = value; });
  } else {
    catalogAbout.textContent = "按 nvim-pack-lock.json 核对的 " + installedPlugins.length + " 个插件及锁定版本帮助";
    librarySelect(manualFilters, "选择插件", [["", "全部插件"], ...installedPlugins.map(({ name }) => [name, name])], activePlugin, setPlugin);
    if (activePlugin) {
      const panels = [...new Set(libraryEntries.plugins.filter(({ plugin }) => plugin === activePlugin).map(({ scope }) => scope))];
      if (panels.length) librarySelect(manualFilters, "选择面板", [["", "全部面板"], ...panels.map((scope) => [scope, scope])], activePanel,
        (value) => { activePanel = value; });
    }
    const needle = raw.toLowerCase();
    const listed = installedPlugins.filter((plugin) => activePlugin ? plugin.name === activePlugin :
      !needle || [plugin.name, plugin.description, plugin.rev, plugin.version].some((field) => field?.toLowerCase().includes(needle)));
    const panel = document.createElement("div");
    panel.className = "plugin-list";
    for (const plugin of listed) {
      const article = document.createElement("article");
      article.className = "plugin-card";
      const toggle = document.createElement("button");
      toggle.type = "button";
      toggle.className = "plugin-card-toggle";
      toggle.dataset.plugin = plugin.name;
      toggle.setAttribute("aria-pressed", String(activePlugin === plugin.name));
      const name = document.createElement("strong");
      name.textContent = plugin.name;
      const desc = document.createElement("span");
      desc.textContent = plugin.description + " · " + plugin.rev.slice(0, 10) + (plugin.version ? " · " + plugin.version : "");
      toggle.append(name, desc);
      toggle.addEventListener("click", () => {
        const next = activePlugin === plugin.name ? "" : plugin.name;
        setPlugin(next);
        if (next) {
          query.value = "";
          setCategory("all");
        }
        render();
        const newToggle = [...pluginIndex.querySelectorAll("[data-plugin]")].find((button) => button.dataset.plugin === plugin.name);
        (newToggle ?? manualFilters.querySelector("select")).focus();
      });
      article.append(toggle);
      addReferenceLink(article, "该版本帮助", plugin.src + "/blob/" + plugin.rev + "/" + (helpDocs[plugin.name] || "README.md"));
      panel.append(article);
    }
    const scroll = pluginIndex.firstElementChild?.scrollTop ?? 0;
    pluginIndex.replaceChildren(panel);
    pluginIndex.hidden = listed.length === 0;
    panel.scrollTop = scroll;
  }
}

function render() {
  const raw = query.value.trim();
  const key = normalizedKeys(raw);
  const records = activeLibrary === "config" ? [...configurationMappings, ...customShortcuts] : libraryEntries[activeLibrary];
  const ranked = records
    .filter((entry) => (!favoritesOnly || favorites.has(entry.id))
      && (activeLibrary !== "native" || !activeMode || entry.modes === activeMode)
      && (activeLibrary !== "plugins" || (!activePlugin || entry.plugin === activePlugin) && (!activePanel || entry.scope === activePanel)))
    .map((entry) => ({ entry, rank: raw ? rank(entry, raw, key) : 0 }))
    .filter((item) => Number.isFinite(item.rank))
    .sort((left, right) => left.rank - right.rank);
  const counts = new Map([["all", ranked.length]]);
  const matches = [];
  for (const { entry } of ranked) {
    const category = categoryOf(entry);
    counts.set(category, (counts.get(category) ?? 0) + 1);
    if (activeCategory === "all" || activeCategory === category) matches.push(entry);
  }
  for (const [category, count] of categoryCounts) count.textContent = counts.get(category) ?? 0;

  frequent.hidden = raw.length > 0 || favoritesOnly || activeCategory !== "all" || activeLibrary !== "config";
  if (!frequent.hidden) {
    const heading = document.createElement("h2");
    heading.id = "frequent-heading";
    heading.textContent = "常用 8 键";
    const frequentList = document.createElement("ul");
    frequentList.append(...preferred.map((id) => makeShortcut(configurationMappings.find((entry) => entry.id === id), true)));
    frequent.replaceChildren(heading, frequentList);
  }
  renderLibrary(raw);

  const content = document.createDocumentFragment();
  if (raw) {
    const list = document.createElement("ul");
    list.className = "catalog-search-results";
    const pattern = matches.length ? new RegExp(raw.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "giu") : null;
    list.append(...matches.map((entry) => makeShortcut(entry, false, pattern)));
    content.append(list);
  } else for (const category of groups) {
    const entries = matches.filter((entry) => categoryOf(entry) === category);
    if (entries.length > 0) content.append(makeGroup(category, entries, groupStates.get(category) ?? expanded));
  }

  const entryId = activeRow?.dataset.entryId;
  results.replaceChildren(content);
  highlightRow(visibleRows().find((row) => row.dataset.entryId === entryId) ?? null);
  expandGroupsButton.hidden = Boolean(raw) || matches.length === 0;
  expandGroupsButton.setAttribute("aria-pressed", String(expanded));
  expandGroupsButton.textContent = expanded ? "收起目录" : "展开全部";
  resultCount.textContent = matches.length + " 条快捷键";
  emptyState.hidden = matches.length > 0;
  if (matches.length === 0) {
    const noFavorites = favoritesOnly && favorites.size === 0;
    emptyState.querySelector("h2").textContent = noFavorites
      ? "还没有收藏快捷键"
      : "没有匹配的快捷键";
    let hint = "试试其他关键词，或切换到其他分类。";
    if (favoritesOnly) {
      hint = noFavorites
        ? "关闭「只看收藏」，点击快捷键右侧的星标。"
        : "试试其他关键词、切换分类，或关闭「只看收藏」。";
    }
    emptyState.querySelector("p").textContent = hint;
  }
  clearButton.disabled = query.value.length === 0;
}

function clearQuery() {
  query.value = "";
  query.focus();
  render();
}

openBackupButton.addEventListener("click", () => {
  backupForm.reset();
  showBackupResult("");
  openBackupButton.focus({ preventScroll: true });
  backupDialog.showModal();
});
document.querySelector("#close-backup").addEventListener("click", () => backupDialog.close());
document.querySelector("#export-backup").addEventListener("click", exportBackup);
backupForm.addEventListener("submit", importBackup);
backupFile.addEventListener("change", () => showBackupResult(""));

newShortcutButton.addEventListener("click", () => openEditor(null, newShortcutButton));
editorForm.addEventListener("submit", saveShortcut);
editorForm.addEventListener("input", () => { editorError.hidden = true; });
document.querySelector("#cancel-editor").addEventListener("click", () => shortcutEditor.close());
deleteButton.addEventListener("click", () => {
  setDeleteConfirmation(true);
  keepButton.focus();
});
keepButton.addEventListener("click", () => {
  setDeleteConfirmation(false);
  deleteButton.focus();
});
document.querySelector("#confirm-delete").addEventListener("click", deleteShortcut);

query.addEventListener("input", render);

query.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && !event.isComposing && query.value) {
    event.preventDefault();
    clearQuery();
  }
});

document.addEventListener("keydown", (event) => {
  if (event.defaultPrevented || event.isComposing || document.querySelector("dialog[open]")
    || event.ctrlKey || event.altKey || event.metaKey) {
    return;
  }

  const target = event.target instanceof Element ? event.target : null;
  if (target?.isContentEditable || target?.closest("input, textarea, select")) {
    return;
  }

  const key = event.key;
  if (key === "/") {
    event.preventDefault();
    query.focus();
    return;
  }

  const moveDown = key === "j" || key === "ArrowDown";
  const moveUp = key === "k" || key === "ArrowUp";
  if (moveDown || moveUp) {
    const rows = visibleRows();
    if (!rows.length) return;
    const index = rows.indexOf(activeRow);
    const next = index < 0 ? 0 : Math.max(0, Math.min(rows.length - 1, index + (moveDown ? 1 : -1)));
    event.preventDefault();
    highlightRow(rows[next], true);
    return;
  }

  if (event.repeat) return;
  if (Object.hasOwn(libraryShortcuts, key)) {
    event.preventDefault();
    setLibrary(libraryShortcuts[key]);
    render();
    return;
  }

  if (!activeRow || activeRow.closest(".catalog-group:not([open])")) return;
  if (key === "y" || (key === "Enter" && !target?.closest("button, a[href], summary, [role='button']"))) {
    event.preventDefault();
    activeRow.querySelector(".copy-button").click();
  } else if (key === "s") {
    event.preventDefault();
    activeRow.focus({ preventScroll: true });
    activeRow.querySelector(".favorite-button").click();
  } else if (key === "o") {
    const detail = activeRow.querySelector(".mapping-details");
    if (!detail) return;
    event.preventDefault();
    detail.open = !detail.open;
    if (detail.open) openDetails.add(activeRow.dataset.entryId);
    else {
      openDetails.delete(activeRow.dataset.entryId);
      if (detail.contains(document.activeElement)) activeRow.focus({ preventScroll: true });
    }
    activeRow.scrollIntoView({ block: "nearest" });
  }
});

results.addEventListener("focusin", (event) => {
  const row = event.target.closest(".shortcut");
  if (row) highlightRow(row);
});

favoritesFilter.addEventListener("click", () => {
  favoritesOnly = !favoritesOnly;
  favoritesFilter.setAttribute("aria-pressed", String(favoritesOnly));
  render();
});

clearButton.addEventListener("click", clearQuery);

for (const button of filters) {
  button.addEventListener("click", () => {
    setCategory(button.dataset.category);
    if (activeCategory !== "all") groupStates.set(activeCategory, true);
    render();
  });
}

function setLibrary(library) {
  if (activeLibrary !== library) groupStates.clear();
  activeLibrary = library;
  setPlugin("");
  activeMode = "";
  setCategory("all");
  highlightRow(null);
  for (const control of libraryButtons) {
    control.setAttribute("aria-pressed", String(control.dataset.library === library));
  }
}
for (const control of libraryButtons) {
  control.addEventListener("click", () => {
    setLibrary(control.dataset.library);
    render();
  });
}
expandGroupsButton.addEventListener("click", () => {
  expanded = !expanded;
  groupStates.clear();
  render();
});

const searchBar = query.closest(".search-bar");
const cheatsheet = searchBar.closest(".cheatsheet");
function updateSearchHeight() {
  const root = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
  const specified = getComputedStyle(cheatsheet).getPropertyValue("--search-top");
  const topValue = parseFloat(specified);
  const top = Number.isNaN(topValue) ? 0.75 * root : (String(specified).includes("px") ? topValue : topValue * root);
  const height = Math.ceil(searchBar.getBoundingClientRect().height);
  const gap = (window.innerWidth >= 960 && window.innerWidth <= 1180 ? 1 : 0.75) * root;
  cheatsheet.style.setProperty("--search-height", `${height}px`);
  cheatsheet.style.setProperty("--search-offset", `${top + height + gap}px`);
}
updateSearchHeight();
if ("ResizeObserver" in window) {
  new ResizeObserver(updateSearchHeight).observe(searchBar, { box: "border-box" });
}
window.addEventListener("resize", updateSearchHeight);

const lastEntry = new URLSearchParams(location.search).get("entry");
const entry = shortcuts.find((shortcut) => shortcut.id === lastEntry);
if (entry) {
  const lib = Object.keys(libraryEntries).find((library) => libraryEntries[library].some(({ id }) => id === entry.id));
  setLibrary(lib);
  if (lib === "plugins" && entry.plugin) {
    setPlugin(entry.plugin);
    activePanel = entry.scope || "";
  }
  groupStates.set(categoryOf(entry), true);
  openDetails.add(entry.id);
}
render();
if (entry) {
  const row = results.querySelector('[data-entry-id="' + entry.id + '"]');
  if (row) {
    highlightRow(row);
    row.scrollIntoView({ block: "center" });
  }
}
