// The gate: one script for every lens (Issue #7, "Gates"). It serves the repo root, plays one fixed tour per story
// in Chrome and fails on any fault. Listeners go in with addInitScript before the lens code runs.
//   node gate.mjs --lens lenses/xray/dist [--stories a,b,c] [--query k=v] [--out gate.json] [--headed] [--a11y axe]
// Exit 0 = PASS. The JSON lists every fail with its code, rule, story and tour state.
import { chromium } from "playwright-core";
import { readFileSync, existsSync, writeFileSync, readdirSync, statSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join, resolve, relative, dirname, extname } from "node:path";
import { createHash, randomBytes } from "node:crypto";
import { execFileSync } from "node:child_process";
import { serve } from "./serve.mjs";
import { cspFindings, cspMetas, noticesFindings } from "./static-checks.mjs";
import { backgroundLuminance } from "./png.mjs";
import { stateAt, holdSeconds, nowText } from "../blocks/story/stateAt.mjs";
import { momentAt, RESCUE } from "../blocks/story/moment.mjs";
import { parseStory, checkStoryPath } from "../blocks/story/load.mjs";
import { timeAtWall } from "./approach-times.mjs";

const TOOLS = dirname(fileURLToPath(import.meta.url));
const REPO = resolve(TOOLS, "..");
const DEFAULT_STORIES = ["/stories/demo-1.story.js", "/stories/test/demo-1-shuffled.story.js", "/stories/ops-change.story.js", "/stories/deploy-rollback.story.js"];
const W = 1440, H = 900;

// ---------- rules: every fail code maps to one rule ----------
const RULE = {
  OFFSITE_REQUEST: "H1", URL_IN_REQUEST_PLACE: "H1", RESOLVER: "H1",
  CONSOLE_ERROR: "H2", A11Y: "H3",
  NON_GET: "H4", FETCH_OFFSITE: "H4", WEBSOCKET: "H4", EVENTSOURCE: "H4", BEACON: "H4", RTC: "H4", FORM_SUBMIT: "H4",
  NAVIGATION: "H4", PRECONNECT: "H4", WINDOW_OPEN: "H4", CSP_MISSING: "H4", CSP_WEAK: "H4", CSP_VIOLATION: "H4",
  PAYLOAD: "H5", FOREIGN_TEXT: "H6", STORY_LOAD: "H6",
  CONTRACT: "contract", RESCUE_TITLE_EARLY: "contract", STATE: "contract", NOW: "contract", PHASE: "contract", SEEK_VS_PLAY: "contract", DEPTH: "contract",
  R1_FIT: "R1", R3_NOW_SIZE: "R3", R3_NOW_MOVES: "R3", R5_DEFAULT: "R5", R5_HOLD: "R5",
  R6_PAUSE: "R6", R6_STILL: "R6", R6_KEYS: "R6", R6_SCRUB: "R6",
  R14_OVERLAP: "R14", R14_OVERFLOW: "R14", R14_SMALL_TEXT: "R14", STAGE_EMPTY: "R14",
  R16_LIGHT: "R16", R16_DARK: "R16", R17_CALM: "R17", R17_PREF: "R17", R18_ALIVE: "R18",
  NOTICES_MISSING: "notices", NOTICES_INCOMPLETE: "notices", NOTICES_LICENSE: "notices", FPS_LOW: "fps",
};
const MACHINE = ["H1", "H2", "H3", "H4", "H5", "H6", "contract", "R1", "R3", "R5", "R6", "R14", "R16", "R17", "R18", "notices"];
const CRITIC = ["R7", "R10", "R11", "R12", "R13"];
const NOT_CHECKED = ["R2", "R4", "R8", "R9", "R12 cold-user trial", "R15 (beyond the a11y engine)", "R19"];

// A stage frame needs at least this many labelled shapes (STAGE_EMPTY): visible leaf elements that hold text (HTML or SVG), shown at
// opacity 0.3 or more, INSIDE the [data-wow="stage"] element (the scene only; header, footer, caption bar and controls are outside it).
// Two, so a blank slab (0) and a lone title over an empty grid (1) fail. The run record has the lowest count seen (labelledMin, labelledAt).
const MIN_LABELLED = 2;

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
const staticOnly = argv.includes("--static-only"); // the self-test of the static checks: no browser
const NS = "__g" + randomBytes(6).toString("hex"); // the page-side names are random per run, so a lens cannot look for them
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
const fail = (code, story, state, detail) => {
  const f = { code, rule: RULE[code] || "other", story, state, detail: String(detail).slice(0, 300) };
  if (!fails.some((x) => x.code === f.code && x.story === f.story && x.state === f.state && x.detail === f.detail)) fails.push(f);
};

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
  // CSP meta tag(s): parsed in full, every directive; only 'self', 'none', data:, blob: and keywords are allowed (static-checks.mjs).
  for (const f of cspFindings(cspMetas(html))) fail(f.code, "-", "static", f.detail);
  // URLs in places that make a request, against the exact allow-list.
  const allow = new Set(readFileSync(join(TOOLS, "url-allow.txt"), "utf8").split("\n").map((l) => l.trim()).filter((l) => l && !l.startsWith("#")));
  const RX = [/\b(?:src|href|action|poster|data|srcset)\s*=\s*["'`]?\s*((?:https?:|wss?:)?\/\/[^"'`\s>)]+)/gi, /url\(\s*["']?\s*((?:https?:|wss?:)?\/\/[^"')\s]+)/gi,
    /\b(?:fetch|import|WebSocket|EventSource|sendBeacon|open|importScripts|Worker)\s*\(\s*["'`]\s*((?:https?:|wss?:)?\/\/[^"'`\s]+)/g, /@import\s+["']\s*((?:https?:)?\/\/[^"'\s]+)/gi,
    /\b(?:from|import)\s*["'`]\s*((?:https?:|wss?:)?\/\/[^"'`\s]+)/g]; // static imports: import x from "https://..."; import "https://..."
  for (const f of walk(dir)) {
    if (![".html", ".htm", ".js", ".mjs", ".cjs", ".css", ".svg", ".json", ".webmanifest"].includes(extname(f).toLowerCase())) continue;
    const text = readFileSync(f, "utf8");
    for (const rx of RX) for (const m of text.matchAll(rx)) if (!allow.has(m[1])) fail("URL_IN_REQUEST_PLACE", "-", "static", `${relative(REPO, f)}: ${m[0].slice(0, 120)}`);
  }
  // THIRD-PARTY-NOTICES against the build's own list of bundled packages (dist/third-party.json, transitive too):
  // every shipped package listed with an allowed licence; nothing the lock file, a source map or the bundle shows may be missing.
  for (const f of noticesFindings(dir, REPO)) fail(f.code, "-", "static", f.detail);
}

// ---------- the page watchers, installed before any lens code ----------
const INIT = `(() => {
  const NS = ${JSON.stringify(NS)};
  const hit = window[NS + "Hit"]; if (typeof hit !== "function") return;
  const same = (u) => { try { return new URL(u, location.href).origin === location.origin; } catch { return false; } };
  const show = (a) => { try { return a.map((x) => typeof x === "string" ? x : JSON.stringify(x)).join(" "); } catch { return String(a[0]); } };
  // BLOCKED, not only flagged: these constructors throw, so no handshake and no STUN packet leaves. (A Worker has no init
  // script: the browser-level block in main() covers it.) Init scripts run in every frame, about:blank iframes included.
  const block = (name, code) => { const C = window[name]; if (!C) return;
    window[name] = new Proxy(C, { construct(t, a) { hit(code, show(a)); throw new DOMException("blocked by the gate", "SecurityError"); } }); };
  block("WebSocket", "WEBSOCKET"); block("EventSource", "EVENTSOURCE");
  block("RTCPeerConnection", "RTC"); block("webkitRTCPeerConnection", "RTC");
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
  // A link is checked when it is added and again at EVERY change of its rel or href (a link that becomes preconnect later).
  const REL = /(^|\\s)(preconnect|dns-prefetch|prefetch|prerender|preload|modulepreload)(\\s|$)/i;
  const look = (l) => { if (l && l.localName === "link" && REL.test(l.rel) && l.getAttribute("href") && !same(l.href)) hit("PRECONNECT", l.rel + " " + l.href); };
  const lookAll = (n) => { look(n); if (n.querySelectorAll) n.querySelectorAll("link[rel]").forEach(look); };
  new MutationObserver((ms) => { for (const m of ms) { if (m.type === "attributes") look(m.target); else m.addedNodes.forEach((n) => n.nodeType === 1 && lookAll(n)); } })
    .observe(document, { childList: true, subtree: true, attributes: true, attributeFilter: ["rel", "href"] });
  document.addEventListener("DOMContentLoaded", () => lookAll(document));
  // Visible, not only present: shown, opaque enough (the element and every parent), not transparent text, and on top at its centre.
  const vis = (e) => { if (!e) return false; const r = e.getBoundingClientRect(), cs = getComputedStyle(e); return r.width > 0 && r.height > 0 && cs.visibility !== "hidden" && cs.display !== "none" && e.closest("[hidden]") == null; };
  const shown = (e) => {
    if (!vis(e)) return false;
    let op = 1; for (let n = e; n; n = n.parentElement) op *= parseFloat(getComputedStyle(n).opacity);
    if (op < 0.5) return false;
    const cs = getComputedStyle(e);
    if (/^rgba\\(.*,\\s*0\\)$/.test(cs.color) || cs.color === "transparent") return false;
    const r = e.getBoundingClientRect(), top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
    return Boolean(top) && (e.contains(top) || (cs.pointerEvents === "none" && top.contains(e)));
  };
  Object.defineProperty(window, NS + "Shown", { value: (sel) => [...document.querySelectorAll(sel)].filter(shown) });
  Object.defineProperty(window, NS + "Vis", { value: vis });
  const frames = [];
  let sec = 0, n = 0;
  const tick = (ts) => { const s = Math.floor(ts / 1000); if (s !== sec) { if (sec) frames.push(n); sec = s; n = 0; } n++; requestAnimationFrame(tick); };
  requestAnimationFrame(tick);
  Object.defineProperty(window, NS + "Frames", { value: () => frames.slice() });
})();`;

// ---------- what is checked at every tour state ----------
async function pageFacts(page) {
  return page.evaluate((NS) => {
    const vis = window[NS + "Vis"], shownAll = window[NS + "Shown"];
    const box = (e) => { const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; };
    const layout = (e) => { let x = 0, y = 0; for (let n = e; n; n = n.offsetParent) { x += n.offsetLeft; y += n.offsetTop; } return { x, y }; }; // ignores transforms
    const nowEls = [...document.querySelectorAll(`[data-wow="now"]`)], phaseEls = [...document.querySelectorAll(`[data-wow="phase"]`)], primary = document.querySelector(`[data-wow="primary"]`);
    const nowShown = shownAll(`[data-wow="now"]`), phaseShown = shownAll(`[data-wow="phase"]`), now = nowShown[0] || nowEls[0] || null, phase = phaseShown[0] || phaseEls[0] || null;
    const text = [document.body ? document.body.innerText : "", ...[...document.querySelectorAll("[title],[aria-label],[alt],[placeholder]")].map((e) => [e.title, e.getAttribute("aria-label"), e.getAttribute("alt"), e.getAttribute("placeholder")].filter(Boolean).join(" "))].join("\n");
    // Label, toast and control boxes (R14).
    const items = [...document.querySelectorAll('[data-wow="label"],[data-wow="toast"],button,[role="button"],input,select')].filter(vis);
    const boxes = items.map((e) => ({ ...box(e), text: (e.innerText || e.getAttribute("aria-label") || e.tagName).slice(0, 40), over: e.matches('[data-wow="label"]') && e.scrollWidth > e.clientWidth + 1 }));
    // Labelled shapes (STAGE_EMPTY): leaf text only inside the visible stage element, never the page chrome or caption bar.
    const stages = [...document.querySelectorAll(`[data-wow="stage"]`)].filter(vis), skip = '[data-wow="now"],[data-wow="phase"],[data-wow="total"],[data-wow="theme"],[data-wow="calm"]';
    let labelled = 0;
    for (const st of stages) for (const e of st.querySelectorAll("*")) {
      if (e.children.length || !(e.textContent || "").trim() || e.closest(skip) || !vis(e)) continue;
      let op = 1; for (let n = e; n; n = n.parentElement) op *= parseFloat(getComputedStyle(n).opacity);
      if (op >= 0.3) labelled++;
    }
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
      // The first VISIBLE Now / phase element; nowTexts holds the text of every visible one (a visible stale decoy fails too).
      nowText: now ? now.textContent : null, phaseText: phase ? phase.textContent : null,
      nowTexts: nowShown.map((e) => e.textContent), phaseTexts: phaseShown.map((e) => e.textContent), nowCount: nowEls.length, phaseCount: phaseEls.length,
      nowBox: now ? box(now) : null, nowPos: now ? layout(now) : null, nowFont: now ? parseFloat(getComputedStyle(now).fontSize) : null, nowVisible: nowShown.length > 0, phaseVisible: phaseShown.length > 0,
      primaryBox: primary && vis(primary) ? box(primary) : null,
      scrollW: document.documentElement.scrollWidth, scrollH: document.documentElement.scrollHeight,
      boxes, labels, minFont, minText, labelled,
    };
  }, NS);
}
const frames2 = (page) => page.evaluate(() => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok))));
const intersects = (a, b) => a.x < b.x + b.w - 1 && b.x < a.x + a.w - 1 && a.y < b.y + b.h - 1 && b.y < a.y + a.h - 1;
const inView = (b) => b && b.x >= 0 && b.y >= 0 && b.x + b.w <= W + 1 && b.y + b.h <= H + 1;

// The watchers of a page: init script, the failing route, WebSocket, popups and console errors. Used by every context of the gate,
// the reduced-motion one too. The route aborts and fails any request that is not GET or HEAD to the exact served origin.
async function watch(page, origin, storyPath, label, bump = () => {}) {
  await page.exposeFunction(NS + "Hit", (code, detail) => fail(code, storyPath, label(), detail));
  await page.addInitScript(INIT);
  await page.route("**/*", (r) => {
    const req = r.request(), u = new URL(req.url());
    bump("requests");
    if (u.origin !== origin) { fail("OFFSITE_REQUEST", storyPath, label(), req.method() + " " + u.href); return r.abort(); }
    if (req.method() !== "GET" && req.method() !== "HEAD") { fail("NON_GET", storyPath, label(), req.method() + " " + u.href); return r.abort(); }
    return r.continue();
  });
  page.on("websocket", (ws) => fail("WEBSOCKET", storyPath, label(), ws.url()));
  page.on("popup", (p) => fail("WINDOW_OPEN", storyPath, label(), p.url()));
  page.on("pageerror", (e) => fail("CONSOLE_ERROR", storyPath, label(), String(e)));
  page.on("console", (m) => { if (m.type() === "error") fail("CONSOLE_ERROR", storyPath, label(), m.text()); });
}

// ---------- one story, one tour ----------
async function runStory(browser, origin, a11y, storyPath, primaryStrings, isPrimary) {
  const story = readStory(storyPath);
  const ownLong = [...strings(story)].filter((s) => s.length >= 8 && /\s/.test(s)).sort((a, b) => b.length - a.length);
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, colorScheme: "dark", reducedMotion: "no-preference", serviceWorkers: "block" });
  const page = await ctx.newPage();
  let stateLabel = "load";
  const counts = {}, nowBoxes = [];
  let labelledMin = null, labelledAt = null;
  const bump = (k) => { counts[stateLabel] = counts[stateLabel] || {}; counts[stateLabel][k] = (counts[stateLabel][k] || 0) + 1; };
  await watch(page, origin, storyPath, () => stateLabel, bump);
  let loaded = false;
  page.on("framenavigated", (f) => { if (f === page.mainFrame()) { if (loaded) fail("NAVIGATION", storyPath, stateLabel, f.url()); loaded = true; } });

  async function check(label) {
    stateLabel = label;
    let f = await pageFacts(page);
    // A Now or phase element, or a scene, that is mid-fade is not yet "visible": look once more before failing.
    if (!f.nowVisible || !f.phaseVisible || f.labelled < MIN_LABELLED) { await page.waitForTimeout(450); f = await pageFacts(page); }
    if (!f.state) { fail("CONTRACT", storyPath, label, "__lens.state() failed"); return f; }
    const want = stateAt(story, f.state.t);
    if (f.state.beatId !== want.beatId || f.state.stage !== want.stage || f.state.now !== want.now) fail("STATE", storyPath, label, `state() at t=${f.state.t.toFixed(2)} is ${f.state.beatId}/${f.state.stage}, stateAt is ${want.beatId}/${want.stage}`);
    // Equality, not "contains": the Now and phase elements show exactly the story text for this t.
    // Every VISIBLE [data-wow="now"] must show it (an invisible element with the true text does not count, a visible stale one fails).
    if (!f.nowVisible) fail("NOW", storyPath, label, `t=${f.state.t.toFixed(2)}: no visible [data-wow="now"] element (${f.nowCount} in the page)`);
    for (const t of f.nowTexts) if (norm(t) !== norm(want.now)) fail("NOW", storyPath, label, `t=${f.state.t.toFixed(2)} shows "${norm(t).slice(0, 80)}", want "${want.now.slice(0, 80)}"`);
    if (!f.phaseVisible) fail("PHASE", storyPath, label, `t=${f.state.t.toFixed(2)}: no visible [data-wow="phase"] element (${f.phaseCount} in the page)`);
    for (const t of f.phaseTexts) if (norm(t) !== norm(want.stageName)) fail("PHASE", storyPath, label, `t=${f.state.t.toFixed(2)} shows "${norm(t).slice(0, 60)}", want "${want.stageName}"`);
    for (const rx of PAYLOAD) { const m = f.text.match(rx); if (m) fail("PAYLOAD", storyPath, label, `${rx} -> ${m[0].slice(0, 40)}`); }
    if (!isPrimary) {
      // H6: no string of the primary story that this story does not have.
      // Remove this story's own sentences and names first, so a prefixed copy of an old text does not count.
      let rest = f.text;
      for (const s of ownLong) rest = rest.split(s).join(" ");
      for (const s of primaryStrings) if (rest.includes(s)) fail("FOREIGN_TEXT", storyPath, label, `"${s.slice(0, 60)}" is from another story`);
    }
    if (labelledMin === null || f.labelled < labelledMin) { labelledMin = f.labelled; labelledAt = `${label} (t=${f.state.t.toFixed(2)}, depth ${f.state.depth})`; }
    if (f.labelled < MIN_LABELLED) fail("STAGE_EMPTY", storyPath, label, `t=${f.state.t.toFixed(2)}: ${f.labelled} labelled shapes on the stage, needs ${MIN_LABELLED}`);
    if (f.scrollW > W || f.scrollH > H) fail("R1_FIT", storyPath, label, `page is ${f.scrollW}x${f.scrollH}`);
    if (f.nowBox && !inView(f.nowBox)) fail("R1_FIT", storyPath, label, "Now line is not fully in view");
    if (f.primaryBox && !inView(f.primaryBox)) fail("R1_FIT", storyPath, label, "main button is not fully in view");
    if (f.nowFont != null && f.nowFont < 24) fail("R3_NOW_SIZE", storyPath, label, `Now text is ${f.nowFont}px`);
    if (f.nowPos) nowBoxes.push({ label, x: f.nowPos.x, y: f.nowPos.y });
    const all = [...f.boxes, ...f.labels.map((b) => ({ ...b, text: b.text || "label" }))];
    for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) if (intersects(all[i], all[j])) fail("R14_OVERLAP", storyPath, label, `"${all[i].text}" overlaps "${all[j].text}"`);
    for (const b of f.boxes) if (b.over) fail("R14_OVERFLOW", storyPath, label, `"${b.text}" overflows its box`);
    if (f.minFont < 12) fail("R14_SMALL_TEXT", storyPath, label, `${f.minFont}px: "${f.minText}"`);
    const v = await a11y.scan(page); // axe at every state
    bump("a11y-scans");
    for (const x of v.filter((x) => x.impact === "serious" || x.impact === "critical")) fail("A11Y", storyPath, label, `${x.impact} ${x.id} x${x.nodes} ${x.target.join(" | ")}`);
    return f;
  }
  const lens = (fn, arg) => page.evaluate(([fn, arg]) => window.__lens[fn](arg), [fn, arg]);
  const state = () => page.evaluate(() => window.__lens.state());

  // Natural play, densely sampled and never paused: an in-page timer reads state().t and the visible Now and phase
  // in ONE task every 20 ms while the clock runs. A lens that draws ahead (or late) only while playing fails here;
  // the paused samples below cannot see it, because a pause lets the lens redraw.
  let playSamples = 0;
  const startPlaySampler = () => page.evaluate((NS) => {
    clearInterval(window[NS + "T"]);
    const out = [], shown = window[NS + "Shown"], q = (k) => shown(`[data-wow="${k}"]`)[0] || document.querySelector(`[data-wow="${k}"]`); // the VISIBLE element first
    window[NS + "P"] = out;
    window[NS + "T"] = setInterval(() => {
      let s = null; try { s = window.__lens.state(); } catch { return; }
      if (!s || !s.playing) return;
      const n = q("now"), ph = q("phase");
      out.push({ t: s.t, speed: s.speed, now: n ? n.textContent : null, phase: ph ? ph.textContent : null });
    }, 20);
  }, NS);
  const stopPlaySampler = () => page.evaluate((NS) => { clearInterval(window[NS + "T"]); const o = window[NS + "P"] || []; window[NS + "P"] = []; return o; }, NS);
  function checkPlay(list, label) {
    playSamples += list.length;
    const bad = { NOW: [], PHASE: [] };
    for (const x of list) {
      // The screen may lag the clock by about two frames, never lead it: accept stateAt(t') for t' in [t - lag, t].
      const lag = 0.1 + 0.05 * (x.speed || 1);
      const lo = stateAt(story, x.t - lag), hi = stateAt(story, x.t);
      const nows = new Set(), phases = new Set();
      // The caption is the climax cause during its anticipation (stateAt), the beat's text elsewhere: take both ends exactly, and
      // the beats between them. A screen that still shows the old beat once the anticipation began fails, and so does a late switch.
      nows.add(norm(lo.now)); nows.add(norm(hi.now));
      for (let i = lo.index + 1; i < hi.index; i++) nows.add(norm(nowText(story, story.beats[i])));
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
  if (isPrimary) { // the CSP the browser really has: only a meta in <head> counts, a commented-out or misplaced one does not
    const live = await page.evaluate(() => [...document.querySelectorAll("meta[http-equiv]")].filter((m) => /^content-security-policy$/i.test(m.httpEquiv) && m.parentElement === document.head).map((m) => m.content));
    for (const x of cspFindings(live)) fail(x.code, storyPath, "load", "live page: " + x.detail);
  }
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
  await check("after ArrowRight");

  // 4. The whole story at 8x, sampled (natural play), then seek to the same t (seek vs play).
  stateLabel = "8x";
  await page.evaluate(() => { window.__lens.seek(0); window.__lens.speed(8); });
  await startPlaySampler();
  await page.evaluate(() => window.__lens.play());
  const framesBefore = (await page.evaluate((NS) => window[NS + "Frames"](), NS)).length;
  const samples = [];
  const deadline = Date.now() + 180000;
  let n = 0;
  while (Date.now() < deadline) {
    await page.waitForTimeout(700);
    await page.evaluate(() => window.__lens.pause());
    await frames2(page);
    const f = await check(`8x sample ${++n}`);
    if (f.state) samples.push({ t: f.state.t, now: norm(f.nowText), phase: norm(f.phaseText) });
    if (!f.state || f.state.t >= story.duration - 1e-6) break;
    await page.evaluate(() => window.__lens.play());
  }
  checkPlay(await stopPlaySampler(), "8x, playing");
  if (!samples.length || samples[samples.length - 1].t < story.duration - 1e-6) fail("CONTRACT", storyPath, "8x", "the story did not reach its end at 8x in 3 minutes");
  const fps = (await page.evaluate((NS) => window[NS + "Frames"](), NS)).slice(framesBefore + 1);
  const pick = samples.filter((_, i) => i % Math.max(1, Math.floor(samples.length / 6)) === 0).slice(0, 6);
  for (const x of pick) {
    stateLabel = `seek ${x.t.toFixed(2)}`;
    await lens("seek", x.t);
    await frames2(page);
    const f = await check(`seek ${x.t.toFixed(2)}`);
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

  // 5b. Inside a climax anticipation (paused): the caption is the climax cause (stateAt), checked like every state.
  const climax = story.beats.find((b) => b.moment && b.moment.type === "climax");
  if (climax) {
    await lens("seek", +(climax.t - 0.25).toFixed(2));
    await frames2(page);
    await check("anticipation");
  }

  // 5b2. The approach (goal 5): the 4 wall seconds before the climax beat (player.approach). The gate visits 4, 3 and 2.2 wall seconds before
  // the impact (the start of the approach when it is shorter), paused, with every check of a tour state, so R14 covers labels under the
  // push-in and the caption is checked in the lead-in, where it is still the running beat's line. The times come from bisecting player.approach(t).wall.
  if (climax) {
    const seen = new Set();
    for (const w of [4, 3, 2.2]) {
      const t = timeAtWall(story, w);
      if (t === null) break;
      const at = Math.ceil(t * 1000 - 1e-9) / 1000; // rounded up: never a hair before the start of the approach
      if (seen.has(at)) continue; // a short approach: the visits are the same moment
      seen.add(at);
      await lens("seek", at);
      await frames2(page);
      await check(`approach ${w}`);
    }
  }

  // 5c. Inside a rescue while red items remain (momentAt().titleOn is false): the moment title waits for the last one to turn green.
  // A lens marks the element that shows its moment title with data-moment-title (docs/STORY-FORMAT.md, "Moments"); none = nothing to check.
  for (const r of story.beats.filter((b) => b.moment && b.moment.type === "rescue" && b.moment.items)) {
    for (const dt of [0.3, RESCUE.impact + 0.3]) {
      const t = +(r.t + dt).toFixed(2), m = momentAt(story, t);
      if (!m || m.titleOn !== false) continue;
      stateLabel = `rescue ${t}`;
      await lens("seek", t);
      await frames2(page);
      const titles = await page.evaluate((NS) => window[NS + "Shown"]("[data-moment-title]").map((e) => (e.textContent || "").trim()).filter(Boolean), NS);
      if (titles.length) fail("RESCUE_TITLE_EARLY", storyPath, `rescue ${t}`, `t=${t}: ${m.failingNow} of ${m.items.total} ${m.items.label} still red, but the moment title "${titles[0].slice(0, 40)}" is on screen`);
    }
  }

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
  return { story: storyPath, counts, samples: samples.length, playSamples, labelledMin, labelledAt, fps };
}

// R17: with prefers-reduced-motion the lens opens in calm mode and does not autoplay.
async function reducedMotion(browser, origin, storyPath) {
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, colorScheme: "light", reducedMotion: "reduce", serviceWorkers: "block" });
  const page = await ctx.newPage();
  await watch(page, origin, storyPath, () => "reduced motion"); // the same watchers as the tour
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
if (staticOnly) { // the self-test of the static checks: no browser, same JSON and exit code
  const res = { gate: "tools/gate.mjs", when: new Date().toISOString(), lens: lensDir, staticOnly: true, fails, pass: fails.length === 0 };
  if (outFile) writeFileSync(outFile, JSON.stringify(res, null, 2));
  console.log(fails.length ? "FAIL (static only)\n" + fails.map((f) => `  ${f.code}: ${f.detail}`).join("\n") : "PASS (static only)");
  process.exit(fails.length ? 1 : 0);
}
const a11y = await import(`./a11y/${a11yName.replace(/[^a-z0-9-]/gi, "")}.mjs`);
const { srv, log, origin } = await serve(REPO, { overlays });
// The block at browser level (a page init script does not run in a Worker): everything but the served origin goes to a dead proxy,
// WebRTC may not use UDP, and names do not resolve. A lens that tries gets nothing out, and the self-test's listener proves it.
const BROWSER_ARGS = (o) => ["--proxy-server=http://127.0.0.1:1", `--proxy-bypass-list=<-loopback>;${new URL(o).host}`, "--force-webrtc-ip-handling-policy=disable_non_proxied_udp",
  "--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1", "--disable-background-networking", "--no-first-run"];
const browser = await chromium.launch({ channel: "chrome", headless: !headed, args: BROWSER_ARGS(origin) });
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
