// EP21 "Why do we drop a ball?" (loop format, 34 s) - CHARACTER LAYER (template: norad/Film.tsx): cast + everything that
// moves (falling hot ash, fireworks, the 700 lb ball + ropes, waiters' lit hats, today's crystal ball) over the Blender
// plates of shorts/nyeball/plates/plates.py; composited by shorts/nyeball/final/composite.py.
// New lever (EP17-19 median < 2,000): a wider, spectacular night world + much bigger expressive eyes (char3d.ts).
import React, { useMemo } from "react";
import * as THREE from "three";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import { Char3D, blinkAt, Pose, V3 } from "./char3d";
import { PLATES, OS } from "./plates";

export const FPS = 30;
export const NYE_FRAMES = 1020;
type PlateId = keyof typeof PLATES.cams;
export const SHOTS: [number, PlateId][] = [
  [0, "S1"], [62, "S4"], [133, "S2"], [237, "S3"], [278, "S4"], [323, "O1"], [431, "R1"], [528, "S2"], [577, "S1"], [610, "R1"],
  [691, "R2"], [763, "C1"], [848, "M1"], [941, "S1"],
];
export const shotAt = (f: number) => { let i = 0; while (i + 1 < SHOTS.length && SHOTS[i + 1][0] <= f) i++; return i; };
const sstep = (x: number) => { const u = Math.max(0, Math.min(1, x)); return u * u * u * (u * (6 * u - 15) + 10); };
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const std = (c: string, r = 0.6, m = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m });
const shadowAll = (o: THREE.Object3D) => o.traverse((m) => { (m as THREE.Mesh).castShadow = true; });
const hash = (k: number) => { const s = Math.sin(k * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
let GLOWTEX: THREE.Texture | null = null;
function glowTex() {
  if (!GLOWTEX) { const c = document.createElement("canvas"); c.width = c.height = 128; const g = c.getContext("2d")!;
    const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, "rgba(255,255,255,1)"); r.addColorStop(0.2, "rgba(255,255,255,0.55)"); r.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = r; g.fillRect(0, 0, 128, 128); GLOWTEX = new THREE.CanvasTexture(c); }
  return GLOWTEX;
}
const glowSprite = (color: string, add = true) => new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending, depthWrite: false, transparent: true }));
const op = (s: THREE.Sprite, v: number) => { (s.material as THREE.SpriteMaterial).opacity = v; };

// ---------------------------------------------------------------- hats
function onHead(c: Char3D, o: THREE.Object3D, y = 0.4, tilt = 0) { o.position.set(0, y, -0.01); o.rotation.x = -0.16; o.rotation.z = tilt; c.head.add(o); shadowAll(o); }
function topHat(col = "#101014", band = "#8a1020") { const g = new THREE.Group(); const m = new THREE.MeshPhysicalMaterial({ color: col, roughness: 0.35, sheen: 0.6, sheenColor: new THREE.Color("#8090c0") });
  const pts = [[0, 0.3], [0.185, 0.3], [0.19, 0.28], [0.168, 0.15], [0.178, 0.02], [0.29, 0.0], [0.3, 0.012], [0.295, -0.012], [0.17, -0.012]].map(([r, y]) => new THREE.Vector2(r, y));
  const t = new THREE.Mesh(new THREE.LatheGeometry(pts, 40), m); m.side = THREE.DoubleSide; g.add(t);
  const b = new THREE.Mesh(new THREE.CylinderGeometry(0.176, 0.182, 0.05, 36, 1, true), std(band, 0.5)); b.position.y = 0.045; g.add(b); return g; }
function bowler(col: string, band = "#101014") { const g = new THREE.Group(); const m = std(col, 0.7); m.side = THREE.DoubleSide;
  const pts = [[0, 0.19], [0.08, 0.18], [0.15, 0.13], [0.185, 0.03], [0.185, 0.0], [0.265, 0.012], [0.28, 0.035], [0.27, 0.0], [0.17, -0.014]].map(([r, y]) => new THREE.Vector2(r, y));
  g.add(new THREE.Mesh(new THREE.LatheGeometry(pts, 40), m)); const b = new THREE.Mesh(new THREE.CylinderGeometry(0.187, 0.189, 0.035, 36, 1, true), std(band, 0.5)); b.position.y = 0.02; g.add(b); return g; }
function copHelmet() { const g = new THREE.Group(); const m = std("#16244e", 0.55); m.side = THREE.DoubleSide;
  const pts = [[0, 0.27], [0.07, 0.255], [0.14, 0.19], [0.182, 0.08], [0.19, 0.0], [0.25, -0.02], [0.262, -0.01], [0.245, -0.035], [0.17, -0.02]].map(([r, y]) => new THREE.Vector2(r, y));
  g.add(new THREE.Mesh(new THREE.LatheGeometry(pts, 40), m)); const s = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.014, 6), std("#ffd63a", 0.25, 0.8)); s.rotation.x = Math.PI / 2 - 0.35; s.position.set(0, 0.09, 0.185); g.add(s); return g; }
function flatCap(col: string) { const g = new THREE.Group(); const m = std(col, 0.85); const a = new THREE.Mesh(new THREE.SphereGeometry(0.21, 30, 12, 0, 7, 0, 1.35), m); a.scale.set(1.08, 0.5, 1.12); a.position.y = 0.0; g.add(a);
  const pk = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.016, 24, 1, false, -Math.PI / 2, Math.PI), m); pk.position.set(0, 0.03, 0.16); pk.rotation.x = 0.2; pk.scale.set(1.25, 1, 0.85); g.add(pk); return g; }
function ladyHat(col: string, feather: string) { const g = new THREE.Group(); const m = std(col, 0.75); m.side = THREE.DoubleSide;
  const pts = [[0, 0.15], [0.14, 0.14], [0.17, 0.02], [0.36, 0.005], [0.38, 0.03], [0.37, -0.01], [0.16, -0.012]].map(([r, y]) => new THREE.Vector2(r, y)); g.add(new THREE.Mesh(new THREE.LatheGeometry(pts, 44), m));
  const b = new THREE.Mesh(new THREE.CylinderGeometry(0.172, 0.176, 0.05, 36, 1, true), std("#ffd63a", 0.5)); b.position.y = 0.04; g.add(b);
  for (let k = 0; k < 3; k++) { const f = new THREE.Mesh(new THREE.SphereGeometry(0.06, 14, 10), std(feather, 0.9)); f.scale.set(0.5, 2.0, 0.9); f.position.set(-0.15 + k * 0.03, 0.17 + k * 0.03, 0.02 - k * 0.05); f.rotation.z = 0.5 - k * 0.2; g.add(f); } return g; }
/** the waiters' real 1907 gag: a battery-powered top hat with "1908" in tiny bulbs */
function litHat() { const g = topHat("#0c0c12", "#0c0c12"); const mk = (on: boolean) => { const c = document.createElement("canvas"); c.width = 1024; c.height = 460; const x = c.getContext("2d")!;
    // "1908" as rows of tiny bulbs: the digits are sampled from a bold glyph mask on a dot grid
    const m = document.createElement("canvas"); m.width = 1024; m.height = 460; const y = m.getContext("2d")!; y.font = "900 430px Arial, sans-serif"; y.textAlign = "center"; y.textBaseline = "middle"; y.fillText("1908", 512, 245, 1000); const d = y.getImageData(0, 0, 1024, 460).data;
    if (on) { x.font = y.font; x.textAlign = "center"; x.textBaseline = "middle"; x.shadowColor = "#ff9a18"; x.shadowBlur = 30; x.fillStyle = "rgba(255,140,20,0.55)"; x.fillText("1908", 512, 245, 1000); x.shadowBlur = 0; }
    for (let v = 14; v < 460; v += 25) for (let u = 14; u < 1024; u += 25) if (d[(v * 1024 + u) * 4 + 3] > 128) { x.fillStyle = on ? "#fff3b0" : "#6a5c40"; x.beginPath(); x.arc(u, v, on ? 11 : 8, 0, 7); x.fill(); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const w = 2.3; const q = new THREE.Mesh(new THREE.CylinderGeometry(0.194, 0.188, 0.2, 40, 1, true, -w / 2, w), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false })); q.position.y = 0.165; q.renderOrder = 3; g.add(q); return q; };
  mk(false); return { g, on: [mk(true)] as THREE.Object3D[] }; }

// ---------------------------------------------------------------- balls
/** 1907: iron + wood sphere (ribs, bands) with 100 bulbs */
function ball1907(R: number) {
  const g = new THREE.Group(); const wood = document.createElement("canvas"); wood.width = 1024; wood.height = 512; const x = wood.getContext("2d")!; x.fillStyle = "#6e3516"; x.fillRect(0, 0, 1024, 512);
  for (let k = 0; k < 900; k++) { x.strokeStyle = hash(k) > 0.5 ? "rgba(40,16,4,0.35)" : "rgba(190,110,50,0.25)"; x.lineWidth = 1 + hash(k + 9) * 2; const X = hash(k * 3) * 1024; x.beginPath(); x.moveTo(X, 0); x.bezierCurveTo(X + 8, 170, X - 8, 340, X + 4, 512); x.stroke(); }
  x.strokeStyle = "#1e0c04"; x.lineWidth = 5; for (let k = 0; k < 24; k++) { x.beginPath(); x.moveTo(k * 1024 / 24, 0); x.lineTo(k * 1024 / 24, 512); x.stroke(); }
  const t = new THREE.CanvasTexture(wood); t.colorSpace = THREE.SRGBColorSpace; g.add(new THREE.Mesh(new THREE.SphereGeometry(R, 64, 40), new THREE.MeshStandardMaterial({ map: t, roughness: 0.45 })));
  const iron = std("#3a3f4a", 0.35, 0.85);
  for (let k = 0; k < 6; k++) { const m = new THREE.Mesh(new THREE.TorusGeometry(R * 1.01, R * 0.028, 10, 72), iron); m.rotation.y = (k * Math.PI) / 6; g.add(m); }
  for (const la of [-0.6, 0, 0.6]) { const m = new THREE.Mesh(new THREE.TorusGeometry(R * 1.012 * Math.cos(la), R * 0.032, 10, 72), iron); m.rotation.x = Math.PI / 2; m.position.y = R * 1.01 * Math.sin(la); g.add(m); }
  const on: { b: THREE.Mesh; s: THREE.Sprite; k: number }[] = []; const off = std("#c9b98a", 0.15);
  for (let k = 0; k < 100; k++) { const y = 1 - (2 * (k + 0.5)) / 100, r = Math.sqrt(1 - y * y), a = k * 2.39996; const p = new THREE.Vector3(r * Math.cos(a), y, r * Math.sin(a)).multiplyScalar(R * 1.07);
    const so = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.024, R * 0.03, R * 0.07, 10), iron); so.position.copy(p).multiplyScalar(0.965); so.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), p.clone().normalize()); g.add(so);
    const d = new THREE.Mesh(new THREE.SphereGeometry(R * 0.046, 12, 10), off); d.position.copy(p); g.add(d);
    const b = new THREE.Mesh(new THREE.SphereGeometry(R * 0.052, 12, 10), new THREE.MeshBasicMaterial({ color: "#fff0b0" })); b.position.copy(p); g.add(b); const s = glowSprite("#ffa628"); s.position.copy(p).multiplyScalar(1.03); s.scale.setScalar(R * 0.42); op(s, 0.75); g.add(s); on.push({ b, s, k }); }
  const top = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.12, R * 0.2, R * 0.16, 20), iron); top.position.y = R * 1.06; g.add(top); const bt = top.clone(); bt.rotation.x = Math.PI; bt.position.y = -R * 1.06; g.add(bt); shadowAll(g);
  return { g, light: (u: number) => on.forEach((o) => { const v = o.k / 100 < u; o.b.visible = v; o.s.visible = v; }) };
}
/** today's ball: a sphere of round crystals over colour-changing LEDs (our own simplified drawing) */
function ballNow(R: number) {
  const g = new THREE.Group(); g.add(new THREE.Mesh(new THREE.SphereGeometry(R * 0.97, 48, 32), std("#10142a", 0.3, 0.7))); const N = 520;
  const im = new THREE.InstancedMesh(new THREE.CylinderGeometry(R * 0.055, R * 0.075, R * 0.05, 14), new THREE.MeshBasicMaterial({ color: "#ffffff" }), N);
  const rim = new THREE.InstancedMesh(new THREE.TorusGeometry(R * 0.074, R * 0.011, 6, 18), std("#e8f0ff", 0.12, 0.9), N); const P: THREE.Vector3[] = []; const M = new THREE.Matrix4(), q = new THREE.Quaternion(), q2 = new THREE.Quaternion();
  for (let k = 0; k < N; k++) { const y = 1 - (2 * (k + 0.5)) / N, r = Math.sqrt(1 - y * y), a = k * 2.39996; const n = new THREE.Vector3(r * Math.cos(a), y, r * Math.sin(a)); P.push(n); q.setFromUnitVectors(new THREE.Vector3(0, 1, 0), n); q2.setFromUnitVectors(new THREE.Vector3(0, 0, 1), n);
    M.compose(n.clone().multiplyScalar(R), q, new THREE.Vector3(1, 1, 1)); im.setMatrixAt(k, M); M.compose(n.clone().multiplyScalar(R * 1.02), q2, new THREE.Vector3(1, 1, 1)); rim.setMatrixAt(k, M); im.setColorAt(k, new THREE.Color("#fff")); }
  g.add(im, rim); const halo = glowSprite("#b060ff"); halo.scale.setScalar(R * 4.4); op(halo, 0.38); g.add(halo);
  const tint = (f: number) => { const c = new THREE.Color(); P.forEach((n, k) => { const h = (0.55 + 0.22 * Math.sin(n.y * 3 + f * 0.09) + 0.16 * Math.sin(n.x * 4 - f * 0.07)) % 1; const tw = hash(k + Math.floor(f / 4) * 17) > 0.93 ? 1 : 0; c.setHSL((h + 1) % 1, 0.95, 0.5 + 0.12 * Math.sin(n.y * 9 - f * 0.25) + tw * 0.4); im.setColorAt(k, c); }); im.instanceColor!.needsUpdate = true; };
  return { g, tint };
}
function rope(mat: THREE.Material, r = 0.014) { return new THREE.Mesh(new THREE.CylinderGeometry(r, r, 1, 8), mat); }
function between(m: THREE.Mesh, a: THREE.Vector3, b: THREE.Vector3) { const d = b.clone().sub(a); m.visible = true; m.position.copy(a).addScaledVector(d, 0.5); m.scale.set(1, d.length(), 1); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); }

const POLE: V3 = [0.6, 0, -1.9]; const TOWER = new THREE.Vector3(0, 72, -121);
const NB = 9, NS = 34; // firework bursts x sparks
const Inner: React.FC = () => {
  const f = useCurrentFrame(); const { camera, scene, gl } = useThree();
  const S = useMemo(() => {
    const root = new THREE.Group(); const K = (o: ConstructorParameters<typeof Char3D>[0]) => { const c = new Char3D({ pants: "#141216", shoes: "#141216", ...o }); root.add(c.root); shadowAll(c.root); return c; };
    const man = K({ skin: "#fdf3ec", hair: "#4a2412", moustache: true, vest: "#1d5fae", shirt: "#f4f1e8", tie: "#ffd63a" }); onHead(man, topHat());
    const lady = K({ skin: "#fdf3ee", hair: "#a03a14", female: true, hairDo: "bob", lips: "#d0142e", vest: "#c01838", shirt: "#c01838", noTie: true, skirt: "#c01838" }); onHead(lady, ladyHat("#7a0f28", "#fff2e0"), 0.415);
    const boy = K({ skin: "#fdf4ee", hair: "#6a3a18", hairStyle: "crew", vest: "#1f8a5a", shirt: "#1f8a5a", noTie: true, scale: 0.86 }); onHead(boy, flatCap("#c98a1a"), 0.36);
    const cop = K({ skin: "#fdf1ea", hair: "#2a1a10", moustache: true, vest: "#1c3170", shirt: "#1c3170", noTie: true }); onHead(cop, copHelmet());
    const boss = K({ skin: "#fdf2ea", hair: "#5a5048", hairStyle: "side", glasses: false, moustache: true, vest: "#5a1f6e", shirt: "#ffffff", tie: "#101014" });
    const elec = K({ skin: "#fdf3ec", hair: "#c2601c", hairStyle: "side", vest: "#e0a018", shirt: "#2a6fb8", noTie: true }); onHead(elec, flatCap("#2a4a86"), 0.36);
    const crew = ["#b02a1e", "#1f7a4a", "#2a5aa8", "#c98a1a"].map((c, k) => { const m = K({ skin: "#fcf0e8", hair: ["#2a1a10", "#8a4a1c", "#4a2412", "#1a1210"][k], hairStyle: "crew", vest: c, shirt: c, noTie: true, moustache: k === 1 }); onHead(m, k % 2 ? bowler("#3a2a20") : flatCap(["#3a4a66", "", "#7a3a1c"][k] || "#444"), k % 2 ? 0.385 : 0.36); return m; });
    const waiters = [0, 1, 2].map((k) => { const w = K({ skin: "#fdf3ec", hair: ["#2a1a10", "#a0501c", "#1a1210"][k], vest: "#15151c", shirt: "#ffffff", tie: "#ffffff", moustache: k === 0 }); const h = litHat(); onHead(w, h.g); return { w, h }; });
    const now = K({ skin: "#fdf3ee", hair: "#3a1c10", female: true, hairDo: "bob", lips: "#e0204a", vest: "#12b0b0", shirt: "#12b0b0", noTie: true });
    const folk = ["#c01838", "#1d5fae", "#1f8a5a", "#c98a1a", "#6a2a8a", "#b0481a", "#2a8a9a", "#8a1f3a"].map((c, k) => { const m = K({ skin: "#fcf1ea", hair: ["#2a1a10", "#8a4a1c", "#5a2a12"][k % 3], female: k % 3 === 1, hairDo: k % 3 === 1 ? "bob" : null, vest: c, shirt: c, noTie: true, skirt: k % 3 === 1 ? c : null }); onHead(m, k % 3 === 1 ? ladyHat(c, "#fff2e0") : k % 2 ? bowler("#2a2420") : topHat("#14141a", c), k % 2 && k % 3 !== 1 ? 0.385 : 0.4); return m; });
    const cast = [man, lady, boy, cop, boss, elec, ...crew, ...waiters.map((w) => w.w), now, ...folk];
    const tray = new THREE.Group(); const td = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.18, 0.015, 32), std("#e8c060", 0.2, 0.9)); tray.add(td);
    for (const [x, z] of [[-0.08, 0], [0.07, 0.05], [0.02, -0.09]]) { const gls = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.012, 0.13, 14), new THREE.MeshPhysicalMaterial({ color: "#ffd878", roughness: 0.05, transparent: true, opacity: 0.75 })); gls.position.set(x, 0.085, z); tray.add(gls); } root.add(tray); shadowAll(tray);
    const ball = ball1907(0.76); root.add(ball.g); const ballT = ball1907(5.2); root.add(ballT.g); const nowB = ballNow(1.75); root.add(nowB.g); nowB.g.traverse((o) => { o.frustumCulled = false; });
    const cloth = new THREE.Group(); { const pts = [[0, 1.02], [0.45, 0.93], [0.8, 0.6], [0.93, 0.1], [0.95, -0.45], [1.0, -0.98]].map(([r, y]) => new THREE.Vector2(r * 0.99, y * 0.97)); const gg = new THREE.LatheGeometry(pts, 80); const p = gg.attributes.position as THREE.BufferAttribute; for (let i = 0; i < p.count; i++) { const y = p.getY(i), a = Math.atan2(p.getZ(i), p.getX(i)); const k = 1 + 0.07 * Math.sin(a * 11) * Math.max(0, 0.6 - y); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); } gg.computeVertexNormals(); const m = std("#b01228", 0.75); m.side = THREE.DoubleSide; const c = new THREE.Mesh(gg, m); c.castShadow = true; cloth.add(c); } root.add(cloth);
    const cradle = new THREE.Group(); for (const s of [-1, 1]) for (const z of [-0.35, 0.35]) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.34, 0.13), std("#7a4a20", 0.7)); b.position.set(s * 0.42, 0.17, z); cradle.add(b); } root.add(cradle); shadowAll(cradle);
    const rm = std("#c89a50", 0.9); const ropes = Array.from({ length: 6 }, () => { const m = rope(rm); root.add(m); return m; });
    // hot ash: near flakes (grey paper ash with a glowing edge) + embers
    const ash = Array.from({ length: 300 }, (_, k) => { const e = k % 5 < 3; const s = glowSprite(e ? "#ff6a10" : "#ffb060", false); root.add(s); let core: THREE.Mesh | null = null; if (k % 2 === 0) { core = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 1), e ? new THREE.MeshBasicMaterial({ color: "#ffb14a" }) : std("#77706c", 0.95)); root.add(core); } return { s, core, e }; });
    const smoke = Array.from({ length: 26 }, () => { const s = glowSprite("#9aa0b8", false); root.add(s); return s; });
    const fcol = ["#ff4a3a", "#ffc83a", "#5ad0ff", "#ff6ad0", "#8aff6a", "#ffffff", "#ff8a2a", "#a07aff", "#ffe08a"];
    const fire = Array.from({ length: NB }, (_, b) => ({ core: (() => { const s = glowSprite(fcol[b], false); root.add(s); return s; })(), sp: Array.from({ length: NS * 3 }, () => { const s = glowSprite(fcol[b], false); root.add(s); return s; }) }));
    const confetti = Array.from({ length: 130 }, (_, k) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.05, 0.08), new THREE.MeshBasicMaterial({ color: ["#ff3a8a", "#ffd63a", "#3ad0ff", "#8aff6a", "#ffffff"][k % 5], side: THREE.DoubleSide })); root.add(m); return m; });
    const hmat = new THREE.MeshBasicMaterial({ colorWrite: false }); const holds: Record<string, THREE.Group> = {};
    for (const [loc, list] of Object.entries(PLATES.holdouts)) { const g = new THREE.Group(); holds[loc] = g; root.add(g);
      for (const h of list as unknown as { x: number[]; y: number[]; z: number[] }[]) { const m = new THREE.Mesh(new THREE.BoxGeometry(h.x[1] - h.x[0], h.y[1] - h.y[0], h.z[1] - h.z[0]), hmat); m.position.set((h.x[0] + h.x[1]) / 2, (h.y[0] + h.y[1]) / 2, (h.z[0] + h.z[1]) / 2); m.renderOrder = -1; g.add(m); } }
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.ShadowMaterial({ opacity: 0.5 })); floor.rotation.x = -Math.PI / 2; floor.position.y = 0.006; floor.receiveShadow = true; root.add(floor);
    const key = new THREE.DirectionalLight("#ffd8a8", 2.6); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); const c = key.shadow.camera as THREE.OrthographicCamera; c.left = -7; c.right = 7; c.top = 7; c.bottom = -7; c.far = 40; key.shadow.bias = -0.0005; key.shadow.normalBias = 0.01; key.shadow.radius = 4; root.add(key, key.target);
    const rim = new THREE.DirectionalLight("#7fa0ff", 1.4); root.add(rim, rim.target); const fill = new THREE.DirectionalLight("#b8c4ff", 0.6); root.add(fill, fill.target); const hemi = new THREE.HemisphereLight("#a8b8ff", "#4a2a20", 0.6); root.add(hemi);
    const face = new THREE.PointLight("#ffe6cc", 0, 6, 1.4); root.add(face);
    const pm = new THREE.PMREMGenerator(gl); const es = new THREE.Scene(); es.background = new THREE.Color("#2a3050"); const l1 = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 8), new THREE.MeshBasicMaterial({ color: "#ffe0b0" })); l1.position.set(3, 2, 2); es.add(l1); const l2 = l1.clone(); l2.material = new THREE.MeshBasicMaterial({ color: "#6a8aff" }); l2.position.set(-4, 3, -2); es.add(l2); const env = pm.fromScene(es, 0.04).texture;
    return { root, man, lady, boy, cop, boss, elec, crew, waiters, now, folk, cast, tray, ball, ballT, nowB, cloth, cradle, ropes, ash, smoke, fire, confetti, holds, floor, key, rim, fill, hemi, face, env };
  }, [gl]);
  gl.toneMapping = THREE.NeutralToneMapping; gl.toneMappingExposure = 1.0; gl.setClearColor(0x000000, 0); gl.shadowMap.type = THREE.PCFSoftShadowMap; scene.background = null; scene.environment = S.env;
  const si = shotAt(f), [f0, pid] = SHOTS[si], u = f - f0; const C = PLATES.cams[pid] as unknown as { loc: string; pos: V3; look: V3; fov: number }; const loc = C.loc;
  const cam = camera as THREE.PerspectiveCamera; cam.position.set(...C.pos); cam.lookAt(...C.look); cam.fov = (2 * Math.atan(OS * Math.tan((C.fov * Math.PI) / 360)) * 180) / Math.PI; cam.near = 0.02; cam.far = 400; cam.updateProjectionMatrix(); cam.updateMatrixWorld(true);
  const cp = new THREE.Vector3(...C.pos), lk = new THREE.Vector3(...C.look); const dir = lk.clone().sub(cp).normalize();
  const night = loc !== "office" && loc !== "cafe"; const flick = 1 + 0.12 * Math.sin(f * 1.9) + 0.08 * Math.sin(f * 0.77);
  S.key.position.copy(cp).add(new THREE.Vector3(3.2, 2.4, 0.4)); S.key.target.position.copy(cp).addScaledVector(dir, 2.6); S.key.color.set(loc === "roofM" ? "#ff9ad8" : "#ffc88c"); S.key.intensity = 2.7;
  S.rim.position.copy(lk).add(new THREE.Vector3(-3, 3.5, -4)); S.rim.target.position.copy(cp).addScaledVector(dir, 2.4); S.rim.intensity = night ? 2.2 : 0.9; S.rim.color.set(loc === "street" ? "#ff7a3a" : "#6f8cff"); if (loc === "street") S.rim.intensity = 2.4 * flick;
  S.fill.position.copy(cp).add(new THREE.Vector3(-1.4, 0.6, 0)); S.fill.target.position.copy(cp).addScaledVector(dir, 2.4); S.fill.intensity = 0.75; S.hemi.intensity = 0.55; S.face.position.copy(cp).add(new THREE.Vector3(0.1, 0.35, -0.1)); S.face.intensity = pid === "S3" || pid === "R2" || pid === "M1" || pid === "S2" ? 0 : 1.1;
  for (const [k, g] of Object.entries(S.holds)) g.visible = k === loc;
  for (const c of S.cast) { c.root.visible = false; c.root.rotation.set(0, 0, 0); }
  for (const o of [S.tray, S.ball.g, S.ballT.g, S.nowB.g, S.cloth, S.cradle, ...S.ropes, ...S.smoke, ...S.confetti]) o.visible = false;
  for (const a of S.ash) { a.s.visible = false; if (a.core) a.core.visible = false; } for (const b of S.fire) { b.core.visible = false; b.sp.forEach((s) => { s.visible = false; }); }
  const show = (c: Char3D, p: Pose, y = 0, seed = 1) => { c.root.visible = true; c.pose({ life: [f, seed], ...p }); c.root.position.y = y; c.root.updateWorldMatrix(true, true); };
  const toCam = (x: number, z: number) => Math.atan2(cp.x - x, cp.z - z);
  const wp = (c: Char3D, v: V3) => { const s = c.root.scale.x; return new THREE.Vector3(v[0] * s, v[1] * s, v[2] * s).applyAxisAngle(new THREE.Vector3(0, 1, 0), c.root.rotation.y).add(c.root.position); };
  const talk = (sp = 0.5) => 0.35 + 0.5 * Math.abs(Math.sin(f * sp));
  /** fireworks out of the tower top; time t runs on the absolute frame so cuts stay continuous */
  const fireworks = (t: number, scale = 1) => S.fire.forEach((B, b) => { const per = 46, ph = ((t + b * 23 + 400) % per) / per; const cyc = Math.floor((t + b * 23 + 400) / per); const rx = hash(b * 7 + cyc * 13), ry = hash(b * 5 + cyc * 29 + 2), rr = hash(b + cyc * 3 + 5);
    const cen = new THREE.Vector3(TOWER.x + (rx - 0.5) * (scale > 1 ? 40 : 58), TOWER.y + (scale > 1 ? 10 + ry * 24 : -6 + ry * 24), TOWER.z + 14); const up = 0.22;
    if (ph < up) { const k = ph / up; const p = TOWER.clone().lerp(cen, sstep(k)); B.core.visible = true; B.core.position.copy(p); B.core.scale.setScalar(3.6); op(B.core, 1); for (let q = 1; q < 9; q++) { const s = B.sp[q]; s.visible = true; s.position.copy(TOWER.clone().lerp(cen, Math.max(0, sstep(k) - q * 0.035))); s.scale.setScalar(2.6 - q * 0.2); op(s, 0.7 - q * 0.07); } return; }
    const k = (ph - up) / (1 - up); const RR = (11 + 9 * rr) * scale * (1 - Math.pow(1 - k, 3)); B.core.visible = k < 0.35; B.core.position.copy(cen); B.core.scale.setScalar(40 * (1 - k / 0.35) + 4); op(B.core, 0.7 * (1 - k / 0.35));
    for (let q = 0; q < NS; q++) { const y = 1 - (2 * (q + 0.5)) / NS, r = Math.sqrt(1 - y * y), a = q * 2.39996 + b; for (let tr = 0; tr < 3; tr++) { const s = B.sp[q * 3 + tr]; const kk = 1 - tr * 0.13; s.visible = k < 0.97; s.position.set(cen.x + r * Math.cos(a) * RR * kk, cen.y + y * RR * kk - 7 * k * k, cen.z + r * Math.sin(a) * RR * kk * 0.4); s.scale.setScalar((4.6 - tr * 0.9) * (1 - 0.5 * k)); op(s, Math.max(0, (1 - k * k) * (1 - tr * 0.28))); } } });
  /** hot ash falling in front of and around the cast; amount 0..1 */
  const ashfall = (t: number, amt = 1, near = 0.5, far = 7, size = 1) => { const right = new THREE.Vector3().crossVectors(dir, new THREE.Vector3(0, 1, 0)).normalize(); const upv = new THREE.Vector3().crossVectors(right, dir);
    S.ash.forEach((A, k) => { if (k / 300 > amt) return; const d = near + (far - near) * Math.pow(hash(k * 3.3), 1.5); const hh = d * Math.tan((cam.fov * Math.PI) / 360) * 1.1, ww = hh * 0.62; const sp = (0.007 + 0.009 * hash(k * 9.1)); const ph = (hash(k * 1.7) + t * sp) % 1;
      const x = (hash(k * 5.9) * 2 - 1) * ww + Math.sin(t * 0.09 + k) * 0.06 * d, y = hh * (1 - 2 * ph); const p = cp.clone().addScaledVector(dir, d).addScaledVector(right, x).addScaledVector(upv, y);
      const g = 0.75 + 0.25 * Math.sin(t * 0.9 + k * 2.1); A.s.visible = true; A.s.position.copy(p); A.s.scale.setScalar((A.e ? 0.11 : 0.06) * size * (0.7 + hash(k)) * g * Math.min(1.6, 0.5 + d * 0.35)); op(A.s, A.e ? 0.95 : 0.5);
      if (A.core) { A.core.visible = true; A.core.position.copy(p); const s = 0.0075 * size * (0.8 + hash(k * 2.2)) * Math.min(1.6, 0.5 + d * 0.35); A.core.scale.set(s * 1.5, s * 0.5, s); A.core.rotation.set(t * 0.11 + k, t * 0.07, k); } }); };
  const smokeAt = (c: V3[], t: number, sz = 0.2) => c.forEach((p, j) => { for (let q = 0; q < 6; q++) { const s = S.smoke[j * 6 + q]; if (!s) return; const ph = ((t / 34 + q / 6) % 1); s.visible = true; s.position.set(p[0] + 0.05 * Math.sin(t * 0.1 + q * 2), p[1] + ph * 0.45, p[2]); s.scale.setScalar(sz * (0.4 + ph)); op(s, 0.4 * (1 - ph)); } });
  // the hook time: the loop tail (941-1019) runs into frame 0
  const ht = f >= 941 ? f - 1020 : f;

  if (pid === "S1") {
    const nervous = si === 8; const tail = si === 13; const calm = tail && u < 22; const j = Math.sin(f * 0.8);
    if (!nervous) { if (!calm || u > 8) fireworks(ht + 60); ashfall(ht + 200, tail ? sstep((u - 14) / 40) : 1, 0.85); }
    else { ashfall(f, 0); }
    const pan = !nervous && !calm; const flinch = pan ? 0.02 * Math.abs(Math.sin(f * 0.42)) : 0;
    show(S.man, { x: -0.33, z: -0.75, yaw: toCam(-0.33, -0.75) + (nervous ? 0.1 : 0.12), expr: calm ? "smile" : nervous ? (u > 20 ? "nervous" : "curious") : "shock", gaze: pan ? [0.25 * Math.sign(Math.sin(f * 0.11)), -0.7] : [0.2, -1], headPitch: pan ? -0.1 : -0.16, headTilt: 0.07 * j * (pan ? 1 : 0.2), bounce: flinch,
      handL: pan ? [-0.42 + 0.03 * j, 1.42, 0.16] : [-0.26, 0.7, 0.12], handR: pan ? [0.3, 1.05 + 0.1 * j, 0.34] : [0.26, 0.72, 0.12], blink: !pan && blinkAt(f, 2) }, 0, 2);
    show(S.lady, { x: 0.33, z: -0.7, yaw: toCam(0.33, -0.7) - 0.14, expr: calm ? "smile" : nervous ? "nervous" : "shock", gaze: pan ? [-0.3, -0.6] : [-0.3, -1], headPitch: pan ? -0.06 : -0.15, headTilt: -0.08 + 0.05 * Math.sin(f * 0.7 + 1) * (pan ? 1 : 0.2), bounce: pan ? 0.02 * Math.abs(Math.sin(f * 0.42 + 1)) : 0,
      handR: pan ? [0.4 + 0.03 * j, 1.46, 0.1] : [0.24, 0.72, 0.14], handL: pan ? [-0.3, 1.02 - 0.1 * j, 0.36] : [-0.22, 0.74, 0.16], blink: !pan && blinkAt(f, 5) }, 0, 5);
    if (pan && !calm) smokeAt([[-0.36, 1.78, -0.72], [0.5, 1.72, -0.6]], f, 0.22);
  } else if (pid === "S4" && si === 1) {
    // the boy: ash lands on his cap, it smokes, he pats it out
    ashfall(f + 200, 0.9, 0.5, 6); const pat = Math.sin(f * 0.75);
    show(S.boy, { x: 0.12, z: -1.0, yaw: toCam(0.12, -1.0) - 0.08, expr: u < 40 ? "shock" : "nervous", gaze: [0, -0.9], headPitch: -0.05, headTilt: 0.07 * pat, bounce: 0.02 * Math.abs(pat), handR: [0.17, 1.62 + 0.07 * pat, 0.06], handL: [-0.2, 1.62 - 0.07 * pat, 0.06], blink: false }, 0, 3);
    smokeAt([[0.06, 1.45, -0.98], [0.2, 1.45, -1.02]], f, 0.28);
    S.folk.slice(0, 3).forEach((c, k) => { const x = [0.95, 1.75, 0.5][k], z = [-2.4, -3.3, -4.2][k]; show(c, { x, z, yaw: toCam(x, z) + 0.6 * Math.sin(k * 3 + f * 0.05), expr: "shock", gaze: [0, -1], handL: [-0.3, 1.5 + 0.06 * Math.sin(f * 0.6 + k), 0.1], handR: [0.3, 1.5 - 0.06 * Math.sin(f * 0.6 + k), 0.1] }, 0, 20 + k); });
  } else if (pid === "S2" && si === 2) {
    fireworks(f + 60, 1.05); // ash raining out of the bursts toward the lens
    ashfall(f + 200, 0.75, 1.2, 14, 1.5);
  } else if (pid === "S3") {
    fireworks(f + 60); ashfall(f + 200, 1, 1.2, 10, 1.4);
    S.folk.forEach((c, k) => { const d = k % 2 ? 1 : -1; const sp = 0.052 + 0.012 * hash(k); const x = [-1.4, 0.6, 2.0, -0.4, 3.2, 1.3, -2.2, 2.7][k] + d * u * sp * 0.55, z = -[1.2, 2.2, 0.4, 3.6, 2.8, 5.0, 3.6, 4.6][k] + u * sp; const yaw = Math.atan2(d * 0.55, 1);
      show(c, { x, z, yaw, walk: f / 11 + k * 0.3, lean: 0.24, expr: "shock", gaze: [0, 0], headPitch: -0.15, handL: [-0.2, 1.6, 0.05], handR: [0.2, 1.6, 0.05] }, 0, 20 + k); });
  } else if (pid === "S4") {
    // the policeman: it is banned
    const st = Math.sin(f * 0.55); show(S.cop, { x: 0.16, z: -1.12, yaw: toCam(0.16, -1.12) - 0.05, expr: "stern", talk: u < 34 ? talk(0.6) : 0, headTilt: 0.05 * st, lean: 0.07, handR: [0.34, 1.32 + 0.02 * st, 0.4], handL: [-0.27, 0.8, 0.14], blink: blinkAt(f, 4) }, 0, 4);
    S.folk.slice(3, 6).forEach((c, k) => { const x = [1.0, 1.9, 0.65][k], z = [-2.7, -3.4, -4.3][k]; show(c, { x, z, yaw: toCam(x, z) - 0.3, expr: "nervous", blink: blinkAt(f, 30 + k) }, 0, 30 + k); });
  } else if (loc === "office") {
    const bang = Math.max(0, Math.sin((f - 323) * 0.42)); const idea = f >= 398;
    show(S.boss, { x: -0.62, z: -0.88, yaw: 0.5, expr: idea ? "curious" : "stern", talk: f < 420 ? talk(0.52) : 0, gaze: [0.8, 0], lean: 0.1, headPitch: 0.02, headTilt: 0.05 * Math.sin(f * 0.3), handL: [-0.26, 0.9, 0.36], handR: idea ? [0.32, 1.2, 0.36] : [0.24, 0.92 + 0.22 * bang, 0.42], blink: blinkAt(f, 6) }, 0, 6);
    show(S.elec, { x: 0.40, z: -0.74, yaw: -0.3, expr: idea ? "smile" : f < 371 ? "nervous" : "curious", gaze: idea ? [0, -0.8] : [-0.8, 0], headTilt: idea ? 0.1 : -0.06, bounce: idea ? 0.05 * Math.abs(Math.sin((f - 398) * 0.3)) * (f < 410 ? 1 : 0) : 0, handL: idea ? [-0.24, 0.85, 0.24] : [-0.1, 0.86, 0.26], handR: idea ? [0.3, 1.55, 0.14] : [0.1, 0.86, 0.26], blink: blinkAt(f, 7) }, 0, 7);
  } else if (pid === "R1") {
    const BY = 1.1; const reveal = si === 6; const pull = reveal ? sstep((f - 447) / 16) : 1; const lit = reveal ? 0 : sstep((f - 616) / 34);
    S.cradle.visible = true; S.cradle.position.set(POLE[0], 0, POLE[2] + 0.0); S.ball.g.visible = true; S.ball.g.position.set(POLE[0], BY, POLE[2] + 0.08); S.ball.g.rotation.y = 0.3 + f * 0.004; S.ball.light(lit);
    if (reveal && pull < 1) { S.cloth.visible = true; S.cloth.position.set(POLE[0] - 2.6 * pull * pull, BY + 0.9 * Math.sin(pull * Math.PI) * 0.8, POLE[2] + 0.08 + 0.5 * pull); S.cloth.rotation.z = 1.1 * pull; S.cloth.scale.set(1, 1 - 0.45 * pull, 1); }
    const X = -0.36, Z = -0.72; const proud = reveal ? f >= 463 : true; const boom = !reveal && f > 640;
    show(S.elec, { x: X, z: Z, yaw: toCam(X, Z) + (reveal ? 0.15 : 0.25), expr: proud ? "smile" : "curious", gaze: proud && u % 60 < 30 ? [0.8, 0] : [0, 0], talk: reveal && f > 470 && f < 520 ? talk(0.5) * 0.6 : 0, headTilt: 0.08 * Math.sin(f * 0.16), bounce: boom ? 0.04 * Math.abs(Math.sin(f * 0.4)) : 0,
      handR: reveal ? [lerp(0.38, 0.4, pull), lerp(1.1, 1.24, pull), lerp(0.02, 0.05, pull)] : [0.4, 1.3 + 0.04 * Math.sin(f * 0.3), 0.05], handL: proud ? [-0.27, 0.86, 0.12] : [-0.2, 0.85, 0.2], blink: blinkAt(f, 7) }, 0, 7);
    if (!reveal) { S.key.intensity = 2.4 + 1.2 * lit; S.rim.color.set("#ffb040"); S.rim.position.set(1.6, 1.8, -2.4); S.rim.intensity = 1 + 3 * lit; }
  } else if (pid === "S2") {
    // the ball hangs on the tower over the same crowd (drawn oversized, comic scale)
    S.ballT.g.visible = true; const sw = Math.sin(f * 0.22); S.ballT.g.position.set(1.6 * sw * 0.5, 83 + 0.5 * Math.abs(sw), -119); S.ballT.g.rotation.set(0.08 * sw, f * 0.01, 0.1 * sw); S.ballT.light(1); S.key.position.set(30, 90, -60); S.key.target.position.set(0, 80, -119);
  } else if (pid === "R2") {
    // men lower the ball by hand: hand over hand on the ropes
    const k = sstep(u / 78); const by = lerp(5.1, 2.55, k) + 0.05 * Math.sin(f * 0.7); const B = new THREE.Vector3(POLE[0], by, POLE[2] + 0.05); S.ball.g.visible = true; S.ball.g.position.copy(B); S.ball.g.rotation.set(0.03 * Math.sin(f * 0.3), 0.3 + f * 0.01, 0.05 * Math.sin(f * 0.25)); S.ball.light(1);
    const top = new THREE.Vector3(POLE[0], 7.4, POLE[2] + 0.1); between(S.ropes[4], B.clone().setY(by + 0.8), top);
    const spots: [number, number][] = [[-0.2, -0.6], [1.0, 0.3], [-0.6, 0.5], [0.5, 1.5]];
    S.crew.forEach((c, q) => { const [x, z] = spots[q]; const ph = f * 0.24 + q * 0.9; const a = Math.sin(ph); const yaw = Math.atan2(POLE[0] - x, POLE[2] - z); const h1: V3 = [-0.05, 1.18 + 0.16 * a, 0.42], h2: V3 = [0.06, 1.18 - 0.16 * a, 0.42];
      show(c, { x, z, yaw: yaw - 0.75, twist: -0.3, lean: -0.24 + 0.05 * a, expr: q === 2 ? "nervous" : "grit", gaze: [0.4, -0.8], headPitch: -0.12, headYaw: 0.1, handL: h1, handR: h2, footL: [-0.13, 0, 0.22], footR: [0.13, 0, -0.1] }, 0, 40 + q);
      between(S.ropes[q], wp(c, [0, 1.02, 0.42]), top); });
    S.rim.color.set("#ffb040"); S.rim.position.set(1.5, by + 0.5, -2.2); S.rim.target.position.set(-1.2, 1, 0); S.rim.intensity = 3.2;
  } else if (loc === "cafe") {
    const on = f >= 814 && !(f >= 817 && f < 819); const jump = f >= 814 ? 0.05 * Math.exp(-(f - 814) / 10) * Math.abs(Math.sin((f - 814) * 0.5)) : 0;
    const P3: [number, number][] = [[0.02, -0.55], [-1.0, -1.75], [1.05, -1.85]];
    S.waiters.forEach(({ w, h }, k) => { const [x, z] = P3[k]; h.on.forEach((o) => { o.visible = on; });
      show(w, { x, z, yaw: toCam(x, z), expr: f < 800 ? (k ? "neutral" : "curious") : f < 814 ? "neutral" : "smile", gaze: f >= 806 && f < 824 ? [0, -1] : [0, 0], headTilt: 0.05 * Math.sin(f * 0.22 + k), headPitch: 0.03, bounce: jump, handR: k === 0 ? [0.36, 1.12, 0.26] : (on ? [0.32, 1.5, 0.12] : [0.24, 0.72, 0.12]), handL: k === 0 ? (on ? [-0.4, 1.5, 0.14] : [-0.24, 0.8, 0.2]) : [-0.24, 0.72, 0.12], blink: blinkAt(f, 50 + k) }, 0, 50 + k); });
    S.tray.visible = true; S.tray.position.copy(wp(S.waiters[0].w, [0.37, 1.19 + jump, 0.27])); S.tray.rotation.z = 0.04 * Math.sin(f * 0.3);
  } else if (loc === "roofM") {
    const y = lerp(4.6, 3.3, sstep(u / 93)); S.nowB.g.visible = true; S.nowB.g.position.set(POLE[0], y, POLE[2] + 0.1); S.nowB.g.rotation.y = f * 0.012; S.nowB.tint(f);
    const X = 0.35, Z = 2.5; const w = Math.sin(f * 0.42); show(S.now, { x: X, z: Z, yaw: toCam(X, Z) + 0.35, expr: u < 14 ? "shock" : "smile", gaze: [0.6, -1], headPitch: -0.18, headYaw: 0.2, bounce: 0.05 * Math.abs(w), handL: [-0.36, 1.55 + 0.05 * w, 0.1], handR: [0.36, 1.55 - 0.05 * w, 0.1], blink: false }, 0, 60);
    S.confetti.forEach((m, k) => { m.visible = true; const d = 1.2 + 6.5 * hash(k * 3.1); const hh = d * 0.85, ph = (hash(k * 1.3) + f * (0.005 + 0.004 * hash(k))) % 1; m.position.copy(cp).addScaledVector(dir, d).add(new THREE.Vector3((hash(k * 7.7) * 2 - 1) * d * 0.55, hh * (1 - 2 * ph), 0)); m.rotation.set(f * 0.13 + k, f * 0.09 + k * 2, k); });
  }
  return <primitive object={S.root} dispose={null} />;
};
export const NyeLayer: React.FC = () => (
  <AbsoluteFill><ThreeCanvas width={1440} height={2560} shadows gl={{ alpha: true, antialias: true, premultipliedAlpha: false }} camera={{ fov: 50, near: 0.02, far: 400 }}><Inner /></ThreeCanvas></AbsoluteFill>
);
