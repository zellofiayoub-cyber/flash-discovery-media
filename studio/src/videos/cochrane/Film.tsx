// EP07 "Josephine Cochrane" - CHARACTER LAYER ONLY (owner 12-07 pipeline): our 3D cartoon characters on a transparent
// background, each shot with the SAME camera as its Blender plate (shorts/cochrane/plates/plates.py CAMS), holdouts for
// the plate's foreground (plates.ts), a shadow-catcher floor, lights matched to the plate. Composited by
// shorts/cochrane/final/composite.py. Shots are anchored to the voice (words.ts / sentences).
import React, { useMemo } from "react";
import * as THREE from "three";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import { Char3D, blinkAt, Pose, V3, Expr } from "./char3d";
import { talkAt, AUDIO_END } from "./words";
import { PLATES } from "./plates";

export const FPS = 30;
export const COCHRANE_FRAMES = Math.ceil(AUDIO_END * FPS);
type PlateId = keyof typeof PLATES.cams;
// shot list: [first frame, plate]
export const SHOTS: [number, PlateId][] = [
  [0, "A1"], [66, "A3"], [136, "B3"], [191, "A1"], [360, "A2"], [522, "A1"], [628, "A2"], [762, "B1"], [886, "B2"],
  [947, "B2"], [1059, "B3"], [1131, "B2"], [1253, "C1"], [1327, "H1"], [1410, "D1"], [1500, "D2"], [1612, "D1"], [1666, "E1"],
];
export const shotAt = (f: number) => { let i = 0; while (i + 1 < SHOTS.length && SHOTS[i + 1][0] <= f) i++; return i; };

const sstep = (x: number) => { const u = Math.max(0, Math.min(1, x)); return u * u * u * (u * (6 * u - 15) + 10); };
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const std = (c: string, r = 0.6, m = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m });

function plateMesh(r = 0.12, chip = false) {
  const g = new THREE.Group();
  const prof = [[0, 0], [r * 0.55, 0], [r * 0.6, 0.006], [r * 0.62, 0.008], [r * 0.98, 0.02], [r, 0.024], [r * 0.99, 0.027], [r * 0.6, 0.013], [0, 0.011]].map(([a, b]) => new THREE.Vector2(a, b));
  const geo = chip ? new THREE.LatheGeometry(prof, 40, 0.3, Math.PI * 2 - 0.3) : new THREE.LatheGeometry(prof, 40);
  const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: "#f8f8f4", roughness: 0.2, side: THREE.DoubleSide })); g.add(m);
  if (chip) { const inner = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.62, r * 0.6, 0.012, 32), m.material); inner.position.y = 0.007; g.add(inner); }
  const band = new THREE.Mesh(new THREE.TorusGeometry(r * 0.9, 0.006, 6, 40, chip ? Math.PI * 2 - 0.35 : Math.PI * 2), std("#1f3c9e", 0.3)); band.rotation.x = Math.PI / 2; band.rotation.z = chip ? 0.32 : 0; band.position.y = 0.022; g.add(band);
  g.traverse((o) => { (o as THREE.Mesh).castShadow = true; });
  return g;
}

const Inner: React.FC = () => {
  const f = useCurrentFrame();
  const { camera, scene, gl } = useThree();
  const S = useMemo(() => {
    const root = new THREE.Group();
    const jo = new Char3D({ skin: "#f0c8a8", hair: "#4a2a1a", bun: true, shirt: "#f6f0e6", vest: "#6a3a8a", skirt: "#6a3a8a", pants: "#6a3a8a", noTie: true, shoes: "#2a1a14", limb: "#6a3a8a" });
    const joFair = new Char3D({ skin: "#f0c8a8", hair: "#4a2a1a", bun: true, shirt: "#f6f0e6", vest: "#2a6a9a", skirt: "#2a6a9a", pants: "#2a6a9a", noTie: true, shoes: "#2a1a14", limb: "#2a6a9a", ladyHat: { color: "#f4e6c8", band: "#c02a3a", flower: "#ff9ab0" } });
    const bu = new Char3D({ skin: "#e8b48e", hair: "#6a4a2a", hairStyle: "side", moustache: true, shirt: "#9cc8ec", vest: "#7a4a26", pants: "#3a4a6a", tie: "#c0392b", shoes: "#3a2418", cap: "#5a5a6a", limb: "#9cc8ec" });
    const chef1 = new Char3D({ skin: "#7a4a30", hair: "#1a1210", hairStyle: "crew", shirt: "#ffffff", vest: "#ffffff", pants: "#3a3e4e", noTie: true, cap: "#ffffff", limb: "#ffffff" });
    const chef2 = new Char3D({ skin: "#f2c6a0", hair: "#a0522d", moustache: true, shirt: "#ffffff", vest: "#ffffff", pants: "#3a3e4e", noTie: true, cap: "#ffffff", limb: "#ffffff" });
    const judge = new Char3D({ skin: "#e0b090", hair: "#d8d8d8", hairStyle: "bald-ring", moustache: true, glasses: true, hat: { color: "#1a1a22", band: "#6a1a2a" }, shirt: "#ffffff", coat: null, vest: "#2a2a3a", pants: "#2a2a3a", tie: "#1a3a8a", shoes: "#1a1a1a", limb: "#2a2a3a" });
    const crowd = [
      new Char3D({ skin: "#8a5a3a", hair: "#1a1210", shirt: "#f4f0e8", vest: "#3a6a4a", pants: "#2a3040", tie: "#d4a020", hat: { color: "#3a2a20", band: "#1a1a1a" }, limb: "#3a6a4a" }),
      new Char3D({ skin: "#f2c6a0", hair: "#c8902a", bun: true, shirt: "#fff4f0", vest: "#d0506a", skirt: "#d0506a", noTie: true, ladyHat: { color: "#ffffff", band: "#2a6a9a", flower: "#ffd040" }, limb: "#d0506a" }),
      new Char3D({ skin: "#c89068", hair: "#2a1a12", moustache: true, shirt: "#ffffff", vest: "#5a4a8a", pants: "#3a3a3a", tie: "#a02020", hat: { color: "#c8a060", band: "#5a3a1a" }, limb: "#5a4a8a" }),
      new Char3D({ skin: "#5a3a26", hair: "#120c0a", bun: true, shirt: "#fffaf0", vest: "#e08a2a", skirt: "#e08a2a", noTie: true, ladyHat: { color: "#3a7a5a", band: "#ffffff", flower: "#ffffff" }, limb: "#e08a2a" }),
      new Char3D({ skin: "#e8b48e", hair: "#3a2a1a", shirt: "#f0f0ff", vest: "#2a4a8a", pants: "#4a3a2a", tie: "#2a8a4a", cap: "#8a6a4a", limb: "#2a4a8a" }),
    ];
    const cast = [jo, joFair, bu, chef1, chef2, judge, ...crowd];
    for (const c of cast) { root.add(c.root); c.root.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) m.castShadow = true; }); }
    // props
    const chipped = plateMesh(0.13, true); const bill = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.22), new THREE.MeshStandardMaterial({ color: "#fbf6e8", roughness: 0.8, side: THREE.DoubleSide }));
    const lines = new THREE.Group(); for (let i = 0; i < 6; i++) { const l = new THREE.Mesh(new THREE.PlaneGeometry(0.11, 0.008), std("#4a4a5a")); l.position.set(-0.01 + (i === 0 ? 0.02 : 0), 0.08 - i * 0.03, 0.001); lines.add(l); } bill.add(lines);
    const redTotal = new THREE.Mesh(new THREE.PlaneGeometry(0.06, 0.016), std("#c02020")); redTotal.position.set(0.03, -0.09, 0.001); bill.add(redTotal);
    const brush = new THREE.Group(); { const h = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.03, 0.2), std("#a0662a", 0.5)); const b = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.04, 0.16), std("#e8d8a0", 0.9)); b.position.set(0, -0.035, 0.02); brush.add(h, b); }
    const wrench = new THREE.Group(); { const h = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.25, 0.012), std("#8a8e96", 0.3, 0.8)); const j = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.01, 6, 12, 4.5), h.material); j.position.y = 0.14; wrench.add(h, j); }
    const rosette = new THREE.Group(); { const d = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.012, 24), std("#1f4fbf", 0.6)); d.rotation.x = Math.PI / 2; const c = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.016, 20), std("#e8b830", 0.25, 0.8)); c.rotation.x = Math.PI / 2; c.position.z = 0.004;
      for (const s of [-1, 1]) { const t = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.12, 0.004), std("#1f4fbf", 0.6)); t.position.set(s * 0.02, -0.09, -0.004); t.rotation.z = s * 0.2; rosette.add(t); } rosette.add(d, c); }
    const chefPlates = [plateMesh(0.12), plateMesh(0.12)];
    for (const p of [chipped, bill, brush, wrench, rosette, ...chefPlates]) { root.add(p); p.traverse((o) => { (o as THREE.Mesh).castShadow = true; }); }
    // spray droplets (B3 / B2): instanced spheres
    const N = 900;
    const spray = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 6), new THREE.MeshStandardMaterial({ color: "#eaf8ff", roughness: 0.1, transparent: true, opacity: 0.8, emissive: "#9fd8ff", emissiveIntensity: 0.25 }), N);
    spray.frustumCulled = false; root.add(spray);
    // holdouts per location
    const hm = new THREE.MeshBasicMaterial({ colorWrite: false });
    const holds: Record<string, THREE.Group> = {};
    for (const [loc, list] of Object.entries(PLATES.holdouts)) {
      const g = new THREE.Group(); holds[loc] = g; root.add(g);
      for (const h of list as unknown as { kind: string; x: number | number[]; y: number[]; z: number | number[]; r?: number }[]) {
        let m: THREE.Mesh;
        if (h.kind === "box") { const x = h.x as number[], z = h.z as number[]; m = new THREE.Mesh(new THREE.BoxGeometry(x[1] - x[0], h.y[1] - h.y[0], z[1] - z[0]), hm); m.position.set((x[0] + x[1]) / 2, (h.y[0] + h.y[1]) / 2, (z[0] + z[1]) / 2); }
        else { m = new THREE.Mesh(new THREE.CylinderGeometry(h.r!, h.r!, h.y[1] - h.y[0], 40), hm); m.position.set(h.x as number, (h.y[0] + h.y[1]) / 2, h.z as number); }
        m.renderOrder = -1; g.add(m);
      }
    }
    // shadow catchers: floor + the fair stage top (y 0.2)
    const sh = new THREE.ShadowMaterial({ opacity: 0.3 });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(12, 12), sh); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; root.add(floor);
    const stage = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 1.7), sh); stage.rotation.x = -Math.PI / 2; stage.position.set(0, 0.201, -1.75); stage.receiveShadow = true; root.add(stage);
    const key = new THREE.DirectionalLight("#fff4e6", 2.1); key.castShadow = true; key.shadow.mapSize.set(2048, 2048);
    const c = key.shadow.camera as THREE.OrthographicCamera; c.left = -4; c.right = 4; c.top = 4; c.bottom = -4; c.far = 30; key.shadow.bias = -0.0005; key.shadow.radius = 6;
    root.add(key, key.target);
    const fill = new THREE.DirectionalLight("#fff2e4", 1.15); root.add(fill, fill.target);
    const hemi = new THREE.HemisphereLight("#eef6ff", "#d8b890", 1.05); root.add(hemi);
    return { root, jo, joFair, bu, chef1, chef2, judge, crowd, cast, chipped, bill, brush, wrench, rosette, chefPlates, spray, holds, stage, key, fill };
  }, []);

  gl.toneMapping = THREE.NeutralToneMapping; gl.toneMappingExposure = 1.0; gl.setClearColor(0x000000, 0); gl.shadowMap.type = THREE.PCFSoftShadowMap;
  scene.background = null;
  const si = shotAt(f); const [f0, pid] = SHOTS[si]; const C = PLATES.cams[pid]; const loc = C.loc as string; const t = f - f0;
  const cam = camera as THREE.PerspectiveCamera;
  cam.position.set(...(C.pos as unknown as V3)); cam.lookAt(...(C.look as unknown as V3)); cam.fov = C.fov; cam.near = 0.02; cam.far = 100; cam.updateProjectionMatrix();
  // lights: key from camera-left/high (window side), fill from the camera
  const cp = new THREE.Vector3(...(C.pos as unknown as V3)), lk = new THREE.Vector3(...(C.look as unknown as V3));
  S.key.position.set(lk.x - 3.2, 3.8, lk.z + 2.6); S.key.target.position.copy(lk);
  S.fill.position.copy(cp).add(new THREE.Vector3(0.6, 0.8, 0)); S.fill.target.position.copy(lk);
  for (const [k, g] of Object.entries(S.holds)) g.visible = k === loc;
  S.stage.visible = loc === "fair";
  for (const c of S.cast) c.root.visible = false;
  for (const p of [S.chipped, S.bill, S.brush, S.wrench, S.rosette, ...S.chefPlates]) p.visible = false;
  S.spray.visible = false;

  const J = talkAt("JOSEPHINE", f), B = talkAt("BUTTERS", f);
  const show = (c: Char3D, p: Pose, y = 0) => { c.root.visible = true; c.pose(p); c.root.position.y = y; c.root.updateWorldMatrix(true, true); };
  const face = (x: number, z: number) => Math.atan2(cp.x - x, cp.z - z); // yaw that faces the camera
  const hand = (c: Char3D, h: V3) => { const v = new THREE.Vector3(...h); c.body.localToWorld(v); return v; };
  const hold = (o: THREE.Object3D, c: Char3D, h: V3, dy: number, rx = 0, ry?: number, rz = 0) => { o.visible = true; o.position.copy(hand(c, h)); o.position.y += dy; o.rotation.order = "YXZ"; o.rotation.set(rx, ry ?? c.root.rotation.y, rz); };
  const sway = (k: number) => Math.sin(f * 0.07 + k) * 0.03;

  const sprayOn = (cx: number, cz: number, y0: number, R: number, amt: number) => {
    S.spray.visible = amt > 0.01; const m = new THREE.Matrix4(); const q = new THREE.Quaternion();
    for (let i = 0; i < 900; i++) {
      const seed = Math.sin(i * 12.9898) * 43758.5453, rnd = (k: number) => { const v = Math.sin(seed + k * 78.233) * 43758.5453; return v - Math.floor(v); };
      const life = 0.45 + rnd(1) * 0.3, ph = ((f / FPS + rnd(2) * life) % life) / life; // 0..1 along its flight
      const a = rnd(3) * Math.PI * 2, r0 = R * (0.15 + 0.8 * Math.sqrt(rnd(4)));
      const vy = 2.2 + rnd(5) * 1.4, tt = ph * life; const y = y0 + vy * tt - 4.9 * tt * tt;
      const out = 0.25 * tt; const x = cx + Math.cos(a) * (r0 + out), z = cz + Math.sin(a) * (r0 + out);
      const s = (0.0035 + rnd(6) * 0.0055) * (i < 900 * amt ? 1 : 0) * (y > y0 ? 1 : 0);
      m.compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(s, s * 2.6, s)); S.spray.setMatrixAt(i, m);
    }
    S.spray.instanceMatrix.needsUpdate = true;
  };

  switch (pid) {
    case "A1": {
      if (f < 360) { // widow at the table with the bills (S1, S4)
        const x = 0.72, z = -1.62, look = sstep((t - 40) / 12);
        const read = f >= 191;
        show(S.jo, { x, z, yaw: face(x, z) * 0.7, headPitch: 0.28 - look * (read ? 0.22 : 0), headYaw: 0.05, expr: f < 191 ? "nervous" : t < 60 ? "nervous" : "neutral", lean: 0.05,
          handR: [0.16, 0.98 + (read ? 0.12 : 0), 0.3], handL: [-0.16, 0.84, 0.32], blink: blinkAt(f, 3) });
        hold(S.bill, S.jo, [0.16, 0.98 + (read ? 0.12 : 0), 0.3], 0.06, -0.5);
      } else { // S6: washing very carefully at the sink, 3/4 to the camera
        const x = -0.55, z = -2.0;
        const sc = Math.sin(t * 0.3) * 0.03;
        show(S.jo, { x, z, yaw: face(x, z) - 0.75, headPitch: 0.32, headYaw: -0.2, expr: "curious", lean: 0.06, handR: [0.1 + sc, 1.02, 0.32], handL: [-0.1, 1.0, 0.33], blink: blinkAt(f, 5) });
        hold(S.chefPlates[0], S.jo, [0.0, 1.0, 0.36], 0.0, Math.PI / 2 - 0.5);
      }
      break;
    }
    case "A2": {
      const x = -0.75, z = -1.95, y0 = face(x, z);
      if (f < 522) { // "Another chipped plate! ... I'll wash them myself."
        const up = sstep((t - 2) / 8), down = sstep((f - 470) / 10);
        const hR: V3 = [0.24, lerp(0.88, 0.98, up) - down * 0.1, lerp(0.25, 0.34, up)];
        show(S.jo, { x, z, yaw: y0, headPitch: 0.12 - up * 0.05, expr: f < 430 ? "shock" : f < 470 ? "stern" : "grit", talk: J, handR: hR, handL: [0.08, lerp(0.88, 0.96, up) - down * 0.1, 0.34], blink: blinkAt(f, 4) });
        hold(S.chipped, S.jo, [0.2, hR[1] + 0.04, hR[2] + 0.03], 0.0, Math.PI / 2 - 0.35, y0 + 0.2, 2.4);
      } else { // the real quote: determined, finger up on "I'll do it myself"
        const fin = sstep((f - 712) / 8);
        show(S.jo, { x, z, yaw: y0 + 0.05, headPitch: -0.04, headTilt: sway(1) * 0.5, expr: f < 690 ? "stern" : "smile", talk: J, handR: [0.22 + fin * 0.12, 1.0 + fin * 0.24, 0.3 + fin * 0.05], handL: [-0.16, 0.94, 0.3], blink: blinkAt(f, 9) });
      }
      break;
    }
    case "B1": { // the shed: Butters at the machine with a wrench, Josephine arrives with the idea
      const jx = -0.95 + 0.25 * sstep(t / 40), jz = -0.45;
      show(S.jo, { x: jx, z: jz, yaw: 0.75, headYaw: 0.1, expr: "smile", walk: t < 40 ? t / 22 : undefined, handR: [0.18, 0.95, 0.25], handL: [-0.18, 0.9, 0.2], blink: blinkAt(f, 2) });
      const bx = 0.82, bz = -0.22;
      show(S.bu, { x: bx, z: bz, yaw: -0.75 + 0.3 * sstep((t - 30) / 15), headPitch: 0.1, expr: "curious", handR: [0.15, 1.0 + 0.04 * Math.sin(t * 0.4), 0.35], handL: [-0.15, 0.9, 0.25], blink: blinkAt(f, 6) });
      hold(S.wrench, S.bu, [0.15, 1.0 + 0.04 * Math.sin(t * 0.4), 0.35], 0.08, 0.3);
      break;
    }
    case "B2": {
      const jx = -0.5, jz = -0.3, bx = 0.58, bz = -0.2;
      const jFace = face(jx, jz), bFace = face(bx, bz);
      const jSpeaks = f >= 947 && f < 1131, bSpeaks = !jSpeaks;
      show(S.jo, { x: jx, z: jz, yaw: jSpeaks ? jFace + 0.25 : jFace + 0.55, headYaw: jSpeaks ? 0.0 : 0.25, expr: jSpeaks ? (f < 1000 ? "stern" : "smile") : "curious", talk: J,
        handR: jSpeaks ? [0.3, 1.05 + 0.08 * Math.sin(t * 0.15), 0.3] : [0.16, 0.92, 0.26], handL: jSpeaks && f > 1000 ? [-0.32, 1.02, 0.3] : [-0.16, 0.9, 0.25], blink: blinkAt(f, 2) });
      const crank = f >= 1131 ? sstep((f - 1150) / 10) : 0;
      show(S.bu, { x: bx, z: bz, yaw: bSpeaks ? bFace - 0.2 : bFace - 0.55, headYaw: bSpeaks ? 0 : -0.25, expr: f < 947 ? "curious" : f < 1131 ? "shock" : "smile", talk: B,
        handR: crank ? [0.2 + 0.06 * Math.cos(f * 0.5), 1.0 + 0.06 * Math.sin(f * 0.5), 0.3] : [0.18, 1.08, 0.3], handL: [-0.16, 0.92, 0.25], blink: blinkAt(f, 6) });
      if (f < 947) hold(S.brush, S.bu, [0.18, 1.08, 0.3], 0.05, 0.4);
      if (f >= 1131) sprayOn(0, -0.75, 0.56, 0.4, sstep((f - 1160) / 20) * 0.85);
      break;
    }
    case "B3": sprayOn(0, -0.75, 0.56, 0.4, f < 191 ? sstep(t / 12) : sstep(t / 10)); break;
    case "H1": { // hotel kitchen: two cooks load the machine
      const loadA = Math.sin(t * 0.12) * 0.08;
      show(S.chef1, { x: -0.55, z: -0.3, yaw: 0.9, headPitch: 0.2, expr: "smile", handR: [0.12, 1.0 + loadA, 0.4], handL: [-0.12, 1.0 + loadA, 0.4], blink: blinkAt(f, 7) });
      hold(S.chefPlates[0], S.chef1, [0, 1.0 + loadA, 0.42], 0.0, Math.PI / 2 - 0.3);
      show(S.chef2, { x: 1.3 + Math.sin(-0.6) * 0.8 * t / 30, z: -0.4 + Math.cos(-0.6) * 0.8 * t / 30, yaw: -0.6, headYaw: 0.15, expr: "smile", walk: t / 24, handR: [0.12, 1.05, 0.35], handL: [-0.12, 1.05, 0.35], blink: blinkAt(f, 1) });
      hold(S.chefPlates[1], S.chef2, [0, 1.07, 0.37], 0.0, 0.0);
      break;
    }
    case "D1": {
      const jx = -0.55, jz = -1.15;
      const prize = f >= 1612;
      show(S.joFair, { x: jx, z: jz, yaw: prize ? face(jx, jz) - 0.35 : face(jx, jz), expr: "smile", headPitch: prize ? 0.08 : 0, handR: prize ? [0.2, 1.12, 0.35] : [0.3, 1.0, 0.3], handL: [-0.16, 0.92, 0.25], blink: blinkAt(f, 2) }, 0.2);
      const spots: [number, number, number][] = [[-1.75, 0.1, 2.6], [-1.2, 0.8, 2.85], [1.35, 0.6, -2.7], [1.75, 1.1, -2.6], [2.1, -0.2, -2.3]];
      S.crowd.forEach((c, i) => { const [x, z, yw] = spots[i]; show(c, { x, z, yaw: yw + sway(i) * 2, headPitch: -0.05, headYaw: sway(i + 3) * 3, expr: i % 2 ? "smile" : "curious", handR: i === 2 ? [0.25, 1.25, 0.25] : [0.14, 0.85, 0.15], handL: [-0.14, 0.85, 0.15], blink: blinkAt(f, 10 + i) }); });
      if (prize) { // the judge hands her a prize rosette
        const reach = sstep((f - 1618) / 12);
        show(S.judge, { x: -0.2, z: -0.4, yaw: -2.6, headPitch: -0.12, expr: "smile", handR: [0.1, 1.05 + reach * 0.2, 0.25 + reach * 0.25], handL: [-0.15, 0.9, 0.2], blink: blinkAt(f, 12) });
        hold(S.rosette, S.judge, [0.1, 1.05 + reach * 0.2, 0.25 + reach * 0.25], 0.02, 0, S.judge.root.rotation.y + Math.PI);
      }
      break;
    }
    case "D2": {
      const jx = -0.55, jz = -1.2, fin = sstep((f - 1508) / 10);
      show(S.joFair, { x: jx, z: jz, yaw: face(jx, jz) + 0.12, headTilt: sway(2) * 0.6, expr: f < 1560 ? "smile" : "relief", talk: J, handR: [0.34 + fin * 0.1, 1.0 + fin * 0.18, 0.28], handL: [-0.16, 0.92, 0.28], blink: blinkAt(f, 2) }, 0.2);
      break;
    }
    case "E1": { // today: Josephine in a modern kitchen next to an open dishwasher; she shrugs at the question
      const jx = -0.85, jz = -1.6, q = sstep((f - 1752) / 12);
      show(S.jo, { x: jx, z: jz, yaw: lerp(face(jx, jz) + 0.6, face(jx, jz), sstep((t - 20) / 20)), headPitch: 0.05 * (1 - q), expr: f < 1752 ? "curious" : "smile",
        handR: [lerp(0.3, 0.42, q), lerp(1.0, 1.05, q), 0.3], handL: [lerp(-0.16, -0.42, q), lerp(0.92, 1.05, q), lerp(0.25, 0.3, q)], blink: blinkAt(f, 3) });
      break;
    }
    default: break; // A3, C1: plate only
  }
  return <primitive object={S.root} dispose={null} />;
};

export const CochraneLayer: React.FC = () => (
  <AbsoluteFill>
    <ThreeCanvas width={1080} height={1920} shadows gl={{ alpha: true, antialias: true, premultipliedAlpha: false }} camera={{ fov: 50, near: 0.02, far: 100 }}>
      <Inner />
    </ThreeCanvas>
  </AbsoluteFill>
);
