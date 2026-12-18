// EP15 "Stapp" (loop format, 31.5 s) - CHARACTER LAYER ONLY (template: forssmann/Film.tsx): our 3D cartoon cast + the
// moving props (the Sonic Wind rocket sled with flames, smoke and water-brake spray, the tipping microphone, the modern
// seat belt + buckle) on a transparent background, each shot with the SAME camera as its Blender plate
// (shorts/stapp/plates/plates.py CAMS). Composited by shorts/stapp/final/composite.py.
import React, { useMemo } from "react";
import * as THREE from "three";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import { Char3D, blinkAt, Pose, V3 } from "./char3d";
import { PLATES, OS } from "./plates";

export const FPS = 30;
export const STAPP_FRAMES = 945;
type PlateId = keyof typeof PLATES.cams;
// shot list: [first frame, plate] - ends on the hook's plate, the sled still approaching, so the loop is seamless
export const SHOTS: [number, PlateId][] = [
  [0, "D1"], [66, "D2"], [140, "D3"], [186, "D4"], [262, "D4"], [330, "D4"], [392, "D1"], [440, "D2"], [490, "D2"],
  [575, "P1"], [655, "P2"], [712, "C1"], [830, "C2"], [885, "D1"],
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
let GLOWTEX: THREE.Texture | null = null, PUFFTEX: THREE.Texture | null = null;
function glowTex() {
  if (!GLOWTEX) { const c = document.createElement("canvas"); c.width = c.height = 128; const g = c.getContext("2d")!;
    const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, "rgba(255,255,255,1)"); r.addColorStop(0.2, "rgba(255,255,255,0.55)"); r.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = r; g.fillRect(0, 0, 128, 128); GLOWTEX = new THREE.CanvasTexture(c); }
  return GLOWTEX;
}
function puffTex() {
  if (!PUFFTEX) { const c = document.createElement("canvas"); c.width = c.height = 128; const g = c.getContext("2d")!;
    for (let k = 0; k < 7; k++) { const x = 64 + 22 * Math.cos(k * 2.4), y = 64 + 18 * Math.sin(k * 1.7); const r = g.createRadialGradient(x, y, 0, x, y, 40);
      r.addColorStop(0, "rgba(255,255,255,0.55)"); r.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = r; g.fillRect(0, 0, 128, 128); }
    PUFFTEX = new THREE.CanvasTexture(c); }
  return PUFFTEX;
}
const glowSprite = (color: string) => new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
const puffSprite = (color: string) => new THREE.Sprite(new THREE.SpriteMaterial({ map: puffTex(), color, depthWrite: false, transparent: true }));

/** the Sonic Wind No. 1 rocket sled, origin = front tip on the rail-top centre line (rails at y 0.4), pointing +x:
 * slippers on both rails, a bright yellow frame, the open seat tub at the front (seat centre 0.5 m behind the tip),
 * a back plate, the rocket cluster at the rear with flame cones + glow, the water scoop under the nose */
function makeSled() {
  const g = new THREE.Group();
  const yel = std("#ffc21a", 0.4, 0.2), steel = std("#c8ccd2", 0.3, 0.9), dark = std("#2a2c30", 0.5, 0.4), red = std("#d8321e", 0.45, 0.1);
  const B = (w: number, h: number, d: number, x: number, y: number, z: number, m: THREE.Material) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); g.add(b); return b; };
  for (const z of [-1.07, 1.07]) for (const x of [-0.6, -3.4]) B(0.7, 0.12, 0.26, x, 0.46, z, dark);           // slippers
  for (const z of [-0.95, 0.95]) B(4.4, 0.16, 0.14, -2.0, 0.6, z, yel);                                         // side rails of the frame
  for (const x of [-0.4, -1.6, -2.8, -3.9]) B(0.14, 0.14, 2.0, x, 0.6, 0, yel);                                // cross members
  B(1.0, 0.06, 1.0, -0.5, 0.66, 0, dark);                                                                     // seat floor
  for (const z of [-0.5, 0.5]) B(1.0, 0.36, 0.06, -0.5, 0.85, z, yel);                                         // tub sides
  B(0.06, 0.3, 1.0, 0.0, 0.82, 0, yel);                                                                       // tub front (waist high)
  B(0.3, 0.18, 1.0, 0.15, 0.62, 0, red);                                                                      // red bumper / nose plate
  B(0.08, 1.0, 0.9, -1.05, 1.15, 0, steel);                                                                   // back plate
  B(0.08, 0.14, 0.5, -1.05, 1.72, 0, steel);                                                                  // head rest
  const scoop = B(0.3, 0.12, 0.3, -0.3, 0.34, 0, dark);                                                       // water scoop
  // rocket cluster: 3 x 3 tubes along x at the rear
  const nozzles: THREE.Vector3[] = [];
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) {
    const y = 0.92 + i * 0.26, z = (j - 1) * 0.28;
    const t = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 2.0, 16), steel); t.rotation.z = Math.PI / 2; t.position.set(-2.8, y, z); g.add(t);
    const n = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.13, 0.16, 16), dark); n.rotation.z = Math.PI / 2; n.position.set(-3.86, y, z); g.add(n);
    nozzles.push(new THREE.Vector3(-3.95, y, z));
  }
  B(2.0, 0.06, 0.95, -2.8, 0.78, 0, yel);
  shadowAll(g);
  const fm = new THREE.MeshBasicMaterial({ color: "#ffb030", transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false });
  const fm2 = new THREE.MeshBasicMaterial({ color: "#fff4c0", transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false });
  const flames = nozzles.map((p) => { const fl = new THREE.Group(); const a = new THREE.Mesh(new THREE.ConeGeometry(0.12, 1.4, 12, 1, true), fm); a.rotation.z = Math.PI / 2; a.position.x = -0.7;
    const b = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.7, 12, 1, true), fm2); b.rotation.z = Math.PI / 2; b.position.x = -0.35; fl.add(a, b); fl.position.copy(p); g.add(fl); return fl; });
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color: "#ffa040", blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })); glow.position.set(-4.4, 1.18, 0); glow.scale.setScalar(2.0); g.add(glow);
  return { g, flames, glow, scoop };
}

const Inner: React.FC = () => {
  const f = useCurrentFrame();
  const { camera, scene, gl } = useThree();
  const S = useMemo(() => {
    const root = new THREE.Group();
    const stapp = new Char3D({ skin: "#efc4a0", hair: "#2a1e16", hairStyle: "side", moustache: true, shirt: "#8a9a62", noTie: true, vest: "#8a9a62", pants: "#7a8a56", limb: "#8a9a62", shoes: "#2a2018" });
    // his white crash helmet (open face) + chin strap; the shoulder harness straps of the sled
    const helmet = new THREE.Group(); const hwm = std("#f4f4f0", 0.3, 0.1);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.22 * 1.16, 28, 14, 0, Math.PI * 2, 0, Math.PI / 1.9), hwm); dome.position.y = 0.22 * 1.36; dome.scale.set(1, 0.95, 1.06); helmet.add(dome);
    const stripe = new THREE.Mesh(new THREE.SphereGeometry(0.22 * 1.18, 28, 14, -0.12, 0.24, 0, Math.PI / 2), std("#d8321e", 0.4)); stripe.position.y = 0.22 * 1.36; stripe.scale.set(1, 0.95, 1.06); helmet.add(stripe);
    stapp.head.add(helmet);
    const harness = new THREE.Group(); const hm = std("#3a3a40", 0.6);
    for (const s of [-1, 1]) { const st = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.62, 0.02), hm); st.scale.set(0.7, 0.45, 1); st.position.set(s * 0.1, 0.98, 0.16); st.rotation.z = s * 0.06; harness.add(st); }
    const lap = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.07, 0.02), hm); lap.position.set(0, 0.88, 0.15); harness.add(lap);
    const bk = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.025), std("#c8ccd2", 0.3, 0.9)); bk.position.set(0, 0.9, 0.165); harness.add(bk);
    stapp.body.add(harness);
    const vol = [
      new Char3D({ skin: "#8a5a3c", hair: "#1a1210", shirt: "#c8b48a", noTie: false, tie: "#4a4a3a", pants: "#6a6450", limb: "#c8b48a", cap: "#5a5a48", shoes: "#2a2018" }),
      new Char3D({ skin: "#f0c8a4", hair: "#c89a5a", shirt: "#c8b48a", tie: "#4a4a3a", pants: "#6a6450", limb: "#c8b48a", cap: "#5a5a48", shoes: "#2a2018" }),
      new Char3D({ skin: "#c48a60", hair: "#2a1a12", shirt: "#c8b48a", tie: "#4a4a3a", pants: "#6a6450", limb: "#c8b48a", cap: "#5a5a48", shoes: "#2a2018" }),
    ];
    const rep = [
      new Char3D({ skin: "#f2cca8", hair: "#5a3a22", shirt: "#ffffff", tie: "#a82a2a", coat: "#6a6a72", pants: "#4a4a52", limb: "#6a6a72", hat: { color: "#4a3a2a", band: "#1a1a1a" } }),
      new Char3D({ skin: "#9a6444", hair: "#1a1210", shirt: "#ffffff", tie: "#2a4a8a", coat: "#8a6a48", pants: "#4a3a2a", limb: "#8a6a48", hat: { color: "#6a6a72", band: "#2a2a2a" } }),
      new Char3D({ skin: "#e8b890", hair: "#2a1e16", shirt: "#e8eef6", tie: "#2a6a4a", coat: "#3a4a6a", pants: "#2a2a34", limb: "#3a4a6a", glasses: true, hat: { color: "#8a7a5a", band: "#3a2a1a" } }),
    ];
    const driver = new Char3D({ skin: "#b07a52", hair: "#1a1210", hairStyle: "crew", shirt: "#e8574a", noTie: true, vest: "#e8574a", pants: "#2a3a5a", limb: "#e8574a", shoes: "#f0f0f0" });
    const cast = [stapp, ...vol, ...rep, driver];
    for (const c of cast) { root.add(c.root); shadowAll(c.root); }
    const sled = makeSled(); root.add(sled.g);
    // smoke puffs (rocket exhaust) + spray droplets (water brake)
    const smoke = Array.from({ length: 36 }, () => { const s = puffSprite("#dcd6cc"); root.add(s); return s; });
    const spray = Array.from({ length: 70 }, () => { const s = puffSprite("#ffffff"); root.add(s); return s; });
    // the microphone that tips over at "...will."
    const mic = new THREE.Group(); const mstem = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.26, 8), std("#c8ccd2", 0.3, 0.9)); mstem.position.y = 0.13; mic.add(mstem);
    const mhead = new THREE.Mesh(new THREE.CapsuleGeometry(0.035, 0.06, 6, 12), std("#3a3c40", 0.4, 0.6)); mhead.position.y = 0.3; mic.add(mhead);
    const mbase = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.02, 16), std("#2a2c30", 0.4, 0.6)); mbase.position.y = 0.01; mic.add(mbase); shadowAll(mic); root.add(mic);
    // photographers' flash bursts (press room)
    const flash = [0, 1].map(() => { const s = glowSprite("#fffbe8"); root.add(s); return s; });
    // modern seat belt: the strap (tube rebuilt per frame) + the steel tongue
    const beltM = std("#2a2c32", 0.7); const belt = new THREE.Mesh(new THREE.BufferGeometry(), beltM); root.add(belt);
    const tongue = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.07, 0.008), std("#d8dce0", 0.25, 0.95)); root.add(tongue);
    const click = glowSprite("#ffffff"); root.add(click);
    const hmat = new THREE.MeshBasicMaterial({ colorWrite: false });
    const holds: Record<string, THREE.Group> = {};
    for (const [loc, list] of Object.entries(PLATES.holdouts)) {
      const g = new THREE.Group(); holds[loc] = g; root.add(g);
      for (const h of list as unknown as { kind: string; x: number[]; y: number[]; z: number[] }[]) {
        const m = new THREE.Mesh(new THREE.BoxGeometry(h.x[1] - h.x[0], h.y[1] - h.y[0], h.z[1] - h.z[0]), hmat);
        m.position.set((h.x[0] + h.x[1]) / 2, (h.y[0] + h.y[1]) / 2, (h.z[0] + h.z[1]) / 2); m.renderOrder = -1; g.add(m);
      }
    }
    const sh = new THREE.ShadowMaterial({ opacity: 0.32 });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), sh); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; root.add(floor);
    const key = new THREE.DirectionalLight("#fff4e6", 2.1); key.castShadow = true; key.shadow.mapSize.set(2048, 2048);
    const c = key.shadow.camera as THREE.OrthographicCamera; c.left = -8; c.right = 8; c.top = 8; c.bottom = -8; c.far = 80; key.shadow.bias = -0.0005; key.shadow.radius = 6;
    root.add(key, key.target);
    const fill = new THREE.DirectionalLight("#fff2e4", 1.2); root.add(fill, fill.target);
    const hemi = new THREE.HemisphereLight("#eef6ff", "#d8b890", 1.05); root.add(hemi);
    return { root, stapp, helmet, harness, vol, rep, driver, cast, sled, smoke, spray, mic, flash, belt, tongue, click, holds, floor, key, fill, hemi };
  }, []);

  gl.toneMapping = THREE.NeutralToneMapping; gl.toneMappingExposure = 1.0; gl.setClearColor(0x000000, 0); gl.shadowMap.type = THREE.PCFSoftShadowMap;
  scene.background = null;
  const si = shotAt(f); const [, pid] = SHOTS[si]; const C = PLATES.cams[pid] as unknown as { loc: string; pos: V3; look: V3; fov: number }; const loc = C.loc;
  const cam = camera as THREE.PerspectiveCamera;
  cam.position.set(...C.pos); cam.lookAt(...C.look); cam.fov = (2 * Math.atan(OS * Math.tan((C.fov * Math.PI) / 360)) * 180) / Math.PI; cam.near = 0.02; cam.far = 3000; cam.updateProjectionMatrix();
  const cp = new THREE.Vector3(...C.pos), lk = new THREE.Vector3(...C.look);
  // key = the plate's sun direction (from +x +z, high) outdoors; window side indoors
  if (loc === "desert") S.key.position.set(lk.x + 5, lk.y + 7.5, lk.z + 4.5); else if (loc === "press") S.key.position.set(lk.x + 3, lk.y + 2.2, lk.z + 1.2); else S.key.position.set(lk.x - 1.5, lk.y + 2.5, lk.z + 2.0);
  S.key.target.position.copy(lk);
  S.fill.position.copy(cp).add(new THREE.Vector3(-0.4, 0.8, 0)); S.fill.target.position.copy(lk);
  S.key.intensity = loc === "desert" ? 2.6 : 2.0; S.fill.intensity = 1.25; S.hemi.intensity = loc === "desert" ? 1.15 : 1.0;
  for (const [k, g] of Object.entries(S.holds)) g.visible = k === loc;
  S.floor.visible = true; S.floor.position.y = 0;
  for (const c of S.cast) { c.root.visible = false; c.root.rotation.set(0, 0, 0); c.head.scale.set(1, 1, 1); c.showLegs(true); }
  for (const o of [S.sled.g, S.mic, S.belt, S.tongue, S.click, ...S.smoke, ...S.spray, ...S.flash]) o.visible = false;
  S.helmet.visible = false; S.harness.visible = false;

  const show = (c: Char3D, p: Pose, y = 0, seed = 1) => { c.root.visible = true; c.pose({ life: [f, seed], ...p }); c.root.position.y = y; c.root.updateWorldMatrix(true, true); };
  const faceFrom = (ref: PlateId, x: number, z: number) => { const r = PLATES.cams[ref].pos as unknown as V3; return Math.atan2(r[0] - x, r[2] - z); };
  const faceTo = (x: number, z: number, tx: number, tz: number) => Math.atan2(tx - x, tz - z);
  const EAST = Math.PI / 2;   // facing +x (the sled's direction)

  // ---- sled position along the track (front tip x) - one continuous run for the loop: D1 shots share the same law
  const V = 0.18;   // m per frame in the D1 pass (reads as a blur of speed with the composite's motion blur + shake)
  const runX = (t: number) => 0.5 + V * t;   // t = frames since the loop point (frame 0)
  /** put the sled at front tip x, with flames (lit) and an exhaust trail; burn = 0..1 */
  const placeSled = (x: number, burn: number, trail: (k: number) => number | null) => {
    S.sled.g.visible = true; S.sled.g.position.set(x, 0, 0);
    const fl = (k: number) => 0.75 + 0.25 * Math.sin(f * 2.3 + k * 1.7) + 0.12 * Math.sin(f * 5.1 + k);
    S.sled.flames.forEach((g, k) => { g.visible = burn > 0.02; g.scale.set(burn * fl(k) * 1.3, 0.8 + 0.4 * burn, 0.8 + 0.4 * burn); });
    S.sled.glow.visible = burn > 0.02; (S.sled.glow.material as THREE.SpriteMaterial).opacity = 0.32 * burn; S.sled.glow.scale.setScalar(1.3 + 0.5 * burn * fl(0));
    S.smoke.forEach((s, k) => { const tx = trail(k); s.visible = tx !== null; if (tx === null) return; const age = k * 2 + (f % 2);
      s.position.set(tx - 4.2 - age * 0.06, 1.1 + age * 0.03 + 0.15 * Math.sin(k * 1.9), 0.25 * Math.sin(k * 2.7)); s.scale.setScalar(0.6 + age * 0.07);
      (s.material as THREE.SpriteMaterial).opacity = Math.max(0, 0.5 - age * 0.007); });
  };
  /** Stapp seated in the sled tub (legs hidden by the tub), harness on, helmet on */
  const stappInSled = (sx: number, p: Pose, bounce = 0) => {
    S.helmet.visible = true; S.harness.visible = true; S.stapp.showLegs(false);
    show(S.stapp, { x: sx - 0.5, z: 0, yaw: EAST, handL: [-0.2, 0.92, 0.2], handR: [0.2, 0.92, 0.2], blink: blinkAt(f, 1), ...p }, bounce, 1);
  };
  const sprayAt = (sx: number, amt: number) => {
    S.spray.forEach((s, k) => { const age = (k * 3 + f) % 26; const side = k % 2 ? 1 : -1; const up = 0.5 + ((k * 37) % 10) / 10;
      s.visible = amt > 0.02; if (!s.visible) return;
      s.position.set(sx + 0.4 - age * 0.12 * (1 + (k % 3) * 0.3), 0.45 + up * age * 0.22 - 0.012 * age * age, side * (0.6 + age * 0.09 * up));
      s.scale.setScalar((0.4 + age * 0.09) * (0.6 + 0.6 * amt)); (s.material as THREE.SpriteMaterial).opacity = Math.max(0, (0.85 - age / 30) * amt); });
  };

  if (loc === "desert") {
    S.floor.position.y = 0.25;   // contact shadows on the track bed
    if (pid === "D1") {
      // the pass: frame 0 (hook) and the loop end (885-945) are one continuous run; 392-440 = the record run again
      const t = f < 300 ? f : f >= 885 ? f - 945 : f - 392 - 20;
      const x = runX(t);
      placeSled(x, 1, (k) => runX(t - k * 2));
      const shake = 0.012 * Math.sin(f * 3.1);
      stappInSled(x, { expr: "grit", headPitch: -0.05, headTilt: shake * 4 }, shake);
    } else if (pid === "D2") {
      // MCU riding with the sled (camera at the nose): 66-140 = the brakes hit (g-face), 440-490 = the brakes again,
      // 490-575 = blind ("He goes blind" - eyes shut, then "For a while" - he blinks, grins, thumbs up)
      const SX = 30.5; S.sled.g.visible = true; S.sled.g.position.set(SX, 0, 0); S.sled.flames.forEach((g) => { g.visible = false; }); S.sled.glow.visible = false;
      const brake = f < 490 ? (f < 140 ? kf(f, [[66, 0.2], [74, 1], [128, 1], [140, 0.4]]) : kf(f, [[440, 0.3], [452, 1], [480, 1], [490, 0.5]])) : 0;
      const jit = brake * (0.022 * Math.sin(f * 4.3) + 0.012 * Math.sin(f * 7.9));
      const blind = f >= 490 ? f < 548 : false;
      const ok = f >= 552;
      stappInSled(SX, {
        expr: f >= 490 ? (ok ? "smile" : "grit") : brake > 0.5 ? "shock" : "grit",
        blink: blind ? f >= 503 : blinkAt(f, 1) || (f >= 548 && f < 552),
        headPitch: -0.06 - brake * 0.12, lean: -brake * 0.12, headTilt: jit * 3,
        handL: [-0.2, 0.92, 0.2], handR: ok ? lerp3([0.2, 0.92, 0.2], [0.24, 1.22, 0.3], sstep((f - 552) / 8)) : [0.2 + jit, 0.92, 0.2],
      }, jit);
      // the g-face: cheeks pushed forward/squashed (head squash + wobble)
      const w = brake * (0.07 + 0.03 * Math.sin(f * 2.9));
      S.stapp.head.scale.set(1 + w, 1 - w * 0.8, 1 - w * 0.4);
      sprayAt(SX, brake * 0.9);
      S.spray.forEach((s) => { s.position.x += 0.0; });
    } else if (pid === "D3") {
      // high wide: the sled plows into the water trough and stops in a wall of spray
      const x = kf(f, [[140, -6], [150, 10], [172, 28], [182, 30.5]]);
      const burn = kf(f, [[140, 1], [150, 0.3], [158, 0]]);
      placeSled(x, burn, (k) => (f - k * 2 < 150 ? kf(f - k * 2, [[120, -16], [140, -6], [150, 10]]) : null));
      sprayAt(x, kf(f, [[146, 0], [152, 1], [174, 1], [186, 0.2]]));
      stappInSled(x, { expr: "grit" }, 0.01 * Math.sin(f * 3));
    } else if (pid === "D4") {
      // the start: the sled parked by the blockhouse; volunteers eager; Stapp walks up, then straps himself in
      const SX = -59.5; S.sled.g.visible = true; S.sled.g.position.set(SX, 0, 0); S.sled.flames.forEach((g) => { g.visible = false; }); S.sled.glow.visible = false;
      S.floor.position.y = 0;
      const VP: [number, number][] = [[-56.4, 2.4], [-55.4, 3.1], [-54.4, 2.3]];
      const raise = f >= 268 && f < 330;
      S.vol.forEach((c, k) => {
        const [x, z] = VP[k]; const up = raise && f >= 272 + k * 4;
        show(c, { x, z, yaw: f < 262 ? faceTo(x, z, -61.5, 2.2) : faceFrom("D4", x, z) - 0.5, expr: up ? "smile" : "neutral",
          handR: up ? [0.16, 1.85 + 0.04 * Math.sin(f * 0.6 + k), 0.12] : [0.2, 0.62, 0.05], handL: [-0.2, 0.62, 0.05], bounce: up ? 0.02 * Math.abs(Math.sin(f * 0.5 + k)) : 0, blink: blinkAt(f, 4 + k) }, 0, 4 + k);
      });
      if (f < 330) {
        const u = sstep((f - 186) / 64);
        const x = lerp(-63.4, -61.0, u), z = lerp(4.2, 2.2, u);
        const walking = f < 250;
        const no = f >= 290 && f < 318;
        S.helmet.visible = f >= 262;
        show(S.stapp, { x, z, yaw: walking ? faceTo(-63.4, 4.2, -61.0, 2.2) : f < 262 ? faceFrom("D4", x, z) - 0.4 : faceTo(x, z, -55.4, 2.6),
          walk: walking ? (f - 186) / 15 : undefined, headYaw: no ? 0.32 * Math.sin((f - 290) * 0.6) : 0, expr: no ? "smile" : "neutral",
          handR: no ? [0.36, 1.18, 0.32] : [0.2, 0.62, 0.05], handL: f >= 262 && !no ? [-0.12, 1.55, 0.06] : [-0.2, 0.62, 0.05], blink: blinkAt(f, 1) }, 0, 1);
      } else {
        // in the seat: he pulls the harness tight, then a thumbs-up
        const pull = Math.sin((f - 330) * 0.5) * (f < 372 ? 1 : 0);
        const thumb = f >= 374;
        stappInSled(SX, { yaw: EAST - 0.35, expr: thumb ? "smile" : "grit",
          handL: [-0.12, 1.08 + 0.05 * pull, 0.2], handR: thumb ? [0.3, 1.3, 0.3] : [0.12, 1.08 - 0.05 * pull, 0.2] });
      }
    }
  } else if (loc === "press") {
    // the press conference: Stapp behind the podium; reporters with notepads; flashes; the mic tips over at "will."
    const SX = 0.0, SZ = -1.45;
    const tip = kf(f, [[690, 0], [702, 1.45], [706, 1.3], [710, 1.4]]);
    S.mic.visible = true; S.mic.position.set(0.14, 1.12, -0.84); S.mic.rotation.set(0, 0, -tip);
    const glance = f >= 700;
    show(S.stapp, { x: SX, z: SZ, yaw: 0, expr: f >= 700 ? "smile" : f >= 655 ? "curious" : "smile", headYaw: glance ? -0.35 : pid === "P2" ? 0.08 : 0, headPitch: glance ? 0.12 : 0,
      handR: f >= 600 && f < 640 ? [0.3, 1.32, 0.32] : [0.24, 1.08, 0.35], handL: [-0.24, 1.08, 0.35], blink: blinkAt(f, 1) }, 0, 1);
    const RP: [number, number][] = [[-0.45, 0.8], [-0.2, 1.45], [1.15, 0.6]];
    S.rep.forEach((c, k) => { const [x, z] = RP[k];
      show(c, { x, z, yaw: faceTo(x, z, SX, SZ), expr: f >= 700 ? "smile" : "curious", handR: [0.18, 1.08, 0.3], handL: [-0.12, 1.05, 0.32], headPitch: 0.05, blink: blinkAt(f, 11 + k) }, 0, 11 + k); });
    S.flash.forEach((s, k) => { const fa = k ? 612 : 588; const on = f >= fa && f < fa + 4; s.visible = on && pid === "P1"; s.position.set(k ? 2.6 : -2.6, 1.95, k ? -0.2 : 0.4); s.scale.setScalar(1.6); });
  } else if (loc === "car") {
    // today: a driver pulls the belt across his chest and clicks it in (click at f 846)
    const DX = 0.0, DZ = 0.14, Y = -0.24, yaw = Math.PI;
    const toBody = (w: V3): V3 => { const dx = w[0] - DX, dz = w[2] - DZ; return [dx * Math.cos(yaw) - dz * Math.sin(yaw), w[1] - Y, dx * Math.sin(yaw) + dz * Math.cos(yaw)]; };
    // the tongue's path (world): hanging at the B-pillar -> over the shoulder -> across the chest -> into the buckle
    const P0: V3 = [-0.5, 1.12, 0.5], P1: V3 = [-0.28, 1.05, 0.05], P2: V3 = [0.12, 0.8, -0.06], P3: V3 = [0.32, 0.68, 0.24], P4: V3 = [0.32, 0.65, 0.24];
    const u = kf(f, [[740, 0], [790, 1], [830, 2], [842, 3], [846, 4]]);
    const seg4 = [P0, P1, P2, P3, P4]; const i = Math.min(3, Math.floor(u)); const tp = lerp3(seg4[i], seg4[i + 1], u - i);
    S.tongue.visible = true; S.tongue.position.set(...tp); S.tongue.rotation.set(0.3, 0, 0.4 * Math.min(1, u / 2));
    const holding = u > 0.05 && f < 852;
    show(S.driver, { x: DX, z: DZ, yaw, expr: f >= 846 ? "smile" : "neutral", headYaw: holding ? (f < 800 ? -0.5 : -0.3) : 0, headPitch: f >= 800 && f < 852 ? 0.25 : 0,
      handR: holding && u < 1.6 ? toBody([tp[0] - 0.02, tp[1] + 0.04, tp[2] + 0.02]) : [0.22, 0.62, 0.2],
      handL: holding && u >= 1.6 ? toBody([tp[0] - 0.03, tp[1] + 0.07, tp[2] + 0.05]) : f >= 852 ? [-0.2, 0.85, 0.35] : [-0.18, 0.62, 0.2], blink: blinkAt(f, 21) }, Y, 21);
    // the strap: from the pillar anchor over the shoulder to the tongue; after the click also the lap part
    const anchor = new THREE.Vector3(-0.56, 1.36, 0.55);
    const pts = [anchor, new THREE.Vector3(...tp).lerp(anchor, 0.55).add(new THREE.Vector3(0, 0.06, -0.06)), new THREE.Vector3(...tp)];
    if (u > 1.2) { pts.splice(1, 1, new THREE.Vector3(-0.24, 1.12, -0.02), new THREE.Vector3(-0.02, 0.95, -0.1)); }
    if (f >= 846) pts.push(new THREE.Vector3(0.05, 0.66, -0.02), new THREE.Vector3(-0.5, 0.62, 0.3));
    S.belt.visible = true; S.belt.geometry.dispose(); S.belt.geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 48, 0.016, 8, false); S.belt.scale.set(1, 1, 1);
    S.click.visible = f >= 846 && f < 856; S.click.position.set(0.32, 0.66, 0.2); S.click.scale.setScalar(0.25 * (1 - (f - 846) / 10)); (S.click.material as THREE.SpriteMaterial).opacity = 0.9;
  }
  return <primitive object={S.root} dispose={null} />;
};

export const StappLayer: React.FC = () => (
  <AbsoluteFill>
    <ThreeCanvas width={1440} height={2560} shadows gl={{ alpha: true, antialias: true, premultipliedAlpha: false }} camera={{ fov: 50, near: 0.02, far: 3000 }}>
      <Inner />
    </ThreeCanvas>
  </AbsoluteFill>
);
