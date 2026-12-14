// EP10 "Benedictus" - CHARACTER LAYER ONLY (template: bakken/Film.tsx): our 3D cartoon characters + moving props (the
// flask that falls and cracks but holds, the newspaper, the glass-plastic-glass sandwich, the gas mask, the helmet) on a
// transparent background, each shot with the SAME camera as its Blender plate (shorts/benedictus/plates/plates.py CAMS),
// holdouts for the plate's foreground (plates.ts), shadow-catcher floor, lights matched to the plate.
// Owner 12-13 motion rules: every pose change eases (sstep), head follows the torso 3 f later and hands 5 f later
// (overlapping action, sampled with a lag), idle life on every visible character (Pose.life: breathing, head drift,
// weight shift), blinks. Composited by shorts/benedictus/final/composite.py.
import React, { useMemo } from "react";
import * as THREE from "three";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import { Char3D, blinkAt, Pose, V3 } from "./char3d";
import { talkAt, AUDIO_END } from "./words";
import { PLATES, OS } from "./plates";

export const FPS = 30;
export const BENEDICTUS_FRAMES = Math.ceil(AUDIO_END * FPS);
type PlateId = keyof typeof PLATES.cams;
// shot list: [first frame, plate] - fewer, longer shots (owner 12-13b: ~10-16 per minute), one continuous move each
export const SHOTS: [number, PlateId][] = [
  [0, "B2"], [149, "B1"], [293, "B3"], [395, "B4"], [565, "B5"], [672, "B1"], [762, "S1"], [815, "S2"], [873, "S3"],
  [1000, "B3"], [1165, "B6"], [1302, "S1"], [1369, "W1"], [1440, "W2"], [1520, "F1"], [1643, "M1"], [1745, "M2"], [1834, "M1"],
];
export const shotAt = (f: number) => { let i = 0; while (i + 1 < SHOTS.length && SHOTS[i + 1][0] <= f) i++; return i; };
export const DROP_F = 240, LAND_F = 256; // the flask slips at "knocks", hits the tiles on "it to"

const sstep = (x: number) => { const u = Math.max(0, Math.min(1, x)); return u * u * u * (u * (6 * u - 15) + 10); };
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const lerp3 = (a: V3, b: V3, t: number): V3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const std = (c: string, r = 0.6, m = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m });
const shadowAll = (o: THREE.Object3D) => o.traverse((m) => { (m as THREE.Mesh).castShadow = true; });
/** keyframed value: keys [frame, value]; eased (sstep) between keys */
const kf = (f: number, keys: [number, number][]) => {
  if (f <= keys[0][0]) return keys[0][1];
  for (let i = 0; i + 1 < keys.length; i++) { const [a, va] = keys[i], [b, vb] = keys[i + 1]; if (f < b) return lerp(va, vb, sstep((f - a) / (b - a))); }
  return keys[keys.length - 1][1];
};
const kf3 = (f: number, keys: [number, V3][]): V3 => {
  if (f <= keys[0][0]) return keys[0][1];
  for (let i = 0; i + 1 < keys.length; i++) { const [a, va] = keys[i], [b, vb] = keys[i + 1]; if (f < b) return lerp3(va, vb, sstep((f - a) / (b - a))); }
  return keys[keys.length - 1][1];
};

/** canvas texture: white crack lines (a nearest-neighbour web) on transparent - the dried-film flask */
function crackTex(seed: number, n = 110) {
  const c = document.createElement("canvas"); c.width = 512; c.height = 512; const g = c.getContext("2d")!;
  let k = seed * 7919; const rnd = () => { k = (k * 9301 + 49297) % 233280; return k / 233280; };
  const pts: [number, number][] = []; for (let i = 0; i < n; i++) pts.push([rnd() * 512, rnd() * 512]);
  g.strokeStyle = "rgba(255,255,255,0.95)"; g.lineCap = "round";
  for (const p of pts) {
    const d = pts.map((q) => [Math.hypot(q[0] - p[0], q[1] - p[1]), q] as [number, [number, number]]).sort((a, b) => a[0] - b[0]);
    for (let j = 1; j <= 3; j++) { g.lineWidth = 1.4 + rnd() * 1.4; g.beginPath(); g.moveTo(p[0], p[1]); const q = d[j][1];
      g.quadraticCurveTo((p[0] + q[0]) / 2 + (rnd() - 0.5) * 18, (p[1] + q[1]) / 2 + (rnd() - 0.5) * 18, q[0], q[1]); g.stroke(); }
  }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
/** Erlenmeyer flask (lathe) with a glass body + a crack overlay whose opacity is .crack */
function makeFlask() {
  const prof = [[0, 0], [0.08, 0], [0.086, 0.008], [0.083, 0.02], [0.035, 0.15], [0.022, 0.17], [0.021, 0.24], [0.027, 0.25], [0.024, 0.253]].map(([r, h]) => new THREE.Vector2(r, h));
  const geo = new THREE.LatheGeometry(prof, 40);
  const g = new THREE.Group();
  const glass = new THREE.MeshStandardMaterial({ color: "#a8d4ff", roughness: 0.05, metalness: 0.25, transparent: true, opacity: 0.6, side: THREE.DoubleSide, depthWrite: false, emissive: "#3a6a9a", emissiveIntensity: 0.15 });
  const body = new THREE.Mesh(geo, glass); g.add(body);
  const film = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: "#ffe7b0", roughness: 0.2, transparent: true, opacity: 0.12, side: THREE.FrontSide, depthWrite: false }));
  film.scale.setScalar(1.004); g.add(film);
  const crackM = new THREE.MeshStandardMaterial({ color: "#ffffff", map: crackTex(3), alphaMap: undefined, transparent: true, opacity: 0, roughness: 0.3, depthWrite: false, emissive: "#ffffff", emissiveIntensity: 0.25 });
  crackM.alphaMap = crackM.map; const cr = new THREE.Mesh(geo, crackM); cr.scale.setScalar(1.008); g.add(cr);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.026, 0.004, 8, 24), glass); rim.rotation.x = Math.PI / 2; rim.position.y = 0.251; g.add(rim);
  return { g, crackM };
}
/** a folded newspaper with a headline and a drawn car */
function makePaper() {
  const c = document.createElement("canvas"); c.width = 512; c.height = 360; const x = c.getContext("2d")!;
  x.fillStyle = "#f2ecdc"; x.fillRect(0, 0, 512, 360); x.fillStyle = "#1a1a1a"; x.font = "bold 54px serif"; x.textAlign = "center"; x.fillText("LE JOURNAL", 256, 62);
  x.fillRect(20, 78, 472, 4); x.font = "bold 46px serif"; x.fillText("ACCIDENT !", 256, 136);
  x.strokeStyle = "#1a1a1a"; x.lineWidth = 5; x.strokeRect(150, 160, 212, 120); x.beginPath(); x.moveTo(175, 250); x.lineTo(205, 205); x.lineTo(300, 205); x.lineTo(335, 250); x.closePath(); x.stroke();
  x.beginPath(); x.arc(200, 255, 16, 0, 7); x.arc(310, 255, 16, 0, 7); x.stroke();
  for (let i = 0; i < 9; i++) { x.fillRect(30, 160 + i * 18, 100, 6); x.fillRect(382, 160 + i * 18, 100, 6); }
  const t = new THREE.CanvasTexture(c);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.32), new THREE.MeshStandardMaterial({ map: t, roughness: 0.85, side: THREE.DoubleSide }));
  const g = new THREE.Group(); g.add(m); shadowAll(g); return g;
}
/** WWI gas mask to be worn: grey-green hood shell, round brass-rimmed eyepieces, snout + hose + filter tin */
function makeMask() {
  const g = new THREE.Group(); const hood = std("#76806a", 0.75), brass = std("#c9a24a", 0.3, 0.8);
  const shell = new THREE.Mesh(new THREE.SphereGeometry(0.245, 28, 20, 0, Math.PI * 2, 0, Math.PI * 0.62), hood); shell.rotation.x = Math.PI / 2; shell.scale.set(1, 1, 1.08); g.add(shell);
  for (const s of [-1, 1]) {
    const r = new THREE.Mesh(new THREE.TorusGeometry(0.058, 0.013, 10, 28), brass); r.position.set(s * 0.085, 0.06, 0.232); g.add(r);
    const gl = new THREE.Mesh(new THREE.CircleGeometry(0.056, 28), new THREE.MeshStandardMaterial({ color: "#bfe0ff", roughness: 0.02, metalness: 0.6, emissive: "#9fc8ff", emissiveIntensity: 0.25 })); gl.position.set(s * 0.085, 0.06, 0.236); g.add(gl);
  }
  const sn = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.06, 0.09, 18), hood); sn.rotation.x = Math.PI / 2; sn.position.set(0, -0.08, 0.25); g.add(sn);
  const hose = new THREE.Mesh(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(new THREE.Vector3(0, -0.08, 0.29), new THREE.Vector3(0, -0.25, 0.34), new THREE.Vector3(0.04, -0.4, 0.2)), 16, 0.022, 8), std("#3a3e34", 0.7)); g.add(hose);
  const tin = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.16, 20), std("#5c6640", 0.5, 0.2)); tin.position.set(0.05, -0.47, 0.18); g.add(tin);
  shadowAll(g); return g;
}
/** French Adrian helmet (horizon blue): dome + brim + crest */
function makeHelmet() {
  const g = new THREE.Group(); const m = std("#6d83a0", 0.45, 0.35);
  const d = new THREE.Mesh(new THREE.SphereGeometry(0.255, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2), m); d.scale.set(1, 0.85, 1.1); g.add(d);
  const b = new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.33, 0.015, 32), m); b.scale.set(1, 1, 1.2); g.add(b);
  const c = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.05, 0.42), m); c.position.y = 0.22; g.add(c);
  shadowAll(g); return g;
}
/** spider-web crack decal for the modern windshield (white radial cracks + rings around the impact, faint sky sheen) */
function webTex() {
  const W = 1024, H = 640; const c = document.createElement("canvas"); c.width = W; c.height = H; const g = c.getContext("2d")!;
  const sky = g.createLinearGradient(0, 0, W, H); sky.addColorStop(0, "rgba(200,225,255,0.22)"); sky.addColorStop(0.5, "rgba(200,225,255,0.05)"); sky.addColorStop(1, "rgba(200,225,255,0.18)");
  g.fillStyle = sky; g.fillRect(0, 0, W, H);
  let k = 77; const rnd = () => { k = (k * 9301 + 49297) % 233280; return k / 233280; };
  const cx = W * 0.32, cy = H * 0.42; const N = 16; const ang: number[] = []; const len: number[] = [];
  for (let i = 0; i < N; i++) { ang.push((i / N) * Math.PI * 2 + (rnd() - 0.5) * 0.3); len.push(140 + rnd() * 260); }
  g.strokeStyle = "rgba(255,255,255,0.95)"; g.lineCap = "round"; g.shadowColor = "rgba(255,255,255,0.8)"; g.shadowBlur = 4;
  for (let i = 0; i < N; i++) { g.lineWidth = 3.2; g.beginPath(); g.moveTo(cx, cy); let x = cx, y = cy;
    for (let j = 1; j <= 6; j++) { const r = (len[i] * j) / 6; x = cx + Math.cos(ang[i] + (rnd() - 0.5) * 0.12) * r; y = cy + Math.sin(ang[i] + (rnd() - 0.5) * 0.12) * r; g.lineTo(x, y); } g.stroke(); }
  for (const rr of [22, 48, 82, 125, 175]) { g.lineWidth = 2.2; g.beginPath();
    for (let i = 0; i <= N; i++) { const a = ang[i % N]; if (rr > len[i % N]) { g.moveTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); continue; } const r = rr * (0.85 + rnd() * 0.3); const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r; if (i === 0) g.moveTo(x, y); else g.lineTo(x, y); } g.stroke(); }
  g.fillStyle = "rgba(255,255,255,0.9)"; g.beginPath(); g.arc(cx, cy, 9, 0, 7); g.fill();
  return new THREE.CanvasTexture(c);
}
/** a flat pane (glass or celluloid) for the sandwich */
const pane = (c: string, o: number) => { const m = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.016, 0.24), new THREE.MeshStandardMaterial({ color: c, roughness: 0.05, metalness: 0.2, transparent: true, opacity: o, depthWrite: false }));
  const e = new THREE.LineSegments(new THREE.EdgesGeometry(m.geometry), new THREE.LineBasicMaterial({ color: "#ffffff" })); m.add(e); return m; };

const Inner: React.FC = () => {
  const f = useCurrentFrame();
  const { camera, scene, gl } = useThree();
  const S = useMemo(() => {
    const root = new THREE.Group();
    const ben = new Char3D({ skin: "#efc6a2", hair: "#3a2618", hairStyle: "side", moustache: true, beard: "#3a2618", shirt: "#ffffff", tie: "#c0392b", vest: "#3d5a80", coat: "#f6f6f0", pants: "#3a3a48", limb: "#f6f6f0" });
    const driver = new Char3D({ skin: "#e8b890", hair: "#5a3a22", cap: "#4a3a2a", shirt: "#e8dcc0", vest: "#6a4a2a", noTie: true, pants: "#4a4038", limb: "#6a4a2a", moustache: true });
    const lady = new Char3D({ skin: "#f0c8a8", hair: "#6a3a1a", bun: true, ladyHat: { color: "#f4e4c8", band: "#c0392b", flower: "#ff8ab0" }, shirt: "#f8f4ec", vest: "#7a9ad0", skirt: "#7a9ad0", noTie: true, limb: "#7a9ad0", shoes: "#3a2a2a" });
    const w1 = new Char3D({ skin: "#d8a07a", hair: "#2a1a12", bun: true, ladyHat: { color: "#2f4a3a", band: "#f2d24a", flower: "#ffffff" }, shirt: "#ffffff", vest: "#2f7a5a", skirt: "#2f7a5a", noTie: true, limb: "#2f7a5a", shoes: "#2a1a1a" });
    const w2 = new Char3D({ skin: "#8a5a3c", hair: "#1a1210", bun: true, ladyHat: { color: "#f6efe0", band: "#6a3a8a", flower: "#ffd23a" }, shirt: "#fff4e0", vest: "#b0483a", skirt: "#b0483a", noTie: true, limb: "#b0483a", shoes: "#2a1a1a" });
    const maker = new Char3D({ skin: "#f2c8a4", hair: "#8a8a8a", hat: { color: "#1c1c22", band: "#3a3a44" }, moustache: true, shirt: "#ffffff", tie: "#1f3a6a", vest: "#1c1c22", coat: "#2a2a34", pants: "#2a2a34", limb: "#2a2a34" });
    const sol = new Char3D({ skin: "#e6b48c", hair: "#4a3020", hairStyle: "crew", shirt: "#7f97b8", vest: "#7f97b8", noTie: true, pants: "#7f97b8", limb: "#7f97b8", shoes: "#3a2a1e", moustache: true });
    const sol2 = new Char3D({ skin: "#7a4e34", hair: "#1a1210", hairStyle: "crew", shirt: "#7f97b8", vest: "#7f97b8", noTie: true, pants: "#7f97b8", limb: "#7f97b8", shoes: "#3a2a1e" });
    const sales = new Char3D({ skin: "#f0c4a0", hair: "#c8a060", hairStyle: "side", hat: { color: "#c8b48a", band: "#6a3a2a" }, shirt: "#ffffff", tie: "#e0a020", vest: "#6a7a5a", pants: "#4a4a40", limb: "#6a7a5a" });
    const mod = new Char3D({ skin: "#b07850", hair: "#1a1210", hairStyle: "crew", shirt: "#1fa3a8", vest: "#1fa3a8", noTie: true, pants: "#2f3e5a", limb: "#1fa3a8", shoes: "#f4f4f4" });
    const cast = [ben, driver, lady, w1, w2, maker, sol, sol2, sales, mod];
    for (const c of cast) { root.add(c.root); shadowAll(c.root); }
    // props
    const flask = makeFlask(); shadowAll(flask.g); flask.g.scale.setScalar(1.25); root.add(flask.g);
    const paper = makePaper(); root.add(paper);
    const panes = [pane("#9fd8ff", 0.55), pane("#ffa62a", 0.8), pane("#9fd8ff", 0.55)]; for (const p of panes) root.add(p);
    const felt = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.36), std("#1f5a3a", 0.95)); felt.rotation.x = -Math.PI / 2; felt.position.set(0.3, 0.921, -2.62); felt.receiveShadow = true; root.add(felt);
    const mask = makeMask(); root.add(mask);
    const web = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.94), new THREE.MeshBasicMaterial({ map: webTex(), transparent: true, depthTest: false, depthWrite: false }));
    web.rotation.x = -1.015; web.position.set(0, 1.17 + 0.85 * 0.012, 0.45 + 0.53 * 0.012); web.renderOrder = -0.5; root.add(web);
    const helmet = makeHelmet(); sol.head.add(helmet); helmet.position.set(0, 0.42, -0.01);
    const helmet2 = makeHelmet(); sol2.head.add(helmet2); helmet2.position.set(0, 0.42, -0.01);
    const brush = new THREE.Group(); { const h = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.006, 0.26, 10), std("#c0392b", 0.4)); brush.add(h);
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.012, 0.05, 10), std("#2a62c8", 0.6)); tip.position.y = 0.15; brush.add(tip); shadowAll(brush); root.add(brush); }
    const bandage = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.12, 16), std("#ffffff", 0.8)); bandage.castShadow = true; root.add(bandage);
    const tin = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.18, 18), std("#5c6640", 0.5, 0.2)); tin.castShadow = true; root.add(tin);
    // holdouts per location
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
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(16, 16), sh); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; root.add(floor);
    const walk = new THREE.Mesh(new THREE.PlaneGeometry(16, 2.4), sh); walk.rotation.x = -Math.PI / 2; walk.position.set(0, 0.151, -3.8); walk.receiveShadow = true; root.add(walk);
    const top = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 0.7), sh); top.rotation.x = -Math.PI / 2; top.receiveShadow = true; root.add(top);
    const key = new THREE.DirectionalLight("#fff4e6", 2.1); key.castShadow = true; key.shadow.mapSize.set(2048, 2048);
    const c = key.shadow.camera as THREE.OrthographicCamera; c.left = -5; c.right = 5; c.top = 6; c.bottom = -6; c.far = 40; key.shadow.bias = -0.0005; key.shadow.radius = 6;
    root.add(key, key.target);
    const fill = new THREE.DirectionalLight("#fff2e4", 1.2); root.add(fill, fill.target);
    const hemi = new THREE.HemisphereLight("#eef6ff", "#d8b890", 1.05); root.add(hemi);
    return { web, felt, root, ben, driver, lady, w1, w2, maker, sol, sol2, sales, mod, cast, flask, paper, panes, mask, brush, bandage, tin, holds, floor, walk, top, key, fill, hemi };
  }, []);

  gl.toneMapping = THREE.NeutralToneMapping; gl.toneMappingExposure = 1.0; gl.setClearColor(0x000000, 0); gl.shadowMap.type = THREE.PCFSoftShadowMap;
  scene.background = null;
  const si = shotAt(f); const [, pid] = SHOTS[si]; const C = PLATES.cams[pid] as unknown as { loc: string; pos: V3; look: V3; fov: number }; const loc = C.loc;
  const cam = camera as THREE.PerspectiveCamera;
  cam.position.set(...C.pos); cam.lookAt(...C.look); cam.fov = (2 * Math.atan(OS * Math.tan((C.fov * Math.PI) / 360)) * 180) / Math.PI; cam.near = 0.02; cam.far = 300; cam.updateProjectionMatrix();
  const cp = new THREE.Vector3(...C.pos), lk = new THREE.Vector3(...C.look);
  // lights matched to the plates: key from the window side (+x in every interior), fill from the camera side, hemi
  S.key.position.set(lk.x + 3.0, lk.y + 2.6, lk.z + 0.6); S.key.target.position.copy(lk);
  S.fill.position.copy(cp).add(new THREE.Vector3(-0.4, 0.8, 0)); S.fill.target.position.copy(lk);
  S.key.intensity = 2.0; S.fill.intensity = 1.15; S.hemi.intensity = 1.0;
  if (loc === "street" || loc === "modern") { S.key.position.set(lk.x + 3, lk.y + 5, lk.z + 3); S.key.intensity = 2.3; }
  for (const [k, g] of Object.entries(S.holds)) g.visible = k === loc;
  S.walk.visible = loc === "street"; S.top.visible = false;
  for (const c of S.cast) c.root.visible = false;
  for (const o of [S.flask.g, S.paper, ...S.panes, S.mask, S.brush, S.bandage, S.tin]) o.visible = false;
  S.felt.visible = pid === "B6"; S.web.visible = loc === "modern"; S.flask.crackM.opacity = f >= LAND_F ? 1 : 0;

  const BT = talkAt("BENEDICTUS", f);
  const show = (c: Char3D, p: Pose, y = 0, seed = 1) => { c.root.visible = true; c.pose({ life: [f, seed], ...p }); c.root.position.y = y; c.root.updateWorldMatrix(true, true); };
  const hand = (c: Char3D, h: V3) => { const v = new THREE.Vector3(...h); c.body.localToWorld(v); return v; };
  const faceFrom = (ref: PlateId, x: number, z: number) => { const r = PLATES.cams[ref].pos as unknown as V3; return Math.atan2(r[0] - x, r[2] - z); };
  const lag = (n: number) => f - n; // overlapping action: head samples the timeline n frames late, hands later still

  if (loc === "lab") {
    const SX = -1.45, SZ = -2.2; // his spot at the shelves
    const toShelf = Math.PI, toB3 = faceFrom("B3", SX, SZ);
    if (f < 293) {
      // B1: reaches up to the top shelf (flask), takes it, half-turns toward the room - it slips at "knocks"
      const yaw = kf(f, [[149, toShelf], [205, toShelf], [228, toShelf - 1.9]]);
      const hr = (g: number) => kf3(g, [[149, [0.2, 0.9, 0.2]], [170, [0.12, 1.78, 0.52]], [200, [0.12, 1.78, 0.52]], [222, [0.22, 1.25, 0.36]], [DROP_F, [0.24, 1.2, 0.38]], [DROP_F + 6, [0.3, 1.05, 0.45]]]);
      const shock = f >= LAND_F;
      show(S.ben, { x: SX, z: SZ, yaw, headPitch: kf(lag(3), [[149, -0.1], [170, -0.35], [205, -0.3], [228, 0.05], [LAND_F, 0.35]]), headYaw: shock ? 0 : 0,
        expr: shock ? "shock" : "curious", bounce: shock && f < LAND_F + 10 ? 0.03 * Math.exp(-(f - LAND_F) / 3) : 0,
        handR: hr(lag(5)), handL: shock ? [-0.3, 1.25, 0.32] : [-0.2, 0.9, 0.2], blink: shock ? false : blinkAt(f, 3) }, 0, 1);
      if (f < DROP_F) { S.flask.g.visible = true; const h = hand(S.ben, hr(lag(5))); if (f < 186) S.flask.g.position.set(-1.36, 1.851, -2.78); else S.flask.g.position.set(h.x, h.y - 0.07, h.z); S.flask.g.rotation.set(0, 0, 0); }
      else if (f < LAND_F + 4) { // the fall (behind the counter on landing)
        const u = Math.min(1, (f - DROP_F) / (LAND_F - DROP_F)); const h0 = hand(S.ben, hr(DROP_F));
        S.flask.g.visible = true; S.flask.g.position.set(lerp(h0.x, -1.35, u), Math.max(0.0, lerp(h0.y - 0.07, 0.0, u * u)), lerp(h0.z, -2.0, u)); S.flask.g.rotation.set(u * 2.2, 0, u * 1.2);
      }
    } else if (f < 672 || (f >= 1000 && f < 1165)) {
      // B3 / B5: at the shelves, facing the lens; holds the cracked flask (293-672); later reads the newspaper (1000-1165)
      if (f < 672) {
        const up = sstep((f - 296) / 12);
        const hR: V3 = [lerp(0.2, 0.28, up), lerp(0.9, 1.04, up), lerp(0.25, 0.36, up)], hL: V3 = [lerp(-0.2, 0.1, up), lerp(0.9, 1.0, up), lerp(0.25, 0.36, up)];
        const look = f < 330 ? 0.45 : f < 372 ? 0.2 : f < 565 ? 0.05 : 0.4; // looks at the flask, then at us, then at the flask again (B5)
        show(S.ben, { x: SX, z: SZ, yaw: toB3 - 0.12, headPitch: kf(lag(3), [[293, 0.45], [330, 0.45], [345, 0.12], [372, 0.05], [565, 0.05], [580, 0.4]]) + look * 0, headTilt: f >= 330 && f < 372 ? 0.12 : 0,
          expr: f < 330 ? "shock" : f < 395 ? "curious" : "smile", talk: BT, handR: hR, handL: hL, blink: blinkAt(f, 3) }, 0, 1);
        S.flask.g.visible = true; const h = hand(S.ben, hR); S.flask.g.position.set(h.x, h.y - 0.015, h.z);
        S.flask.g.rotation.set(0.15, f * 0.006 + (f >= 565 ? (f - 565) * 0.01 : 0), 0.1);
      } else {
        // 1000: reading the newspaper; 1054 "The flask!" lowers it and turns to the shelf; 1090 "Glass, plastic, glass" stacks his hands
        const read = f < 1054; const lower = sstep((f - 1056) / 8);
        const count = f >= 1090 ? (f < 1106 ? 1 : f < 1137 ? 2 : 3) : 0;
        const st = (n: number): V3 => [0, 0.98 + n * 0.07, 0.34];
        let hR: V3, hL: V3;
        if (read) { hR = [0.16, 1.06, 0.36]; hL = [-0.16, 1.06, 0.36]; }
        else if (count === 0) { hR = lerp3([0.16, 1.06, 0.36], [0.22, 0.95, 0.22], lower); hL = lerp3([-0.16, 1.06, 0.36], [-0.48, 1.3, 0.32], lower); }
        else { const pump = Math.max(0, Math.sin(((f - 1090) / 16) * Math.PI)) * 0.02; hL = [-0.12, 0.98 + pump, 0.34]; hR = count === 2 ? [0.12, 1.05 + pump, 0.34] : count === 3 ? [0.1, 1.12, 0.34] : [0.12, 0.99, 0.36]; void st; }
        show(S.ben, { x: SX, z: SZ, yaw: read ? toB3 - 0.1 : kf(f, [[1054, toB3 - 0.1], [1064, toB3 - 0.5], [1086, toB3 - 0.5], [1094, toB3]]), headPitch: read ? 0.28 : kf(lag(3), [[1054, 0.28], [1062, -0.05]]),
          headYaw: f >= 1054 && f < 1088 ? -0.45 : 0, expr: read ? (f < 1020 ? "curious" : "nervous") : "smile", talk: BT,
          bounce: f >= 1054 && f < 1064 ? 0.025 * Math.exp(-(f - 1054) / 3) : 0, handR: hR, handL: hL, blink: read ? blinkAt(f, 3) : false }, 0, 1);
        if (f < 1074) { S.paper.visible = true; const a = hand(S.ben, read ? [0, 1.07, 0.38] : lerp3([0, 1.07, 0.38], [0.05, 0.6, 0.45], sstep((f - 1056) / 14)));
          S.paper.position.copy(a); S.paper.position.y += 0.06; S.paper.rotation.set(-0.35 - (read ? 0 : sstep((f - 1056) / 14) * 0.9), S.ben.root.rotation.y + Math.PI, 0); S.paper.rotateY(Math.PI); }
      }
    } else if (f >= 672 && f < 762) {
      // B1: puts the flask down on the counter, walks to the easel, paints a stroke ("He was also a painter")
      const P0: [number, number] = [SX, SZ], P1: [number, number] = [0.05, -1.45];
      const u = sstep((f - 682) / 34); const x = lerp(P0[0], P1[0], u), z = lerp(P0[1], P1[1], u) - Math.sin(u * Math.PI) * 0.2;
      const walking = f > 682 && f < 716; const toEasel = Math.atan2(0.62 - P1[0], -1.85 - P1[1]);
      const yaw = walking ? Math.atan2(P1[0] - P0[0], P1[1] - P0[1]) : f < 682 ? toB3 - 0.5 : toEasel;
      const paint = f >= 722 ? Math.sin((f - 722) * 0.35) * 0.06 : 0;
      show(S.ben, { x, z, yaw, walk: walking ? (f - 682) / 14 : undefined, expr: f >= 720 ? "smile" : "curious", headPitch: 0.05,
        handR: f >= 718 ? [0.22, 1.25 + paint, 0.45] : [0.2, 0.9, 0.2], handL: f >= 718 ? [-0.1, 1.0, 0.25] : [-0.2, 0.9, 0.2], blink: blinkAt(f, 3) }, 0, 1);
      S.flask.g.visible = true; S.flask.g.position.set(-1.0, 0.92, -1.5); S.flask.g.rotation.set(0, 0.4, 0);
      if (f >= 718) { S.brush.visible = true; const h = hand(S.ben, [0.22, 1.25 + paint, 0.45]); S.brush.position.copy(h); S.brush.rotation.set(0.9, S.ben.root.rotation.y, 0.3); }
    } else if (f >= 1165 && f < 1302) {
      // B6: the sandwich - glass, then a sheet of celluloid, then glass, pressed together ("Triplex")
      const X = 0.3, Y = 0.925, Z = -2.62;
      const drops = [1168, 1188, 1206];
      S.panes.forEach((p, i) => { const u = sstep((f - drops[i]) / 12); p.visible = f >= drops[i] - 2; const press = f >= 1262 ? sstep((f - 1262) / 6) * 0.004 * i : 0;
        p.position.set(X + (1 - u) * (i === 1 ? -0.25 : 0.25), Y + 0.01 + i * 0.017 + (1 - u) * 0.18 - press, Z); p.rotation.set(0, (1 - u) * 0.5 * (i % 2 ? 1 : -1), (1 - u) * 0.2); });
    }
  } else if (loc === "street") {
    if (f < 1000 && f < 873) {
      // S1/S2: a driver sits in the red tourer (front seat), a lady walks past on the pavement
      show(S.driver, { x: -1.95, z: -1.88, yaw: Math.PI / 2 + 0.25, headYaw: pid === "S2" ? -0.5 : 0, expr: "smile", handR: [0.12, 0.98, 0.35], handL: [-0.12, 0.98, 0.35], blink: blinkAt(f, 5) }, 0.55, 2);
      if (pid === "S1") { const u = (f - 762) / 53; show(S.lady, { x: lerp(0.6, -0.6, u), z: -4.0, yaw: -Math.PI / 2, walk: (f - 762) / 16, expr: "smile", handR: [0.18, 0.85, 0.12], handL: [-0.18, 0.85, 0.12], blink: blinkAt(f, 6) }, 0.15, 3); }
    } else if (f < 1000) {
      // S3: the crash - two women on the pavement, one holding her cut (bandaged) forearm, the other comforting her
      const toC = faceFrom("S3", 4.55, -1.45);
      show(S.w1, { x: 4.55, z: -1.45, yaw: toC + 0.25, headPitch: 0.25, headYaw: 0.2, expr: "nervous", handL: [-0.05, 1.0, 0.32], handR: [0.12, 1.05, 0.3], blink: blinkAt(f, 7) }, 0, 4);
      S.bandage.visible = true; { const a = hand(S.w1, [-0.05, 1.0, 0.32]), b = hand(S.w1, [0.12, 1.05, 0.3]); S.bandage.position.copy(a.clone().lerp(b, 0.45)); S.bandage.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize()); }
      show(S.w2, { x: 5.05, z: -1.8, yaw: Math.atan2(4.55 - 5.05, -1.45 - -1.8) - 0.2, headPitch: 0.1, expr: "nervous", handL: [-0.25, 1.2, 0.25], handR: [0.2, 0.9, 0.2], blink: blinkAt(f, 8) }, 0, 5);
    } else {
      // 1302: the car maker in a top hat beside the red tourer - arms crossed, shakes his head ("Not interested")
      const shake = f >= 1334 ? Math.sin((f - 1334) * 0.55) * 0.32 * Math.exp(-(f - 1334) / 30) : 0;
      show(S.maker, { x: -0.35, z: -0.55, yaw: faceFrom("S1", -0.35, -0.55) - 0.15, headYaw: shake, headPitch: -0.08, expr: f < 1330 ? "curious" : "stern",
        handR: kf3(lag(5), [[1302, [0.2, 0.9, 0.2]], [1318, [-0.1, 1.1, 0.26]]]), handL: kf3(lag(5), [[1302, [-0.2, 0.9, 0.2]], [1318, [0.1, 1.06, 0.24]]]), blink: blinkAt(f, 9) }, 0, 6);
      show(S.driver, { x: -1.95, z: -1.88, yaw: Math.PI / 2 + 0.25, headYaw: 0.3, expr: "neutral", handR: [0.12, 0.98, 0.35], handL: [-0.12, 0.98, 0.35], blink: blinkAt(f, 5) }, 0.55, 2);
    }
  } else if (loc === "depot") {
    // soldier 1 behind the table; picks the mask up (1446) and puts it on (1478-1494); soldier 2 by the shelves with a tin
    const X = 0.12, Z = -2.3; const toW = faceFrom("W1", X, Z);
    const pick = sstep((f - 1446) / 14), on = sstep((f - 1476) / 18);
    const hR: V3 = f < 1446 ? [0.2, 0.9, 0.22] : on > 0 ? lerp3([0.1, 1.08, 0.42], [0.2, 1.5, 0.2], on) : lerp3([0.15, 0.88, 0.62], [0.1, 1.08, 0.42], sstep((f - 1460) / 12));
    const hL: V3 = f < 1446 ? [-0.2, 0.9, 0.22] : on > 0 ? lerp3([-0.1, 1.08, 0.42], [-0.2, 1.5, 0.2], on) : lerp3([-0.15, 0.88, 0.62], [-0.1, 1.08, 0.42], sstep((f - 1460) / 12));
    show(S.sol, { x: X, z: Z, yaw: toW, lean: f >= 1440 && f < 1462 ? 0.25 * Math.sin(pick * Math.PI) : 0, headPitch: kf(lag(3), [[1369, 0.05], [1440, 0.35], [1468, 0.1], [1478, 0]]),
      expr: "stern", handR: hR, handL: hL, blink: blinkAt(f, 11) }, 0, 7);
    S.mask.visible = true;
    if (f < 1446) { S.mask.position.set(X, 0.9, -1.62); S.mask.rotation.set(-Math.PI / 2, 0, 0); S.mask.scale.setScalar(0.92); }
    else if (on < 1) { const a = hand(S.sol, hR), b = hand(S.sol, hL); const mid = a.clone().lerp(b, 0.5); const hd = new THREE.Vector3(0, 0, 0); S.sol.head.localToWorld(hd.set(0, 0.25, 0.02));
      S.mask.position.copy(mid.clone().lerp(hd, on)); S.mask.position.y += 0.04 * (1 - on); S.mask.rotation.set(lerp(-Math.PI / 2 + 0.6 * pick, 0, on), S.sol.root.rotation.y, 0); S.mask.scale.setScalar(0.92); }
    else { const hd = new THREE.Vector3(0, 0.25, 0.02); S.sol.head.localToWorld(hd); S.mask.position.copy(hd); S.mask.rotation.set(0, S.sol.root.rotation.y, 0); S.mask.scale.setScalar(0.92); }
    if (pid === "W1") { show(S.sol2, { x: 1.35, z: -2.25, yaw: faceFrom("W1", 1.35, -2.25) - 0.6, headPitch: 0.15, expr: "smile", handR: [0.12, 1.05, 0.35], handL: [-0.12, 1.05, 0.35], blink: blinkAt(f, 12) }, 0, 8);
      S.tin.visible = true; const t = hand(S.sol2, [0, 1.07, 0.37]); S.tin.position.copy(t); }
  } else if (loc === "showroom") {
    // the salesman presents the Model A
    const sweep = sstep((f - 1535) / 16);
    show(S.sales, { x: 1.6, z: 1.15, yaw: faceFrom("F1", 1.6, 1.15) + 0.5, headYaw: kf(lag(3), [[1520, -0.4], [1590, -0.4], [1606, 0.5]]), expr: "smile",
      handR: [0.2, 0.9, 0.2], handL: lerp3([-0.2, 0.9, 0.2], [-0.42, 1.18, 0.32], sweep), blink: blinkAt(f, 13) }, 0.12, 9);
  } else if (loc === "modern") {
    // the driver beside the cracked windshield: looks at it, relieved, points; then turns to us and shrugs (question)
    const X = 1.3, Z = 0.55; const ask = f >= 1838;
    const toWs = Math.atan2(0.0 - X, 0.45 - Z), toM = faceFrom("M1", X, Z);
    show(S.mod, { x: X, z: Z, yaw: ask ? kf(f, [[1838, toWs + 0.9], [1852, toM]]) : toWs + 0.9, headYaw: ask ? 0 : -0.35, headPitch: ask ? 0 : 0.1,
      expr: ask ? "smile" : f < 1690 ? "nervous" : "relief",
      handR: ask ? kf3(lag(5), [[1838, [0.3, 1.2, 0.4]], [1856, [0.42, 1.12, 0.3]]]) : f >= 1675 ? [0.3, 1.35, 0.5] : [0.2, 0.9, 0.2],
      handL: ask ? kf3(lag(5), [[1838, [-0.2, 0.9, 0.2]], [1856, [-0.42, 1.12, 0.3]]]) : [-0.2, 0.92, 0.22], blink: blinkAt(f, 14) }, 0, 10);
  }
  if (pid === "B2" || pid === "B4") S.ben.root.visible = false; // the hook insert and the bottle insert are empty of people
  return <primitive object={S.root} dispose={null} />;
};

export const BenedictusLayer: React.FC = () => (
  <AbsoluteFill>
    <ThreeCanvas width={1440} height={2560} shadows gl={{ alpha: true, antialias: true, premultipliedAlpha: false }} camera={{ fov: 50, near: 0.02, far: 300 }}>
      <Inner />
    </ThreeCanvas>
  </AbsoluteFill>
);
