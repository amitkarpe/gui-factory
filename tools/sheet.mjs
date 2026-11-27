// The contact sheet of capture.mjs: 12 frames tiled 4 x 3 in one 1920x900 PNG.
// It is built in a FRESH context and blank page, never inside the lens page: the lens CSP (style-src 'self') would block
// the sheet's inline styles and break the grid. Then the sheet is measured, and any problem is returned so the caller can fail.
export const COLS = 4, ROWS = 3, TILE_W = 480, TILE_H = 300, SHEET_W = COLS * TILE_W, SHEET_H = ROWS * TILE_H; // 1920 x 900

export async function buildSheet(browser, tiles, times, file) {
  const problems = [];
  if (tiles.length !== COLS * ROWS) problems.push(`the sheet has ${tiles.length} frames, needs ${COLS * ROWS}`);
  const ctx = await browser.newContext({ viewport: { width: SHEET_W, height: SHEET_H }, colorScheme: "light", serviceWorkers: "block" });
  try {
    const page = await ctx.newPage();
    const fig = (b, i) => `<figure style="margin:0;position:relative"><img width="${TILE_W}" height="${TILE_H}" style="display:block" src="data:image/png;base64,${b}"><figcaption style="position:absolute;left:4px;top:4px;background:#000c;color:#fff;font:12px system-ui;padding:1px 4px">t=${times[i]}s</figcaption></figure>`;
    await page.setContent(`<body style="margin:0;background:#fff;display:grid;grid-template-columns:repeat(${COLS},${TILE_W}px);gap:0">${tiles.map(fig).join("")}</body>`, { waitUntil: "load" });
    const boxes = await page.evaluate(async () => {
      const imgs = [...document.querySelectorAll("img")];
      await Promise.all(imgs.map((i) => i.decode().catch(() => {})));
      return imgs.map((i) => { const r = i.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height, ok: i.complete && i.naturalWidth > 0 }; });
    });
    if (boxes.length !== tiles.length) problems.push(`the page holds ${boxes.length} images for ${tiles.length} frames`);
    boxes.forEach((b, i) => {
      const x = (i % COLS) * TILE_W, y = Math.floor(i / COLS) * TILE_H;
      if (!b.ok) problems.push(`frame ${i + 1} did not load`);
      if (Math.abs(b.x - x) > 1 || Math.abs(b.y - y) > 1 || Math.abs(b.w - TILE_W) > 1 || Math.abs(b.h - TILE_H) > 1)
        problems.push(`frame ${i + 1} is at (${b.x},${b.y}) ${b.w}x${b.h}, the grid wants (${x},${y}) ${TILE_W}x${TILE_H}`);
      if (b.x < 0 || b.y < 0 || b.x + b.w > SHEET_W + 1 || b.y + b.h > SHEET_H + 1) problems.push(`frame ${i + 1} lies outside the ${SHEET_W}x${SHEET_H} picture`);
    });
    await page.screenshot({ path: file, clip: { x: 0, y: 0, width: SHEET_W, height: SHEET_H } });
  } finally { await ctx.close(); }
  return problems;
}
