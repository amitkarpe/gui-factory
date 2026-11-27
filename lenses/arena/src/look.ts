// Colours that stay readable in both themes, and a few plain icons (drawn here, no icon library).
const hex = (h: string) => { const n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
const lum = (c: number[]) => { const f = (v: number) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); };
export const contrast = (a: string, b: string) => { const x = lum(hex(a)), y = lum(hex(b)); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
const toHex = (c: number[]) => "#" + c.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, "0")).join("");

/** move a story colour toward black (light theme) or white (dark theme) until it reads at 4.5:1 on the surface */
export function readable(color: string, dark: boolean): string {
  const bg = dark ? "#151d33" : "#ffffff";
  let c = hex(/^#[0-9a-f]{6}$/i.test(color) ? color : "#64748b");
  for (let i = 0; i < 40 && contrast(toHex(c), bg) < 4.6; i++) c = dark ? c.map((v) => v + (255 - v) * 0.08) : c.map((v) => v * 0.92);
  return toHex(c);
}

// no red here: red means "proven" in this lens
export const STAGE_COLORS = ["#2563eb", "#0891b2", "#d97706", "#7c3aed", "#059669", "#db2777", "#4d7c0f", "#0369a1"];

// 24x24 stroke icons by story icon word; unknown words fall back to the first letter of the name
export const ICONS: Record<string, string> = {
  gear: "M12 8.5a3.5 3.5 0 1 0 0 7a3.5 3.5 0 1 0 0-7M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1",
  compass: "M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18M15.5 8.5l-2 5-5 2 2-5z",
  wrench: "M14.5 5.5a4 4 0 0 0 4.9 4.9L21 12l-2 2-1.6-1.6a4 4 0 0 0-4.9-4.9M13 11l-8.5 8.5a1.5 1.5 0 0 0 2 2L15 13",
  chip: "M7 7h10v10H7zM10 10h4v4h-4zM9 3v4M15 3v4M9 17v4M15 17v4M3 9h4M3 15h4M17 9h4M17 15h4",
  drop: "M12 3c3.5 4.5 6 7.5 6 11a6 6 0 0 1-12 0c0-3.5 2.5-6.5 6-11z",
  box: "M4 7l8-4 8 4v10l-8 4-8-4zM4 7l8 4 8-4M12 11v10",
  person: "M12 4a4 4 0 1 0 0 8a4 4 0 1 0 0-8M4 21c0-4 4-6 8-6s8 2 8 6",
  shield: "M12 3l8 3v6c0 5-3.5 8-8 9c-4.5-1-8-4-8-9V6z",
  check: "M5 12.5l4.5 4.5L19 7.5",
  flag: "M5 21V4M5 4h11l-2 4 2 4H5",
  bot: "M6 8h12a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2zM12 4v4M9 13v1M15 13v1M9 17h6",
  server: "M4 4h16v6H4zM4 14h16v6H4zM8 7h.01M8 17h.01",
};

/** icon word for an actor: its own icon when known, else one by kind */
export function iconFor(a: any): string {
  if (a?.icon && ICONS[a.icon]) return a.icon;
  return a?.kind === "person" ? "person" : a?.kind === "agent" ? "bot" : a?.kind === "system" ? "server" : "";
}
