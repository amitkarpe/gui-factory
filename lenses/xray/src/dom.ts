// Tiny DOM helpers. Story text only ever reaches the page through textContent or setAttribute.
const SVGNS = "http://www.w3.org/2000/svg";

type Attrs = Record<string, string | number | boolean | null | undefined>;

function apply(el: Element, attrs?: Attrs) {
  if (!attrs) return;
  for (const [k, v] of Object.entries(attrs)) if (v !== null && v !== undefined && v !== false) el.setAttribute(k, v === true ? "" : String(v));
}

export function h<K extends keyof HTMLElementTagNameMap>(tag: K, attrs?: Attrs, ...kids: (Node | string | null | undefined | false)[]): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  apply(el, attrs);
  for (const k of kids) if (k !== null && k !== undefined && k !== false) el.append(typeof k === "string" ? document.createTextNode(k) : k);
  return el;
}

export function s(tag: string, attrs?: Attrs, ...kids: (Node | string | null | undefined | false)[]): SVGElement {
  const el = document.createElementNS(SVGNS, tag) as SVGElement;
  apply(el, attrs);
  for (const k of kids) if (k !== null && k !== undefined && k !== false) el.append(typeof k === "string" ? document.createTextNode(k) : k);
  return el;
}

export function setText(el: Element, text: string) { if (el.textContent !== text) el.textContent = text; }
export function toggle(el: Element, cls: string, on: boolean) { if (el.classList.contains(cls) !== on) el.classList.toggle(cls, on); }

// Text measuring with the same fonts the page uses, so boxes are sized to their words (no overflow).
export const FONT = `system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif`;
export const MONO = `ui-monospace, "SF Mono", Menlo, Consolas, monospace`;
const ctx = document.createElement("canvas").getContext("2d")!;
export function measure(text: string, font: string) { ctx.font = font; return ctx.measureText(text).width; }

export function wrap(text: string, font: string, maxW: number, maxLines = 3): string[] {
  const words = String(text || "").split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let cur = "";
  for (const w of words) {
    const next = cur ? cur + " " + w : w;
    if (measure(next, font) <= maxW || !cur) cur = next;
    else { lines.push(cur); cur = w; }
  }
  if (cur) lines.push(cur);
  if (lines.length > maxLines) {
    const keep = lines.slice(0, maxLines);
    let last = keep[maxLines - 1];
    while (last.length > 1 && measure(last + "…", font) > maxW) last = last.slice(0, -1);
    keep[maxLines - 1] = last.replace(/\s+$/, "") + "…";
    return keep;
  }
  // A single word longer than the box is cut with an ellipsis.
  return lines.map((l) => { if (measure(l, font) <= maxW) return l; let c = l; while (c.length > 1 && measure(c + "…", font) > maxW) c = c.slice(0, -1); return c + "…"; });
}
