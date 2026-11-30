local M = {}
local api = vim.api
local store = require("dojo.store")
local links = {
	["]]"] = "6-3",
	["[["] = "6-3",
	[";f"] = "5-1",
	[";r"] = "5-2、5-3、5-5",
	[";;"] = "5-3",
	sf = "5-4",
	gd = "6-1",
	gD = "6-1",
	gy = "6-1",
	gr = "6-1",
	gI = "6-2",
	[";c"] = "6-2",
	K = "6-3",
	gK = "6-3",
	["<C-K>"] = "6-3",
	[";e"] = "6-4",
	["<C-J>"] = "6-4",
	["<leader>ca"] = "6-5",
	["<leader>cr"] = "6-6",
	["<leader>cR"] = "6-6",
	["<leader>f"] = "6-7",
	[";h"] = "7-1",
	["]c"] = "7-1",
	["[c"] = "7-1",
	["<leader>gh"] = "7-2",
	["<leader>gs"] = "7-2、7-3",
	["<leader>dv"] = "7-3",
	["<leader>gd"] = "7-1、7-3",
	[";g"] = "7-4、7-B",
	["<leader>gb"] = "7-5",
	["<leader>gB"] = "7-5",
	["<leader>go"] = "7-5",
	["<leader>gl"] = "7-5",
	["<leader>gL"] = "7-5",
	["<leader>dh"] = "7-5",
	["<leader>dH"] = "7-5",
	["<leader>cl"] = "8-1",
	["<leader>bd"] = "4-3",
	["\\\\"] = "4-3",
	["<C-_>"] = "4-4",
	["<C-/>"] = "4-4",
	["<leader>j"] = "4-4",
	["<leader>yf"] = "3-5",
	["<leader>yp"] = "3-5",
	["<leader>cc"] = "3-5",
}

function M.mastery()
	local track = require("dojo.track")
	local counts, levels, found = track.counts(), {}, {}
	for lhs, ids in pairs(links) do
		levels[track.key(lhs)] = ids
	end
	for _, mode in ipairs({ "n", "x", "i", "t", "o", "s", "c" }) do
		for _, map in ipairs(api.nvim_get_keymap(mode)) do
			if map.desc and map.desc ~= "" then
				local key = track.key(map.lhs)
				local count = counts[key] or 0
				found[key] = found[key]
					or {
						key = key,
						desc = map.desc,
						count = count,
						levels = levels[key],
						band = count >= 10 and "已掌握" or count > 0 and "偶尔使用" or "从未使用",
					}
			end
		end
	end
	local result = vim.tbl_values(found)
	table.sort(result, function(a, b)
		return a.key < b.key
	end)
	return result
end

local template = [==[
<!doctype html>
<html lang="zh-CN" data-theme="__THEME__">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Dojo 战绩</title>
<style>
:root{font-family:system-ui,sans-serif;line-height:1.6;color-scheme:light;--body:#f1f3f0;--panel:#fff;--ink:#16251e;--muted:#506356;--border:#dce5de;--accent:#286f59;--used:#d1eee0;--some:#f5eacb;--none:#edf0ed}
:root[data-theme=dark]{color-scheme:dark;--body:#121b18;--panel:#192622;--ink:#edf4ee;--muted:#b2c6b9;--border:#334a40;--accent:#84d3b0;--used:#20483b;--some:#4b4126;--none:#253630}
*{box-sizing:border-box}body{margin:0;background:var(--body);color:var(--ink)}main{max-width:1080px;margin:auto;padding:clamp(1rem,4vw,3rem)}header{margin-bottom:2rem;border-bottom:1px solid var(--border)}h1{font-size:clamp(2rem,6vw,4rem);line-height:1.12;margin:0 0 .8rem}h2{margin:0 0 1rem;font-size:1.3rem;color:var(--accent)}section{padding:1.3rem;margin:0 0 1rem;background:var(--panel);border:1px solid var(--border);border-radius:14px}p,small{color:var(--muted)}.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:.7rem}article{padding:.8rem;border:1px solid var(--border);border-radius:9px}progress{width:100%;accent-color:var(--accent)}.calendar{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:.3rem}.day{padding:.35rem;min-height:3.4rem;border:1px solid var(--border);border-radius:6px}.active,.used{background:var(--used)}.some{background:var(--some)}.none{background:var(--none)}table{border-collapse:collapse;width:100%;font-size:.92rem}td,th{border-bottom:1px solid var(--border);padding:.45rem;text-align:left}caption{text-align:left;color:var(--muted);padding-bottom:.5rem}input{margin-bottom:.6rem;padding:.4rem .5rem;width:min(100%,24rem)}code{overflow-wrap:anywhere}label{display:block}
</style>
</head>
<body>
<main>
<header><h1>Dojo 战绩</h1><p id="summary"></p></header>
<section id="empty" hidden><h2>开始练习</h2><p>在 Neovim 输入 <code>:Dojo</code> 选择关卡，或用 <code>:Dojo daily</code> 开始每日挑战。</p></section>
<section><h2>章节进度</h2><div id="chapters" class="grid"></div></section>
<section><h2>各关最佳成绩</h2><table><thead><tr><th>关卡</th><th>星级</th><th>按键</th><th>用时</th><th>通关次数</th><th>用时奖牌</th></tr></thead><tbody id="records"></tbody></table></section>
<section><h2>复习日历</h2><p>从今天起四周。标出的日期有待复习关卡。</p><div id="calendar" class="calendar"></div></section>
<section><h2>每日挑战打卡</h2><div class="grid" id="checkins"></div></section>
<section><h2>按键热力图</h2><label for="filter">筛选按键、说明或关卡</label><input id="filter" type="search">
<table><caption>最近 90 天 · 10 次起为已掌握，1–9 次为偶尔使用，0 次为从未使用</caption><thead><tr><th>按键</th><th>功能</th><th>掌握程度</th><th>次数</th><th>练习关卡</th></tr></thead><tbody id="keys"></tbody></table></section>
</main>
<script type="application/json" id="data">__DATA__</script>
<script>
const data = JSON.parse(document.getElementById("data").textContent);
const get = id => document.getElementById(id);
function node(parent, tag, text, cls) {
  const el = document.createElement(tag);
  if (text !== undefined) el.textContent = text;
  if (cls) el.className = cls;
  parent.append(el);
  return el;
}
get("summary").textContent = `连续打卡 ${data.streak.current || 0} 天 · 最长 ${data.streak.best || 0} 天`;
get("empty").hidden = data.records.length > 0;
for (const chapter of data.chapters) {
  const card = node(get("chapters"), "article");
  node(card, "strong", chapter.title);
  node(card, "div", `${chapter.cleared}/${chapter.total} 关 · ${chapter.stars} 星`);
  const bar = node(card, "progress");
  bar.max = chapter.total;
  bar.value = chapter.cleared;
  bar.setAttribute("aria-label", chapter.title + "通关进度");
}
for (const r of data.records) {
  const row = node(get("records"), "tr");
  for (const text of [r.id, "★".repeat(r.stars), r.best_keys, r.best_time.toFixed(1) + " 秒", r.plays, ({gold:"金牌",silver:"银牌",bronze:"铜牌"})[r.medal] || "—"]) node(row, "td", text);
}
if (!data.records.length) node(node(get("records"),"tr"),"td","暂无通关纪录").colSpan = 6;
for (const day of data.calendar) {
  const cell = node(get("calendar"), "div", undefined, "day" + (day.levels.length ? " active" : ""));
  node(cell, "strong", day.date.slice(5));
  if (day.levels.length) node(cell, "small", " " + day.levels.join("、"));
}
for (const day of data.checkins) node(get("checkins"), "article", day.date + " · " + day.score + " 分");
if (!data.checkins.length) node(get("checkins"), "p", "暂无打卡记录。");
const color = {"已掌握":"used","偶尔使用":"some","从未使用":"none"};
function renderKeys() {
  const query = get("filter").value.trim().toLowerCase();
  const body = get("keys");
  body.replaceChildren();
  for (const key of data.keys) {
    if (![key.key, key.desc, key.levels || ""].join(" ").toLowerCase().includes(query)) continue;
    const row = node(body, "tr");
    node(node(row,"td"), "code", key.key);
    node(row,"td",key.desc);
    node(row,"td",key.band,color[key.band]);
    node(row,"td",key.count);
    node(row,"td",key.band === "从未使用" ? key.levels || "—" : "—");
  }
}
get("filter").addEventListener("input", renderKeys);
renderKeys();
</script>
</body></html>
]==]

function M.generate()
	local engine = require("dojo.engine")
	local save, records, chapters, by_date, checkins, calendar = store.load(), {}, {}, {}, {}, {}
	local today = store.date()
	for index, chapter in ipairs(engine.chapters) do
		local ids = engine.ids(index)
		local item = { title = chapter[2], total = #ids, cleared = 0, stars = 0 }
		for _, id in ipairs(ids) do
			local record = save.levels[id]
			if record then
				if record.stars then
					item.cleared, item.stars = item.cleared + 1, item.stars + record.stars
					records[#records + 1] = vim.tbl_extend(
						"keep",
						{ id = id },
						record,
						{ best_keys = 0, best_time = 0, plays = 0 }
					)
				end
				if record.next_review then
					local day = record.next_review < today and today or record.next_review
					by_date[day] = by_date[day] or {}
					table.insert(by_date[day], id)
				end
			end
		end
		chapters[#chapters + 1] = item
	end
	for offset = 0, 27 do
		local day = store.date(offset, today)
		calendar[#calendar + 1] = { date = day, levels = by_date[day] or {} }
	end
	local dates = vim.tbl_keys(save.daily)
	table.sort(dates, function(a, b)
		return a > b
	end)
	for _, day in ipairs(dates) do
		local score = save.daily[day].score
		if score then
			checkins[#checkins + 1] = { date = day, score = score }
		end
	end
	local streak = vim.deepcopy(save.streak)
	if streak.last and streak.last < store.date(-1) then
		streak.current = 0
	end
	local payload = vim.json.encode({
		records = records,
		chapters = chapters,
		checkins = checkins,
		calendar = calendar,
		streak = streak,
		keys = M.mastery(),
	})
	payload = payload:gsub("<", "\\u003c"):gsub("&", "\\u0026")
	local page = template:gsub("__THEME__", vim.o.background):gsub("__DATA__", function()
		return payload
	end)
	local path = vim.fs.joinpath(vim.fn.stdpath("cache"), "dojo", "report.html")
	vim.fn.mkdir(vim.fs.dirname(path), "p", 448)
	assert(vim.fn.writefile(vim.split(page, "\n", { plain = true }), path, "b") == 0, "无法写入战绩报告")
	return path
end

function M.open()
	local path = M.generate()
	local process, err = vim.ui.open(path)
	if not process then
		vim.notify(
			"Dojo：无法打开浏览器，请手动打开 " .. path .. (err and "。" .. err or ""),
			vim.log.levels.WARN
		)
	end
end

return M
