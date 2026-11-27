// The gate: one script for every lens (Issue #7, "Gates"). It serves the repo root, plays one fixed tour per story
// in Chrome and fails on any fault. Listeners go in with addInitScript before the lens code runs.
//   node gate.mjs --lens lenses/xray/dist [--stories a,b,c] [--query k=v] [--out gate.json] [--headed] [--a11y axe]
// Exit 0 = PASS. The JSON lists every fail with its code, rule, story and tour state.
import { chromium } from "playwright-core";
import { readFileSync, existsSync, writeFileSync, readdirSync, statSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join, resolve, relative, dirname, extname } from "node:path";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { serve } from "./serve.mjs";
import { backgroundLuminance } from "./png.mjs";
import { stateAt, holdSeconds, nowText } from "../blocks/story/stateAt.mjs";
import { parseStory, checkStoryPath } from "../blocks/story/load.mjs";

const TOOLS = dirname(fileURLToPath(import.meta.url));
const REPO = resolve(TOOLS, "..");
const DEFAULT_STORIES = ["/stories/demo-1.story.js", "/stories/test/demo-1-shuffled.story.js", "/stories/ops-change.story.js"];
const W = 1440, H = 900;

// ---------- rules: every fail code maps to one rule ----------
const RULE = {
  OFFSITE_REQUEST: "H1", URL_IN_REQUEST_PLACE: "H1", RESOLVER: "H1",
  CONSOLE_ERROR: "H2", A11Y: "H3",
  NON_GET: "H4", FETCH_OFFSITE: "H4", WEBSOCKET: "H4", EVENTSOURCE: "H4", BEACON: "H4", RTC: "H4", FORM_SUBMIT: "H4",
  NAVIGATION: "H4", PRECONNECT: "H4", WINDOW_OPEN: "H4", CSP_MISSING: "H4", CSP_WEAK: "H4", CSP_VIOLATION: "H4",
  PAYLOAD: "H5", FOREIGN_TEXT: "H6", STORY_LOAD: "H6",
  CONTRACT: "contract", STATE: "contract", NOW: "contract", PHASE: "contract", SEEK_VS_PLAY: "contract", DEPTH: "contract",
  R1_FIT: "R1", R3_NOW_SIZE: "R3", R3_NOW_MOVES: "R3", R5_DEFAULT: "R5", R5_HOLD: "R5",
  R6_PAUSE: "R6", R6_STILL: "R6", R6_KEYS: "R6", R6_SCRUB: "R6",
  R14_OVERLAP: "R14", R14_OVERFLOW: "R14", R14_SMALL_TEXT: "R14",
  R16_LIGHT: "R16", R16_DARK: "R16", R17_CALM: "R17", R17_PREF: "R17", R18_ALIVE: "R18",
  NOTICES_MISSING: "notices", NOTICES_INCOMPLETE: "notices", FPS_LOW: "fps",
};
const MACHINE = ["H1", "H2", "H3", "H4", "H5", "H6", "contract", "R1", "R3", "R5", "R6", "R14", "R16", "R17", "R18", "notices"];
const CRITIC = ["R7", "R10", "R11", "R12", "R13"];
const NOT_CHECKED = ["R2", "R4", "R8", "R9", "R12 cold-user trial", "R15 (beyond the a11y engine)", "R19"];

// Signs of code, payloads, secrets or raw traffic (H5). Visible text, titles, labels and alt text are scanned.
const PAYLOAD = [/<\?php/i, /\b(passthru|eval|exec|system|popen)\s*\(/i, /\/bin\/(ba)?sh\b/, /\brm\s+-rf\b/, /\bcurl\s+-/, /\bwget\s+http/i,
  /\buid=\d+\(/, /\b(GET|POST|PUT) \/\S*\s+HTTP\/\d/, /Content-Type:\s*application/i, /\bpayload\b/i, /\bexploit\.(py|sh|rb)\b/i,
  /\bAKIA[0-9A-Z]{16}\b/, /\bgh[pousr]_[A-Za-z0-9]{36}\b/, /-----BEGIN [A-Z ]*PRIVATE KEY-----/, /\bpassword\s*[:=]\s*\S/i,
  /\beyJ[\w-]{8,}\.[\w-]{8,}\.[\w-]{8,}/, /<script\b/i, /\bunion\s+select\b/i, /'\s*or\s*'1'\s*=\s*'1/i, /#post_render|_drupal_ajax/i];

// ---------- arguments ----------
const argv = process.argv.slice(2);
const get = (k, d) => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : d; };
const lensDir = (get("--lens") || "").replace(/^\/+|\/+$/g, "");
const stories = (get("--stories") || DEFAULT_STORIES.join(",")).split(",").map((s) => s.trim()).filter(Boolean);
const extraQuery = get("--query", "");
const outFile = get("--out");
const headed = argv.includes("--headed");
const a11yName = get("--a11y", "axe");
if (!lensDir || !existsSync(join(REPO, lensDir, "index.html"))) {
  console.error("usage: node gate.mjs --lens <folder under the repo with index.html> [--stories /stories/a.story.js,...] [--query k=v] [--out f.json] [--headed]");
  process.exit(2);
}

// Fixture stories for the self-test: served under /stories/ only when no real story has that path.
// The JSON lists them; a result that used them is not valid for a merge.
const overlays = {};
for (const f of ["fx-demo.story.js", "test/fx-shuffled.story.js", "fx-ops.story.js"]) overlays["/stories/" + f] = join(TOOLS, "fixtures/stories", f);

const fails = [];
const fail = (code, story, state, detail) => fails.push({ code, rule: RULE[code] || "other", story, state, detail: String(detail).slice(0, 300) });

// The gate reads stories with goal 2's strict loader: the same path and wrapper rules as every lens.
function readStory(path) {
  checkStoryPath(path);
  const file = existsSync(join(REPO, path)) ? join(REPO, path) : overlays[path];
  if (!file) throw new Error("story not found: " + path);
  return parseStory(readFileSync(file, "utf8"));
}
function strings(o, out = new Set()) {
  if (typeof o === "string") out.add(o);
  else if (Array.isArray(o)) o.forEach((x) => strings(x, out));
  else if (o && typeof o === "object") for (const [k, v] of Object.entries(o)) { out.add(k); strings(v, out); }
  return out;
}
const norm = (s) => String(s || "").replace(/\s+/g, " ").trim();

// ---------- static checks on the lens folder ----------
function walk(dir) {
  return readdirSync(dir).flatMap((n) => { const f = join(dir, n); return statSync(f).isDirectory() ? (n === "node_modules" ? [] : walk(f)) : [f]; });
}
function staticChecks() {
  const dir = join(REPO, lensDir), html = readFileSync(join(dir, "index.html"), "utf8");
  // CSP meta tag: present, with default-src, and no wildcard or remote source.
  const meta = /<meta[^>]+http-equiv=["']?Content-Security-Policy["']?[^>]*>/i.exec(html);
  const csp = meta && /content=["']([^"']+)["']/i.exec(meta[0]);
  if (!csp) fail("CSP_MISSING", "-", "static", "index.html has no Content-Security-Policy meta tag");
  else {
    const dirs = Object.fromEntries(csp[1].split(";").map((d) => d.trim().split(/\s+/)).filter((d) => d[0]).map((d) => [d[0].toLowerCase(), d.slice(1)]));
    if (!dirs["default-src"]) fail("CSP_WEAK", "-", "static", "no default-src");
    for (const [k, v] of Object.entries(dirs)) for (const s of v) {
      if (/^(\*|https?:|wss?:|ftp:)$/i.test(s) || /^(https?:\/\/|wss?:\/\/|\*\.)/i.test(s) || (/\./.test(s) && !s.startsWith("'"))) fail("CSP_WEAK", "-", "static", `${k} allows ${s}`);
    }
  }
  // URLs in places that make a request, against the exact allow-list.
  const allow = new Set(readFileSync(join(TOOLS, "url-allow.txt"), "utf8").split("\n").map((l) => l.trim()).filter((l) => l && !l.startsWith("#")));
  const RX = [/\b(?:src|href|action|poster|data|srcset)\s*=\s*["'`]?\s*((?:https?:|wss?:)?\/\/[^"'`\s>)]+)/gi, /url\(\s*["']?\s*((?:https?:|wss?:)?\/\/[^"')\s]+)/gi,
    /\b(?:fetch|import|WebSocket|EventSource|sendBeacon|open|importScripts|Worker)\s*\(\s*["'`]\s*((?:https?:|wss?:)?\/\/[^"'`\s]+)/g, /@import\s+["']\s*((?:https?:)?\/\/[^"'\s]+)/gi];
  for (const f of walk(dir)) {
    if (![".html", ".htm", ".js", ".mjs", ".cjs", ".css", ".svg", ".json", ".webmanifest"].includes(extname(f).toLowerCase())) continue;
    const text = readFileSync(f, "utf8");
    for (const rx of RX) for (const m of text.matchAll(rx)) if (!allow.has(m[1])) fail("URL_IN_REQUEST_PLACE", "-", "static", `${relative(REPO, f)}: ${m[0].slice(0, 120)}`);
  }
  // THIRD-PARTY-NOTICES: present, and lists each runtime dependency of the lens package.
  const notices = join(dir, "THIRD-PARTY-NOTICES");
  if (!existsSync(notices)) fail("NOTICES_MISSING", "-", "static", "no THIRD-PARTY-NOTICES in " + lensDir);
  else {
    const text = readFileSync(notices, "utf8");
    for (const pj of [join(dir, "package.json"), join(dir, "..", "package.json")]) {
      if (!existsSync(pj)) continue;
      for (const name of Object.keys(JSON.parse(readFileSync(pj, "utf8")).dependencies || {})) if (!text.includes(name)) fail("NOTICES_INCOMPLETE", "-", "static", `${name} (from ${relative(REPO, pj)}) is not in THIRD-PARTY-NOTICES`);
      break;
    }
  }
}

// ---------- the page watchers, installed before any lens code ----------
const INIT = `(() => {
  const hit = window.__gateHit; if (typeof hit !== "function") return;
  const same = (u) => { try { return new URL(u, location.href).origin === location.origin; } catch { return false; } };
  const wrapCtor = (name, code) => { const C = window[name]; if (!C) return;
    window[name] = new Proxy(C, { construct(t, a, nt) { hit(code, String(a[0] || "")); return Reflect.construct(t, a, nt); } }); };
  wrapCtor("WebSocket", "WEBSOCKET"); wrapCtor("EventSource", "EVENTSOURCE");
  wrapCtor("RTCPeerConnection", "RTC"); wrapCtor("webkitRTCPeerConnection", "RTC");
  const f = window.fetch;
  window.fetch = function (input, init) {
    const url = typeof input === "string" || input instanceof URL ? String(input) : (input && input.url) || "";
    const method = String((init && init.method) || (input && input.method) || "GET").toUpperCase();
    if (!same(url)) hit("FETCH_OFFSITE", method + " " + url); else if (method !== "GET" && method !== "HEAD") hit("NON_GET", method + " " + url);
    return f.apply(this, arguments);
  };
  const xo = XMLHttpRequest.prototype.open;
  XMLHttpRequest.prototype.open = function (m, u) {
    const method = String(m).toUpperCase();
    if (!same(u)) hit("FETCH_OFFSITE", "XHR " + method + " " + u); else if (method !== "GET" && method !== "HEAD") hit("NON_GET", "XHR " + method + " " + u);
    return xo.apply(this, arguments);
  };
  const sb = Navigator.prototype.sendBeacon;
  if (sb) Navigator.prototype.sendBeacon = function (u) { hit("BEACON", String(u)); return sb.apply(this, arguments); };
  for (const k of ["submit", "requestSubmit"]) { const o = HTMLFormElement.prototype[k]; if (o) HTMLFormElement.prototype[k] = function () { hit("FORM_SUBMIT", this.action || ""); return o.apply(this, arguments); }; }
  document.addEventListener("submit", (e) => hit("FORM_SUBMIT", (e.target && e.target.action) || ""), true);
  const wo = window.open; window.open = function (u) { hit("WINDOW_OPEN", String(u || "")); return wo.apply(this, arguments); };
  document.addEventListener("securitypolicyviolation", (e) => hit("CSP_VIOLATION", e.violatedDirective + " " + e.blockedURI), true);
  const REL = /(^|\\s)(preconnect|dns-prefetch|prefetch|prerender|preload|modulepreload)(\\s|$)/i;
  const seen = new WeakSet();
  const look = () => document.querySelectorAll("link[rel]").forEach((l) => {
    if (seen.has(l)) return; seen.add(l);
    if (REL.test(l.rel) && l.getAttribute("href") && !same(l.href)) hit("PRECONNECT", l.rel + " " + l.href);
  });
  new MutationObserver(look).observe(document, { childList: true, subtree: true });
  document.addEventListener("DOMContentLoaded", look);
  const frames = [];
  let sec = 0, n = 0;
  const tick = (ts) => { const s = Math.floor(ts / 1000); if (s !== sec) { if (sec) frames.push(n); sec = s; n = 0; } n++; requestAnimationFrame(tick); };
  requestAnimationFrame(tick);
  Object.defineProperty(window, "__gateFrames", { value: () => frames.slice() });
})();`;

// ---------- what is checked at every tour state ----------
async function pageFacts(page) {
  return page.evaluate(() => {
    const vis = (e) => { if (!e) return false; const r = e.getBoundingClientRect(), cs = getComputedStyle(e); return r.width > 0 && r.height > 0 && cs.visibility !== "hidden" && cs.display !== "none" && e.closest("[hidden]") == null; };
    const box = (e) => { const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; };
    const layout = (e) => { let x = 0, y = 0; for (let n = e; n; n = n.offsetParent) { x += n.offsetLeft; y += n.offsetTop; } return { x, y }; }; // ignores transforms
    const now = document.querySelector('[data-wow="now"]'), phase = document.querySelector('[data-wow="phase"]'), primary = document.querySelector('[data-wow="primary"]');
    const text = [document.body ? document.body.innerText : "", ...[...document.querySelectorAll("[title],[aria-label],[alt],[placeholder]")].map((e) => [e.title, e.getAttribute("aria-label"), e.getAttribute("alt"), e.getAttribute("placeholder")].filter(Boolean).join(" "))].join("\n");
    // Label, toast and control boxes (R14).
    const items = [...document.querySelectorAll('[data-wow="label"],[data-wow="toast"],button,[role="button"],input,select')].filter(vis);
    const boxes = items.map((e) => ({ ...box(e), text: (e.innerText || e.getAttribute("aria-label") || e.tagName).slice(0, 40), over: e.matches('[data-wow="label"]') && e.scrollWidth > e.clientWidth + 1 }));
    let labels = [];
    try { labels = (window.__lens.labels && window.__lens.labels()) || []; } catch { labels = []; }
    // Smallest rendered text size.
    let minFont = 99, minText = "";
    const tw = document.createTreeWalker(document.body || document.documentElement, NodeFilter.SHOW_TEXT);
    for (let t = tw.nextNode(); t; t = tw.nextNode()) {
      if (!t.nodeValue.trim() || !t.parentElement || !vis(t.parentElement)) continue;
      const fs = parseFloat(getComputedStyle(t.parentElement).fontSize);
      if (fs < minFont) { minFont = fs; minText = t.nodeValue.trim().slice(0, 40); }
    }
    let s = null; try { s = window.__lens.state(); } catch {}
    return {
      state: s, text,
      nowText: now ? now.textContent : null, phaseText: phase ? phase.textContent : null,
      nowBox: now ? box(now) : null, nowPos: now ? layout(now) : null, nowFont: now ? parseFloat(getComputedStyle(now).fontSize) : null, nowVisible: vis(now), phaseVisible: vis(phase),
      primaryBox: primary && vis(primary) ? box(primary) : null,
      scrollW: document.documentElement.scrollWidth, scrollH: document.documentElement.scrollHeight,
      boxes, labels, minFont, minText,
    };
  });
}
const frames2 = (page) => page.evaluate(() => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok))));
const intersects = (a, b) => a.x < b.x + b.w - 1 && b.x < a.x + a.w - 1 && a.y < b.y + b.h - 1 && b.y < a.y + a.h - 1;
const inView = (b) => b && b.x >= 0 && b.y >= 0 && b.x + b.w <= W + 1 && b.y + b.h <= H + 1;

// ---------- one story, one tour ----------
async function runStory(browser, origin, a11y, storyPath, primaryStrings, isPrimary) {
  const story = readStory(storyPath);
  const ownLong = [...strings(story)].filter((s) => s.length >= 8 && /\s/.test(s)).sort((a, b) => b.length - a.length);
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, colorScheme: "dark", reducedMotion: "no-preference", serviceWorkers: "block" });
  const page = await ctx.newPage();
  let stateLabel = "load";
  const counts = {}, nowBoxes = [];
  const bump = (k) => { counts[stateLabel] = counts[stateLabel] || {}; counts[stateLabel][k] = (counts[stateLabel][k] || 0) + 1; };
  await page.exposeFunction("__gateHit", (code, detail) => fail(code, storyPath, stateLabel, detail));
  await page.addInitScript(INIT);
  await page.route("**/*", (r) => {
    const req = r.request(), u = new URL(req.url());
    bump("requests");
    if (u.origin !== origin) { fail("OFFSITE_REQUEST", storyPath, stateLabel, req.method() + " " + u.href); return r.abort(); }
    if (req.method() !== "GET" && req.method() !== "HEAD") { fail("NON_GET", storyPath, stateLabel, req.method() + " " + u.href); return r.abort(); }
    return r.continue();
  });
  page.on("websocket", (ws) => fail("WEBSOCKET", storyPath, stateLabel, ws.url()));
  page.on("popup", (p) => fail("WINDOW_OPEN", storyPath, stateLabel, p.url()));
  page.on("pageerror", (e) => fail("CONSOLE_ERROR", storyPath, stateLabel, String(e)));
  page.on("console", (m) => { if (m.type() === "error") fail("CONSOLE_ERROR", storyPath, stateLabel, m.text()); });
  let loaded = false;
  page.on("framenavigated", (f) => { if (f === page.mainFrame()) { if (loaded) fail("NAVIGATION", storyPath, stateLabel, f.url()); loaded = true; } });

  async function check(label, { a11yScan = true } = {}) {
    stateLabel = label;
    const f = await pageFacts(page);
    if (!f.state) { fail("CONTRACT", storyPath, label, "__lens.state() failed"); return f; }
    const want = stateAt(story, f.state.t);
    if (f.state.beatId !== want.beatId || f.state.stage !== want.stage || f.state.now !== want.now) fail("STATE", storyPath, label, `state() at t=${f.state.t.toFixed(2)} is ${f.state.beatId}/${f.state.stage}, stateAt is ${want.beatId}/${want.stage}`);
    // Equality, not "contains": the Now and phase elements show exactly the story text for this t.
    if (!f.nowVisible || norm(f.nowText) !== norm(want.now)) fail("NOW", storyPath, label, `t=${f.state.t.toFixed(2)} shows "${norm(f.nowText).slice(0, 80)}", want "${want.now.slice(0, 80)}"`);
    if (!f.phaseVisible || norm(f.phaseText) !== norm(want.stageName)) fail("PHASE", storyPath, label, `t=${f.state.t.toFixed(2)} shows "${norm(f.phaseText).slice(0, 60)}", want "${want.stageName}"`);
    for (const rx of PAYLOAD) { const m = f.text.match(rx); if (m) fail("PAYLOAD", storyPath, label, `${rx} -> ${m[0].slice(0, 40)}`); }
    if (!isPrimary) {
      // H6: no string of the primary story that this story does not have.
      // Remove this story's own sentences and names first, so a prefixed copy of an old text does not count.
      let rest = f.text;
      for (const s of ownLong) rest = rest.split(s).join(" ");
      for (const s of primaryStrings) if (rest.includes(s)) fail("FOREIGN_TEXT", storyPath, label, `"${s.slice(0, 60)}" is from another story`);
    }
    if (f.scrollW > W || f.scrollH > H) fail("R1_FIT", storyPath, label, `page is ${f.scrollW}x${f.scrollH}`);
    if (f.nowBox && !inView(f.nowBox)) fail("R1_FIT", storyPath, label, "Now line is not fully in view");
    if (f.primaryBox && !inView(f.primaryBox)) fail("R1_FIT", storyPath, label, "main button is not fully in view");
    if (f.nowFont != null && f.nowFont < 24) fail("R3_NOW_SIZE", storyPath, label, `Now text is ${f.nowFont}px`);
    if (f.nowPos) nowBoxes.push({ label, x: f.nowPos.x, y: f.nowPos.y });
    const all = [...f.boxes, ...f.labels.map((b) => ({ ...b, text: b.text || "label" }))];
    for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) if (intersects(all[i], all[j])) fail("R14_OVERLAP", storyPath, label, `"${all[i].text}" overlaps "${all[j].text}"`);
    for (const b of f.boxes) if (b.over) fail("R14_OVERFLOW", storyPath, label, `"${b.text}" overflows its box`);
    if (f.minFont < 12) fail("R14_SMALL_TEXT", storyPath, label, `${f.minFont}px: "${f.minText}"`);
    if (a11yScan) {
      const v = await a11y.scan(page);
      bump("a11y-scans");
      for (const x of v.filter((x) => x.impact === "serious" || x.impact === "critical")) fail("A11Y", storyPath, label, `${x.impact} ${x.id} x${x.nodes} ${x.target.join(" | ")}`);
    }
    return f;
  }
  const lens = (fn, arg) => page.evaluate(([fn, arg]) => window.__lens[fn](arg), [fn, arg]);
  const state = () => page.evaluate(() => window.__lens.state());

  // Natural play, densely sampled and never paused: an in-page timer reads state().t and the visible Now and phase
  // in ONE task every 20 ms while the clock runs. A lens that draws ahead (or late) only while playing fails here;
  // the paused samples below cannot see it, because a pause lets the lens redraw.
  let playSamples = 0;
  const startPlaySampler = () => page.evaluate(() => {
    clearInterval(window.__gatePlayTimer);
    const out = [], q = (k) => document.querySelector(`[data-wow="${k}"]`);
    window.__gatePlay = out;
    window.__gatePlayTimer = setInterval(() => {
      let s = null; try { s = window.__lens.state(); } catch { return; }
      if (!s || !s.playing) return;
      const n = q("now"), ph = q("phase");
      out.push({ t: s.t, speed: s.speed, now: n ? n.textContent : null, phase: ph ? ph.textContent : null });
    }, 20);
  });
  const stopPlaySampler = () => page.evaluate(() => { clearInterval(window.__gatePlayTimer); const o = window.__gatePlay || []; window.__gatePlay = []; return o; });
  function checkPlay(list, label) {
    playSamples += list.length;
    const bad = { NOW: [], PHASE: [] };
    for (const x of list) {
      // The screen may lag the clock by about two frames, never lead it: accept stateAt(t') for t' in [t - lag, t].
      const lag = 0.1 + 0.05 * (x.speed || 1);
      const lo = stateAt(story, x.t - lag), hi = stateAt(story, x.t);
      const nows = new Set(), phases = new Set();
      for (let i = lo.index; i <= hi.index; i++) nows.add(norm(nowText(story, i >= 0 ? story.beats[i] : null)));
      for (let i = lo.stageIndex; i <= hi.stageIndex; i++) phases.add(norm(story.stages[i].name));
      if (!nows.has(norm(x.now))) bad.NOW.push({ x, want: hi.now });
      if (!phases.has(norm(x.phase))) bad.PHASE.push({ x, want: hi.stageName });
    }
    for (const [code, b] of Object.entries(bad)) if (b.length) {
      const { x, want } = b[0];
      fail(code, storyPath, label, `${b.length} of ${list.length} samples while playing; first at t=${x.t.toFixed(2)} (${x.speed}x) shows "${norm(code === "NOW" ? x.now : x.phase).slice(0, 70)}", want "${want.slice(0, 70)}"`);
    }
  }

  // 1. Load (dark OS, fresh profile).
  const url = `${origin}/${lensDir}/index.html?story=${encodeURIComponent(storyPath)}${extraQuery ? "&" + extraQuery : ""}`;
  await page.goto(url, { waitUntil: "domcontentloaded" });
  const ok = await page.waitForFunction(() => window.__lens && typeof window.__lens.state === "function", null, { timeout: 10000 }).then(() => true, () => false);
  if (!ok) { fail(isPrimary ? "CONTRACT" : "STORY_LOAD", storyPath, "load", "window.__lens did not appear in 10 s"); await ctx.close(); return { story: storyPath, counts }; }
  const missing = await page.evaluate(() => ["seek", "play", "pause", "speed", "depth", "calm", "state"].filter((k) => typeof window.__lens[k] !== "function"));
  if (missing.length) { fail("CONTRACT", storyPath, "load", "missing __lens." + missing.join(", __lens.")); await ctx.close(); return { story: storyPath, counts }; }
  const t0 = Date.now();
  await startPlaySampler();
  const shot0 = await page.screenshot();
  const lum0 = backgroundLuminance(shot0);
  if (lum0 <= 0.7) fail("R16_LIGHT", storyPath, "load", `opens with background luminance ${lum0} under a dark OS (needs > 0.7)`);
  const s0 = await state();
  if (!(s0.speed === 1 || s0.mode === "step")) fail("R5_DEFAULT", storyPath, "load", `default speed ${s0.speed}, mode ${s0.mode}`);
  await check("load");

  // 2. First 5 s at the default pace: beat dwell (R5 hold), states at 1 s and 5 s, alive (R18).
  const changes = [{ id: s0.beatId, at: 0 }];
  let did1 = false;
  while (Date.now() - t0 < 5000) {
    const s = await state();
    if (s.beatId !== changes[changes.length - 1].id) changes.push({ id: s.beatId, at: (Date.now() - t0) / 1000 });
    if (!did1 && Date.now() - t0 >= 1000) { did1 = true; await check("1s"); }
    await page.waitForTimeout(100);
  }
  checkPlay(await stopPlaySampler(), "first 5 s, playing");
  for (let i = 1; i + 1 < changes.length; i++) {
    const b = story.beats.find((x) => x.id === changes[i].id), dwell = changes[i + 1].at - changes[i].at, need = holdSeconds(story, b);
    if (b && dwell < need - 0.35) fail("R5_HOLD", storyPath, "first 5 s", `beat ${b.id} stayed ${dwell.toFixed(2)} s at 1x, needs ${need.toFixed(2)} s`);
  }
  const shot5 = await page.screenshot();
  if (shot5.equals(shot0)) fail("R18_ALIVE", storyPath, "5s", "the screen did not change in the first 5 s");
  await check("5s");

  // 3. Keys: Space pauses and the screen is still (R6); Right goes to the next beat.
  stateLabel = "keys";
  await page.evaluate(() => { window.__lens.seek(0); window.__lens.play(); if (document.activeElement) document.activeElement.blur(); });
  await page.waitForTimeout(600);
  await page.keyboard.press("Space");
  await page.waitForTimeout(250);
  let s = await state();
  if (s.playing) fail("R6_PAUSE", storyPath, "keys", "Space did not pause");
  const stills = [];
  for (let i = 0; i < 3; i++) { stills.push(await page.screenshot()); if (i < 2) await page.waitForTimeout(1000); }
  if (!stills[0].equals(stills[1]) || !stills[1].equals(stills[2])) fail("R6_STILL", storyPath, "paused", "the screen still moves while paused");
  const before = (await state()).beatId;
  await page.keyboard.press("ArrowRight");
  await frames2(page);
  s = await state();
  if (story.beats.length > 1 && s.beatId === before) fail("R6_KEYS", storyPath, "keys", "ArrowRight did not go to the next beat");
  await check("after ArrowRight", { a11yScan: false });

  // 4. The whole story at 8x, sampled (natural play), then seek to the same t (seek vs play).
  stateLabel = "8x";
  await page.evaluate(() => { window.__lens.seek(0); window.__lens.speed(8); });
  await startPlaySampler();
  await page.evaluate(() => window.__lens.play());
  const framesBefore = (await page.evaluate(() => window.__gateFrames())).length;
  const samples = [];
  const deadline = Date.now() + 180000;
  let n = 0;
  while (Date.now() < deadline) {
    await page.waitForTimeout(700);
    await page.evaluate(() => window.__lens.pause());
    await frames2(page);
    const f = await check(`8x sample ${++n}`, { a11yScan: n % 4 === 1 });
    if (f.state) samples.push({ t: f.state.t, now: norm(f.nowText), phase: norm(f.phaseText) });
    if (!f.state || f.state.t >= story.duration - 1e-6) break;
    await page.evaluate(() => window.__lens.play());
  }
  checkPlay(await stopPlaySampler(), "8x, playing");
  if (!samples.length || samples[samples.length - 1].t < story.duration - 1e-6) fail("CONTRACT", storyPath, "8x", "the story did not reach its end at 8x in 3 minutes");
  const fps = (await page.evaluate(() => window.__gateFrames())).slice(framesBefore + 1);
  const pick = samples.filter((_, i) => i % Math.max(1, Math.floor(samples.length / 6)) === 0).slice(0, 6);
  for (const x of pick) {
    stateLabel = `seek ${x.t.toFixed(2)}`;
    await lens("seek", x.t);
    await frames2(page);
    const f = await check(`seek ${x.t.toFixed(2)}`, { a11yScan: false });
    if (norm(f.nowText) !== x.now || norm(f.phaseText) !== x.phase) fail("SEEK_VS_PLAY", storyPath, `seek ${x.t.toFixed(2)}`, "after a seek the Now or phase text differs from natural play at the same t");
  }

  // 5. Three scrubs through the scrubber itself.
  // The time scrubber: the range whose max is the story duration, else the first range.
  const ri = await page.evaluate((dur) => { const all = [...document.querySelectorAll('input[type="range"]')]; const i = all.findIndex((x) => Math.abs(Number(x.max) - dur) <= 1); return all.length ? Math.max(0, i) : -1; }, story.duration);
  const range = page.locator('input[type="range"]').nth(Math.max(0, ri));
  if (ri >= 0) {
    for (const frac of [0.85, 0.2, 0.55]) {
      const t = +(frac * story.duration).toFixed(1);
      stateLabel = `scrub ${t}`;
      await range.evaluate((el, [t, dur]) => { const min = Number(el.min || 0), max = Number(el.max || 100); el.value = String(min + (t / dur) * (max - min)); el.dispatchEvent(new Event("input", { bubbles: true })); el.dispatchEvent(new Event("change", { bubbles: true })); }, [t, story.duration]);
      await frames2(page);
      const f = await check(`scrub ${t}`);
      if (f.state && Math.abs(f.state.t - t) > Math.max(0.6, story.duration / 200)) fail("R6_SCRUB", storyPath, `scrub ${t}`, `scrubber set ${t}, state().t is ${f.state.t}`);
    }
  } else fail("R6_SCRUB", storyPath, "scrub", 'no input[type="range"] scrubber');

  // 6. Every depth, at the finding (or the middle).
  const atT = (story.beats.find((b) => b.finding) || story.beats[Math.floor(story.beats.length / 2)]).t;
  await lens("seek", atT);
  for (const d of [1, 2, 3, 4]) {
    stateLabel = `depth ${d}`;
    await lens("depth", d);
    await page.waitForTimeout(350);
    const f = await check(`depth ${d}`);
    if (f.state && f.state.depth !== d) fail("DEPTH", storyPath, `depth ${d}`, `state().depth is ${f.state.depth}`);
  }
  await lens("depth", 1);

  // 7. Calm on: no motion of the clock, same meaning.
  stateLabel = "calm";
  await lens("calm", true);
  const c1 = await state();
  await page.waitForTimeout(1200);
  const c2 = await state();
  if (!c2.calm || c2.playing || c2.t !== c1.t) fail("R17_CALM", storyPath, "calm", `calm=${c2.calm} playing=${c2.playing} t ${c1.t}->${c2.t}`);
  await check("calm");
  await lens("calm", false);

  // 8. One click gives dark.
  const theme = page.locator('[data-wow="theme"]').first();
  if (await theme.count()) {
    stateLabel = "dark";
    await theme.click({ timeout: 5000 });
    await page.waitForTimeout(500);
    const lum = backgroundLuminance(await page.screenshot());
    if (lum >= 0.4) fail("R16_DARK", storyPath, "dark", `after one click the background luminance is ${lum} (needs < 0.4)`);
    await check("dark");
    await theme.click({ timeout: 5000 });
    await page.waitForTimeout(300);
  } else fail("R16_DARK", storyPath, "dark", 'no [data-wow="theme"] switch');

  // 9. The end card.
  stateLabel = "end card";
  await lens("seek", story.duration);
  await page.waitForTimeout(500);
  await check("end card");

  // R3: the Now line stays in one place at every state.
  const moved = nowBoxes.filter((b) => Math.abs(b.x - nowBoxes[0].x) > 2 || Math.abs(b.y - nowBoxes[0].y) > 2);
  if (moved.length) fail("R3_NOW_MOVES", storyPath, moved[0].label, `Now line moved from (${nowBoxes[0].x},${nowBoxes[0].y}) to (${moved[0].x},${moved[0].y})`);
  await ctx.close();
  return { story: storyPath, counts, samples: samples.length, playSamples, fps };
}

// R17: with prefers-reduced-motion the lens opens in calm mode and does not autoplay.
async function reducedMotion(browser, origin, storyPath) {
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, colorScheme: "light", reducedMotion: "reduce", serviceWorkers: "block" });
  const page = await ctx.newPage();
  await page.route("**/*", (r) => (new URL(r.request().url()).origin === origin && r.request().method() === "GET" ? r.continue() : r.abort()));
  await page.goto(`${origin}/${lensDir}/index.html?story=${encodeURIComponent(storyPath)}${extraQuery ? "&" + extraQuery : ""}`);
  const ok = await page.waitForFunction(() => window.__lens && window.__lens.state, null, { timeout: 10000 }).then(() => true, () => false);
  if (ok) {
    const a = await page.evaluate(() => window.__lens.state());
    await page.waitForTimeout(2500);
    const b = await page.evaluate(() => window.__lens.state());
    if (!b.calm || b.playing || b.t !== a.t) fail("R17_PREF", storyPath, "reduced motion", `calm=${b.calm} playing=${b.playing} t ${a.t}->${b.t}`);
  }
  await ctx.close();
}

// ---------- main ----------
const gitSha = (p) => { try { return execFileSync("git", ["-C", p, "log", "-1", "--format=%H", "--", "."], { encoding: "utf8" }).trim() || null; } catch { return null; } };
const sha256 = (f) => createHash("sha256").update(readFileSync(f)).digest("hex");
const started = Date.now();
staticChecks();
const a11y = await import(`./a11y/${a11yName.replace(/[^a-z0-9-]/gi, "")}.mjs`);
const { srv, log, origin } = await serve(REPO, { overlays });
const browser = await chromium.launch({ channel: "chrome", headless: !headed, args: ["--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1", "--disable-background-networking", "--no-first-run"] });
const runs = [];
const primaryStory = readStory(stories[0]);
const primaryOnly = new Set();
for (const s of strings(primaryStory)) if (s.length >= 8 && /\s/.test(s)) primaryOnly.add(s);
for (let i = 0; i < stories.length; i++) {
  const mine = i === 0 ? new Set() : strings(readStory(stories[i]));
  const foreign = [...primaryOnly].filter((s) => !mine.has(s));
  try { runs.push(await runStory(browser, origin, a11y, stories[i], foreign, i === 0)); }
  catch (e) { fail(i === 0 ? "CONTRACT" : "STORY_LOAD", stories[i], "tour", e.message.split("\n")[0]); }
}
try { await reducedMotion(browser, origin, stories[0]); } catch (e) { fail("R17_PREF", stories[0], "reduced motion", e.message.split("\n")[0]); }
await browser.close();
srv.close();

// fps: median frames per second while the story plays at 8x. Only a headed run with the GPU counts (the validator's).
const allFps = runs.flatMap((r) => r.fps || []).sort((a, b) => a - b);
const median = allFps.length ? allFps[Math.floor(allFps.length / 2)] : null;
if (headed && median != null && median < 30) fail("FPS_LOW", stories[0], "8x", `median ${median} fps`);
const rules = {};
for (const r of MACHINE) rules[r] = fails.some((f) => f.rule === r) ? "FAIL" : "PASS";
rules.fps = headed ? (median == null ? "NOT CHECKED" : median >= 30 ? "PASS" : "FAIL") : "NOT CHECKED (headless)";
for (const r of CRITIC) rules[r] = "CRITIC";
for (const r of NOT_CHECKED) rules[r] = "NOT CHECKED";
const res = {
  gate: "tools/gate.mjs", gateSha256: sha256(fileURLToPath(import.meta.url)), when: new Date().toISOString(), seconds: Math.round((Date.now() - started) / 1000),
  lens: lensDir, lensCommit: gitSha(join(REPO, lensDir)), query: extraQuery || null, stories, a11yEngine: a11y.name, headed,
  loader: "blocks/story/load.mjs", fixturesServed: [...log.overlaysServed], serverRejected: log.rejected,
  fps: { median, seconds: allFps.length }, rules, fails, runs: runs.map(({ fps, ...r }) => r),
  pass: fails.length === 0,
};
if (res.fixturesServed.length) res.note = "Self-test fixture stories were served: this result is not valid for a merge.";
if (outFile) writeFileSync(resolve(outFile), JSON.stringify(res, null, 2) + "\n");
const codes = [...new Set(fails.map((f) => f.code))];
console.log(`${res.pass ? "PASS" : "FAIL"} ${lensDir}${extraQuery ? "?" + extraQuery : ""} in ${res.seconds} s` + (codes.length ? `: ${codes.join(", ")}` : "") + (res.note ? `  (${res.note})` : ""));
if (!outFile) for (const f of fails.slice(0, 30)) console.log(`  ${f.code} [${f.rule}] ${f.story} @ ${f.state}: ${f.detail}`);
process.exit(res.pass ? 0 : 1);
