// Proof of the flash detector (tools/flash.mjs) on synthetic clips, before it judges any lens. Run: npm test
// Frames are 240 x 135 for a 1920 px page (scale 1/8), so the 341 x 256 rectangle is 43 x 32 frame px = 1376 px; 25% of it is 344 px.
import { test } from "node:test";
import assert from "node:assert/strict";
import { detectFlashes, LIMIT, lum, uv, isRed } from "../flash.mjs";

const W = 240, H = 135, FPS = 60, RECT = { w: 43, h: 32 };
const BLACK = [0, 0, 0], WHITE = [255, 255, 255], RED = [255, 0, 0], GREY = [126, 126, 126]; // GREY has the luminance of RED (0.2126)

// A clip of `secs` seconds. at(t, x, y) gives the colour of pixel (x, y) at time t.
function clip(secs, at) {
  const frames = [];
  for (let i = 0; i < Math.round(secs * FPS); i++) {
    const t = i / FPS, data = new Uint8Array(W * H * 4);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const c = at(t, x, y), o = (y * W + x) * 4; data[o] = c[0]; data[o + 1] = c[1]; data[o + 2] = c[2]; data[o + 3] = 255; }
    frames.push({ ts: t, data });
  }
  return frames;
}
const run = (frames) => detectFlashes(frames, { w: W, h: H, cssW: 1920 });
// A strobe: colour a for half a period, then b; `where` limits it to a patch (x0, y0, pw, ph) in frame px, the rest stays `rest`.
const strobe = (hz, a, b, where = null, rest = a) => (t, x, y) => (where && !(x >= where.x && x < where.x + where.w && y >= where.y && y < where.y + where.h) ? rest : Math.floor(t * hz * 2 + 1e-9) % 2 === 0 ? a : b);
const patch = (share) => ({ x: 100, y: 50, w: Math.ceil((share * RECT.w * RECT.h) / RECT.h), h: RECT.h }); // share of one 43 x 32 rectangle, full height

test("the limit is the stricter one: 2 a second, not WCAG's 3", () => assert.equal(LIMIT, 2));

test("the colour maths: luminance, u'v' and the red test (WCAG 2.2, CIE 1976)", () => {
  assert.equal(lum(...WHITE).toFixed(4), "1.0000");
  assert.equal(lum(...BLACK), 0);
  assert.equal(lum(...RED).toFixed(4), "0.2126");
  assert.ok(Math.abs(lum(...GREY) - lum(...RED)) < 0.005);
  const [u, v] = uv(...WHITE); assert.ok(Math.abs(u - 0.1978) < 0.001 && Math.abs(v - 0.4683) < 0.001); // D65
  const [ur, vr] = uv(...RED); assert.ok(Math.abs(ur - 0.4507) < 0.001 && Math.abs(vr - 0.5229) < 0.001);
  assert.ok(isRed(...RED) && !isRed(...WHITE) && !isRed(...BLACK) && !isRed(...GREY));
  assert.ok(isRed(200, 20, 20) && !isRed(200, 100, 100));
});

// the grey with a given relative luminance
const greyAt = (l) => { const c = Math.round(255 * (l <= 0.0031308 ? 12.92 * l : 1.055 * l ** (1 / 2.4) - 0.055)); return [c, c, c]; };

test("small ripples on a flashing region do not hide it: a 3 Hz triangle 0.15 to 0.35 with +-0.025 on alternate frames still gives 3 flashes (Codex P2, PR 61)", () => {
  const frames = clip(2, (t) => { const ph = (t * 3) % 1, tri = ph < 0.5 ? ph * 2 : 2 - ph * 2, i = Math.round(t * FPS); return greyAt(0.15 + 0.2 * tri + (i % 2 ? 0.025 : -0.025)); });
  const r = run(frames);
  assert.ok(r.general.worst >= 3, "worst " + r.general.worst);
});

test("3 Hz strobe over the whole frame: 3 general flashes a second, over the limit", () => {
  const r = run(clip(2, strobe(3, BLACK, WHITE)));
  assert.equal(r.general.worst, 3);
  assert.ok(r.general.worst > LIMIT);
  assert.equal(r.red.worst, 0);
});

test("1 Hz strobe over the whole frame: 1 general flash a second, passes", () => {
  const r = run(clip(3, strobe(1, BLACK, WHITE)));
  assert.equal(r.general.worst, 1);
  assert.ok(r.general.worst <= LIMIT);
});

test("2 Hz strobe: 2 a second is the most we allow, and it is allowed", () => {
  const r = run(clip(3, strobe(2, BLACK, WHITE)));
  assert.equal(r.general.worst, 2);
  assert.ok(r.general.worst <= LIMIT);
});

test("3 Hz red strobe (red and grey of the same luminance): 3 red flashes, no general flash", () => {
  const r = run(clip(2, strobe(3, GREY, RED)));
  assert.equal(r.red.worst, 3);
  assert.ok(r.red.worst > LIMIT);
  assert.equal(r.general.worst, 0);
});

test("1 Hz red strobe: 1 red flash a second, passes", () => {
  const r = run(clip(3, strobe(1, GREY, RED)));
  assert.equal(r.red.worst, 1);
  assert.equal(r.general.worst, 0);
});

test("red against black is both a red and a general flash", () => {
  const r = run(clip(2, strobe(3, BLACK, RED)));
  assert.equal(r.red.worst, 3);
  assert.equal(r.general.worst, 3);
});

test("a change of colour of less than 0.2 in u'v' is not a red flash (dark red and red)", () => {
  const r = run(clip(2, strobe(3, [200, 30, 30], RED)));
  assert.equal(r.red.worst, 0);
});

test("a strobe that fills only 30% of one 341 x 256 rectangle is caught; 20% is not", () => {
  const hit = run(clip(2, strobe(3, BLACK, WHITE, patch(0.3), BLACK)));
  assert.equal(hit.general.worst, 3, "30% must count");
  assert.ok(Math.abs(hit.general.at.fraction - 0.3) < 0.03, "fraction " + hit.general.at.fraction);
  const miss = run(clip(2, strobe(3, BLACK, WHITE, patch(0.2), BLACK)));
  assert.equal(miss.general.worst, 0, "20% must not count");
  assert.ok(miss.general.fractions.find((f) => f.flashes === 3).fraction < 0.25, "but its share is still reported");
});

test("the same for red: a red strobe in 30% of a rectangle is caught", () => {
  const r = run(clip(2, strobe(3, GREY, RED, patch(0.3), GREY)));
  assert.equal(r.red.worst, 3);
  assert.ok(Math.abs(r.red.at.fraction - 0.3) < 0.03);
});

test("the place is reported in CSS px, inside the patch", () => {
  const r = run(clip(2, strobe(3, BLACK, WHITE, patch(0.5), BLACK)));
  const p = patch(0.5), a = r.general.at.rect;
  assert.ok(a.x <= (p.x + p.w) * 8 && a.x + a.w >= p.x * 8 && a.y <= (p.y + p.h) * 8 && a.y + a.h >= p.y * 8, JSON.stringify(a));
  assert.ok(r.general.at.t1 - r.general.at.t0 < 1);
});

test("a single 37 ms pulse (the 8x climax flash) is seen as exactly one flash, at any frame phase", () => {
  for (const offset of [0, 0.004, 0.008, 0.012, 0.016]) {
    const t0 = 0.5 + offset, r = run(clip(1.5, (t) => (t >= t0 && t < t0 + 0.037 ? WHITE : BLACK)));
    assert.equal(r.general.worst, 1, "offset " + offset);
  }
});

test("a single 37 ms red pulse is exactly one red flash", () => {
  const r = run(clip(1.5, (t) => (t >= 0.5 && t < 0.537 ? RED : GREY)));
  assert.equal(r.red.worst, 1);
});

test("one rise and no fall is not a flash", () => {
  const r = run(clip(2, (t) => (t < 1 ? BLACK : WHITE)));
  assert.equal(r.general.worst, 0);
});

test("a swing under 0.1 is not a flash; a darker state of 0.80 or more is not a flash", () => {
  assert.equal(run(clip(2, strobe(3, [120, 120, 120], [140, 140, 140]))).general.worst, 0, "lum swing under 0.1");
  assert.equal(run(clip(2, strobe(3, [250, 250, 250], WHITE))).general.worst, 0, "tiny swing");
  assert.equal(run(clip(2, strobe(3, [236, 236, 236], WHITE))).general.worst, 0, "both states above 0.80");
});

test("a slow fade (1.5 s up, 1.5 s down) is not a flash; a 3 Hz sine of the same depth is", () => {
  const fade = run(clip(3, (t) => { const v = Math.round(255 * (t < 1.5 ? t / 1.5 : 2 - t / 1.5)); return [v, v, v]; }));
  assert.equal(fade.general.worst, 0);
  const sine = run(clip(2, (t) => { const v = Math.round(127.5 + 127.5 * Math.sin(2 * Math.PI * 3 * t)); return [v, v, v]; }));
  assert.equal(sine.general.worst, 3);
});

test("ripple on a fade does not count twice", () => {
  const r = run(clip(2, (t) => { const base = t < 1 ? t : 1; const v = Math.round(255 * Math.min(1, base + 0.03 * Math.sin(t * 90))); return [v, v, v]; }));
  assert.equal(r.general.worst, 0, "one rise only");
});

test("an ignored rectangle (the tool's own tick) never counts", () => {
  const frames = clip(2, strobe(3, BLACK, WHITE, { x: 10, y: 10, w: 40, h: 40 }, BLACK));
  const r = detectFlashes(frames, { w: W, h: H, cssW: 1920, ignore: [{ x: 60, y: 60, w: 400, h: 400 }] });
  assert.equal(r.general.worst, 0);
});

const toggles = (times) => (t) => (times.filter((e) => e <= t).length % 2 ? WHITE : BLACK);
test("the count is per 1 s window: 6 transitions spread over 1.3 s give 2 flashes (pass), packed into 0.5 s they give 3 (fail)", () => {
  assert.equal(run(clip(3, toggles([0.2, 0.3, 0.8, 0.9, 1.4, 1.5]))).general.worst, 2);
  assert.equal(run(clip(3, toggles([0.2, 0.3, 0.4, 0.5, 0.6, 0.7]))).general.worst, 3);
});
