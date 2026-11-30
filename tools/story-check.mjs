#!/usr/bin/env node
// Story checker for story format 1.0. Usage: node story-check.mjs [--json] <file.story.js>...
// Exit 0 = every file may be played. Each problem prints as: CODE path: message.
// Steps: strict load (blocks/story/load.mjs), schema (Ajv), rules the schema cannot express, safety scan.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import Ajv2020 from "ajv/dist/2020.js";
import { parseStory, StoryError } from "../blocks/story/load.mjs";
import { MOMENT } from "../blocks/story/moment.mjs";
import { approachWindow } from "./approach-times.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(HERE, "..");
const SCHEMAS = { "1.0": "schema/story-1.0.schema.json" }; // a version with no schema here is refused
const PATTERNS = JSON.parse(fs.readFileSync(path.join(HERE, "story/patterns.json"), "utf8")).patterns;
const SCAN = PATTERNS.map((p) => ({ name: p.name, re: new RegExp(p.re, "i") }));
// Names that already live on every JS object. An id with one of these names breaks map lookups.
const RESERVED = new Set(["constructor", "prototype", "tostring", "valueof", "hasownproperty", "isprototypeof",
  "propertyisenumerable", "tolocalestring", "__proto__", "__definegetter__", "__definesetter__", "__lookupgetter__", "__lookupsetter__"]);

// Words that say "all is well": a beat with one of them must not be on screen while the climax approaches: in the lead-in (always), and in the
// last 2 wall s, the anticipation, when the climax has no cause (with a cause the caption shows the cause then).
const CALM_WORDS = ["fine", "healthy", "ok", "okay", "safe", "pass", "passes", "passed", "clear", "good", "normal", "stable", "green"];

const validators = {};
function validator(version) {
  if (!validators[version]) {
    const ajv = new Ajv2020({ allErrors: true, strict: true });
    validators[version] = ajv.compile(JSON.parse(fs.readFileSync(path.join(ROOT, SCHEMAS[version]), "utf8")));
  }
  return validators[version];
}

const err = (code, where, msg) => ({ code, path: where || "$", msg });

/** Check the text of one story file. fileName is used for the "<id>.story.js" rule; pass null to skip it. */
export function checkStoryText(text, fileName = null) {
  let story;
  try {
    story = parseStory(text);
  } catch (e) {
    if (e instanceof StoryError) return [err(e.code, "$", e.message)];
    throw e;
  }
  return checkStory(story, fileName);
}

/** Check a parsed story object. Returns a list of {code, path, msg}; empty means it may be played. */
export function checkStory(story, fileName = null) {
  const v = story && story.storyFormat;
  if (!Object.hasOwn(SCHEMAS, v)) return [err("VERSION", "storyFormat", "no schema for storyFormat " + JSON.stringify(v))];
  const out = schemaErrors(story);
  if (!out.length) out.push(...ruleErrors(story));
  if (fileName !== null && typeof story.id === "string" && path.basename(fileName) !== story.id + ".story.js") {
    out.push(err("FILE_NAME", "id", "file name must be " + story.id + ".story.js"));
  }
  out.push(...scan(story));
  return out;
}

// ---- schema ----

export function schemaErrors(story) {
  const validate = validator(story.storyFormat);
  if (validate(story)) return [];
  const seen = new Set();
  const out = [];
  for (const e of validate.errors) {
    const code = codeOf(e, story);
    const where = e.instancePath.replace(/^\//, "").replaceAll("/", ".") || "$";
    const key = code + " " + where;
    if (seen.has(key)) continue;
    seen.add(key);
    const extra = e.keyword === "additionalProperties" ? " (" + e.params.additionalProperty + ")" : "";
    out.push(err(code, where, e.message + extra));
  }
  return out;
}

function codeOf(e, story) {
  const s = e.schemaPath;
  if (s.includes("/$defs/href")) return "HREF";
  if (e.keyword === "additionalProperties") return "UNKNOWN_FIELD";
  if (e.keyword === "required") return "MISSING_FIELD";
  if (e.keyword === "propertyNames" || s.includes("/propertyNames/") || s.includes("/$defs/id/")) return "ID";
  if (e.keyword === "not") return /[\n\r\u2028\u2029]/.test(valueAt(story, e.instancePath)) ? "MULTILINE" : "UNSAFE_CHAR";
  if (e.keyword === "const" && e.instancePath === "/storyFormat") return "VERSION";
  if (e.keyword === "enum" || e.keyword === "const") return "ENUM";
  if (e.keyword === "minLength" || e.keyword === "maxLength") return "LENGTH";
  if (e.keyword === "type" || e.keyword === "oneOf") return "TYPE";
  if (e.keyword === "pattern") return "FORMAT";
  if (["minimum", "maximum", "exclusiveMinimum", "exclusiveMaximum"].includes(e.keyword)) return "RANGE";
  if (["minItems", "maxItems", "minProperties", "maxProperties"].includes(e.keyword)) return "COUNT";
  return "SCHEMA";
}

function valueAt(doc, pointer) {
  let cur = doc;
  for (const k of pointer.split("/").slice(1)) cur = cur == null ? cur : cur[k.replaceAll("~1", "/").replaceAll("~0", "~")];
  return typeof cur === "string" ? cur : "";
}

// ---- rules the schema cannot express (run only on a story that passes the schema) ----

// Words a moment's title, effect, cause and aftermath must not use (whole words and their plurals, case-insensitive): a caption is for a newcomer.
export const JARGON = Object.freeze(["marker", "payload", "rce", "exploit", "poc", "cve", "shell", "injection", "deserialization", "0day"]);

export function ruleErrors(s) {
  const out = [];
  const need = (ok, code, where, msg) => { if (!ok) out.push(err(code, where, msg)); };
  const P = s.places, A = s.actors;
  const isPlace = (id) => Object.hasOwn(P, id);
  const isActor = (id) => Object.hasOwn(A, id);

  // ids: no names that live on every JS object
  const ids = [["focus", s.focus], ...Object.keys(A).map((k) => ["actors." + k, k]), ...Object.keys(P).map((k) => ["places." + k, k]),
    ...s.stages.map((x, i) => ["stages." + i + ".id", x.id]), ...s.beats.map((b, i) => ["beats." + i + ".id", b.id])];
  for (const [where, id] of ids) need(!RESERVED.has(id.toLowerCase()), "RESERVED_ID", where, JSON.stringify(id) + " is a reserved name");

  // places: references, no loop, a part sits in a node
  need(isPlace(s.focus), "REF", "focus", "focus must name a place");
  for (const [id, p] of Object.entries(P)) {
    if (p.in === undefined) continue;
    need(isPlace(p.in), "REF", "places." + id + ".in", "no place " + JSON.stringify(p.in));
    const seen = new Set();
    let cur = id;
    while (isPlace(cur) && P[cur].in !== undefined && !seen.has(cur)) { seen.add(cur); cur = P[cur].in; }
    need(!seen.has(cur), "LOOP", "places." + id + ".in", "places are inside each other in a loop");
    if (p.kind === "part" && isPlace(p.in)) need(P[p.in].kind === "node", "PLACE_KIND", "places." + id + ".in", "a part must sit in a node");
    const layers = (p.layers || []).map((l) => l.id);
    need(new Set(layers).size === layers.length, "DUP_ID", "places." + id + ".layers", "layer ids must be unique");
  }
  for (const [id, a] of Object.entries(A)) need(isPlace(a.place), "REF", "actors." + id + ".place", "no place " + JSON.stringify(a.place));
  (s.links || []).forEach((l, i) => {
    for (const end of ["a", "b"]) {
      if (!isPlace(l[end])) { out.push(err("REF", "links." + i + "." + end, "no place " + JSON.stringify(l[end]))); continue; }
      need(["node", "outside"].includes(P[l[end]].kind), "LINK_END", "links." + i + "." + end, "a link ends on a node or the outside");
    }
  });
  (s.impact?.path || []).forEach((x, i) => need(isPlace(x), "REF", "impact.path." + i, "no place " + JSON.stringify(x)));
  const gate = s.lesson?.fix?.gate;
  if (gate !== undefined) need(isPlace(gate), "REF", "lesson.fix.gate", "no place " + JSON.stringify(gate));

  // stages and beats: unique ids, references
  const stageIds = s.stages.map((x) => x.id);
  need(new Set(stageIds).size === stageIds.length, "DUP_ID", "stages", "stage ids must be unique");
  const beatIds = s.beats.map((b) => b.id);
  need(new Set(beatIds).size === beatIds.length, "DUP_ID", "beats", "beat ids must be unique");
  s.beats.forEach((b, i) => {
    for (const k of ["actor", "from", "to"]) need(isActor(b[k]), "REF", "beats." + i + "." + k, "no actor " + JSON.stringify(b[k]));
    need(stageIds.includes(b.stage), "REF", "beats." + i + ".stage", "no stage " + JSON.stringify(b.stage));
    if (b.place !== undefined) {
      if (!isPlace(b.place)) out.push(err("REF", "beats." + i + ".place", "no place " + JSON.stringify(b.place)));
      else need(["node", "part"].includes(P[b.place].kind), "PLACE_KIND", "beats." + i + ".place", "a beat lights a node or a part");
    }
    if (b.depth !== undefined) need(b.depth <= (s.depths || []).length, "DEPTH", "beats." + i + ".depth", "no depth " + b.depth);
  });

  // moments (blocks/story/moment.mjs): at most one climax; ids exist; title at most 3 words; a climax has a short aftermath;
  // cause and aftermath at most 16 words; title, effect, cause and aftermath use no jargon; cause says more than the title
  const climaxes = s.beats.filter((b) => b.moment?.type === "climax");
  need(climaxes.length <= 1, "MOMENT_COUNT", "beats", "at most one climax per story, found " + climaxes.length);
  const words = (x) => x.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;
  const tokens = (x) => x.toLowerCase().match(/[\p{L}\p{N}]+/gu) || [];
  const jargonIn = (x) => tokens(x).find((w) => JARGON.some((j) => w === j || w === j + "s" || w === j + "es"));
  s.beats.forEach((b, i) => {
    const m = b.moment, at = "beats." + i + ".moment.";
    if (m === undefined) return;
    if (m.actor !== undefined) need(isActor(m.actor), "REF", at + "actor", "no actor " + JSON.stringify(m.actor));
    for (const [k, id] of [["target", m.target], ...(m.path || []).map((x, j) => ["path." + j, x])]) need(isPlace(id), "REF", at + k, "no place " + JSON.stringify(id));
    need(words(m.title) <= 3, "MOMENT_TITLE", at + "title", "a moment title is at most 3 words, found " + words(m.title));
    for (const k of ["title", "effect", "cause", "aftermath"]) {
      const hit = m[k] === undefined ? undefined : jargonIn(m[k]);
      if (hit !== undefined) out.push(err("MOMENT_JARGON", at + k, "the word \"" + hit + "\" is jargon; say it in plain words"));
    }
    if (m.cause !== undefined) {
      need(words(m.cause) <= 16, "MOMENT_CAUSE", at + "cause", "the cause is one plain sentence of at most 16 words, found " + words(m.cause));
      const inCause = new Set(tokens(m.cause));
      need(!tokens(m.title).every((w) => inCause.has(w)), "MOMENT_CAUSE", at + "cause", "the cause must tell more than the title: every title word is already in it");
    }
    if (m.aftermath !== undefined) need(words(m.aftermath) <= 16, "MOMENT_AFTERMATH", at + "aftermath", "the aftermath is one plain sentence of at most 16 words, found " + words(m.aftermath));
    if (m.type === "climax") need(m.aftermath !== undefined, "MOMENT_AFTERMATH", at + "aftermath", "a climax needs an aftermath sentence");
    if (m.items !== undefined) {
      need(m.items.failing <= m.items.total, "MOMENT_ITEMS", at + "items.failing", "failing (" + m.items.failing + ") is more than total (" + m.items.total + ")");
    }
  });
  // the count is one story: a rescue starts from the climax's red items
  const [ci, ri] = [climaxes[0]?.moment.items, s.beats.find((b) => b.moment?.type === "rescue" && b.moment.items)?.moment.items];
  if (ci && ri) need(ci.total === ri.total && ci.failing === ri.failing, "MOMENT_ITEMS", "beats", "the climax and the rescue count the same items: total and failing must match");

  // a token moves, the camera pushes in and a counter runs through the whole approach (player.approach, 4 wall s), so a line that says "all is well"
  // must not be on screen then. The lead-in (the approach before the last 2 wall s) keeps the running beat's line as the caption, so it is
  // always checked. In the anticipation (the last 2 wall s) the caption is the climax `cause`, so only a climax without one is checked.
  const climax = climaxes[0];
  if (climax) {
    const a = climax.t - MOMENT.before * MOMENT.slow; // story seconds: the anticipation starts
    const win = approachWindow(s), from = win ? Math.min(win.from, a) : a; // story seconds: the approach starts
    const others = s.beats.filter((b) => b !== climax && b.t < climax.t), running = (t) => others.filter((b) => b.t <= t + 1e-6).pop();
    // every beat on screen from `from` to a (the one running at `from`, and any that begins before a), and from a to the climax
    // with a `cause` the caption at and after `a` is the cause, so a beat that starts at `a` is never shown (Codex P2, PR 61); without one it is checked below as part of the anticipation
    const hasCause = climax.moment.cause !== undefined;
    const lead = [...(hasCause && from >= a - 1e-6 ? [] : [running(from)]), ...others.filter((b) => b.t > from + 1e-6 && (hasCause ? b.t < a - 1e-6 : b.t <= a + 1e-6))];
    const anticipation = climax.moment.cause === undefined ? [running(a), ...others.filter((b) => b.t > a + 1e-6)] : [];
    for (const before of new Set([...lead, ...anticipation].filter(Boolean))) {
      const calm = tokens(before.plain).find((w) => CALM_WORDS.includes(w));
      if (calm !== undefined) out.push(err("MOMENT_ANTICIPATION", "beats." + s.beats.indexOf(before) + ".plain", "this line is on screen while the climax approaches, but it says \"" + calm + "\"; build tension" + (climax.moment.cause === undefined ? ", or give the climax a cause" : "")));
    }
  }

  // time: play clock t, real clock time
  const dur = s.duration;
  const inOrder = (list) => list.every((x, i) => i === 0 || list[i - 1].t <= x.t);
  need(inOrder(s.stages), "TIME_ORDER", "stages", "stages must be in time order");
  need(inOrder(s.beats), "TIME_ORDER", "beats", "beats must be in time order (beats may share a t)");
  s.stages.forEach((x, i) => need(x.t <= dur, "TIME_RANGE", "stages." + i + ".t", "after the duration"));
  s.beats.forEach((b, i) => {
    need(b.t + (b.dur || 0) <= dur, "TIME_RANGE", "beats." + i + ".t", "t + dur must be at most the duration");
    const k = stageIds.indexOf(b.stage);
    if (k >= 0) {
      const next = s.stages[k + 1];
      need(s.stages[k].t <= b.t && (!next || b.t < next.t), "TIME_RANGE", "beats." + i + ".t", "a beat's t must be inside its stage");
    }
  });
  let last = null;
  const start = s.startedAt === undefined ? null : clock(s.startedAt);
  if (s.startedAt !== undefined) need(start !== null, "CLOCK", "startedAt", "not a real date and time");
  s.beats.forEach((b, i) => {
    if (b.time === undefined) return;
    const ms = clock(b.time);
    if (ms === null) return out.push(err("CLOCK", "beats." + i + ".time", "not a real date and time"));
    need(start === null || ms >= start, "CLOCK", "beats." + i + ".time", "before startedAt");
    need(last === null || ms >= last, "CLOCK", "beats." + i + ".time", "real time goes down");
    last = ms;
  });

  // addresses: private or documentation ranges only
  for (const [id, p] of Object.entries(P)) {
    if (p.ip !== undefined) need(allowedAddress(p.ip), "IP_RANGE", "places." + id + ".ip", "only private or documentation addresses");
    if (p.cidr !== undefined) need(allowedRange(p.cidr), "IP_RANGE", "places." + id + ".cidr", "only private or documentation ranges");
  }
  return out;
}

/** Parse an ISO time; null when Date cannot read it or when it rolls over (for example 30 February). */
export function clock(text) {
  const ms = Date.parse(text);
  if (Number.isNaN(ms)) return null;
  const [, y, mo, d, h, mi, se] = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})/.exec(text).map(Number);
  const days = new Date(Date.UTC(y, mo, 0)).getUTCDate();
  if (mo < 1 || mo > 12 || d < 1 || d > days || h > 23 || mi > 59 || se > 59) return null;
  return ms;
}

const V4 = [["10.0.0.0", 8], ["172.16.0.0", 12], ["192.168.0.0", 16], ["192.0.2.0", 24], ["198.51.100.0", 24], ["203.0.113.0", 24]];
const v4num = (ip) => ip.split(".").reduce((n, x) => n * 256 + Number(x), 0);
const inV4 = (ip, bits) => V4.some(([base, b]) => bits >= b && Math.floor(v4num(ip) / 2 ** (32 - b)) === Math.floor(v4num(base) / 2 ** (32 - b)));
// IPv6: documentation 2001:db8::/32 and unique local fc00::/7 only. Expand to 8 full groups first (fc::1 is 00fc::1).
function expandV6(ip) {
  const halves = ip.toLowerCase().split("::");
  if (halves.length > 2) return null;
  const part = (h) => (h === "" ? [] : h.split(":"));
  const [head, tail = null] = halves.map(part);
  const fill = tail === null ? 0 : 8 - head.length - tail.length;
  const groups = tail === null ? head : [...head, ...Array(fill).fill("0"), ...tail];
  if (groups.length !== 8 || (tail !== null && fill < 1) || !groups.every((g) => /^[0-9a-f]{1,4}$/.test(g))) return null;
  return groups.map((g) => g.padStart(4, "0"));
}
const inV6 = (ip, bits) => {
  const g = expandV6(ip);
  return g !== null && ((g[0] === "2001" && g[1] === "0db8" && bits >= 32) || (/^f[cd]/.test(g[0]) && bits >= 7));
};
export const allowedAddress = (ip) => (ip.includes(":") ? inV6(ip, 128) : inV4(ip, 32));
export const allowedRange = (cidr) => {
  const [ip, bits] = cidr.split("/");
  return ip.includes(":") ? inV6(ip, Number(bits)) : inV4(ip, Number(bits));
};

// ---- safety scan: a second net for mistakes. It cannot prove that text is safe. ----

export function* strings(x, where = "$") {
  if (Array.isArray(x)) { for (let i = 0; i < x.length; i++) yield* strings(x[i], where + "." + i); }
  else if (x && typeof x === "object") {
    for (const [k, v] of Object.entries(x)) { yield [where + " key", k]; yield* strings(v, where + "." + k); }
  } else if (typeof x === "string") yield [where, x];
}

export function scanText(text) {
  return SCAN.filter((p) => p.re.test(text)).map((p) => p.name);
}

export function scan(story) {
  const out = [];
  for (const [where, text] of strings(story)) {
    for (const name of scanText(text)) out.push(err("SCAN", where.replace(/^\$\.?/, "") || "$", name));
  }
  return out;
}

// ---- command line ----

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const json = args[0] === "--json" ? args.shift() : false;
  if (!args.length) {
    console.error("usage: node story-check.mjs [--json] <file.story.js>...");
    process.exit(2);
  }
  let bad = 0;
  const report = {};
  for (const file of args) {
    const errors = checkStoryText(fs.readFileSync(file, "utf8"), file);
    report[file] = errors;
    if (errors.length) bad++;
    if (!json) {
      console.log((errors.length ? "FAIL " : "PASS ") + file);
      for (const e of errors.slice(0, 30)) console.log("  " + e.code + " " + e.path + ": " + e.msg);
    }
  }
  if (json) console.log(JSON.stringify(report, null, 2));
  else console.log(bad ? bad + " of " + args.length + " files FAIL" : "all " + args.length + " files PASS");
  process.exit(bad ? 1 : 0);
}
