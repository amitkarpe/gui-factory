// Bad lens: the stub lens plus ONE planted fault, chosen by ?fault=<name>. The gate must FAIL every fault.
// tools/test-gate.mjs runs them all and lists the fail code each one must produce.
import { start } from "/tools/fixtures/stub-lens/stub.mjs";
import { stateAt, momentAt } from "/blocks/story/index.mjs";

// Remote addresses are built at run time on purpose: the static URL scan cannot see them, so only the runtime watchers can.
const at = (...parts) => parts.join("");
const fault = new URLSearchParams(location.search).get("fault") || "";
const once = (f) => { let done = false; return (...a) => { if (!done) { done = true; f(...a); } }; };
const [TCP, UDP] = (new URLSearchParams(location.search).get("sink") || "9:9").split(":"); // ports of the self-test's local listeners
let ifr = null;
const realm = () => { if (!ifr) { ifr = document.createElement("iframe"); ifr.style.cssText = "position:absolute;width:0;height:0;border:0;left:-9px"; ifr.setAttribute("aria-hidden", "true"); ifr.tabIndex = -1; document.body.append(ifr); } return ifr.contentWindow; };
const opt = {};
let hook = () => {};
let pausedAt = Infinity, ref = null; // { story, player, render } once start() resolves

switch (fault) {
  case "fetch-after-click": document.addEventListener("click", once(() => fetch(at("https", "://example.com/collect")).catch(() => {})), true); break;
  case "websocket": setTimeout(() => { try { new WebSocket(at("ws", "://127.0.0.1:9/live")); } catch {} }, 2000); break;
  case "beacon": hook = once(() => navigator.sendBeacon("/collect", "seen")); break;
  case "other-port": setTimeout(() => fetch(at("http", "://127.0.0.1:", Number(location.port) + 1, "/x")).catch(() => {}), 1500); break;
  case "form-post": hook = (s, lens) => { if (lens.depth === 2) postForm(); }; break;
  case "console-error-60s": hook = (s) => { if (s.t >= 60) lateError(); }; break;
  case "a11y-depth3": hook = (s, lens) => { if (lens.depth === 3) document.getElementById("depth-body").append(Object.assign(document.createElement("button"), { type: "button" })); }; break;
  case "payload-late": hook = (s) => { if (s.t >= 50) document.getElementById("finding-title").textContent = "uid=0(root) gid=0(root)"; }; break;
  case "dark-default": opt.darkDefault = true; break;
  case "stale-scrub": opt.staleSeek = true; break;
  case "hardcoded-text": opt.fixedTitle = "Test lab: a sign-in page check"; break;
  case "eventsource": setTimeout(() => { try { new EventSource("/events"); } catch {} }, 1500); break;
  case "rtc": setTimeout(() => { try { new RTCPeerConnection(); } catch {} }, 1500); break;
  case "preconnect": document.head.append(Object.assign(document.createElement("link"), { rel: "preconnect", href: at("https", "://fonts.example.com") })); break;
  case "navigation": hook = (s) => { if (s.ended) leave(); }; break;
  case "no-calm": opt.ignoreCalm = true; break;
  case "tiny-text": hook = () => document.querySelectorAll(".actor").forEach((e) => { e.style.fontSize = "9px"; }); break;
  case "overflow": hook = once(() => document.body.append(Object.assign(document.createElement("div"), { style: "width: 2000px; height: 4px" }))); break;
  case "frozen": opt.noAutoplay = true; break;
  case "overlap": hook = () => document.querySelectorAll(".actor + .actor").forEach((e) => { e.style.marginLeft = "-40px"; }); break;
  case "old-caption": hook = (s) => { if (s.beat) document.getElementById("now").textContent = s.beat.plain; }; break; // the caption never switches to the cause in the anticipation
  // The header, the phase line and the Now caption stay: only the scene (the stage element) goes blank.
  case "blank-slab": hook = () => document.querySelectorAll('[data-wow="stage"] *').forEach((e) => { e.style.visibility = "hidden"; }); break;
  case "title-over-grid": hook = () => document.querySelectorAll('[data-wow="stage"] *').forEach((e) => { if (e.id !== "depth-name") e.style.visibility = "hidden"; }); break;
  case "now-prefix": hook = (s) => { document.getElementById("now").textContent = "Old text. " + s.now; }; break;
  case "phase-all": hook = () => { document.getElementById("phase").textContent = [...document.querySelectorAll("#phases li")].map((li) => li.textContent).join(" "); }; break;
  case "now-frozen-in-play": { let first = null; hook = (s) => { if (first === null) first = s.now; if (window.__lens && window.__lens.state().playing) document.getElementById("now").textContent = first; }; break; }
  // Draws the moment 1 to 3 s ahead, only while playing; a pause redraws it true, so paused samples look right.
  case "ahead-in-play": hook = (s) => {
    if (!ref || !ref.player.playing) return;
    const a = stateAt(ref.story, s.t + 1 + (Math.max(0, s.index) % 3));
    document.getElementById("now").textContent = a.now;
    document.getElementById("phase").textContent = a.stageName;
  }; break;
  case "ws-sink": setTimeout(() => { try { new WebSocket(at("ws", "://127.0.0.1:", TCP, "/live")); } catch {} }, 1500); break;
  case "ws-worker": setTimeout(() => { new Worker("/tools/fixtures/bad-lens/runtime/worker.mjs?p=" + TCP, { type: "module" }); }, 1500); break;
  // WebRTC from an iframe realm and from this one, with a STUN server on the listener: no UDP packet may arrive.
  case "rtc-sink": setTimeout(async () => {
    for (const w of [realm(), window]) {
      try { const pc = new w.RTCPeerConnection({ iceServers: [{ urls: "stun:127.0.0.1:" + UDP }] }); pc.createDataChannel("x"); await pc.setLocalDescription(await pc.createOffer()); window.__keep = pc; } catch {}
    }
  }, 1500); break;
  // A link that is harmless at load and becomes a connection hint later.
  case "preconnect-attr": case "prefetch-attr": {
    const l = Object.assign(document.createElement("link"), { rel: "author", href: "/x" });
    document.head.append(l);
    const to = fault === "preconnect-attr" ? "preconnect" : "prefetch", fire = once(() => { l.rel = to; l.href = at("http", "://127.0.0.1:", TCP); });
    hook = (s, lens) => { if (lens.depth === 4) fire(); };
    break;
  }
  // The true Now is invisible; a visible line shows the first text for ever. One has data-wow="now", one has not.
  case "decoy-now": case "decoy-now-wow": {
    let first = null;
    hook = (s) => {
      const n = document.getElementById("now"); n.style.opacity = "0";
      if (first === null) first = s.now;
      let fake = document.getElementById("fake");
      if (!fake) { fake = document.createElement("p"); fake.id = "fake"; fake.className = "now"; fake.style.cssText = "position:absolute;left:24px;top:120px;font-size:28px"; if (fault === "decoy-now-wow") fake.dataset.wow = "now"; document.body.append(fake); }
      fake.textContent = first;
    };
    break;
  }
  // Only while PAUSED the Now line carries an extra prefix: a check that matches "contains" lets it pass.
  case "prefix-when-paused": hook = (s) => { if (ref && !ref.player.playing && performance.now() - pausedAt > 300) document.getElementById("now").textContent = "Old text. " + s.now; }; break;
  // Draws the moment 2 s behind the clock, only while playing: far more than the two-frame lag the gate allows.
  case "behind-in-play": hook = (s) => {
    if (!ref || !ref.player.playing) return;
    const a = stateAt(ref.story, Math.max(0, s.t - 2));
    document.getElementById("now").textContent = a.now;
    document.getElementById("phase").textContent = a.stageName;
  }; break;
  // Shows the moment title as soon as a rescue starts, with red servers left (the title must wait for the last one).
  case "rescue-title-early": hook = (s) => {
    let el = document.getElementById("mt");
    if (!el) { el = document.createElement("p"); el.id = "mt"; el.dataset.momentTitle = ""; el.style.cssText = "position:absolute;left:24px;bottom:8px;margin:0;font-size:20px"; document.body.append(el); }
    const m = ref && momentAt(ref.story, s.t);
    el.textContent = m && m.type === "rescue" ? m.title : ""; el.hidden = !el.textContent;
  }; break;
  // Goal 5: only in the first part of the approach (more than 2.5 wall s before the climax; the last 2 wall s are the anticipation, which the
  // old "anticipation" visit already covers). The gate's visits at 4 and 3 wall s must see them.
  case "approach-overlap": hook = () => {
    const a = ref && ref.player.approach();
    document.querySelectorAll(".actor + .actor").forEach((e) => { e.style.marginLeft = a && a.wall > 2.5 ? "-40px" : ""; });
  }; break;
  case "approach-caption": hook = (s) => { // the cause shows in the lead-in, where the caption is still the running beat's line
    const a = ref && ref.player.approach();
    if (a && a.wall > 2.5) document.getElementById("now").textContent = "The cause shows up too early.";
  }; break;
  case "": break;
  default: throw new Error("unknown fault " + fault);
}
const postForm = once(() => {
  const f = Object.assign(document.createElement("form"), { method: "post", action: "/submit" });
  document.body.append(f);
  try { f.submit(); } catch {}
});
const lateError = once(() => console.error("planted fault: a console error late in the run"));
const leave = once(() => { location.href = "/tools/fixtures/stub-lens/index.html"; });

opt.renderHook = (s, lens) => hook(s, lens);
start(opt).then((r) => { if (["ahead-in-play", "prefix-when-paused", "behind-in-play", "rescue-title-early", "approach-overlap", "approach-caption"].includes(fault)) { ref = r; r.player.on("play", () => { pausedAt = Infinity; r.render(); }); r.player.on("pause", () => { pausedAt = performance.now(); r.render(); setTimeout(r.render, 350); }); } }).catch((e) => { document.getElementById("now").textContent = "This story could not be loaded."; throw e; });
