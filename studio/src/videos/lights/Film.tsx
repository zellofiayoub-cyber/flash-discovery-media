// EP17 "Lights" (loop format, 37 s) - CHARACTER LAYER ONLY (template: stapp/Film.tsx): our 3D cartoon cast + the moving
// props (the candle tree that catches fire, Johnson's 80-bulb tree on its turning pine box, newspapers, the $300 bill,
// the electrician's ladder, today's LED tree + plug) on a transparent background, each shot with the SAME camera as its
// Blender plate (shorts/lights/plates/plates.py CAMS). Composited by shorts/lights/final/composite.py.
import React, { useMemo } from "react";
import * as THREE from "three";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import { Char3D, blinkAt, Pose, V3 } from "./char3d";
import { PLATES, OS } from "./plates";

export const FPS = 30;
export const LIGHTS_FRAMES = 1110;
type PlateId = keyof typeof PLATES.cams;
// shot list: [first frame, plate] - ends on the hook's plate (the candle tree just catching), so the loop is seamless
export const SHOTS: [number, PlateId][] = [
  [0, "P1"], [66, "P2"], [140, "P5"], [200, "N1"], [350, "J1"], [470, "J2"], [525, "J2"], [620, "J3"], [675, "J1"],
  [795, "N1"], [890, "J3"], [1000, "M1"], [1062, "P1"],
];
export const shotAt = (f: number) => { let i = 0; while (i + 1 < SHOTS.length && SHOTS[i + 1][0] <= f) i++; return i; };

const sstep = (x: number) => { const u = Math.max(0, Math.min(1, x)); return u * u * u * (u * (6 * u - 15) + 10); };
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const std = (c: string, r = 0.6, m = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m });
const basic = (c: string) => new THREE.MeshBasicMaterial({ color: c });
const shadowAll = (o: THREE.Object3D) => o.traverse((m) => { (m as THREE.Mesh).castShadow = true; });
const kf = (f: number, keys: [number, number][]) => {
  if (f <= keys[0][0]) return keys[0][1];
  for (let i = 0; i + 1 < keys.length; i++) { const [a, va] = keys[i], [b, vb] = keys[i + 1]; if (f < b) return lerp(va, vb, sstep((f - a) / (b - a))); }
  return keys[keys.length - 1][1];
};
const hash = (k: number) => { const s = Math.sin(k * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
let GLOWTEX: THREE.Texture | null = null, PUFFTEX: THREE.Texture | null = null, FLAMETEX: THREE.Texture | null = null;
function glowTex() {
  if (!GLOWTEX) { const c = document.createElement("canvas"); c.width = c.height = 128; const g = c.getContext("2d")!;
    const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, "rgba(255,255,255,1)"); r.addColorStop(0.2, "rgba(255,255,255,0.55)"); r.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = r; g.fillRect(0, 0, 128, 128); GLOWTEX = new THREE.CanvasTexture(c); }
  return GLOWTEX;
}
function flameTex() {
  if (!FLAMETEX) { const c = document.createElement("canvas"); c.width = 64; c.height = 128; const g = c.getContext("2d")!;
    // a teardrop flame: white-yellow core, orange edge, transparent outside
    const r = g.createRadialGradient(32, 92, 2, 32, 80, 54); r.addColorStop(0, "rgba(255,236,150,1)"); r.addColorStop(0.35, "rgba(255,180,60,0.95)"); r.addColorStop(0.7, "rgba(255,120,30,0.6)"); r.addColorStop(1, "rgba(255,80,20,0)");
    g.fillStyle = r; g.beginPath(); g.moveTo(32, 2); g.bezierCurveTo(52, 50, 62, 82, 54, 104); g.bezierCurveTo(46, 126, 18, 126, 10, 104); g.bezierCurveTo(2, 82, 12, 50, 32, 2); g.fill();
    FLAMETEX = new THREE.CanvasTexture(c); }
  return FLAMETEX;
}
function puffTex() {
  if (!PUFFTEX) { const c = document.createElement("canvas"); c.width = c.height = 128; const g = c.getContext("2d")!;
    for (let k = 0; k < 7; k++) { const x = 64 + 22 * Math.cos(k * 2.4), y = 64 + 18 * Math.sin(k * 1.7); const r = g.createRadialGradient(x, y, 0, x, y, 40);
      r.addColorStop(0, "rgba(255,255,255,0.55)"); r.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = r; g.fillRect(0, 0, 128, 128); }
    PUFFTEX = new THREE.CanvasTexture(c); }
  return PUFFTEX;
}
const glowSprite = (color: string) => new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
const flameSprite = (add = true) => new THREE.Sprite(new THREE.SpriteMaterial({ map: flameTex(), color: "#ffffff", blending: add ? THREE.AdditiveBlending : THREE.NormalBlending, depthWrite: false, transparent: true }));
const puffSprite = (color: string) => new THREE.Sprite(new THREE.SpriteMaterial({ map: puffTex(), color, depthWrite: false, transparent: true }));

// ------------------------------------------------------------------ the Christmas tree (shared shape: tiers of cones)
const TREE: V3 = [-1.0, 0, -1.6];
/** a fir tree: 6 tiers of slightly jagged cones on a trunk, ornaments, a star. h = height of the green part.
 * returns the group + a function giving a point on the tree's surface (u = 0..1 height, a = angle) in tree space */
function makeTree(h: number, base: number, lift: number, orn: boolean) {
  const g = new THREE.Group();
  const greens = [std("#1f5a2c", 0.85), std("#24683a", 0.85), std("#1a4f28", 0.85)];
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, lift + 0.25, 12), std("#5a3a22", 0.8)); trunk.position.y = (lift + 0.25) / 2; g.add(trunk);
  const N = 6;
  for (let i = 0; i < N; i++) {
    const u0 = i / N, r = base * (1 - u0 * 0.82), th = h * 0.34;
    const geo = new THREE.ConeGeometry(r, th, 28, 2, false);
    const p = geo.attributes.position as THREE.BufferAttribute;
    for (let k = 0; k < p.count; k++) { const y = p.getY(k); if (y < -th / 2 + 0.01) { const x = p.getX(k), z = p.getZ(k); const a = Math.atan2(z, x); const j = 1 + 0.12 * Math.sin(a * 14 + i); p.setXYZ(k, x * j, y - 0.04 * Math.abs(Math.sin(a * 7 + i)), z * j); } }
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, greens[i % 3]); m.position.y = lift + h * u0 * 0.88 + th / 2; m.rotation.y = i * 0.7; g.add(m);
  }
  const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.09, 0), std("#ffd24a", 0.3, 0.6)); star.position.y = lift + h * 0.88 + h * 0.34 + 0.04; star.scale.set(1, 1.3, 0.4); g.add(star);
  const surf = (u: number, a: number, out = 0.0): V3 => { const r = base * (1 - u * 0.9) * (0.92 - 0.25 * ((u * N) % 1)) + out; return [r * Math.cos(a), lift + 0.05 + u * h * 1.12, r * Math.sin(a)]; };
  if (orn) {
    const cols = ["#c8202a", "#e8b030", "#2a5ac8", "#d8d8e0"];
    for (let k = 0; k < 26; k++) { const u = 0.08 + 0.75 * hash(k * 3.1), a = hash(k * 7.7) * Math.PI * 2; const b = new THREE.Mesh(new THREE.SphereGeometry(0.035, 12, 8), std(cols[k % 4], 0.25, 0.5)); b.position.set(...surf(u, a, 0.01)); g.add(b); }
  }
  shadowAll(g);
  return { g, surf };
}

/** candles clipped to the branches (tree A): white sticks + small flame sprites */
function addCandles(tree: ReturnType<typeof makeTree>, n: number) {
  const list: { pos: THREE.Vector3; flame: THREE.Sprite; glow: THREE.Sprite }[] = [];
  for (let k = 0; k < n; k++) {
    const u = 0.1 + 0.72 * ((k * 0.618) % 1), a = k * 2.399 + 0.3;
    const p = tree.surf(u, a, 0.02);
    const c = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.09, 8), std("#f6f0e0", 0.5)); c.position.set(p[0], p[1] + 0.045, p[2]); tree.g.add(c);
    const fl = flameSprite(); fl.position.set(p[0], p[1] + 0.115, p[2]); fl.scale.set(0.028, 0.055, 1); tree.g.add(fl);
    const gl = glowSprite("#ffb050"); gl.position.copy(fl.position); gl.scale.setScalar(0.16); (gl.material as THREE.SpriteMaterial).opacity = 0.5; tree.g.add(gl);
    list.push({ pos: new THREE.Vector3(p[0], p[1] + 0.1, p[2]), flame: fl, glow: gl });
  }
  return list;
}

/** strung bulbs: n small glass "walnuts" (red / white / blue for Johnson's tree) + glow sprites */
function addBulbs(tree: ReturnType<typeof makeTree>, n: number, colors: string[], r = 0.018) {
  const list: { mesh: THREE.Mesh; glow: THREE.Sprite; on: THREE.MeshBasicMaterial; off: THREE.MeshStandardMaterial; order: number }[] = [];
  for (let k = 0; k < n; k++) {
    const u = 0.04 + 0.86 * (k / n), a = k * 2.399 + 0.9;   // a spiral, bottom to top
    const p = tree.surf(u, a, 0.025); const col = colors[k % colors.length];
    const off = std("#8a8a90", 0.2, 0.1); const on = basic(col);
    const m = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 8), off); m.scale.set(1, 1.3, 1); m.position.set(...p); tree.g.add(m);
    const gl = glowSprite(col); gl.position.set(...p); gl.scale.setScalar(r * 9); tree.g.add(gl);
    list.push({ mesh: m, glow: gl, on, off, order: u });
  }
  return list;
}

/** a newspaper (canvas texture): masthead + a big headline + columns */
function paperTex(mast: string, head: string, sub: string) {
  const c = document.createElement("canvas"); c.width = 768; c.height = 1024; const g = c.getContext("2d")!;
  g.fillStyle = "#f2ead6"; g.fillRect(0, 0, 768, 1024);
  g.fillStyle = "#1a1612"; g.textAlign = "center";
  g.font = "bold 74px Georgia, serif"; g.fillText(mast, 384, 104);
  g.fillRect(40, 128, 688, 6); g.fillRect(40, 140, 688, 2);
  g.font = "bold 96px Georgia, serif";
  const words = head.split(" "); let line = "", y = 250; const lines: string[] = [];
  for (const w of words) { const t = line ? line + " " + w : w; if (g.measureText(t).width > 680) { lines.push(line); line = w; } else line = t; } lines.push(line);
  for (const l of lines) { g.fillText(l, 384, y); y += 100; }
  g.font = "italic 40px Georgia, serif"; g.fillText(sub, 384, y + 10);
  g.fillStyle = "#6a6258"; for (let col = 0; col < 3; col++) for (let r = 0; r < 22; r++) g.fillRect(48 + col * 232, y + 60 + r * 26, 200 - ((r * 37 + col * 11) % 60), 10);
  // a little engraving of a burning tree in the middle column
  return new THREE.CanvasTexture(c);
}
function billTex() {
  const c = document.createElement("canvas"); c.width = 768; c.height = 1024; const g = c.getContext("2d")!;
  g.fillStyle = "#f8f2e2"; g.fillRect(0, 0, 768, 1024); g.strokeStyle = "#8a6a3a"; g.lineWidth = 8; g.strokeRect(24, 24, 720, 976);
  g.fillStyle = "#2a2018"; g.textAlign = "center"; g.font = "bold 64px Georgia, serif"; g.fillText("INVOICE", 384, 120);
  g.font = "38px Georgia, serif"; g.textAlign = "left";
  const rows = [["Wiring of Christmas tree", ""], ["Electric lamps", ""], ["Wireman's labour", ""], ["Generator hire", ""]];
  rows.forEach(([t], i) => { g.fillText(t, 70, 240 + i * 80); g.fillRect(70, 256 + i * 80, 628, 2); });
  g.font = "bold 60px Georgia, serif"; g.fillText("TOTAL", 70, 640); g.textAlign = "right"; g.fillStyle = "#b01818"; g.font = "bold 150px Georgia, serif"; g.fillText("$300", 700, 820);
  return new THREE.CanvasTexture(c);
}

/** an A-frame step ladder (origin = floor centre), steps every 0.3 m, top 1.6 m */
function makeLadder() {
  const g = new THREE.Group(); const w = std("#b8884a", 0.6);
  const rail = (x: number, zf: number, zb: number) => { const L = Math.hypot(1.6, zf - zb); const m = new THREE.Mesh(new THREE.BoxGeometry(0.05, L, 0.04), w); m.position.set(x, 0.8, (zf + zb) / 2); m.rotation.x = Math.atan2(zf - zb, 1.6); g.add(m); };
  for (const x of [-0.22, 0.22]) { rail(x, 0.3, 0.0); rail(x, -0.3, 0.0); }
  for (let k = 1; k <= 5; k++) { const y = k * 0.3, z = 0.3 * (1 - y / 1.6); const s = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.035, 0.11), w); s.position.set(0, y, z); g.add(s); }
  const top = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.05, 0.22), w); top.position.set(0, 1.6, 0); g.add(top);
  shadowAll(g); return g;
}

const Inner: React.FC = () => {
  const f = useCurrentFrame();
  const { camera, scene, gl } = useThree();
  const S = useMemo(() => {
    const root = new THREE.Group();
    // ---- cast (original cartoon designs; real people get a period look only)
    const dad = new Char3D({ skin: "#efc4a0", hair: "#5a3a22", moustache: true, shirt: "#f2eee4", tie: "#7a1a22", vest: "#8a3a2a", pants: "#3a3442", limb: "#3a3442", shoes: "#2a1d1a" });
    const mom = new Char3D({ skin: "#f2cfb0", hair: "#7a4a2a", bun: true, shirt: "#2a6a5a", noTie: true, skirt: "#2a6a5a", limb: "#2a6a5a", shoes: "#2a1d1a" });
    const kid = new Char3D({ skin: "#c89068", hair: "#2a1a12", hairStyle: "crew", shirt: "#e8b030", noTie: true, vest: "#2a4a8a", pants: "#4a3a2a", limb: "#2a4a8a", scale: 0.68 });
    const johnson = new Char3D({ skin: "#f0c8a4", hair: "#3a2a1e", moustache: true, shirt: "#ffffff", tie: "#1a1a2a", vest: "#4a4a5a", coat: null, pants: "#2a2a34", limb: "#2a2a34", shoes: "#1a1412" });
    const reporter = new Char3D({ skin: "#e8b890", hair: "#6a5a4a", beard: "#6a5a4a", glasses: true, shirt: "#f4f0e6", tie: "#2a4a6a", vest: "#7a5a3a", pants: "#4a3a2a", limb: "#7a5a3a", hat: { color: "#5a4a3a", band: "#1a1a1a" } });
    const lady1 = new Char3D({ skin: "#f4d2b4", hair: "#3a2416", bun: true, shirt: "#8a2a5a", noTie: true, skirt: "#8a2a5a", limb: "#8a2a5a", ladyHat: { color: "#2a2a3a", band: "#8a2a5a", flower: "#f0c8d8" } });
    const lady2 = new Char3D({ skin: "#b07a52", hair: "#1a1210", bun: true, shirt: "#c88a2a", noTie: true, skirt: "#c88a2a", limb: "#c88a2a" });
    const sparky = new Char3D({ skin: "#d8a07a", hair: "#8a4a22", hairStyle: "crew", shirt: "#e8e0c8", noTie: true, vest: "#3a5a8a", pants: "#3a3a3a", limb: "#e8e0c8", cap: "#3a5a8a", shoes: "#2a1d1a" });
    const richM = new Char3D({ skin: "#f2cca8", hair: "#d8d8d8", moustache: true, shirt: "#ffffff", tie: "#1a1a1a", vest: "#1a1a24", pants: "#1a1a24", limb: "#1a1a24", hat: { color: "#121218", band: "#2a2a2a" } });
    const richW = new Char3D({ skin: "#f4d6bc", hair: "#c89a5a", bun: true, shirt: "#5a2a8a", noTie: true, skirt: "#5a2a8a", limb: "#5a2a8a", ladyHat: { color: "#5a2a8a", band: "#e8c84a", flower: "#ffffff" } });
    const kidM = new Char3D({ skin: "#9a6444", hair: "#1a1210", hairStyle: "crew", shirt: "#d83a3a", noTie: true, vest: "#d83a3a", pants: "#2a3a6a", limb: "#d83a3a", shoes: "#f0f0f0", scale: 0.72 });
    const cast = [dad, mom, kid, johnson, reporter, lady1, lady2, sparky, richM, richW, kidM];
    for (const c of cast) { root.add(c.root); shadowAll(c.root); }
    // ---- trees
    const treeA = makeTree(2.0, 0.78, 0.18, true); root.add(treeA.g); treeA.g.position.set(...TREE);
    const candles = addCandles(treeA, 16);
    const treeB = makeTree(1.75, 0.66, 0.12, false); const pine = new THREE.Group(); pine.position.set(...TREE); root.add(pine);
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.36, 0.62), std("#d8b47a", 0.6)); box.position.y = 0.18; pine.add(box); shadowAll(box);
    treeB.g.position.y = 0.36; pine.add(treeB.g);
    const bulbs = addBulbs(treeB, 80, ["#ff3030", "#fff8e8", "#3a6aff"], 0.02);
    const treeM = makeTree(1.9, 0.72, 0.15, true); root.add(treeM.g); treeM.g.position.set(-0.85, 0, -1.7);
    const leds = addBulbs(treeM, 110, ["#ffd9a0", "#fff1d6"], 0.012);
    // ---- fire on tree A: flame sprites on the surface + a big glow + smoke
    const IGN = { u: 0.48, a: 0.9 };   // ignition point (front right of the tree, facing the camera)
    const flames = Array.from({ length: 120 }, (_, k) => {
      const u = Math.min(0.95, Math.max(0.02, IGN.u + (hash(k * 1.3) - 0.5) * 0.9)), a = IGN.a + (hash(k * 5.1) - 0.5) * 2.6;
      const p = treeA.surf(u, a, 0.04); const d = Math.hypot((u - IGN.u) * 2.2, (a - IGN.a) * 0.45 * (1 - u * 0.5)) - (u > IGN.u ? 0.2 * (u - IGN.u) : 0);
      const s = flameSprite(k % 3 === 0); s.position.set(p[0], p[1], p[2]); treeA.g.add(s);
      return { s, p, ig: d * 110, k };
    });
    const fireGlow = glowSprite("#ff8a30"); treeA.g.add(fireGlow);
    const smoke = Array.from({ length: 28 }, () => { const s = puffSprite("#5a5450"); root.add(s); return s; });
    const fireLight = new THREE.PointLight("#ff9a40", 0, 8, 1.6); root.add(fireLight);
    // ---- newspapers + the bill (insert on the side table, top at y 0.744)
    const papers = [
      paperTex("THE TOWN HERALD", "CHRISTMAS TREE FIRE", "Candles set parlor ablaze"),
      paperTex("DAILY COURIER", "TREE ABLAZE ON CHRISTMAS EVE", "Family escapes the flames"),
      paperTex("THE WEEKLY GLOBE", "CANDLES BLAMED AGAIN", "Another tree burns"),
      paperTex("EVENING GAZETTE", "ANOTHER TREE FIRE", "When will it stop?"),
    ].map((t, k) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.33, 0.44), new THREE.MeshStandardMaterial({ map: t, roughness: 0.85, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -k, polygonOffsetUnits: -4 * k })); m.rotation.x = -Math.PI / 2; root.add(m); return m; });
    const bill = new THREE.Mesh(new THREE.PlaneGeometry(0.27, 0.36), new THREE.MeshStandardMaterial({ map: billTex(), roughness: 0.8, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -24 })); bill.rotation.x = -Math.PI / 2; root.add(bill);
    const coins = Array.from({ length: 6 }, () => { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.004, 20), std("#f2c850", 0.35, 0.3)); root.add(c); return c; });
    // ---- Johnson's prop bulb + wire (MCU), the reporter's notebook + pencil
    const handBulb = new THREE.Group(); const hb = new THREE.Mesh(new THREE.SphereGeometry(0.035, 16, 12), new THREE.MeshStandardMaterial({ color: "#ff4040", roughness: 0.1, emissive: "#ff2020", emissiveIntensity: 0 })); hb.scale.set(1, 1.3, 1); handBulb.add(hb);
    const hbGlow = glowSprite("#ff5050"); hbGlow.scale.setScalar(0.3); handBulb.add(hbGlow); root.add(handBulb);
    const wire = new THREE.Mesh(new THREE.BufferGeometry(), std("#2a2420", 0.5)); root.add(wire);
    const book = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.015, 0.15), std("#f4efe0", 0.8)); root.add(book);
    const pencil = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.13, 6), std("#e8b030", 0.5)); root.add(pencil);
    const ladder = makeLadder(); root.add(ladder);
    const lwire = new THREE.Mesh(new THREE.BufferGeometry(), std("#2a2420", 0.5)); root.add(lwire);
    // ---- modern plug + cord
    const plug = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.05, 0.025), std("#f4f4f4", 0.4)); root.add(plug);
    const cord = new THREE.Mesh(new THREE.BufferGeometry(), std("#2a6a2a", 0.6)); root.add(cord);
    // ---- holdouts, shadow floor, lights
    const hmat = new THREE.MeshBasicMaterial({ colorWrite: false });
    const holds: Record<string, THREE.Group> = {};
    for (const [loc, list] of Object.entries(PLATES.holdouts)) {
      const g = new THREE.Group(); holds[loc] = g; root.add(g);
      for (const h of list as unknown as { kind: string; x: number[]; y: number[]; z: number[] }[]) {
        const m = new THREE.Mesh(new THREE.BoxGeometry(h.x[1] - h.x[0], h.y[1] - h.y[0], h.z[1] - h.z[0]), hmat);
        m.position.set((h.x[0] + h.x[1]) / 2, (h.y[0] + h.y[1]) / 2, (h.z[0] + h.z[1]) / 2); m.renderOrder = -1; g.add(m);
      }
    }
    const sh = new THREE.ShadowMaterial({ opacity: 0.3 });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), sh); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; root.add(floor);
    const key = new THREE.DirectionalLight("#f4f6ff", 2.0); key.castShadow = true; key.shadow.mapSize.set(2048, 2048);
    const c = key.shadow.camera as THREE.OrthographicCamera; c.left = -5; c.right = 5; c.top = 5; c.bottom = -5; c.far = 40; key.shadow.bias = -0.0005; key.shadow.radius = 6;
    root.add(key, key.target);
    const fill = new THREE.DirectionalLight("#fff2e4", 1.2); root.add(fill, fill.target);
    const hemi = new THREE.HemisphereLight("#eef6ff", "#c89870", 1.0); root.add(hemi);
    const treeLight = new THREE.PointLight("#ffe0b0", 0, 5, 1.5); root.add(treeLight);
    return { root, dad, mom, kid, johnson, reporter, lady1, lady2, sparky, richM, richW, kidM, cast, treeA, candles, pine, treeB, bulbs, treeM, leds,
      flames, fireGlow, smoke, fireLight, papers, bill, coins, handBulb, hb, hbGlow, wire, book, pencil, ladder, lwire, plug, cord, holds, floor, key, fill, hemi, treeLight };
  }, []);

  gl.toneMapping = THREE.NeutralToneMapping; gl.toneMappingExposure = 1.0; gl.setClearColor(0x000000, 0); gl.shadowMap.type = THREE.PCFSoftShadowMap;
  scene.background = null;
  const si = shotAt(f); const [, pid] = SHOTS[si]; const C = PLATES.cams[pid] as unknown as { loc: string; pos: V3; look: V3; fov: number }; const loc = C.loc;
  const cam = camera as THREE.PerspectiveCamera;
  cam.position.set(...C.pos); cam.lookAt(...C.look); cam.fov = (2 * Math.atan(OS * Math.tan((C.fov * Math.PI) / 360)) * 180) / Math.PI; cam.near = 0.02; cam.far = 200; cam.updateProjectionMatrix();
  const cp = new THREE.Vector3(...C.pos), lk = new THREE.Vector3(...C.look);
  // key from the window side (parlor: left wall window; modern: back window)
  if (loc === "modern") S.key.position.set(1.0, 3.2, -4.0); else S.key.position.set(-5.0, 3.4, -0.6);
  S.key.target.position.set(0, 0.8, -0.6);
  S.fill.position.copy(cp).add(new THREE.Vector3(0.3, 0.8, 0)); S.fill.target.position.copy(lk);
  S.key.intensity = 1.9; S.fill.intensity = 1.3; S.hemi.intensity = 1.0;
  for (const [k, g] of Object.entries(S.holds)) g.visible = k === loc;
  S.floor.visible = true;
  for (const c of S.cast) { c.root.visible = false; c.root.rotation.set(0, 0, 0); c.head.scale.set(1, 1, 1); }
  for (const o of [S.treeA.g, S.pine, S.treeM.g, S.handBulb, S.wire, S.book, S.pencil, S.ladder, S.lwire, S.plug, S.cord, S.bill, ...S.papers, ...S.coins, ...S.smoke]) o.visible = false;
  S.fireLight.intensity = 0; S.treeLight.intensity = 0;

  const show = (c: Char3D, p: Pose, y = 0, seed = 1) => { c.root.visible = true; c.pose({ life: [f, seed], ...p }); c.root.position.y = y; c.root.updateWorldMatrix(true, true); };
  const faceFrom = (ref: PlateId, x: number, z: number) => { const r = PLATES.cams[ref].pos as unknown as V3; return Math.atan2(r[0] - x, r[2] - z); };
  const faceTo = (x: number, z: number, tx: number, tz: number) => Math.atan2(tx - x, tz - z);
  const tube = (m: THREE.Mesh, pts: THREE.Vector3[], r: number) => { m.visible = true; m.geometry.dispose(); m.geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, r, 6, false); };

  if (loc === "parlorA") {
    // ---------------- the candle tree catches fire. fire time tf: frame 0 = 40 (already burning); the loop tail
    // (1062-1110) runs tf -8 -> 40 so the last frame leads straight into frame 0
    const tf = f >= 1000 ? f - 990 : f + 120;
    S.treeA.g.visible = pid !== "N1";
    S.candles.forEach((cd, k) => { const fl = 1 + 0.18 * Math.sin(f * 0.9 + k * 2.1) + 0.1 * Math.sin(f * 2.3 + k);
      cd.flame.scale.set(0.028 * fl, 0.055 * fl, 1); (cd.glow.material as THREE.SpriteMaterial).opacity = 0.45 * fl; });
    let burn = 0;
    S.flames.forEach((fl) => {
      const age = tf - fl.ig; const on = age > 0 && pid !== "N1"; fl.s.visible = on; if (!on) return;
      const grow = Math.min(1, age / 14); burn += grow;
      const fk = 1 + 0.25 * Math.sin(f * 1.7 + fl.k * 2.3) + 0.15 * Math.sin(f * 3.9 + fl.k);
      const sz = (0.07 + 0.12 * hash(fl.k * 9.3)) * grow * fk * (1 + Math.min(1, tf / 160) * 0.6);
      fl.s.scale.set(sz * 0.45 * (1 + 0.2 * Math.sin(f * 2.1 + fl.k)), sz * 1.35, 1); fl.s.position.set(fl.p[0], fl.p[1] + sz * 0.45, fl.p[2]);
      (fl.s.material as THREE.SpriteMaterial).opacity = fl.k % 3 === 0 ? 0.55 : 0.92;
    });
    const B = Math.min(1, burn / 40);
    S.fireGlow.visible = B > 0.01 && pid !== "N1"; const ip = S.treeA.surf(0.55, 0.9, 0.1); S.fireGlow.position.set(ip[0], ip[1], ip[2]);
    S.fireGlow.scale.setScalar(0.6 + 2.2 * B * (1 + 0.08 * Math.sin(f * 1.3))); (S.fireGlow.material as THREE.SpriteMaterial).opacity = 0.55 * B;
    S.fireLight.position.set(TREE[0] + 0.5, 1.4, TREE[2] + 0.6); S.fireLight.intensity = 6 * B * (1 + 0.15 * Math.sin(f * 1.9) + 0.1 * Math.sin(f * 4.7));
    S.smoke.forEach((s, k) => { const age = (k * 7 + Math.max(0, tf)) % 90; const live = B > 0.05 && pid !== "N1"; s.visible = live; if (!live) return;
      s.position.set(TREE[0] + 0.25 + 0.3 * Math.sin(k * 1.9) + age * 0.004, 1.5 + age * 0.022, TREE[2] + 0.3 + 0.2 * Math.cos(k * 2.3));
      s.scale.setScalar(0.3 + age * 0.012); (s.material as THREE.SpriteMaterial).opacity = Math.min(0.5, B) * Math.max(0, 0.75 - age / 110); });
    // the family: dad, mom, kid by the tree, then they jump back (frame 0 = mid-recoil); in P5 they back away
    const fear = Math.min(1, Math.max(0, (tf - 6) / 10));
    const back = pid === "P5" ? sstep((f - 140) / 50) * 0.9 : 0;
    const flick = Math.sin(f * 0.8);
    if (pid !== "N1" && pid !== "P2") {
      show(S.dad, { x: 0.2 + back * 0.5, z: -0.55 + back * 0.6, yaw: lerp(faceTo(0.2, -0.55, TREE[0], TREE[2]), faceFrom("P1", 0.2, -0.55), 0.55 * fear), expr: fear > 0.5 ? "shock" : "smile",
        lean: -0.12 * fear, handR: fear > 0.3 ? [0.44, 1.08 + 0.03 * flick, 0.22] : [0.22, 0.62, 0.06], handL: fear > 0.3 ? [-0.44, 1.02, 0.22] : [-0.2, 0.62, 0.05], blink: blinkAt(f, 2) }, 0, 2);
      show(S.mom, { x: 0.95 + back * 0.4, z: -0.75 + back * 0.6, yaw: lerp(faceTo(0.95, -0.75, TREE[0], TREE[2]), faceFrom("P1", 0.95, -0.75), 0.5 * fear), expr: fear > 0.5 ? "shock" : "smile",
        lean: -0.1 * fear, handL: fear > 0.3 ? [-0.3, 1.05, 0.3] : [-0.18, 0.75, 0.2], handR: fear > 0.3 ? [0.32, 1.05, 0.3] : [0.18, 0.75, 0.2], blink: blinkAt(f, 3) }, 0, 3);
      show(S.kid, { x: 0.45 + back * 0.4, z: 0.45 + back * 0.5, yaw: lerp(faceTo(0.45, 0.45, TREE[0], TREE[2]), faceFrom("P1", 0.45, 0.45), 0.6 * fear), expr: fear > 0.5 ? "shock" : "smile",
        handR: fear > 0.3 ? [0.28, 1.0, 0.25] : [0.2, 0.62, 0.06], handL: [-0.2, 0.62, 0.06], bounce: fear > 0.5 ? 0.02 * Math.abs(Math.sin(f * 0.7)) : 0, blink: blinkAt(f, 4) }, 0, 4);
    }
    if (pid === "N1") {
      // ---------------- the insert: newspapers land one after another (204, 236, 268, 312), later the $300 bill
      const TX = 2.3, TY = 0.746, TZ = -1.02;
      if (f < 795) {
        const drops = [204, 236, 268, 312];
        S.papers.forEach((m, k) => { const d = drops[k]; if (f < d - 8) return; m.visible = true; const u = sstep((f - (d - 8)) / 8);
          m.position.set(TX + (k - 1.5) * 0.03 + (1 - u) * 0.12, TY + 0.007 * k + (1 - u) * 0.35, TZ + 0.02 * ((k * 3) % 2) - (1 - u) * 0.1);
          m.rotation.set(-Math.PI / 2 + (1 - u) * 0.5, 0, (k - 1.5) * 0.14 + (1 - u) * 0.4); });
      } else {
        // the catch: one paper left, then the bill slides in (842) and coins drop on it (858 ...)
        const m = S.papers[3]; m.visible = true; m.position.set(TX - 0.04, TY, TZ - 0.02); m.rotation.set(-Math.PI / 2, 0, 0.12);
        const u = sstep((f - 820) / 14); S.bill.visible = f >= 820;
        S.bill.position.set(TX + 0.02 + (1 - u) * 0.4, TY + 0.012 + (1 - u) * 0.05, TZ + 0.03); S.bill.rotation.set(-Math.PI / 2, 0, -0.1 + (1 - u) * 0.5);
        S.coins.forEach((cn, k) => { const d = 856 + k * 4; if (f < d - 6) return; cn.visible = true; const v = sstep((f - (d - 6)) / 6);
          cn.position.set(TX - 0.07 + 0.03 * Math.sin(k * 2.1), TY + 0.02 + k * 0.005 + (1 - v) * 0.3, TZ + 0.05 + 0.025 * Math.cos(k * 1.7)); cn.rotation.set(0.05 * k, 0, 0); });
      }
    }
  } else if (loc === "parlorB") {
    // ---------------- Edward Johnson's parlor, New York 1882: the 80-bulb tree on its turning pine box
    S.pine.visible = true;
    const lit = pid === "J1" && f < 470 ? 0 : 1;   // in the first MCU the tree is still dark (he is wiring)
    const lightOrder = (o: number) => (f < 478 ? (pid === "J1" && f >= 675 ? 1 : 0) : Math.min(1, Math.max(0, (f - 478 - o * 40) / 3)));
    S.bulbs.forEach((b, k) => { const on = lit ? lightOrder(b.order) : 0; const tw = 0.85 + 0.15 * Math.sin(f * 0.35 + k * 1.3);
      b.mesh.material = on > 0.5 ? b.on : b.off; b.glow.visible = on > 0.01; (b.glow.material as THREE.SpriteMaterial).opacity = 0.75 * on * tw; });
    const spin = f >= 625 ? (f - 625) * 0.035 * Math.min(1, (f - 625) / 20) : 0;   // "about six times a minute" sped up for the shot
    S.pine.rotation.y = f >= 675 ? spin + (f - 675) * 0 : spin;
    S.treeLight.position.set(TREE[0] + 0.6, 1.3, TREE[2] + 0.8); S.treeLight.intensity = f >= 478 ? 1.6 : 0;
    if (pid === "J1" && f < 675) {
      // MCU: Johnson twists the wire onto a bulb, then holds it up (it glows red at "Johnson" 440)
      const JX = 0.55, JZ = -0.55; const up = sstep((f - 425) / 12);
      const twist = Math.sin(f * 0.6) * (1 - up);
      const hR: V3 = [lerp(0.12, 0.3, up), lerp(1.0, 1.1, up), lerp(0.32, 0.38, up)];
      show(S.johnson, { x: JX, z: JZ, yaw: faceFrom("J1", JX, JZ) - 0.15, expr: up > 0.5 ? "smile" : "curious", headPitch: up > 0.5 ? 0.0 : 0.22, headYaw: up > 0.5 ? 0.15 : 0,
        handR: hR, handL: [-0.1 + 0.03 * twist, 1.0, 0.33], blink: blinkAt(f, 5) }, 0, 5);
      const yaw = S.johnson.root.rotation.y; const wp = (v: V3) => new THREE.Vector3(v[0], v[1], v[2]).applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw).add(new THREE.Vector3(JX, 0, JZ));
      const bp = wp([hR[0], hR[1] + 0.06, hR[2] + 0.03]); S.handBulb.visible = true; S.handBulb.position.copy(bp);
      const glow = sstep((f - 436) / 6); (S.hb.material as THREE.MeshStandardMaterial).emissiveIntensity = 2.5 * glow; S.hbGlow.visible = glow > 0.01; (S.hbGlow.material as THREE.SpriteMaterial).opacity = 0.8 * glow;
      tube(S.wire, [wp([-0.1, 1.0, 0.33]), wp([0.0, 0.94, 0.4]), bp.clone().add(new THREE.Vector3(0, -0.04, 0))], 0.004);
    } else if (pid === "J1") {
      // MCU: the reporter (W. A. Croffut) writes in his notebook - "One can hardly imagine anything prettier."
      const RX = 0.55, RZ = -0.55; const wr = Math.sin(f * 0.9);
      const look = f >= 700 && f < 740;   // he glances up at the tree, then writes again
      show(S.reporter, { x: RX, z: RZ, yaw: faceFrom("J1", RX, RZ) - 0.25, expr: f >= 760 ? "smile" : "curious", headPitch: look ? -0.05 : 0.28, headYaw: look ? -0.6 : 0,
        handL: [-0.08, 1.0, 0.3], handR: [0.04 + 0.02 * wr, 1.04, 0.32], blink: blinkAt(f, 6) }, 0, 6);
      const yaw = S.reporter.root.rotation.y; const wp = (v: V3) => new THREE.Vector3(v[0], v[1], v[2]).applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw).add(new THREE.Vector3(RX, 0, RZ));
      S.book.visible = true; S.book.position.copy(wp([-0.04, 1.02, 0.33])); S.book.rotation.set(0.5, yaw, 0);
      S.pencil.visible = true; S.pencil.position.copy(wp([0.04 + 0.02 * wr, 1.08, 0.34])); S.pencil.rotation.set(0.9, yaw, 0.5);
    } else if (pid === "J2") {
      // low on the tree: the bulbs light up bottom to top (478-520), then twinkle; nobody in front of the lens
      S.pine.rotation.y = 0.0;
    } else if (pid === "J3" && f < 890) {
      // high wide: the tree turns; guests gasp, Johnson shows it off, the reporter takes notes
      show(S.johnson, { x: 0.05, z: -1.05, yaw: faceTo(0.05, -1.05, 0.6, 0.2), expr: "smile", handL: [-0.36, 1.25, 0.25], handR: [0.2, 0.62, 0.06], blink: blinkAt(f, 5) }, 0, 5);
      const gasp = f >= 630;
      show(S.lady1, { x: 0.25, z: 0.25, yaw: faceTo(0.25, 0.25, TREE[0], TREE[2]), expr: gasp ? "shock" : "smile", handL: gasp ? [-0.16, 1.0, 0.3] : [-0.18, 0.75, 0.2], handR: gasp ? [0.16, 1.0, 0.3] : [0.18, 0.75, 0.2], blink: blinkAt(f, 7) }, 0, 7);
      show(S.lady2, { x: 0.85, z: -0.1, yaw: faceTo(0.85, -0.1, TREE[0], TREE[2]), expr: gasp ? "smile" : "curious", handR: gasp ? [0.3, 1.5, 0.2] : [0.2, 0.62, 0.06], blink: blinkAt(f, 8) }, 0, 8);
      show(S.reporter, { x: 1.2, z: -0.9, yaw: faceTo(1.2, -0.9, TREE[0], TREE[2]), expr: "curious", handL: [-0.08, 1.0, 0.3], handR: [0.05, 1.04, 0.32], blink: blinkAt(f, 6) }, 0, 6);
    } else if (pid === "J3") {
      // the electrician on his step ladder wiring the tree; the rich couple waits (he in a top hat, she in purple)
      S.pine.rotation.y = 0.4;
      S.ladder.visible = true; S.ladder.position.set(TREE[0] + 0.85, 0, TREE[2] + 0.35); S.ladder.rotation.y = -1.2;
      const work = Math.sin(f * 0.5);
      show(S.sparky, { x: TREE[0] + 0.85, z: TREE[2] + 0.35, yaw: faceTo(TREE[0] + 0.85, TREE[2] + 0.35, TREE[0], TREE[2]) + 0.35, expr: "grit", headPitch: -0.1,
        handR: [0.05 + 0.04 * work, 1.15, 0.38], handL: [-0.15, 1.1, 0.36], blink: blinkAt(f, 9) }, 0.6, 9);
      tube(S.lwire, [new THREE.Vector3(TREE[0] + 0.55, 1.75, TREE[2] + 0.4), new THREE.Vector3(TREE[0] + 0.2, 1.4, TREE[2] + 0.62), new THREE.Vector3(TREE[0] + 0.4, 0.4, TREE[2] + 0.55), new THREE.Vector3(TREE[0] + 1.6, 0.01, TREE[2] + 0.9)], 0.006);
      const impatient = f >= 960;
      show(S.richM, { x: 0.15, z: -0.25, yaw: faceTo(0.15, -0.25, TREE[0], TREE[2]), expr: impatient ? "stern" : "neutral", handL: [-0.12, 0.85, 0.22], handR: impatient ? [0.15, 1.3, 0.2] : [0.12, 0.85, 0.22], blink: blinkAt(f, 10) }, 0, 10);
      show(S.richW, { x: 0.6, z: 0.1, yaw: faceTo(0.6, 0.1, TREE[0], TREE[2]), expr: f >= 975 ? "smile" : "curious", handL: [-0.18, 0.75, 0.2], handR: [0.18, 0.75, 0.2], blink: blinkAt(f, 11) }, 0, 11);
      // a few bulbs already glow where he has wired them
      S.bulbs.forEach((b) => { const on = b.order < 0.35 + (f - 890) / 300; b.mesh.material = on ? b.on : b.off; b.glow.visible = on; });
    }
  } else if (loc === "modern") {
    // ---------------- today: a kid pushes the plug into the power strip (at "plug" 1028) -> the LED tree lights up
    S.treeM.g.visible = true;
    const on = sstep((f - 1030) / 5);
    S.leds.forEach((b, k) => { const tw = 0.85 + 0.15 * Math.sin(f * 0.4 + k * 1.7); b.mesh.material = on > 0.5 ? b.on : b.off; b.glow.visible = on > 0.01; (b.glow.material as THREE.SpriteMaterial).opacity = 0.7 * on * tw; });
    S.treeLight.position.set(-0.4, 1.3, -1.0); S.treeLight.intensity = 1.4 * on;
    const KX = 0.45, KZ = -1.12; const push = sstep((f - 1012) / 16);
    const plugP: V3 = [lerp(0.4, 0.45, push), lerp(0.85, 0.665, push), lerp(-1.3, -1.56, push)];
    show(S.kidM, { x: KX, z: KZ, yaw: Math.PI, expr: f >= 1032 ? "smile" : "curious", headPitch: 0.25, lean: 0.12 * push,
      handR: [-0.05, 0.85 - 0.12 * push, 0.3 + 0.2 * push], handL: [-0.2, 0.55, 0.08], blink: blinkAt(f, 12) }, 0, 12);
    S.plug.visible = true; S.plug.position.set(...plugP);
    tube(S.cord, [new THREE.Vector3(plugP[0], plugP[1] + 0.02, plugP[2]), new THREE.Vector3(0.2, 0.62, -1.35), new THREE.Vector3(-0.1, 0.02, -1.4), new THREE.Vector3(-0.6, 0.02, -1.6), new THREE.Vector3(-0.8, 0.25, -1.62)], 0.005);
    // the kid's hand holds the plug (hand IK target follows the plug, in body space: facing -z = yaw PI)
    const toBody = (w: V3): V3 => [-(w[0] - KX) / 0.72, w[1] / 0.72, -(w[2] - KZ) / 0.72];
    S.kidM.pose({ life: [f, 12], x: KX, z: KZ, yaw: Math.PI, expr: f >= 1032 ? "smile" : "curious", headPitch: 0.3, lean: 0.12 * push,
      handR: toBody([plugP[0] + 0.02, plugP[1] + 0.04, plugP[2] + 0.05]), handL: [-0.2, 0.55, 0.08], blink: blinkAt(f, 12) });
    S.kidM.root.scale.setScalar(0.72);
  }
  return <primitive object={S.root} dispose={null} />;
};

export const LightsLayer: React.FC = () => (
  <AbsoluteFill>
    <ThreeCanvas width={1440} height={2560} shadows gl={{ alpha: true, antialias: true, premultipliedAlpha: false }} camera={{ fov: 50, near: 0.02, far: 200 }}>
      <Inner />
    </ThreeCanvas>
  </AbsoluteFill>
);
