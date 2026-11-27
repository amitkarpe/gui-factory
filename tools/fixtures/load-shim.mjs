// TEMPORARY test shim for goal 2's blocks/story/load.mjs. The gate's test server serves it at
// /blocks/story/load.mjs ONLY when the real file is missing, and the gate JSON then says "loaderShim": true
// (a result that is not valid for a merge). Delete this file once goal 2's loader is on main.
const WRAP = /^window\.STORY = (\{[\s\S]*\});\s*$/;

export function parseStory(text) {
  const m = WRAP.exec(String(text).replace(/^﻿/, ""));
  if (!m) throw new Error("WRAPPER: a story file must be exactly `window.STORY = <JSON>;`");
  const story = JSON.parse(m[1]);
  if (story.storyFormat !== "1.0") throw new Error("VERSION: storyFormat must be 1.0");
  return story;
}

export function storyPath(search = location.search) {
  const p = new URLSearchParams(search).get("story") || "/stories/demo-1.story.js";
  const u = new URL(p, location.origin);
  if (u.origin !== location.origin || !u.pathname.startsWith("/stories/") || u.pathname.includes("..") || !u.pathname.endsWith(".story.js")) {
    throw new Error("PATH: a story must be a same-origin path under /stories/");
  }
  return u.pathname;
}

export async function loadStory(path = storyPath()) {
  const r = await fetch(path, { credentials: "omit", cache: "no-store" });
  if (!r.ok) throw new Error("LOAD: " + r.status + " for " + path);
  return parseStory(await r.text());
}
