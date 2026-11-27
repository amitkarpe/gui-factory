// The contact sheet of capture.mjs (tools/sheet.mjs): 12 frames in a 4 x 3 grid, built in a fresh page, and a loud
// problem list when it is wrong. Needs the installed Chrome (headless). Run: cd tools && npm test
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { buildSheet } from "../sheet.mjs";

// A 1x1 PNG.
const PNG = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";
const times = Array.from({ length: 12 }, (_, i) => i * 5);
let browser, dir;
before(async () => { browser = await chromium.launch({ channel: "chrome", headless: true }); dir = mkdtempSync(join(tmpdir(), "sheet-")); });
after(async () => { await browser.close(); rmSync(dir, { recursive: true, force: true }); });

test("12 frames: a 1920x900 PNG and no problem", async () => {
  const f = join(dir, "ok.png");
  assert.deepEqual(await buildSheet(browser, Array(12).fill(PNG), times, f), []);
  const b = readFileSync(f);
  assert.equal(b.readUInt32BE(16), 1920);
  assert.equal(b.readUInt32BE(20), 900);
});

test("11 frames: a problem", async () => {
  const p = await buildSheet(browser, Array(11).fill(PNG), times, join(dir, "11.png"));
  assert.ok(p.some((x) => /11 frames, needs 12/.test(x)), p.join("; "));
});

test("13 frames: a problem", async () => {
  const p = await buildSheet(browser, Array(13).fill(PNG), times, join(dir, "13.png"));
  assert.ok(p.length > 0, "13 frames do not fit the grid");
});

test("a frame that does not decode: a problem", async () => {
  const p = await buildSheet(browser, [...Array(11).fill(PNG), "AAAA"], times, join(dir, "bad.png"));
  assert.ok(p.some((x) => /frame 12 did not load/.test(x)), p.join("; "));
});
