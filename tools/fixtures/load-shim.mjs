// TEMPORARY test shim with the API of goal 2's blocks/story/load.mjs (branch goal2/story-format). The gate's test
// server serves it at /blocks/story/load.mjs ONLY when the real file is missing, and the gate JSON then says
// "loaderShim": true (a result that is not valid for a merge). Delete this file once goal 2's loader is on main.
const PATH = /^\/stories\/(?:[a-z][a-z0-9_-]{0,63}\/)*[a-z][a-z0-9_-]{0,63}\.story\.js$/;
const WRAP = /^window\.STORY = (\{[\s\S]*\});\n?$/;

export function checkStoryPath(p) {
  if (typeof p !== "string" || !PATH.test(p)) throw new Error("PATH: story path must look like /stories/<id>.story.js");
  return p;
}

export function parseStory(text) {
  const m = WRAP.exec(String(text));
  if (!m) throw new Error("WRAPPER: a story file must be exactly `window.STORY = <JSON>;`");
  const story = JSON.parse(m[1]);
  if (!/^1\.\d+$/.test(story.storyFormat)) throw new Error("VERSION: storyFormat must be 1.x");
  return story;
}

export function storyPathFrom(search, fallback = "/stories/demo-1.story.js") {
  const p = new URLSearchParams(search || "").get("story");
  return checkStoryPath(p === null ? fallback : p);
}

export async function loadStory(path) {
  checkStoryPath(path);
  const r = await fetch(path, { method: "GET", credentials: "same-origin", redirect: "error", cache: "no-store" });
  if (!r.ok) throw new Error("READ: could not read " + path);
  return parseStory(await r.text());
}
