// Bad lens: the stub lens plus ONE planted fault, chosen by ?fault=<name>. The gate must FAIL every fault.
// tools/test-gate.mjs runs them all and lists the fail code each one must produce.
import { start } from "/tools/fixtures/stub-lens/stub.mjs";
import { stateAt } from "/blocks/story/index.mjs";

// Remote addresses are built at run time on purpose: the static URL scan cannot see them, so only the runtime watchers can.
const at = (...parts) => parts.join("");
const fault = new URLSearchParams(location.search).get("fault") || "";
const once = (f) => { let done = false; return (...a) => { if (!done) { done = true; f(...a); } }; };
const opt = {};
let hook = () => {};
let ref = null; // { story, player, render } once start() resolves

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
start(opt).then((r) => { if (fault === "ahead-in-play") { ref = r; r.player.on("pause", r.render); } }).catch((e) => { document.getElementById("now").textContent = "This story could not be loaded."; throw e; });
