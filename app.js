const ART={"home":"./home.png","focus":"./focus.png"};
(() => {
  "use strict";
  const app = document.getElementById("app");
  const storageKey = "zilu-app-v1";
  const num = n => Number(n).toLocaleString("en-US");
  const pad = n => String(n).padStart(2, "0");
  const dayKey = d => [d.getFullYear(), pad(d.getMonth() + 1), pad(d.getDate())].join("-");
  const asDate = key => new Date(key + "T12:00:00");
  const today = () => dayKey(new Date());
  const shift = (key, days) => {
    const d = asDate(key);
    d.setDate(d.getDate() + days);
    return dayKey(d);
  };
  const escapeHTML = s => String(s).replace(/[&<>"']/g, c =>
    ({"&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;"})[c]
  );
  const icons = ["🍅", "📘", "🌱", "💬"];
  const paths = {
    home: '<path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z"/>',
    focus: '<circle cx="12" cy="13.5" r="8"/><path d="M10 2h4m-2 0v3m7 2 1.5-1.5M12 13.5l3-3"/>',
    record: '<path d="M5 12h14M12 5v14"/>',
    calendar: '<rect x="3" y="5" width="18" height="16" rx="4"/><path d="M7 3v4m10-4v4M3 10h18m-13 5 2.5 2.5L16 13"/>',
    profile: '<circle cx="12" cy="7" r="4"/><path d="M4 21v-2a8 6 0 0 1 16 0v2z"/>',
    left: '<path d="m15 5-7 7 7 7"/>',
    right: '<path d="m9 5 7 7-7 7"/>',
    play: '<path d="M6 4v16l13-8z"/>',
    pause: '<path d="M8 5v14m8-14v14"/>',
    chart: '<path d="M4 20V11m8 9V4m8 16V8"/>',
    target: '<circle cx="11" cy="13" r="9"/><circle cx="11" cy="13" r="5"/><path d="M11 13 21 3m-4 0v4h4"/>',
    edit: '<path d="m15 5 4 4M4 20l4-1L21 6l-4-4L4 15z"/>',
    check: '<path d="m5 12 5 5L20 7"/>'
  };
  const svg = name => '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + paths[name] + '</svg>';


  const uid = () => globalThis.crypto?.randomUUID?.() || Date.now().toString(36) + "-" + Math.random().toString(36).slice(2);
  function initialState() {
    return {
      entries: [], goal: 6000, platform: 0, timer: null,
      platforms: ["番茄小说", "起点中文网", "晋江文学城", "其他"],
      plans: {}, inventory: [], focusMinutes: 25, focusWords: 2000, focusMode: "down"
    };
  }
  let state = initialState();
  let canStore = true;
  let storageIssue = "";
  let lastSnapshot;
  try {
    lastSnapshot = localStorage.getItem(storageKey);
    if (lastSnapshot) {
      const saved = JSON.parse(lastSnapshot);
      if (!saved || !Array.isArray(saved.entries) || !Array.isArray(saved.platforms)) throw new Error();
      Object.assign(state, saved);
    }
  } catch {
    canStore = false;
    if (lastSnapshot) storageIssue = "本地数据格式异常，原数据未覆盖。当前改动无法保存。";
  }
  const platforms = state.platforms;
  const warning = () => canStore ? "" : '<div class="store-warning" role="alert">' +
    (storageIssue || "无法保存到浏览器。当前改动仅在本页面有效，请前往「我的」导出备份。") + '</div>';
  function persist() {
    if (storageIssue) return false;
    try {
      const raw = localStorage.getItem(storageKey);
      if (lastSnapshot !== undefined && raw !== lastSnapshot) {
        storageIssue = "其他页面已更改数据。此页的改动未保存，请导出备份后刷新。";
        throw new Error();
      }
      const next = JSON.stringify(state);
      localStorage.setItem(storageKey, next);
      lastSnapshot = next;
      canStore = true;
      app.querySelector(".store-warning")?.remove();
      return true;
    } catch {
      canStore = false;
      if (!app.querySelector(".store-warning")) app.insertAdjacentHTML("afterbegin",warning());
      return false;
    }
  }

  let page = new URLSearchParams(location.search).get("page");
  if (!["home","profile","calendar","record","focus","stats","plans","inventory"].includes(page)) page = "home";
  let day = today();
  let selected = day;
  let platform = state.platform;
  let previousPage = "home";
  let mode = state.timer?.mode || state.focusMode || "down";
  let finishing = false;
  let editing = null;
  let removed = null;
  let difference = false;
  let noticeTimer;
  const byDate = key => state.entries.filter(e => e.day === key);
  const sum = (rows, field = "words") => rows.reduce((a,e) => a + (Number(e[field]) || 0), 0);
  const total = key => sum(byDate(key));
  const lastBook = p => state.entries.find(e => e.platform === p)?.book || "";
  const level = key => {
    const n = total(key);
    return "l" + (n === 0 ? 0 : Math.min(4, 1 + Math.floor(n / state.goal * 3)));
  };
  function streak() {
    const marked = new Set(state.entries.map(e=>e.day));
    let key = marked.has(day) ? day : shift(day,-1), days = 0;
    while (marked.has(key)) { days++; key = shift(key,-1); }
    return days;
  }
  function toast(message) {
    clearTimeout(noticeTimer);
    let t = app.querySelector(".toast");
    if (!t) {
      t = document.createElement("div");
      t.className = "toast";
      t.setAttribute("role", "status");
      app.appendChild(t);
    }
    t.textContent = message;
    noticeTimer = setTimeout(() => t.remove(), 2400);
  }
  const top = title => `<header class="topbar"><button data-act="back" aria-label="返回">${svg("left")}</button><h1>${title}</h1><span></span></header>`;
  const nav = () => `<nav class="nav" aria-label="主导航">${[
    ["home","今日"],["focus","专注"],["record","记字数"],["calendar","日历"],["profile","我的"]
  ].map(([k,v])=>`<button class="${k === "record" ? "add" : k === page ? "active" : ""}" aria-label="${v}" data-act="${k}" ${k === page ? 'aria-current="page"' : ""}>${svg(k)}${k === "record" ? "" : "<span>"+v+"</span>"}</button>`).join("")}</nav>`;
  function logs(key, title) {
    const rows = byDate(key);
    return `<section class="card logs">
      <div class="section-head"><h2>${title}</h2><small>${rows.length} 笔</small></div>
      ${rows.map(e => `<button class="log-row" data-act="edit" data-value="${escapeHTML(e.id)}" aria-label="编辑${escapeHTML(e.book || platforms[e.platform])}的${num(e.words)}字记录"><span class="icon p${e.platform}">${icons[e.platform] || "📚"}</span>
        <div><strong>${escapeHTML(e.book || platforms[e.platform])}</strong>
        <small>${e.book ? escapeHTML(platforms[e.platform]) : "未指定作品"}${e.minutes ? " · " + e.minutes + " 分钟" : ""}</small></div>
        <b>+${num(e.words)} 字</b>${svg("right")}</button>`).join("") || '<p class="empty">记下第一笔字数，就能点亮这一天。</p>'}
      </section>`;
  }
  const legend = () => `<div class="legend"><span>连续打卡 ${streak()} 天</span>少${[0,1,2,3,4].map(n=>'<i class="l'+n+'"></i>').join("")}多</div>`;
  function heat() {
    const weekday = (asDate(day).getDay() + 6) % 7;
    const cells = Array.from({length:126}, (_, n) => {
      const key = shift(day, n - 119 - weekday);
      return key > day ? '<i class="future"></i>' :
        `<i class="${level(key)}" title="${key} · ${num(total(key))} 字"></i>`;
    }).join("");
    return `<button data-act="calendar" class="card heat-teaser" aria-label="查看码字热力图">
      <span class="section-head"><h2>码字热力图</h2><span>近 18 周 ${svg("right")}</span></span>
      <div class="heat-grid" aria-hidden="true">${cells}</div>${legend()}</button>`;
  }
  function home() {
    const words = total(day), remaining = state.goal - words;
    const pct = Math.floor(words * 100 / state.goal);
    const hour = new Date().getHours();
    const timed = byDate(day).filter(e => e.minutes > 0);
    const minutes = sum(timed, "minutes");
    const speed = minutes ? num(Math.round(sum(timed)*60/minutes)) + " 字/时" : "—";
    const greeting = hour < 6 ? "夜深了" : hour < 12 ? "早上好" : hour < 14 ? "中午好" : hour < 18 ? "下午好" : "晚上好";
    const sub = remaining <= 0 ? "今天的目标已完成，辛苦啦！" : words ? "再写 " + num(remaining) + " 字就达标啦" : "今天，从第一笔字数开始吧";
    return `<div class="hero">
      <div class="greet"><h1>${greeting}，${escapeHTML(state.nickname || "作家大人")}</h1><p>${sub}</p></div>
      <img class="hero-art" src="${ART.home}" alt="桃桃在书桌前写作"></div>
      <div class="content">
        <section class="card summary">
          <div class="summary-row"><div class="ring" style="--pct:${Math.min(100,pct)}%"><b>${Math.min(100,pct)}%</b></div>
            <div class="totals"><small>今日码字</small><strong>${num(words)} <span>/ ${num(state.goal)} 字</span></strong>
            <p>专注 ${num(minutes)} 分钟 · 时速 ${speed}</p></div>
          </div>
          <div class="actions"><button data-act="focus" class="secondary">${svg("play")}${state.timer ? "查看专注" : "开始专注"}</button><button data-act="record" class="primary">${svg("record")}记字数</button></div>
        </section>
        <div class="core-shortcuts"><button data-act="plans">${svg("target")}目标计划</button><button data-act="stats">${svg("chart")}创作统计</button></div>
        ${logs(day, "今日记录")}${heat()}
      </div>`;
  }

  // Keep four shortcuts visible; additional platforms are available from the selector.
  const commonPlatforms = ["七猫小说","飞卢小说","未发布"];
  const el = id => app.querySelector("#" + id);
  function moreOptions(p) {
    return '<option value="" disabled ' + (p < 4 ? 'selected' : '') + '>选择更多平台</option>' +
      platforms.slice(4).map((name,i)=>`<option value="${i+4}" ${p===i+4?"selected":""}>${escapeHTML(name)}</option>`).join("") +
      commonPlatforms.filter(s=>!platforms.includes(s)).map(s=>`<option value="preset:${s}">${s}</option>`).join("") +
      '<option value="new">＋ 添加自定义平台</option>';
  }
  const bookOptions = p => [...new Set([...state.entries,...state.inventory].filter(e=>e.platform===p && e.book).map(e=>e.book))]
    .map(name=>`<option value="${escapeHTML(name)}"></option>`).join("");
  function record() {
    const duration = editing?.minutes || (finishing && Math.min(1440, Math.max(1, Math.round(elapsed()/60000)))) || "";
    const date = editing?.day || (previousPage === "calendar" ? selected : day);
    const book = editing?.book ?? (finishing ? state.timer.book : lastBook(platform));
    return `${top(editing ? "编辑记录" : "记录字数")}<div class="content">
      <section class="card">
        <div class="segmented entry-modes">
          <button data-act="entryMode" data-value="direct" class="active" aria-pressed="true">直接录入</button>
          <button data-act="entryMode" data-value="diff" aria-pressed="false">字数差值</button></div>
        <div id="diff-fields" hidden>
          <div class="field"><label for="before">码字前总字数</label><input type="text" inputmode="numeric" id="before" maxlength="9" placeholder="0"></div>
          <div class="field"><label for="after">码字后总字数</label><input type="text" inputmode="numeric" id="after" maxlength="9" placeholder="填写总字数"></div>
        </div>
        <div class="amount"><input id="words" aria-label="本次字数" inputmode="numeric" type="text" maxlength="7" placeholder="0" autocomplete="off" value="${editing?.words || ""}"><span>字</span></div>
        <div class="chips" id="quick-words">${[500,1000,2000].map(n=>`<button data-act="plus" data-value="${n}">+${n}</button>`).join("")}</div>
        ${finishing && state.timer.target ? `<p class="session-goal">本次目标 ${num(state.timer.target)} 字</p>`:""}
      </section>
      <section class="card"><h2>所属平台</h2><div class="platforms">
        ${platforms.slice(0,4).map((s,i)=>`<button class="${platform === i ? "selected" : ""}" data-act="choose" data-value="${i}" aria-pressed="${platform === i}"><span class="icon">${icons[i]}</span><span>${escapeHTML(s)}</span></button>`).join("")}
      </div>
      <div class="field more-platforms"><label for="more-platforms">更多平台</label>
        <select id="more-platforms">${moreOptions(platform)}</select></div>
      <div class="field" id="platform-entry" hidden>
        <input id="new-platform" aria-label="新平台名称" maxlength="20" placeholder="平台名称，最多 20 字"><button class="add-custom" data-act="addPlatform">添加</button>
      </div></section>
      <section class="card">
        <div class="field"><label for="book">所属作品</label><input id="book" list="known-books" type="text" maxlength="36" placeholder="选填" value="${escapeHTML(book)}"><datalist id="known-books">${bookOptions(platform)}</datalist></div>
        <div class="field"><label for="date">码字日期</label><input id="date" type="date" min="1900-01-01" max="${day}" value="${date}"></div>
        <div class="field"><label for="minutes">码字时长</label><input id="minutes" inputmode="numeric" type="text" maxlength="4" placeholder="分钟，选填" value="${duration}"></div>
      </section>
      <button class="primary" data-act="save">${editing?"保存修改":"保存记录"}</button>
      ${editing ? '<button class="secondary remove-record" data-act="delete">删除这笔记录</button>' : ""}</div>`;
  }

  function choosePlatform(p) {
    const book = el("book");
    if (!book.value || book.value === lastBook(platform)) book.value = lastBook(p);
    platform = p;
    el("known-books").innerHTML = bookOptions(p);
    el("more-platforms").innerHTML = moreOptions(p);
    el("platform-entry").hidden = true;
    app.querySelectorAll(".platforms button").forEach(x=>{
      const selected = +x.dataset.value === platform;
      x.classList.toggle("selected",selected);
      x.setAttribute("aria-pressed",selected);
    });
  }
  function registerPlatform(name) {
    const label = name.trim();
    if (!label || label.length > 20) {toast("请填写 1 至 20 字的平台名");return -1;}
    let id = platforms.indexOf(label);
    if (id < 0) {
      if (platforms.length >= 50) {toast("最多可添加 50 个平台");return -1;}
      id = platforms.push(label)-1;
      persist();
    }
    return id;
  }
  function addPlatform(name) {
    const index = registerPlatform(name);
    if (index < 0) return false;
    choosePlatform(index);
    el("new-platform").value = "";
    return true;
  }
  function updateDifference() {
    const a = el("before").value.trim(), b = el("after").value.trim();
    el("words").value = /^\d*$/.test(a) && /^\d+$/.test(b) && +b>+a ? +b - +a : "";
  }
  function changeEntryMode(diff) {
    if (diff === difference) return;
    difference = diff;
    const words = el("words");
    if (diff) {
      words.dataset.manual = words.value;
      updateDifference();
    } else if (!words.value) words.value = words.dataset.manual || "";
    words.readOnly = diff;
    el("quick-words").hidden = diff;
    el("diff-fields").hidden = !diff;
    app.querySelectorAll(".entry-modes button").forEach(x=>{
      const active = (x.dataset.value==="diff") === diff;
      x.classList.toggle("active",active);
      x.setAttribute("aria-pressed",active);
    });
  }
  function saveRecord() {
    const read = id => el(id).value.trim();
    if (difference) updateDifference();
    if (!/^\d{1,7}$/.test(read("words")) || +read("words") < 1)
      return toast(difference ? "请确保码字后总字数更高，差值不超过七位数" : "请填写本次新增的字数，最多七位");
    if (read("minutes") && (!/^\d+$/.test(read("minutes")) || +read("minutes") < 1 || +read("minutes") > 1440))
      return toast("时长请填写 1 至 1440 分钟，或留空");
    const key = read("date");
    if (!key || key > today() || key < "1900-01-01" || dayKey(asDate(key)) !== key) return toast("请选择有效的码字日期");
    if (el("more-platforms").value === "new" && !addPlatform(read("new-platform"))) return;
    const firstToday = key === today() && !total(key);
    const entry = {id: editing?.id || uid(), day:key, words:+read("words"), book:read("book"), minutes:+read("minutes"), platform};
    if (editing) Object.assign(editing,entry);
    else state.entries.unshift(entry);
    state.platform = platform;
    const target = finishing && state.timer?.target;
    if (finishing) state.timer = null;
    const ok = persist();
    const message = target ? (entry.words >= target ? "本轮目标达成！" : "本轮完成 " + num(entry.words) + " 字") :
      firstToday ? "已保存，今日打卡成功" : editing ? "记录已更新" : "记录已保存";
    navigate(previousPage === "stats" ? "stats" : key !== today() || previousPage === "calendar" ? "calendar" : "home",key);
    toast(ok ? message : "记录仅在本页有效，请导出备份");
  }
  function deleteRecord() {
    if (!editing || !confirm("删除这笔 " + num(editing.words) + " 字的记录？")) return;
    const index = state.entries.indexOf(editing);
    if (index < 0) return;
    removed = {index, entry: editing};
    state.entries.splice(index,1);
    persist();
    navigate(previousPage, editing.day);
  }
  function restoreRecord() {
    if (!removed) return;
    const {index,entry} = removed;
    if (!state.entries.some(e=>e.id === entry.id)) state.entries.splice(index,0,entry);
    removed = null;
    persist();
    render();
    toast("已撤销删除");
  }
  app.addEventListener("input", e => {
    if (page === "record" && difference && ["before","after"].includes(e.target.id)) updateDifference();
    if (page === "focus" && e.target.id === "focus-minutes") updateClock();
  });
  app.addEventListener("change", e => {
    const {id,value} = e.target;
    if (page === "record" && id === "more-platforms") {
      if (value === "new") {
        el("platform-entry").hidden = false;
        el("new-platform").focus();
      } else if (value.startsWith("preset:")) {
        if (!addPlatform(value.slice(7))) el("more-platforms").innerHTML = moreOptions(platform);
      } else choosePlatform(+value);
    }
    if (page === "focus" && id === "focus-platform") {
      const book = el("focus-book");
      const old = Number(e.target.dataset.index);
      if (!book.value || book.value === lastBook(old)) book.value = lastBook(+value);
      el("known-books").innerHTML = bookOptions(+value);
      e.target.dataset.index = value;
    }
  });

  function limitMs() {
    const raw = page === "focus" && el("focus-minutes")?.value;
    const minutes = /^\d{1,4}$/.test(raw) && +raw > 0 && +raw <= 1440 ? +raw : state.focusMinutes;
    return state.timer?.limit || minutes * 60000;
  }
  // Store elapsed active milliseconds plus the last start time. A throttled tab
  // or a locked phone can redraw the timer correctly without replaying ticks.
  function elapsed() {
    const t = state.timer;
    if (!t) return 0;
    const ms = t.ms + (t.start ? Math.max(0, Date.now() - t.start) : 0);
    return Math.min(ms, t.mode === "down" ? t.limit : 86400000);
  }
  function freeze() {
    if (!state.timer) return;
    state.timer.ms = elapsed();
    state.timer.start = 0;
    persist();
  }
  function startFocus() {
    const minutes = el("focus-minutes").value.trim();
    const target = el("focus-target").value.trim();
    if (mode === "down" && (!/^\d+$/.test(minutes) || +minutes < 1 || +minutes > 1440))
      return toast("请输入 1 至 1440 分钟");
    if (target && !/^\d{1,7}$/.test(target)) return toast("目标请填写整数或留空");
    state.focusMode = mode;
    state.focusWords = +target;
    state.platform = +el("focus-platform").value;
    if (mode === "down") state.focusMinutes = +minutes;
    state.timer = {mode, platform: state.platform, ms:0, start:Date.now(),
      limit: state.focusMinutes*60000, target:+target, book:el("focus-book").value.trim()};
    persist();
    render();
  }
  function focus() {
    const t = state.timer;
    const p = t?.platform ?? state.platform;
    const name = t?.book ?? lastBook(p);
    const rows = byDate(day).filter(r => r.minutes > 0);
    const done = t && elapsed() >= (mode === "down" ? t.limit : 86400000);
    const running = !!t?.start;
    const label = running ? "暂停" : t ? "继续" : "开始专注";
    const settings = t ? `<div class="focus-info"><strong>${escapeHTML(platforms[p])}${name ? " · " + escapeHTML(name) : ""}</strong>${t.target ? "<p>目标 " + num(t.target) + " 字</p>" : ""}</div>` :
      `<section class="card focus-options">
        <div class="focus-pair">
          <label id="limit-label" ${mode==="up" ? "hidden" : ""}>时长（分钟）<input id="focus-minutes" inputmode="numeric" maxlength="4" value="${state.focusMinutes}"></label>
          <label>目标（字）<input id="focus-target" inputmode="numeric" maxlength="7" placeholder="不限" value="${state.focusWords || ""}"></label>
        </div>
        <div class="field"><label for="focus-platform">所属平台</label><select id="focus-platform" data-index="${p}">${platforms.map((s,i)=>`<option value="${i}" ${p===i?"selected":""}>${escapeHTML(s)}</option>`).join("")}</select></div>
        <div class="field"><label for="focus-book">所属作品</label><input id="focus-book" list="known-books" type="text" maxlength="36" placeholder="选填" value="${escapeHTML(name)}"><datalist id="known-books">${bookOptions(p)}</datalist></div>
      </section>`;
    return `${top("专注监督")}<div class="content">
      <div class="segmented">${[["down","倒计时"],["up","正计时"]].map(([k,v])=>`<button aria-pressed="${mode===k}" class="${mode===k?"active":""}" data-act="mode" data-value="${k}">${v}</button>`).join("")}</div>
      <div class="timer" style="--pct:100%"><img class="focus-art" src="${ART.focus}" alt="戴着耳机的桃桃"><strong id="clock"></strong><small>${done ? "本轮已完成" : running ? "专注中" : t ? "已暂停" : mode === "down" ? "倒计时" : "正计时"}</small></div>
      ${settings}
      <div class="actions">
        ${done ? "" : `<button class="${t ? "secondary" : "primary"}" data-act="toggle">${svg(running ? "pause" : "play")}${label}</button>`}
        ${t ? '<button class="primary" data-act="finish">结束并记录</button>' : ""}
      </div>
      ${t ? '<button class="discard" data-act="discard">放弃本次专注</button>' : ""}
      <section class="card metrics"><div><strong>${num(sum(rows, "minutes"))} 分钟</strong><small>今日专注</small></div><div><strong>${rows.length} 次</strong><small>完成场次</small></div></section>
      </div>`;
  }
  function updateClock() {
    const clock = el("clock");
    if (!clock) return;
    const ms = elapsed(), limit = limitMs();
    const sec = mode === "down" ? Math.ceil((limit - ms)/1000) : Math.floor(ms/1000);
    const time = (sec >= 3600 ? pad(Math.floor(sec/3600))+":" : "") + pad(Math.floor(sec/60)%60) + ":" + pad(sec%60);
    if (clock.textContent !== time) clock.textContent = time;
    clock.parentElement.style.setProperty("--pct", (mode === "down" ? (1-ms/limit)*100 : ms % 3600000 / 36000) + "%");
  }
  function calendar() {
    const d = asDate(selected);
    const year = d.getFullYear(), month = d.getMonth();
    const first = new Date(year,month,1,12);
    const count = new Date(year,month+1,0).getDate();
    const monthKey = dayKey(first).slice(0,7);
    const rows = state.entries.filter(e => e.day.startsWith(monthKey));
    return `${top("码字热力图")}<div class="content"><section class="card">
      <div class="month-nav"><button data-act="prev" aria-label="上个月"${monthKey === "1900-01" ? " disabled" : ""}>${svg("left")}</button><b>${year} 年 ${month+1} 月</b><button data-act="next" aria-label="下个月"${monthKey === day.slice(0,7) ? " disabled" : ""}>${svg("right")}</button></div>
      <div class="month-grid">${[..."一二三四五六日"].map(w => "<span>"+w+"</span>").join("")}
      ${"<i></i>".repeat((first.getDay()+6)%7)}
      ${Array.from({length:count},(_,n)=>{
        const k = monthKey + "-" + pad(n+1);
        return `<button data-act="pick" data-value="${k}" class="${level(k)} ${k === selected ? "selected":""}" aria-label="${k}，${total(k)} 字" ${k>day?"disabled":""}>${n+1}</button>`;
      }).join("")}</div>${legend()}<p class="calendar-hint">记录字数即打卡，颜色越深，目标完成度越高。</p></section>
      <section class="card metrics"><div><strong>${num(sum(rows))} 字</strong><small>本月码字</small></div><div><strong>${new Set(rows.map(e=>e.day)).size} 天</strong><small>本月打卡</small></div></section>
      ${logs(selected, (month+1)+"月"+d.getDate()+"日 · "+num(total(selected))+" 字")}
      <button data-act="record" class="secondary">为这一天记字数</button></div>`;
  }

  let bellAudio;
function primeBell(){
 if(state.sound===false || !('AudioContext' in window || 'webkitAudioContext' in window)) return;
 try{
   bellAudio ||= new (window.AudioContext || window.webkitAudioContext)();
   if(bellAudio.state==='suspended')bellAudio.resume().catch(()=>{});
 }catch{}
}
function ringBell(){
 if (!bellAudio || state.sound===false) return;
 try{
   [660,880,1108].forEach((frequency,i)=>{
     const now=bellAudio.currentTime+i*.17, o=bellAudio.createOscillator(), g=bellAudio.createGain();
     o.frequency.value=frequency;o.connect(g);g.connect(bellAudio.destination);
     g.gain.setValueAtTime(.0001,now);g.gain.exponentialRampToValueAtTime(.14,now+.015);
     g.gain.exponentialRampToValueAtTime(.0001,now+.58);
     o.start(now);o.stop(now+.6);
   });
 }catch{}
}
app.addEventListener('click', e=>{if(e.target.closest('[data-act=toggle]'))primeBell()},true);
function profile(){
 const realDays=new Set(state.entries.map(e=>e.day));
 const record=sum(state.entries);
 const medals=[
  ['🌱','初次落笔',record>0,'首笔记录'],
  ['🪴','笔耕不辍',streak()>=7,'连续 7 天'],
  ['📚','积少成多',record>=10000,'累计 1 万字'],
  ['🏆','十万里程',record>=100000,'累计 10 万字']
 ];
 return top("我的")+ `<div class="content">
   <section class="card user-top"><img alt="" src="${ART.focus}"><div><h2>${escapeHTML(state.nickname||'作家大人')}</h2><small>已创作 ${num(realDays.size)} 天 · 累计 ${num(record)} 字</small></div></section>
   <div class="tool-grid">${[['plans','🎯','创作计划','目标与今日任务'],['inventory','📚','作品存稿','存稿与发布'],['stats','📊','创作统计','产量与时速'],['calendar','📅','打卡日历','连续 '+streak()+' 天']].map(([key,icon,label,hint])=>`<button data-act="${key}"><span>${icon}</span><div>${label}<small>${hint}</small></div></button>`).join('')}</div>
   <section class="card"><h2>创作勋章</h2>
    <div class="awards">${medals.map(([icon,title,on,rule])=>`<div class="${on?'earned':''}" aria-label="${title}，${on?'已获得':'未获得'}"><span>${icon}</span><b>${title}</b><small>${rule}</small></div>`).join('')}</div>
   </section>
   <section class="card prefs"><div class="field"><label for="nickname">我的称呼</label><input id="nickname" maxlength="12" placeholder="作家大人" value="${escapeHTML(state.nickname||'')}"></div>
    <div class="field"><label for="bell">专注结束提示音</label><input id="bell" type="checkbox" ${state.sound===false?'':'checked'}></div>
    <small>页面保持在前台时提醒。后台或锁屏时，浏览器可能会暂停提示音。</small>
    <button class="secondary" data-act="pref-save">保存设置</button>
   </section>
   <section class="card storage"><h2>数据与备份</h2>
   <p>${canStore?'记录只保存在当前浏览器。更换设备或清理浏览器前，请先备份。':'当前无法保存到浏览器，离开前请导出备份。'}</p>
   <div class="actions"><button class="primary" data-act="backup">导出备份</button><button class="secondary" data-act="restore">恢复备份</button></div>
   <input hidden id="backup-file" type="file" accept=".json,application/json">
   <button class="secondary" data-act="csv">导出字数明细 CSV</button>
   <p>备份含记录、平台、计划、存稿和偏好设置。计时中的任务需要先结束并保存。CSV 仅用于查看明细。</p></section>
   <footer>字律 · 1.0</footer></div>`;
}
function deliverFile(name,body,type){
 const url=URL.createObjectURL(new Blob([body],{type}));
 const a=document.createElement('a');a.download=name;a.href=url;document.body.append(a);a.click();a.remove();
 setTimeout(()=>URL.revokeObjectURL(url),90000);
}
function exportFull(){
 const data={...state,timer:null};
 deliverFile('字律备份-'+today()+'.json',JSON.stringify({app:'zilu',version:1,date:today(),data},null,2),'application/json');
}
function exportCSV(){
 const quote=val=>{
  let text=String(val);
  if(/^[\s\uFEFF]*[=+@\-＝＋＠－]/.test(text)||/^[\r\n\t]/.test(text)) text="'"+text;
  return '"'+text.replace(/"/g,'""')+'"';
 };
 const table=[['日期','平台','作品','字数','时长（分钟）','平均时速（字/小时）'],...state.entries.map(e=>[e.day,platforms[e.platform],e.book,e.words,e.minutes||'',e.minutes?Math.round(e.words*60/e.minutes):''])];
 deliverFile('码字记录-'+today()+'.csv','\uFEFF'+table.map(row=>row.map(quote).join(',')).join('\r\n'),'text/csv;charset=utf-8');
}
function parseBackup(raw){
 const obj=JSON.parse(raw), s=obj?.data;
 const requireOk=b=>{if(!b)throw new Error('invalid backup')};
 const int=(n,min=0,max=999999999)=>Number.isSafeInteger(n)&&n>=min&&n<=max;
 const str=(t,len=60)=>typeof t==='string'&&t.length<=len;
 const okday=d=>str(d,10)&&/^\d{4}-\d\d-\d\d$/.test(d)&&d>='1900-01-01'&&dayKey(asDate(d))===d;
 const id=v=>str(v,80)&&/^[A-Za-z0-9_-]+$/.test(v);
 requireOk(obj?.app==='zilu'&&obj.version===1&&s&&int(s.goal,1,999999));
 requireOk(Array.isArray(s.platforms)&&s.platforms.length>=4&&s.platforms.length<=50&&s.platforms.every(x=>str(x,20)&&x.trim())&&new Set(s.platforms).size===s.platforms.length);
 const validPlatform=p=>int(p,0,s.platforms.length-1);
 requireOk(validPlatform(s.platform)&&Array.isArray(s.entries)&&new Set(s.entries.map(e=>e.id)).size===s.entries.length);
 requireOk(s.entries.every(e=>id(e.id)&&okday(e.day)&&e.day<=today()&&int(e.words,1,9999999)&&validPlatform(e.platform)&&int(e.minutes,0,1440)&&str(e.book)));
 requireOk(s.nickname==null||str(s.nickname,12));
 requireOk(int(s.focusMinutes,1,1440)&&int(s.focusWords,0,9999999)&&['up','down'].includes(s.focusMode));
 checkPlanBackup(s,requireOk,int,str,okday,id,validPlatform);
 return {platforms:s.platforms,entries:s.entries.map(({id,day,book,words,minutes,platform})=>({id,day,book,words,minutes,platform})),platform:s.platform,goal:s.goal,timer:null,inventory:s.inventory,plans:s.plans,nickname:s.nickname||'',sound:s.sound!==false,focusMode:s.focusMode,focusMinutes:s.focusMinutes,focusWords:s.focusWords};
}
app.addEventListener('change',async e=>{
 if(e.target.id!=='backup-file')return;
 const file=e.target.files[0];e.target.value='';
 if(!file)return;
 if(file.size>24*1024*1024)return toast('备份文件过大');
 let restored;
 try{restored=parseBackup(await file.text())}catch{return toast('无法恢复，请选择有效的字律 JSON 备份')}
 if(state.timer)return toast('请先结束当前专注');
 if(!confirm('恢复 '+restored.entries.length+' 笔记录会替换当前浏览器中的记录和设置。请确认已备份现有数据，是否继续？'))return;
 try{localStorage.setItem(storageKey,JSON.stringify(restored))}catch{return toast('存储空间不足，未替换数据')}
 location.reload();
});
function handleExtra(act,value,b){
 if(act.startsWith('pl-'))return planActions(act,value,b);
 if(act==='pref-save'){
  state.nickname=app.querySelector('#nickname').value.trim().slice(0,12);state.sound=app.querySelector('#bell').checked;
  persist();if(state.sound){primeBell();ringBell()}render();toast(canStore?'设置已保存':'仅本次打开有效');
 }else if(act==='backup')exportFull();
 else if(act==='restore')state.timer?toast('请先结束当前专注'):app.querySelector('#backup-file').click();
 else if(act==='csv')exportCSV();
}

  // Standard daily target belongs to state.goal. Other targets can follow it automatically.
  function plTargets(goal = state.goal) {
    return {
      floor: Math.max(1, Math.round(goal / 3)),
      standard: goal,
      stretch: Math.min(999999, Math.round(goal * 5 / 3)),
      weekly: goal * 7,
      monthly: goal * 30
    };
  }
  const plInput = (id,label,value,digits = 6) =>
    `<div class="field"><label for="pl-${id}">${label}</label><input id="pl-${id}" inputmode="numeric" maxlength="${digits}" autocomplete="off" value="${Number(value)}"></div>`;
  const plRead = name => app.querySelector("#pl-" + name).value.trim();
  function plNumber(key,max,zero=false) {
    const value = plRead(key);
    if (!/^\d+$/.test(value) || Number(value) > max || !zero && Number(value) === 0) return null;
    return Number(value);
  }
  function plCommit(message) {
    const ok = persist();
    render();
    if (!ok) toast("改动仅在本页有效，请导出备份");
    else if (message) toast(message);
  }
  function plBar(value,goal) {
    return `<div class="pl-bar" aria-hidden="true"><i style="width:${Math.min(100,value*100/goal)}%"></i></div>`;
  }
  function plRemaining(value,goal) {
    return value >= goal ? "已达成" : "还差 " + num(goal - value) + " 字";
  }
  function plTaskBlock(key) {
    const tasks = (state.plans.tasks || []).map((task,index) => ({...task,index})).filter(t=>t.day===key);
    const title = key === today() ? "今日任务" : +key.slice(5,7)+" 月 "+Number(key.slice(8))+" 日";
    return `<div class="section-head"><h2>${title} <small>${tasks.filter(t=>t.done).length} / ${tasks.length}</small></h2>
      <div class="pl-tool"><button data-act="pl-prev" aria-label="前一天">${svg("left")}</button>
        <button data-act="pl-next" aria-label="后一天" ${key>=today()?"disabled":""}>${svg("right")}</button></div></div>
      <div class="pl-task-field"><input id="pl-task" aria-label="任务名称" maxlength="50" enterkeyhint="done" placeholder="例如，整理下一章细纲">
        <button data-act="pl-add" aria-label="添加任务">${svg("record")}</button></div>
      ${tasks.map(t=>`<div class="pl-task">
        <button data-act="pl-toggle" data-value="${t.index}" aria-pressed="${t.done}">
          <i>${t.done?svg("check"):""}</i><span>${escapeHTML(t.text)}</span></button>
        <button data-act="pl-delete" data-value="${t.index}" aria-label="删除任务">×</button></div>`).join("")}`;
  }
  function plans() {
    const key = today();
    const daily = total(key);
    const ref = asDate(key);
    const start = shift(key, -((ref.getDay()+6)%7));
    const monthEnd = new Date(ref.getFullYear(), ref.getMonth()+1, 0).getDate();
    const targets = {...plTargets(), ...state.plans, standard:state.goal};
    const period = (title,from,end,goal) => {
      const written = sum(state.entries.filter(e=>e.day>=from && e.day<=key));
      const days = title==="本周" ? 7 - ((ref.getDay()+6)%7) : monthEnd - ref.getDate()+1;
      return `<div class="pl-period"><div><b>${title}</b> <small>${from.slice(5).replace("-","/")} – ${end.slice(5).replace("-","/")}</small><strong>${num(written)} <small>/ ${num(goal)} 字</small></strong></div>
        ${plBar(written,goal)}<small>${plRemaining(written,goal)}${written<goal?" · 含今天日均 "+num(Math.ceil((goal-written)/days))+" 字":""}</small></div>`;
    };
    const tiers = [["floor","保底"],["standard","标准"],["stretch","挑战"]];
    return `${top("创作计划")}<div class="content">
      <section class="card">
        <div class="section-head"><h2>今日 <em class="pl-words">${num(daily)}</em> 字</h2>
          <button class="pl-small" data-act="pl-open" aria-expanded="false" aria-controls="pl-goals">调整目标</button></div>
        <div class="pl-tiers">${tiers.map(([id,label])=>`<div><b>${label}</b><strong>${num(targets[id])}</strong>${plBar(daily,targets[id])}<small>${plRemaining(daily,targets[id])}</small></div>`).join("")}</div>
        <div class="pl-form" id="pl-goals" hidden>
          <small>目标单位为字。每日标准同步到首页。</small>
          ${tiers.map(([id,label])=>plInput(id,"每日"+label,targets[id])).join("")}
          ${plInput("weekly","每周目标",targets.weekly,7)}
          ${plInput("monthly","每月目标",targets.monthly,8)}
          <div class="actions"><button class="secondary" data-act="pl-cancel">取消</button><button class="primary" data-act="pl-save">保存目标</button></div>
        </div>
      </section>
      <section class="card">
        ${period("本周",start,shift(start,6),targets.weekly)}
        ${period("本月",key.slice(0,8)+"01",key.slice(0,8)+monthEnd,targets.monthly)}
      </section>
      <section class="card" id="pl-tasks" data-day="${key}">${plTaskBlock(key)}</section>
      <button data-act="inventory" class="secondary">作品存稿 ${svg("right")}</button>
    </div>`;
  }
  function plWritten(platform,book) {
    return sum(state.entries.filter(e=>e.platform===platform && e.book===book));
  }
  function plStockForm(idx=-1) {
    const current = state.inventory[idx];
    const platform = current?.platform ?? state.platform;
    const book = current?.book || "";
    return `<h2>${current?"修改作品":"添加作品"}</h2>
      <div class="field"><label for="pl-platform">所属平台</label><select id="pl-platform">${platforms.map((p,i)=>`<option value="${i}" ${i===platform?"selected":""}>${escapeHTML(p)}</option>`).join("")}</select></div>
      <div class="field"><label for="pl-book">作品名</label><input id="pl-book" maxlength="36" list="pl-books" placeholder="选择或填写书名" value="${escapeHTML(book)}"><datalist id="pl-books">${bookOptions(platform)}</datalist></div>
      <small id="pl-matched">已记录 ${num(book ? plWritten(platform,book) : 0)} 字，自动计入存稿。</small>
      ${plInput("initial","初始存稿",current?.initial ?? 0,8)}
      ${plInput("published","累计已发",current?.published ?? 0,9)}
      ${plInput("daily","日更字数",current?.daily ?? state.goal)}
      <small>初始存稿只填使用字律前结余的字数。累计已发只填此后发布的总字数。</small>
      <div class="actions">${state.inventory.length ? '<button class="secondary" data-act="pl-close">取消</button>' : ''}<button class="primary" data-act="pl-stock" data-value="${idx}">保存作品</button></div>`;
  }
  function plStockRow(s,i) {
    const written = plWritten(s.platform,s.book);
    const balance = s.initial + written - s.published;
    const available = Math.max(0,balance);
    const days = Math.floor(available / s.daily);
    const label = balance < 0 ? "缺 "+num(-balance)+" 字" : available < s.daily ? "不足 1 天" : "可更 "+num(days)+" 天";
    return `<section class="card pl-stock">
      <div class="section-head"><div><h2>${escapeHTML(s.book)}</h2><small>${escapeHTML(platforms[s.platform])} · 日更 ${num(s.daily)} 字</small></div>
        <button data-act="pl-edit" data-value="${i}" class="pl-small">修改</button></div>
      <div class="pl-balance"><span>可用 <strong>${num(available)}</strong> 字</span><b class="${days<3?"low":""}">${label}</b></div>
      <div class="pl-parts"><div>初始 <strong>${num(s.initial)}</strong></div><div>已写 <strong>${num(written)}</strong></div><div>已发 <strong>${num(s.published)}</strong></div></div>
      <div class="pl-publish"><input type="text" id="pl-issued-${i}" inputmode="numeric" maxlength="9" placeholder="本次发布字数" aria-label="本次发布字数"><button class="pl-small" data-act="pl-issue" data-value="${i}">登记发布</button></div>
      <button class="pl-remove" data-act="pl-remove" data-value="${i}">移除作品</button>
    </section>`;
  }
  function inventory() {
    const existing = state.inventory.length;
    return `${top("作品存稿")}<div class="content">
      ${existing ? '<button class="secondary" data-act="pl-new">＋ 添加作品</button>' : ""}
      <section class="card pl-stock-form" id="pl-stock-form" ${existing?"hidden":""}>${existing?"":plStockForm()}</section>
      ${state.inventory.map(plStockRow).join("")}
      <small class="pl-note">同平台、同书名的码字记录会自动汇入存稿。登记发布只扣减存稿，不增加创作字数。</small>
      </div>`;
  }
  function plMatch() {
    const platform = Number(plRead("platform")), book = plRead("book");
    app.querySelector("#pl-matched").textContent = "已记录 " + num(book ? plWritten(platform,book) : 0) + " 字，自动计入存稿。";
  }
  app.addEventListener("input",event=>{
    if (event.target.id==="pl-book") plMatch();
    if (event.target.id==="pl-standard") {
      const next = plNumber("standard",999999);
      if (!next) return;
      for (const [id,n] of Object.entries(plTargets(next))) {
        if (id==="standard") continue;
        const field = app.querySelector("#pl-"+id);
        if (!field.dataset.manual && !state.plans[id]) field.value=n;
      }
    } else if (event.target.id?.startsWith('pl-') && event.target.closest("#pl-goals")) event.target.dataset.manual = "true";
  });
  app.addEventListener("change",event=>{
    if (event.target.id==="pl-platform") {
      app.querySelector("#pl-books").innerHTML = bookOptions(Number(plRead("platform")));
      plMatch();
    }
  });
  app.addEventListener("keydown",event=>{
    if (event.target.id==="pl-task" && event.key==="Enter" && !event.isComposing) {
      event.preventDefault();
      planActions("pl-add");
    }
  });
  function planActions(act,value,b) {
    if (!act.startsWith("pl-")) return;
    const idx = Number(value);
    const form = app.querySelector("#pl-stock-form");
    switch (act) {
      case "pl-open": {
        const goals = app.querySelector("#pl-goals");
        goals.hidden = !goals.hidden;
        b.setAttribute("aria-expanded",String(!goals.hidden));
        b.textContent = goals.hidden ? "调整目标" : "收起";
        break;
      }
      case "pl-cancel": case "pl-close": render(); break;
      case "pl-save": {
        const standard = plNumber("standard",999999), floor = plNumber("floor",999999), stretch = plNumber("stretch",999999);
        const weekly = plNumber("weekly",9999999), monthly = plNumber("monthly",99999999);
        if (!standard || !floor || !stretch || !weekly || !monthly) return toast("各项目标请填写正整数");
        if (floor > standard || stretch < standard) return toast("保底 ≤ 标准 ≤ 挑战，请调整");
        state.goal = standard;
        const defaults = plTargets();
        for (const [id,n] of Object.entries({floor,stretch,weekly,monthly})) {
          if (n===defaults[id]) delete state.plans[id];
          else state.plans[id] = n;
        }
        plCommit("目标已更新");
        break;
      }
      case "pl-prev": case "pl-next": case "pl-add": case "pl-toggle": case "pl-delete": {
        const box = app.querySelector("#pl-tasks");
        const tasks = state.plans.tasks || (state.plans.tasks=[]);
        const taskInput = app.querySelector("#pl-task");
        const key = box.dataset.day;
        let draft = taskInput.value;
        if (act==="pl-prev" || act==="pl-next") {
          const next = shift(key,act==="pl-prev"?-1:1);
          if (next > today() || next < "1900-01-01") return;
          box.dataset.day = next;
        } else {
          if (act==="pl-add") {
            const text = draft.trim();
            if (!text || text.length>50) return toast("请填写 1 至 50 字的任务");
            tasks.push({day:key,text,done:false});
            draft="";
          } else {
            if (!tasks[idx] || tasks[idx].day!==key) return;
            if (act==="pl-delete") {
              if (!confirm("删除这项任务？")) return;
              tasks.splice(idx,1);
            } else tasks[idx].done=!tasks[idx].done;
          }
          if (!persist()) toast("改动仅在本页有效，请导出备份");
        }
        box.innerHTML = plTaskBlock(box.dataset.day);
        app.querySelector("#pl-task").value = draft;
        break;
      }
      case "pl-new": case "pl-edit":
        form.hidden = false;
        form.innerHTML = plStockForm(act==="pl-new" ? -1 : idx);
        form.scrollIntoView({block:"start"});
        break;
      case "pl-stock": {
        const platform=+plRead("platform"), book=plRead("book");
        const initial=plNumber("initial",99999999,true), daily=plNumber("daily",999999), published=plNumber("published",999999999,true);
        if (!platforms[platform] || !book || book.length>36) return toast("请选平台并填写作品名");
        if (initial===null || published===null) return toast("存稿和已发请填非负整数");
        if (!daily) return toast("日更字数请填正整数");
        if (state.inventory.some((row,i)=>i!==idx && row.platform===platform && row.book===book)) return toast("这部作品已登记");
        const s = {platform,book,initial,daily,published};
        if (idx===-1) state.inventory.unshift(s);
        else state.inventory[idx] = s;
        plCommit("作品已保存");
        app.querySelectorAll(".pl-stock")[Math.max(0,idx)]?.scrollIntoView({block:"nearest"});
        break;
      }
      case "pl-issue": {
        const s = state.inventory[idx];
        const issued = plNumber("issued-"+idx,999999999);
        if (!issued || issued+s.published>999999999) return toast("请填写有效的发布字数");
        if (issued+s.published > s.initial+plWritten(s.platform,s.book)) return toast("存稿不足，请先补记创作字数");
        s.published += issued;
        plCommit("已扣除 "+num(issued)+" 字");
        break;
      }
      case "pl-remove":
        if (confirm("移除这部作品的存稿设置和发布总量？码字记录会保留。")) {
          state.inventory.splice(idx,1);
          plCommit("已移除，码字记录保留");
        }
        break;
    }
  }
  function checkPlanBackup(s,requireOk,int,str,okday,id,validPlatform) {
    const p = s.plans;
    requireOk(p && typeof p === 'object' && !Array.isArray(p));
    const caps = {floor:s.goal, stretch:999999, weekly:9999999, monthly:99999999};
    const clean = {};
    for (const k of Object.keys(caps)) {
      if (p[k]===undefined) continue;
      requireOk(int(p[k],k==="stretch" ? s.goal : 1,caps[k]));
      clean[k]=p[k];
    }
    if (p.tasks!==undefined) {
      requireOk(Array.isArray(p.tasks));
      clean.tasks = p.tasks.map(({day,text,done})=>{
        requireOk(okday(day) && str(text,50) && text.trim().length>0 && typeof done==='boolean');
        return {day,text,done};
      });
    }
    s.plans=clean;
    requireOk(Array.isArray(s.inventory));
    const known = new Set();
    s.inventory=s.inventory.map(({platform,book,initial,daily,published})=>{
      requireOk(validPlatform(platform) && str(book,36) && book.trim().length>0 && int(initial,0,99999999) && int(daily,1,999999) && int(published,0,999999999));
      const key = platform + "/" + book.trim();
      requireOk(!known.has(key));
      known.add(key);
      return {platform,book:book.trim(),initial,daily,published};
    });
  }

// 创作统计与历史流水。只保留界面筛选状态，所有统计均按当前记录重新计算。
const stView = {unit:"month",cursor:"",platform:"",book:null,bar:-1,page:0};
const stUnits = {day:"日",week:"周",month:"月",year:"年",all:"全部"};
const stEarliest = "1900-01-01";
function stPeriod() {
  const {unit,cursor} = stView;
  const now = today(), key = cursor && cursor < now ? cursor : now;
  const d = asDate(key), y = d.getFullYear(), m = d.getMonth();
  const first = (year,month=0) => dayKey(new Date(year,month,1,12));
  let start = key, next = shift(key,1), prev = shift(key,-1), title = key.replaceAll("-"," / ");
  if (unit === "week") {
    start = shift(key, -((d.getDay()+6)%7));
    prev = shift(start,-7);
    next = shift(start,7);
    const end = shift(start,6);
    title = start.replaceAll("-",".") + " – " + end.slice(start.slice(0,4)===end.slice(0,4)?5:0).replaceAll("-",".");
  } else if (unit === "month") {
    start = first(y,m);
    prev = first(y,m-1);
    next = first(y,m+1);
    title = y + " 年 " + (m+1) + " 月";
  } else if (unit === "year") {
    start = first(y);
    prev = first(y-1);
    next = first(y+1);
    title = y + " 年";
  } else if (unit === "all") {
    start = stEarliest;
    next = shift(now,1);
  }
  return {start,next,prev,title,now,end: next > now ? now : shift(next,-1)};
}
function stRefresh() {
  stView.bar = -1;
  stView.page = 0;
  render();
}
function handleStats(act,value,b) {
  if (act === "st-unit" && Object.hasOwn(stUnits,value)) {
    stView.unit = value;
    stView.cursor = "";
  } else if (act === "st-shift") {
    const now=today();
    if (value < stEarliest || value > now) return;
    stView.cursor = value;
  } else if (act === "st-now") {
    stView.cursor = "";
  } else if (act === "st-reset") {
    Object.assign(stView,{platform:"",book:null,unit:"all",cursor:""});
  } else if (act === "st-bar") {
    stView.bar = +value;
    const group = b.closest(".st-chart");
    group.querySelectorAll("button").forEach(el=>el.setAttribute("aria-pressed",String(el===b)));
    group.querySelector("output").textContent = b.getAttribute("aria-label");
    return;
  } else if (act === "st-logs") {
    stView.page = Math.max(0,+value);
    render();
    app.querySelector(".st-history")?.scrollIntoView({block:"start"});
    return;
  } else return;
  stRefresh();
}
app.addEventListener("change", e=>{
  const control=e.target;
  if (control.id==="st-platform") {
    stView.platform=control.value;
    stView.book=null;
  } else if (control.id==="st-book") {
    stView.book=control.value ? control.value.slice(1) : null;
  } else return;
  stRefresh();
});
function stControls(period,books) {
  const {unit,platform,book} = stView;
  const {prev,next,title,now} = period;
  const option=(val,text,on)=>`<option value="${escapeHTML(val)}"${on?" selected":""}>${escapeHTML(text)}</option>`;
  return `<div class="segmented st-tabs">${Object.entries(stUnits).map(([k,t])=>
    `<button data-act="st-unit" data-value="${k}" aria-pressed="${unit===k}" class="${unit===k?"active":""}">${t}</button>`
  ).join("")}</div>
  ${unit==="all" ? "" : `<div class="month-nav st-move">
    <button data-act="st-shift" data-value="${prev}" aria-label="上一${stUnits[unit]}" ${prev<stEarliest?"disabled":""}>${svg("left")}</button>
    <b>${title}</b>
    <button data-act="st-shift" data-value="${next}" aria-label="下一${stUnits[unit]}" ${next>now?"disabled":""}>${svg("right")}</button>
  </div>`}
  <div class="st-selects">
    <label><select id="st-platform" aria-label="筛选平台"><option value="">全部平台</option>${platforms.map((p,i)=>option(i,p,String(i)===platform)).join("")}</select></label>
    <label><select id="st-book" aria-label="筛选作品"><option value="">全部作品</option>${books.map(t=>option(":"+t,t||"未指定作品",book===t)).join("")}</select></label>
    ${next<=now?`<button data-act="st-now">回到${unit==="day"?"今天":"本"+stUnits[unit]}</button>`:""}
  </div>`;
}
function stOverview(rows,days,words,period) {
  const start=stView.unit==="all" ? rows[rows.length-1].day : period.start;
  const span=Math.round((asDate(period.end)-asDate(start))/86400000)+1;
  const timed=rows.filter(e=>e.minutes>0);
  const mins=sum(timed,"minutes");
  const rate=mins ? num(Math.round(sum(timed)*60/mins)) : "—";
  const peak=Array.from(days.values()).reduce((high,w)=>Math.max(high,w),0);
  const metric=(label,text)=>`<div><small>${label}</small><strong>${text}</strong></div>`;
  return `<section class="card st-overview"><div class="section-head"><h2>累计码字</h2><small>${start===period.end?start:start+" 至 "+period.end}</small></div>
    <div class="st-total">${num(words)} <span>字</span></div>
    <div class="st-numbers">
      ${metric("码字天数",num(days.size)+" 天")}${metric("码字场次",num(rows.length)+" 次")}${metric("总时长",mins?num(mins)+" 分钟":"—")}
      ${metric("日均字数",num(Math.round(words/span)))}${metric("单日最高",num(peak))}${metric("平均时速",rate+(mins?" 字/时":""))}
    </div>
    <small class="st-hint">日均按 ${num(span)} 个自然日计算。时速仅计入已填时长的 ${num(timed.length)} 笔。</small>
  </section>`;
}
function stChart(rows,days,period) {
  const {unit}=stView;
  const {start,next}=period;
  const buckets = [];
  let caption;
  if(unit==="day") {
    caption="各笔字数";
    rows.forEach((e,i)=>buckets.push({label:i+1,full:"第 "+(i+1)+" 笔",words:e.words}));
  } else if (unit==="week" || unit==="month") {
    caption="每日字数";
    for(let key=start;key<next;key=shift(key,1)){
      const date=asDate(key), n=date.getDate();
      const label=unit==="week"?"日一二三四五六"[date.getDay()]:(n===1||n%5===0?n:"");
      buckets.push({label,full:(date.getMonth()+1)+" 月 "+n+" 日",words:days.get(key)||0});
    }
  } else {
    const monthly=unit==="year";
    caption=monthly?"每月字数":"每年字数";
    const keyLen=monthly ? 7 : 4, groups=new Map();
    for(const [key,val] of days) {
      const k=key.slice(0,keyLen);
      groups.set(k,(groups.get(k)||0)+val);
    }
    const lo=monthly?1:+rows[rows.length-1].day.slice(0,4), hi=monthly?12:+period.end.slice(0,4);
    for(let i=lo;i<=hi;i++){
      const key=monthly?start.slice(0,5)+String(i).padStart(2,"0"):String(i);
      buckets.push({label:i,full:i+(monthly?" 月":" 年"),words:groups.get(key)||0});
    }
  }
  const max=buckets.reduce((high,g)=>Math.max(g.words,high),1);
  const active=buckets[stView.bar] ? stView.bar : buckets.findIndex(g=>g.words===max);
  const desc=g=>g.full+" · "+num(g.words)+" 字";
  const minWidth=buckets.length*(unit==="all"?44:unit==="month"?8:22);
  return `<section class="card st-chart">
    <div class="section-head"><h2>${caption}</h2><output aria-live="polite">${desc(buckets[active])}</output></div>
    <div class="st-window"><div class="st-bars" style="min-width:${minWidth}px">
    ${buckets.map((g,i)=>`<button data-act="st-bar" data-value="${i}" aria-pressed="${i===active}" aria-label="${desc(g)}">
      <i style="height:${g.words?Math.max(2,g.words/max*100):0}%"></i><small>${g.label}</small></button>`).join("")}
    </div></div></section>`;
}
function stShares(rows,words) {
  const groups=new Map();
  for(const e of rows) groups.set(e.platform,(groups.get(e.platform)||0)+e.words);
  const colors=["#8d72f8","#65b7ef","#47c6a4","#f7b659","#ff8cae"];
  const shares=Array.from(groups).sort((a,b)=>b[1]-a[1]);
  return `<section class="card st-shares"><h2>平台字数占比</h2>
    ${shares.map(([index,count],i)=>{
      const pct=count*100/words;
      const label=pct<0.05?"<0.1":pct>99.95&&count<words?">99.9":Number(pct.toFixed(1));
      return `<div class="st-share"><p>${escapeHTML(platforms[index])}</p><b>${num(count)} 字</b><small>${label}%</small></div>
      <div class="st-track"><i style="width:${pct}%;background:${colors[i%colors.length]}"></i></div>`;
    }).join("")}
  </section>`;
}
function stHistory(rows) {
  const size=8, pages=Math.ceil(rows.length/size);
  const index=stView.page=Math.min(stView.page,pages-1);
  return `<section class="card st-history">
   <div class="section-head"><h2>码字明细</h2><small>共 ${num(rows.length)} 笔 · 点按编辑</small></div>
   ${rows.slice(index*size,(index+1)*size).map(e=>`<button data-act="edit" data-value="${escapeHTML(e.id)}" class="st-entry">
    <span><strong>${escapeHTML(e.book||platforms[e.platform])}</strong>
    <small>${e.day}${e.book?" · "+escapeHTML(platforms[e.platform]):""}${e.minutes?" · "+num(e.minutes)+" 分钟":""}</small></span>
    <b>+${num(e.words)} 字</b>${svg("right")}</button>`).join("")}
   ${pages===1?"":`<div class="st-pages"><button data-act="st-logs" data-value="${index-1}" ${index===0?"disabled":""}>上一页</button><small>${index+1} / ${pages}</small>
      <button data-act="st-logs" data-value="${index+1}" ${index===pages-1?"disabled":""}>下一页</button></div>`}
  </section>`;
}
function stats() {
  if(stView.platform!=="" && !platforms[+stView.platform]) stView.platform="";
  const candidates=state.entries.filter(e=>stView.platform===""||e.platform===+stView.platform);
  const books=[...new Set(candidates.map(e=>e.book||""))];
  if(!books.includes(stView.book)) stView.book=null;
  const period=stPeriod();
  const rows=candidates.filter(e=>e.day>=period.start&&e.day<=period.end&&(stView.book===null||(e.book||"")===stView.book))
    .sort((a,b)=>b.day.localeCompare(a.day));
  const days=new Map();
  for(const e of rows) days.set(e.day,(days.get(e.day)||0)+e.words);
  const words=sum(rows);
  return top("创作统计")+`<div class="content">${stControls(period,books)}
    ${rows.length ? stOverview(rows,days,words,period)+stChart(rows,days,period)+stShares(rows,words)+stHistory(rows)
      : `<section class="card st-nothing"><h2>${state.entries.length?"这里暂时没有记录":"还没有码字记录"}</h2>
       <p>${state.entries.length?"换个日期、平台或作品试试。":"记下第一次创作的字数，看看你的写作节奏。"}</p>
       <button class="secondary" data-act="${state.entries.length?"st-reset":"record"}">${state.entries.length?"查看全部记录":"记字数"}</button></section>`}
    </div>`;
}


  function render() {
    const views = {home,record,focus,calendar,profile,stats,plans,inventory};
    const undo = removed && page !== "record" ?
      '<div class="undo-bar" role="status">记录已删除<button data-act="undo">撤销</button><button data-act="hideUndo" aria-label="关闭撤销提醒">×</button></div>' : "";
    app.innerHTML = `${warning()}<div class="page ${page}">${views[page]()}</div>${page==="record"?"":nav()}${undo}`;
    if (page === "focus") updateClock();
  }
  let sectionParent = "home";
  function navigate(next, key, fromTimer = false, entry = null) {
    day = today();
    if (next === "record") {
      previousPage = page;
      platform = entry?.platform ?? (fromTimer ? state.timer.platform : state.platform);
      finishing = fromTimer;
      editing = entry;
      difference = false;
    } else {
      if (["home","profile"].includes(page)) sectionParent = page;
      finishing = false;
      editing = null;
    }
    if (next === "calendar") selected = key || day;
    page = next;
    render();
    window.scrollTo(0, 0);
    app.scrollTop = 0;
  }
  app.addEventListener("click", event => {
    const b = event.target.closest("button[data-act]");
    if (!b || b.disabled) return;
    const {act,value} = b.dataset;
    switch (act) {
      case "home": case "calendar": case "focus": case "profile": case "record":
      case "stats": case "plans": case "inventory": return navigate(act);
      case "back":
        return navigate(page === "record" ? previousPage : ["stats","plans","inventory"].includes(page) ? sectionParent : "home", selected);
      case "edit": {
        const entry = state.entries.find(e => e.id === value);
        if (entry) navigate("record",entry.day,false,entry);
        break;
      }
      case "delete": return deleteRecord();
      case "undo": return restoreRecord();
      case "hideUndo": removed = null; app.querySelector(".undo-bar")?.remove(); break;
      case "entryMode": return changeEntryMode(value === "diff");
      case "plus": {
        const input = el("words");
        const n = (Number(input.value) || 0) + Number(value);
        if (n > 9999999) return toast("本次字数最多七位");
        input.value = n;
        break;
      }
      case "choose": return choosePlatform(+value);
      case "addPlatform": return addPlatform(el("new-platform").value);
      case "save": return saveRecord();
      case "mode":
        if (state.timer) return toast("请先结束当前专注");
        mode = value;
        el("limit-label").hidden = mode === "up";
        app.querySelector(".timer small").textContent = mode === "up" ? "正计时" : "倒计时";
        app.querySelectorAll('.focus .segmented button').forEach(x=>{
          x.classList.toggle("active",x===b);
          x.setAttribute("aria-pressed",x===b);
        });
        updateClock();
        break;
      case "toggle":
        if (!state.timer) return startFocus();
        if (state.timer.start) freeze();
        else {
          state.timer.start = Date.now();
          persist();
        }
        render();
        break;
      case "finish":
        freeze();
        navigate("record", day, true);
        break;
      case "discard":
        if (confirm("确定放弃本次专注？本次时长不会计入统计。")) {
          state.timer = null;
          persist();
          render();
        }
        break;
      case "pick": selected = value; render(); break;
      case "prev": case "next": {
        const d = asDate(selected);
        d.setDate(1);
        d.setMonth(d.getMonth() + (act === "next" ? 1 : -1));
        selected = dayKey(d);
        if (selected.slice(0,7) === day.slice(0,7)) selected = day;
        render();
        break;
      }
      default:
        handleExtra(act,value,b);
        handleStats(act,value,b);
    }
  });
  function tick() {
    if (day !== today() && ["home","calendar","stats"].includes(page)) {
      if (selected === day) selected = today();
      day = today();
      render();
    }
    const t = state.timer;
    if (t?.start && elapsed() >= (t.mode === "down" ? t.limit : 86400000)) {
      freeze();
      ringBell();
      if (page === "focus") render();
      toast("本轮专注已完成，记下这次的字数吧");
    } else if (page === "focus") updateClock();
  }
  persist();
  render();
  tick();
  setInterval(tick, 500);
  document.addEventListener("visibilitychange", tick);
})();


(() => {
 const main=document.getElementById("app");
 let pressed;
 function endPress(){
   if(pressed)pressed.classList.remove('pressing');
   pressed=null;
 }
 main.addEventListener('pointerdown',e=>{
   endPress();
   if(e.button!==0)return;
   pressed=e.target.closest('button:enabled');
   if(pressed)pressed.classList.add('pressing');
 },{passive:true});
 ['pointerup','pointercancel','blur'].forEach(event=>window.addEventListener(event,endPress,{passive:true}));
})();

if('serviceWorker' in navigator && location.protocol==='https:')navigator.serviceWorker.register('./sw.js').catch(()=>{});