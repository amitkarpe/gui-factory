// Flash detector: WCAG 2.2 "general flash" and "red flash" on a list of timestamped frames. Pure: Node only, no browser (tools/README.md, measure).
// Definitions read from https://www.w3.org/TR/WCAG22/#dfn-general-flash-and-red-flash-thresholds on 30 Nov 2026.
//
//   general flash : two opposing changes of relative luminance of 0.1 or more (10% of the maximum 1.0), the darker state below 0.80.
//   red flash     : two opposing transitions, one to or from a state with R/(R+G+B) >= 0.8, the two states more than 0.2 apart in the
//                   CIE 1976 UCS diagram (u'v'). R/(R+G+B) is tested on the encoded and on the linear values; a pixel is red if either is >= 0.8.
//   transition    : the change between adjacent peaks and valleys of a pixel over time. Peaks and valleys are found with a hysteresis equal to the
//                   size that counts (0.1 luminance, 0.2 u'v'), so a smaller ripple on a swing cannot hide it; two transitions in the same direction merge into one (a ripple on a fade is not a flash). A pixel's flashes in a window =
//                   floor(transitions / 2).
//   area          : a flash counts when at least 25% of some 341 x 256 CSS px rectangle flashes (concurrently, in the same 1 s window).
//   count         : flashes in any 1 s window (the window ends at a frame). The limit WCAG gives is 3; ours is stricter: at most 2.
//
// Not applied: the exception for a fine balanced pattern (white noise, a checkerboard). That keeps the count on the safe side.
// Black has no chromaticity; it is taken as the neutral white point (D65). Red against black therefore counts as a red flash.
// Red transitions are followed on the distance in u'v' to pure red, so a change of more than 0.2 along that distance is found; two
// colours at the same distance from red but in different directions are not told apart (a known, small gap, named in tools/README.md).

export const LIMIT = 2; // our limit: more than this in any 1 s fails
export const VIEW = Object.freeze({ w: 341, h: 256 }); // CSS px, the rectangle that stands for a 10 degree field
export const AREA = 0.25;
const LUM_STEP = 0.1, LUM_DARK = 0.8, RED_RATIO = 0.8, RED_STEP = 0.2;

const LIN = new Float64Array(256);
for (let i = 0; i < 256; i++) { const c = i / 255; LIN[i] = c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }

/** u'v' (CIE 1976) of a colour given as encoded 0..255 sRGB. Black is the D65 white point. */
export function uv(r, g, b) {
  const R = LIN[r], G = LIN[g], B = LIN[b];
  const X = 0.4124564 * R + 0.3575761 * G + 0.1804375 * B, Y = 0.2126729 * R + 0.7151522 * G + 0.072175 * B, Z = 0.0193339 * R + 0.119192 * G + 0.9503041 * B;
  const d = X + 15 * Y + 3 * Z;
  return d < 1e-9 ? [0.19783, 0.46832] : [(4 * X) / d, (9 * Y) / d];
}
const RED_UV = uv(255, 0, 0);
const redDist = (r, g, b) => { const [u, v] = uv(r, g, b); return Math.hypot(u - RED_UV[0], v - RED_UV[1]); };
/** Relative luminance 0..1 of an encoded 0..255 sRGB colour. */
export const lum = (r, g, b) => 0.2126 * LIN[r] + 0.7152 * LIN[g] + 0.0722 * LIN[b];
/** Saturated red by the WCAG ratio test, on the encoded or the linear value. */
export function isRed(r, g, b) {
  const e = r + g + b, l = LIN[r] + LIN[g] + LIN[b];
  return (e > 0 && r / e >= RED_RATIO) || (l > 0 && LIN[r] / l >= RED_RATIO);
}

// One scalar per pixel, a zigzag over time; calls emit(frameIndex, pixel) at the end of every counted transition.
// get(pixel, frame) gives the scalar; ok(a, b, dir) decides whether the swing from extreme a to extreme b counts.
// HYST: a reversal needs a retrace of at least the size of a counted change (0.1 luminance, 0.2 u'v'), so a ripple smaller than a flash never
// splits a larger swing in pieces that are each too small to count (Codex P2, PR 61).
function zigzag(pixels, n, get, ok, emit, HYST) {
  for (const p of pixels) {
    let aF = 0, aX = get(p, 0), cF = 0, cX = aX, dir = 0, lastDir = 0, mnF = 0, mnX = aX, mxF = 0, mxX = aX;
    const done = (fromF, fromX, toF, toX, d) => { if (d !== lastDir && ok(p, fromF, fromX, toF, toX, d)) { lastDir = d; emit(toF, p); } };
    for (let f = 1; f < n; f++) {
      const x = get(p, f);
      if (dir === 0) {
        if (x - mnX > HYST) { aF = mnF; aX = mnX; dir = 1; cF = f; cX = x; } else if (mxX - x > HYST) { aF = mxF; aX = mxX; dir = -1; cF = f; cX = x; }
        if (x < mnX) { mnX = x; mnF = f; }
        if (x > mxX) { mxX = x; mxF = f; }
      } else if (dir === 1) {
        if (x > cX) { cX = x; cF = f; } else if (cX - x > HYST) { done(aF, aX, cF, cX, 1); aF = cF; aX = cX; dir = -1; cF = f; cX = x; }
      } else if (x < cX) { cX = x; cF = f; } else if (x - cX > HYST) { done(aF, aX, cF, cX, -1); aF = cF; aX = cX; dir = 1; cF = f; cX = x; }
    }
    if (dir !== 0) done(aF, aX, cF, cX, dir);
  }
}

/**
 * frames: [{ ts (seconds), data (Uint8Array RGBA, w*h*4) }] in time order, all w x h. cssW: the page width the frame stands for
 * (so the 341 x 256 CSS px rectangle scales). ignore: [{x, y, w, h}] CSS px rectangles that never count (the measure tool's own tick).
 * Returns { general, red }: each { worst, at, fractions }. worst = the most flashes in any 1 s window that fill at least 25% of one
 * rectangle; at = { t0, t1 (seconds), rect {x, y, w, h} in CSS px, fraction }; fractions[k] = the largest share of a rectangle that
 * flashed k times or more (k = 1..), with its time and place, so the margin to the limit is visible.
 */
export function detectFlashes(frames, { w, h, cssW = 1920, ignore = [] }) {
  const n = frames.length, px = w * h, s = w / cssW;
  const all = new Int32Array(px); for (let i = 0; i < px; i++) all[i] = i;
  const skip = new Uint8Array(px);
  for (const r of ignore) for (let y = Math.max(0, Math.floor(r.y * s)); y < Math.min(h, Math.ceil((r.y + r.h) * s)); y++) for (let x = Math.max(0, Math.floor(r.x * s)); x < Math.min(w, Math.ceil((r.x + r.w) * s)); x++) skip[y * w + x] = 1;
  const px0 = [];
  for (let i = 0; i < px; i++) if (!skip[i]) px0.push(i);

  // general: luminance of every pixel in every frame
  const L = new Uint8Array(px * n); // luminance x 255: a step of 1 is 0.004, far below the 0.1 and 0.02 used
  for (let f = 0; f < n; f++) { const d = frames[f].data; for (let i = 0; i < px; i++) L[f * px + i] = Math.round(255 * lum(d[i * 4], d[i * 4 + 1], d[i * 4 + 2])); }
  const gEv = Array.from({ length: n }, () => []);
  zigzag(px0, n, (p, f) => L[f * px + p] / 255, (p, fF, fX, tF, tX) => Math.abs(tX - fX) >= LUM_STEP - 1e-9 && Math.min(fX, tX) < LUM_DARK, (f, p) => gEv[f].push(p), LUM_STEP - 1e-9);

  // red: only pixels that are saturated red in some frame can take part
  const redPx = [];
  for (const i of px0) for (let f = 0; f < n; f++) { const d = frames[f].data; if (isRed(d[i * 4], d[i * 4 + 1], d[i * 4 + 2])) { redPx.push(i); break; } }
  const D = new Float32Array(redPx.length * n), idx = new Map(redPx.map((p, j) => [p, j]));
  for (let j = 0; j < redPx.length; j++) { const p = redPx[j]; for (let f = 0; f < n; f++) { const d = frames[f].data; D[j * n + f] = redDist(d[p * 4], d[p * 4 + 1], d[p * 4 + 2]); } }
  const rEv = Array.from({ length: n }, () => []);
  const redAt = (p, f) => { const d = frames[f].data; return isRed(d[p * 4], d[p * 4 + 1], d[p * 4 + 2]); };
  zigzag(redPx, n, (p, f) => D[idx.get(p) * n + f], (p, fF, fX, tF, tX) => Math.abs(tX - fX) > RED_STEP && (redAt(p, fF) || redAt(p, tF)), (f, p) => rEv[f].push(p), RED_STEP);

  const rw = Math.max(1, Math.round(VIEW.w * s)), rh = Math.max(1, Math.round(VIEW.h * s)), need = AREA * rw * rh;
  const sweep = (ev) => {
    const cnt = new Uint8Array(px), fr = []; // fr[k] = best { fraction, t0, t1, rect } for "k flashes or more"
    let lo = 0, any = false;
    for (let f = 0; f < n; f++) {
      for (const p of ev[f]) { if (cnt[p] < 255) cnt[p]++; any = true; }
      while (frames[f].ts - frames[lo].ts >= 1 - 1e-9) { for (const p of ev[lo]) if (cnt[p] > 0) cnt[p]--; lo++; }
      if (!ev[f].length) continue;
      let top = 0; for (const p of ev[f]) top = Math.max(top, cnt[p]);
      for (let k = 1; 2 * k <= top; k++) {
        const best = bestRect(cnt, 2 * k, w, h, rw, rh, skip);
        if (!fr[k] || best.count > fr[k].count) fr[k] = { count: best.count, fraction: best.count / (rw * rh), t0: frames[lo].ts, t1: frames[f].ts, rect: { x: best.x / s, y: best.y / s, w: rw / s, h: rh / s } };
      }
    }
    let worst = 0, at = null;
    fr.forEach((e, k) => { if (e && e.count >= need) { worst = k; at = e; } });
    return { worst, at, fractions: fr.map((e, k) => (e ? { flashes: k, fraction: +e.fraction.toFixed(3), t0: +e.t0.toFixed(3), t1: +e.t1.toFixed(3), rect: e.rect } : null)).filter(Boolean), events: any };
  };
  return { general: sweep(gEv), red: sweep(rEv) };
}

// The rectangle rw x rh (frame px) with the most pixels whose count is at least `min`. Summed-area table; O(w*h).
function bestRect(cnt, min, w, h, rw, rh, skip) {
  const W = w + 1, S = new Int32Array(W * (h + 1));
  for (let y = 0; y < h; y++) { let row = 0; for (let x = 0; x < w; x++) { row += cnt[y * w + x] >= min && !skip[y * w + x] ? 1 : 0; S[(y + 1) * W + x + 1] = S[y * W + x + 1] + row; } }
  let best = { count: 0, x: 0, y: 0 };
  for (let y = 0; y + rh <= h; y++) for (let x = 0; x + rw <= w; x++) {
    const c = S[(y + rh) * W + x + rw] - S[y * W + x + rw] - S[(y + rh) * W + x] + S[y * W + x];
    if (c > best.count) best = { count: c, x, y };
  }
  return best;
}
