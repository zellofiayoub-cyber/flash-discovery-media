// EP18 "Snow" (loop format, 31.6 s) - CHARACTER LAYER ONLY (template: lights/Film.tsx): our 3D cartoon cast + the
// moving props (the flocked Christmas tree, the PURE WHITE asbestos snow box, thrown / poured / falling snow, the
// cotton-snow fire flashback, tinsel, the 1939 sound-stage snowfall, a modern hazmat suit) on a transparent background,
// each shot with the SAME camera as its Blender plate (shorts/snow/plates/plates.py CAMS). Composited by
// shorts/snow/final/composite.py. Owner 12-20 rules: very light skin, women read as women, realistic fitted hair,
// limbs one solid colour, deep saturated colour + strong light/shadow; first 8 s stay at the tree with a lit face.
import React, { useMemo } from "react";
import * as THREE from "three";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import { Char3D, blinkAt, Pose, V3 } from "./char3d";
import { PLATES, OS } from "./plates";

export const FPS = 30;
export const SNOW_FRAMES = 948;
type PlateId = keyof typeof PLATES.cams;
// shot list: [first frame, plate] - ends on the hook's plate (the kid about to throw), so the loop is seamless
export const SHOTS: [number, PlateId][] = [
  [0, "H1"], [78, "H2"], [188, "H3"], [300, "H5"], [362, "H4"], [440, "H3"], [500, "S1"], [575, "S2"], [650, "H5"], [725, "H2"],
  [790, "H4"], [868, "H1"],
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


// ------------------------------------------------------------------ EP18 props
let FLAKETEX: THREE.Texture | null = null;
function flakeTex() {
  if (!FLAKETEX) { const c = document.createElement("canvas"); c.width = c.height = 64; const g = c.getContext("2d")!;
    // a soft fluffy fibre clump (asbestos "snow" was fluffy flakes, not crystals)
    for (let k = 0; k < 9; k++) { const x = 32 + 9 * Math.cos(k * 2.4), y = 32 + 8 * Math.sin(k * 1.9); const r = g.createRadialGradient(x, y, 0, x, y, 14);
      r.addColorStop(0, "rgba(255,255,255,0.95)"); r.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = r; g.fillRect(0, 0, 64, 64); }
    FLAKETEX = new THREE.CanvasTexture(c); }
  return FLAKETEX;
}
const flake = () => new THREE.Sprite(new THREE.SpriteMaterial({ map: flakeTex(), color: "#ffffff", depthWrite: false, transparent: true }));

/** the snow box (a made-up period design evoking the real "Pure White fire proof snow" boxes) */
function boxTex() {
  const c = document.createElement("canvas"); c.width = 512; c.height = 720; const g = c.getContext("2d")!;
  const grd = g.createLinearGradient(0, 0, 0, 720); grd.addColorStop(0, "#1a3fa8"); grd.addColorStop(1, "#0c2470"); g.fillStyle = grd; g.fillRect(0, 0, 512, 720);
  g.strokeStyle = "#f2c84a"; g.lineWidth = 10; g.strokeRect(14, 14, 484, 692);
  g.fillStyle = "#ffffff"; g.textAlign = "center"; g.font = "bold 92px Georgia, serif"; g.fillText("PURE", 256, 120); g.fillText("WHITE", 256, 212);
  // snowflake emblem
  g.strokeStyle = "#ffffff"; g.lineWidth = 9; g.lineCap = "round";
  for (let k = 0; k < 6; k++) { const a = (k * Math.PI) / 3; g.beginPath(); g.moveTo(256, 315); g.lineTo(256 + 70 * Math.cos(a), 315 + 70 * Math.sin(a)); g.stroke();
    g.beginPath(); g.moveTo(256 + 42 * Math.cos(a), 315 + 42 * Math.sin(a)); g.lineTo(256 + 42 * Math.cos(a) + 20 * Math.cos(a + 0.9), 315 + 42 * Math.sin(a) + 20 * Math.sin(a + 0.9)); g.stroke(); }
  g.fillStyle = "#f2c84a"; g.font = "bold 58px Georgia, serif"; g.fillText("FIRE PROOF", 256, 452); g.fillText("SNOW", 256, 516);
  g.fillStyle = "#d81c22"; g.fillRect(14, 560, 484, 146); g.fillStyle = "#ffffff"; g.font = "bold 96px Arial Black, Arial, sans-serif"; g.fillText("ASBESTOS", 256, 668);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
function makeSnowBox(s = 1) {
  const front = new THREE.MeshStandardMaterial({ map: boxTex(), roughness: 0.55 }); const side = std("#14348c", 0.6); const top = std("#d81c22", 0.6);
  const m = new THREE.Mesh(new THREE.BoxGeometry(0.15 * s, 0.21 * s, 0.065 * s), [side, side, top, side, front, front]); m.castShadow = true;
  return m;
}

const Inner: React.FC = () => {
  const f = useCurrentFrame();
  const { camera, scene, gl } = useThree();
  const S = useMemo(() => {
    const root = new THREE.Group();
    // ---- cast (original designs; owner 12-20: very light skin, solid black limbs, women clearly women, real-looking hair)
    const kid = new Char3D({ skin: "#fcf1ea", hair: "#5a3018", hairStyle: "crew", shirt: "#c8102e", noTie: true, vest: "#c8102e", pants: "#141216", shoes: "#2a1d1a", scale: 0.68 });
    const mom = new Char3D({ skin: "#fcf0e8", hair: "#8a2e12", female: true, hairDo: "bob", lips: "#c4142c", shirt: "#0f5fa8", noTie: true, vest: "#0f5fa8", skirt: "#0f5fa8", shoes: "#5a0f16" });
    const dad = new Char3D({ skin: "#fbeee5", hair: "#2a1a10", hairStyle: "side", shirt: "#f4f1ea", tie: "#8a0f1e", vest: "#d89a14", pants: "#141216", shoes: "#2a1d1a" });
    const actress = new Char3D({ skin: "#fdf2ec", hair: "#f0c45a", female: true, hairDo: "bob", lips: "#d0102a", shirt: "#f2b705", noTie: true, vest: "#f2b705", skirt: "#f2b705", shoes: "#8a0f1e" });
    const crew = new Char3D({ skin: "#fbeee6", hair: "#3a2618", hairStyle: "crew", shirt: "#e8e0d0", noTie: true, vest: "#1f4f7a", pants: "#141216", cap: "#1f4f7a", shoes: "#2a1d1a" });
    const hazmat = new Char3D({ skin: "#fbeee6", hair: null, shirt: "#e9eef2", noTie: true, vest: "#e9eef2", pants: "#e9eef2", limb: "#e9eef2", shoes: "#f2c014" });
    // hazmat hood + visor + respirator
    const hood = new THREE.Mesh(new THREE.SphereGeometry(0.255, 32, 24), std("#e9eef2", 0.55)); hood.position.y = 0.23; hood.scale.set(1.05, 1.12, 1.0); hazmat.head.add(hood);
    const visor = new THREE.Mesh(new THREE.SphereGeometry(0.262, 32, 16, Math.PI / 2 - 0.75, 1.5, 0.75, 0.85), new THREE.MeshStandardMaterial({ color: "#1a2a3a", roughness: 0.08, metalness: 0.4 })); visor.position.set(0, 0.23, 0.012); visor.scale.set(1.05, 1.12, 1.0); hazmat.head.add(visor);
    const resp = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.07, 20), std("#2a2a2e", 0.5)); resp.rotation.x = Math.PI / 2; resp.position.set(0, 0.06, 0.27); hazmat.head.add(resp);
    for (const sx of [-1, 1]) { const fl = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.05, 16), std("#d83a1a", 0.5)); fl.rotation.z = Math.PI / 2; fl.position.set(sx * 0.1, 0.04, 0.25); hazmat.head.add(fl); }
    const cast = [kid, mom, dad, actress, crew, hazmat];
    for (const c of cast) { root.add(c.root); shadowAll(c.root); }
    // ---- the tree: flock clusters (asbestos snow) + cotton for the flashback, ornaments, tinsel, candles
    const tree = makeTree(1.95, 0.78, 0.16, true); root.add(tree.g); tree.g.position.set(...TREE);
    const flockMat = std("#fbfbfd", 0.95);
    const flock = Array.from({ length: 300 }, (_, k) => { const u = 0.03 + 0.9 * hash(k * 1.7), a = hash(k * 4.3) * Math.PI * 2; const p = tree.surf(u, a, 0.035);
      const m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.022 + 0.022 * hash(k * 2.9), 1), flockMat); m.scale.set(1.3, 0.8, 1.1); m.position.set(...p); m.rotation.y = a; tree.g.add(m); return m; });
    const candles = addCandles(tree, 9);
    const tinselMat = new THREE.MeshStandardMaterial({ color: "#f4f4f6", roughness: 0.2, metalness: 1.0, envMapIntensity: 1.5 });
    const tinsel = Array.from({ length: 110 }, (_, k) => { const u = 0.08 + 0.8 * hash(k * 3.3), a = 0.2 + 1.9 * hash(k * 6.1); const p = tree.surf(u, a, 0.05);
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.009, 0.15 + 0.06 * hash(k), 0.003), tinselMat); m.position.set(p[0], p[1] - 0.07, p[2]); m.rotation.set(0.05 * Math.sin(k), a, 0.08 * Math.cos(k * 1.3)); tree.g.add(m); return m; });
    // cotton-snow fire (flashback): flames spreading from the lowest front candle over the cotton
    const IGN = { u: 0.3, a: 1.0 };
    const flames = Array.from({ length: 70 }, (_, k) => { const u = Math.min(0.9, Math.max(0.03, IGN.u + (hash(k * 1.3) - 0.35) * 0.55)), a = IGN.a + (hash(k * 5.1) - 0.5) * 1.6;
      const p = tree.surf(u, a, 0.05); const d = Math.hypot((u - IGN.u) * 2.4, (a - IGN.a) * 0.5); const s = flameSprite(k % 3 === 0); tree.g.add(s); return { s, p, ig: d * 70, k }; });
    const fireGlow = glowSprite("#ff8a30"); tree.g.add(fireGlow);
    const fireLight = new THREE.PointLight("#ff9a40", 0, 6, 1.6); root.add(fireLight);
    // ---- boxes: the hero box (hands) + dad's stack of three
    const heroBox = makeSnowBox(1); root.add(heroBox);
    const stack = new THREE.Group(); for (let k = 0; k < 3; k++) { const b = makeSnowBox(1); b.position.set(0.01 * k, k * 0.215, -0.01 * k); b.rotation.y = 0.05 * k; stack.add(b); } root.add(stack);
    // ---- snow particles (pool)
    const flakes = Array.from({ length: 420 }, () => { const s = flake(); root.add(s); s.visible = false; return s; });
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
    const sh = new THREE.ShadowMaterial({ opacity: 0.42 });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), sh); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; root.add(floor);
    const key = new THREE.DirectionalLight("#ffd8a8", 2.6); key.castShadow = true; key.shadow.mapSize.set(2048, 2048);
    const c = key.shadow.camera as THREE.OrthographicCamera; c.left = -5; c.right = 5; c.top = 5; c.bottom = -5; c.far = 40; key.shadow.bias = -0.0005; key.shadow.radius = 4;
    root.add(key, key.target);
    const fill = new THREE.DirectionalLight("#9ab4ff", 0.55); root.add(fill, fill.target);
    const hemi = new THREE.HemisphereLight("#c8d8ff", "#5a2a20", 0.55); root.add(hemi);
    const faceLight = new THREE.PointLight("#ffe6cc", 0, 3.0, 1.5); root.add(faceLight);
    // a small env for the tinsel / visor reflections
    const pm = new THREE.PMREMGenerator(gl); const envS = new THREE.Scene(); envS.background = new THREE.Color("#8a8580");
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 8), new THREE.MeshBasicMaterial({ color: "#fff0d0" })); lamp.position.set(3, 2, 2); envS.add(lamp);
    const env = pm.fromScene(envS, 0.04).texture;
    return { root, kid, mom, dad, actress, crew, hazmat, cast, tree, flock, candles, tinsel, flames, fireGlow, fireLight, heroBox, stack, flakes, holds, floor, key, fill, hemi, faceLight, env };
  }, [gl]);

  gl.toneMapping = THREE.NeutralToneMapping; gl.toneMappingExposure = 1.0; gl.setClearColor(0x000000, 0); gl.shadowMap.type = THREE.PCFSoftShadowMap;
  scene.background = null; scene.environment = S.env;
  const si = shotAt(f); const [, pid] = SHOTS[si]; const C = PLATES.cams[pid] as unknown as { loc: string; pos: V3; look: V3; fov: number }; const loc = C.loc;
  const cam = camera as THREE.PerspectiveCamera;
  cam.position.set(...C.pos); cam.lookAt(...C.look); cam.fov = (2 * Math.atan(OS * Math.tan((C.fov * Math.PI) / 360)) * 180) / Math.PI; cam.near = 0.02; cam.far = 200; cam.updateProjectionMatrix();
  const cp = new THREE.Vector3(...C.pos), lk = new THREE.Vector3(...C.look);
  if (loc === "studio") { S.key.position.set(3.5, 5.5, 2.5); S.key.target.position.set(0, 0.8, -1.8); S.key.color.set("#fff0dc"); S.key.intensity = 3.0; S.hemi.intensity = 0.35; }
  else { S.key.position.set(2.2, 2.4, 0.6); S.key.target.position.set(-0.8, 0.8, -1.4); S.key.color.set("#ffd2a0"); S.key.intensity = 2.6; S.hemi.intensity = 0.5; }
  S.fill.position.copy(cp).add(new THREE.Vector3(-0.6, 0.4, 0)); S.fill.target.position.copy(lk); S.fill.intensity = 0.6;
  // a soft face light from the camera side so every face reads (owner: faces lit), but the side key keeps the contrast
  S.faceLight.position.copy(cp).add(new THREE.Vector3(0.25, 0.3, 0)); S.faceLight.intensity = 0.9;
  for (const [k, g] of Object.entries(S.holds)) g.visible = k === loc;
  for (const c of S.cast) { c.root.visible = false; c.root.rotation.set(0, 0, 0); }
  for (const o of [S.tree.g, S.heroBox, S.stack]) o.visible = false;
  S.flakes.forEach((p) => (p.visible = false));
  S.fireLight.intensity = 0;

  const show = (c: Char3D, p: Pose, y = 0, seed = 1) => { c.root.visible = true; c.pose({ life: [f, seed], ...p }); c.root.position.y = y; c.root.updateWorldMatrix(true, true); };
  const faceFrom = (ref: PlateId, x: number, z: number) => { const r = PLATES.cams[ref].pos as unknown as V3; return Math.atan2(r[0] - x, r[2] - z); };
  const faceTo = (x: number, z: number, tx: number, tz: number) => Math.atan2(tx - x, tz - z);
  /** body-space point of a placed character -> world */
  const wp = (c: Char3D, v: V3) => { const s = c.root.scale.x; return new THREE.Vector3(v[0] * s, v[1] * s, v[2] * s).applyAxisAngle(new THREE.Vector3(0, 1, 0), c.root.rotation.y).add(new THREE.Vector3(c.root.position.x, 0, c.root.position.z)); };
  let fp = 0; // flake pool pointer
  const put = (p: THREE.Vector3, size: number, op = 0.95) => { if (fp >= S.flakes.length) return; const s = S.flakes[fp++]; s.visible = true; s.position.copy(p); s.scale.setScalar(size); (s.material as THREE.SpriteMaterial).opacity = op; };
  /** a thrown handful: n clumps from `from`, launched at frame t0 */
  const throwSnow = (from: THREE.Vector3, t0: number, n: number, dir: V3, seed: number) => {
    const age = f - t0; if (age < 0 || age > 70) return; const t = age / 30;
    for (let k = 0; k < n; k++) { const h1 = hash(seed + k * 1.31), h2 = hash(seed + k * 2.77), h3 = hash(seed + k * 4.19);
      const v = new THREE.Vector3(dir[0] + (h1 - 0.5) * 1.1, dir[1] + (h2 - 0.3) * 0.9, dir[2] + (h3 - 0.5) * 0.9);
      const kd = 2.2; const dr = (1 - Math.exp(-kd * t)) / kd;
      const p = from.clone().addScaledVector(v, dr); p.y -= 0.18 * t * t + 0.05 * t; p.x += 0.03 * Math.sin(f * 0.2 + k); 
      put(p, 0.022 + 0.03 * hash(seed + k * 7.7), Math.max(0, Math.min(1, 1.6 - age / 45))); }
  };
  /** a stream pouring out of the box opening */
  const pour = (from: THREE.Vector3, t0: number, t1: number, n: number) => {
    for (let k = 0; k < n; k++) { const birth = t0 + k * 1.2 + (Math.floor((f - t0) / (n * 1.2)) * n * 1.2); const age = f - birth; if (f < t0 || f > t1 || age < 0) continue;
      const t = age / 30; const p = from.clone().add(new THREE.Vector3((hash(k * 3.1) - 0.5) * 0.08 + 0.12 * t * (hash(k) - 0.5), -0.5 * t - 0.6 * t * t, (hash(k * 5.3) - 0.5) * 0.08));
      if (p.y < 0.4) continue; put(p, 0.02 + 0.02 * hash(k * 9.1), 0.95); }
  };

  if (loc === "home") {
    S.tree.g.visible = true;
    const flash = pid === "H5" && f >= 300 && f < 362;   // the 1930s cotton-snow fire flashback (same room, same tree)
    const extra = f >= 78 && f < 868;
    S.flock.forEach((m, k) => { m.visible = flash ? true : k < 170 || (extra && k < 170 + Math.min(130, (f - 78) * 1.3)); });
    const tin = f < 650 || f >= 868 ? 0 : Math.min(1, (f - 650) / 70) * 0.7;
    S.tinsel.forEach((m, k) => (m.visible = !flash && k / S.tinsel.length < tin));
    S.candles.forEach((cd, k) => { cd.flame.visible = cd.glow.visible = flash; const fl = 1 + 0.18 * Math.sin(f * 0.9 + k * 2.1); cd.flame.scale.set(0.028 * fl, 0.055 * fl, 1); });
    S.tree.g.traverse((o) => { if ((o as THREE.Mesh).geometry instanceof THREE.CylinderGeometry && ((o as THREE.Mesh).geometry as THREE.CylinderGeometry).parameters.height === 0.09) o.visible = flash; });
    let burn = 0;
    S.flames.forEach((fl) => { const age = f - 306 - fl.ig; const on = flash && age > 0; fl.s.visible = on; if (!on) return;
      const grow = Math.min(1, age / 10); burn += grow; const fk = 1 + 0.25 * Math.sin(f * 1.7 + fl.k * 2.3);
      const sz = (0.06 + 0.1 * hash(fl.k * 9.3)) * grow * fk; fl.s.scale.set(sz * 0.45, sz * 1.35, 1); fl.s.position.set(fl.p[0], fl.p[1] + sz * 0.45, fl.p[2]); (fl.s.material as THREE.SpriteMaterial).opacity = fl.k % 3 === 0 ? 0.55 : 0.92; });
    const B = Math.min(1, burn / 30); S.fireGlow.visible = B > 0.01; const ip = S.tree.surf(0.4, 1.0, 0.1); S.fireGlow.position.set(...ip); S.fireGlow.scale.setScalar(0.4 + 1.6 * B); (S.fireGlow.material as THREE.SpriteMaterial).opacity = 0.5 * B;
    S.fireLight.position.set(TREE[0] + 0.5, 0.9, TREE[2] + 0.6); S.fireLight.intensity = 4 * B * (1 + 0.15 * Math.sin(f * 1.9));

    if (pid === "H1") {
      // HOOK + loop tail: the kid, close, grinning, the box in one hand, throwing a handful of "snow" up at the tree
      const KX = -0.08, KZ = -0.3; const yaw = faceFrom("H1", KX, KZ) - 0.25;
      // throws at -8 (seen at frame 0), 46 and in the tail at 940 (= frame -8 of the loop)
      const thr = [-8, 46, 940]; let ph = 1;
      for (const t of thr) { const d = f - t; if (d >= -22 && d < 22) ph = d < 0 ? -1 + (d + 22) / 22 * 0 : Math.min(1, d / 5); }
      const wind = thr.map((t) => f - t).find((d) => d >= -22 && d < 0);
      const up = wind !== undefined ? 0 : sstep(Math.min(1, ...thr.map((t) => Math.abs(f - t))) <= 0 ? 1 : 1);
      void ph; void up;
      const dT = Math.min(...thr.map((t) => (f - t >= 0 ? f - t : 999)));       // frames since the last throw
      const dW = Math.min(...thr.map((t) => (t - f > 0 ? t - f : 999)));        // frames to the next throw
      const handUp = dT < 14 ? 1 - sstep((dT - 6) / 8) : 0;                      // arm up right after the release
      const scoop = dW < 26 ? sstep((26 - dW) / 10) * (1 - sstep((8 - dW) / 6)) : 0; // hand dips into the box, then winds back
      const windBack = dW < 8 ? sstep((8 - dW) / 6) : 0;
      const hR: V3 = [lerp(lerp(0.2, -0.02, scoop), 0.52, Math.max(handUp, windBack * 0.4)), lerp(lerp(0.85, 0.95, scoop), 1.5, handUp) - windBack * 0.1, lerp(lerp(0.2, 0.3, scoop), 0.36, handUp)];
      show(S.kid, { x: KX, z: KZ, yaw, expr: "smile", headPitch: -0.05 - 0.1 * handUp, headYaw: 0.2,
        handL: [-0.16, 0.98, 0.26], handR: hR, lean: -0.05 * handUp, blink: blinkAt(f, 4) }, 0, 4);
      S.heroBox.visible = true; S.heroBox.position.copy(wp(S.kid, [-0.08, 1.05, 0.33])); S.heroBox.rotation.set(-0.08, S.kid.root.rotation.y + 0.18, 0.06);
      for (const t of thr) throwSnow(wp(S.kid, [0.5, 1.48, 0.36]), t, 46, [-0.7, 0.55, 0.15], t * 13.1 + 7);
      // a few flakes drifting down in front all the time (from the earlier throws)
      for (let k = 0; k < 60; k++) { const y = 1.45 - ((f * 0.004 + hash(k * 3.7) * 1.1) % 1.1); put(new THREE.Vector3(KX - 0.6 + hash(k * 5.9) * 1.1, y, KZ - 0.3 + hash(k * 8.1) * 0.75), 0.016 + 0.01 * hash(k * 2.2), 0.9); }
    } else if (pid === "H2") {
      // medium: mom shakes the box over the branches (stream), the kid claps; later (725+) the kid hangs tinsel
      const MX = -0.18, MZ = -1.0; const yaw = lerp(faceTo(MX, MZ, TREE[0], TREE[2]), faceFrom("H2", MX, MZ), 0.78);
      const shake = Math.sin(f * 1.1);
      show(S.mom, { x: MX, z: MZ, yaw, expr: "smile", headYaw: -0.25, headPitch: 0.05, handL: [-0.34 + 0.02 * shake, 1.42 + 0.03 * shake, 0.3], handR: [0.2, 0.8, 0.22], blink: blinkAt(f, 3) }, 0, 3);
      S.heroBox.visible = true; const bp = wp(S.mom, [-0.36, 1.52, 0.34]); S.heroBox.position.copy(bp); S.heroBox.rotation.set(2.3, S.mom.root.rotation.y, 0.25 * shake);
      pour(bp.clone().add(new THREE.Vector3(0, -0.05, 0)), pid === "H2" && f < 725 ? 80 : 727, f < 725 ? 186 : 788, 30);
      const KX = 0.48, KZ = -0.5;
      if (f < 725) { const clap = Math.abs(Math.sin(f * 0.45));
        show(S.kid, { x: KX, z: KZ, yaw: faceTo(KX, KZ, TREE[0], TREE[2]) + 0.5, expr: "smile", handL: [-0.05 - 0.07 * clap, 1.05, 0.28], handR: [0.05 + 0.07 * clap, 1.05, 0.28], bounce: 0.02 * clap, blink: blinkAt(f, 4) }, 0, 4);
      } else {
        show(S.kid, { x: -0.5, z: -1.08, yaw: faceTo(-0.5, -1.08, TREE[0], TREE[2]) + 0.35, expr: "smile", headYaw: 0.4, handR: [0.12, 1.2 + 0.05 * Math.sin(f * 0.3), 0.36], handL: [-0.2, 0.7, 0.1], blink: blinkAt(f, 4) }, 0, 4);
      }
      for (let k = 0; k < 18; k++) { const y = 1.9 - ((f * 0.006 + hash(k * 3.7) * 1.5) % 1.5); put(new THREE.Vector3(TREE[0] + 0.3 + hash(k * 5.9) * 1.0, y, TREE[2] + 0.4 + hash(k * 8.1) * 0.6), 0.02, 0.8); }
    } else if (pid === "H3") {
      // MCU: mom holds the box at her chest, label to the lens ("SAFE snow!" 271: big smile + tap; 463 "asbestos": she lifts it)
      const MX = -0.2, MZ = -1.05; const yaw = faceFrom("H3", MX, MZ) - 0.12;
      const safe = f >= 266 && f < 300; const lift = f >= 455 ? sstep((f - 455) / 10) * 0.3 : 0; const tap = safe ? Math.max(0, Math.sin((f - 266) * 0.55)) : 0;
      const ex = "smile";
      show(S.mom, { x: MX, z: MZ, yaw, expr: ex, headTilt: f < 266 ? 0.12 : 0, headPitch: -0.03, lean: -0.03 * tap,
        handL: [-0.1, 0.98 + 0.12 * lift, 0.3 + 0.05 * lift], handR: safe ? [0.17, 1.0 + 0.04 * tap, 0.34] : [0.1, 0.98 + 0.12 * lift, 0.3 + 0.05 * lift], blink: blinkAt(f, 3) }, 0, 3);
      S.heroBox.visible = true; S.heroBox.position.copy(wp(S.mom, [0, 1.03 + 0.12 * lift, 0.36 + 0.05 * lift])); S.heroBox.rotation.set(-0.05, S.mom.root.rotation.y + 0.08, 0);
      for (let k = 0; k < 14; k++) { const y = 1.8 - ((f * 0.004 + hash(k * 3.7) * 1.1) % 1.1); put(new THREE.Vector3(MX - 0.5 + hash(k * 5.9) * 1.0, y, MZ - 0.3 + hash(k * 8.1) * 0.4), 0.016, 0.7); }
    } else if (pid === "H5") {
      if (flash) {
        // nobody in front of the lens: the cotton-covered tree, candles, and the fire racing over the cotton
      } else {
        // the kid hangs tinsel strands on the branches, glancing back at us
        const KX = -0.22, KZ = -1.32; const look = f >= 690 && f < 725;
        show(S.kid, { x: KX, z: KZ, yaw: faceFrom("H5", KX, KZ) - 0.95, expr: "smile", headYaw: look ? 0.75 : 0.35, headPitch: -0.12,
          handR: [0.05 + 0.04 * Math.sin(f * 0.25), 1.3, 0.38], handL: [-0.22, 0.75, 0.12], blink: blinkAt(f, 4) }, 0, 4);
      }
    } else if (pid === "H4") {
      const MX = -0.2, MZ = -1.05, KX = -0.35, KZ = -0.42;
      if (f < 790) {
        // dad comes home with three more boxes; mom and the kid turn to him, the kid hops
        const u = sstep((f - 362) / 64); const DX = lerp(1.7, 0.55, u), DZ = lerp(0.9, -0.5, u);
        show(S.dad, { x: DX, z: DZ, yaw: faceTo(DX, DZ, -0.4, -1.0), expr: "smile", walk: u < 1 ? (f - 362) / 16 : undefined, handL: [-0.14, 0.92, 0.3], handR: [0.14, 0.92, 0.3], blink: blinkAt(f, 2) }, 0, 2);
        S.stack.visible = true; S.stack.position.copy(wp(S.dad, [0, 0.86, 0.34])); S.stack.rotation.y = S.dad.root.rotation.y;
        show(S.mom, { x: MX, z: MZ, yaw: faceTo(MX, MZ, DX, DZ), expr: "smile", handL: [-0.2, 0.8, 0.2], handR: [0.25, 1.25, 0.25], blink: blinkAt(f, 3) }, 0, 3);
        show(S.kid, { x: KX, z: KZ, yaw: faceTo(KX, KZ, DX, DZ), expr: "smile", handL: [-0.3, 1.45, 0.15], handR: [0.3, 1.45, 0.15], bounce: 0.04 * Math.abs(Math.sin(f * 0.3)), blink: blinkAt(f, 4) }, 0, 4);
      } else {
        // today: a worker in a full hazmat suit walks into the 1940s room - the family freezes
        const u = sstep((f - 790) / 50); const HX = lerp(1.5, 0.85, u), HZ = lerp(-2.3, -0.75, u);
        show(S.hazmat, { x: HX, z: HZ, yaw: lerp(faceTo(HX, HZ, -0.4, -1.0), faceFrom("H4", HX, HZ), 0.55), expr: "neutral", walk: u < 1 ? (f - 790) / 18 : undefined, handL: [-0.3, 0.75, 0.2], handR: [0.32, 0.9, 0.25], blink: false }, 0, 9);
        const shock = f >= 812;
        show(S.mom, { x: MX, z: MZ, yaw: faceTo(MX, MZ, HX, HZ), expr: shock ? "shock" : "smile", handL: shock ? [-0.15, 1.15, 0.3] : [-0.2, 0.8, 0.2], handR: shock ? [0.15, 1.15, 0.3] : [0.2, 0.8, 0.2], lean: shock ? -0.08 : 0, blink: blinkAt(f, 3) }, 0, 3);
        show(S.dad, { x: 0.35, z: -0.95, yaw: faceTo(0.35, -0.95, HX, HZ), expr: shock ? "shock" : "neutral", handL: [-0.25, 0.75, 0.1], handR: shock ? [0.4, 1.2, 0.2] : [0.2, 0.6, 0.06], lean: shock ? -0.1 : 0, blink: blinkAt(f, 2) }, 0, 2);
        show(S.kid, { x: KX, z: KZ, yaw: faceTo(KX, KZ, HX, HZ), expr: shock ? "shock" : "smile", handL: [-0.2, 0.62, 0.06], handR: [0.2, 0.62, 0.06], bounce: shock ? 0.03 * Math.max(0, Math.sin((f - 812) * 0.6)) * Math.exp(-(f - 812) / 20) : 0, blink: blinkAt(f, 4) }, 0, 4);
        S.heroBox.visible = true; S.heroBox.position.copy(wp(S.kid, [0.18, 0.9, 0.26]));  S.heroBox.rotation.y = S.kid.root.rotation.y;
      }
      for (let k = 0; k < 20; k++) { const y = 2.0 - ((f * 0.005 + hash(k * 3.7) * 1.6) % 1.6); put(new THREE.Vector3(TREE[0] - 0.2 + hash(k * 5.9) * 1.4, y, TREE[2] + 0.2 + hash(k * 8.1) * 0.9), 0.025, 0.8); }
    }
  } else if (loc === "studio") {
    // 1939 sound stage: snow pours from the catwalk over the poppy field, the actress turns in it, the camera rolls
    const AX = 0.0, AZ = -1.5;
    for (let k = 0; k < (pid === "S1" ? 320 : 200); k++) {
      const H = 4.4; const sp = 0.009 + 0.006 * hash(k * 1.9); const y = 4.5 - ((f * sp + hash(k * 3.3) * H) % H);
      let x = -2.6 + hash(k * 5.1) * 5.2, z = -3.6 + hash(k * 7.3) * 3.4;
      if (pid === "S2") { x = -0.9 + hash(k * 5.1) * 1.8; z = -2.2 + hash(k * 7.3) * 1.35; }
      x += 0.05 * Math.sin(f * 0.05 + k); put(new THREE.Vector3(x, y, z), pid === "S1" ? 0.04 : 0.022 + 0.012 * hash(k), 0.9);
    }
    if (pid === "S1") {
      const spin = 0.6 * Math.sin((f - 500) * 0.045);
      show(S.actress, { x: AX, z: AZ, yaw: faceFrom("S1", AX, AZ) + spin, expr: "smile", headPitch: -0.3, handL: [-0.55, 1.3, 0.1], handR: [0.55, 1.3, 0.1], blink: blinkAt(f, 7) }, 0.1, 7);
      show(S.crew, { x: 2.0, z: 1.3, yaw: faceTo(2.0, 1.3, AX, AZ), expr: "curious", handL: [-0.2, 1.25, 0.3], handR: [0.2, 1.2, 0.35], headPitch: 0.1, blink: blinkAt(f, 8) }, 0, 8);
    } else {
      const catchUp = Math.sin((f - 575) * 0.08);
      show(S.actress, { x: AX, z: AZ, yaw: faceFrom("S2", AX, AZ) + 0.15, expr: f >= 622 ? "smile" : "smile", headPitch: f < 622 ? -0.32 : -0.08, headTilt: 0.1,
        handL: [-0.3, 1.18 + 0.04 * catchUp, 0.3], handR: [0.3, 1.18 - 0.04 * catchUp, 0.3], blink: blinkAt(f, 7) }, 0.1, 7);
    }
  }
  return <primitive object={S.root} dispose={null} />;
};

export const SnowLayer: React.FC = () => (
  <AbsoluteFill>
    <ThreeCanvas width={1440} height={2560} shadows gl={{ alpha: true, antialias: true, premultipliedAlpha: false }} camera={{ fov: 50, near: 0.02, far: 200 }}>
      <Inner />
    </ThreeCanvas>
  </AbsoluteFill>
);
