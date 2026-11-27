#!/usr/bin/env node
// demo-1 (pentest-gui "schema 1") <-> story format 1.0.
// Usage: node story/convert-demo1.mjs [story/demo-1.schema1.json] > ../stories/demo-1.story.js
//        node story/convert-demo1.mjs --from-source <pentest-gui workshop/data/demo-1.story.js>   (prints the schema-1 JSON)
// The input is a copy of pentest-gui workshop/data/demo-1.story.js at 29adb95 (sha256 below), saved as JSON.
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const SOURCE_SHA256 = "585fae8cd0873f72c0cf10c6242f90cfc52cbc275d3e1101b274e6f453554bbb";

// ---- the only constants the converter adds (also listed in docs/STORY-FORMAT.md) ----
export const CONSTANTS = {
  // which place each actor stands in; today this sits in lens code
  actorPlace: { runner: "runner", planner: "artex", worker: "artex", brain: "brain", target: "target" },
  focus: "target", // the node the story is about
  areas: { host: "area", docker: "network", outside: "outside" }, // place ids and kinds for topology.host, .network, "outside"
  outsideName: "Outside the lab",
  subjectKind: "cve",
  outcomeResult: "ok",
  beatId: (i) => "b" + String(i).padStart(2, "0"), // b01 to b18
  // moment kit (blocks/story/moment.mjs): the version check is "found", the proof beat is the climax. The cause travels the real
  // places: the worker's computer, the drupal container, the User module (entry), Form API, Render API (impact.path).
  // plain words for a caption: the proof beat tells cause, then effect, with no jargon. Applied only to the exact source line,
  // so the schema-1 copy still equals pentest-gui's source and a changed source text is never silently replaced.
  plain: { b12: { from: "The server printed the marker word and named the account it runs as. The bug is proven: remote code execution.", to: "Our request went in through the sign-up form, and the server ran our harmless command and named its account." } },
  moments: {
    b08: { type: "found", actor: "worker", target: "target", title: "Vulnerable version found", aftermath: "The site runs Drupal 8.5.0, a version with a known bug." },
    b12: { type: "climax", actor: "worker", target: "render", path: ["artex", "target", "user", "form", "render"], effect: "the server ran our command", title: "Bug proven", cause: "Our request went in through the sign-up form and reached the page builder.", aftermath: "Someone outside made the server run their command, and the lab wall held." },
  },
};
// Plus: the lens texts in demo-1-lens-texts.json (X-ray, Arena and Film strings that sat in lens code).

const pick = (src, keys) => Object.fromEntries(keys.filter((k) => Object.hasOwn(src, k)).map((k) => [k, src[k]]));

/** Set one value at a dotted path; make objects and lists on the way; never overwrite. */
function put(doc, dotted, value) {
  const keys = dotted.split(".").map((k) => (/^\d+$/.test(k) ? Number(k) : k));
  let cur = doc;
  keys.forEach((k, i) => {
    const last = i === keys.length - 1;
    if (Array.isArray(cur) && k > cur.length) throw new Error("list gap at " + dotted);
    if (last) {
      if (cur[k] !== undefined) throw new Error("would overwrite " + dotted);
      cur[k] = structuredClone(value);
    } else if (cur[k] === undefined) cur[k] = typeof keys[i + 1] === "number" ? [] : {};
    cur = cur[k];
  });
}

/** schema 1 -> 1.0 */
export function toV1(s, lensTexts = []) {
  const C = CONSTANTS;
  const top = s.topology;
  const places = {
    host: { kind: C.areas.host, name: top.host },
    docker: { kind: C.areas.docker, in: "host", ...pick(top.network, ["name", "cidr"]) },
    outside: { kind: C.areas.outside, name: C.outsideName },
  };
  for (const [id, n] of Object.entries(top.nodes)) {
    places[id] = { kind: "node", in: n.where, ...pick(n, ["name", "port", "ip", "service", "note"]) };
  }
  const byName = {};
  for (const m of top.modules) {
    if (Object.hasOwn(places, m.id)) throw new Error("id clash: " + m.id);
    places[m.id] = { kind: "part", in: C.focus, name: m.name, folder: m.path, note: m.role };
    if (m.hit !== "") places[m.id].hit = m.hit; // 1.0 has no empty hit: leave it out
    byName[m.name] = m.id;
  }
  // A module name that is no module names the whole focus node (demo-1: "Drupal core"). One such name at most.
  const named = [...s.beats.map((b) => b.module), ...top.blast.path].filter((x) => x !== undefined && !Object.hasOwn(byName, x));
  const whole = [...new Set(named)];
  if (whole.length > 1) throw new Error("more than one name for the whole node: " + whole.join(", "));
  if (whole.length) { places[C.focus].software = whole[0]; byName[whole[0]] = C.focus; }

  const actors = {};
  for (const [id, a] of Object.entries(s.actors)) actors[id] = { ...a, place: C.actorPlace[id] };
  const beats = s.beats.map((b, i) => {
    const n = { id: C.beatId(i + 1), ...pick(b, ["t", "type", "stage", "actor", "from", "to", "port", "title", "plain", "why", "finding"]) };
    if (b.module !== undefined) n.place = byName[b.module];
    if (b.sev !== undefined) n.severity = b.sev;
    if (C.plain[n.id]?.from === n.plain) n.plain = C.plain[n.id].to;
    if (C.moments[n.id]) n.moment = structuredClone(C.moments[n.id]);
    return n;
  });
  const blast = top.blast;
  const out = {
    storyFormat: "1.0", id: s.run, title: s.title, goal: s.goal, duration: s.duration, focus: C.focus,
    subject: { kind: C.subjectKind, ref: s.cve, severity: s.severity },
    actors, places, links: structuredClone(top.links), stages: structuredClone(s.stages), beats,
    impact: { ...pick(blast, ["entry", "reach", "limit", "note"]), path: blast.path.map((x) => byName[x]) },
  };
  for (const item of lensTexts) put(out, item.path, item.value);
  out.outcome = { ...(out.outcome || {}), result: C.outcomeResult };
  return out;
}

/** 1.0 -> schema 1. Uses only the 1.0 object and drops every field schema 1 does not have. */
export function toSchema1(v) {
  const P = v.places;
  const first = (kind) => Object.values(P).find((p) => p.kind === kind) || {};
  const nameOf = (id) => P[id].software ?? P[id].name;
  const nodes = {};
  for (const [id, p] of Object.entries(P)) {
    if (p.kind === "node") nodes[id] = { where: p.in ?? "", ...pick(p, ["name", "port", "ip", "service", "note"]) };
  }
  const modules = Object.entries(P).filter(([, p]) => p.kind === "part")
    .map(([id, p]) => ({ id, name: p.name, path: p.folder ?? "", role: p.note ?? "", hit: p.hit ?? "" }));
  const beats = v.beats.map((b) => {
    const n = pick(b, ["t", "actor", "type", "stage", "from", "to", "port", "title", "plain", "why", "finding"]);
    if (b.place !== undefined) n.module = nameOf(b.place);
    if (b.severity !== undefined) n.sev = b.severity;
    return n;
  });
  const subject = v.subject || {};
  const impact = v.impact || {};
  return {
    schema: 1, run: v.id, title: v.title, cve: subject.ref ?? "", severity: subject.severity ?? "info", goal: v.goal, duration: v.duration,
    actors: Object.fromEntries(Object.entries(v.actors).map(([id, a]) => [id, pick(a, ["name", "role", "color", "icon"])])),
    stages: v.stages.map((x) => pick(x, ["id", "name", "t", "what"])),
    topology: {
      host: first("area").name ?? "", network: pick(first("network"), ["name", "cidr"]), nodes,
      links: (v.links || []).filter((x) => !x.blocked).map((x) => pick(x, ["a", "b", "label"])), modules,
      blast: { ...pick(impact, ["entry", "reach", "limit", "note"]), path: (impact.path || []).map(nameOf) },
    },
    beats,
  };
}

export const storyText = (story) => "window.STORY = " + JSON.stringify(story, null, 2) + ";\n";
export const lensTexts = () => JSON.parse(fs.readFileSync(path.join(HERE, "demo-1-lens-texts.json"), "utf8")).items;

/** Read pentest-gui's demo-1.story.js (a JS object, not JSON). Only the pinned file is evaluated, in an empty context. */
export function readSource(file) {
  const text = fs.readFileSync(file);
  const sha = crypto.createHash("sha256").update(text).digest("hex");
  if (sha !== SOURCE_SHA256) throw new Error("source sha256 is " + sha + ", expected " + SOURCE_SHA256);
  const box = { window: {} };
  vm.runInNewContext(text.toString("utf8"), box, { timeout: 1000 });
  return box.window.STORY;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  if (args[0] === "--from-source") {
    process.stdout.write(JSON.stringify(readSource(args[1]), null, 1) + "\n");
  } else {
    const s1 = JSON.parse(fs.readFileSync(args[0] || path.join(HERE, "demo-1.schema1.json"), "utf8"));
    process.stdout.write(storyText(toV1(s1, lensTexts())));
  }
}
