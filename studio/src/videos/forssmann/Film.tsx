// EP14 "Forssmann" (first LOOP-FORMAT episode, 33 s) - CHARACTER LAYER ONLY (template: plimsoll/Film.tsx): our 3D
// cartoon cast + moving props (the glowing fluoroscope screen in front of his chest with the tube creeping up into the
// heart, the rubber tube from his hand into his arm, the nurse strapped to the operating table, the Nobel medal, the
// angiogram on the cath-lab monitors) on a transparent background, each shot with the SAME camera as its Blender plate
// (shorts/forssmann/plates/plates.py CAMS). Composited by shorts/forssmann/final/composite.py.
import React, { useMemo } from "react";
import * as THREE from "three";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import { Char3D, blinkAt, Pose, V3 } from "./char3d";
import { AUDIO_END } from "./words";
import { PLATES, OS } from "./plates";

export const FPS = 30;
export const FORSS_FRAMES = Math.ceil(AUDIO_END * FPS);
type PlateId = keyof typeof PLATES.cams;
// shot list: [first frame, plate] - ends on the hook's plate so the loop is seamless
export const SHOTS: [number, PlateId][] = [
  [0, "X1"], [100, "O1"], [200, "O2"], [298, "B1"], [340, "O1"], [470, "O1"], [550, "O3"], [650, "X1"], [725, "N1"], [820, "M1"], [900, "X1"],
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
function canvasTex(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) {
  const c = document.createElement("canvas"); c.width = w; c.height = h; const g = c.getContext("2d")!; draw(g);
  const t = new THREE.CanvasTexture(c); t.anisotropy = 8; t.colorSpace = THREE.SRGBColorSpace; return { t, c, g };
}
let GLOWTEX: THREE.Texture | null = null;
function glowSprite(color: string) {
  if (!GLOWTEX) { const c = document.createElement("canvas"); c.width = c.height = 128; const g = c.getContext("2d")!;
    const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, "rgba(255,255,255,1)"); r.addColorStop(0.2, "rgba(255,255,255,0.55)"); r.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = r; g.fillRect(0, 0, 128, 128); GLOWTEX = new THREE.CanvasTexture(c); }
  return new THREE.Sprite(new THREE.SpriteMaterial({ map: GLOWTEX, color, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
}

/** the fluoroscope screen (0.62 x 0.8 m, wooden frame) showing his chest: ribs, spine, heart and the catheter, whose
 * glowing line is redrawn up to `progress` (0..1) from the left elbow to the right side of the heart */
function makeScreen() {
  const W = 620, H = 800;
  const { t, g } = canvasTex(W, H, () => {});
  const path: [number, number][] = [[20, 610], [90, 560], [150, 470], [190, 360], [235, 300], [290, 330], [330, 400], [345, 470]];
  const draw = (p: number) => {
    const bg = g.createRadialGradient(W / 2, H * 0.45, 40, W / 2, H * 0.45, 460); bg.addColorStop(0, "#2c5a52"); bg.addColorStop(1, "#071a18");
    g.fillStyle = bg; g.fillRect(0, 0, W, H);
    g.strokeStyle = "rgba(190,255,230,0.5)"; g.lineWidth = 14; g.lineCap = "round";
    for (let k = 0; k < 7; k++) { const y = 170 + k * 62; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(W / 2 + s * 28, y); g.quadraticCurveTo(W / 2 + s * 230, y - 40, W / 2 + s * 250, y + 70); g.stroke(); } }
    g.fillStyle = "rgba(200,255,235,0.45)"; for (let k = 0; k < 12; k++) g.fillRect(W / 2 - 18, 120 + k * 52, 36, 40);
    g.strokeStyle = "rgba(200,255,235,0.55)"; g.lineWidth = 22; g.beginPath(); g.moveTo(W / 2 - 40, 140); g.quadraticCurveTo(W / 2 - 170, 110, W / 2 - 270, 150); g.moveTo(W / 2 + 40, 140); g.quadraticCurveTo(W / 2 + 170, 110, W / 2 + 270, 150); g.stroke();
    const hg = g.createRadialGradient(W / 2 + 30, 470, 10, W / 2 + 30, 470, 150); hg.addColorStop(0, "rgba(230,255,240,0.75)"); hg.addColorStop(1, "rgba(230,255,240,0.05)");
    g.fillStyle = hg; g.beginPath(); g.ellipse(W / 2 + 30, 470, 130, 105, -0.5, 0, Math.PI * 2); g.fill();
    // the catheter: bright white line along the path up to progress p
    const n = path.length - 1; const upto = p * n;
    g.strokeStyle = "#ffffff"; g.lineWidth = 9; g.shadowColor = "#ffffff"; g.shadowBlur = 18; g.beginPath(); g.moveTo(...path[0]);
    for (let i = 0; i < n; i++) { if (upto <= i) break; const u = Math.min(1, upto - i); const [ax, ay] = path[i], [bx, by] = path[i + 1]; g.lineTo(ax + (bx - ax) * u, ay + (by - ay) * u); }
    g.stroke(); g.shadowBlur = 0;
    t.needsUpdate = true;
  };
  const grp = new THREE.Group();
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.8), new THREE.MeshBasicMaterial({ map: t, toneMapped: false })); grp.add(scr);
  const fm = std("#6a4424", 0.5);
  for (const [w, h, x, y] of [[0.72, 0.05, 0, 0.425], [0.72, 0.05, 0, -0.425], [0.05, 0.9, -0.335, 0], [0.05, 0.9, 0.335, 0]] as number[][]) { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.04), fm); b.position.set(x, y, -0.005); grp.add(b); }
  const glow = glowSprite("#9fffe0"); glow.scale.setScalar(1.3); glow.position.z = -0.03; (glow.material as THREE.SpriteMaterial).opacity = 0.35; grp.add(glow);
  shadowAll(grp); let last = -1;
  return { grp, set: (p: number) => { const q = Math.round(p * 200) / 200; if (q !== last) { draw(q); last = q; } } };
}
/** a thin red-brown rubber tube along a curve (rebuilt each frame from points) */
function makeTube() {
  const mat = std("#a0502a", 0.45); const m = new THREE.Mesh(new THREE.BufferGeometry(), mat); m.castShadow = true;
  return { m, set: (pts: THREE.Vector3[]) => { m.geometry.dispose(); m.geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 0.006, 8, false); } };
}
function makeMedal() {
  const g = new THREE.Group();
  const box = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.03, 0.16), std("#7a1420", 0.7)); box.position.y = 0.015; g.add(box);
  const lid = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.12, 0.012), std("#7a1420", 0.7)); lid.position.set(0, 0.075, -0.085); lid.rotation.x = -0.25; g.add(lid);
  const vel = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.004, 0.14), std("#e8e2d0", 0.9)); vel.position.y = 0.031; g.add(vel);
  const { t } = canvasTex(256, 256, (c) => {
    const gr = c.createRadialGradient(128, 110, 10, 128, 128, 128); gr.addColorStop(0, "#fff0a8"); gr.addColorStop(0.6, "#e8b440"); gr.addColorStop(1, "#a87418"); c.fillStyle = gr; c.beginPath(); c.arc(128, 128, 126, 0, Math.PI * 2); c.fill();
    c.strokeStyle = "#8a5e10"; c.lineWidth = 6; c.beginPath(); c.arc(128, 128, 112, 0, Math.PI * 2); c.stroke();
    for (let k = 0; k < 18; k++) { const a = Math.PI * 0.62 + (k / 17) * Math.PI * 1.76; c.fillStyle = "#9a6a14"; c.beginPath(); c.ellipse(128 + 96 * Math.cos(a), 128 + 96 * Math.sin(a), 10, 5, a + 0.6, 0, Math.PI * 2); c.fill(); }
    c.fillStyle = "#7a5010"; c.font = "bold 54px serif"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText("1956", 128, 128);
  });
  const coin = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.006, 48), [std("#c8962e", 0.3, 0.8), new THREE.MeshStandardMaterial({ map: t, roughness: 0.3, metalness: 0.7, emissive: "#6a4a10", emissiveIntensity: 0.35 }), std("#c8962e", 0.3, 0.8)]);
  coin.position.y = 0.04; g.add(coin);
  const gl = glowSprite("#fff0b0"); gl.position.set(0.02, 0.05, 0.02); gl.scale.setScalar(0.06); g.add(gl);
  shadowAll(g); return { g, gl };
}
/** angiogram for the cath-lab monitors: dark screen, white branching coronary tree, a thin guide wire */
function makeAngio() {
  const { t } = canvasTex(512, 384, (c) => {
    c.fillStyle = "#161a1e"; c.fillRect(0, 0, 512, 384);
    const gr = c.createRadialGradient(256, 200, 20, 256, 200, 220); gr.addColorStop(0, "rgba(120,130,140,0.6)"); gr.addColorStop(1, "rgba(30,34,38,0)"); c.fillStyle = gr; c.fillRect(0, 0, 512, 384);
    c.strokeStyle = "#f2f4f6"; c.lineCap = "round";
    const br = (x: number, y: number, a: number, len: number, w: number, d: number) => { if (d > 5 || w < 1) return; const x2 = x + len * Math.cos(a), y2 = y + len * Math.sin(a); c.lineWidth = w; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo((x + x2) / 2 + 12 * Math.sin(d), (y + y2) / 2, x2, y2); c.stroke(); br(x2, y2, a - 0.5, len * 0.75, w * 0.7, d + 1); br(x2, y2, a + 0.45, len * 0.7, w * 0.65, d + 1); };
    br(200, 90, 1.0, 70, 9, 0); br(320, 100, 2.1, 65, 8, 0);
    c.strokeStyle = "#ffffff"; c.lineWidth = 2; c.beginPath(); c.moveTo(0, 360); c.quadraticCurveTo(140, 300, 200, 90); c.stroke();
    c.fillStyle = "#7ef0c8"; c.font = "bold 18px monospace"; c.fillText("LAO 30  CRAN 20", 14, 26); c.fillText("HR 72", 430, 26);
  });
  return new THREE.MeshBasicMaterial({ map: t, toneMapped: false });
}

const Inner: React.FC = () => {
  const f = useCurrentFrame();
  const { camera, scene, gl } = useThree();
  const S = useMemo(() => {
    const root = new THREE.Group();
    const forss = new Char3D({ skin: "#efc6a4", hair: "#2a1e16", hairStyle: "side", shirt: "#ffffff", tie: "#2a3a6a", vest: "#5a6a7a", coat: "#f4f6f4", pants: "#2a2a34", limb: "#f4f6f4", shoes: "#1a1616" });
    const nurse = new Char3D({ skin: "#f0c8a8", hair: "#6a4a2a", bun: true, nurseCap: true, shirt: "#f4f6f8", vest: "#dfe8f2", skirt: "#cfe0ee", noTie: true, limb: "#f4f6f8", shoes: "#f0f0f0" });
    const boss = new Char3D({ skin: "#f2cca8", hair: "#d8d4cc", hairStyle: "bald-ring", glasses: true, moustache: true, shirt: "#ffffff", tie: "#5a1a1a", vest: "#3a3a44", coat: "#f4f6f4", pants: "#2a2a34", limb: "#f4f6f4" });
    const doc = new Char3D({ skin: "#a86c48", hair: "#1a1210", shirt: "#1a8a8a", noTie: true, vest: "#1a8a8a", pants: "#1a8a8a", limb: "#1a8a8a", shoes: "#e8eef2", cap: "#1a8a8a" });
    const patient = new Char3D({ skin: "#e2b08a", hair: "#7a4a2a", shirt: "#a8c8e8", noTie: true, vest: "#a8c8e8", pants: "#a8c8e8", limb: "#a8c8e8", shoes: "#e8eef2" });
    const cast = [forss, nurse, boss, doc, patient];
    for (const c of cast) { root.add(c.root); shadowAll(c.root); }
    const screen = makeScreen(); root.add(screen.grp);
    const tube = makeTube(); root.add(tube.m);
    const coil = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.007, 8, 40), std("#a0502a", 0.45)); coil.rotation.x = Math.PI / 2; coil.castShadow = true; root.add(coil);
    const straps = [0, 1].map(() => { const s = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.04, 0.66), std("#6a3a1a", 0.6)); s.castShadow = true; root.add(s); return s; });
    const medal = makeMedal(); root.add(medal.g);
    const angioM = makeAngio(); const mons = [0, 1, 2].map((k) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.44), angioM); m.position.set(0.725 + k * 0.6, 1.7, -1.83); root.add(m); return m; });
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
    return { root, forss, nurse, boss, doc, patient, cast, screen, tube, coil, straps, medal, mons, holds, floor, key, fill, hemi };
  }, []);

  gl.toneMapping = THREE.NeutralToneMapping; gl.toneMappingExposure = 1.0; gl.setClearColor(0x000000, 0); gl.shadowMap.type = THREE.PCFSoftShadowMap;
  scene.background = null;
  const si = shotAt(f); const [, pid] = SHOTS[si]; const C = PLATES.cams[pid] as unknown as { loc: string; pos: V3; look: V3; fov: number }; const loc = C.loc;
  const cam = camera as THREE.PerspectiveCamera;
  cam.position.set(...C.pos); cam.lookAt(...C.look); cam.fov = (2 * Math.atan(OS * Math.tan((C.fov * Math.PI) / 360)) * 180) / Math.PI; cam.near = 0.02; cam.far = 400; cam.updateProjectionMatrix();
  const cp = new THREE.Vector3(...C.pos), lk = new THREE.Vector3(...C.look);
  S.key.position.set(lk.x + 3.0, lk.y + 2.6, lk.z + 0.6); S.key.target.position.copy(lk);
  if (loc === "oroom" || loc === "office") S.key.position.set(lk.x - 3, lk.y + 2.0, lk.z + 0.6);
  S.fill.position.copy(cp).add(new THREE.Vector3(-0.4, 0.8, 0)); S.fill.target.position.copy(lk);
  S.key.intensity = 2.0; S.fill.intensity = 1.25; S.hemi.intensity = 1.0;
  for (const [k, g] of Object.entries(S.holds)) g.visible = k === loc;
  S.floor.visible = true; S.floor.position.y = 0;
  for (const c of S.cast) { c.root.visible = false; c.root.rotation.set(0, 0, 0); }
  for (const o of [S.screen.grp, S.tube.m, S.coil, ...S.straps, S.medal.g, ...S.mons]) o.visible = false;

  const show = (c: Char3D, p: Pose, y = 0, seed = 1) => { c.root.visible = true; c.pose({ life: [f, seed], ...p }); c.root.position.y = y; c.root.updateWorldMatrix(true, true); };
  const faceFrom = (ref: PlateId, x: number, z: number) => { const r = PLATES.cams[ref].pos as unknown as V3; return Math.atan2(r[0] - x, r[2] - z); };
  const faceTo = (x: number, z: number, tx: number, tz: number) => Math.atan2(tx - x, tz - z);
  const lag = (n: number) => f - n;
  const wp = (o: THREE.Object3D) => { const v = new THREE.Vector3(); o.getWorldPosition(v); return v; };
  /** lay a posed character on its back along x (head toward -x) on a surface at height y, centred at x, z */
  const layDown = (c: Char3D, x: number, y: number, z: number) => { c.root.rotation.set(0, 0, Math.PI / 2); c.root.position.set(x + 0.8, y + 0.16, z); c.root.updateWorldMatrix(true, true); };

  if (loc === "xray") {
    // he stands behind the screen at the tube stand; his head above it, the screen glowing on his chest; his right hand
    // pushes the tube into his left elbow, held out to the side
    const X = 0.0, Z = -1.3; const yaw = faceFrom("X1", X, Z) - 0.1;
    const push = f < 100 ? 0.3 + 0.7 * sstep(f / 90) : 1.0;
    const pushHand = Math.sin(f * 0.35) * (f < 95 ? 1 : 0.25);
    show(S.forss, { x: X, z: Z, yaw, headPitch: f < 100 || f >= 900 ? 0.18 : 0.05, headYaw: f >= 650 && f < 725 ? -0.25 : 0,
      expr: f >= 900 ? "smile" : f >= 650 ? "relief" : "grit", handL: [-0.52, 1.0, 0.12], handR: [-0.36 + 0.03 * pushHand, 1.02, 0.3], blink: blinkAt(f, 1), bounce: f >= 900 ? 0 : 0.004 * pushHand }, 0, 1);
    S.screen.grp.visible = true; S.screen.set(push);
    const sp = new THREE.Vector3(0, 0.86, 0.26).applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw).add(new THREE.Vector3(X, 0, Z));
    S.screen.grp.position.copy(sp); S.screen.grp.rotation.set(0, yaw, 0); S.screen.grp.scale.setScalar(0.82);
    const hR = wp(S.forss.arms[0].hand), eL = wp(S.forss.arms[1].elbow);
    S.tube.m.visible = true; S.tube.set([hR, hR.clone().lerp(eL, 0.5).add(new THREE.Vector3(0, -0.12, 0.05)), eL]);
  } else if (loc === "oroom" && pid !== "O3") {
    const TX = 1.5, TZ = -1.0;   // his spot behind the side table, facing the camera side (arm on the towel)
    if (pid === "O1" && f < 200) {
      // wide: he paces by the table holding a coil of tube, full of his idea
      const u = sstep((f - 100) / 80);
      show(S.forss, { x: lerp(-0.6, 0.9, u), z: 0.2, yaw: f < 180 ? faceTo(-0.6, 0.2, 0.9, 0.2) : faceFrom("O1", 0.9, 0.2), walk: f < 180 ? (f - 100) / 14 : 0, expr: "smile",
        handR: [0.14, 1.0, 0.3], handL: [-0.14, 1.0, 0.3], blink: blinkAt(f, 1) }, 0, 1);
      S.coil.visible = true; const v = new THREE.Vector3(0, 1.0, 0.36); S.forss.body.localToWorld(v); S.coil.position.copy(v); S.coil.rotation.set(0.2, 0, 0);
    } else if (pid === "O2") {
      // MCU: he holds the tube up to the light, then traces the vein up his arm to his heart
      const trace = kf(lag(5), [[232, 0], [262, 1], [290, 1]]);
      show(S.forss, { x: TX, z: TZ, yaw: faceFrom("O2", TX, TZ) + 0.25, headPitch: -0.05, expr: f < 245 ? "curious" : "smile",
        handR: lerp3([0.26, 1.22, 0.36], [-0.12, 1.12, 0.2], trace), handL: lerp3([-0.22, 1.05, 0.32], [-0.42, 1.0, 0.12], trace), blink: blinkAt(f, 1) }, 0, 1);
      S.coil.visible = true; const v = new THREE.Vector3(0.26, 1.22, 0.42); S.forss.body.localToWorld(v); S.coil.position.copy(v); S.coil.rotation.set(Math.PI / 2, 0, 0);
    } else if (pid === "O1" && f < 470) {
      // he asks the nurse at the instrument cabinet; "do it on me" - she points at herself
      const NX = 1.05, NZ = -1.85, FX = 0.15, FZ = -0.45;
      const me = f >= 432;
      show(S.nurse, { x: NX, z: NZ, yaw: faceTo(NX, NZ, FX, FZ) + 0.5, expr: me ? "smile" : "curious", headTilt: 0.08, handR: me ? [0.05, 1.18, 0.22] : [0.2, 0.9, 0.2], handL: [-0.2, 0.9, 0.2], blink: blinkAt(f, 5) }, 0, 5);
      show(S.forss, { x: FX, z: FZ, yaw: faceTo(FX, FZ, NX, NZ) + 0.9, expr: f < 430 ? "smile" : "curious", handR: [0.36, 1.25, 0.25], handL: [-0.26, 0.6, 0.03], blink: blinkAt(f, 1) }, 0, 1);
    } else {
      // she lies strapped to the table (annoyed); he sits at the side table and does it on himself - grinning
      show(S.nurse, { expr: "stern", headYaw: 0.5, handR: [0.24, 0.75, 0.05], handL: [-0.24, 0.75, 0.05], blink: blinkAt(f, 5) }, 0, 5);
      layDown(S.nurse, -0.1, 0.83, -1.15);
      S.straps.forEach((s, k) => { s.visible = true; s.position.set(k ? 0.42 : 0.02, 1.0, -1.18); });
      const wink = f >= 505 && f < 530;
      show(S.forss, { x: TX, z: TZ, yaw: 0, expr: "smile", blink: wink, headTilt: 0.1, headYaw: 0.35, handL: [-0.15, 0.86, 0.45], handR: [0.1, 0.9, 0.42] }, 0, 1);
      const hR = wp(S.forss.arms[0].hand), eL = wp(S.forss.arms[1].elbow); S.tube.m.visible = f >= 515;
      if (f >= 515) S.tube.set([hR, hR.clone().lerp(eL, 0.5).add(new THREE.Vector3(0, 0.02, 0.03)), eL]);
    }
  } else if (pid === "O3") {
    // insert: his forearm on the towel, the tube sliding into the elbow; his hand feeds it in, a coil shrinking beside it
    const TX = 1.5, TZ = -1.0;
    show(S.forss, { x: TX, z: TZ, yaw: 0, expr: "grit", handL: [-0.15, 0.86, 0.45], handR: [0.1 + 0.03 * Math.sin(f * 0.4), 0.9, 0.42], blink: blinkAt(f, 1) }, 0, 1);
    const hR = wp(S.forss.arms[0].hand), eL = wp(S.forss.arms[1].elbow);
    S.tube.m.visible = true; S.tube.set([new THREE.Vector3(1.68, 0.835, -0.42), hR.clone().add(new THREE.Vector3(0.03, -0.02, 0)), hR, hR.clone().lerp(eL, 0.5).add(new THREE.Vector3(0, -0.01, 0.0)), eL]);
    S.coil.visible = true; S.coil.position.set(1.7, 0.836, -0.45); S.coil.rotation.set(Math.PI / 2, 0, 0); S.coil.scale.setScalar(kf(f, [[550, 1.2], [650, 0.55]]));
  } else if (loc === "office") {
    if (pid === "B1") {
      // the boss behind his desk: "no" - head shake, a raised palm
      const X = 0.0, Z = -1.45; const no = f >= 318 && f < 340;
      show(S.boss, { x: X, z: Z, yaw: faceFrom("B1", X, Z) - 0.15, headYaw: no ? 0.3 * Math.sin((f - 318) * 0.7) : 0, headPitch: -0.04, expr: "stern",
        handR: no ? [0.42, 1.12, 0.4] : [0.25, 0.84, 0.36], handL: [-0.25, 0.84, 0.36], blink: blinkAt(f, 3) }, 0, 3);
    } else {
      // the Nobel medal on the desk, the lid opening
      S.medal.g.visible = true; S.medal.g.position.set(0.0, 0.786, -0.85); S.medal.g.rotation.set(0, 0.2, 0);
      S.medal.gl.scale.setScalar(0.04 + 0.05 * Math.max(0, Math.sin((f - 725) * 0.12)));
      S.floor.position.y = 0.786;
    }
  } else if (loc === "cathlab") {
    // today: a cardiologist watches the angiogram on the monitors, the patient on the table
    S.mons.forEach((m) => { m.visible = true; });
    show(S.patient, { expr: "relief", headYaw: 0.4, handR: [0.24, 0.75, 0.05], handL: [-0.24, 0.75, 0.05], blink: blinkAt(f, 8) }, 0, 8);
    layDown(S.patient, 0.0, 1.0, -1.1);
    const X = 1.45, Z = -0.4;
    show(S.doc, { x: X, z: Z, yaw: faceTo(X, Z, 1.2, -1.8) + 0.4, headPitch: -0.15, expr: "smile", handR: [0.2, 1.05, 0.3], handL: [-0.2, 1.0, 0.25], blink: blinkAt(f, 9) }, 0, 9);
  }
  return <primitive object={S.root} dispose={null} />;
};

export const ForssLayer: React.FC = () => (
  <AbsoluteFill>
    <ThreeCanvas width={1440} height={2560} shadows gl={{ alpha: true, antialias: true, premultipliedAlpha: false }} camera={{ fov: 50, near: 0.02, far: 400 }}>
      <Inner />
    </ThreeCanvas>
  </AbsoluteFill>
);
