// ==UserScript==
// @name         OmaChat Enhanced
// @namespace    omachat.tools
// @version      1.2.14
// @description  Уведомления об упоминаниях, темы, сохранение истории, поиск, автодополнение ников, цитирование, статистика, перевод и игнор-лист для OmaChat
// @license      MIT
// @match        *://chat.omachat.workers.dev/*
// @updateURL    https://raw.githubusercontent.com/Abobys2288/omachat-enhanced/main/omachat-enhanced.user.js
// @downloadURL  https://raw.githubusercontent.com/Abobys2288/omachat-enhanced/main/omachat-enhanced.user.js
// @run-at       document-idle
// @grant        GM_xmlhttpRequest
// @grant        GM_addElement
// @connect      translate.googleapis.com
// @connect      raw.githubusercontent.com
// @noframes
// ==/UserScript==

(() => {
  "use strict";

  const VERSION = "1.2.14";
  const SCRIPT_URL = "https://raw.githubusercontent.com/Abobys2288/omachat-enhanced/main/omachat-enhanced.user.js";

  // горячая перезагрузка: прибираем предыдущий экземпляр, если он жил в этой вкладке
  window.__oma?.teardown?.();
  const abort = new AbortController();
  const { signal } = abort;
  // в "горячем" экземпляре (вставлен в контекст страницы) GM-функций нет
  const gmRequest = typeof GM_xmlhttpRequest === "function" ? GM_xmlhttpRequest : null;

  /* ============================ ХРАНИЛИЩЕ ============================ */

  const DEFAULTS = {
    theme: "green", sound: true, notify: false, keywords: "", ignore: "",
    autoTranslate: false, targetLang: (navigator.language || "en").split("-")[0],
    autoNick: "",
    festive: new Date().getMonth() === 11,
  };

  const load = (key, fallback) => {
    try {
      const raw = localStorage.getItem(`oma:${key}`);
      return raw === null ? fallback : JSON.parse(raw);
    } catch {
      return fallback;
    }
  };
  const save = (key, value) => {
    try { localStorage.setItem(`oma:${key}`, JSON.stringify(value)); } catch {}
  };

  const cfg = Object.assign({}, DEFAULTS, load("cfg", {}));
  const persistCfg = () => save("cfg", cfg);

  const msg = () => document.getElementById("message");

  /* ============================ ЧАТ-ЛОГ ============================= */

  const LOG_CAP = 2000;
  let log = load("log", []);
  if (!Array.isArray(log)) log = [];

  const entryKey = e => `${e.time}|${e.kind}|${e.nick}|${e.text}`;
  const seen = new Set(log.map(entryKey));

  function addLog(entry) {
    const key = entryKey(entry);
    if (seen.has(key)) return false;
    seen.add(key);
    log.push(entry);
    if (log.length > LOG_CAP) {
      const removed = log.splice(0, log.length - LOG_CAP);
      for (const e of removed) seen.delete(entryKey(e));
    }
    save("log", log);
    return true;
  }

  function exportLog(format) {
    if (!log.length) { alert("Лог пока пуст."); return; }
    const content = format === "json"
      ? JSON.stringify(log, null, 2)
      : log.map(e => {
          const who = e.kind === "message" ? `<${e.nick}>` : e.kind === "action" ? `* ${e.nick}` : "!";
          return `${e.time} ${who} ${e.text}`;
        }).join("\r\n");
    const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `omachat-log-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-")}.${format === "json" ? "json" : "txt"}`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  /* ========================== СТАТИСТИКА ============================ */

  const stats = { total: 0, byNick: new Map() };
  for (const e of log) {
    if (e.kind === "notice") continue;
    stats.total++;
    if (e.nick) stats.byNick.set(e.nick, (stats.byNick.get(e.nick) || 0) + 1);
  }

  let statsTimer;
  function scheduleStats() {
    if (statsTimer) return;
    statsTimer = setTimeout(() => { statsTimer = undefined; renderStats(); }, 250);
  }

  function renderStats() {
    const el = document.getElementById("oma-stats");
    if (!el) return;
    const top = [...stats.byNick.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3);
    el.textContent = `total: ${stats.total}` + top.map(([n, c]) => `\n${n} ${c}`).join("");
  }

  /* переименования: "X is now known as Y" */
  const aliasMap = new Map();

  function canonical(nick) {
    let cur = nick;
    for (let i = 0; i < 10; i++) {
      const next = aliasMap.get(cur.toLowerCase());
      if (!next || next.toLowerCase() === cur.toLowerCase()) break;
      cur = next;
    }
    return cur;
  }

  function noteRename(text) {
    const m = text.match(/^(\S+) is now known as (\S+)$/i);
    if (!m) return;
    const [, oldNick, newNick] = m;
    const count = stats.byNick.get(oldNick);
    if (count) {
      stats.byNick.delete(oldNick);
      stats.byNick.set(newNick, (stats.byNick.get(newNick) || 0) + count);
      scheduleStats();
    }
    aliasMap.set(oldNick.toLowerCase(), newNick);
  }

  // применяем переименования из сохранённого лога при запуске
  for (const e of log) if (e.kind === "notice") noteRename(e.text);

  /* ====================== УПОМИНАНИЯ И УВЕДОМЛЕНИЯ =================== */

  const BASE_TITLE = document.title;
  let unread = 0;

  const myNick = () => (document.getElementById("my-nick")?.textContent || "").trim();
  const lists = str => String(str || "").split(/[,;]/).map(s => s.trim().toLowerCase()).filter(Boolean);

  function isMention(nick, text) {
    const me = myNick();
    if (me && nick && nick.toLowerCase() === me.toLowerCase()) return false; // свои сообщения
    const t = text.toLowerCase();
    if (me && me.toLowerCase() !== "anonymous" && t.includes(me.toLowerCase())) return true;
    return lists(cfg.keywords).some(k => t.includes(k));
  }

  function isIgnored(nick, text) {
    const n = nick.toLowerCase();
    const me = myNick().toLowerCase();
    if (me && n === me) return false; // себя не скрываем
    const t = text.toLowerCase();
    return lists(cfg.ignore).some(item => n === item || t.includes(item));
  }

  function renderTitle() {
    document.title = (unread ? `(${unread > 99 ? "99+" : unread}) ` : "") + BASE_TITLE;
  }
  function resetUnread() {
    if (!unread) return;
    unread = 0;
    renderTitle();
  }
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") resetUnread(); }, { signal });
  window.addEventListener("focus", resetUnread, { signal });

  /* звук */
  let audioCtx = null;
  function beep() {
    if (!cfg.sound) return;
    try {
      audioCtx ||= new (window.AudioContext || window.webkitAudioContext)();
      if (audioCtx.state === "suspended") audioCtx.resume();
      const t0 = audioCtx.currentTime;
      [[880, 0], [1320, 0.12]].forEach(([freq, offset]) => {
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = "sine";
        osc.frequency.value = freq;
        gain.gain.setValueAtTime(0.0001, t0 + offset);
        gain.gain.exponentialRampToValueAtTime(0.08, t0 + offset + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, t0 + offset + 0.18);
        osc.connect(gain).connect(audioCtx.destination);
        osc.start(t0 + offset);
        osc.stop(t0 + offset + 0.2);
      });
    } catch {}
  }

  /* системное уведомление */
  function notify(nick, text) {
    if (!cfg.notify) return;
    if (!("Notification" in window) || Notification.permission !== "granted") return;
    try {
      new Notification(nick ? `OmaChat — <${nick}>` : "OmaChat", { body: text, tag: "omachat-mention" });
    } catch {}
  }

  /* ====================== ОБРАБОТКА СТРОК ЧАТА ======================= */

  let transcriptCache = null;
  const getTranscript = () => (transcriptCache ||= document.getElementById("transcript"));
  const nearBottom = el => el.scrollHeight - el.scrollTop - el.clientHeight < 70;

  // "тихий" режим: история, перерисованная после реконнекта, не должна
  // снова сыпать уведомлениями. Первые 2 секунды после загрузки тоже тихие.
  const quietUntil = performance.now() + 2000;

  /* счётчик новых сообщений / кнопка "прыгнуть вниз" */
  let newCount = 0;
  function bumpNew() {
    newCount++;
    const pill = document.getElementById("oma-jump");
    if (!pill) return;
    pill.textContent = `↓ ${newCount} NEW`;
    pill.classList.add("oma-visible");
  }
  function resetNew() {
    newCount = 0;
    document.getElementById("oma-jump")?.classList.remove("oma-visible");
  }

  /* кликабельные ссылки */
  const URL_SPLIT = /(https?:\/\/[^\s<>"'`]+)/g;
  function linkify(el, text) {
    if (!el) return;
    const parts = text.split(URL_SPLIT);
    if (parts.length === 1) return;
    el.textContent = "";
    for (const part of parts) {
      if (!part) continue;
      if (/^https?:\/\//.test(part)) {
        const m = part.match(/^([^\s]*?)([.,;:!?)\]]*)$/);
        const a = document.createElement("a");
        a.href = m[1];
        a.textContent = m[1];
        a.target = "_blank";
        a.rel = "noopener noreferrer";
        el.append(a);
        if (m[2]) el.append(m[2]);
      } else {
        el.append(part);
      }
    }
  }

  function processLine(line, replay) {
    if (line.dataset.omaDone) return;
    line.dataset.omaDone = "1";

    const kind = line.classList.contains("action") ? "action"
      : line.classList.contains("message") ? "message" : "notice";
    const nick = (line.querySelector(".nick")?.textContent || "")
      .replace(/^[<*]\s*/, "").replace(/>\s*$/, "").trim();
    const text = line.querySelector(".text")?.textContent || "";
    const time = line.querySelector(".time")?.textContent || "";

    if (isIgnored(nick, text)) {
      line.style.display = "none";
      return;
    }

    const fresh = addLog({ time, kind, nick, text });

    if (fresh && kind !== "notice" && nick) {
      stats.total++;
      stats.byNick.set(nick, (stats.byNick.get(nick) || 0) + 1);
      scheduleStats();
    }
    if (fresh && kind === "notice") noteRename(text);

    linkify(line.querySelector(".text"), text);
    maybeTranslate(line, nick, text).catch(() => {});
    if (kind !== "notice") addSpeakButton(line, nick, text);
    if (kind !== "notice") showImagePreview(line, text);

    if (!replay) {
      const tr = getTranscript();
      if (tr && !nearBottom(tr)) bumpNew();
    }

    if (!isMention(nick, text)) return;
    line.classList.add("oma-mention");

    const quiet = replay || performance.now() < quietUntil;
    const hidden = document.visibilityState !== "visible" || !document.hasFocus();
    if (!fresh || quiet || !hidden) return;

    unread++;
    renderTitle();
    beep();
    notify(nick, text);
  }

  function handleNode(node, replay) {
    if (node.nodeType !== 1) return;
    if (node.classList.contains("line")) processLine(node, replay);
    else node.querySelectorAll?.(".line").forEach(l => processLine(l, replay));
  }

  let transcriptObserver = null;

  function observeTranscript() {
    const transcript = getTranscript();
    if (!transcript) return;
    transcriptObserver = new MutationObserver(mutations => {
      // если в этой пачке была замена содержимого — это перерисовка истории
      const replay = mutations.some(m =>
        [...m.removedNodes].some(n => n.nodeType === 1 && (n.classList?.contains("line") || n.querySelector?.(".line")))
      );
      if (replay) {
        resetNew();
        if (document.getElementById("oma-search")?.value) {
          const q = document.getElementById("oma-search").value;
          setTimeout(() => runSearch(q), 0);
        }
      }
      for (const m of mutations) for (const node of m.addedNodes) handleNode(node, replay);
    });
    transcriptObserver.observe(transcript, { childList: true, subtree: true });
    transcript.querySelectorAll(".line").forEach(l => processLine(l, true));
  }

  /* ============================== ПОИСК ============================== */

  let hits = [];
  let hitIndex = -1;

  function updateSearchCount() {
    const el = document.getElementById("oma-search-count");
    if (el) el.textContent = hits.length ? `${hitIndex + 1}/${hits.length}` : "0";
  }

  function clearHits() {
    document.querySelectorAll("#transcript .line.oma-hit, #transcript .line.oma-hit-current")
      .forEach(l => l.classList.remove("oma-hit", "oma-hit-current"));
    hits = [];
    hitIndex = -1;
    updateSearchCount();
  }

  function focusHit() {
    hits.forEach((l, i) => l.classList.toggle("oma-hit-current", i === hitIndex));
    hits[hitIndex]?.scrollIntoView({ block: "center" });
  }

  function runSearch(query) {
    clearHits();
    const q = query.trim().toLowerCase();
    if (!q) return;
    hits = [...document.querySelectorAll("#transcript .line")].filter(l => l.textContent.toLowerCase().includes(q));
    hits.forEach(l => l.classList.add("oma-hit"));
    if (hits.length) { hitIndex = 0; focusHit(); }
    updateSearchCount();
  }

  function stepHit(dir) {
    if (!hits.length) return;
    hitIndex = (hitIndex + dir + hits.length) % hits.length;
    focusHit();
    updateSearchCount();
  }

  /* ============================== ПЕРЕВОД ============================ */

  // Внешние translate-API режутся CSP сайта, поэтому:
  //  1) Chromium: встроенный Translator API (локальный, без сети);
  //  2) Firefox/Tampermonkey: GM_xmlhttpRequest в обход CSP + Google Translate.
  let langDetector = null;
  const translators = new Map();
  const translationCache = new Map();
  const TRANSLATION_CAP = 500;
  let translateChain = Promise.resolve();

  const canTranslate = () => ("Translator" in window) || typeof GM_xmlhttpRequest === "function";

  const queueTranslate = fn => {
    translateChain = translateChain.then(fn).catch(() => null);
    return translateChain;
  };

  async function detectLang(text) {
    if (!("LanguageDetector" in window)) return null;
    try {
      langDetector ||= await LanguageDetector.create();
      const results = await langDetector.detect(text);
      return results?.[0]?.detectedLanguage || null;
    } catch {
      return null;
    }
  }

  async function getTranslator(source, target) {
    const key = `${source}>${target}`;
    if (translators.has(key)) return translators.get(key);
    const availability = await Translator.availability({ sourceLanguage: source, targetLanguage: target });
    if (availability === "unavailable") {
      translators.set(key, null);
      return null;
    }
    const tr = await Translator.create({ sourceLanguage: source, targetLanguage: target });
    translators.set(key, tr);
    return tr;
  }

  function gmFetchJson(url) {
    return new Promise((resolve, reject) => {
      if (!gmRequest) { reject(new Error("GM_xmlhttpRequest недоступен")); return; }
      gmRequest({
        method: "GET",
        url,
        timeout: 10000,
        onload: res => { try { resolve(JSON.parse(res.responseText)); } catch (e) { reject(e); } },
        onerror: reject,
        ontimeout: reject,
      });
    });
  }

  async function translateText(text, target) {
    // встроенный переводчик (Chromium)
    if ("Translator" in window) {
      const source = await detectLang(text);
      if (source && source !== target) {
        const tr = await getTranslator(source, target);
        if (tr) return (await tr.translate(text)).trim();
      }
      return null;
    }
    // запасной вариант через GM_xmlhttpRequest
    if (typeof GM_xmlhttpRequest === "function") {
      const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=${encodeURIComponent(target)}&dt=t&q=${encodeURIComponent(text)}`;
      const data = await gmFetchJson(url);
      return (data?.[0] || []).map(seg => seg?.[0] || "").join("").trim();
    }
    return null;
  }

  async function maybeTranslate(line, nick, text) {
    if (!cfg.autoTranslate || !canTranslate()) return;
    if (!text.trim() || text.length > 400) return;
    const me = myNick();
    if (me && nick.toLowerCase() === me.toLowerCase()) return;
    const target = (cfg.targetLang || "en").toLowerCase();
    const key = `${target}|${text}`;

    const out = await queueTranslate(async () => {
      if (translationCache.has(key)) return translationCache.get(key);
      const translated = await translateText(text, target);
      if (translated) {
        if (translationCache.size >= TRANSLATION_CAP) {
          translationCache.delete(translationCache.keys().next().value);
        }
        translationCache.set(key, translated);
      }
      return translated;
    });

    if (!out || out.toLowerCase() === text.toLowerCase()) return;
    const transcript = getTranscript();
    const wasNearBottom = transcript ? nearBottom(transcript) : false;
    const div = document.createElement("div");
    div.className = "oma-translation";
    div.textContent = `↳ ${out}`;
    line.after(div);
    // перевод увеличил высоту чата — если читатель был внизу, прижимаем скролл обратно
    if (wasNearBottom && transcript) transcript.scrollTop = transcript.scrollHeight;
  }

  /* ============================== ТЕМЫ =============================== */

  const THEME_ORDER = ["green", "amber", "ice", "sakura", "paper"];

  const PALETTES = {
    amber: {
      scheme: "dark", bg: "#0a0703", glow: "#3a2408", panel: "#0d0903",
      border: "#c97a1f", borderDim: "#7a4c12", strong: "#ffcf7a", strongSpan: "#ffd9a0",
      text: "#ffb454", time: "#e0954b", dim: "#c98a3f", action: "#ffd28a",
      input: "#ffc46b", placeholder: "#8a6230",
      btnBg: "#1a1003", btnHover: "#2a1a05", btnBorder: "#a8641a",
      scroll: "#8a5a17", scrollBg: "#100a02", shadow: "#c97a1f44", inset: "#6b3d0b22",
    },
    ice: {
      scheme: "dark", bg: "#030711", glow: "#0b2440", panel: "#050b16",
      border: "#2f8fd8", borderDim: "#1a4b73", strong: "#d0ecff", strongSpan: "#7af0ff",
      text: "#8fd0ff", time: "#6cc7e6", dim: "#6a9cc0", action: "#b8e6ff",
      input: "#c0e8ff", placeholder: "#557d9c",
      btnBg: "#071422", btnHover: "#0d2438", btnBorder: "#2672a8",
      scroll: "#1f5f8f", scrollBg: "#061018", shadow: "#2f8fd844", inset: "#0b244022",
    },
    sakura: {
      scheme: "dark", bg: "#0d0509", glow: "#3a1024", panel: "#12070c",
      border: "#d8568f", borderDim: "#7a2f4f", strong: "#ffd0e2", strongSpan: "#ffb3d1",
      text: "#ff9ec4", time: "#e68bb0", dim: "#b06a89", action: "#ffc0d8",
      input: "#ffd0e2", placeholder: "#8f5a70",
      btnBg: "#1a0810", btnHover: "#2a101b", btnBorder: "#b03a6d",
      scroll: "#8f2f57", scrollBg: "#140509", shadow: "#d8568f44", inset: "#3a102422",
    },
    paper: {
      scheme: "light", bg: "#efe9dc", glow: "#faf5ea", panel: "#f7f2e6",
      border: "#4a7a5a", borderDim: "#a9bfae", strong: "#1f4430", strongSpan: "#2a7a6a",
      text: "#24382b", time: "#3e7d8a", dim: "#57705d", action: "#4f6b3a",
      input: "#1f3325", placeholder: "#8a9a8c",
      btnBg: "#e8e2d2", btnHover: "#ddd5c0", btnBorder: "#4a7a5a",
      scroll: "#8aa592", scrollBg: "#ece6d6", shadow: "#4a7a5a33", inset: "#4a7a5a1a",
      light: true,
    },
  };

  function buildThemeCss() {
    let css = "";
    for (const [name, p] of Object.entries(PALETTES)) {
      const s = `html[data-oma-theme="${name}"]`;
      css += `
${s}{color-scheme:${p.scheme};background:${p.bg};color:${p.text}}
${s} body{background:radial-gradient(circle at 50% -40%,${p.glow} 0,${p.bg} 50%)}
${s} .terminal{background:${p.panel};border-color:${p.border};box-shadow:0 0 18px ${p.shadow},inset 0 0 20px ${p.inset}}
${s} .topbar,${s} footer,${s} .sidebar,${s} #composer{border-color:${p.borderDim}}
${s} .topbar strong{color:${p.strong}}
${s} .topbar strong span{color:${p.strongSpan}}
${s} .channel{color:${p.strong}}
${s} .topbar #status{color:${p.strongSpan}}
${s} .text{color:${p.text}}
${s} .time{color:${p.time}}
${s} .system .text,${s} .notice .text{color:${p.dim}}
${s} .action .text{color:${p.action}}
${s} .prompt{color:${p.text}}
${s} #composer input{color:${p.input}}
${s} #composer input::placeholder{color:${p.placeholder}}
${s} .side-title{color:${p.time}}
${s} .side-title span{color:${p.strong}}
${s} button{background:${p.btnBg};color:${p.text};border-color:${p.btnBorder}}
${s} button:hover{background:${p.btnHover}}
${s} footer{color:${p.dim}}
${s} footer span{color:${p.time}}
${s} #transcript{scrollbar-color:${p.scroll} ${p.scrollBg}}
${p.light ? `${s} #users li{filter:brightness(.55) saturate(1.5)}` : ""}
`;
    }
    return css;
  }

  function applyTheme(name) {
    if (!THEME_ORDER.includes(name)) name = "green";
    cfg.theme = name;
    persistCfg();
    document.documentElement.dataset.omaTheme = name;
  }

  function cycleTheme() {
    const next = THEME_ORDER[(THEME_ORDER.indexOf(cfg.theme) + 1) % THEME_ORDER.length];
    applyTheme(next);
    syncPanel();
  }

  /* ========================= СТИЛИ ИНТЕРФЕЙСА ======================== */

  const PANEL_CSS = `
#oma-panel{margin-top:10px;display:grid;gap:7px;padding-top:10px;border-top:1px dashed rgba(127,127,127,.4)}
#oma-toggle{width:100%}
#oma-body{display:grid;gap:9px;font-size:10px;max-height:55vh;overflow-y:auto;overscroll-behavior:contain;padding-right:2px}
#oma-body[hidden]{display:none}
.oma-field{display:grid;gap:4px;font-size:9px;letter-spacing:.08em;opacity:.85}
.oma-check{display:flex;align-items:center;gap:7px;font-size:9px;letter-spacing:.08em;cursor:pointer;opacity:.85}
.oma-check input{width:12px;height:12px;margin:0;flex:none;accent-color:currentColor;cursor:pointer}
.oma-field select,.oma-field input{width:100%;min-width:0;background:transparent;color:inherit;border:1px solid rgba(127,127,127,.5);opacity:1;padding:5px 6px;font:inherit;font-size:10px;letter-spacing:normal;border-radius:0}
.oma-field select:focus,.oma-field input:focus{outline:none;border-color:currentColor;box-shadow:inset 0 0 0 1px currentColor}
.oma-field input::placeholder{color:inherit;opacity:.35}
.oma-row{display:flex;gap:7px}
.oma-row button{flex:1}
#oma-body button{font-size:9px;padding:7px 2px;letter-spacing:.06em}
.oma-search-row{align-items:center}
.oma-search-row button{flex:none;width:26px}
#oma-search-count{flex:1;text-align:center;font-size:9px;opacity:.7}
.oma-stats{font-size:9px;line-height:1.6;opacity:.75;white-space:pre-wrap;overflow-wrap:anywhere}
.line.oma-mention{background:rgba(255,215,94,.13);outline:1px solid rgba(255,215,94,.45);outline-offset:-1px;border-radius:3px}
.line.oma-mention .nick{text-decoration:underline}
.line.oma-hit{background:rgba(120,255,170,.10);outline:1px solid rgba(120,255,170,.35);outline-offset:-1px;border-radius:3px}
.line.oma-hit-current{background:rgba(255,215,94,.22);outline:1px solid rgba(255,215,94,.75)}
.line.oma-archive{opacity:.55}
.oma-translation{opacity:.6;font-size:11px;font-style:italic;margin:-2px 0 4px;padding-left:20px;overflow-wrap:anywhere}
#transcript a{color:inherit;text-decoration:underline;text-underline-offset:2px}
.chat{position:relative}
#oma-jump{position:absolute;right:14px;bottom:62px;z-index:5;display:none;font-size:10px;padding:5px 10px;letter-spacing:.05em}
#oma-jump.oma-visible{display:block}
#oma-emoji-btn{height:33px;padding:0 10px;font-size:14px;line-height:1}
#oma-emoji-pop{position:absolute;right:12px;bottom:56px;z-index:50;display:grid;grid-template-columns:repeat(8,1fr);gap:2px;padding:8px;background:Canvas;color:CanvasText;border:1px solid currentColor;box-shadow:0 0 18px rgba(0,0,0,.5);max-width:240px}
#oma-emoji-pop[hidden]{display:none}
#oma-emoji-pop button{padding:3px;font-size:15px;line-height:1;border:0;background:transparent;color:inherit}
#oma-emoji-pop button:hover{background:rgba(127,127,127,.25)}
.oma-speak{margin-left:auto;flex:none;align-self:flex-start;border:1px solid currentColor;border-radius:3px;background:transparent;color:inherit;opacity:.6;font-size:11px;line-height:1;padding:3px 6px;cursor:pointer}
.oma-speak:hover{opacity:1;background:rgba(127,127,127,.15)}
.oma-speak.oma-speaking{opacity:1;color:#ffd75e;border-color:#ffd75e}
.oma-img{margin:2px 0 6px 20px}
.oma-img img{display:block;max-width:min(100%,360px);max-height:220px;border:1px solid rgba(127,127,127,.4);border-radius:3px}
.oma-img-btn{font-size:9px;padding:2px 6px;opacity:.6}
.oma-img-btn:hover{opacity:1}
#oma-ver{font-size:9px;opacity:.5;text-align:center;letter-spacing:.08em}
#oma-menu{display:none;position:fixed;top:50px;right:6px;z-index:80;width:34px;height:34px;padding:0;font-size:15px;line-height:1}
#oma-backdrop{display:none;position:fixed;inset:0;z-index:65;background:rgba(0,0,0,.45)}
@media(max-width:650px){
  #oma-menu{display:block}
  .sidebar{position:fixed;top:0;right:0;bottom:0;width:min(72vw,250px);z-index:70;background:Canvas;color:CanvasText;transform:translateX(105%);transition:transform .18s ease;box-shadow:-6px 0 24px rgba(0,0,0,.45)}
  body.oma-side-open .sidebar{transform:translateX(0)}
  body.oma-side-open #oma-backdrop{display:block}
  #oma-body{max-height:none}
  #transcript{font-size:12px}
}
.topbar{position:relative}
#composer{position:relative}
#oma-garland,#oma-garland2{position:absolute;left:0;right:0;display:flex;justify-content:space-evenly;pointer-events:none;z-index:2}
#oma-garland{bottom:-3px}
#oma-garland2{top:-3px}
#oma-garland::before,#oma-garland2::before{content:"";position:absolute;left:0;right:0;top:50%;height:1px;background:linear-gradient(90deg,transparent,rgba(170,210,255,.4) 12%,rgba(170,210,255,.4) 88%,transparent)}
#oma-garland span,#oma-garland2 span{position:relative;border-radius:50%;background:hsl(var(--hue) 92% 62%);box-shadow:0 0 7px 1px hsl(var(--hue) 92% 62% / .8);animation:oma-blink 1.6s ease-in-out infinite;animation-delay:calc(var(--i) * -0.11s)}
#oma-garland span{width:6px;height:6px}
#oma-garland2 span{width:5px;height:5px;animation-duration:1.9s;animation-delay:calc(var(--i) * -0.17s)}
@keyframes oma-blink{0%,100%{opacity:.2;transform:scale(.8)}50%{opacity:1;transform:scale(1.2)}}
#oma-snow{position:fixed;inset:0;pointer-events:none;z-index:60;overflow:hidden}
#oma-snow .oma-fall{position:absolute;top:-10vh;animation:oma-fall linear infinite;will-change:transform}
#oma-snow .oma-flake{display:block;color:#d7ecff;line-height:1;text-shadow:0 0 6px rgba(190,225,255,.55);animation:oma-sway ease-in-out infinite alternate;will-change:transform}
#oma-snow .oma-far{filter:blur(.3px)}
#oma-snow .oma-near{filter:blur(.7px)}
@keyframes oma-fall{from{transform:translateY(0)}to{transform:translateY(122vh)}}
@keyframes oma-sway{from{transform:translateX(calc(var(--sway) * -1)) rotate(calc(var(--spin) * -1))}to{transform:translateX(var(--sway)) rotate(var(--spin))}}
#oma-stars{position:fixed;inset:0;pointer-events:none;z-index:58;overflow:hidden}
#oma-stars span{position:absolute;width:2px;height:2px;border-radius:50%;background:#eaf5ff;box-shadow:0 0 6px #a9d6ff;animation:oma-twinkle ease-in-out infinite}
#oma-stars span.oma-star-big{width:3px;height:3px;box-shadow:0 0 9px #d6ecff}
@keyframes oma-twinkle{0%,100%{opacity:.06;transform:scale(.6)}50%{opacity:.75;transform:scale(1.3)}}
#oma-frost{position:fixed;inset:0;pointer-events:none;z-index:59;background:radial-gradient(120% 65% at 50% -12%,rgba(200,232,255,.16),transparent 55%),radial-gradient(38% 30% at 0 0,rgba(220,242,255,.22),transparent 70%),radial-gradient(38% 30% at 100% 0,rgba(220,242,255,.22),transparent 70%),radial-gradient(42% 34% at 0 100%,rgba(190,225,255,.18),transparent 72%),radial-gradient(42% 34% at 100% 100%,rgba(190,225,255,.18),transparent 72%)}
body.oma-festive .topbar strong::after{content:" 🎄";display:inline-block;font-size:13px;animation:oma-tree 2.4s ease-in-out infinite}
@keyframes oma-tree{0%,100%{transform:rotate(-7deg)}50%{transform:rotate(7deg)}}
.oma-countdown{font-size:9px;letter-spacing:.06em;opacity:.85;padding:5px 4px;border:1px dashed rgba(127,127,127,.45);text-align:center;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
@media(prefers-reduced-motion:reduce){#oma-snow .oma-fall,#oma-snow .oma-flake,#oma-garland span,#oma-garland2 span,#oma-stars span,body.oma-festive .topbar strong::after{animation:none}#oma-stars{display:none}}
`;

  // У сайта строгая CSP (default-src 'nonce-...' 'self'), из-за которой
  // встроенный <style> блокируется. Поэтому сначала пробуем constructed
  // stylesheet (adoptedStyleSheets) — CSP его не проверяет, затем <style>,
  // затем вставку правил в уже разрешённую таблицу стилей сайта через CSSOM.
  let omaSheet = null;
  let omaStyleEl = null;

  function injectCss(css) {
    try {
      if ("adoptedStyleSheets" in document && typeof CSSStyleSheet === "function") {
        const sheet = new CSSStyleSheet();
        sheet.replaceSync(css);
        omaSheet = sheet;
        document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
        return;
      }
    } catch {}

    try {
      const style = document.createElement("style");
      style.textContent = css;
      omaStyleEl = style;
      document.head.append(style);
      return;
    } catch {}

    try {
      const sheet = [...document.styleSheets].find(s => { try { return !!s.cssRules; } catch { return false; } });
      if (!sheet) return;
      const rules = css.split("}").map(r => r.trim()).filter(Boolean).map(r => r + "}");
      for (const rule of rules) sheet.insertRule(rule, sheet.cssRules.length);
    } catch {}
  }

  function injectStyles() {
    injectCss(buildThemeCss() + PANEL_CSS);
  }

  /* ============================= ПАНЕЛЬ ============================== */

  function buildPanel() {
    const sidebar = document.querySelector(".sidebar");
    if (!sidebar || document.getElementById("oma-panel")) return;

    const panel = document.createElement("div");
    panel.id = "oma-panel";
    panel.innerHTML = `
      <button id="oma-toggle" type="button">OMA TOOLS ▸</button>
      <div id="oma-body" hidden>
        <label class="oma-field">SEARCH
          <input id="oma-search" type="text" placeholder="find in chat...">
        </label>
        <div class="oma-row oma-search-row">
          <button id="oma-search-prev" type="button">‹</button>
          <span id="oma-search-count">0</span>
          <button id="oma-search-next" type="button">›</button>
        </div>
        <label class="oma-field">THEME
          <select id="oma-theme">
            <option value="green">GREEN TERMINAL</option>
            <option value="amber">AMBER CRT</option>
            <option value="ice">ICE</option>
            <option value="sakura">SAKURA</option>
            <option value="paper">PAPER</option>
          </select>
        </label>
        <label class="oma-check"><input type="checkbox" id="oma-sound"> MENTION SOUND</label>
        <label class="oma-check"><input type="checkbox" id="oma-notify"> DESKTOP NOTIFY</label>
        <label class="oma-check"><input type="checkbox" id="oma-translate"> AUTO TRANSLATE</label>
        <label class="oma-field">TRANSLATE TO
          <input id="oma-target-lang" type="text" placeholder="en" maxlength="5">
        </label>
        <label class="oma-field">AUTO NICK
          <input id="oma-auto-nick" type="text" placeholder="nick (empty = off)">
        </label>
        <label class="oma-field">KEYWORDS
          <input id="oma-keywords" type="text" placeholder="nick, word, ...">
        </label>
        <label class="oma-field">IGNORE
          <input id="oma-ignore" type="text" placeholder="nick or word, ...">
        </label>
        <div class="oma-field">STATS
          <div id="oma-stats" class="oma-stats"></div>
        </div>
        <label class="oma-check"><input type="checkbox" id="oma-festive"> NEW YEAR VIBE</label>
        <div id="oma-countdown" class="oma-countdown"></div>
        <div class="oma-row">
          <button id="oma-export-txt" type="button">LOG .TXT</button>
          <button id="oma-export-json" type="button">LOG .JSON</button>
        </div>
        <button id="oma-load-older" type="button">LOAD OLDER FROM LOG</button>
        <button id="oma-clear-log" type="button">CLEAR LOG</button>
        <button id="oma-reload" type="button">RELOAD FROM GITHUB</button>
        <div id="oma-ver">v${VERSION}${gmRequest ? "" : " · HOT"}</div>
      </div>`;
    sidebar.append(panel);

    const body = document.getElementById("oma-body");
    const toggle = document.getElementById("oma-toggle");
    toggle.addEventListener("click", () => {
      body.hidden = !body.hidden;
      toggle.textContent = body.hidden ? "OMA TOOLS ▸" : "OMA TOOLS ▾";
    });

    /* поиск */
    const searchInput = document.getElementById("oma-search");
    let searchTimer;
    searchInput.addEventListener("input", e => {
      clearTimeout(searchTimer);
      const q = e.target.value;
      searchTimer = setTimeout(() => runSearch(q), 120);
    });
    searchInput.addEventListener("keydown", e => {
      if (e.key === "Enter") { e.preventDefault(); stepHit(e.shiftKey ? -1 : 1); }
      if (e.key === "Escape") { e.target.value = ""; runSearch(""); }
    });
    document.getElementById("oma-search-prev").addEventListener("click", () => stepHit(-1));
    document.getElementById("oma-search-next").addEventListener("click", () => stepHit(1));

    /* настройки */
    document.getElementById("oma-theme").addEventListener("change", e => applyTheme(e.target.value));
    document.getElementById("oma-sound").addEventListener("change", e => { cfg.sound = e.target.checked; persistCfg(); });
    document.getElementById("oma-notify").addEventListener("change", async e => {
      if (e.target.checked) {
        if (!("Notification" in window)) { e.target.checked = false; return; }
        let perm = Notification.permission;
        if (perm === "default") perm = await Notification.requestPermission();
        if (perm !== "granted") { e.target.checked = false; cfg.notify = false; persistCfg(); return; }
      }
      cfg.notify = e.target.checked;
      persistCfg();
    });
    document.getElementById("oma-keywords").addEventListener("input", e => { cfg.keywords = e.target.value; persistCfg(); });
    document.getElementById("oma-ignore").addEventListener("input", e => { cfg.ignore = e.target.value; persistCfg(); });
    document.getElementById("oma-translate").addEventListener("change", e => {
      cfg.autoTranslate = e.target.checked;
      persistCfg();
      if (e.target.checked && !canTranslate()) {
        e.target.checked = false;
        cfg.autoTranslate = false;
        persistCfg();
        alert("Перевод недоступен: нет ни Translator API, ни GM_xmlhttpRequest.");
      }
    });
    document.getElementById("oma-target-lang").addEventListener("input", e => { cfg.targetLang = e.target.value; persistCfg(); });
    document.getElementById("oma-auto-nick").addEventListener("input", e => { cfg.autoNick = e.target.value; persistCfg(); });
    document.getElementById("oma-festive").addEventListener("change", e => {
      cfg.festive = e.target.checked;
      persistCfg();
      festiveApply();
    });

    /* лог */
    document.getElementById("oma-export-txt").addEventListener("click", () => exportLog("txt"));
    document.getElementById("oma-export-json").addEventListener("click", () => exportLog("json"));
    document.getElementById("oma-load-older").addEventListener("click", loadOlder);
    document.getElementById("oma-reload").addEventListener("click", reloadScript);
    document.getElementById("oma-clear-log").addEventListener("click", () => {
      if (!confirm("Очистить сохранённый лог чата?")) return;
      log = [];
      seen.clear();
      save("log", log);
      stats.total = 0;
      stats.byNick.clear();
      renderStats();
      document.getElementById("oma-search").value = "";
      clearHits();
    });

    syncPanel();
    renderStats();
  }

  function syncPanel() {
    const set = (id, prop, value) => { const el = document.getElementById(id); if (el) el[prop] = value; };
    set("oma-theme", "value", cfg.theme);
    set("oma-sound", "checked", !!cfg.sound);
    set("oma-notify", "checked", !!cfg.notify);
    set("oma-keywords", "value", cfg.keywords);
    set("oma-ignore", "value", cfg.ignore);
    set("oma-translate", "checked", !!cfg.autoTranslate);
    set("oma-target-lang", "value", cfg.targetLang);
    set("oma-auto-nick", "value", cfg.autoNick);
    set("oma-festive", "checked", !!cfg.festive);
  }

  /* ===================== КОМПОЗЕР: ЧЕРНОВИК, ИСТОРИЯ, TAB ============ */

  let sent = load("sent", []);
  if (!Array.isArray(sent)) sent = [];
  let histPos = -1;
  let histDraft = "";

  function pushSent(text) {
    if (!text) return;
    if (sent[sent.length - 1] !== text) {
      sent.push(text);
      if (sent.length > 100) sent.shift();
      save("sent", sent);
    }
    histPos = -1;
    histDraft = "";
  }

  function navigateHistory(dir) {
    const input = msg();
    if (!input || !sent.length) return false;
    if (histPos === -1) {
      if (dir > 0) return false;
      histDraft = input.value;
      histPos = sent.length - 1;
    } else if (dir < 0) {
      if (histPos === 0) return true;
      histPos--;
    } else {
      histPos++;
      if (histPos >= sent.length) histPos = -1;
    }
    input.value = histPos === -1 ? histDraft : sent[histPos];
    input.setSelectionRange(input.value.length, input.value.length);
    return true;
  }

  let ac = null;
  function nickPool() {
    const pool = new Set();
    document.querySelectorAll("#users li").forEach(li => { const n = li.textContent.trim(); if (n) pool.add(n); });
    for (const e of log) if (e.kind !== "notice" && e.nick) pool.add(canonical(e.nick));
    return [...pool];
  }

  function completeNick() {
    const input = msg();
    if (!input) return false;
    const pos = input.selectionStart ?? input.value.length;
    const before = input.value.slice(0, pos);
    const start = before.search(/\S*$/);
    const token = before.slice(start);

    let matches;
    let index;
    if (ac && ac.start === start && ac.matches.includes(token)) {
      matches = ac.matches;
      index = (matches.indexOf(token) + 1) % matches.length;
    } else {
      const prefix = token.toLowerCase();
      matches = nickPool()
        .filter(n => n.toLowerCase().startsWith(prefix) && n.toLowerCase() !== prefix)
        .sort((a, b) => a.localeCompare(b));
      if (!matches.length) { ac = null; return false; }
      index = 0;
    }

    const replacement = matches[index];
    input.value = input.value.slice(0, start) + replacement + input.value.slice(pos);
    const caret = start + replacement.length;
    input.setSelectionRange(caret, caret);
    ac = { start, matches };
    return true;
  }

  let autoNickSending = false;

  // авто-ник: после подключения отправляет /nick <ник> через форму ввода
  function applyAutoNick() {
    if (!cfg.autoNick.trim()) return;
    const status = document.getElementById("status");
    let tries = 0;
    const timer = setInterval(() => {
      const input = msg();
      if (status?.textContent !== "CONNECTED" || !input) {
        if (++tries > 120) clearInterval(timer);
        return;
      }
      clearInterval(timer);
      const draft = input.value;
      autoNickSending = true;
      input.value = `/nick ${cfg.autoNick.trim()}`;
      document.getElementById("composer")?.requestSubmit();
      autoNickSending = false;
      input.value = draft;
    }, 500);
  }

  function setupComposer() {
    const input = msg();
    const composer = document.getElementById("composer");
    if (!input) return;

    // черновик
    const draft = load("draft", "");
    if (draft && !input.value) input.value = draft;
    input.addEventListener("input", () => save("draft", input.value), { signal });

    // сохранение отправленного и обновление черновика после отправки
    composer?.addEventListener("submit", () => { if (!autoNickSending) pushSent(input.value.trim()); }, { capture: true, signal });
    composer?.addEventListener("submit", () => setTimeout(() => save("draft", input.value), 0), { capture: true, signal });

    // Tab: автодополнение ников; ↑/↓: история ввода
    input.addEventListener("keydown", e => {
      if (e.key === "Tab") {
        if (completeNick()) e.preventDefault();
      } else if (e.key === "ArrowUp") {
        if (navigateHistory(-1)) e.preventDefault();
      } else if (e.key === "ArrowDown") {
        if (navigateHistory(1)) e.preventDefault();
      }
    });
    input.addEventListener("input", () => { ac = null; }, { signal });

    applyAutoNick();
  }

  /* ========================= ЦИТИРОВАНИЕ ============================= */

  function quoteLine(line) {
    const input = msg();
    if (!input) return;
    const nick = (line.querySelector(".nick")?.textContent || "")
      .replace(/^[<*]\s*/, "").replace(/>\s*$/, "").trim();
    const text = line.querySelector(".text")?.textContent || "";
    if (!nick || !text) return;

    const limit = input.maxLength > 0 ? input.maxLength : 500;
    const existing = input.value.trim();
    const prefix = `> <${nick}>: `;
    const room = limit - prefix.length - (existing ? existing.length + 1 : 1);
    const quoted = text.length > room ? text.slice(0, Math.max(0, room - 1)) + "…" : text;
    input.value = (prefix + quoted + " " + existing).slice(0, limit);
    input.focus();
    input.setSelectionRange(input.value.length, input.value.length);
  }

  function setupQuote() {
    const transcript = getTranscript();
    if (!transcript) return;
    transcript.addEventListener("click", e => {
      if (e.target.closest("a")) return;               // клик по ссылке
      if (e.target.closest("button")) return;          // клик по кнопкам (озвучка и т.п.)
      const sel = window.getSelection();
      if (sel && !sel.isCollapsed) return;             // выделение текста
      const line = e.target.closest(".line");
      if (!line || (!line.classList.contains("message") && !line.classList.contains("action"))) return;
      quoteLine(line);
    }, { signal });
  }

  /* ======================= ПРЫЖОК К НОВЫМ ============================ */

  function setupJump() {
    const chat = document.querySelector(".chat");
    if (!chat || document.getElementById("oma-jump")) return;

    const pill = document.createElement("button");
    pill.id = "oma-jump";
    pill.type = "button";
    chat.append(pill);

    pill.addEventListener("click", () => {
      const tr = getTranscript();
      if (tr) tr.scrollTop = tr.scrollHeight;
      resetNew();
    });
    getTranscript()?.addEventListener("scroll", () => {
      const tr = getTranscript();
      if (tr && nearBottom(tr)) resetNew();
    }, { signal });
  }

  /* ========================= МОБИЛЬНОЕ МЕНЮ ========================= */

  // На узких экранах сайдбар превращается в выдвижную шторку,
  // чтобы чат занимал всю ширину телефона.
  function setupMobile() {
    const menu = document.createElement("button");
    menu.id = "oma-menu";
    menu.type = "button";
    menu.textContent = "☰";
    menu.title = "Меню";
    menu.setAttribute("aria-label", "Меню");
    const backdrop = document.createElement("div");
    backdrop.id = "oma-backdrop";
    document.body.append(menu, backdrop);
    menu.addEventListener("click", () => document.body.classList.toggle("oma-side-open"));
    backdrop.addEventListener("click", () => document.body.classList.remove("oma-side-open"));
  }

  /* ========================= НОВОГОДНИЙ ВАЙБ ======================== */

  let festiveApply = () => {};
  let festiveTimer = null;
  const FESTIVE_HUES = [0, 38, 128, 205, 285, 330];

  function makeGarland(id, count, offset) {
    const garland = document.createElement("div");
    garland.id = id;
    garland.setAttribute("aria-hidden", "true");
    for (let i = 0; i < count; i++) {
      const bulb = document.createElement("span");
      bulb.style.setProperty("--i", i);
      bulb.style.setProperty("--hue", String(FESTIVE_HUES[(i + offset) % FESTIVE_HUES.length]));
      garland.append(bulb);
    }
    return garland;
  }

  function buildSnowLayer() {
    const snow = document.createElement("div");
    snow.id = "oma-snow";
    snow.setAttribute("aria-hidden", "true");
    const glyphs = ["❄", "❅", "❆", "✻"];
    for (let i = 0; i < 72; i++) {
      const r = Math.random();
      let size, duration, opacity, cls;
      if (r < 0.4) {
        size = 6 + Math.random() * 4; duration = 11 + Math.random() * 9; opacity = 0.2 + Math.random() * 0.22; cls = "oma-far";
      } else if (r < 0.75) {
        size = 10 + Math.random() * 5; duration = 7 + Math.random() * 6; opacity = 0.32 + Math.random() * 0.28; cls = "";
      } else {
        size = 16 + Math.random() * 8; duration = 4.5 + Math.random() * 4; opacity = 0.45 + Math.random() * 0.3; cls = "oma-near";
      }
      const fall = document.createElement("span");
      fall.className = "oma-fall";
      fall.style.left = `${Math.random() * 100}%`;
      fall.style.animationDuration = `${duration}s`;
      fall.style.animationDelay = `${-Math.random() * 20}s`;
      const flake = document.createElement("span");
      flake.className = `oma-flake ${cls}`;
      flake.textContent = glyphs[i % glyphs.length];
      flake.style.fontSize = `${size.toFixed(1)}px`;
      flake.style.opacity = opacity.toFixed(2);
      flake.style.setProperty("--sway", `${(8 + Math.random() * 26).toFixed(0)}px`);
      flake.style.setProperty("--spin", `${((Math.random() < 0.5 ? -1 : 1) * (120 + Math.random() * 260)).toFixed(0)}deg`);
      flake.style.animationDuration = `${(2.4 + Math.random() * 3.6).toFixed(2)}s`;
      flake.style.animationDelay = `${(-Math.random() * 4).toFixed(2)}s`;
      fall.append(flake);
      snow.append(fall);
    }
    return snow;
  }

  function buildStarsLayer() {
    const stars = document.createElement("div");
    stars.id = "oma-stars";
    stars.setAttribute("aria-hidden", "true");
    for (let i = 0; i < 24; i++) {
      const star = document.createElement("span");
      if (i % 5 === 0) star.className = "oma-star-big";
      star.style.left = `${(Math.random() * 100).toFixed(1)}%`;
      star.style.top = `${(Math.random() * 100).toFixed(1)}%`;
      star.style.animationDuration = `${(2 + Math.random() * 3.5).toFixed(2)}s`;
      star.style.animationDelay = `${(-Math.random() * 5).toFixed(2)}s`;
      stars.append(star);
    }
    return stars;
  }

  function fmtCountdown(ms) {
    const total = Math.max(0, Math.floor(ms / 1000));
    const d = Math.floor(total / 86400);
    const h = Math.floor((total % 86400) / 3600);
    const m = Math.floor((total % 3600) / 60);
    const s = total % 60;
    const pad = n => String(n).padStart(2, "0");
    return `${d > 0 ? `${d}д ` : ""}${pad(h)}:${pad(m)}:${pad(s)}`;
  }

  function startCountdown() {
    const el = document.getElementById("oma-countdown");
    if (!el) return;
    const tick = () => {
      const now = new Date();
      if (now.getMonth() === 0 && now.getDate() === 1) {
        el.textContent = "🎉 С Новым годом!";
        return;
      }
      const next = new Date(now.getFullYear() + 1, 0, 1, 0, 0, 0);
      el.textContent = `🎄 до Нового года: ${fmtCountdown(next - now)}`;
    };
    tick();
    clearInterval(festiveTimer);
    festiveTimer = setInterval(tick, 1000);
  }

  function setupFestive() {
    const garland = makeGarland("oma-garland", 28, 0);
    document.querySelector(".topbar")?.append(garland);

    const garland2 = makeGarland("oma-garland2", 18, 2);
    document.getElementById("composer")?.append(garland2);

    const snow = buildSnowLayer();
    document.body.append(snow);

    const stars = buildStarsLayer();
    document.body.append(stars);

    const frost = document.createElement("div");
    frost.id = "oma-frost";
    frost.setAttribute("aria-hidden", "true");
    document.body.append(frost);

    festiveApply = () => {
      const show = !!cfg.festive;
      for (const el of [garland, garland2, snow, stars, frost]) el.style.display = show ? "" : "none";
      const cd = document.getElementById("oma-countdown");
      if (cd) cd.style.display = show ? "" : "none";
      document.body.classList.toggle("oma-festive", show);
    };
    festiveApply();
    startCountdown();
  }

  /* ===================== ОЗВУЧКА СООБЩЕНИЙ (TTS) ===================== */

  // кнопка-иконка ▶ у каждого сообщения: читает текст встроенным голосом
  function addSpeakButton(line, nick, text) {
    if (!text.trim()) return;
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "oma-speak";
    btn.title = "Озвучить";
    btn.setAttribute("aria-label", "Озвучить сообщение");
    btn.textContent = "▶";

    let utterance = null;
    const reset = () => {
      utterance = null;
      btn.textContent = "▶";
      btn.classList.remove("oma-speaking");
    };

    btn.addEventListener("click", () => {
      if (!("speechSynthesis" in window)) { alert("В этом браузере нет speechSynthesis"); return; }
      const synth = window.speechSynthesis;
      if (utterance) { synth.cancel(); reset(); return; }
      synth.cancel();
      utterance = new SpeechSynthesisUtterance(nick ? `${nick}: ${text}` : text);
      utterance.lang = /[а-яё]/i.test(text) ? "ru-RU" : "en-US";
      utterance.onend = reset;
      utterance.onerror = reset;
      btn.textContent = "⏸";
      btn.classList.add("oma-speaking");
      synth.speak(utterance);
    });
    line.append(btn);
  }

  /* ===================== ПРЕВЬЮ КАРТИНОК ПО ССЫЛКЕ =================== */

  // Сервер принимает только текст, а CSP сайта режет внешние картинки.
  // Поэтому: ссылку на png/jpg/gif/webp превращаем в кнопку «показать»,
  // а картинку вставляем через GM_addElement (он обходит CSP) по клику.
  const IMG_URL = /(https?:\/\/[^\s<>"'`]+\.(?:png|jpe?g|gif|webp)(?:\?[^\s<>"'`]*)?)/i;

  function showImagePreview(line, text) {
    const m = text.match(IMG_URL);
    if (!m) return;
    const wrap = document.createElement("div");
    wrap.className = "oma-img";
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "oma-img-btn";
    btn.textContent = "🖼 показать картинку";
    btn.addEventListener("click", () => {
      btn.remove();
      const src = m[1];
      if (typeof GM_addElement === "function") {
        try {
          GM_addElement(wrap, "img", { src, loading: "lazy", referrerpolicy: "no-referrer" });
          return;
        } catch {}
      }
      const img = document.createElement("img");
      img.src = src;
      img.loading = "lazy";
      img.referrerPolicy = "no-referrer";
      wrap.append(img);
    });
    wrap.append(btn);
    line.after(wrap);
  }

  /* ========================= ЭМОДЗИ-ПИКЕР =========================== */

  const EMOJIS = [
    "😀", "😄", "😅", "😂", "🙂", "😉", "😊", "😍",
    "😎", "🤔", "🤯", "🥳", "😴", "😢", "😭", "😡",
    "👍", "👎", "👏", "🙏", "🤝", "💪", "🔥", "❤️",
    "💚", "💙", "💜", "✨", "⭐", "🌟", "🎄", "🎁",
    "❄️", "⛄", "🚀", "🤖", "👀", "🐱", "🍕", "☕",
    "🎉", "✅", "❌", "🦆", "🌙", "🧊", "🍪", "🎮",
  ];

  function setupEmoji() {
    const composer = document.getElementById("composer");
    const input = msg();
    if (!composer || !input || document.getElementById("oma-emoji-btn")) return;

    const btn = document.createElement("button");
    btn.id = "oma-emoji-btn";
    btn.type = "button";
    btn.title = "Эмодзи";
    btn.textContent = "☺";

    const pop = document.createElement("div");
    pop.id = "oma-emoji-pop";
    pop.hidden = true;
    for (const emoji of EMOJIS) {
      const b = document.createElement("button");
      b.type = "button";
      b.textContent = emoji;
      b.addEventListener("click", () => {
        const start = input.selectionStart ?? input.value.length;
        const end = input.selectionEnd ?? start;
        input.setRangeText(emoji, start, end, "end");
        input.focus();
        input.dispatchEvent(new Event("input", { bubbles: true }));
      });
      pop.append(b);
    }

    composer.querySelector("button[type=submit]")?.before(btn);
    document.querySelector(".chat")?.append(pop);

    btn.addEventListener("click", () => { pop.hidden = !pop.hidden; });
    document.addEventListener("click", e => {
      if (pop.hidden) return;
      if (!pop.contains(e.target) && e.target !== btn) pop.hidden = true;
    }, { signal });
    document.addEventListener("keydown", e => {
      if (e.key === "Escape") pop.hidden = true;
    }, { signal });
  }

  /* ==================== ОБНОВЛЕНИЕ И ПРИБОРКА ======================== */

  // пытается выполнить свежий код на месте: сначала eval, а если CSP его
  // режет (Firefox применяет CSP страницы даже в песочнице TM) — GM_addElement
  function applySource(source) {
    try {
      eval(source); // eslint-disable-line no-eval
      return "eval";
    } catch (err) {
      if (!/eval|CSP|unsafe|Content Security/i.test(String(err.message))) throw err;
    }
    if (typeof GM_addElement === "function") {
      GM_addElement("script", { textContent: source });
      return "gm";
    }
    return null;
  }

  async function reloadScript() {
    if (!gmRequest) {
      if (confirm("Обновление на лету недоступно в этом контексте (нет GM-доступа). Перезагрузить страницу?")) location.reload();
      return;
    }
    const btn = document.getElementById("oma-reload");
    if (btn) { btn.disabled = true; btn.textContent = "LOADING…"; }
    try {
      const source = await new Promise((resolve, reject) => {
        gmRequest({
          method: "GET",
          url: `${SCRIPT_URL}?t=${Date.now()}`,
          timeout: 15000,
          onload: res => res.status === 200 ? resolve(res.responseText) : reject(new Error(`HTTP ${res.status}`)),
          onerror: () => reject(new Error("network error")),
          ontimeout: () => reject(new Error("timeout")),
        });
      });
      if (!source.includes("==UserScript==")) throw new Error("ответ не похож на юзерскрипт");
      const remote = (source.match(/@version\s+([\w.-]+)/) || [])[1] || "?";
      if (remote === VERSION && !confirm(`Версия ${VERSION} уже установлена. Перезагрузить всё равно?`)) {
        if (btn) { btn.disabled = false; btn.textContent = "RELOAD FROM GITHUB"; }
        return;
      }
      teardown();
      if (!applySource(source) && confirm("Браузер не дал применить обновление на лету (CSP). Перезагрузить страницу?")) {
        location.reload();
      }
    } catch (err) {
      alert(`Не удалось обновить скрипт: ${err.message}`);
      const b = document.getElementById("oma-reload");
      if (b) { b.disabled = false; b.textContent = "RELOAD FROM GITHUB"; }
    }
  }

  function teardown() {
    abort.abort();
    try { window.speechSynthesis?.cancel(); } catch {}
    transcriptObserver?.disconnect();
    document.body.classList.remove("oma-side-open", "oma-festive");
    clearInterval(festiveTimer);
    for (const id of ["oma-panel", "oma-menu", "oma-backdrop", "oma-jump", "oma-garland", "oma-garland2", "oma-snow", "oma-stars", "oma-frost", "oma-emoji-btn", "oma-emoji-pop"]) document.getElementById(id)?.remove();
    document.querySelectorAll(".oma-speak").forEach(el => el.remove());
    document.querySelectorAll(".oma-img").forEach(el => el.remove());
    document.querySelectorAll(".oma-translation").forEach(el => el.remove());
    document.querySelectorAll(".line.oma-mention, .line.oma-hit, .line.oma-hit-current")
      .forEach(el => el.classList.remove("oma-mention", "oma-hit", "oma-hit-current"));
    if (omaSheet) document.adoptedStyleSheets = [...document.adoptedStyleSheets].filter(s => s !== omaSheet);
    omaStyleEl?.remove();
    if (window.__oma?.teardown === teardown) delete window.__oma;
  }

  /* ===================== АРХИВ ИЗ СОХРАНЁННОГО ЛОГА ================== */

  const ARCHIVE_CHUNK = 200;
  let archiveCursor = null;

  function nickColour(nick) {
    let hash = 0;
    for (const ch of nick.toLowerCase()) hash = ((hash * 31) + ch.charCodeAt(0)) | 0;
    return `hsl(${Math.abs(hash) % 360} 86% 72%)`;
  }

  function renderLogEntry(e) {
    const row = document.createElement("div");
    row.className = `line ${e.kind} oma-archive`;
    row.dataset.omaDone = "1";
    const clock = document.createElement("span");
    clock.className = "time";
    clock.textContent = e.time;
    const name = document.createElement("span");
    name.className = "nick";
    if (e.kind === "message") name.textContent = `<${e.nick}>`;
    else if (e.kind === "action") name.textContent = `* ${e.nick}`;
    else name.textContent = "!";
    if (e.nick && e.kind !== "notice") name.style.color = nickColour(e.nick);
    const body = document.createElement("span");
    body.className = "text";
    body.textContent = e.text;
    row.append(clock, name, body);
    return row;
  }

  function visibleKeys() {
    const keys = new Set();
    for (const line of document.querySelectorAll("#transcript .line")) {
      if (line.dataset.omaArchive) continue;
      const kind = line.classList.contains("action") ? "action"
        : line.classList.contains("message") ? "message" : "notice";
      const nick = (line.querySelector(".nick")?.textContent || "")
        .replace(/^[<*]\s*/, "").replace(/>\s*$/, "").trim();
      const text = line.querySelector(".text")?.textContent || "";
      const time = line.querySelector(".time")?.textContent || "";
      keys.add(`${time}|${kind}|${nick}|${text}`);
    }
    return keys;
  }

  // Старее серверной истории можно смотреть только из сохранённого лога:
  // вставляем в начало транскрипта по 200 старых сообщений за клик.
  function loadOlder() {
    const transcript = getTranscript();
    const btn = document.getElementById("oma-load-older");
    if (!transcript || !log.length) return;
    if (archiveCursor === null) archiveCursor = log.length - 1;

    const visible = visibleKeys();
    const chunk = [];
    const chunkKeys = new Set();
    while (archiveCursor >= 0 && chunk.length < ARCHIVE_CHUNK) {
      const e = log[archiveCursor--];
      const key = entryKey(e);
      if (visible.has(key) || chunkKeys.has(key)) continue;
      chunkKeys.add(key);
      chunk.push(e);
    }

    if (!chunk.length) {
      if (btn) {
        btn.textContent = "НЕТ СТАРЫХ СООБЩЕНИЙ";
        setTimeout(() => { btn.textContent = "LOAD OLDER FROM LOG"; }, 1500);
      }
      return;
    }

    const frag = document.createDocumentFragment();
    for (let i = chunk.length - 1; i >= 0; i--) frag.append(renderLogEntry(chunk[i]));
    transcript.insertBefore(frag, transcript.firstChild);
  }

  /* ======================== ГОРЯЧИЕ КЛАВИШИ ========================== */

  window.addEventListener("keydown", e => {
    if (!e.altKey || !e.shiftKey || e.ctrlKey || e.metaKey) return;
    const k = e.key.toLowerCase();
    if (k === "t") { e.preventDefault(); cycleTheme(); }
    if (k === "s") { e.preventDefault(); cfg.sound = !cfg.sound; persistCfg(); syncPanel(); }
    if (k === "p") { e.preventDefault(); document.getElementById("oma-toggle")?.click(); }
    if (k === "f") {
      e.preventDefault();
      const body = document.getElementById("oma-body");
      if (body?.hidden) document.getElementById("oma-toggle")?.click();
      document.getElementById("oma-search")?.focus();
    }
  }, { signal });

  /* ============================== СТАРТ ============================== */

  window.__oma = { version: VERSION, teardown };

  injectStyles();
  applyTheme(cfg.theme);
  buildPanel();
  setupComposer();
  setupQuote();
  setupJump();
  setupMobile();
  setupFestive();
  setupEmoji();
  observeTranscript();
})();
