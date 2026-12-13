// EP09 "Earl Bakken" - CHARACTER LAYER ONLY (owner 12-07 pipeline, template: otis/Film.tsx): our 3D cartoon characters
// + moving props (pacemaker wires, flashlight, phone handset, battery, metronome pendulum, the new battery pacemaker, the
// dog) on a transparent background, each shot with the SAME camera as its Blender plate (shorts/bakken/plates/plates.py
// CAMS), holdouts for the plate's foreground (plates.ts), shadow-catcher floor, lights matched to the plate.
// Composited by shorts/bakken/final/composite.py.
import React, { useMemo } from "react";
import * as THREE from "three";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import { Char3D, blinkAt, Pose, V3 } from "./char3d";
import { talkAt, AUDIO_END } from "./words";
import { PLATES, OS } from "./plates";

export const FPS = 30;
export const BAKKEN_FRAMES = Math.ceil(AUDIO_END * FPS);
type PlateId = keyof typeof PLATES.cams;
// shot list: [first frame, plate] - ~2.2 s per shot, a camera move in every shot (composite.py MOVES)
export const SHOTS: [number, PlateId][] = [
  [0, "A4"], [40, "A1"], [79, "D1"], [125, "D2"], [160, "A2"], [211, "A4"], [262, "A1"], [318, "A1"], [347, "A2"], [389, "D1"],
  [443, "D2"], [514, "D2"], [560, "D2"], [605, "G1"], [660, "G2"], [735, "G5"], [795, "G1"], [857, "G4"], [939, "G2"], [994, "G3"],
  [1063, "G6"], [1105, "G2"], [1160, "G2"], [1215, "G3"], [1270, "G2"], [1333, "L1"], [1382, "A1"], [1420, "A4"], [1458, "A3"], [1515, "M1"],
  [1611, "T2"], [1655, "T1"], [1696, "K1"], [1796, "K1"],
];
export const shotAt = (f: number) => { let i = 0; while (i + 1 < SHOTS.length && SHOTS[i + 1][0] <= f) i++; return i; };
export const DARK_F = 79, LIGHT_F = 605; // the blackout
export const TICK_A = 1060, BOX_F = 1215, NEXT_F = 1382;

const sstep = (x: number) => { const u = Math.max(0, Math.min(1, x)); return u * u * u * (u * (6 * u - 15) + 10); };
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const std = (c: string, r = 0.6, m = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m });
const shadowAll = (o: THREE.Object3D) => o.traverse((m) => { (m as THREE.Mesh).castShadow = true; });

/** a wire / cord (thin cylinder) between two points */
class Rope {
  mesh: THREE.Mesh;
  constructor(r: number, mat: THREE.Material) { this.mesh = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 1, 8), mat); this.mesh.castShadow = true; }
  set(a: THREE.Vector3, b: THREE.Vector3) {
    this.mesh.visible = true; const d = b.clone().sub(a); const L = d.length();
    this.mesh.position.copy(a).addScaledVector(d, 0.5); this.mesh.scale.set(1, Math.max(L, 0.001), 1);
    this.mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  }
}
/** a sagging wire through 3 points (tube) */
const sagGeo = (a: THREE.Vector3, b: THREE.Vector3, sag: number, r: number) => {
  const m = a.clone().lerp(b, 0.5); m.y -= sag;
  return new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(a, m, b), 16, r, 6, false);
};

/** the first wearable battery pacemaker: a small teal-grey box with a dial and two knobs */
function smallPacer() {
  const g = new THREE.Group();
  const b = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.11, 0.045), std("#5f8f96", 0.4, 0.3)); g.add(b);
  const face = new THREE.Mesh(new THREE.BoxGeometry(0.155, 0.095, 0.004), std("#e8e4d8", 0.5)); face.position.z = 0.024; g.add(face);
  const dial = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.01, 24), std("#20202a", 0.4)); dial.rotation.x = Math.PI / 2; dial.position.set(-0.035, 0, 0.03); g.add(dial);
  const mark = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.02, 0.002), std("#ffffff", 0.4)); mark.position.set(-0.035, 0.01, 0.036); g.add(mark);
  for (const y of [0.022, -0.022]) { const k = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.012, 16), std("#c0392b", 0.4)); k.rotation.x = Math.PI / 2; k.position.set(0.045, y, 0.03); g.add(k); }
  const led = new THREE.Mesh(new THREE.SphereGeometry(0.007, 10, 8), new THREE.MeshStandardMaterial({ color: "#ff3020", emissive: "#ff2010", emissiveIntensity: 2.5 })); led.position.set(0.0, 0.04, 0.03); g.add(led);
  shadowAll(g); return g;
}

/** cartoon beagle lying down (body along local +x... head at +z end), tail wag via .tail */
function makeDog() {
  const g = new THREE.Group(); const tan = std("#c8823a", 0.75), white = std("#f6f0e4", 0.75), dark = std("#3a2618", 0.6), ink = std("#1a1216", 0.4);
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.26, 8, 16), tan); body.rotation.x = Math.PI / 2; body.position.y = 0.11; body.scale.set(1.1, 1, 0.9); g.add(body);
  const belly = new THREE.Mesh(new THREE.SphereGeometry(0.1, 16, 12), white); belly.position.set(0, 0.07, 0.12); belly.scale.set(1.05, 0.7, 1.2); g.add(belly);
  const head = new THREE.Group(); head.position.set(0, 0.25, 0.27); g.add(head);
  const sk = new THREE.Mesh(new THREE.SphereGeometry(0.1, 20, 16), tan); sk.scale.set(1, 0.95, 1); head.add(sk);
  const snout = new THREE.Mesh(new THREE.SphereGeometry(0.06, 16, 12), white); snout.position.set(0, -0.03, 0.08); snout.scale.set(1, 0.8, 1.2); head.add(snout);
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.022, 12, 10), ink); nose.position.set(0, -0.005, 0.15); head.add(nose);
  for (const s of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.017, 12, 10), ink); eye.position.set(s * 0.045, 0.035, 0.085); head.add(eye);
    const hl = new THREE.Mesh(new THREE.SphereGeometry(0.005, 8, 6), std("#ffffff", 0.2)); hl.position.set(s * 0.045 + 0.005, 0.042, 0.1); head.add(hl);
    const ear = new THREE.Mesh(new THREE.CapsuleGeometry(0.04, 0.09, 6, 10), dark); ear.position.set(s * 0.1, -0.03, 0.0); ear.rotation.z = s * 0.25; ear.scale.set(0.5, 1, 1); head.add(ear);
  }
  const mouth = new THREE.Mesh(new THREE.TorusGeometry(0.022, 0.005, 6, 12, Math.PI), ink); mouth.position.set(0, -0.055, 0.125); mouth.rotation.z = Math.PI; head.add(mouth);
  const tongue = new THREE.Mesh(new THREE.SphereGeometry(0.018, 10, 8), std("#ff7a8a", 0.5)); tongue.position.set(0, -0.075, 0.12); tongue.scale.set(1, 1.3, 0.5); head.add(tongue);
  const saddle = new THREE.Mesh(new THREE.SphereGeometry(0.1, 14, 10), dark); saddle.position.set(0, 0.17, -0.05); saddle.scale.set(1.05, 0.45, 1.6); g.add(saddle);
  for (const [x, z] of [[-0.09, 0.2], [0.09, 0.2], [-0.1, -0.15], [0.1, -0.15]] as [number, number][]) {
    const paw = new THREE.Mesh(new THREE.CapsuleGeometry(0.035, 0.1, 6, 10), white); paw.rotation.x = Math.PI / 2; paw.position.set(x, 0.035, z + 0.06); g.add(paw);
  }
  const tail = new THREE.Group(); tail.position.set(0, 0.16, -0.24); g.add(tail);
  const tl = new THREE.Mesh(new THREE.CapsuleGeometry(0.02, 0.14, 6, 8), tan); tl.position.y = 0.08; tail.add(tl);
  const tip = new THREE.Mesh(new THREE.SphereGeometry(0.025, 10, 8), white); tip.position.y = 0.17; tail.add(tip);
  shadowAll(g); return { g, head, tail };
}

const Inner: React.FC = () => {
  const f = useCurrentFrame();
  const { camera, scene, gl } = useThree();
  const S = useMemo(() => {
    const root = new THREE.Group();
    const kid = new Char3D({ skin: "#c89068", hair: "#2a1a12", hairStyle: "crew", shirt: "#7ab8f0", pants: "#7ab8f0", noTie: true, limb: "#7ab8f0", shoes: "#7ab8f0", scale: 0.62 });
    const kid2 = new Char3D({ skin: "#6b4430", hair: "#16100c", bun: true, shirt: "#ff9ab8", pants: "#ff9ab8", noTie: true, limb: "#ff9ab8", shoes: "#ff9ab8", scale: 0.6 });
    const nurse = new Char3D({ skin: "#e8b48e", hair: "#8a4a22", bun: true, nurseCap: true, shirt: "#ffffff", vest: "#f4f6f8", skirt: "#f4f6f8", noTie: true, limb: "#f4f6f8", shoes: "#f4f4f4" });
    const lil = new Char3D({ skin: "#f0c8a8", hair: "#2e2018", hairStyle: "side", shirt: "#cfe4ff", tie: "#1f3a6a", coat: "#f6f6f2", pants: "#3a3e4e", limb: "#f6f6f2" });
    const bak = new Char3D({ skin: "#f2c8a4", hair: "#6a4424", hairStyle: "side", glasses: true, shirt: "#ffffff", tie: "#c0392b", vest: "#2f6a9a", pants: "#4a4a58", limb: "#ffffff" });
    const old = new Char3D({ skin: "#f0c4a0", hair: "#ecebe6", hairStyle: "bald-ring", glasses: true, shirt: "#1fa3c4", noTie: true, lei: true, pants: "#e8dcc0", shoes: "#8a5a3a", limb: "#1fa3c4" });
    const kidE = new Char3D({ skin: "#f2c8a4", hair: "#b07a3a", hairStyle: "side", shirt: "#ffd23a", noTie: true, vest: "#d04a3a", pants: "#3a4a6a", limb: "#ffd23a", scale: 0.62 });
    const kidT = new Char3D({ skin: "#9a6440", hair: "#1a1210", bun: true, shirt: "#8ad0a0", noTie: true, pants: "#4a3a6a", limb: "#8ad0a0", scale: 0.6 });
    const cast = [kid, kid2, nurse, lil, bak, old, kidE, kidT];
    for (const c of cast) { root.add(c.root); shadowAll(c.root); }

    const red = std("#c8202a", 0.5), black = std("#18181c", 0.5), cordM = std("#ff5a10", 0.5);
    const wireR = new THREE.Mesh(new THREE.BufferGeometry(), red), wireB = new THREE.Mesh(new THREE.BufferGeometry(), black);
    root.add(wireR, wireB);
    const pacer = smallPacer(); root.add(pacer);
    // flashlight (nurse) + its light
    const torch = new THREE.Group(); { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.026, 0.2, 14), std("#c8202a", 0.4, 0.3)); b.rotation.x = Math.PI / 2; torch.add(b);
      const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.02, 16), new THREE.MeshStandardMaterial({ color: "#fff8e0", emissive: "#fff2c0", emissiveIntensity: 3 })); lens.rotation.x = Math.PI / 2; lens.position.z = 0.1; torch.add(lens); shadowAll(torch); root.add(torch); }
    const torchLight = new THREE.PointLight("#ffd9a0", 0, 4, 1.5); root.add(torchLight);
    const faceLight = new THREE.PointLight("#ffe2b8", 0, 5, 1.2); root.add(faceLight);
    // phone handset + cord
    const handset = new THREE.Group(); { const h = new THREE.Mesh(new THREE.CapsuleGeometry(0.022, 0.16, 6, 10), black); h.rotation.z = Math.PI / 2; handset.add(h);
      for (const s of [-1, 1]) { const c = new THREE.Mesh(new THREE.SphereGeometry(0.035, 12, 10), black); c.position.x = s * 0.09; c.scale.set(1, 1, 0.8); handset.add(c); } shadowAll(handset); root.add(handset); }
    const phoneCord = new THREE.Mesh(new THREE.BufferGeometry(), black); root.add(phoneCord);
    // battery (a big 1950s dry cell)
    const batt = new THREE.Group(); { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.12, 20), std("#2a6ad0", 0.4)); batt.add(b);
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.0305, 0.0305, 0.04, 20), std("#ffd23a", 0.4)); batt.add(band);
      const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.012, 12), std("#c8c8d0", 0.3, 0.8)); tip.position.y = 0.066; batt.add(tip); shadowAll(batt); root.add(batt); }
    // metronome pendulum (pivot low on the metronome face)
    const pend = new THREE.Group(); { const rod = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.2, 0.004), std("#c8c8d0", 0.3, 0.8)); rod.position.y = 0.1; pend.add(rod);
      const w = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.02, 0.012), std("#d4a020", 0.3, 0.9)); w.position.y = 0.14; pend.add(w); shadowAll(pend); root.add(pend); }
    // popcorn (theater)
    const pop = new THREE.Group(); { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.045, 0.14, 16, 1, true), std("#ffffff", 0.6)); c.position.y = 0.07; pop.add(c);
      for (let i = 0; i < 4; i++) { const s = new THREE.Mesh(new THREE.CylinderGeometry(0.0605, 0.0455, 0.14, 16, 1, true, i * Math.PI / 2, Math.PI / 4), std("#e02a2a", 0.6)); s.position.y = 0.07; pop.add(s); }
      for (let i = 0; i < 12; i++) { const k = new THREE.Mesh(new THREE.SphereGeometry(0.016, 8, 6), std("#fff4c8", 0.8)); k.position.set(Math.sin(i * 2.4) * 0.035, 0.145 + (i % 3) * 0.01, Math.cos(i * 2.4) * 0.035); pop.add(k); } shadowAll(pop); root.add(pop); }
    const dog = makeDog(); root.add(dog.g);
    const dogW1 = new THREE.Mesh(new THREE.BufferGeometry(), red), dogW2 = new THREE.Mesh(new THREE.BufferGeometry(), black); root.add(dogW1, dogW2);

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
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), sh); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; root.add(floor);
    const benchTop = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 0.68), sh); benchTop.rotation.x = -Math.PI / 2; benchTop.position.set(0.1, 0.921, -2.64); benchTop.receiveShadow = true; root.add(benchTop);
    const tableTop = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.6), sh); tableTop.rotation.x = -Math.PI / 2; tableTop.position.set(0, 0.871, -0.6); tableTop.receiveShadow = true; root.add(tableTop);
    const bedTop = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 1.4), sh); bedTop.rotation.x = -Math.PI / 2; bedTop.position.set(0, 0.672, -1.75); bedTop.receiveShadow = true; root.add(bedTop);
    const key = new THREE.DirectionalLight("#fff4e6", 2.1); key.castShadow = true; key.shadow.mapSize.set(2048, 2048);
    const c = key.shadow.camera as THREE.OrthographicCamera; c.left = -5; c.right = 5; c.top = 6; c.bottom = -6; c.far = 40; key.shadow.bias = -0.0005; key.shadow.radius = 6;
    root.add(key, key.target);
    const fill = new THREE.DirectionalLight("#fff2e4", 1.2); root.add(fill, fill.target);
    const hemi = new THREE.HemisphereLight("#eef6ff", "#d8b890", 1.05); root.add(hemi);
    return { root, kid, kid2, nurse, lil, bak, old, kidE, kidT, cast, wireR, wireB, pacer, torch, torchLight, faceLight, handset, phoneCord, batt, pend, pop, dog, dogW1, dogW2, holds, floor, benchTop, tableTop, bedTop, key, fill, hemi };
  }, []);

  gl.toneMapping = THREE.NeutralToneMapping; gl.toneMappingExposure = 1.0; gl.setClearColor(0x000000, 0); gl.shadowMap.type = THREE.PCFSoftShadowMap;
  scene.background = null;
  const si = shotAt(f); const [, pid] = SHOTS[si]; const C = PLATES.cams[pid] as unknown as { loc: string; pos: V3; look: V3; fov: number; dark?: boolean }; const loc = C.loc;
  const dark = !!C.dark;
  const cam = camera as THREE.PerspectiveCamera;
  cam.position.set(...C.pos); cam.lookAt(...C.look); cam.fov = (2 * Math.atan(OS * Math.tan((C.fov * Math.PI) / 360)) * 180) / Math.PI; cam.near = 0.02; cam.far = 300; cam.updateProjectionMatrix();
  const cp = new THREE.Vector3(...C.pos), lk = new THREE.Vector3(...C.look);
  // lights matched to the plates: key from the window/lamp side, fill from the camera side
  S.key.position.set(lk.x + 2.2, lk.y + 3.4, lk.z + 1.2); S.key.target.position.copy(lk);
  S.fill.position.copy(cp).add(new THREE.Vector3(0.6, 0.8, 0)); S.fill.target.position.copy(lk);
  S.key.intensity = 2.1; S.fill.intensity = 1.2; S.hemi.intensity = 1.05; S.key.color.set("#fff4e6"); S.fill.color.set("#fff2e4"); S.hemi.color.set("#eef6ff");
  S.torchLight.intensity = 0; S.faceLight.intensity = 0;
  if (dark) { // blackout: cool moonlight + the nurse's warm flashlight on the faces
    S.key.color.set("#9ab4ff"); S.key.intensity = 0.9; S.key.position.set(2.0, 2.4, -4.0);
    S.fill.intensity = 0.15; S.hemi.intensity = 0.35; S.hemi.color.set("#7a90d0");
    S.faceLight.intensity = 2.2; S.faceLight.position.copy(cp).add(lk.clone().sub(cp).multiplyScalar(0.35)).add(new THREE.Vector3(0.25, 0.1, 0));
  }
  if (loc === "theater") { // screen light from the front (flickers with the lightning), warm house light behind
    const flash = 0.75 + 0.35 * Math.max(0, Math.sin(f * 0.9) * Math.sin(f * 0.37));
    S.key.color.set("#cfe0ff"); S.key.position.set(0, 2.8, -6.5); S.key.target.position.set(0, 1, 0); S.key.intensity = 2.0 * flash;
    S.fill.color.set("#ffd8b0"); S.fill.intensity = 0.7; S.hemi.intensity = 0.6;
  }
  if (loc === "lanai" || loc === "campus") { S.key.position.set(lk.x + 3, lk.y + 5, lk.z + 4); S.key.intensity = 2.4; }
  for (const [k, g] of Object.entries(S.holds)) g.visible = k === loc;
  S.floor.visible = loc !== "campus"; S.benchTop.visible = loc === "garage"; S.tableTop.visible = loc === "lab"; S.bedTop.visible = loc === "ward";
  S.floor.position.y = 0;
  for (const c of S.cast) c.root.visible = false;
  for (const o of [S.wireR, S.wireB, S.pacer, S.torch, S.handset, S.phoneCord, S.batt, S.pend, S.pop, S.dog.g, S.dogW1, S.dogW2]) o.visible = false;

  const L = talkAt("LILLEHEI", f), B = talkAt("BAKKEN", f);
  const show = (c: Char3D, p: Pose, y = 0) => { c.root.visible = true; c.pose(p); c.root.position.y = y; c.root.updateWorldMatrix(true, true); };
  const hand = (c: Char3D, h: V3) => { const v = new THREE.Vector3(...h); c.body.localToWorld(v); return v; };
  const chest = (c: Char3D, dy = 0.42, dz = 0.12) => { const v = new THREE.Vector3(0, c.hip + dy, dz); c.body.localToWorld(v); return v; };
  const holdAt = (o: THREE.Object3D, c: Char3D, h: V3, dy: number, rx = 0, ry?: number, rz = 0) => { o.visible = true; o.position.copy(hand(c, h)); o.position.y += dy; o.rotation.order = "YXZ"; o.rotation.set(rx, ry ?? c.root.rotation.y, rz); };
  const faceFrom = (ref: PlateId, x: number, z: number) => { const r = PLATES.cams[ref].pos as unknown as V3; return Math.atan2(r[0] - x, r[2] - z); };
  const sway = (k: number) => Math.sin(f * 0.07 + k) * 0.03;
  const setWire = (m: THREE.Mesh, a: THREE.Vector3, b: THREE.Vector3, sag: number, r = 0.006) => { m.visible = true; m.geometry.dispose(); m.geometry = sagGeo(a, b, sag, r); };

  if (loc === "ward") {
    const next = f >= NEXT_F; const blackout = f >= DARK_F && f < LIGHT_F;
    // KID 1 sits up in bed 1 (legs hidden by the bed holdout); KID 2 in bed 2
    const ky = 0.66 - S.kid.hip * 0.62;
    const reach = f >= 318 && f < 389 ? sstep((f - 322) / 10) * (1 - sstep((f - 372) / 8)) : 0; // "Their leash?" - reaches for the ball, the wires stop him
    const kidYaw = faceFrom("A1", 0, -2.38) * 0.5;
    show(S.kid, { x: 0, z: -2.38, yaw: kidYaw + reach * 0.5, headYaw: next ? 0.15 : blackout ? 0.4 : -0.1, headPitch: blackout ? -0.05 : 0.05, lean: reach * 0.18,
      expr: next ? "smile" : blackout ? "nervous" : reach > 0.5 ? "grit" : "smile", handR: [lerp(0.2, 0.5, reach), lerp(0.85, 1.05, reach), lerp(0.25, 0.45, reach)], handL: [-0.22, 0.75, 0.28], blink: blinkAt(f, 2) }, ky);
    show(S.kid2, { x: 2.05, z: -2.4, yaw: faceFrom("A1", 2.05, -2.4) * 0.6 - 0.3, headYaw: blackout ? -0.3 : 0.1, expr: blackout ? "nervous" : "smile", handR: [0.2, 0.8, 0.28], handL: [-0.2, 0.8, 0.28], blink: blinkAt(f, 9) }, 0.66 - S.kid2.hip * 0.6);
    // wires: cart box -> kid's chest (before), small pacer on the blanket -> chest (after)
    const ch = chest(S.kid, 0.36, 0.1);
    if (!next) {
      setWire(S.wireR, new THREE.Vector3(-0.8, 0.98, -2.03), ch.clone().add(new THREE.Vector3(0.02, 0, 0)), 0.18);
      setWire(S.wireB, new THREE.Vector3(-0.78, 0.94, -2.03), ch.clone().add(new THREE.Vector3(-0.02, -0.02, 0)), 0.22);
    } else {
      S.pacer.visible = true; S.pacer.scale.setScalar(1); S.pacer.position.set(0.28, 0.705, -2.05); S.pacer.rotation.set(-Math.PI / 2 + 0.25, 0, 0.3);
      setWire(S.wireR, new THREE.Vector3(0.24, 0.72, -2.08), ch.clone().add(new THREE.Vector3(0.02, 0, 0)), 0.06, 0.005);
      setWire(S.wireB, new THREE.Vector3(0.26, 0.72, -2.09), ch.clone().add(new THREE.Vector3(-0.02, -0.02, 0)), 0.07, 0.005);
    }
    // LILLEHEI at the bedside (0.75, -1.7) until the garage; he looks at the boy, then (D2) at us
    if (!next) {
      const lx = 0.78, lz = -1.72; const toKid = Math.atan2(0 - lx, -2.38 - lz); const toCam = faceFrom("A3", lx, lz);
      const talking = f >= 505 && f < 600; const sad = f >= 443 && f < 514;
      const yaw = f < 120 ? toKid : f < 443 ? lerp(toKid, toCam, 0.35) : toCam - 0.1;
      show(S.lil, { x: lx, z: lz, yaw, headPitch: sad ? 0.28 : blackout ? 0.0 : 0.15, headYaw: f < 443 && f >= 120 ? 0.25 : 0, expr: talking ? "grit" : sad ? "stern" : blackout ? "shock" : "smile", talk: L,
        handR: talking ? [0.3, 1.0 + 0.04 * Math.sin(f * 0.3), 0.32] : [0.18, 0.88, 0.2], handL: [-0.2, 0.86, 0.2], blink: blinkAt(f, 4) });
      // the NURSE: by bed 2; in the blackout she switches on her flashlight and walks to bed 1
      // walks around the foot of bed 1 to its left side (out of the D2 close-up) during "The blackout lasted hours"
      const P: [number, number][] = [[1.05, -2.55], [1.3, -1.1], [0.1, -0.6], [-0.55, -1.35]];
      const u = blackout ? Math.max(0, Math.min(2.999, (f - 392) / 16)) : 0; const seg = Math.floor(u), fr = sstep(u - seg);
      const [ax, az] = P[seg], [bx2, bz2] = P[seg + 1];
      const moving = blackout && f > 392 && f < 440;
      const nx = moving ? lerp(ax, bx2, fr) : f >= 440 && blackout ? -0.55 : 1.05, nz = moving ? lerp(az, bz2, fr) : f >= 440 && blackout ? -1.35 : -2.55;
      const nw = moving ? 1 : 0;
      const ny = moving ? Math.atan2(bx2 - ax, bz2 - az) : blackout ? Math.atan2(0 - nx, -2.3 - nz) : faceFrom("A1", nx, nz) - 0.6;
      if (pid !== "A4" && pid !== "D2") show(S.nurse, { x: nx, z: nz, yaw: ny, headPitch: 0.1, expr: blackout ? "nervous" : "smile", walk: nw > 0 && nw < 1 ? f / 10 : undefined, handR: blackout ? [0.22, 1.08, 0.36] : [0.18, 0.85, 0.2], handL: [-0.18, 0.85, 0.2], blink: blinkAt(f, 6) });
      if (blackout && f >= DARK_F + 8 && S.nurse.root.visible) {
        holdAt(S.torch, S.nurse, [0.22, 1.08, 0.36], 0, -0.25); const tp = S.torch.position;
        S.torchLight.intensity = 3.0; S.torchLight.position.set(tp.x - 0.15, tp.y + 0.1, tp.z + 0.1);
      }
    } else {
      // BAKKEN walks in (A1), then speaks at the bedside (A3)
      const bx = 0.78, bz = -1.72; const wk = 1;
      const x = bx, z = bz;
      const talking = f >= 1455;
      show(S.bak, { x, z, yaw: wk < 1 ? Math.atan2(bx - 2.6, bz - 0.2) : talking ? faceFrom("A3", bx, bz) - 0.1 : Math.atan2(0 - bx, -2.38 - bz), expr: talking ? "smile" : "curious", talk: B, walk: wk < 1 ? f / 10 : undefined,
        headPitch: talking ? 0.0 : 0.15, handR: talking ? [0.3, 1.02, 0.3] : [0.18, 0.88, 0.15], handL: talking ? [-0.3, 1.02, 0.3] : [-0.18, 0.88, 0.15], blink: blinkAt(f, 3) });
      if (pid === "A1") show(S.lil, { x: 1.35, z: -2.45, yaw: Math.atan2(0 - 1.35, -2.38 - -2.45) + 0.5, headPitch: 0.15, expr: "smile", handR: [0.18, 0.88, 0.2], handL: [-0.18, 0.88, 0.2], blink: blinkAt(f, 4) });
    }
  } else if (loc === "garage") {
    const bx = -0.15, bz = -1.95; const toCam = faceFrom("G2", bx, bz);
    const onPhone = f >= 625 && f < 905; const talk1 = f >= 936 && f < 992; const talk2 = f >= 1100 && f < 1210; const boxUp = f >= 1265;
    let p: Pose;
    if (f < 625) { // at the bench, then turns as the phone rings
      p = { x: bx, z: bz, yaw: toCam + 2.6 * (1 - sstep((f - 612) / 10)), expr: "curious", headPitch: 0.25, handR: [0.18, 0.95, 0.3], handL: [-0.18, 0.95, 0.3], blink: blinkAt(f, 3) };
    } else if (onPhone) {
      p = { x: bx, z: bz, yaw: toCam - 0.15, headTilt: -0.12, expr: f < 840 ? "curious" : "smile", handL: [-0.13, 1.42, 0.06], handR: f >= 857 ? [0.25, 1.0, 0.3] : [0.18, 0.88, 0.2], blink: blinkAt(f, 3) };
    } else if (f < 994 || (f >= 1100 && f < 1215)) { // speaking to us
      const up = talk1 ? sstep((f - 940) / 8) : 0; const beat = talk2 ? Math.sin(f * 0.42) * 0.05 : 0;
      p = { x: bx, z: bz, yaw: toCam, expr: "smile", talk: B, headTilt: beat, handR: talk1 ? [lerp(0.2, 0.3, up), lerp(0.9, 1.32, up), lerp(0.2, 0.32, up)] : talk2 ? [0.28, 1.05 + beat, 0.32] : [0.2, 0.9, 0.2],
        handL: talk2 ? [-0.28, 1.05 - beat, 0.32] : [-0.2, 0.9, 0.2], blink: blinkAt(f, 3) };
    } else if (!boxUp) { // reading the magazine / working at the bench
      p = { x: bx, z: bz, yaw: toCam + 2.8, expr: "curious", headPitch: 0.35, handR: [0.18, 0.96, 0.35], handL: [-0.18, 0.96, 0.35], blink: blinkAt(f, 3) };
    } else { // shows us the new battery pacemaker at chest height
      const up = sstep((f - 1268) / 8);
      p = { x: bx, z: bz, yaw: toCam, expr: "smile", headPitch: 0.05, handR: [lerp(0.2, 0.12, up), lerp(0.9, 1.08, up), lerp(0.2, 0.36, up)], handL: [lerp(-0.2, -0.12, up), lerp(0.9, 1.08, up), lerp(0.2, 0.36, up)], blink: blinkAt(f, 3) };
    }
    show(S.bak, p);
    if (onPhone) {
      holdAt(S.handset, S.bak, [-0.13, 1.42, 0.06], 0.02, 0, S.bak.root.rotation.y + Math.PI / 2, 1.2);
      S.phoneCord.visible = true; S.phoneCord.geometry.dispose(); S.phoneCord.geometry = sagGeo(new THREE.Vector3(-0.75, 1.36, -2.92), S.handset.position.clone().add(new THREE.Vector3(0, -0.06, 0)), 0.45, 0.006);
    }
    if (talk1) holdAt(S.batt, S.bak, [lerp(0.2, 0.3, sstep((f - 940) / 8)), lerp(0.9, 1.32, sstep((f - 940) / 8)), lerp(0.2, 0.32, sstep((f - 940) / 8))], 0.07);
    // metronome pendulum (ticks from TICK_A)
    S.pend.visible = true; S.pend.position.set(0.74, 0.95, -2.552);
    S.pend.rotation.set(0, 0, f >= TICK_A ? 0.38 * Math.sin(((f - TICK_A) / 30) * Math.PI * 2 * 0.9) : 0);
    // the new pacemaker: appears on the magazine, then in Bakken's hands
    if (f >= BOX_F && !boxUp) { const pop = sstep((f - BOX_F) / 5); S.pacer.visible = true; S.pacer.position.set(0.48, 0.955, -2.6); S.pacer.rotation.set(-Math.PI / 2, 0, 0.15); S.pacer.scale.setScalar(Math.max(0.01, pop * (1 + 0.15 * Math.sin(Math.min(1, (f - BOX_F) / 10) * Math.PI)))); }
    else if (boxUp) { S.pacer.scale.setScalar(1); const h = hand(S.bak, [0, 1.08, 0.36]); S.pacer.visible = true; S.pacer.position.set(h.x, h.y + 0.02, h.z); S.pacer.rotation.set(0, S.bak.root.rotation.y, 0); }
  } else if (loc === "lab") {
    S.dog.g.visible = true; S.dog.g.position.set(0, 0.87, -0.6); S.dog.g.rotation.set(0, 0.5, 0);
    S.dog.tail.rotation.set(-0.9, 0, 0.6 * Math.sin(f * 0.9)); S.dog.head.rotation.set(0, 0.25 * Math.sin(f * 0.05), 0.1 * Math.sin(f * 0.11));
    S.pacer.visible = true; S.pacer.scale.setScalar(1); S.pacer.position.set(-0.36, 0.9, -0.5); S.pacer.rotation.set(-1.2, 0.3, 0);
    const dc = new THREE.Vector3(0.06, 0.99, -0.45);
    setWire(S.dogW1, new THREE.Vector3(-0.33, 0.92, -0.47), dc, 0.03, 0.005); setWire(S.dogW2, new THREE.Vector3(-0.31, 0.91, -0.49), dc.clone().add(new THREE.Vector3(0.02, -0.02, 0)), 0.035, 0.005);
    show(S.bak, { x: -0.55, z: -1.35, yaw: Math.atan2(0 - -0.55, -0.6 - -1.35) * 0.6 + faceFrom("L1", -0.55, -1.35) * 0.4, headPitch: 0.25, expr: "smile", handR: [0.18, 0.9, 0.2], handL: [-0.18, 0.9, 0.2], blink: blinkAt(f, 3) });
    show(S.lil, { x: 0.6, z: -1.3, yaw: Math.atan2(0 - 0.6, -0.6 - -1.3) * 0.6 + faceFrom("L1", 0.6, -1.3) * 0.4, headPitch: 0.25, expr: "curious", handR: [0.18, 0.88, 0.25], handL: [-0.18, 0.88, 0.25], blink: blinkAt(f, 4) });
  } else if (loc === "theater") {
    const ty = 0.5 - S.kidE.hip * 0.62;
    const wow = f >= 1660; // "Frankenstein" - eyes wide
    show(S.kidE, { x: 0.0, z: 0.0, yaw: Math.PI, headPitch: -0.12, expr: wow ? "shock" : "curious", handR: [0.12, 0.8, 0.32], handL: [-0.2, 0.72, 0.28], blink: wow ? false : blinkAt(f, 2), bounce: wow && f < 1672 ? 0.02 * Math.exp(-(f - 1660) / 4) : 0 }, ty);
    holdAt(S.pop, S.kidE, [0.12, 0.8, 0.32], -0.05);
    show(S.kidT, { x: 0.56, z: 0.0, yaw: Math.PI - 0.1, headPitch: -0.12, expr: wow ? "shock" : "smile", handR: [0.18, 0.75, 0.25], handL: [-0.18, 0.75, 0.25], blink: blinkAt(f, 7) }, 0.5 - S.kidT.hip * 0.6);
  } else if (loc === "lanai") {
    const tap = f >= 1745 && f < 1800 ? Math.max(0, Math.sin((f - 1745) * 0.5)) : 0; const ask = f >= 1796;
    show(S.old, { x: 0.0, z: -1.05, yaw: faceFrom("K1", 0, -1.05), headTilt: sway(1) * 2, expr: "smile",
      handR: f >= 1730 && !ask ? [0.08, 1.12 - 0.02 * tap, 0.2 + 0.03 * tap] : ask ? [0.32, 1.05, 0.3] : [0.2, 0.88, 0.18], handL: ask ? [-0.32, 1.05, 0.3] : [-0.2, 0.88, 0.18], blink: blinkAt(f, 3) });
  }
  return <primitive object={S.root} dispose={null} />;
};

export const BakkenLayer: React.FC = () => (
  <AbsoluteFill>
    <ThreeCanvas width={1440} height={2560} shadows gl={{ alpha: true, antialias: true, premultipliedAlpha: false }} camera={{ fov: 50, near: 0.02, far: 300 }}>
      <Inner />
    </ThreeCanvas>
  </AbsoluteFill>
);
