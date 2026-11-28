// The film set. update(t, view) draws the moment t from the story with no history, so scrubbing and replays are exact.
// Every moving thing answers a story beat or a viewer action (README "Animation list"); nothing bobs, sways or flickers on its own.
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { topOf } from "./model.js";
import { momentAt, itemsAt, pulsesAt, MOMENT, RESCUE } from "./contract.js";

const clamp01 = (x) => Math.max(0, Math.min(1, x));
const ease = (x) => { x = clamp01(x); return x * x * (3 - 2 * x); };
const out3 = (x) => 1 - Math.pow(1 - clamp01(x), 3);
const lerp = (a, b, k) => a + (b - a) * k;
const V = (x, y, z) => new THREE.Vector3(x, y, z);

export const PALETTE = {
  light: {
    bg: "#e9ebee", ground: "#efeee9", groundLine: "#cfd3d9",
    area: "#fffdf7", areaEdge: "#c79a5b", outside: "#f1eefc", outsideEdge: "#8b7fd1", tint: 0.5, wire: "#0f9488", tower: 0.2,
    net: "#0f766e", netFill: 0.06, netEdge: "#0f766e", node: "#ffffff", nodeEdge: "#2d3644",
    shell: "#0f766e", shellFill: 0.08, part: "#eef2f1", partEdge: "#7b8794",
    lit: "#d97706", find: "#c2261d", fix: "#15803d", fence: "#d97706", link: "#334155",
    shadow: 0.4, realShadow: 0.34, fleet: "#cdd6e2", fleetEdge: "#2d3644", glowBlend: THREE.NormalBlending, actorDark: 0.22, hemi: 1.25, sun: 1.5, hemiGround: "#e6dfd0", glow: 0.4,
  },
  dark: {
    bg: "#0a0f1c", ground: "#0d131e", groundLine: "#1f3550",
    area: "#16233a", areaEdge: "#3fb6c8", outside: "#1d1736", outsideEdge: "#a78bfa", tint: 0.35, wire: "#2dd4bf", tower: 0.34,
    net: "#2dd4bf", netFill: 0.05, netEdge: "#2dd4bf", node: "#1c2638", nodeEdge: "#7dd3c8",
    shell: "#34d399", shellFill: 0.06, part: "#1d3532", partEdge: "#5eead4",
    lit: "#fbbf24", find: "#ff5a4a", fix: "#4ade80", fence: "#fbbf24", link: "#a5b4c8",
    shadow: 0.55, realShadow: 0.5, fleet: "#2a3752", fleetEdge: "#7dd3c8", glowBlend: THREE.AdditiveBlending, actorDark: 0, hemi: 0.95, sun: 0.9, hemiGround: "#0a0f1a", glow: 1,
  },
};

function radialTex() {
  const c = document.createElement("canvas"); c.width = c.height = 128; const g = c.getContext("2d");
  const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, "rgba(255,255,255,1)"); r.addColorStop(0.3, "rgba(255,255,255,0.5)"); r.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = r; g.fillRect(0, 0, 128, 128); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function shadowTex() {
  const c = document.createElement("canvas"); c.width = c.height = 128; const g = c.getContext("2d");
  const r = g.createRadialGradient(64, 64, 10, 64, 64, 64); r.addColorStop(0, "rgba(0,0,0,1)"); r.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = r; g.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c);
}
function fadeTex() { // vertical fade for the beacon: solid at the bottom, gone at the top
  const c = document.createElement("canvas"); c.width = 4; c.height = 128; const g = c.getContext("2d");
  const r = g.createLinearGradient(0, 0, 0, 128); r.addColorStop(0, "rgba(255,255,255,0)"); r.addColorStop(1, "rgba(255,255,255,1)");
  g.fillStyle = r; g.fillRect(0, 0, 4, 128); return new THREE.CanvasTexture(c);
}

export function createWorld(model, canvas, bloomCanvas) {
  const { story, P, A, layout, beats, key, focusNode, path, parts } = model;
  const L = layout.boxes;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance", preserveDrawingBuffer: true });
  renderer.setClearColor(0x000000, 0);
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  const bctx = bloomCanvas ? bloomCanvas.getContext("2d") : null; // a quarter-size copy of every frame, blurred by CSS: the bloom
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 800);
  const hemi = new THREE.HemisphereLight("#eef3ff", "#e9e4d8", 1); scene.add(hemi);
  const sun = new THREE.DirectionalLight("#fff4e5", 1.1); scene.add(sun); // warm key, cool sky fill
  const glow = radialTex(), shadowT = shadowTex();
  const roles = []; // [material, role, kind]
  let own = null; // the place whose parts are being built: the colour isolation (moment kit) leaves the focus places in colour
  const reg = (m, role, kind = "color") => { m.userData.owner = own; roles.push([m, role, kind]); return m; };
  const lambert = (role, o = {}) => reg(new THREE.MeshLambertMaterial({ color: "#fff", ...o }), role);
  const tinted = (tint) => { const m = reg(new THREE.MeshLambertMaterial({ color: "#fff" }), "node", "tint"); m.userData.tint = tint; return m; };
  // every place gets its own silhouette (a stable pick from its id), so the set reads as different things, not grey boxes
  const SHAPES = ["box", "drum", "hex", "tower"];
  const shapeOf = (id) => { let h = 0; for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return SHAPES[h % SHAPES.length]; };
  const shapeGeo = (shape, b) => {
    const r = Math.min(b.w, b.d) / 2;
    const g = shape === "drum" ? new THREE.CylinderGeometry(r * 1.05, r * 1.05, b.h, 28)
      : shape === "hex" ? new THREE.CylinderGeometry(r * 1.15, r * 1.15, b.h, 6)
      : shape === "tower" ? new THREE.CylinderGeometry(r * 0.62, r * 1.3, b.h * 1.25, 4).rotateY(Math.PI / 4)
      : new THREE.BoxGeometry(b.w, b.h, b.d);
    return g.translate(b.x, b.y + (shape === "tower" ? b.h * 1.25 : b.h) / 2, b.z);
  };
  const basic = (role, o = {}) => reg(new THREE.MeshBasicMaterial({ color: "#fff", transparent: true, depthWrite: false, ...o }), role);
  const lineM = (role, opacity = 1) => reg(new THREE.LineBasicMaterial({ color: "#fff", transparent: true, opacity }), role);
  const edges = (geo, role, opacity) => new THREE.LineSegments(new THREE.EdgesGeometry(geo, 25), lineM(role, opacity));
  const pickables = [], solids = [], glows = [];
  const mark = (obj, id, solid) => { obj.userData.place = id; pickables.push(obj); if (solid) solids.push(obj); return obj; };

  // ---- ground: a quiet studio floor (static)
  const grid = new THREE.GridHelper(220, 44); grid.material = lineM("groundLine", 0.5); grid.position.y = -0.01; scene.add(grid);
  // real shadows: a catcher on the floor that draws nothing but the shadows of the boxes, so they sit on the ground in light and dark
  const catcher = new THREE.Mesh(new THREE.PlaneGeometry(220, 220), new THREE.ShadowMaterial({ opacity: 0.3 })); catcher.rotation.x = -Math.PI / 2; catcher.position.y = 0.012; catcher.receiveShadow = true; scene.add(catcher);

  // every place lives in a group that grows from its floor, so the opening "start" beat can build the set
  const groups = new Map(); let order = 0;
  function groupFor(id, floorY) {
    const g = new THREE.Group(); g.position.y = floorY; g.userData.order = order++; scene.add(g); groups.set(id, g); return g;
  }
  const addTo = (g, obj) => { obj.position.y -= g.position.y; g.add(obj); return obj; };
  const blob = (g, x, z, w, d, y) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), reg(new THREE.MeshBasicMaterial({ map: shadowT, transparent: true, depthWrite: false, color: "#000" }), "shadowBlob", "shadow"));
    m.rotation.x = -Math.PI / 2; m.position.set(x, y + 0.01, z); return g ? addTo(g, m) : (scene.add(m), m);
  };

  // ---- places
  const V3 = {};
  const sorted = [...L.values()].filter((b) => b.kind !== "part").sort((a, b) => (a.kind === "node") - (b.kind === "node") || a.y - b.y);
  for (const b of sorted) {
    const id = b.id, k = P[id].kind, g = groupFor(id, b.y); own = id;
    if (k === "area" || k === "outside") {
      const geo = new THREE.BoxGeometry(b.w, b.h, b.d); geo.translate(b.x, b.y + b.h / 2, b.z);
      const m = addTo(g, mark(new THREE.Mesh(geo, lambert(k === "area" ? "area" : "outside")), id, true)); m.receiveShadow = true;
      addTo(g, edges(geo, k === "area" ? "areaEdge" : "outsideEdge", 0.9));
      blob(g, b.x, b.z + 0.8, b.w * 1.12, b.d * 1.22, b.y - 0.02);
      V3[id] = { body: m };
    } else if (k === "network") {
      const geo = new THREE.BoxGeometry(b.w, b.h, b.d); geo.translate(b.x, b.y + b.h / 2, b.z);
      const vol = addTo(g, mark(new THREE.Mesh(geo, basic("net", { side: THREE.BackSide })), id));
      addTo(g, edges(geo, "netEdge", 0.7));
      const fl = new THREE.Mesh(new THREE.PlaneGeometry(b.w, b.d), basic("net")); fl.rotation.x = -Math.PI / 2; fl.position.set(b.x, b.y + 0.03, b.z); addTo(g, fl);
      V3[id] = { body: vol };
    } else if (k === "node") {
      const isTower = id === focusNode && parts.length;
      const shape = isTower ? "box" : shapeOf(id), resident = Object.entries(A).find(([, a]) => a.place === id), rc = resident && resident[1].color ? resident[1].color : "#94a3b8";
      const geo = isTower ? new THREE.BoxGeometry(b.w, b.h, b.d).translate(b.x, b.y + b.h / 2, b.z) : shapeGeo(shape, b);
      const body = addTo(g, mark(new THREE.Mesh(geo, isTower ? basic("shell", { side: THREE.DoubleSide }) : tinted(rc)), id, !isTower)); body.castShadow = !isTower && b.y < 4; // a place that floats (outside the lab) casts none
      addTo(g, edges(geo, isTower ? "netEdge" : "nodeEdge", isTower ? 0.95 : 0.8));
      blob(g, b.x, b.z, b.w * 1.9, b.d * 1.9, b.y);
      if (!isTower) { // a coloured plate on top (or on the front of a box): the colour of the actor who lives here
        const top = b.y + (shape === "tower" ? b.h * 1.25 : b.h);
        const s = shape === "box" ? new THREE.Mesh(new THREE.PlaneGeometry(b.w * 0.7, b.h * 0.26), reg(new THREE.MeshBasicMaterial({ color: rc }), "plate"))
          : new THREE.Mesh(new THREE.RingGeometry(Math.min(b.w, b.d) * (shape === "tower" ? 0.14 : 0.3), Math.min(b.w, b.d) * (shape === "tower" ? 0.26 : 0.44), 32), reg(new THREE.MeshBasicMaterial({ color: rc }), "plate"));
        if (shape === "box") s.position.set(b.x, b.y + b.h * 0.6, b.z + b.d / 2 + 0.02); else { s.rotation.x = -Math.PI / 2; s.position.set(b.x, top + 0.02, b.z); }
        addTo(g, s);
        const glowS = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: rc, transparent: true, depthWrite: false, opacity: 0.35 })); glowS.scale.set(b.w * 3.4, b.w * 3.4, 1); glowS.position.set(b.x, b.y + 0.4, b.z); glowS.userData.owner = id; addTo(g, glowS); glows.push(glowS);
      }
      const hi = edges(new THREE.BoxGeometry(b.w + 0.3, b.h + 0.3, b.d + 0.3), "lit", 0); hi.position.set(b.x, b.y + b.h / 2, b.z); addTo(g, hi);
      V3[id] = { body, hi, tower: !!isTower };
    }
  }
  const fb = L.get(focusNode), fg = groups.get(focusNode);
  for (const pid of parts) {
    own = pid;
    const b = L.get(pid), geo = new THREE.BoxGeometry(b.w, b.h, b.d);
    const body = mark(new THREE.Mesh(geo, reg(new THREE.MeshLambertMaterial({ color: "#fff", transparent: true, opacity: 0.92 }), "part")), pid);
    body.position.set(b.x, b.y, b.z); body.castShadow = true; addTo(fg, body);
    const e = edges(geo, "partEdge", 0.9); e.position.set(b.x, b.y, b.z); addTo(fg, e);
    const hiMat = new THREE.MeshBasicMaterial({ color: "#fff", transparent: true, opacity: 0, depthWrite: false });
    const hi = new THREE.Mesh(new THREE.BoxGeometry(b.w + 0.14, b.h + 0.14, b.d + 0.14), hiMat); hi.position.set(b.x, b.y, b.z); addTo(fg, hi);
    V3[pid] = { body, hiMat };
  }
  own = null;

  // ---- actors: solid orbs with a contact shadow. They never move on their own.
  const orbs = {};
  for (const [aid, pos] of layout.actors) {
    const c = new THREE.Color(A[aid].color || "#64748b");
    const mat = new THREE.MeshLambertMaterial({ color: c.clone(), emissive: c.clone(), emissiveIntensity: 0.3 });
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.5, 28, 20), mat); m.position.set(pos.x, pos.y, pos.z); scene.add(m);
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: c, transparent: true, depthWrite: false, opacity: 0.4 })); halo.scale.set(3.6, 3.6, 1); halo.position.copy(m.position); scene.add(halo);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.9, 0.07, 8, 40), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0, depthWrite: false })); ring.position.copy(m.position); scene.add(ring);
    const pulse = new THREE.Mesh(new THREE.TorusGeometry(0.9, 0.05, 8, 40), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0, depthWrite: false })); pulse.position.copy(m.position); scene.add(pulse);
    orbs[aid] = { m, mat, halo, ring, pulse, base: c, pos: V(pos.x, pos.y, pos.z), place: pos.place };
  }

  // ---- story props
  // scope fence: amber posts and rails around the focus node; a faint wall, never stripes over the subject
  const fence = new THREE.Group(); scene.add(fence);
  let fenceFill = null, fenceLines = null;
  if (fb && key.scope) {
    const fw = fb.w + 2.4, fd = fb.d + 2.4, fh = Math.max(3.5, fb.h + 1.2);
    fenceFill = reg(new THREE.MeshBasicMaterial({ color: "#fff", transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false }), "fence");
    const wall = new THREE.Mesh(new THREE.BoxGeometry(fw, fh, fd, 1, 1, 1).translate(0, fh / 2, 0), fenceFill); fence.add(wall);
    fenceLines = lineM("fence", 0);
    const pts = [];
    for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) pts.push(V((x * fw) / 2, 0, (z * fd) / 2), V((x * fw) / 2, fh, (z * fd) / 2));
    for (const y of [0.04, fh]) {
      const c = [V(-fw / 2, y, -fd / 2), V(fw / 2, y, -fd / 2), V(fw / 2, y, fd / 2), V(-fw / 2, y, fd / 2)];
      for (let i = 0; i < 4; i++) pts.push(c[i], c[(i + 1) % 4]);
    }
    fence.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pts), fenceLines));
    fence.position.set(fb.x, fb.y, fb.z);
  }

  // the target tower: a soft halo on the floor and a pale beam, so the eye finds it at once (the path inside lights up later)
  const towerHalo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, transparent: true, depthWrite: false, opacity: 0.5 }));
  const towerBeam = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 1, 20, 1, true), new THREE.MeshBasicMaterial({ color: "#fff", map: fadeTex(), transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }));
  if (fb) { towerHalo.scale.set(fb.w * 5.2, fb.w * 5.2, 1); towerHalo.position.set(fb.x, fb.y + 0.3, fb.z); towerBeam.position.set(fb.x, fb.y + fb.h + 5, fb.z); towerBeam.scale.set(fb.w * 0.8, 10, fb.w * 0.8); scene.add(towerHalo, towerBeam); }

  // packet: the message of the current beat, a bright bead on an arc that leaves a ribbon behind it
  const ARC = 48, RAD = 6;
  const packet = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, transparent: true, depthWrite: false })); packet.scale.set(1.8, 1.8, 1); scene.add(packet);
  const core = new THREE.Mesh(new THREE.SphereGeometry(0.24, 16, 12), new THREE.MeshBasicMaterial({ color: "#fff" })); scene.add(core);
  const trailMat = new THREE.MeshBasicMaterial({ color: "#fff", transparent: true, opacity: 0.85, depthWrite: false });
  let trail = new THREE.Mesh(new THREE.BufferGeometry(), trailMat); scene.add(trail); let trailKey = "";
  const ping = new THREE.Mesh(new THREE.RingGeometry(0.85, 1.0, 48), new THREE.MeshBasicMaterial({ color: "#fff", transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false })); ping.rotation.x = -Math.PI / 2; scene.add(ping);

  // comet: soft beads that follow the packet, so a message reads as a streak even at 1440 wide
  const COMET = 9;
  const comet = Array.from({ length: COMET }, () => { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, transparent: true, depthWrite: false })); sp.visible = false; scene.add(sp); return sp; });
  // proof burst: sparks thrown out of the finding, 1.5 s, once
  const BN = 36, bpos = new Float32Array(BN * 3), bdir = Array.from({ length: BN }, (_, k) => { const a = (k * 2.399963) % (Math.PI * 2), e = 0.35 + ((k * 0.61803) % 1) * 1.1, sp = 5 + ((k * 0.7548) % 1) * 9; return V(Math.cos(a) * Math.cos(e) * sp, Math.sin(e) * sp * 0.9, Math.sin(a) * Math.cos(e) * sp); });
  const bgeo = new THREE.BufferGeometry(); bgeo.setAttribute("position", new THREE.BufferAttribute(bpos, 3));
  const burst = new THREE.Points(bgeo, new THREE.PointsMaterial({ map: glow, size: 1.6, sizeAttenuation: true, transparent: true, depthWrite: false, opacity: 0, color: "#fff" })); burst.frustumCulled = false; scene.add(burst);
  // spotlight: a soft pool of the acting colour on the floor under the place this beat is about
  const pool = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: glow, transparent: true, depthWrite: false, opacity: 0 }));
  pool.rotation.x = -Math.PI / 2; scene.add(pool);

  // the test cube (prepare / try)
  const cubeG = new THREE.BoxGeometry(0.75, 0.75, 0.75);
  const cube = new THREE.Mesh(cubeG, new THREE.MeshLambertMaterial({ color: "#fff", emissive: "#fff", emissiveIntensity: 0.35 })); scene.add(cube);
  const cubeE = new THREE.LineSegments(new THREE.EdgesGeometry(cubeG), new THREE.LineBasicMaterial({ color: "#111" })); cube.add(cubeE);
  const cubeGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, transparent: true, depthWrite: false })); cubeGlow.scale.set(2.6, 2.6, 1); scene.add(cubeGlow);

  // signature props: one ring, a beacon; the shield for the "what if fixed" replay; ghost reach shells
  const sigRing = new THREE.Mesh(new THREE.RingGeometry(0.9, 1.0, 72), reg(new THREE.MeshBasicMaterial({ color: "#fff", transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false }), "find")); sigRing.rotation.x = -Math.PI / 2; scene.add(sigRing);
  const beacon = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 1, 16, 1, true), reg(new THREE.MeshBasicMaterial({ color: "#fff", map: fadeTex(), transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }), "find")); scene.add(beacon);
  const shield = new THREE.Group(); scene.add(shield);
  const shieldMat = reg(new THREE.MeshBasicMaterial({ color: "#fff", transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false }), "fix");
  const shieldEdge = lineM("fix", 0);
  if (fb) { const sg = new THREE.BoxGeometry(fb.w + 0.8, 0.1, fb.d + 0.8); shield.add(new THREE.Mesh(sg, shieldMat)); shield.add(new THREE.LineSegments(new THREE.EdgesGeometry(sg), shieldEdge)); }
  const reach = (story.impact && story.impact.reach) || [];
  const parent = fb && model.parentOf(focusNode) && L.get(model.parentOf(focusNode));
  const ghosts = reach.slice(0, 2).map((_, k) => {
    const g = new THREE.Group();
    const fill = reg(new THREE.MeshBasicMaterial({ color: "#fff", transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }), "find");
    const line = reg(new THREE.LineDashedMaterial({ color: "#fff", transparent: true, opacity: 0, dashSize: 0.06, gapSize: 0.045 }), "find"); // dashed: what it could reach
    const box = new THREE.BoxGeometry(1, 1, 1);
    const dashes = new THREE.LineSegments(new THREE.EdgesGeometry(box), line); dashes.computeLineDistances();
    g.add(new THREE.Mesh(box, fill), dashes);
    let s = (fb ? fb.w : 4) + 1.6 + k * 1.6, sh = (fb ? fb.h : 4) + 0.6 + k * 0.6;
    if (parent && parent.kind === "network") { s = Math.min(s, Math.min(parent.w, parent.d) - 0.4); sh = Math.min(sh, parent.h - 0.2); } // the reach stops at the wall
    g.scale.set(s, sh, s); g.position.set(fb ? fb.x : 0, (fb ? fb.y : 0) + sh / 2, fb ? fb.z : 0); scene.add(g);
    g.userData = { fill, line }; return g;
  });
  // links between places (depth 2): lifted arcs
  function anchor(id) { const b = L.get(id); if (!b) return V(0, 0, 0); const tp = topOf(b); return b.kind === "node" ? V(tp.x, tp.y, tp.z) : V(b.x, b.y + Math.max(b.h, 0.5), b.z); }
  const linkObjs = (story.links || []).filter((l) => L.has(l.a) && L.has(l.b)).map((l) => {
    const a = anchor(l.a), b = anchor(l.b), mid = a.clone().lerp(b, 0.5); mid.y += 1.5 + a.distanceTo(b) * 0.14;
    const curve = new THREE.QuadraticBezierCurve3(a, mid, b);
    const mat = l.blocked ? reg(new THREE.MeshBasicMaterial({ color: "#fff", transparent: true, opacity: 0, depthWrite: false }), "find") : reg(new THREE.MeshBasicMaterial({ color: "#fff", transparent: true, opacity: 0, depthWrite: false }), "link");
    const line = new THREE.Mesh(new THREE.TubeGeometry(curve, 40, 0.07, 5, false), mat); scene.add(line);
    return { l, line, mat, curve, mid: curve.getPoint(0.5) };
  });
  // wires: the same links seen from the story view, thin and quiet; they draw in at the start and a spark runs along each open one
  const wires = linkObjs.map((o) => {
    const mat = new THREE.MeshBasicMaterial({ color: "#fff", transparent: true, opacity: 0, depthWrite: false });
    const mesh = new THREE.Mesh(new THREE.TubeGeometry(o.curve, 40, 0.045, 5, false), mat); scene.add(mesh);
    return { l: o.l, curve: o.curve, mat, mesh };
  });
  const sparks = wires.map((w) => { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, transparent: true, depthWrite: false })); sp.scale.set(1.1, 1.1, 1); sp.visible = false; scene.add(sp); return sp; });
  const actorPos = (aid) => (orbs[aid] ? orbs[aid].pos.clone() : null);
  const placePos = (pid) => { const b = L.get(pid); if (!b) return null; if (b.kind === "part") return V(b.x, b.y, b.z + b.d / 2); return anchor(pid); };
  const pathIdx = (pid) => path.indexOf(pid);

  // ---- the moment kit (blocks/story/moment.mjs). Everything here is drawn from momentAt(story, t) and pulsesAt(story, t) only,
  // so a seek and a play look the same. The player already slows the clock and holds the freeze; fp is its freeze progress.
  const SEG = 120, RADIAL = 6, ISO_SKIP = new Set(["lit", "find", "fix", "link", "shadowBlob"]);
  const causeMat = new THREE.MeshBasicMaterial({ color: "#fff", transparent: true, opacity: 0.9, depthWrite: false });
  const effMat = new THREE.MeshBasicMaterial({ color: "#fff", transparent: true, opacity: 0.9, depthWrite: false });
  const causeTube = new THREE.Mesh(new THREE.BufferGeometry(), causeMat), effTube = new THREE.Mesh(new THREE.BufferGeometry(), effMat);
  causeTube.visible = effTube.visible = false; causeTube.frustumCulled = effTube.frustumCulled = false; scene.add(causeTube, effTube);
  const mkTok = () => {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, transparent: true, depthWrite: false })); sp.scale.set(2.8, 2.8, 1); sp.visible = false; scene.add(sp);
    const co = new THREE.Mesh(new THREE.SphereGeometry(0.3, 16, 12), new THREE.MeshBasicMaterial({ color: "#fff" })); co.visible = false; scene.add(co);
    return { sp, co };
  };
  const causeTok = mkTok(), effTok = mkTok();
  const hotBox = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: "#fff", transparent: true, opacity: 0, depthWrite: false })); hotBox.visible = false; scene.add(hotBox);
  const hotGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, transparent: true, depthWrite: false, opacity: 0 })); hotGlow.visible = false; scene.add(hotGlow);
  const rigs = new Map(); let rigIndex = -1; // one rig per moment: the cause path, its two ribbons, the focus
  // the wall: the network that holds the target's node. It glows in the aftermath.
  const nodeOf = (id) => { for (let x = id; x; x = model.parentOf(x)) if (P[x] && P[x].kind === "node") return x; return null; };
  const wallId = (id) => { const n = nodeOf(id); for (let x = n && model.parentOf(n); x; x = model.parentOf(x)) if (P[x] && P[x].kind === "network") return x; return null; };
  const wallMesh = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: "#fff", transparent: true, opacity: 0, depthWrite: false, side: THREE.BackSide })); wallMesh.visible = false; scene.add(wallMesh);
  // the wall's frame: 12 thin green posts and rails, so the wall that held reads on a light scene too (the fill alone is faint)
  const wallFrame = new THREE.Group(); wallFrame.visible = false; scene.add(wallFrame);
  const wallEdgeMat = new THREE.MeshBasicMaterial({ color: "#fff", transparent: true, opacity: 0, depthWrite: false });
  const wallEdges = Array.from({ length: 12 }, () => { const m = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), wallEdgeMat); wallFrame.add(m); return m; });
  let wallPt = null; // the front top edge of the wall while it glows: the lens words "Stops here" sit on it
  // the blast radius: a dashed ring on the ground around the target (what the cause reached), inside the wall
  const blast = new THREE.Group(); blast.visible = false; scene.add(blast);
  const blastMat = new THREE.MeshBasicMaterial({ color: "#fff", transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide });
  const blastFillMat = new THREE.MeshBasicMaterial({ color: "#fff", transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide });
  const BD = 28; for (let i = 0; i < BD; i++) blast.add(new THREE.Mesh(new THREE.RingGeometry(0.9, 1.0, 6, 1, i * (Math.PI * 2 / BD), Math.PI * 2 / BD * 0.6), blastMat));
  blast.add(new THREE.Mesh(new THREE.CircleGeometry(0.9, 48), blastFillMat));
  // real events (pulsesAt) in the quiet stretches: a small bead along its link
  const PULSES = 6;
  const pulseSp = Array.from({ length: PULSES }, () => { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, transparent: true, depthWrite: false })); sp.scale.set(1.2, 1.2, 1); sp.visible = false; scene.add(sp); return sp; });

  // ---- camera direction. Shots are pure functions of the beat (and the depth); moves ease over at most 1.2 s.
  const bb = layout.bounds, cx = (bb.min[0] + bb.max[0]) / 2, cz = (bb.min[2] + bb.max[2]) / 2;
  const span = Math.max(bb.max[0] - bb.min[0], (bb.max[2] - bb.min[2]) * 1.3, 24);
  sun.position.set(cx - span * 0.45, span * 0.9, cz + span * 0.55); sun.target.position.set(cx, 0, cz); scene.add(sun.target);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.04;
  Object.assign(sun.shadow.camera, { left: -span, right: span, top: span, bottom: -span, near: 1, far: span * 3 }); sun.shadow.camera.updateProjectionMatrix();
  const wide = { x: cx, y: 1, z: cz + 1, dist: span * 1.08, az: -0.42, el: 0.6, fov: 40 };
  // the failing items (model.fleet, from the climax moment's `items`): a row of small server towers in front of the focus tower, each with a short beam into it.
  // The failing ones turn red at the impact and green again, one by one, at the rescue. A story that only says "four of ten user requests" gets the older row of request dots.
  // The kit counts the red ones down (itemsAt: one fewer at a time, 0 from ITEMS.fixedBy of the rescue reveal). A tower is fully green at the moment the count drops past it,
  // after a FLEET_FADE s turn, so when the counter reads 0 the last tower is green and the title may show. A story without `items` (prose count only) keeps the old steps.
  const FLEET_G0 = 0.5, FLEET_STEP = 0.5, FLEET_FADE = 0.25;
  const fleet = model.fleet && fb ? (() => {
    const { n, bad, kind } = model.fleet, server = kind === "server", gap = server ? 1.3 : 1.1, r = server ? 0.4 : 0.42, h = server ? 0.9 : 1.3, z0 = fb.z + fb.d / 2 + 1.7, x0 = fb.x - (n - 1) * gap / 2;
    const g = new THREE.Group(); g.position.y = fb.y; scene.add(g);
    const geo = server ? new THREE.BoxGeometry(0.8, 1.8, 0.8) : new THREE.SphereGeometry(r, 24, 16), bgeo = new THREE.BoxGeometry(0.12, 0.12, 1.1);
    const slatGeo = new THREE.BoxGeometry(0.58, 0.07, 0.03), ledGeo = new THREE.SphereGeometry(0.1, 12, 8);
    const badIdx = Array.from({ length: bad }, (_, k) => Math.floor((k + 0.5) * n / bad));
    const towers = Array.from({ length: n }, (_, j) => {
      const mat = new THREE.MeshLambertMaterial({ color: "#cdd6e2" }), m = new THREE.Mesh(geo, mat);
      m.position.set(x0 + j * gap, h, z0); m.castShadow = m.receiveShadow = true; g.add(m);
      let led = null;
      if (server) { // a rack-like tower: three slots on the front and one status light on top, so it reads as a server and not as a ball
        for (const y of [-0.45, -0.1, 0.25]) { const sl = new THREE.Mesh(slatGeo, new THREE.MeshBasicMaterial({ color: "#2d3644" })); sl.position.set(0, y, 0.41); m.add(sl); }
        led = new THREE.Mesh(ledGeo, new THREE.MeshBasicMaterial({ color: "#fff" })); led.position.set(0.22, 0.72, 0.4); m.add(led);
      }
      const e = new THREE.Mesh(bgeo, new THREE.MeshBasicMaterial({ color: "#2d3644", transparent: true, opacity: 0.8 })); e.position.set(m.position.x, h, z0 - r - 0.55); g.add(e); // the beam into the tower
      return { m, mat, e, led, x: m.position.x, bad: badIdx.indexOf(j) }; // bad: its turn in the rollback, or -1
    });
    const xl = x0 - 0.9, xr = x0 + (n - 1) * gap + 0.9;
    return { g, towers, x: fb.x, y: fb.y + h, z: z0, span: (n - 1) * gap + 2 * r, bad, n, label: model.fleet.label, kind, top: fb.y + h * 2, pLabel: V(fb.x, fb.y + 0.15, z0 + 1.2), pCount: V(xr + 0.3, fb.y + h * 2 + 0.2, z0) };
  })() : null;
  const greenAt = fleet && key.rescue ? (() => { // story time each failing tower is fully green: when the kit's count first drops to bad-1-k
    const r0 = key.rescue.t, end = r0 + RESCUE.impact + RESCUE.reveal, counted = !!itemsAt(story, r0), out = [];
    for (let k = 0; k < fleet.bad; k++) {
      let tt = r0 + FLEET_G0 + k * FLEET_STEP + FLEET_FADE;
      if (counted) { tt = end; for (let x = r0; x <= end + 1e-9; x += 0.01) if (itemsAt(story, x).failing <= fleet.bad - 1 - k) { tt = +x.toFixed(2); break; } }
      out.push(tt);
    }
    return out;
  })() : [];
  const fleetDoneAt = () => (greenAt.length ? greenAt[greenAt.length - 1] : Infinity);
  // how many failing items are still red at story time t: the kit's itemsAt when the story counts them, else the same steps by hand
  const failingAt = (t, bt) => {
    if (!fleet) return 0;
    const it = itemsAt(story, t); if (it) return it.failing;
    if (t < bt) return 0;
    if (!key.rescue || t < key.rescue.t) return fleet.bad;
    return greenAt.filter((g) => t < g).length;
  };
  // requests that flow along the path in a held aftermath: small dots, a pure function of t
  const FLOW = 14;
  const flowDots = fleet ? Array.from({ length: FLOW }, () => { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, transparent: true, depthWrite: false })); sp.scale.set(0.8, 0.8, 1); sp.visible = false; scene.add(sp); return sp; }) : [];
  const fcol = new THREE.Color(), fcol2 = new THREE.Color();
  const crane = { ...wide, dist: span * 1.5, el: 0.95, az: -0.85 };
  const towerShot = fb ? { x: fb.x, y: fb.y + fb.h * 0.45, z: fb.z, dist: Math.max(18, fb.h * 2.6), az: -0.35, el: 0.3, fov: 40 } : wide;
  const shots = beats.map((b, i) => shotFor(b, i));
  function shotFor(b, i) {
    if (b.type === "start" && i === 0) return wide;
    if (b === key.done) return { ...wide, x: wide.x + span * 0.2, az: -0.32, el: 0.62, dist: span * 1.15 }; // the set sits left of the end card
    const pts = [actorPos(b.from), actorPos(b.to), b.place ? placePos(b.place) : null].filter(Boolean);
    if (!pts.length) return wide;
    const c = pts.reduce((a, p) => a.add(p), V(0, 0, 0)).multiplyScalar(1 / pts.length);
    let spread = 0; for (const p of pts) for (const q of pts) spread = Math.max(spread, p.distanceTo(q));
    return { x: c.x, y: Math.max(1, c.y - 1.5), z: c.z, dist: Math.min(span * 1.1, Math.max(24, spread * 1.3 + 12)), az: -0.5 + ((i % 3) - 1) * 0.14, el: 0.52, fov: 40 };
  }
  const blendShot = (a, b, k) => ({ x: lerp(a.x, b.x, k), y: lerp(a.y, b.y, k), z: lerp(a.z, b.z, k), dist: Math.exp(lerp(Math.log(a.dist), Math.log(b.dist), k)), az: lerp(a.az, b.az, k), el: lerp(a.el, b.el, k), fov: lerp(a.fov, b.fov, k) });
  function applyShot(s) {
    camera.fov = s.fov; camera.position.set(s.x + Math.sin(s.az) * Math.cos(s.el) * s.dist, s.y + Math.sin(s.el) * s.dist, s.z + Math.cos(s.az) * Math.cos(s.el) * s.dist);
    camera.lookAt(s.x, s.y, s.z); camera.updateProjectionMatrix();
  }
  // the rig of a moment: the real path the cause travels (actor -> places in order), its two ribbons (there and back), the focus
  function arcs(pts) {
    const cp = new THREE.CurvePath();
    for (let i = 0; i + 1 < pts.length; i++) { const a = pts[i], b = pts[i + 1], mid = a.clone().lerp(b, 0.5); mid.y += Math.min(3, 0.6 + a.distanceTo(b) * 0.12); cp.add(new THREE.QuadraticBezierCurve3(a, mid, b)); }
    return cp;
  }
  function rigFor(mo) {
    let r = rigs.get(mo.index); if (r) return r;
    const pts = []; const a0 = actorPos(mo.actor); if (a0) pts.push(a0);
    for (const id of mo.path) { const p = placePos(id); if (p && (!pts.length || pts[pts.length - 1].distanceTo(p) > 0.6)) pts.push(p); }
    const tgt = placePos(mo.target) || anchor(focusNode);
    if (pts.length < 2) pts.push(tgt.clone().add(V(0, 0.2, 0)));
    const cp = arcs(pts), back = arcs([...pts].reverse());
    const cum = cp.getCurveLengths(), total = cum[cum.length - 1], frac = [0, ...cum.map((c) => c / total)];
    const places = new Set();
    for (const id of [mo.target, ...mo.path]) { places.add(id); for (let x = model.parentOf(id); x; x = model.parentOf(x)) { if (P[x] && P[x].kind === "node") places.add(x); } }
    for (const id of [...places]) if (P[id] && P[id].kind === "part") for (const q of parts) places.add(q); // the tower stays whole
    const actors = new Set([mo.actor]); for (const [aid, o] of Object.entries(orbs)) if (places.has(o.place)) actors.add(aid);
    let spread = 0; for (const p of pts) for (const q of pts) spread = Math.max(spread, p.distanceTo(q));
    const c = pts.reduce((m, p) => m.add(p), V(0, 0, 0)).multiplyScalar(1 / pts.length);
    const tb = L.get(nodeOf(mo.target) || mo.target) || fb, tbox = L.get(mo.target);
    const toward = { x: tgt.x, y: tgt.y + (P[mo.target] && P[mo.target].kind === "part" ? 0.8 : 0.4), z: tgt.z };
    const pathShot = { x: c.x, y: Math.max(1, c.y - 1), z: c.z, dist: Math.min(span * 1.15, Math.max(24, spread * 1.25 + 12)), az: -0.5, el: 0.5, fov: 38 };
    let targetShot = { ...toward, dist: Math.max(17, (tb ? tb.h : 4) * 2.1 + 6), az: -0.4, el: 0.3, fov: 32 };
    if (fleet && mo.type === "climax") { const ft = fleet.towers.find((o) => o.bad === 1) || fleet.towers[0]; targetShot = { x: ft.x, y: fleet.y + 0.6, z: fleet.z, dist: 17, az: -0.3, el: 0.3, fov: 32 }; } // push in on one red tower
    else if (fleet && key.rescue && mo.beat === key.rescue) targetShot = { x: fleet.x, y: fleet.y, z: fleet.z, dist: (fleet.span * 0.95 + 5) / 1.3, az: -0.3, el: 0.34, fov: 34 }; // the whole row, to watch them turn green
    r = { index: mo.index, pts, cp, back, frac, places, actors, pathShot, targetShot, tbox, tgt, wall: wallId(mo.target), tone: mo.beat.finding || mo.beat.result === "fail" || mo.beat.severity ? "bad" : "good", effGeo: null, causeGeo: null };
    r.causeGeo = new THREE.TubeGeometry(cp, SEG, 0.13, RADIAL, false); r.effGeo = new THREE.TubeGeometry(back, SEG, 0.16, RADIAL, false);
    rigs.set(mo.index, r); return r;
  }
  // the moment camera, a pure function of the phase: a slow push-in on the cause, a punch-in at the impact, back to the path for the
  // reveal, then a pull-out to the whole set. Calm: a cut, no zoom.
  function momentCam(mo, r, calm, fp) {
    const ts = r.targetShot, ps = r.pathShot, p = mo.p;
    if (mo.type === "found" || mo.type === "rescue") return calm ? { ...ts, dist: ts.dist * 1.3 } : { ...ts, dist: ts.dist * 1.3, fov: 34 };
    if (calm) return mo.phase === "anticipation" ? null : mo.phase === "aftermath" ? wide : ts;
    if (mo.phase === "anticipation") { const s = blendShot(ps, ts, ease((p - 0.3) / 0.7)); s.dist *= 1 - 0.06 * p; return s; }
    if (mo.phase === "impact") { const s = { ...ts }; s.dist *= 0.94 - 0.05 * (fp == null ? 1 : out3(fp)); return s; }
    if (mo.phase === "reveal") { const s = blendShot({ ...ts, dist: ts.dist * 0.89 }, ps, ease(p)); return s; }
    return blendShot(ps, wide, ease(p / 0.45)); // reaches the whole set (the wall that held in view) early and holds it; update() keeps holding it past the end of the zone
  }
  // depth changes the shot: 2 = the whole set (connections), 3 and 4 = the focus tower (parts, the fix)
  let depthShot = { from: null, to: null, at: 0 }, lastShot = null, animating = false;

  const controls = new OrbitControls(camera, canvas); controls.enabled = false; controls.enableDamping = false; controls.maxPolarAngle = Math.PI * 0.48;
  let explore = false, pal = PALETTE.light, themeName = "light";

  function setTheme(name) {
    themeName = name; pal = PALETTE[name];
    scene.background = null; scene.fog = new THREE.Fog(pal.bg, span * 2.6, span * 6); catcher.material.opacity = pal.realShadow;
    hemi.intensity = pal.hemi; sun.intensity = pal.sun; hemi.groundColor.set(pal.hemiGround);
    for (const [m, role, kind] of roles) {
      if (kind === "shadow") { m.opacity = pal.shadow; continue; }
      if (kind === "tint") { m.color.set(pal.node).lerp(new THREE.Color(m.userData.tint), pal.tint); continue; }
      if (role === "net") { m.color.set(pal.net); m.opacity = pal.netFill; continue; }
      if (role === "shell") { m.color.set(pal.shell); m.opacity = pal.shellFill; continue; }
      if (pal[role] !== undefined) m.color.set(pal[role]);
    }
    for (const o of Object.values(orbs)) {
      const c = o.base.clone().lerp(new THREE.Color("#000"), pal.actorDark);
      o.dark = c; o.mat.color.copy(c); o.mat.emissive.copy(c); o.halo.material.color.copy(o.base); o.halo.material.blending = pal.glowBlend; o.halo.material.needsUpdate = true;
    }
    for (const gs of glows) { gs.material.blending = pal.glowBlend; gs.material.opacity = 0.35 * pal.glow; gs.material.needsUpdate = true; }
    for (const s of [packet, cubeGlow, towerHalo, hotGlow, causeTok.sp, effTok.sp, ...pulseSp, ...comet, ...sparks]) { s.material.blending = pal.glowBlend; s.material.needsUpdate = true; }
    cubeE.material.color.set(name === "light" ? "#1f2937" : "#ffffff");
    towerHalo.material.color.set(pal.net); towerBeam.material.color.set(pal.net); burst.material.color.set(pal.find); burst.material.blending = pal.glowBlend; burst.material.needsUpdate = true;
    for (const w of wires) w.mat.color.set(w.l.blocked ? pal.find : pal.wire);
    for (const [m] of roles) if (m.color) m.userData.base = m.color.clone();
    isoKey = "";
  }
  // colour isolation: every material that is not in the focus drains to its own grey (same brightness, so no flash), the focus keeps its colour
  let isoKey = "";
  const greyOf = (c, out) => { const l = 0.3 * c.r + 0.59 * c.g + 0.11 * c.b; return out.setRGB(l, l, l); };
  const tmpGrey = new THREE.Color();
  function applyIso(r, g) {
    const k = (r ? r.index : -1) + ":" + g.toFixed(3);
    if (k === isoKey) return; isoKey = k;
    for (const [m, role, kind] of roles) {
      const base = m.userData.base; if (!base || kind === "shadow" || ISO_SKIP.has(role)) continue;
      if (g <= 0 || (r && r.places.has(m.userData.owner))) m.color.copy(base); else m.color.copy(base).lerp(greyOf(base, tmpGrey), g);
    }
    for (const gs of glows) gs.material.opacity = 0.35 * pal.glow * (g > 0 && !(r && r.places.has(gs.userData.owner)) ? 1 - 0.9 * g : 1);
    for (const [aid, o] of Object.entries(orbs)) {
      const inF = g <= 0 || (r && r.actors.has(aid)), c = o.dark || o.base;
      if (inF) { o.mat.color.copy(c); o.mat.emissive.copy(c); } else { const gr = greyOf(c, tmpGrey).clone(); o.mat.color.copy(c).lerp(gr, g); o.mat.emissive.copy(o.mat.color); }
    }
  }

  // the moment, drawn: the cause token travels the real path (anticipation), the target turns hot (impact), the effect travels back
  // to the actor (reveal), the wall that held glows (aftermath). In quiet stretches each real request is one small pulse on its link.
  const pulseTmp = new THREE.Vector3(), boxC = new THREE.Color();
  function momentVisuals(mo, r, calm, fp, hot, iso) {
    causeTube.visible = effTube.visible = causeTok.sp.visible = causeTok.co.visible = effTok.sp.visible = effTok.co.visible = hotBox.visible = hotGlow.visible = wallMesh.visible = wallFrame.visible = blast.visible = false; wallPt = null;
    applyIso(mo ? r : null, mo ? iso : 0);
    pulseSp.forEach((sp) => { sp.visible = false; });
    if (mo && r) {
      const ph = mo.phase, p = mo.p, k = mo.k, climax = mo.type === "climax", actCol = actorCol(mo.actor).d;
      boxC.set(hot);
      const tok = (T, u, col) => {
        const q = (T === causeTok ? r.cp : r.back).getPointAt(clamp01(u)); T.sp.position.copy(q); T.co.position.copy(q); T.sp.material.color.set(col); T.co.material.color.set(themeName === "light" ? col : "#ffffff");
        T.sp.material.opacity = 0.95; T.sp.visible = T.co.visible = true;
      };
      if (mo.type === "rescue") { // the good news: a green token runs the same path, then green rings; never a flash
        const run = ph === "impact" ? (calm ? 1 : ease(p)) : 1, fade = ph === "impact" ? 1 : k;
        causeTube.geometry = r.causeGeo; causeMat.color.set(hot); causeMat.opacity = 0.9 * fade;
        causeTube.geometry.setDrawRange(0, Math.max(6, Math.floor(run * SEG) * RADIAL * 6)); causeTube.visible = true;
        if (ph === "impact" && !calm) tok(causeTok, run, hot);
      }
      if (climax && (ph === "anticipation" || ph === "impact" || ph === "reveal" || ph === "aftermath")) {
        const u = ph === "anticipation" ? (calm ? 1 : ease(p)) : 1;
        causeTube.geometry = r.causeGeo; causeMat.color.set(hot); causeMat.opacity = (ph === "aftermath" ? 0.9 * (1 - p) : 0.9) * (ph === "anticipation" ? Math.min(1, 0.3 + k) : 1);
        causeTube.geometry.setDrawRange(0, Math.max(6, Math.floor(u * SEG) * RADIAL * 6)); causeTube.visible = true;
        if (ph === "anticipation") tok(causeTok, u, hot);
      }
      if (mo.effect && mo.type !== "rescue" && (ph === "reveal" || ph === "aftermath")) {
        const u = ph === "reveal" ? (calm ? 1 : ease(p)) : 1;
        effTube.geometry = r.effGeo; effMat.color.copy(actCol); effMat.opacity = ph === "aftermath" ? 0.85 * (1 - p) : 0.85;
        effTube.geometry.setDrawRange(0, Math.max(6, Math.floor(u * SEG) * RADIAL * 6)); effTube.visible = true;
        if (ph === "reveal" && !calm) tok(effTok, u, actCol);
      }
      // the target turns hot at the impact and stays so to the end of the aftermath
      if (r.tbox && (ph === "impact" || ph === "reveal" || ph === "aftermath")) {
        const f = mo.type === "rescue" ? (ph === "impact" ? ease(p) : k) :  ph === "impact" ? (fp == null ? 1 : out3(fp)) : 1, a = (ph === "aftermath" ? 1 - 0.5 * p : 1) * f * (mo.tail ? k : 1);
        const b = r.tbox; hotBox.position.set(b.x, b.y + b.h / 2, b.z); hotBox.scale.set(b.w * 1.05, b.h * 1.08, b.d * 1.05);
        hotBox.material.color.copy(boxC); hotBox.material.opacity = (themeName === "light" ? 0.5 : 0.45) * a; hotBox.visible = true;
        hotGlow.position.copy(hotBox.position); hotGlow.scale.setScalar(Math.max(b.w, b.d) * 2.6); hotGlow.material.color.copy(boxC); hotGlow.material.opacity = 0.55 * a; hotGlow.visible = true;
      }
      // the blast radius: from the impact on, a dashed ring spreads on the ground around the target and stays through the aftermath
      if (r.tbox && (ph === "impact" || ph === "reveal" || ph === "aftermath")) {
        const b = r.tbox, wbx = r.wall && L.get(r.wall), a = mo.type === "rescue" ? 0.7 * (ph === "impact" ? ease(p) : k) : ph === "impact" ? (fp == null ? 1 : out3(fp)) * 0.5 : ph === "reveal" ? 0.5 + 0.5 * p : 1;
        let R = Math.max(b.w, b.d) * 1.15 + 2; if (wbx) R = Math.min(R, Math.min(b.x - (wbx.x - wbx.w / 2), wbx.x + wbx.w / 2 - b.x, b.z - (wbx.z - wbx.d / 2), wbx.z + wbx.d / 2 - b.z) - 0.4); // it never crosses the wall: capped by the target's distance to each edge
        const grow = calm ? 1 : 0.55 + 0.45 * out3(ph === "aftermath" ? 1 : ph === "reveal" ? p : 0);
        blast.position.set(b.x, b.y + 0.12, b.z); blast.scale.setScalar(Math.max(1, R * grow)); blast.rotation.set(-Math.PI / 2, 0, calm ? 0 : (ph === "reveal" ? p : 1 + p) * 0.9);
        blastMat.color.copy(boxC); blastMat.opacity = 0.95 * a * (ph === "aftermath" ? k : 1);
        blastFillMat.color.copy(boxC); blastFillMat.opacity = (themeName === "light" ? 0.2 : 0.16) * a * (ph === "aftermath" ? k : 1);
        blast.visible = true;
      }
      // the wall that held: the network around the target glows green in the aftermath, with a bright frame
      const wb = r.wall && L.get(r.wall);
      if (wb && ph === "aftermath" && story.impact && story.impact.limit) { // only a story that says where the cause stopped (impact.limit) gets the wall
        const wk = calm ? 1 : clamp01(p / 0.25) * k;
        wallMesh.position.set(wb.x, wb.y + wb.h / 2, wb.z); wallMesh.scale.set(wb.w, wb.h, wb.d); wallMesh.material.color.set(pal.fix);
        wallMesh.material.opacity = (themeName === "light" ? 0.34 : 0.3) * wk; wallMesh.visible = true;
        const th = 0.2, cy = wb.y + wb.h / 2; let n = 0;
        for (const sy of [-1, 1]) for (const sz of [-1, 1]) { const e = wallEdges[n++]; e.position.set(wb.x, cy + sy * wb.h / 2, wb.z + sz * wb.d / 2); e.scale.set(wb.w, th, th); }
        for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const e = wallEdges[n++]; e.position.set(wb.x + sx * wb.w / 2, cy, wb.z + sz * wb.d / 2); e.scale.set(th, wb.h, th); }
        for (const sx of [-1, 1]) for (const sy of [-1, 1]) { const e = wallEdges[n++]; e.position.set(wb.x + sx * wb.w / 2, cy + sy * wb.h / 2, wb.z); e.scale.set(th, th, wb.d); }
        wallEdgeMat.color.set(pal.fix); wallEdgeMat.opacity = 0.95 * wk; wallFrame.visible = true;
        wallPt = V(wb.x, wb.y + wb.h, wb.z + wb.d / 2);
      }
    }
    // held means calm, not frozen: once the last server is green, requests flow green along the path (a pure function of t) and fade with the tail
    for (const sp of flowDots) sp.visible = false;
    if (mo && r && fleet && mo.type === "rescue" && !calm && curT >= fleetDoneAt()) {
      const fs = curT - fleetDoneAt(), ramp = clamp01(fs / 0.8) * mo.k;
      flowDots.forEach((sp, j) => { const u = (fs * 0.3 + j / FLOW) % 1, q = r.cp.getPointAt(u); sp.position.copy(q); sp.material.color.set(pal.fix); sp.material.opacity = 0.9 * Math.sin(Math.PI * u) * ramp; sp.visible = ramp > 0.02; });
    }
    // dead zone: one pulse per real request event, on the link it travelled
    if (!explore) {
      const ps = view_pulses(); let n = 0;
      for (const e of ps) {
        const a = actorPos(e.from), b = e.place && !orbs[e.to] ? placePos(e.place) : actorPos(e.to);
        if (!a || !b || n >= PULSES) continue;
        const u = calm ? 0.5 : e.p, sp = pulseSp[n++]; pulseTmp.copy(a).lerp(b, u); pulseTmp.y += Math.sin(u * Math.PI) * (1.2 + a.distanceTo(b) * 0.1);
        sp.position.copy(pulseTmp); sp.material.color.copy(actorCol(e.from || e.to).d); sp.material.opacity = 0.9 * Math.sin(Math.PI * Math.min(1, 0.1 + u * 0.9)); sp.visible = true;
      }
    }
  }
  let curT = 0, pulseList = [], lastMo = null, lastTail = 0, lastIso = 0, isoWall = 0, isoNow = 0, isoPending = false, smoothShot = null, smoothWall = 0;
  const ISO_WALL = 0.4; // seconds on the wall for a full colour fade
  const view_pulses = () => pulseList;

  function setExplore(on) {
    explore = on; controls.enabled = on;
    if (on) { const look = new THREE.Vector3(); camera.getWorldDirection(look); controls.target.copy(camera.position.clone().add(look.multiplyScalar(camera.position.length() * 0.6))); controls.update(); }
  }

  let W = 1, H = 1;
  function resize(w, h, offset = 0, offY = 0) {
    W = w; H = h;
    renderer.setSize(w, h, false); camera.aspect = w / h;
    if (bloomCanvas) { bloomCanvas.width = Math.max(1, Math.round(w / 4)); bloomCanvas.height = Math.max(1, Math.round(h / 4)); }
    if (offset || offY) camera.setViewOffset(w, h, offset / 2, offY, w, h); else camera.clearViewOffset();
    camera.updateProjectionMatrix();
  }

  // ---- the frame at time t
  const actorCol = (aid) => { const c = new THREE.Color(A[aid] && A[aid].color ? A[aid].color : "#64748b"); return { c, d: c.clone().lerp(new THREE.Color("#000"), pal.actorDark) }; };
  function update(t, view, wall = 0) {
    const { calm, depth, fixOn, selected } = view;
    const c = model.at(t), b = c.beat, i = c.i, rs = c.rs;
    const clock = Math.max(0, model.since(beats[0], t)); // seconds of film at 1x since the start: one smooth clock for the things that keep moving
    const since = (k) => model.since(k, t);
    const done = (k) => k && t >= k.t;
    const sc = since(key.cleanup), sf = since(key.finding);

    // opening: at the first "start" beat the set builds itself, place by place
    const opening = beats[0] && beats[0].type === "start" && i === 0 && !calm, building = opening && rs < 1.9;
    const back = (x) => { x = clamp01(x); const c1 = 2.2; return 1 + (c1 + 1) * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2); }; // a small overshoot: things land, they do not fade in
    for (const [id, g] of groups) {
      const k = opening ? out3((rs - 0.04 - g.userData.order * 0.12) / 0.5) : 1;
      g.scale.y = Math.max(0.001, k); g.visible = k > 0.002;
    }
    for (const o of Object.values(orbs)) {
      const g = groups.get(o.place), k = opening ? back((rs - 0.3 - (g ? g.userData.order : 0) * 0.12) / 0.6) : 1;
      o.m.scale.setScalar(Math.max(0.001, k)); o.halo.visible = k > 0.5; o.m.visible = k > 0.002;
    }

    // moment kit: what is on right now (a viewer's depth, the explore camera and the "what if" replay show the plain story)
    // the tail: the climax's zone ends 2.5 s after its beat. The result stays on a held wide shot for TAIL_HOLD s, then eases away over TAIL_FADE s (calm: a cut after the hold). Never a jump to the first camera.
    const bt = key.moment ? key.moment.t : -1, tEnd = bt + 2.5, TAIL_HOLD = 1.6, TAIL_FADE = calm ? 0 : 3;
    let mo = !explore && depth === 1 && !fixOn ? momentAt(story, t) : null, tailK = 0;
    const rt = key.rescue ? key.rescue.t : -1, rEnd = rt + RESCUE.impact + RESCUE.reveal, R_HOLD = Math.max(3.6, fleetDoneAt() - (rt + RESCUE.impact + RESCUE.reveal) + 3.2), R_FADE = calm ? 0 : 1.4; // the rescue's green stays through its own tail, then fades
    if (mo && mo.type === "climax" && mo.phase === "aftermath") mo = { ...mo, k: 1 };
    else if (mo && mo.type === "rescue" && fleet) mo = { ...mo, k: 1 }; // with a row to watch, the rescue does not fade at the zone's end: the tail below holds it
    else if (!mo && bt >= 0 && !explore && depth === 1 && !fixOn && t > tEnd && t < tEnd + TAIL_HOLD + TAIL_FADE) {
      tailK = TAIL_FADE ? 1 - ease(clamp01((t - tEnd - TAIL_HOLD) / TAIL_FADE)) : 1;
      mo = { ...momentAt(story, tEnd), phase: "aftermath", p: 1, k: tailK, tail: true };
    } else if (!mo && rt >= 0 && fleet && !explore && depth === 1 && !fixOn && t > rEnd && t < rEnd + R_HOLD + R_FADE) {
      const base = momentAt(story, rEnd - 0.01); // the last moment of the reveal: every server green, the title on
      if (base && base.beat === key.rescue) { tailK = R_FADE ? 1 - ease(clamp01((t - rEnd - R_HOLD) / R_FADE)) : 1; mo = { ...base, phase: "reveal", p: 1, k: tailK, tail: true }; }
    }
    // a found moment is at full strength at its impact (the kit); the lens eases it in over 0.6 s, so the camera and the grey-out never snap in one frame (WCAG 2.3.1: no large, fast luminance step)
    if (mo && mo.type === "found" && !calm) mo = { ...mo, k: mo.k * ease(clamp01((t - mo.beat.t) / 0.6)) };
    lastTail = tailK;
    // the rescue never cuts: the camera eases to the row of servers in 2 s, holds it, pushes in once as the last tower turns green (when the title appears),
    // then pulls out to the end. It has its own weight, never the zone edge. Fast-forward shrinks the move to 1/speed (WCAG 2.3.1).
    const rescueMo = key.rescue && fleet && !explore && depth === 1 && !fixOn ? momentAt(story, key.rescue.t) : null, dn = fleetDoneAt();
    // while the rescue owns the camera it keeps it even at weight 0: no snap to the moment's own shot when the pull-out ends
    const rescueOwn = !!rescueMo && (!mo || mo.type === "rescue");
    const rescueW = rescueOwn ? ease(clamp01((t - (rt - 1)) / 4.4)) * (1 - ease(clamp01((t - (dn + 1.4)) / 2.6))) : 0, rescuePush = ease(clamp01((t - (dn - 0.4)) / 2.2));
    const rig = mo ? rigFor(mo) : null; lastMo = mo;
    const climax = !!mo && mo.type === "climax", mp = mo ? mo.phase : "", fp = view.freezeP == null ? null : view.freezeP;
    const hot = rig && !mo.hot ? pal.lit : rig && rig.tone === "bad" ? pal.find : pal.fix; // mo.hot (the kit): no red or green before the impact, the scene stays neutral
    // colour isolation: a fade never takes less than ISO_WALL seconds on the wall, at any speed (WCAG 2.3.1: no fast large-area change). Paused, a seek lands at once.
    const isoTo = !mo || mo.type === "rescue" ? 0 : (climax ? 1 : 0.55) * mo.k;
    let iso = isoTo;
    if (view.playing && !calm && isoWall > 0 && wall > isoWall) { const step = Math.min(0.25, (wall - isoWall) / 1000) / ISO_WALL; iso = isoNow + Math.max(-step, Math.min(step, isoTo - isoNow)); }
    isoWall = wall; isoNow = iso; lastIso = iso;
    isoPending = Math.abs(iso - isoTo) > 1e-4;

    // the request dots: the bad ones turn red at the impact and green one by one at the rescue (a pure function of t)
    if (fleet) {
      const rt = key.rescue ? key.rescue.t : Infinity, redK = bt < 0 || t < bt ? 0 : t > bt ? 1 : fp == null ? 1 : out3(fp); // red from the impact on (it fades in over the 0.3 s freeze)
      fleet.g.scale.y = opening ? Math.max(0.001, out3((rs - 1.2) / 0.6)) : 1;
      for (const o of fleet.towers) {
        const r = o.bad >= 0 ? redK : 0, gk = o.bad >= 0 && t >= rt ? clamp01((t - (greenAt[o.bad] - FLEET_FADE)) / FLEET_FADE) : 0; // one by one inside the rescue reveal
        o.mat.color.set(pal.fleet).lerp(fcol.set(pal.find), r).lerp(fcol2.set(pal.fix), gk);
        o.mat.emissive.copy(o.mat.color).multiplyScalar(0.28 * Math.max(r, gk));
        o.e.material.color.set(pal.fleetEdge).lerp(o.mat.color, Math.max(r, gk));
        if (o.led) o.led.material.color.set("#9aa5b4").lerp(o.mat.color, Math.max(r, gk)); // the status light: grey, red, green
      }
    }

    // camera
    if (!explore) {
      let s = i < 0 ? wide : shots[i];
      // a beat begins where the one before it ended: its slow push-in and its quiet-stretch drift toward this shot are carried over, not dropped (a snap of 6 to 11% of the distance at every beat would swing the screen's brightness)
      const pushOf = (sh, hold, pk) => { const lg = clamp01((hold - 4) / 8); return { ...sh, dist: sh.dist * (1 - (0.06 + 0.05 * lg) * pk), az: sh.az + (0.045 + 0.07 * lg) * pk }; };
      let prev = crane;
      if (i > 0) {
        const pb = beats[i - 1], hp = Math.max(2, model.at(pb.t + 1e-6).real), pd = pb === key.moment ? tEnd + TAIL_HOLD + TAIL_FADE : pb === key.rescue && fleet ? rEnd + R_HOLD + R_FADE : -Infinity;
        const dw = !calm && hp > 3 ? 0.55 * ease((hp - 3) / Math.max(2, hp - 3)) * ease(clamp01((b.t - pd) / 1.5)) : 0;
        prev = calm ? shots[i - 1] : blendShot(pushOf(shots[i - 1], hp, pb === key.done ? 0 : 1), shots[i], dw);
      }
      const moveT = i === 0 ? Math.max(3.2, c.real) : 2; // a beat's move takes 2 s, so a pan through the scene never swings the screen's brightness quickly // the crane keeps moving for the whole first beat
      // the rescue beat keeps the previous shot while the rescue camera has the screen (one move, not two on top of each other), and takes its own shot as that camera lets go
      let shot = calm ? s : blendShot(prev, s, ease(rs / moveT) * (b === key.rescue && rescueOwn ? 1 - rescueW : 1));
      // a slow push-in over every beat, so the picture is never still while the story holds (not on the end card)
      if (!calm && i >= 0 && b !== key.done) { const hold = Math.max(2, c.real); shot = pushOf(shot, hold, clamp01(rs / hold)); } // a long hold (up to 12 s) drifts about twice as far, so a quiet stretch still moves
      // and the camera breathes: a slow sway (about 1.7 degrees, a 7 s swing) on top, never in calm; the moment's camera takes over smoothly (it blends by mo.k)
      if (!calm && i >= 0 && b !== key.done) { const sw = 1 - Math.min(1, rescueW); shot = { ...shot, az: shot.az + sw * (0.03 * Math.sin(clock * 0.9) + 0.014 * Math.sin(clock * 1.7 + 1)), dist: shot.dist * (1 + sw * 0.012 * Math.sin(clock * 0.6)) }; } // no sway while the rescue camera has the shot: its own move is the only one
      // the last seconds before the climax: the camera starts to lean toward it (an 8% push and a small turn at a steady pace, ending at the anticipation's start)
      if (!calm && bt >= 0 && t < bt) { const pre = clamp01((t - (bt - 6)) / 5.5); shot = { ...shot, dist: shot.dist * (1 - 0.08 * pre), az: shot.az + 0.07 * pre }; }
      // quiet stretch: when nothing real has happened for 3 s, the camera drifts to the next actor to speak (the next beat's shot)
      // (after a climax or a rescue it starts only once that moment's tail has ended, and eases in over 1.5 s: no snap to the next shot when the tail's weight reaches 0)
      const tailDone = b === key.moment ? tEnd + TAIL_HOLD + TAIL_FADE : b === key.rescue && fleet ? rEnd + R_HOLD + R_FADE : -Infinity;
      if (!calm && !mo && i >= 0 && i + 1 < beats.length && rs > 3 && !pulsesAt(story, t).length) shot = blendShot(shot, shots[i + 1], 0.55 * ease((rs - 3) / Math.max(2, c.real - 3)) * ease(clamp01((t - tailDone) / 1.5)));
      if (rescueOwn && !calm) { const rc = momentCam(rescueMo, rigFor(rescueMo), false, null); rc.dist *= 1 - 0.09 * rescuePush; shot = blendShot(shot, rc, rescueW / (view.playing && view.speed > 1 ? view.speed : 1)); }
      else if (mo) { const cam = momentCam(mo, rig, calm, fp); if (cam) shot = blendShot(shot, cam, calm ? 1 : mo.k); }
      // held means calm, not frozen: in the climax's aftermath and its tail the camera drifts about 2% of its distance per second (not in calm), and eases away with the tail
      if (!calm && fleet && mo && mo.type === "climax" && (mp === "aftermath" || mo.tail)) { const ds = Math.min(8, Math.max(0, t - (bt + MOMENT.after * MOMENT.slow))) * mo.k; shot = { ...shot, dist: shot.dist * (1 - 0.02 * ds), az: shot.az + 0.012 * ds }; }
      // depth framing: a viewer action, eased over 0.6 s of wall time from whatever was on screen
      const want = depth >= 3 ? towerShot : depth === 2 ? wide : null;
      if (want !== depthShot.to) depthShot = { from: lastShot, to: want, at: wall };
      const dk = calm ? 1 : ease((wall - depthShot.at) / 600);
      if (want) shot = depthShot.from && dk < 1 ? blendShot(depthShot.from, want, dk) : want;
      else if (depthShot.from && dk < 1) shot = blendShot(depthShot.from, shot, dk);
      animating = dk < 1;
      // fast-forward (2x-8x): the camera follows the film through a wall-clock low-pass, so a quick sweep never reads as a flash (WCAG 2.3.1). Paused, it lands at once.
      if (view.playing && view.speed > 1 && !calm && smoothShot && wall > smoothWall) shot = blendShot(smoothShot, shot, 1 - Math.exp(-Math.min(0.25, (wall - smoothWall) / 1000) / (0.12 * view.speed)));
      smoothShot = shot; smoothWall = wall;
      lastShot = shot;
      applyShot(shot);
    } else controls.update();

    // places: highlight the place this beat names, or the one the viewer picked
    for (const [id, v] of Object.entries(V3)) {
      if (!v.hi) continue;
      const on = b.place === id || (b.place && model.parentOf(b.place) === id && !v.tower);
      const sel = selected === id && !on;
      v.hi.material.opacity = on ? 0.95 : sel ? 0.7 : 0;
      v.hi.material.color.set(sel ? pal.netEdge : pal.lit);
    }
    // the tower turns to glass at depth 3 and after the proof
    const glass = depth >= 3 || (sf >= 0 && sc < 0);
    if (V3[focusNode] && V3[focusNode].tower) V3[focusNode].body.material.opacity = pal.shellFill * (glass ? 0.4 : 1);

    // cube: built at "prepare", sent at "try", climbs the path; with the fix on it stops at the gate
    const cubeFrom = key.prepare || key.tryBeat;
    const sp = since(cubeFrom), st = since(key.tryBeat);
    const gate = fixOn && model.fix ? pathIdx(model.fix.gate) : -1;
    let climb = -1, cubeVis = 0;
    if (cubeFrom && sp >= 0 && fb) {
      const start = (actorPos(cubeFrom.actor) || anchor(focusNode)).add(V(0, 1.2, 0));
      const entrance = V(fb.x, fb.y + 0.7, fb.z + fb.d / 2 + 1.6);
      let pos = start.clone(); cubeVis = calm ? 1 : out3(sp / 0.6);
      if (st >= 0) {
        const u = calm ? 1 : ease(st / 1.2), mid = start.clone().lerp(entrance, 0.5); mid.y += 4;
        pos = new THREE.QuadraticBezierCurve3(start, mid, entrance).getPoint(u);
        const tryTo = Math.max(0, pathIdx(key.tryBeat.place));
        let target = tryTo * (calm ? 1 : clamp01((st - 1.2) / (0.45 * (tryTo + 1))));
        if (key.finding && sf >= 0) target = lerp(tryTo, Math.max(tryTo, pathIdx(key.finding.place)), calm ? 1 : clamp01(sf / 0.5));
        if (gate >= 0) target = Math.min(target, gate);
        if (st >= 1.2 || calm) { climb = target; pos = V(fb.x, fb.y + 0.7 + climb * 1.05, fb.z + fb.d / 2 + 0.1); }
      }
      if (sc >= 0) cubeVis *= 1 - clamp01(sc / 1.5);
      cube.position.copy(pos); cubeGlow.position.copy(pos);
    }
    cube.visible = cubeGlow.visible = cubeVis > 0.01;
    cube.scale.setScalar(Math.max(0.01, cubeVis));
    const found = key.finding && sf >= 0 && gate < 0;
    const held = gate >= 0 && sf >= 0;
    const cubeCol = found ? pal.find : held ? pal.fix : pal.lit;
    cube.material.color.set(cubeCol); cube.material.emissive.set(cubeCol); cubeGlow.material.color.set(cubeCol); cubeGlow.material.opacity = 0.6 * cubeVis;

    // parts: slabs light up as the cube passes; after the proof the path is red (or green at the gate, with the fix)
    parts.forEach((pid) => {
      const v = V3[pid]; if (!v) return;
      let o = 0, col = pal.lit;
      const pi = path.indexOf(pid);
      if (pi >= 0 && climb >= pi - 0.01) {
        o = 0.75; col = found ? pal.find : pal.lit; if (climax && rig) col = hot; // the path glows in the moment's colour
        if (b === key.finding && !calm && found) o = 0.4 + 0.45 * clamp01((rs - 0.15 - pi * 0.22) / 0.2);
        if (held && pid === model.fix.gate) col = pal.fix;
      }
      if (opening) { const k = (rs - 0.9 - parts.indexOf(pid) * 0.22) / 0.35, fade = 1 - clamp01((rs - 2.4 - parts.indexOf(pid) * 0.1) / 0.7); if (k > 0) { o = Math.max(o, 0.55 * clamp01(k) * fade); col = pal.net; } } // the target powers up, slab by slab
      if (b.place === pid) o = Math.max(o, 0.85);
      if (selected === pid && o < 0.5) { o = 0.55; col = pal.netEdge; }
      if (sc >= 0) o *= 1 - clamp01(sc / 1.5);
      v.hiMat.opacity = o * (themeName === "light" ? 0.85 : 0.6); v.hiMat.color.set(col);
      v.body.material.opacity = glass ? 0.95 : 0.7;
    });

    // shield: the fix closes the path at the gate part (in the "what if" replay; previewed at depth 4)
    if (model.fix && fb) {
      const gi = pathIdx(model.fix.gate), gb = L.get(model.fix.gate);
      const replay = fixOn && st >= 0 && sc < 0 ? (calm ? 1 : out3((st - 1.2 - 0.45 * gi) / 0.35)) : 0;
      const op = Math.max(replay, depth >= 4 ? 0.6 : 0);
      shield.position.set(fb.x, gb ? gb.y + gb.h / 2 + 0.17 : fb.y + 2, fb.z);
      shieldMat.opacity = 0.35 * op; shieldEdge.opacity = op; shield.visible = op > 0.01;
    } else shield.visible = false;

    // fence: rises at the "scope" beat, dissolves at "cleanup"
    if (fenceFill) {
      const ss = since(key.scope);
      let k = ss < 0 ? 0 : calm ? 1 : out3(ss / 1.0);
      if (sc >= 0) k *= 1 - clamp01(sc / 1.5);
      fence.scale.y = Math.max(0.001, k); fenceFill.opacity = 0.035 * k; fenceLines.opacity = 0.7 * k; fence.visible = k > 0.001;
    }

    // packet: the message of this beat travels from the sender to the receiver (or the place it reads)
    const from = actorPos(b.from), to = b.place && (b.type === "look" || b.type === "probe" || b.type === "try") ? placePos(b.place) : actorPos(b.to);
    const { c: ac, d: acDark } = actorCol(b.actor);
    packet.visible = core.visible = trail.visible = false; ping.material.opacity = 0; for (const sp of comet) sp.visible = false;
    if (from && to && from.distanceTo(to) > 0.5 && b !== key.finding && !building && !mo) {
      const mid = from.clone().lerp(to, 0.5); mid.y += 2.5 + from.distanceTo(to) * 0.2;
      const curve = new THREE.QuadraticBezierCurve3(from, mid, to);
      if (trailKey !== b.id) { trail.geometry.dispose(); trail.geometry = new THREE.TubeGeometry(curve, ARC, 0.15, RAD, false); trailKey = b.id; }
      const u = calm ? 1 : out3(rs / 1.1);
      trail.geometry.setDrawRange(0, Math.max(6, Math.floor(u * ARC) * RAD * 6));
      trailMat.color.copy(acDark); trailMat.opacity = 0.9; trail.visible = true;
      if (u < 1 && !calm) comet.forEach((sp, n) => { const un = u - (n + 1) * 0.04; if (un <= 0) return; sp.position.copy(curve.getPoint(un)); sp.scale.setScalar(1.7 * (1 - n / COMET) + 0.3); sp.material.color.copy(ac); sp.material.opacity = 0.65 * (1 - n / COMET); sp.visible = true; });
      if (u < 1) { const p = curve.getPoint(u); packet.position.copy(p); core.position.copy(p); packet.material.color.copy(ac); packet.material.opacity = 0.95; core.material.color.copy(themeName === "light" ? acDark : new THREE.Color("#fff")); packet.visible = core.visible = true; }
      const pk = calm ? -1 : (rs - 1.1) / 0.6;
      if (pk >= 0 && pk <= 1) { ping.position.set(to.x, to.y - 0.45, to.z); ping.scale.setScalar(1 + pk * 1.8); ping.material.opacity = 0.85 * (1 - pk); ping.material.color.copy(acDark); }
    }
    // spotlight pool under the place the beat is about (or the receiver's place)
    const spotId = b.place ? (P[b.place] && P[b.place].kind === "part" ? model.parentOf(b.place) : b.place) : orbs[b.to] ? orbs[b.to].place : null;
    const sb = spotId && L.get(spotId);
    if (sb && !building && sb.kind !== "area" && !climax) {
      const size = Math.max(sb.w, sb.d) * 1.9 + 3;
      pool.position.set(sb.x, sb.y + 0.03, sb.z); pool.scale.set(size, size, 1);
      pool.material.color.copy(ac); pool.material.blending = pal.glowBlend; pool.material.opacity = (themeName === "light" ? 0.3 : 0.38) * (calm ? 1 : out3(rs / 0.35));
      pool.visible = true;
    } else pool.visible = false;
    // the acting orb wears a ring (one short scale-in when the beat starts, then still)
    for (const [aid, o] of Object.entries(orbs)) {
      const active = aid === b.actor && !building;
      o.ring.material.opacity = active ? 0.95 : 0;
      // the acting orb sends a slow pulse every 1.8 s while its beat runs: the picture breathes with the story, and stops when it stops
      const ph = ((clock - 0.2) % 1.8) / 1.8, pulsing = active && !calm && clock > 0.2 && b !== key.finding && b.type !== "stop";
      o.pulse.material.opacity = pulsing ? 0.55 * (1 - ph) : 0; o.pulse.quaternion.copy(camera.quaternion); o.pulse.scale.setScalar(1 + ph * 2.6); o.pulse.material.color.copy(actorCol(aid).d); o.ring.quaternion.copy(camera.quaternion);
      o.ring.material.color.copy(actorCol(aid).d);
      o.ring.scale.setScalar(active && !calm ? 1 + 0.35 * (1 - out3(rs / 0.45)) : 1);
      o.halo.material.opacity = active ? 0.7 : 0.3;
    }
    // stop beats: a red ring stays around the actor that stopped, until cleanup
    for (const s of beats) {
      if (s.type !== "stop" || t < s.t || sc >= 0) continue;
      const o = orbs[s.actor]; if (!o) continue;
      o.ring.material.opacity = 1; o.ring.material.color.set(pal.find); o.ring.scale.setScalar(calm ? 1.35 : 1.35 + 0.5 * (1 - out3(model.since(s, t) / 0.45)));
    }

    // the signature: one red ring and a beacon at the proof; with the fix on, no proof: the shield holds instead
    sigRing.material.opacity = 0; beacon.material.opacity = 0; burst.visible = false;
    // target lock (about 2 s in): the powered-up set sends one ring and a spray of sparks out of the target, once
    const lk = calm || found || sf >= 0 || !fb ? -1 : (clock - 2) / 1.3;
    if (lk >= 0 && lk <= 1) {
      sigRing.material.color.set(pal.lit); sigRing.position.set(fb.x, fb.y + 0.2, fb.z); sigRing.scale.setScalar(2.4 + lk * 16); sigRing.material.opacity = 0.9 * (1 - lk);
      burst.material.color.set(pal.lit);
      const e = 1 - Math.pow(1 - lk, 2.2);
      for (let n = 0; n < BN; n++) { const d = bdir[n]; bpos[n * 3] = fb.x + d.x * 0.7 * e; bpos[n * 3 + 1] = fb.y + fb.h * 0.5 + d.y * 0.7 * e - 4 * lk * lk; bpos[n * 3 + 2] = fb.z + d.z * 0.7 * e; }
      bgeo.attributes.position.needsUpdate = true; burst.material.opacity = 0.9 * (1 - lk); burst.visible = true;
    }
    if (found && fb) {
      sigRing.material.color.set(pal.find); burst.material.color.set(pal.find);
      const p = placePos(key.finding.place || focusNode) || anchor(focusNode);
      const rk = calm ? -1 : (sf - 0.3) / 1.2;
      if (rk >= 0 && rk <= 1) { sigRing.position.set(fb.x, p.y, fb.z); sigRing.scale.setScalar(2.4 + rk * 13); sigRing.material.opacity = 0.95 * (1 - rk); }
      const ek = calm ? -1 : (sf - 0.1) / 1.5; // sparks thrown out of the finding
      if (ek >= 0 && ek <= 1) {
        for (let n = 0; n < BN; n++) { const d = bdir[n], e = 1 - Math.pow(1 - ek, 2.2); bpos[n * 3] = fb.x + d.x * e; bpos[n * 3 + 1] = p.y + d.y * e - 6 * ek * ek; bpos[n * 3 + 2] = fb.z + d.z * e; }
        bgeo.attributes.position.needsUpdate = true; burst.material.opacity = 0.95 * (1 - ek); burst.visible = true;
      }
      const bk = calm ? 1 : out3((sf - 0.8) / 0.8), bh = 14 * bk;
      if (bk > 0 && sc < 0) { beacon.scale.set(1, Math.max(0.01, bh), 1); beacon.position.set(fb.x, fb.y + fb.h + bh / 2, fb.z); beacon.material.opacity = 0.85; }
    }
    // ghosts: the typical reach of this kind of bug, NOT tested; they appear after the proof and stop at the network wall
    ghosts.forEach((g, k) => {
      const gk = !found ? 0 : climax && mp !== "aftermath" ? 0 : climax ? (calm ? 1 : clamp01((mo.p * 2 - k * 0.25) / 0.6)) : (calm ? 1 : clamp01((sf - 1.6 - k * 0.25) / 0.6));
      const o = (sc >= 0 ? 0 : gk) * (depth >= 3 ? 1 : 0.55);
      g.userData.line.opacity = 0.55 * o; g.userData.fill.opacity = 0.022 * o; g.visible = o > 0.01;
    });
    for (const o of linkObjs) o.mat.opacity = depth === 2 ? 0.8 : 0;
    // wires: draw in during the first beat, then stay as quiet lines; a spark runs along each open link (not in calm, not at depth 3 and 4)
    wires.forEach((w, k) => {
      const drawn = opening ? out3((rs - 0.9 - k * 0.22) / 0.9) : 1, show = depth <= 2 && sc < 0.5 ? 1 : 0, calmer = found || b === key.finding ? 0.4 : 1;
      w.mat.opacity = (opening ? 0.7 : 0.3) * calmer * show * (drawn > 0 ? 1 : 0) * (pal === PALETTE.light ? 1 : 1.3) * (1 - 0.8 * iso);
      w.mesh.geometry.setDrawRange(0, Math.max(0, Math.floor(drawn * 40)) * 30); w.mesh.visible = drawn > 0 && show > 0;
      const sp = sparks[k], on = !calm && show && drawn >= 1 && !w.l.blocked && !building && calmer === 1 && iso < 0.2;
      sp.visible = !!on;
      if (on) { const u = (clock * 0.22 + k * 0.37) % 1; sp.position.copy(w.curve.getPoint(u)); sp.material.color.set(pal.wire); sp.material.opacity = 0.9 * Math.sin(u * Math.PI); }
    });
    // the target tower: a halo and a beam from the first second
    if (fb) {
      const grow = opening ? out3((rs - 0.7) / 0.9) : 1, quiet = sf >= 0 && sc < 0 ? 0.5 : 1;
      towerHalo.material.opacity = (themeName === "light" ? 0.24 : 0.6) * grow * quiet; towerHalo.visible = grow > 0.01 && depth < 3;
      towerBeam.material.opacity = pal.tower * grow * quiet * (calm ? 1 : 0.8 + 0.2 * Math.sin(clock * 1.6) + (lk >= 0 && lk <= 1 ? 1.2 * Math.sin(lk * Math.PI) : 0)); towerBeam.visible = grow > 0.01 && depth < 3 && !found;
    }

    pulseList = depth === 1 && !fixOn ? pulsesAt(story, t) : []; curT = t;
    momentVisuals(mo, rig, calm, fp, hot, iso);
    renderer.render(scene, camera);
    if (bctx) { bctx.clearRect(0, 0, bloomCanvas.width, bloomCanvas.height); bctx.drawImage(canvas, 0, 0, bloomCanvas.width, bloomCanvas.height); }
    return animating || isoPending;
  }

  // ---- screen anchors for DOM labels (CSS pixels of the canvas); "hidden" when a solid box stands in front
  const tmp = new THREE.Vector3(), ray = new THREE.Raycaster();
  function project(v) { tmp.copy(v).project(camera); return { x: (tmp.x * 0.5 + 0.5) * W, y: (-tmp.y * 0.5 + 0.5) * H, z: tmp.z }; }
  function occluded(id, v) {
    const dir = v.clone().sub(camera.position), dist = dir.length(); dir.normalize();
    ray.set(camera.position, dir); ray.far = dist - 0.4;
    const hit = ray.intersectObjects(solids, false).find((h) => h.object.visible && h.object.userData.place !== id && !isAncestor(h.object.userData.place, id));
    return !!hit;
  }
  const isAncestor = (a, id) => { for (let p = model.parentOf(id); p; p = model.parentOf(p)) if (p === a) return true; return false; };
  function anchors() {
    const out = [];
    for (const b of L.values()) {
      const k = P[b.id].kind;
      if (k === "part") { const v = V(b.x + b.w / 2, b.y, b.z + b.d / 2); out.push({ id: b.id, kind: k, at: project(v) }); continue; }
      const g = groups.get(b.id), building = g && g.scale.y < 0.9;
      if (k === "node") { const v = anchor(b.id); out.push({ id: b.id, kind: k, at: project(v), hidden: building || occluded(b.id, v) }); }
      else out.push({ id: b.id, kind: k, at: project(V(b.x - b.w / 2 + 0.6, b.y + Math.max(b.h, 0.5), b.z + b.d / 2)), hidden: building });
    }
    for (const [aid, o] of Object.entries(orbs)) if (o.m.visible) out.push({ id: "actor:" + aid, kind: "actor", aid, at: project(o.pos.clone().add(camera.up.clone().multiplyScalar(1.2))) }); // the robot wears its own name
    if (fleet) out.push({ id: "fleet:label", kind: "fleet", at: project(fleet.pLabel), hidden: fleet.g.scale.y < 0.9 });
    for (const o of linkObjs) out.push({ id: "link:" + o.l.a + ":" + o.l.b, kind: "link", link: o.l, at: project(o.mid) });
    ghosts.forEach((g, k) => out.push({ id: "reach:" + k, kind: "reach", k, at: project(V(g.position.x + g.scale.x / 2, g.position.y + g.scale.y / 2, g.position.z + g.scale.z / 2)) }));
    return out;
  }
  function pick(x, y) {
    ray.setFromCamera({ x: (x / W) * 2 - 1, y: -(y / H) * 2 + 1 }, camera); ray.far = Infinity;
    const hit = ray.intersectObjects(pickables, false).find((h) => h.object.visible);
    return hit ? hit.object.userData.place : null;
  }
  function orbBoxes() {
    const out = [];
    for (const o of Object.values(orbs)) {
      if (!o.m.visible) continue;
      const c = project(o.pos), e = project(o.pos.clone().add(camera.up.clone().multiplyScalar(0.95)));
      const r = Math.max(8, Math.hypot(e.x - c.x, e.y - c.y));
      if (c.z < 1) out.push({ x: c.x - r, y: c.y - r, w: 2 * r, h: 2 * r });
    }
    return out;
  }
  return { update, resize, setTheme, wallPoint() { return wallPt ? project(wallPt) : null; }, get tail() { return lastTail; }, get fleet() { return fleet ? { total: fleet.n, bad: fleet.bad, label: fleet.label, kind: fleet.kind, doneAt: fleetDoneAt() } : null; }, failing(t) { return failingAt(t, key.moment ? key.moment.t : Infinity); }, get moment() { return lastMo; }, get iso() { return lastIso; }, setExplore, anchors, pick, orbBoxes, get explore() { return explore; } };
}
