import { iconFor } from "./look";
// Arena layout from story data alone: no fixed ids, any number of actors, places and parts.
// The focus place sits in the middle, its parts orbit it, its network is the wall, other actors stand on a ring.
export const W = 1040, H = 620; // W is the narrowest map; layout(S, w) widens it to the stage
export type P = [number, number];

export interface Token { id: string; actor: string | null; x: number; y: number; name: string; color: string; icon: string; group: string }
export interface Group { id: string; name: string; caption: string; x: number; y: number; w: number; h: number; outside: boolean; tokens: string[] }
export interface Part { id: string; name: string; x: number; y: number; hit: string; note: string; lx: number; ly: number; anchor: "start" | "middle" | "end" }
export interface Layout {
  W: number;
  focus: { id: string; x: number; y: number; r: number; name: string; actors: string[] };
  wall: { id: string; r: number; name: string; cidr: string } | null;
  area: { id: string; x: number; y: number; w: number; h: number; name: string; d: string } | null;
  outside: { x: number; y: number; w: number; h: number; name: string; packed: boolean } | null;
  groups: Group[]; tokens: Record<string, Token>; parts: Record<string, Part>; partOrder: string[];
  actorAt: Record<string, string>; // actor id -> token id or "focus"
  pos(id: string): P;
}

export const PART_R = 140, WALL_R = 240, RING_R = 86, FOCUS_R = 46;

// the lab's outline: a rounded box, with a notch cut out of the top-right corner where the outside badge sits
function areaPath(W: number, nw: number, nh: number) {
  const ax = 16, ay = 16, ar = W - 16, ab = H - 16, r = 22;
  if (!nw) return `M${ax + r},${ay} H${ar - r} Q${ar},${ay} ${ar},${ay + r} V${ab - r} Q${ar},${ab} ${ar - r},${ab} H${ax + r} Q${ax},${ab} ${ax},${ab - r} V${ay + r} Q${ax},${ay} ${ax + r},${ay} Z`;
  const nx = ar - nw, ny = ay + nh, q = 14;
  return `M${ax + r},${ay} H${nx - q} Q${nx},${ay} ${nx},${ay + q} V${ny - q} Q${nx},${ny} ${nx + q},${ny} H${ar - r} Q${ar},${ny} ${ar},${ny + r} V${ab - r} Q${ar},${ab} ${ar - r},${ab} H${ax + r} Q${ax},${ab} ${ax},${ab - r} V${ay + r} Q${ax},${ay} ${ax + r},${ay} Z`;
}

export function layout(S: any, W: number = 1040): Layout {
  const places: Record<string, any> = S.places, actors: Record<string, any> = S.actors, F: string = S.focus;
  const chain = (id: string) => { const out: string[] = []; let p = places[id]?.in, guard = 0; while (p && places[p] && guard++ < 32) { out.push(p); p = places[p].in; } return out; };
  const inFocus = (id: string) => id === F || chain(id).includes(F);
  const isOutside = (id: string) => !!places[id] && (places[id].kind === "outside" || chain(id).some((c) => places[c].kind === "outside"));
  const up = chain(F);
  const wallId = up.find((c) => places[c].kind === "network") || null;
  const areaId = up.find((c) => places[c].kind === "area") || null;

  // groups: one per place that holds actors (or a node with no actor), never the focus or its parts
  const groupOf: Record<string, string> = {}, gActors: Record<string, string[]> = {}, focusActors: string[] = [];
  for (const [id, a] of Object.entries(actors)) {
    const home = a.place && places[a.place] ? a.place : null;
    if (home && inFocus(home)) { focusActors.push(id); continue; }
    const g = home || "actor:" + id; groupOf[id] = g; (gActors[g] = gActors[g] || []).push(id);
  }
  for (const [id, p] of Object.entries(places)) if (p.kind === "node" && !inFocus(id) && !gActors[id]) gActors[id] = [];
  const gids = Object.keys(gActors);
  const ringIds = gids.filter((g) => !isOutside(g)), outIds = gids.filter((g) => isOutside(g));
  const outsidePlace = Object.entries(places).find(([, p]) => p.kind === "outside");
  const hasOut = outIds.length > 0;
  // the outside zone is a small badge in the top-right corner of the stage; the lab and the ring keep the full width
  // Up to 3 groups sit 150 px apart; more are packed down the corner (at least 100 px apart); past 5 a second column starts.
  // the zone is as wide as its widest group (a group of 2 actors is 208 px), so no outside actor sticks out of it
  const TOK_W = 96, TOK_H = 96, gw = (g: string) => Math.max(1, gActors[g].length) * TOK_W + 16;
  const OUT_W = Math.max(112, ...outIds.map(gw)), OUT_ROWS = 5, nOut = outIds.length, outCols = Math.max(1, Math.ceil(nOut / OUT_ROWS)), outRows = Math.min(nOut, OUT_ROWS);
  const OUT_Y0 = outRows <= 3 ? 139 : 104, OUT_STEP = outRows <= 1 ? 0 : Math.min(150, (530 - OUT_Y0) / (outRows - 1));
  const OUT_H = Math.min(H - 32, OUT_Y0 + Math.max(0, outRows - 1) * OUT_STEP + 71);
  const limitX = W - 16 - (outCols - 1) * OUT_W;
  const fx = Math.round(W / 2), fy = 326;

  const CLEAR = 14; // px kept free between an outside group and a lab group
  const groups: Group[] = [], tokens: Record<string, Token> = {}, actorAt: Record<string, string> = {};
  const mk = (g: string, cx: number, cy: number, outside: boolean) => {
    const ids = gActors[g];
    const members = ids.length ? ids : [null];
    const w = members.length * TOK_W + 16, h = TOK_H + 30;
    let gx = Math.max(16 + w / 2, Math.min((outside ? W - 16 : limitX) - w / 2, cx));
    const gy = Math.max(16 + h / 2, Math.min(H - 16 - h / 2, cy));
    // a lab group keeps CLEAR of every outside group it would touch (the outside groups are placed first): it moves left, not under them
    if (!outside) for (const o of groups) {
      if (!o.outside || Math.abs(gy - o.y) >= (h + o.h) / 2 + CLEAR) continue;
      if (gx + w / 2 + CLEAR > o.x - o.w / 2 && gx - w / 2 < o.x + o.w / 2 + CLEAR) gx = Math.max(16 + w / 2, o.x - o.w / 2 - CLEAR - w / 2);
    }
    const place = places[g];
    const grp: Group = { id: g, name: place ? place.name : "", caption: place ? (place.where || place.caption || "") : "", x: gx, y: gy, w, h, outside, tokens: [] };
    members.forEach((aid, i) => {
      const tid = aid ? "a:" + aid : "p:" + g, a = aid ? actors[aid] : null;
      tokens[tid] = { id: tid, actor: aid, x: gx - (members.length - 1) * TOK_W / 2 + i * TOK_W, y: gy - 6, name: a ? a.name : place.name, color: (a && a.color) || "#64748b", icon: a ? iconFor(a) : "box", group: g };
      grp.tokens.push(tid); if (aid) actorAt[aid] = tid;
    });
    groups.push(grp);
  };
  // the outside groups go first so the lab groups can keep clear of them; the list is put back in lab-first order below
  outIds.forEach((g, i) => mk(g, W - 16 - OUT_W / 2 - Math.floor(i / OUT_ROWS) * OUT_W, OUT_Y0 + (i % OUT_ROWS) * OUT_STEP, true));
  // two columns, left and right of the focus, so the wall, the parts and the top centre stay free
  const left = ringIds.slice(0, Math.ceil(ringIds.length / 2)), right = ringIds.slice(Math.ceil(ringIds.length / 2));
  const col = (ids: string[], x: number) => {
    const step = Math.min(190, (H - 40) / Math.max(1, ids.length));
    ids.forEach((g, i) => mk(g, x, fy + (i - (ids.length - 1) / 2) * step, false));
  };
  const span = Math.min(Math.round(330 + Math.max(0, W - 1040) * 0.3), (limitX - fx) - 90);
  col(left, fx - span);
  // a lone group on the right sits low, so lines from the focus to the outside zone pass under it
  if (hasOut && right.length === 1) mk(right[0], fx + span, fy + 150, false); else col(right, fx + span);
  groups.sort((a, b) => Number(a.outside) - Number(b.outside));
  for (const a of focusActors) actorAt[a] = "focus";

  const partIds = Object.keys(places).filter((id) => id !== F && places[id].kind === "part" && inFocus(id));
  const parts: Record<string, Part> = {};
  partIds.forEach((id, i) => {
    const r = -Math.PI / 2 + (i * 2 * Math.PI) / Math.max(1, partIds.length);
    const p = places[id];
    const c = Math.cos(r), sn = Math.sin(r), anchor = Math.abs(c) < 0.35 ? "middle" : c > 0 ? "start" : "end";
    // the label sits outside the dot, away from the focus, so lines between parts never cross it
    parts[id] = { id, name: p.short || p.name, x: fx + PART_R * c, y: fy + PART_R * sn, hit: p.hit || "", note: p.note || "",
      lx: fx + (PART_R + 22) * c, ly: fy + (PART_R + 22) * sn + 4 + (anchor === "middle" ? (sn > 0 ? 12 : -12) : 0), anchor };
  });

  const L: Layout = {
    W,
    focus: { id: F, x: fx, y: fy, r: FOCUS_R, name: places[F]?.name || F, actors: focusActors },
    wall: wallId ? { id: wallId, r: WALL_R, name: places[wallId].name, cidr: places[wallId].cidr || "" } : null,
    area: areaId ? { id: areaId, x: 16, y: 16, w: W - 32, h: H - 32, name: places[areaId].name, d: areaPath(W, hasOut && OUT_H + 10 < H - 32 - 40 ? OUT_W + 10 : 0, hasOut ? OUT_H + 10 : 0) } : null,
    outside: hasOut ? { x: W - 16 - outCols * OUT_W, y: 16, w: outCols * OUT_W, h: OUT_H, name: outsidePlace ? outsidePlace[1].name : "", packed: outRows > 3 } : null,
    groups, tokens, parts, partOrder: partIds, actorAt,
    pos(id: string): P {
      if (actorAt[id]) return actorAt[id] === "focus" ? [fx, fy] : [tokens[actorAt[id]].x, tokens[actorAt[id]].y];
      if (parts[id]) return [parts[id].x, parts[id].y];
      if (id === F || inFocus(id)) return [fx, fy];
      const g = groups.find((gg) => gg.id === id);
      if (g) return [g.x, g.y - 6];
      if (wallId === id) return [fx, fy + WALL_R];
      return [fx, fy];
    },
  };
  return L;
}

// curved lane between two points
export function lane(a: P, b: P, ra: number, rb: number) {
  const dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy) || 1, ux = dx / len, uy = dy / len;
  const p0: P = [a[0] + ux * ra, a[1] + uy * ra], p1: P = [b[0] - ux * rb, b[1] - uy * rb];
  const c: P = [(a[0] + b[0]) / 2 - dy * 0.16, (a[1] + b[1]) / 2 + dx * 0.16];
  return { p0, p1, c, d: `M${p0[0]},${p0[1]} Q${c[0]},${c[1]} ${p1[0]},${p1[1]}` };
}
export function bez(l: { p0: P; p1: P; c: P }, u: number): P {
  const v = 1 - u;
  return [v * v * l.p0[0] + 2 * v * u * l.c[0] + u * u * l.p1[0], v * v * l.p0[1] + 2 * v * u * l.c[1] + u * u * l.p1[1]];
}
