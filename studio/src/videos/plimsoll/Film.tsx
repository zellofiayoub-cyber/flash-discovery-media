// EP13 "Plimsoll" - CHARACTER LAYER ONLY (template: wouldhave/Film.tsx): our 3D cartoon characters + moving props (the
// modern hull that sinks to its load line in the hook, the canvas plimsoll shoe, the model ship that sinks in the test
// trough as lead weights drop in, the insurance policy, paint pot + brush, the 1876 Act) on a transparent background,
// each shot with the SAME camera as its Blender plate (shorts/plimsoll/plates/plates.py CAMS), holdouts for the plate's
// foreground (plates.ts), shadow-catcher floor, lights matched to the plate. Owner 12-13 motion rules: eased pose
// changes (sstep), overlapping action, idle life (Pose.life), blinks. Composited by shorts/plimsoll/final/composite.py.
import React, { useMemo } from "react";
import * as THREE from "three";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import { Char3D, blinkAt, Pose, V3, Expr } from "./char3d";
import { talkAt, AUDIO_END } from "./words";
import { PLATES, OS } from "./plates";

export const FPS = 30;
export const PLIM_FRAMES = Math.ceil(AUDIO_END * FPS);
type PlateId = keyof typeof PLATES.cams;
// shot list: [first frame, plate]
export const SHOTS: [number, PlateId][] = [
  [0, "P1"], [100, "D1"], [262, "D2"], [398, "S1"], [540, "J1"], [630, "L1"], [708, "L2"], [822, "C1"], [984, "C2"],
  [1108, "C3"], [1186, "L1"], [1242, "D2"], [1344, "F1"], [1398, "D1"], [1466, "P2"], [1546, "P3"], [1676, "F1"], [1728, "P1"],
];
export const shotAt = (f: number) => { let i = 0; while (i + 1 < SHOTS.length && SHOTS[i + 1][0] <= f) i++; return i; };

const sstep = (x: number) => { const u = Math.max(0, Math.min(1, x)); return u * u * u * (u * (6 * u - 15) + 10); };
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const lerp3 = (a: V3, b: V3, t: number): V3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const std = (c: string, r = 0.6, m = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m });
const shadowAll = (o: THREE.Object3D) => o.traverse((m) => { (m as THREE.Mesh).castShadow = true; });
const kf = (f: number, keys: [number, number][]) => {
  if (f <= keys[0][0]) return keys[0][1];
  for (let i = 0; i + 1 < keys.length; i++) { const [a, va] = keys[i], [b, vb] = keys[i + 1]; if (f < b) return lerp(va, vb, sstep((f - a) / (b - a))); }
  return keys[keys.length - 1][1];
};
/** a settle after an impact: damped bounce, 0 at rest */
const settle = (f: number, f0: number, amp: number) => (f < f0 ? 0 : amp * Math.exp(-(f - f0) / 6) * Math.cos((f - f0) * 0.7));

function canvasTex(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) {
  const c = document.createElement("canvas"); c.width = w; c.height = h; const g = c.getContext("2d")!; draw(g);
  const t = new THREE.CanvasTexture(c); t.anisotropy = 8; t.colorSpace = THREE.SRGBColorSpace; return t;
}
/** the load line mark drawn in white paint on a canvas: centre (cx, cy), px per metre k */
function drawMark(g: CanvasRenderingContext2D, cx: number, cy: number, k: number, col = "#f4f4f0", grid = true) {
  g.strokeStyle = col; g.fillStyle = col; g.lineWidth = 0.045 * k;
  g.beginPath(); g.arc(cx, cy, 0.25 * k, 0, Math.PI * 2); g.stroke();
  g.fillRect(cx - 0.45 * k, cy - 0.0225 * k, 0.9 * k, 0.045 * k);           // line through the disc
  g.fillRect(cx - 0.3 * k, cy - 0.64 * k, 0.6 * k, 0.045 * k);              // deck line above
  g.font = `bold ${0.19 * k}px sans-serif`; g.textAlign = "center"; g.textBaseline = "middle";
  g.fillText("L", cx - 0.36 * k, cy - 0.13 * k); g.fillText("R", cx + 0.36 * k, cy - 0.13 * k);
  if (grid) {
    const gx = cx + 0.98 * k; g.fillRect(gx - 0.02 * k, cy - 0.28 * k, 0.04 * k, 0.56 * k);
    g.font = `bold ${0.075 * k}px sans-serif`;
    ([["TF", -0.22, -1], ["F", -0.14, -1], ["T", -0.07, 1], ["S", 0.0, 1], ["W", 0.07, 1], ["WNA", 0.2, 1]] as [string, number, number][]).forEach(([t, dy, s]) => {
      g.fillRect(s > 0 ? gx : gx - 0.26 * k, cy + dy * k - 0.015 * k, 0.26 * k, 0.03 * k); g.fillText(t, gx + s * 0.38 * k, cy + dy * k - 0.05 * k);
    });
  }
}
/** the modern hull side around the mark: 4 x 4 m painted panel (navy topsides, red bottom below -0.85 m, plate seams,
 * rust streaks, the mark), origin = the disc centre (= the load line) */
function makeHullPanel() {
  const K = 512, S = 2048, cy = 1024;
  const tex = canvasTex(S, S, (g) => {
    g.fillStyle = "#0e2458"; g.fillRect(0, 0, S, S);
    g.fillStyle = "#a3181a"; g.fillRect(0, cy + 0.6 * K, S, S);
    const rnd = (n: number) => { const x = Math.sin(n * 127.1) * 43758.5; return x - Math.floor(x); };
    for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(255,255,255,${0.015 + rnd(i) * 0.03})`; g.fillRect(rnd(i + 3) * S, rnd(i + 7) * S, 30 + rnd(i + 9) * 160, 4 + rnd(i + 11) * 30); }
    g.strokeStyle = "rgba(0,0,0,0.35)"; g.lineWidth = 4;
    for (const y of [-1.7, -0.55, 1.4]) { g.beginPath(); g.moveTo(0, cy + y * K); g.lineTo(S, cy + y * K); g.stroke(); }
    for (const x of [-1.6, 1.45]) { g.beginPath(); g.moveTo(1024 + x * K, 0); g.lineTo(1024 + x * K, S); g.stroke(); }
    for (let i = 0; i < 14; i++) { const x = rnd(i + 40) * S; const grd = g.createLinearGradient(0, cy + 0.65 * K, 0, cy + 1.9 * K); grd.addColorStop(0, "rgba(120,50,20,0.35)"); grd.addColorStop(1, "rgba(120,50,20,0)"); g.fillStyle = grd; g.fillRect(x, cy + 0.65 * K, 6 + rnd(i) * 10, 1.0 * K); }
    drawMark(g, 1024, cy, K);
  });
  const g = new THREE.Group();
  const panel = new THREE.Mesh(new THREE.PlaneGeometry(4, 4), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.42, metalness: 0.15 }));
  g.add(panel);
  const back = new THREE.Mesh(new THREE.BoxGeometry(60, 20, 1), std("#0e2458", 0.45, 0.15)); back.position.set(0, 0, -0.52); g.add(back);
  return g;
}
/** the load line painted on the steamer's funnel (radius 2.0 at (40, *, -6.8)): a curved decal with fresh-paint drips */
function makeFunnelMark() {
  const W = 2048, H = 2048, K = 1152; // canvas = 3.2 x 3.2 m, mark drawn 1.8 x life size so it reads from the quay
  const tex = canvasTex(W, H, (g) => {
    g.clearRect(0, 0, W, H); drawMark(g, W / 2, H / 2, K, "#f6f6f2", false);
    g.fillStyle = "#f6f6f2";
    for (const [x, len] of [[-0.4, 0.3], [-0.12, 0.5], [0.2, 0.25], [0.43, 0.42], [0.05, 0.2]] as [number, number][]) {
      const px = W / 2 + x * K, py = H / 2 + 0.03 * K; g.fillRect(px - 9, py, 18, len * K); g.beginPath(); g.arc(px, py + len * K, 15, 0, Math.PI * 2); g.fill();
    }
  });
  const a = -0.38, len = 3.2 / 2.0;
  const m = new THREE.Mesh(new THREE.CylinderGeometry(2.012, 2.012, 3.2, 64, 1, true, a - len / 2, len), new THREE.MeshStandardMaterial({ map: tex, transparent: true, alphaTest: 0.3, roughness: 0.4 }));
  m.position.set(40, 6.6, -6.8); return m;
}
function makeWater() {
  const nt = canvasTex(512, 512, (g) => {
    g.fillStyle = "rgb(128,128,255)"; g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 900; i++) { const x = (Math.sin(i * 91.7) * 0.5 + 0.5) * 512, y = (Math.sin(i * 37.3) * 0.5 + 0.5) * 512; const r = 6 + (i % 7) * 4;
      const grd = g.createRadialGradient(x, y, 0, x, y, r); grd.addColorStop(0, `rgba(${110 + (i % 40)},${150 - (i % 30)},255,0.5)`); grd.addColorStop(1, "rgba(128,128,255,0)"); g.fillStyle = grd; g.fillRect(x - r, y - r, 2 * r, 2 * r); }
  });
  nt.colorSpace = THREE.NoColorSpace; nt.wrapS = nt.wrapT = THREE.RepeatWrapping; nt.repeat.set(40, 40);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(220, 220), new THREE.MeshStandardMaterial({ color: "#2f8a9c", roughness: 0.08, metalness: 0.1, transparent: true, opacity: 0.8, depthWrite: false, normalMap: nt, normalScale: new THREE.Vector2(0.7, 0.7) }));
  m.rotation.x = -Math.PI / 2;
  const foam = new THREE.Mesh(new THREE.PlaneGeometry(60, 0.05), new THREE.MeshBasicMaterial({ color: "#e8f4f6", transparent: true, opacity: 0.7 }));
  foam.position.set(0, 2.47, 0.003); m.add(foam);
  const deep = new THREE.Mesh(new THREE.PlaneGeometry(220, 220), new THREE.MeshBasicMaterial({ color: "#0f4250" })); deep.position.z = -1.2; m.add(deep);
  return { m, nt };
}
/** a canvas plimsoll: red canvas upper, white rubber sole, the navy BAND (the line) all round, white toe cap, laces */
function makeShoe() {
  const g = new THREE.Group();
  const sole = new THREE.Mesh(new THREE.CapsuleGeometry(0.045, 0.18, 8, 20), std("#f2ede0", 0.5)); sole.rotation.z = Math.PI / 2; sole.scale.set(0.42, 1, 1); sole.position.y = 0.017; g.add(sole);
  const band = new THREE.Mesh(new THREE.CapsuleGeometry(0.046, 0.18, 8, 20), std("#1a2c78", 0.45)); band.rotation.z = Math.PI / 2; band.scale.set(0.1, 1.01, 1.02); band.position.y = 0.036; g.add(band);
  const up = new THREE.Mesh(new THREE.SphereGeometry(0.1, 28, 16, 0, Math.PI * 2, 0, Math.PI / 2), std("#c8302a", 0.85)); up.scale.set(1.25, 0.62, 0.44); up.position.set(0.0, 0.04, 0); g.add(up);
  const toe = new THREE.Mesh(new THREE.SphereGeometry(0.048, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), std("#f2ede0", 0.5)); toe.scale.set(1.0, 0.55, 0.92); toe.position.set(0.11, 0.04, 0); g.add(toe);
  const coll = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.008, 8, 24), std("#f2ede0", 0.6)); coll.rotation.x = Math.PI / 2; coll.scale.set(1.3, 0.85, 1); coll.position.set(-0.05, 0.1, 0); g.add(coll);
  for (let k = 0; k < 4; k++) { const l = new THREE.Mesh(new THREE.CylinderGeometry(0.0035, 0.0035, 0.06, 6), std("#ffffff", 0.6)); l.rotation.x = Math.PI / 2; l.position.set(0.04 - k * 0.022, 0.093 - k * 0.002, 0); g.add(l); }
  shadowAll(g); return g;
}
/** double-ended hull along x, keel at y=0 */
function hullGeo(L: number, B: number, D: number, rise: number, keel: number, nx = 28, na = 14) {
  const pos: number[] = [], idx: number[] = [];
  for (let i = 0; i <= nx; i++) {
    const u = -1 + (2 * i) / nx, x = (u * L) / 2;
    const b = (B / 2) * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(u), 2.2)), 0.55) + 0.002 * L;
    const sh = D + rise * u * u, bot = keel * Math.pow(u, 4);
    for (let j = 0; j <= na; j++) { const a = (Math.PI * j) / na; pos.push(x, bot + (sh - bot) * Math.pow(1 - Math.sin(a), 0.55), -b * Math.cos(a)); }
  }
  for (let i = 0; i < nx; i++) for (let j = 0; j < na; j++) { const a = i * (na + 1) + j; idx.push(a, a + 1, a + na + 2, a, a + na + 2, a + na + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
const MODEL_LINE = 0.07;
/** the test model: a small dark hull with a white line (origin = keel), along x */
function makeModel() {
  const g = new THREE.Group();
  const m = new THREE.Mesh(hullGeo(0.56, 0.13, 0.12, 0.02, 0.006), new THREE.MeshStandardMaterial({ color: "#3a2a22", roughness: 0.55, side: THREE.DoubleSide })); g.add(m);
  const line = new THREE.Mesh(hullGeo(0.52, 0.136, 0.012, 0.0, 0.0), new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.5, side: THREE.DoubleSide, emissive: "#ffffff", emissiveIntensity: 0.35 })); line.position.y = MODEL_LINE - 0.006; g.add(line);
  const deck = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.006, 0.09), std("#b08a5a", 0.6)); deck.position.y = 0.113; g.add(deck);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.005, 0.22, 8), std("#8a6a44", 0.6)); mast.position.set(0.02, 0.225, 0); g.add(mast);
  const sail = new THREE.Mesh(new THREE.PlaneGeometry(0.12, 0.12), new THREE.MeshStandardMaterial({ color: "#f2ead8", side: THREE.DoubleSide, roughness: 0.9 })); sail.position.set(0.02, 0.225, 0); sail.rotation.y = Math.PI / 2; g.add(sail);
  shadowAll(g); return g;
}
function makeWeight() { const w = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.025, 0.03), std("#70747c", 0.35, 0.8)); w.castShadow = true; return w; }
function makePaper(lines: [string, number, string][], w = 0.3, h = 0.4) {
  const tex = canvasTex(600, 800, (g) => {
    g.fillStyle = "#f6efd8"; g.fillRect(0, 0, 600, 800); g.strokeStyle = "#8a6a3a"; g.lineWidth = 10; g.strokeRect(20, 20, 560, 760);
    g.textAlign = "center"; g.textBaseline = "middle";
    for (const [t, y, font] of lines) { g.fillStyle = font.includes("red") ? "#b8221a" : "#2a1e14"; g.font = font.replace("red ", ""); g.fillText(t, 300, y); }
    g.strokeStyle = "rgba(60,40,20,0.35)"; g.lineWidth = 3; for (let y = 560; y < 740; y += 36) { g.beginPath(); g.moveTo(80, y); g.lineTo(520, y); g.stroke(); }
  });
  const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85, side: THREE.DoubleSide })); p.castShadow = true; return p;
}
function makeCrate(s = 0.45) {
  const g = new THREE.Group(); const b = new THREE.Mesh(new THREE.BoxGeometry(s, s * 0.8, s * 0.8), std("#b8864e", 0.7)); g.add(b);
  for (const y of [-0.3, 0.3]) { const band = new THREE.Mesh(new THREE.BoxGeometry(s * 1.02, s * 0.08, s * 0.82), std("#5a3a20", 0.6)); band.position.y = y * s * 0.8; g.add(band); }
  shadowAll(g); return g;
}
function makePaint() {
  const pot = new THREE.Group(); const c = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.065, 0.13, 20), std("#9aa0a8", 0.4, 0.6)); pot.add(c);
  const p = new THREE.Mesh(new THREE.CylinderGeometry(0.066, 0.066, 0.01, 20), std("#ffffff", 0.3)); p.position.y = 0.06; pot.add(p);
  const hd = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.004, 6, 20, Math.PI), std("#555", 0.4, 0.7)); hd.position.y = 0.06; pot.add(hd);
  const brush = new THREE.Group(); const hdl = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.01, 0.22, 8), std("#a0703a", 0.6)); hdl.position.y = 0.11; brush.add(hdl);
  const fer = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.03, 0.014), std("#b8b8c0", 0.3, 0.8)); brush.add(fer);
  const bri = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.05, 0.012), std("#ffffff", 0.7)); bri.position.y = -0.04; brush.add(bri);
  shadowAll(pot); shadowAll(brush); return { pot, brush };
}

const Inner: React.FC = () => {
  const f = useCurrentFrame();
  const { camera, scene, gl } = useThree();
  const S = useMemo(() => {
    const root = new THREE.Group();
    const plim = new Char3D({ skin: "#efc6a4", hair: "#4a2e1c", hairStyle: "side", beard: "#4a2e1c", moustache: true, shirt: "#ffffff", tie: "#1e1e26", vest: "#7a2630", coat: "#26304a", pants: "#2a2a34", limb: "#26304a", shoes: "#1a1616" });
    const owner = new Char3D({ skin: "#f0c0a0", hair: "#b8b0a4", hairStyle: "side", beard: "#b8b0a4", shirt: "#ffffff", tie: "#2a6a4a", vest: "#e0a830", coat: "#5a2a4e", pants: "#3a3a44", limb: "#5a2a4e", shoes: "#1a1616", hat: { color: "#1e1e22", band: "#7a2630" } });
    const sailorOpts = [
      { skin: "#e2b08a", hair: "#3a2414", shirt: "#f2f2f2", vest: "#2a3a6a", noTie: true, pants: "#3a4a6a", limb: "#f2f2f2", cap: "#2a2a34" },
      { skin: "#8a5a3c", hair: "#1a1210", shirt: "#e8dcc0", vest: "#7a2a2a", noTie: true, pants: "#4a4236", limb: "#e8dcc0", cap: "#3a5a7a" },
      { skin: "#f0c4a0", hair: "#a0522d", shirt: "#d8e4f0", vest: "#3a6a4a", noTie: true, pants: "#3a3a44", limb: "#d8e4f0", cap: "#6a3a2a" },
    ];
    const sailors = sailorOpts.map((o) => new Char3D(o));
    const pm = new Char3D({ skin: "#e8bc98", hair: "#141012", hairStyle: "side", beard: "#141012", shirt: "#ffffff", tie: "#1e1e26", vest: "#2a2a32", coat: "#1e1e26", pants: "#2a2a34", limb: "#1e1e26" });
    const speaker = new Char3D({ skin: "#f0c8a8", hair: "#f2f0ea", hairStyle: "bald-ring", shirt: "#ffffff", tie: "#ffffff", vest: "#1e1e22", coat: "#1e1e22", pants: "#1e1e22", limb: "#1e1e22" });
    const mpOpts = [
      { skin: "#f2cca8", hair: "#7a4a2a", shirt: "#ffffff", tie: "#2a2a34", vest: "#c8a048", coat: "#2a3a5a", pants: "#2a2a34", limb: "#2a3a5a", moustache: true },
      { skin: "#d8a47c", hair: "#2a2018", shirt: "#ffffff", tie: "#7a2630", vest: "#e8dcc0", coat: "#3a2a2a", pants: "#2a2a34", limb: "#3a2a2a" },
      { skin: "#f0c4a0", hair: "#d8d4cc", hairStyle: "bald-ring" as const, glasses: true, shirt: "#ffffff", tie: "#2a2a34", vest: "#5a7a4a", coat: "#22303a", pants: "#2a2a34", limb: "#22303a" },
      { skin: "#e2b08a", hair: "#a0522d", shirt: "#ffffff", tie: "#2a4a7a", vest: "#b85a3a", coat: "#2f3a2a", pants: "#2a2a34", limb: "#2f3a2a", beard: "#a0522d" },
      { skin: "#b07850", hair: "#1a1210", shirt: "#ffffff", tie: "#2a2a34", vest: "#d8c070", coat: "#283048", pants: "#2a2a34", limb: "#283048", moustache: true },
      { skin: "#f2d0b0", hair: "#c8a070", shirt: "#ffffff", tie: "#5a2a5a", vest: "#7a9ab8", coat: "#3a2830", pants: "#2a2a34", limb: "#3a2830" },
      { skin: "#e8bc98", hair: "#8a8a8a", hairStyle: "bald-ring" as const, shirt: "#ffffff", tie: "#2a2a34", vest: "#a04030", coat: "#1e2a3a", pants: "#2a2a34", limb: "#1e2a3a", moustache: true },
    ];
    const mps = mpOpts.map((o) => new Char3D(o));
    const cast = [plim, owner, ...sailors, pm, speaker, ...mps];
    for (const c of cast) { root.add(c.root); shadowAll(c.root); }
    const hull = makeHullPanel(); root.add(hull);
    const water = makeWater(); root.add(water.m);
    const funnelMark = makeFunnelMark(); root.add(funnelMark);
    const shoe = makeShoe(); root.add(shoe);
    const model = makeModel(); root.add(model);
    const weights = [0, 1, 2].map(() => { const w = makeWeight(); root.add(w); return w; });
    const policy = makePaper([["INSURANCE", 120, "bold 62px serif"], ["POLICY", 190, "bold 62px serif"], ["Ship & Cargo", 290, "italic 44px serif"], ["INSURED FOR", 390, "bold 46px serif"], ["£ £ £ £ £", 470, "red bold 64px serif"]], 0.26, 0.34); root.add(policy);
    const act = makePaper([["MERCHANT", 110, "bold 58px serif"], ["SHIPPING ACT", 180, "bold 58px serif"], ["1876", 270, "red bold 80px serif"], ["Load line", 380, "italic 46px serif"], ["compulsory", 440, "italic 46px serif"]], 0.26, 0.34); root.add(act);
    const crates = [0, 1].map(() => { const c = makeCrate(); root.add(c); return c; });
    const paint = makePaint(); root.add(paint.pot, paint.brush);
    const hm = new THREE.MeshBasicMaterial({ colorWrite: false });
    const holds: Record<string, THREE.Group> = {};
    for (const [loc, list] of Object.entries(PLATES.holdouts)) {
      const g = new THREE.Group(); holds[loc] = g; root.add(g);
      for (const h of list as unknown as { kind: string; x: number[]; y: number[]; z: number[] }[]) {
        const m = new THREE.Mesh(new THREE.BoxGeometry(h.x[1] - h.x[0], h.y[1] - h.y[0], h.z[1] - h.z[0]), hm);
        m.position.set((h.x[0] + h.x[1]) / 2, (h.y[0] + h.y[1]) / 2, (h.z[0] + h.z[1]) / 2); m.renderOrder = -1; g.add(m);
      }
    }
    const sh = new THREE.ShadowMaterial({ opacity: 0.3 });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), sh); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; root.add(floor);
    const key = new THREE.DirectionalLight("#fff4e6", 2.1); key.castShadow = true; key.shadow.mapSize.set(2048, 2048);
    const c = key.shadow.camera as THREE.OrthographicCamera; c.left = -6; c.right = 6; c.top = 6; c.bottom = -6; c.far = 60; key.shadow.bias = -0.0005; key.shadow.radius = 6;
    root.add(key, key.target);
    const fill = new THREE.DirectionalLight("#fff2e4", 1.2); root.add(fill, fill.target);
    const hemi = new THREE.HemisphereLight("#eef6ff", "#d8b890", 1.05); root.add(hemi);
    return { root, plim, owner, sailors, pm, speaker, mps, cast, hull, water, funnelMark, shoe, model, weights, policy, act, crates, paint, holds, floor, key, fill, hemi };
  }, []);

  gl.toneMapping = THREE.NeutralToneMapping; gl.toneMappingExposure = 1.0; gl.setClearColor(0x000000, 0); gl.shadowMap.type = THREE.PCFSoftShadowMap;
  scene.background = null;
  const si = shotAt(f); const [, pid] = SHOTS[si]; const C = PLATES.cams[pid] as unknown as { loc: string; pos: V3; look: V3; fov: number }; const loc = C.loc;
  const cam = camera as THREE.PerspectiveCamera;
  cam.position.set(...C.pos); cam.lookAt(...C.look); cam.fov = (2 * Math.atan(OS * Math.tan((C.fov * Math.PI) / 360)) * 180) / Math.PI; cam.near = 0.02; cam.far = 400; cam.updateProjectionMatrix();
  const cp = new THREE.Vector3(...C.pos), lk = new THREE.Vector3(...C.look);
  // key from the plate's light side, fill from the camera side (faces always lit)
  S.key.position.set(lk.x + 3.0, lk.y + 2.6, lk.z + 0.6); S.key.target.position.copy(lk);
  S.fill.position.copy(cp).add(new THREE.Vector3(-0.4, 0.8, 0)); S.fill.target.position.copy(lk);
  S.key.intensity = 2.0; S.fill.intensity = 1.2; S.hemi.intensity = 1.0;
  if (loc === "port" || loc === "dock") { S.key.position.set(lk.x - 3, lk.y + 4, lk.z + 3); S.key.intensity = 2.3; S.fill.intensity = 1.3; }
  if (loc === "study") { S.key.position.set(lk.x - 3, lk.y + 1.5, lk.z + 0.5); }
  if (loc === "commons") { S.key.position.set(lk.x, lk.y + 6, lk.z + 1); S.key.intensity = 1.8; S.fill.intensity = 1.4; S.hemi.intensity = 1.15; }
  if (loc === "jail") { S.key.position.set(lk.x + 0.5, lk.y + 3, lk.z - 2); S.key.intensity = 1.6; S.fill.intensity = 1.5; }
  for (const [k, g] of Object.entries(S.holds)) g.visible = k === loc;
  S.floor.visible = loc !== "port" && pid !== "S1"; S.floor.position.y = 0;
  for (const c of S.cast) c.root.visible = false;
  for (const o of [S.hull, S.water.m, S.funnelMark, S.shoe, S.model, ...S.weights, S.policy, S.act, ...S.crates, S.paint.pot, S.paint.brush]) o.visible = false;

  const PT = talkAt("PLIMSOLL", f);
  const show = (c: Char3D, p: Pose, y = 0, seed = 1) => { c.root.visible = true; c.pose({ life: [f, seed], ...p }); c.root.position.y = y; c.root.updateWorldMatrix(true, true); };
  const faceFrom = (ref: PlateId, x: number, z: number) => { const r = PLATES.cams[ref].pos as unknown as V3; return Math.atan2(r[0] - x, r[2] - z); };
  const faceTo = (x: number, z: number, tx: number, tz: number) => Math.atan2(tx - x, tz - z);
  const lag = (n: number) => f - n;
  const attach = (c: Char3D, o: THREE.Object3D, v: V3, rx = 0, ry = 0) => { const p = new THREE.Vector3(...v); c.body.localToWorld(p); o.position.copy(p); o.rotation.set(rx, c.root.rotation.y + ry, 0); o.visible = true; };

  if (loc === "port") {
    if (pid === "P1") {
      // the hull side at z = -2.5; its load line rides at +0.78 m, then sinks in three jolts as containers land, until
      // the water sits exactly on the line through the disc; at the end it just bobs
      S.hull.visible = true; S.water.m.visible = true;
      let dy = 0;
      if (f < 100) dy = kf(f, [[0, 0.78], [18, 0.78], [22, 0.52], [40, 0.52], [44, 0.26], [62, 0.26], [66, 0.0]]) + settle(f, 22, -0.05) + settle(f, 44, -0.05) + settle(f, 66, -0.06);
      else dy = 0.012 * Math.sin(f * 0.07);
      S.hull.position.set(0, -0.6 + dy, -2.5); S.hull.rotation.set(0, 0, 0);
      S.water.m.position.set(0, -0.6 + 0.004 * Math.sin(f * 0.2), 0); S.water.nt.offset.set(f * 0.0006, f * 0.0011);
    } else if (pid === "P3") {
      // the shoe on the bollard top by the quay edge, the ship's mark (plate) behind it
      S.shoe.visible = true; S.shoe.position.set(0.3, 0.48, 0.6); S.shoe.rotation.set(0, -0.55 + 0.04 * Math.sin(f * 0.03), 0); S.shoe.scale.setScalar(1.5);
      S.floor.visible = true; S.floor.position.y = 0.48;
    }
  } else if (loc === "dock") {
    if (pid === "D1") {
      // sailors load the coffin ship: one walks up the gangplank with a crate, one lifts a crate on the quay, one stows
      // on the deck; later (1398) they stand about while the ships keep sailing
      const [s0, s1, s2] = S.sailors; const late = f >= 1398;
      const u = late ? 1 : sstep((f - 100) / 150); const pz = lerp(0.4, -2.7, u), py = lerp(0, -0.52, u);
      show(s0, { x: 1.0, z: late ? -2.9 : pz, yaw: late ? faceFrom("D1", 1.0, -2.9) : Math.PI, walk: late ? 0 : (f - 100) / 15, expr: late ? "nervous" : "grit", handR: late ? [0.26, 0.6, 0.03] : [0.2, 1.2, 0.3], handL: late ? [-0.26, 0.6, 0.03] : [-0.2, 1.2, 0.3], blink: blinkAt(f, 41) }, late ? -0.52 : py, 41);
      if (!late) attach(s0, S.crates[0], [0, 1.22, 0.42]);
      const lift = late ? 0 : Math.max(0, Math.sin((f - 100) * 0.06));
      show(s1, { x: 1.6, z: 1.0, yaw: faceTo(1.6, 1.0, 1.0, -1.0) + 0.9, expr: late ? "curious" : "grit", lean: 0.25 * (1 - lift), handR: late ? [0.3, 1.0, 0.25] : [0.2, lerp(0.55, 1.15, lift), 0.35], handL: late ? [-0.26, 0.6, 0.03] : [-0.2, lerp(0.55, 1.15, lift), 0.35], headPitch: late ? 0 : 0.2, blink: blinkAt(f, 42) }, 0, 42);
      if (!late) attach(s1, S.crates[1], [0, lerp(0.6, 1.18, lift), 0.44]);
      show(s2, { x: -3.0, z: -3.6, yaw: faceFrom("D1", -3.0, -3.6) + 0.5, expr: "nervous", headPitch: -0.1, handR: [0.3, 1.0, 0.2], handL: [-0.3, 1.0, 0.2], blink: blinkAt(f, 43) }, -0.65, 43);
      show(S.owner, { x: 2.6, z: 2.4, yaw: faceFrom("D1", 2.6, 2.4) - 0.6, expr: "smile", headYaw: 0.1 * Math.sin(f * 0.04), handR: late ? [0.26, 0.6, 0.03] : [0.45, 1.35, 0.2], handL: [-0.16, 0.95, 0.2], blink: blinkAt(f, 2) }, 0, 2);
    } else if (pid === "D2") {
      // MCU the shipowner on the quay, the low ship behind: 1) the insurance policy, 2) paint pot + brush
      const X = 0.3, Z = 0.0; const second = f >= 1242;
      const raise = second ? 0 : kf(lag(4), [[262, 0], [322, 0], [338, 1]]);
      const wag = second ? kf(lag(4), [[1300, 0], [1312, 1], [1330, 1]]) : 0;
      show(S.owner, { x: X, z: Z, yaw: faceFrom("D2", X, Z) - 0.25, headTilt: 0.06, headPitch: -0.04, expr: second ? (f < 1290 ? "curious" : "smile") : "smile",
        handR: second ? lerp3([0.2, 1.05, 0.3], [0.32, 1.55, 0.28], wag) : lerp3([0.13, 1.0, 0.3], [0.16, 1.12, 0.36], raise),
        handL: second ? [-0.18, 0.95, 0.3] : lerp3([-0.13, 1.0, 0.3], [-0.16, 1.12, 0.36], raise), blink: blinkAt(f, 2), bounce: second ? 0 : 0.01 * Math.max(0, Math.sin((f - 340) * 0.3)) }, 0, 2);
      if (!second) attach(S.owner, S.policy, [0, lerp(1.02, 1.12, raise), lerp(0.36, 0.42, raise)], -0.25);
      else { attach(S.owner, S.paint.pot, [-0.18, 0.88, 0.32]); attach(S.owner, S.paint.brush, lerp3([0.2, 1.08, 0.33], [0.32, 1.58, 0.3], wag)); S.paint.brush.rotation.z = -0.3 * wag; }
    } else if (pid === "F1") {
      // a sailor on the steamer's deck looks up at the funnel, scratching his head
      S.funnelMark.visible = true;
      S.floor.position.y = 1.1;
    }
  } else if (loc === "jail") {
    // the sailor who refused: slumped in the cell, looks up at the camera on "jail"
    const X = 0.12, Z = -0.55;
    show(S.sailors[0], { x: X, z: Z, yaw: faceFrom("J1", X, Z), headPitch: kf(lag(3), [[540, 0.35], [612, 0.35], [624, -0.02]]), lean: 0.08, expr: "nervous", handR: [0.12, 0.85, 0.2], handL: [-0.12, 0.85, 0.2], blink: blinkAt(f, 41) }, 0, 41);
  } else if (loc === "study") {
    // Plimsoll behind his desk; the trough with the model; the lead weights
    const X = 0.0, Z = -1.45;
    S.model.visible = true;
    const drops = [732, 754, 780];
    let draft = 0.04; drops.forEach((d0, k) => { if (f >= d0 + 8) draft = [0.055, MODEL_LINE, 0.088][k]; });
    const kick = drops.reduce((a, d0) => a + settle(f, d0 + 8, -0.006), 0);
    S.model.position.set(0.0, 0.9 - draft + kick, -0.85); S.model.rotation.set(0.01 * Math.sin(f * 0.1), 0.12, 0.015 * Math.sin(f * 0.13));
    if (pid === "L2") {
      S.weights.forEach((w, k) => {
        const d0 = drops[k]; if (f < d0 - 14) return; w.visible = true;
        const fall = Math.min(1, Math.max(0, (f - d0) / 8)); const y0 = 1.2, y1 = 0.9 - draft + 0.118 + k * 0.012;
        w.position.set(-0.08 + k * 0.07, f < d0 ? y0 : lerp(y0, y1, fall * fall), -0.85); w.rotation.set(0, 0.3 * k, 0);
      });
    }
    const second = f >= 1186;
    const reach = pid === "L2" ? Math.max(...drops.map((d0) => kf(lag(4), [[d0 - 18, 0], [d0 - 6, 1], [d0 + 4, 1], [d0 + 14, 0]]))) : 0;
    const wagF = f >= 794 && f < 822 ? Math.sin((f - 794) * 0.6) : 0;
    if (pid === "L1") show(S.plim, { x: X, z: Z, yaw: faceFrom("L1", X, Z) - 0.2, headPitch: second ? -0.05 : f < 650 ? 0.3 : pid === "L2" ? 0.4 : 0.0, headTilt: 0.05,
      expr: second ? "smile" : f < 650 ? "curious" : pid === "L2" ? (f > 785 ? "stern" : "curious") : "smile", talk: 0,
      handR: second ? [0.15, 1.12, 0.34] : reach > 0 ? lerp3([0.2, 0.86, 0.3], [0.06, 1.08, 0.6], reach) : f >= 794 && f < 822 ? [0.2 + 0.05 * wagF, 1.3, 0.4] : [0.25, 0.84, 0.36],
      handL: second ? [-0.15, 1.12, 0.34] : [-0.25, 0.84, 0.36], blink: blinkAt(f, 1), bounce: second ? 0.012 * Math.max(0, Math.sin((f - 1186) * 0.3)) : 0 }, 0, 1);
    if (second) attach(S.plim, S.act, [0, 1.14, 0.4], -0.2);
  } else if (loc === "commons") {
    const PX = 2.15, PZ = -4.6;
    const rise = sstep((f - 930) / 12);
    const shout = f >= 984 && f < 1077; const fist = f >= 1077 && f < 1108;
    show(S.plim, { x: PX, z: PZ, yaw: pid === "C2" ? faceFrom("C2", PX, PZ) + 0.15 : faceTo(PX, PZ, -1.2, -6.0), lean: pid === "C1" ? 0.05 * (1 - rise) : -0.05, headPitch: pid === "C2" ? -0.08 : 0,
      expr: f < 930 ? "stern" : "grit", talk: PT, bounce: settle(f, 937, 0.02) + (fist ? 0.015 * Math.abs(Math.sin(f * 0.7)) : 0),
      handR: fist ? [0.24, 1.72 + 0.06 * Math.sin(f * 0.9), 0.26] : shout ? [0.45, 1.32, 0.32] : [0.26, 0.6, 0.03], handL: shout || fist ? [-0.2, 0.95, 0.2] : [-0.26, 0.6, 0.03], blink: shout ? false : blinkAt(f, 1) }, 0, 1);
    // the Prime Minister at the dispatch box (government side, -x)
    const pmX = -1.25, pmZ = -6.0;
    const point = f >= 1141 && f < 1186;
    show(S.pm, { x: pmX, z: pmZ, yaw: pid === "C3" ? faceFrom("C3", pmX, pmZ) - 0.35 : faceTo(pmX, pmZ, PX, PZ), expr: f >= 1080 ? "stern" : "neutral", headPitch: -0.05,
      handR: point ? [0.42, 1.38, 0.35] : [0.26, 0.6, 0.03], handL: [-0.2, 0.9, 0.22], blink: blinkAt(f, 30), talk: f >= 1111 && f < 1180 ? 0.25 + 0.3 * Math.abs(Math.sin(f * 0.5)) : 0 }, 0, 30);
    // the Speaker before his chair
    show(S.speaker, { x: 0, z: -11.5, yaw: 0, expr: f >= 1000 ? "shock" : "neutral", handR: [0.26, 0.6, 0.03], handL: [-0.26, 0.6, 0.03], blink: blinkAt(f, 31) }, 0.5, 31);
    // members on the benches: tier k stands on y = 0.42 k, x = +/-(2.72 + 0.85 k)
    const spots: [number, number, number][] = [[1, 1, -3.4], [1, 0, -6.2], [1, 2, -5.6], [-1, 0, -4.4], [-1, 1, -6.6], [-1, 0, -7.6], [-1, 2, -5.2]];
    S.mps.forEach((c, k) => {
      const [s, tier, z] = spots[k]; const x = s * (2.72 + 0.85 * tier); const y = tier * 0.42 + 0.02;
      const shocked = f >= 1040; const cheerOpp = s > 0 && f >= 1000;
      show(c, { x, z, yaw: faceTo(x, z, s > 0 ? -1.0 : PX, s > 0 ? -6.0 : PZ) + (pid === "C3" && s < 0 ? 0.25 : 0), headYaw: 0.1 * Math.sin(f * 0.04 + k),
        expr: (shocked ? (["shock", "nervous", "shock", "shock", "stern", "nervous", "shock"] as Expr[])[k] : (["curious", "neutral", "smile", "stern", "neutral", "curious", "neutral"] as Expr[])[k]),
        handR: cheerOpp && k % 2 === 0 ? [0.22, 1.5, 0.15] : s < 0 && shocked && k % 2 ? [0.12, 1.25, 0.25] : [0.26, 0.6, 0.03], handL: [-0.26, 0.6, 0.03], blink: blinkAt(f, 50 + k) }, y, 50 + k);
    });
    if (pid === "C2") { for (const c of S.mps) { const wp = new THREE.Vector3(); c.root.getWorldPosition(wp); if (wp.distanceTo(cp) < 1.6) c.root.visible = false; } }
  }
  return <primitive object={S.root} dispose={null} />;
};

export const PlimLayer: React.FC = () => (
  <AbsoluteFill>
    <ThreeCanvas width={1440} height={2560} shadows gl={{ alpha: true, antialias: true, premultipliedAlpha: false }} camera={{ fov: 50, near: 0.02, far: 400 }}>
      <Inner />
    </ThreeCanvas>
  </AbsoluteFill>
);
