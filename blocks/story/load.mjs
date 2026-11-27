// Strict story loader for story format 1.0. Pure: no DOM, no eval. Runs in Node and the browser.
// A story file is exactly `window.STORY = <JSON>;` plus one optional newline. Anything else is refused.
// One owner: goal 2 (Issue #6). Lenses, the gate and tools/story-check.mjs import this file; nobody writes a second loader.

export const FORMAT_MAJOR = 1;
const HEAD = "window.STORY = ";
// Same-origin path under /stories/, ending in <id>.story.js. No scheme, no host, no "..", no query, no escapes.
const PATH = /^\/stories\/(?:[a-z][a-z0-9_-]{0,63}\/)*[a-z][a-z0-9_-]{0,63}\.story\.js$/;

export class StoryError extends Error {
  constructor(code, message) {
    super(code + ": " + message);
    this.name = "StoryError";
    this.code = code; // PATH, READ, WRAPPER, JSON, DUP_KEY, VERSION
  }
}

/** Throw PATH unless p is a same-origin story path under /stories/. Returns p. */
export function checkStoryPath(p) {
  if (typeof p !== "string" || !PATH.test(p)) throw new StoryError("PATH", "story path must look like /stories/<id>.story.js");
  return p;
}

/** Parse the text of a story file. Never evaluates it. Returns the story object. */
export function parseStory(text) {
  if (typeof text !== "string") throw new StoryError("WRAPPER", "story file is not text");
  let body = text.endsWith("\n") ? text.slice(0, -1) : text;
  if (!body.startsWith(HEAD) || !body.endsWith(";")) throw new StoryError("WRAPPER", "story file is not exactly: window.STORY = <JSON>;");
  body = body.slice(HEAD.length, -1);
  const story = parseJson(body);
  if (story === null || typeof story !== "object" || Array.isArray(story)) throw new StoryError("WRAPPER", "window.STORY must be one object");
  checkVersion(story.storyFormat);
  return story;
}

/** Refuse a story whose major version this loader does not know. A newer minor is accepted. */
export function checkVersion(v) {
  const m = typeof v === "string" ? /^(0|[1-9]\d{0,3})\.(0|[1-9]\d{0,3})$/.exec(v) : null;
  if (!m) throw new StoryError("VERSION", "storyFormat must be text like \"1.0\"");
  if (Number(m[1]) !== FORMAT_MAJOR) throw new StoryError("VERSION", "storyFormat " + v + " is not major " + FORMAT_MAJOR);
  return { major: Number(m[1]), minor: Number(m[2]) };
}

/**
 * Load a story by path. `read(path)` returns the file text; in the browser the default is a same-origin GET.
 * The lens takes the path from ?story=<path>; the default is /stories/demo-1.story.js.
 */
export async function loadStory(path, read = browserRead) {
  checkStoryPath(path);
  let text;
  try {
    text = await read(path);
  } catch (e) {
    throw new StoryError("READ", "could not read " + path);
  }
  return parseStory(text);
}

/** The story path a lens should load: ?story=<path> from a URL search string, else the default. */
export function storyPathFrom(search, fallback = "/stories/demo-1.story.js") {
  const p = new URLSearchParams(search || "").get("story");
  return checkStoryPath(p === null ? fallback : p);
}

async function browserRead(path) {
  const res = await fetch(path, { method: "GET", credentials: "same-origin", redirect: "error", cache: "no-store" });
  if (!res.ok) throw new Error(String(res.status));
  return res.text();
}

// ---- a small strict JSON parser: standard JSON, plus "no duplicate keys" and "no __proto__ key" ----

const STR = /"(?:[^"\\\u0000-\u001f]|\\["\\/bfnrt]|\\u[0-9a-fA-F]{4})*"/y;
const NUM = /-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?/y;

function parseJson(src) {
  let i = 0;
  const fail = (msg) => { throw new StoryError("JSON", msg + " at character " + i); };
  const ws = () => { while (i < src.length && (src[i] === " " || src[i] === "\n" || src[i] === "\r" || src[i] === "\t")) i++; };
  const value = (depth) => {
    if (depth > 64) fail("nesting too deep");
    ws();
    const c = src[i];
    if (c === "{") return object(depth);
    if (c === "[") return array(depth);
    if (c === '"') return string();
    if (c === "-" || (c >= "0" && c <= "9")) return number();
    for (const [word, v] of [["true", true], ["false", false], ["null", null]]) {
      if (src.startsWith(word, i)) { i += word.length; return v; }
    }
    return fail("unexpected character");
  };
  const object = (depth) => {
    const out = {};
    i++; ws();
    if (src[i] === "}") { i++; return out; }
    for (;;) {
      ws();
      if (src[i] !== '"') fail("expected a key");
      const key = string();
      if (key === "__proto__") fail("key __proto__ is not allowed");
      if (Object.hasOwn(out, key)) throw new StoryError("DUP_KEY", "duplicate key " + JSON.stringify(key));
      ws();
      if (src[i] !== ":") fail("expected :");
      i++;
      out[key] = value(depth + 1);
      ws();
      if (src[i] === ",") { i++; continue; }
      if (src[i] === "}") { i++; return out; }
      fail("expected , or }");
    }
  };
  const array = (depth) => {
    const out = [];
    i++; ws();
    if (src[i] === "]") { i++; return out; }
    for (;;) {
      out.push(value(depth + 1));
      ws();
      if (src[i] === ",") { i++; continue; }
      if (src[i] === "]") { i++; return out; }
      fail("expected , or ]");
    }
  };
  const string = () => {
    STR.lastIndex = i;
    const m = STR.exec(src);
    if (!m) fail("bad string");
    i = STR.lastIndex;
    return JSON.parse(m[0]);
  };
  const number = () => {
    NUM.lastIndex = i;
    const m = NUM.exec(src);
    if (!m) fail("bad number");
    i = NUM.lastIndex;
    const n = Number(m[0]);
    if (!Number.isFinite(n)) fail("number is not finite");
    return n;
  };
  const out = value(0);
  ws();
  if (i !== src.length) throw new StoryError("WRAPPER", "text after the story object (a second statement, a call or a comment)");
  return out;
}
