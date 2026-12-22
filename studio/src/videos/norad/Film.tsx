// EP19 "NORAD / the Santa phone" (loop format, 33.8 s) - CHARACTER LAYER ONLY (template: snow/Film.tsx): our 3D cartoon
// cast + the moving props (the RED hotline phone that rings and is picked up, a black home phone, the Sears newspaper
// ad, tears, the grease-pencil sleigh on the map board) on a transparent background, each shot with the SAME camera as
// its Blender plate (shorts/norad/plates/plates.py CAMS; H plates reused from EP18). Composited by
// shorts/norad/final/composite.py. Owner 12-20 rules: very light skin, women read as women, fitted hair, black limbs,
// deep saturated colour + strong light/shadow; the first 8 s stay at the ringing red phone with the colonel's lit face.
import React, { useMemo } from "react";
import * as THREE from "three";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import { Char3D, blinkAt, Pose, V3 } from "./char3d";
import { PLATES, OS } from "./plates";

export const FPS = 30;
export const NORAD_FRAMES = 1014;
type PlateId = keyof typeof PLATES.cams;
// shot list: [first frame, plate] - ends on the hook's plate (the red phone ringing again), so the loop is seamless
export const SHOTS: [number, PlateId][] = [
  [0, "W1"], [75, "W1"], [150, "W1"], [280, "W5"], [325, "H1"], [390, "H3"], [480, "W3"], [595, "W1"], [690, "W5"], [760, "W3"],
  [830, "W4"], [925, "W1"],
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
const glowSprite = (color: string) => new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));

// ------------------------------------------------------------------ props
/** a 1950s desk telephone: base with a rotary dial, cradle prongs and a separate handset (returned on its own) */
function makePhone(col: string, s = 1) {
  const mat = new THREE.MeshPhysicalMaterial({ color: col, roughness: 0.22, clearcoat: 0.8, clearcoatRoughness: 0.15 });
  const base = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.075 * s, 0.1 * s, 0.075 * s, 4, 1), mat); body.rotation.y = Math.PI / 4; body.scale.set(1.25, 1, 1); body.position.y = 0.0375 * s; base.add(body);
  const top = new THREE.Mesh(new THREE.SphereGeometry(0.075 * s, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), mat); top.scale.set(1.15, 0.45, 0.95); top.position.y = 0.075 * s; base.add(top);
  // dial: a cream disc with a ring of holes, tilted toward the front
  const dc = document.createElement("canvas"); dc.width = dc.height = 256; const g = dc.getContext("2d")!;
  g.fillStyle = "#f4ead8"; g.beginPath(); g.arc(128, 128, 126, 0, Math.PI * 2); g.fill();
  g.fillStyle = "#1a1a1a"; for (let k = 0; k < 10; k++) { const a = -Math.PI * 0.35 + k * 0.5; g.beginPath(); g.arc(128 + 86 * Math.cos(a), 128 + 86 * Math.sin(a), 20, 0, Math.PI * 2); g.fill(); }
  g.fillStyle = "#c8c0b0"; g.beginPath(); g.arc(128, 128, 48, 0, Math.PI * 2); g.fill();
  const dt = new THREE.CanvasTexture(dc); dt.colorSpace = THREE.SRGBColorSpace;
  const dial = new THREE.Mesh(new THREE.CircleGeometry(0.042 * s, 32), new THREE.MeshStandardMaterial({ map: dt, roughness: 0.4 })); dial.position.set(0, 0.062 * s, 0.072 * s); dial.rotation.x = -0.55; base.add(dial);
  for (const sx of [-1, 1]) { const pr = new THREE.Mesh(new THREE.BoxGeometry(0.018 * s, 0.05 * s, 0.03 * s), mat); pr.position.set(sx * 0.075 * s, 0.1 * s, -0.005); base.add(pr); }
  const hs = new THREE.Group();
  const bar = new THREE.Mesh(new THREE.CapsuleGeometry(0.018 * s, 0.17 * s, 6, 12), mat); bar.rotation.z = Math.PI / 2; hs.add(bar);
  for (const sx of [-1, 1]) { const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.032 * s, 0.026 * s, 0.045 * s, 18), mat); cup.position.set(sx * 0.1 * s, -0.022 * s, 0); hs.add(cup); }
  const cordMat = std(col, 0.4);
  const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.0032, 0.0032, 1, 6), cordMat);
  shadowAll(base); shadowAll(hs);
  return { base, hs, cord };
}
/** place a straight cord between two world points */
function cordBetween(cord: THREE.Mesh, a: THREE.Vector3, b: THREE.Vector3) {
  const d = b.clone().sub(a); cord.position.copy(a).addScaledVector(d, 0.5); cord.scale.set(1, d.length(), 1);
  cord.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize());
}
/** the Sears newspaper ad (an evocation - the original layout is not reproduced; the line is the ad's reported text) */
function paperTex() {
  const c = document.createElement("canvas"); c.width = 600; c.height = 800; const g = c.getContext("2d")!;
  g.fillStyle = "#efe6cf"; g.fillRect(0, 0, 600, 800);
  g.fillStyle = "#2a2622"; for (let k = 0; k < 40; k++) g.fillRect(24, 690 + (k % 4) * 22, 150 + (k * 37) % 400, 6);
  g.strokeStyle = "#1a1a1a"; g.lineWidth = 8; g.strokeRect(30, 30, 540, 640);
  g.fillStyle = "#b0101a"; g.font = "bold 92px Georgia, serif"; g.textAlign = "center"; g.fillText("SEARS", 300, 120);
  g.fillStyle = "#1a1a1a"; g.font = "bold 52px Georgia, serif"; g.fillText("HEY, KIDDIES!", 300, 190);
  // a simple Santa face
  const cx = 300, cy = 330; g.fillStyle = "#ffffff"; g.beginPath(); g.arc(cx, cy + 40, 80, 0, Math.PI); g.fill();
  g.fillStyle = "#f6cdb2"; g.beginPath(); g.arc(cx, cy, 56, 0, Math.PI * 2); g.fill();
  g.fillStyle = "#c8101e"; g.beginPath(); g.moveTo(cx - 64, cy - 30); g.lineTo(cx + 64, cy - 30); g.lineTo(cx + 90, cy - 110); g.closePath(); g.fill();
  g.fillStyle = "#ffffff"; g.fillRect(cx - 70, cy - 44, 140, 22); g.beginPath(); g.arc(cx + 92, cy - 112, 16, 0, Math.PI * 2); g.fill();
  g.fillStyle = "#1a1a1a"; g.beginPath(); g.arc(cx - 20, cy - 5, 7, 0, Math.PI * 2); g.arc(cx + 20, cy - 5, 7, 0, Math.PI * 2); g.fill();
  g.font = "bold 40px Georgia, serif"; g.fillText("CALL ME ON MY", 300, 490); g.fillText("PRIVATE PHONE!", 300, 540);
  g.font = "28px Georgia, serif"; g.fillText("I will talk to you personally", 300, 590); g.fillText("any time day or night", 300, 626);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
/** the grease-pencil sleigh + eight reindeer someone drew on the plexiglass board (NPR / Rick Shoup) */
function sleighTex() {
  const c = document.createElement("canvas"); c.width = 1024; c.height = 512; const g = c.getContext("2d")!;
  g.strokeStyle = "#ffffff"; g.fillStyle = "#ffffff"; g.lineWidth = 9; g.lineCap = "round"; g.lineJoin = "round";
  // sleigh
  g.beginPath(); g.moveTo(640, 300); g.quadraticCurveTo(700, 380, 860, 360); g.lineTo(900, 270); g.lineTo(800, 300); g.lineTo(700, 250); g.closePath(); g.stroke();
  g.beginPath(); g.moveTo(620, 390); g.quadraticCurveTo(760, 410, 900, 385); g.quadraticCurveTo(930, 380, 925, 360); g.stroke();
  g.strokeStyle = "#ff4040"; g.beginPath(); g.arc(800, 245, 30, 0, Math.PI * 2); g.stroke(); g.strokeStyle = "#ffffff";
  // reindeer (4 pairs) - simple stick deer with antlers, harness line
  for (let k = 0; k < 4; k++) { const x = 520 - k * 120, y = 260 - k * 30;
    for (const dy of [0, 26]) { const yy = y + dy; g.beginPath(); g.moveTo(x - 40, yy); g.lineTo(x + 30, yy); g.moveTo(x - 30, yy); g.lineTo(x - 45, yy + 45); g.moveTo(x + 20, yy); g.lineTo(x + 35, yy + 45);
      g.moveTo(x - 40, yy); g.lineTo(x - 55, yy - 35); g.moveTo(x - 55, yy - 35); g.lineTo(x - 70, yy - 60); g.moveTo(x - 55, yy - 35); g.lineTo(x - 40, yy - 62); g.stroke(); } }
  g.lineWidth = 4; g.beginPath(); g.moveTo(560, 270); g.lineTo(650, 290); g.stroke();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
/** a little fir tree with electric bulbs (the kid's home, 1955) */
function makeTree(h: number, base: number) {
  const g = new THREE.Group(); const greens = [std("#1f5a2c", 0.85), std("#24683a", 0.85), std("#1a4f28", 0.85)];
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.4, 12), std("#5a3a22", 0.8)); trunk.position.y = 0.2; g.add(trunk);
  for (let i = 0; i < 6; i++) { const u0 = i / 6, r = base * (1 - u0 * 0.82), th = h * 0.34; const m = new THREE.Mesh(new THREE.ConeGeometry(r, th, 28), greens[i % 3]); m.position.y = 0.16 + h * u0 * 0.88 + th / 2; m.rotation.y = i * 0.7; g.add(m); }
  const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.09, 0), std("#ffd24a", 0.3, 0.6)); star.position.y = 0.16 + h * 0.88 + h * 0.34 + 0.04; star.scale.set(1, 1.3, 0.4); g.add(star);
  const cols = ["#ff3030", "#ffd040", "#40a0ff", "#40ff70"];
  for (let k = 0; k < 40; k++) { const u = 0.06 + 0.8 * ((k * 0.618) % 1), a = k * 2.399; const r = base * (1 - u * 0.9) * 0.8 + 0.03;
    const p = new THREE.Vector3(r * Math.cos(a), 0.2 + u * h * 1.1, r * Math.sin(a));
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.02, 8, 6), new THREE.MeshBasicMaterial({ color: cols[k % 4] })); b.position.copy(p); g.add(b);
    const gl = glowSprite(cols[k % 4]); gl.position.copy(p); gl.scale.setScalar(0.12); (gl.material as THREE.SpriteMaterial).opacity = 0.6; g.add(gl); }
  shadowAll(g); return g;
}

const PH_POS = new THREE.Vector3(0.26, 0.76, 0.2);   // the red phone on the colonel's desk
const COL: [number, number] = [0.06, -0.62];          // the colonel stands behind the desk
const TREE: V3 = [-1.0, 0, -1.6];
// ringing frame ranges (the phone jumps): hook + the loop tail
const RING: [number, number][] = [[-30, 128], [968, 1100]];
const ringing = (f: number) => RING.some(([a, b]) => f >= a && f < b);

const Inner: React.FC = () => {
  const f = useCurrentFrame();
  const { camera, scene, gl } = useThree();
  const S = useMemo(() => {
    const root = new THREE.Group();
    // ---- cast (original designs; owner 12-20: very light skin, solid black limbs, women clearly women, fitted hair)
    const col = new Char3D({ skin: "#fcefe6", hair: "#3a2416", hairStyle: "side", shirt: "#a9c2e0", tie: "#14203a", vest: "#2b4a7e", pants: "#141216", shoes: "#141216" });
    // ribbon bars + silver eagles (colonel) on the jacket
    const rib = ["#c8102e", "#f2c014", "#1a4fa0", "#2a8a3a"]; rib.forEach((c, k) => { const b = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.014, 0.01), std(c, 0.5)); b.position.set(-0.11 + (k % 2) * 0.032, col.hip + 0.36 + Math.floor(k / 2) * 0.016, 0.13); col.body.add(b); });
    for (const sx of [-1, 1]) { const e = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.012, 0.03), std("#e8eaee", 0.25, 0.9)); e.position.set(sx * 0.15, col.sh + 0.005, 0.0); col.body.add(e); }
    const kid = new Char3D({ skin: "#fcf1ea", hair: "#5a3018", hairStyle: "crew", shirt: "#c8102e", noTie: true, vest: "#c8102e", pants: "#141216", shoes: "#2a1d1a", scale: 0.68 });
    const mom = new Char3D({ skin: "#fcf0e8", hair: "#8a2e12", female: true, hairDo: "bob", lips: "#c4142c", shirt: "#1f7a4a", noTie: true, vest: "#1f7a4a", skirt: "#1f7a4a", shoes: "#5a0f16" });
    const air1 = new Char3D({ skin: "#fbeee6", hair: "#2a1a10", hairStyle: "crew", shirt: "#a9c2e0", tie: "#14203a", noTie: false, vest: null, pants: "#141216" });
    const air2 = new Char3D({ skin: "#fcefe8", hair: "#b87a30", hairStyle: "crew", shirt: "#a9c2e0", tie: "#14203a", vest: null, pants: "#141216" });
    const air3 = new Char3D({ skin: "#fbede4", hair: "#1a1210", hairStyle: "side", shirt: "#a9c2e0", tie: "#14203a", vest: null, pants: "#141216" });
    const cast = [col, kid, mom, air1, air2, air3];
    for (const c of cast) { root.add(c.root); shadowAll(c.root); }
    // ---- phones
    const red = makePhone("#d80f18"); root.add(red.base, red.hs, red.cord); red.base.position.copy(PH_POS); red.base.rotation.y = -0.35;
    const redGlow = glowSprite("#ff2020"); root.add(redGlow);
    const blk = makePhone("#151515", 0.9); root.add(blk.base, blk.hs, blk.cord);
    const airPh = [0, 1, 2].map(() => { const p = makePhone("#151515", 0.9); root.add(p.hs); return p.hs; });
    // ---- newspaper, tears, home tree, board sleigh
    const paper = new THREE.Mesh(new THREE.PlaneGeometry(0.33, 0.44), new THREE.MeshStandardMaterial({ map: paperTex(), roughness: 0.85, side: THREE.DoubleSide })); root.add(paper);
    const tears = Array.from({ length: 6 }, () => { const m = new THREE.Mesh(new THREE.SphereGeometry(0.009, 10, 8), new THREE.MeshPhysicalMaterial({ color: "#cfe8ff", roughness: 0.05, transmission: 0.6, thickness: 0.01 })); m.scale.set(1, 1.5, 1); root.add(m); return m; });
    const tree = makeTree(1.9, 0.75); root.add(tree); tree.position.set(...TREE);
    const sleighMat = new THREE.MeshBasicMaterial({ map: sleighTex(), transparent: true, depthWrite: false, opacity: 0.95 });
    const sleigh = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.2), sleighMat); root.add(sleigh);
    const track = Array.from({ length: 18 }, () => { const m = new THREE.Mesh(new THREE.CircleGeometry(0.04, 12), new THREE.MeshBasicMaterial({ color: "#ff5050", transparent: true })); root.add(m); return m; });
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
    // a shadow catcher on the desk top too (the phone + hands cast onto it)
    const sh = new THREE.ShadowMaterial({ opacity: 0.42 });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), sh); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; root.add(floor);
    const deskTop = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.76), new THREE.ShadowMaterial({ opacity: 0.5 })); deskTop.rotation.x = -Math.PI / 2; deskTop.position.set(0, 0.7605, 0); deskTop.receiveShadow = true; root.add(deskTop);
    const key = new THREE.DirectionalLight("#ffd8a8", 2.6); key.castShadow = true; key.shadow.mapSize.set(2048, 2048);
    const c = key.shadow.camera as THREE.OrthographicCamera; c.left = -5; c.right = 5; c.top = 5; c.bottom = -5; c.far = 40; key.shadow.bias = -0.0005; key.shadow.radius = 4;
    root.add(key, key.target);
    const rim = new THREE.DirectionalLight("#7fe0ff", 1.2); root.add(rim, rim.target);
    const fill = new THREE.DirectionalLight("#9ab4ff", 0.55); root.add(fill, fill.target);
    const hemi = new THREE.HemisphereLight("#c8d8ff", "#3a1a18", 0.5); root.add(hemi);
    const faceLight = new THREE.PointLight("#ffe6cc", 0, 3.0, 1.5); root.add(faceLight);
    const pm = new THREE.PMREMGenerator(gl); const envS = new THREE.Scene(); envS.background = new THREE.Color("#5a6a78");
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 8), new THREE.MeshBasicMaterial({ color: "#fff0d0" })); lamp.position.set(3, 2, 2); envS.add(lamp);
    const env = pm.fromScene(envS, 0.04).texture;
    return { root, col, kid, mom, air1, air2, air3, cast, red, redGlow, blk, airPh, paper, tears, tree, sleigh, track, holds, floor, deskTop, key, rim, fill, hemi, faceLight, env };
  }, [gl]);

  gl.toneMapping = THREE.NeutralToneMapping; gl.toneMappingExposure = 1.0; gl.setClearColor(0x000000, 0); gl.shadowMap.type = THREE.PCFSoftShadowMap;
  scene.background = null; scene.environment = S.env;
  const si = shotAt(f); const [, pid] = SHOTS[si]; const C = PLATES.cams[pid] as unknown as { loc: string; pos: V3; look: V3; fov: number }; const loc = C.loc;
  const cam = camera as THREE.PerspectiveCamera;
  cam.position.set(...C.pos); cam.lookAt(...C.look); cam.fov = (2 * Math.atan(OS * Math.tan((C.fov * Math.PI) / 360)) * 180) / Math.PI; cam.near = 0.02; cam.far = 200; cam.updateProjectionMatrix();
  const cp = new THREE.Vector3(...C.pos), lk = new THREE.Vector3(...C.look);
  if (loc === "war") {
    S.key.position.set(1.3, 2.4, 1.2); S.key.target.position.set(0, 1.0, -0.5); S.key.color.set("#ffcf98"); S.key.intensity = 2.8; S.hemi.intensity = 0.35;
    S.rim.position.set(0, 2.4, -3.8); S.rim.target.position.set(0, 1.2, -0.5); S.rim.intensity = 1.6;
  } else {
    S.key.position.set(2.2, 2.4, 0.6); S.key.target.position.set(-0.8, 0.8, -1.4); S.key.color.set("#ffd2a0"); S.key.intensity = 2.6; S.hemi.intensity = 0.5; S.rim.intensity = 0.3;
    S.rim.position.set(-3, 2, -1); S.rim.target.position.set(0, 1, -1);
  }
  S.fill.position.copy(cp).add(new THREE.Vector3(-0.6, 0.4, 0)); S.fill.target.position.copy(lk); S.fill.intensity = 0.6;
  S.faceLight.position.copy(cp).add(new THREE.Vector3(0.25, 0.3, 0)); S.faceLight.intensity = 0.95;
  for (const [k, g] of Object.entries(S.holds)) g.visible = k === loc;
  for (const c of S.cast) { c.root.visible = false; c.root.rotation.set(0, 0, 0); }
  for (const o of [S.red.base, S.red.hs, S.red.cord, S.redGlow, S.blk.base, S.blk.hs, S.blk.cord, S.paper, S.tree, S.sleigh, ...S.airPh, ...S.tears, ...S.track]) o.visible = false;
  S.deskTop.visible = loc === "war";

  const show = (c: Char3D, p: Pose, y = 0, seed = 1) => { c.root.visible = true; c.pose({ life: [f, seed], ...p }); c.root.position.y = y; c.root.updateWorldMatrix(true, true); };
  const faceFrom = (ref: PlateId, x: number, z: number) => { const r = PLATES.cams[ref].pos as unknown as V3; return Math.atan2(r[0] - x, r[2] - z); };
  const faceTo = (x: number, z: number, tx: number, tz: number) => Math.atan2(tx - x, tz - z);
  const wp = (c: Char3D, v: V3) => { const s = c.root.scale.x; return new THREE.Vector3(v[0] * s, v[1] * s, v[2] * s).applyAxisAngle(new THREE.Vector3(0, 1, 0), c.root.rotation.y).add(new THREE.Vector3(c.root.position.x, 0, c.root.position.z)); };
  /** handset at a character's right ear (body space), mouthpiece down by the chin */
  const atEar = (c: Char3D, hs: THREE.Group, side = 1) => {
    const p = wp(c, [side * 0.19, 1.33, 0.06]); hs.visible = true; hs.position.copy(p);
    hs.rotation.set(0, c.root.rotation.y + side * Math.PI / 2, 0); hs.rotateZ(-1.2 * side); hs.rotateX(0.0);
  };

  if (loc === "war") {
    // the red phone on the desk (every war shot); it jumps while ringing
    const rg = ringing(f); const jig = rg ? Math.sin(f * 2.3) : 0;
    S.red.base.visible = true; S.red.base.position.set(PH_POS.x, PH_POS.y + (rg ? 0.004 * Math.abs(Math.sin(f * 1.7)) : 0), PH_POS.z); S.red.base.rotation.set(0, -0.35, 0.05 * jig);
    S.redGlow.visible = true; S.redGlow.position.set(PH_POS.x, PH_POS.y + 0.08, PH_POS.z); S.redGlow.scale.setScalar(rg ? 0.5 + 0.15 * Math.abs(Math.sin(f * 0.6)) : 0.28); (S.redGlow.material as THREE.SpriteMaterial).opacity = rg ? 0.6 : 0.25;
    const cradle = () => { S.red.hs.visible = true; S.red.hs.position.set(PH_POS.x, PH_POS.y + 0.118 + (rg ? 0.01 * Math.abs(Math.sin(f * 2.9)) : 0), PH_POS.z - 0.005); S.red.hs.rotation.set(0, -0.35, 0.06 * jig); };
    // the colonel: where is the handset? 0-128 on the cradle (ringing), 120-150 grabbed, 150-925 at his ear (some shots), tail: hangs up ~935, rings again 968
    const CX = COL[0], CZ = COL[1];
    const yaw0 = faceFrom(pid === "W5" ? "W5" : "W1", CX, CZ);
    let onEar = false; let reach = 0;
    if (f < 112) reach = 0; else if (f < 128) reach = sstep((f - 112) / 16);
    if (f >= 128 && f < 935) onEar = true;
    if (pid === "W1" || pid === "W2" || pid === "W5") {
      let expr: Pose["expr"] = "shock"; let talk = 0; let hp = 0;
      if (f >= 150 && f < 262) expr = "curious";
      if (f >= 262 && f < 280) expr = "shock";
      if (f >= 280 && f < 325) { expr = "stern"; talk = 0.4 + 0.4 * Math.abs(Math.sin(f * 0.55)); }
      if (f >= 595 && f < 690) { expr = f < 640 ? "curious" : "nervous"; hp = 0.05; }
      if (f >= 690 && f < 760) { expr = "smile"; talk = 0.15 + 0.2 * Math.abs(Math.sin(f * 0.4)); }
      if (f >= 925 && f < 975) expr = "smile";
      if (f >= 975) expr = "shock";
      const tail = f >= 925; const hang = tail ? sstep((f - 925) / 14) : 0; const reach2 = f >= 990 ? sstep((f - 990) / 24) * 0.6 : 0;
      let handR: V3 = [0.24, 0.84, 0.34];
      const deskHand: V3 = [0.26, 0.8, 0.36];
      if (!onEar) handR = [lerp(deskHand[0], 0.24, reach), lerp(deskHand[1], 0.9, reach), lerp(deskHand[2], 0.72, reach)];
      if (tail) handR = [0.24, lerp(1.2, 0.82, hang) + 0.04 * reach2, lerp(0.5, 0.36, hang) + 0.2 * reach2];
      const ear: V3 = [0.2, 1.27, 0.12];
      if (onEar && !tail) handR = ear;
      const lookDown = (!onEar && f < 150) || f >= 960 ? 0.18 : 0;
      show(S.col, { x: CX, z: CZ, yaw: yaw0 - 0.1, expr, talk, headPitch: lookDown + hp, headYaw: f < 150 || f >= 960 ? -0.12 : 0, headTilt: onEar && !tail ? 0.1 : 0,
        handL: [-0.26, 0.8, 0.34], handR, lean: f < 150 || f >= 960 ? 0.08 : (f >= 280 && f < 325 ? 0.1 : 0), blink: expr === "shock" ? false : blinkAt(f, 2) }, 0, 2);
      if (onEar && !tail) atEar(S.col, S.red.hs);
      else if (!tail && reach > 0) { const hp2 = wp(S.col, handR); S.red.hs.visible = true; S.red.hs.position.copy(hp2); S.red.hs.rotation.set(0, -0.35, 0.3 * reach); }
      else if (tail && hang < 1) { atEar(S.col, S.red.hs); S.red.hs.position.lerp(new THREE.Vector3(PH_POS.x, PH_POS.y + 0.118, PH_POS.z), hang); }
      else cradle();
      if (S.red.hs.visible) { S.red.cord.visible = true; cordBetween(S.red.cord, new THREE.Vector3(PH_POS.x - 0.09, PH_POS.y + 0.02, PH_POS.z - 0.04), S.red.hs.position.clone().add(new THREE.Vector3(0, -0.03, 0))); }
    } else if (pid === "W3") {
      cradle();
      show(S.col, { x: CX, z: CZ, yaw: faceFrom("W3", CX, CZ) - 0.3, expr: f < 595 ? "curious" : "smile", headTilt: 0.1, handL: [-0.26, 0.8, 0.34], handR: [0.2, 1.27, 0.12], blink: blinkAt(f, 2) }, 0, 2);
      atEar(S.col, S.red.hs);
      S.red.cord.visible = true; cordBetween(S.red.cord, new THREE.Vector3(PH_POS.x - 0.09, PH_POS.y + 0.02, PH_POS.z - 0.04), S.red.hs.position.clone());
      const late = f >= 760;
      const A: [Char3D, number, number][] = [[S.air1, -1.7, -1.4], [S.air2, 1.4, -1.3], [S.air3, -1.25, 0.85]];
      A.forEach(([a, x, z], k) => {
        const yawC = k < 2 ? faceTo(x, z, 0, -3.9) : faceTo(x, z, CX, CZ);
        const yaw = late ? lerp(yawC, faceFrom("W3", x, z), 0.75) : yawC;
        show(a, { x, z, yaw, expr: late ? "smile" : "neutral", talk: late ? 0.3 + 0.3 * Math.abs(Math.sin(f * 0.5 + k)) : 0, headPitch: late ? 0 : 0.15,
          handL: [-0.2, 0.85, 0.3], handR: late ? [0.2, 1.27, 0.12] : [0.18, 0.9, 0.34], headTilt: late ? 0.1 : 0, blink: blinkAt(f, 10 + k) }, 0, 10 + k);
        if (late) atEar(a, S.airPh[k]);
      });
    } else if (pid === "W4") {
      // the map board: the grease-pencil sleigh coming down over the North Pole, a red dotted track behind it
      const u = sstep((f - 830) / 95);
      const bz = -3.93; const x = lerp(-0.7, 0.45, u), y = lerp(3.15, 2.45, u);
      S.sleigh.visible = true; S.sleigh.position.set(x, y, bz); S.sleigh.rotation.set(0, 0, -0.18);
      S.track.forEach((m, k) => { const t = k / 18; const uu = u * t; m.visible = uu > 0.02; m.position.set(lerp(-0.7, 0.45, uu) + 0.45, lerp(3.15, 2.45, uu) - 0.2, bz + 0.002); });
    }
  } else if (loc === "home") {
    S.tree.visible = true;
    if (pid === "H1") {
      // the kid on the black phone by the tree, crying (the colonel barked); the phone base held against his chest
      const KX = -0.08, KZ = -0.3; const yaw = faceFrom("H1", KX, KZ) - 0.2;
      const sob = Math.abs(Math.sin(f * 0.35));
      show(S.kid, { x: KX, z: KZ, yaw, expr: f < 345 ? "shock" : "nervous", headPitch: 0.06 + 0.03 * sob, headTilt: -0.12, bounce: 0.008 * sob,
        handR: [0.2, 1.27, 0.12], handL: [-0.08, 0.9, 0.28], blink: false }, 0, 4);
      atEar(S.kid, S.blk.hs); S.blk.hs.scale.setScalar(0.68 / 0.9 * 1.15);
      S.blk.base.visible = true; S.blk.base.position.copy(wp(S.kid, [-0.04, 0.86, 0.3])); S.blk.base.rotation.set(0, S.kid.root.rotation.y, 0); S.blk.base.scale.setScalar(1.1);
      S.blk.cord.visible = true; cordBetween(S.blk.cord, S.blk.base.position.clone().add(new THREE.Vector3(0.05, 0.03, 0)), S.blk.hs.position.clone());
      // tears rolling from both eyes
      S.tears.forEach((t, k) => { const side = k % 2 === 0 ? -1 : 1; const ph = ((f - 330) / 22 + k * 0.37) % 1; if (f < 338) return;
        const e = S.kid.head.localToWorld(new THREE.Vector3(side * 0.078, 0.215 - 0.14 * ph, 0.185 - 0.02 * ph)); t.visible = true; t.position.copy(e); });
    } else if (pid === "H3") {
      // mom shows the Sears ad: the paper at her chest, the page turned to the lens
      const MX = -0.2, MZ = -1.05; const yaw = faceFrom("H3", MX, MZ) - 0.1;
      const tap = f >= 420 && f < 470 ? Math.max(0, Math.sin((f - 420) * 0.5)) : 0;
      show(S.mom, { x: MX, z: MZ, yaw, expr: f < 430 ? "curious" : "smile", headPitch: -0.02, headTilt: 0.08,
        handL: [-0.16, 0.92, 0.3], handR: f >= 420 && f < 470 ? [0.17, 1.08 + 0.03 * tap, 0.36] : [0.16, 0.92, 0.3], blink: blinkAt(f, 3) }, 0, 3);
      S.paper.visible = true; S.paper.position.copy(wp(S.mom, [0, 0.94, 0.34])); S.paper.rotation.set(-0.06, S.mom.root.rotation.y + 0.06, 0);
    }
  }
  return <primitive object={S.root} dispose={null} />;
};

export const NoradLayer: React.FC = () => (
  <AbsoluteFill>
    <ThreeCanvas width={1440} height={2560} shadows gl={{ alpha: true, antialias: true, premultipliedAlpha: false }} camera={{ fov: 50, near: 0.02, far: 200 }}>
      <Inner />
    </ThreeCanvas>
  </AbsoluteFill>
);
