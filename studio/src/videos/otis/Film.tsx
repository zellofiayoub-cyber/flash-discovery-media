// EP08 "Elisha Otis" - CHARACTER LAYER ONLY (owner 12-07 pipeline, template: cochrane/Film.tsx): our 3D cartoon
// characters + the moving props (the hoist platform, ropes, the brake model's spring) on a transparent background, each
// shot with the SAME camera as its Blender plate (shorts/otis/plates/plates.py CAMS), holdouts for the plate's
// foreground (plates.ts), shadow-catcher floor, lights matched to the plate. Composited by shorts/otis/final/composite.py.
import React, { useMemo } from "react";
import * as THREE from "three";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import { Char3D, blinkAt, Pose, V3 } from "./char3d";
import { talkAt, AUDIO_END } from "./words";
import { PLATES } from "./plates";

export const FPS = 30;
export const OTIS_FRAMES = Math.ceil(AUDIO_END * FPS);
type PlateId = keyof typeof PLATES.cams;
// shot list: [first frame, plate]
export const SHOTS: [number, PlateId][] = [
  [0, "H1"], [75, "H2"], [165, "H3"], [237, "F1"], [420, "F2"], [552, "F3"], [597, "T1"], [663, "W1"], [723, "F3"],
  [790, "W1"], [912, "F1"], [1035, "H1"], [1148, "H2"], [1184, "H3"], [1220, "H2"], [1248, "H3"], [1275, "H1"],
  [1356, "H2"], [1440, "S1"], [1570, "K1"], [1632, "M1"],
];
export const shotAt = (f: number) => { let i = 0; while (i + 1 < SHOTS.length && SHOTS[i + 1][0] <= f) i++; return i; };
// story constants
export const RISE_A = 1068, RISE_B = 1140; // the platform goes up at the Crystal Palace
export const CUT_F = 1258; // the axe cuts the rope (H3)
export const DROP_F = 1280; // in H1 the platform drops a few inches
export const SNAP_F = 812; // brake model: the rope breaks
export const PY = 3.0; // raised platform height

const sstep = (x: number) => { const u = Math.max(0, Math.min(1, x)); return u * u * u * (u * (6 * u - 15) + 10); };
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const std = (c: string, r = 0.6, m = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m });
const shadowAll = (o: THREE.Object3D) => o.traverse((m) => { (m as THREE.Mesh).castShadow = true; });

/** a rope (thin cylinder) between two points */
class Rope {
  mesh: THREE.Mesh;
  constructor(r: number, mat: THREE.Material) { this.mesh = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 1, 8), mat); this.mesh.castShadow = true; }
  set(a: THREE.Vector3, b: THREE.Vector3) {
    const d = b.clone().sub(a); const L = d.length(); this.mesh.visible = L > 0.001;
    this.mesh.position.copy(a).addScaledVector(d, 0.5); this.mesh.scale.set(1, Math.max(L, 0.001), 1);
    this.mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  }
}

/** leaf spring as a tube through 3 points: ends (+-half, 0) and the bow (0, bow) in the group's xy plane */
function springGeo(half: number, bow: number, r: number) {
  const c = new THREE.QuadraticBezierCurve3(new THREE.Vector3(-half, 0, 0), new THREE.Vector3(0, bow * 2, 0), new THREE.Vector3(half, 0, 0));
  return new THREE.TubeGeometry(c, 24, r, 8, false);
}

const Inner: React.FC = () => {
  const f = useCurrentFrame();
  const { camera, scene, gl } = useThree();
  const S = useMemo(() => {
    const root = new THREE.Group();
    const otisO = { skin: "#f0c8a8", hair: "#3a2618", beard: "#3a2618", shirt: "#ffffff", coat: "#24305a", vest: "#8a2a2a", pants: "#2a2a34", tie: "#141418", shoes: "#1a1210", limb: "#24305a" };
    const otis = new Char3D(otisO);
    const otisHat = new Char3D({ ...otisO, hat: { color: "#1c1c24", band: "#8a2a2a" } });
    const worker = new Char3D({ skin: "#6b4430", hair: "#16100c", hairStyle: "crew", moustache: true, shirt: "#e8d8b0", vest: "#2f6a8a", pants: "#4a3a2a", noTie: true, cap: "#5a4636", shoes: "#2a1a14", limb: "#e8d8b0" });
    const helper = new Char3D({ skin: "#e2b088", hair: "#b0602a", hairStyle: "side", shirt: "#ffffff", vest: "#2a7a4a", pants: "#3a3e4e", tie: "#c0392b", cap: "#3a3a46", shoes: "#2a1a14", limb: "#ffffff" });
    const crowd = [
      new Char3D({ skin: "#8a5a3a", hair: "#1a1210", shirt: "#f4f0e8", vest: "#3a6a4a", pants: "#2a3040", tie: "#d4a020", hat: { color: "#3a2a20", band: "#1a1a1a" }, limb: "#3a6a4a" }),
      new Char3D({ skin: "#f2c6a0", hair: "#c8902a", bun: true, shirt: "#fff4f0", vest: "#d0506a", skirt: "#d0506a", noTie: true, ladyHat: { color: "#ffffff", band: "#2a6a9a", flower: "#ffd040" }, limb: "#d0506a" }),
      new Char3D({ skin: "#c89068", hair: "#2a1a12", moustache: true, shirt: "#ffffff", vest: "#5a4a8a", pants: "#3a3a3a", tie: "#a02020", hat: { color: "#c8a060", band: "#5a3a1a" }, limb: "#5a4a8a" }),
      new Char3D({ skin: "#5a3a26", hair: "#120c0a", bun: true, shirt: "#fffaf0", vest: "#e08a2a", skirt: "#e08a2a", noTie: true, ladyHat: { color: "#3a7a5a", band: "#ffffff", flower: "#ffffff" }, limb: "#e08a2a" }),
      new Char3D({ skin: "#e8b48e", hair: "#3a2a1a", shirt: "#f0f0ff", vest: "#2a4a8a", pants: "#4a3a2a", tie: "#2a8a4a", cap: "#8a6a4a", limb: "#2a4a8a" }),
      new Char3D({ skin: "#f0d0b0", hair: "#e0c060", bun: true, shirt: "#ffffff", vest: "#2a8aa0", skirt: "#2a8aa0", noTie: true, ladyHat: { color: "#f4e6c8", band: "#c02a3a", flower: "#ff9ab0" }, limb: "#2a8aa0" }),
      new Char3D({ skin: "#9a6440", hair: "#1a1210", moustache: true, shirt: "#ffffff", vest: "#7a3a2a", pants: "#2a2a34", tie: "#1a3a8a", hat: { color: "#1a1a22", band: "#6a1a2a" }, limb: "#7a3a2a" }),
    ];
    const lady = new Char3D({ skin: "#f2c6a0", hair: "#5a3018", bun: true, shirt: "#fff4f0", vest: "#7a3aa0", skirt: "#7a3aa0", noTie: true, ladyHat: { color: "#fff0d8", band: "#7a3aa0", flower: "#ffb0c8" }, limb: "#7a3aa0" });
    const gent = new Char3D({ skin: "#7a4a30", hair: "#1a1210", moustache: true, shirt: "#ffffff", vest: "#2a4a6a", pants: "#2a2a34", tie: "#a02020", hat: { color: "#24242c", band: "#a02020" }, limb: "#2a4a6a" });
    const operator = new Char3D({ skin: "#e8b48e", hair: "#6a4a2a", shirt: "#ffffff", vest: "#8a1a2a", pants: "#2a2a34", tie: "#d4a020", cap: "#8a1a2a", limb: "#8a1a2a" });
    const modern = new Char3D({ skin: "#b07850", hair: "#1a1210", bun: true, shirt: "#ffffff", vest: "#1f8a8a", skirt: null, pants: "#2a3050", noTie: true, shoes: "#f0f0f0", limb: "#1f8a8a" });
    const cast = [otis, otisHat, worker, helper, ...crowd, lady, gent, operator, modern];
    for (const c of cast) { root.add(c.root); shadowAll(c.root); }

    // --- the hoist platform (fair): deck, side frame posts, crossbar with the wagon spring on top, a crate
    const wood = std("#b07a42", 0.55), dark = std("#6a4220", 0.6), iron = std("#2a2a30", 0.45, 0.6), ropeM = std("#c8a870", 0.9);
    const plat = new THREE.Group();
    { const deck = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.1, 1.3), wood); deck.position.y = 0.05; plat.add(deck);
      for (let i = 0; i < 7; i++) { const s = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.004, 1.3), dark); s.position.set(-0.75 + i * 0.25, 0.101, 0); plat.add(s); }
      const rim = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.06, 0.06), dark); rim.position.set(0, 0.03, 0.66); plat.add(rim);
      for (const sx of [-1, 1]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.35, 0.08), dark); p.position.set(sx * 0.8, 1.27, 0); plat.add(p);
        const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.3, 0.12), iron); shoe.position.set(sx * 0.82, 2.3, 0); plat.add(shoe); }
      const bar = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.1, 0.1), dark); bar.position.y = 2.42; plat.add(bar);
      const crate = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.45, 0.45), wood); crate.position.set(0.5, 0.33, -0.25); plat.add(crate);
      for (const y of [0.18, 0.48]) { const sl = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.05, 0.46), dark); sl.position.set(0.5, y, -0.25); plat.add(sl); } }
    const bigSpring = new THREE.Mesh(springGeo(0.86, 0.12, 0.025), iron); bigSpring.position.y = 2.5; plat.add(bigSpring);
    shadowAll(plat); root.add(plat);
    const ropeA = new Rope(0.022, ropeM), ropeB = new Rope(0.022, ropeM), ropeC = new Rope(0.022, ropeM), ropeD = new Rope(0.022, ropeM);
    for (const r of [ropeA, ropeB, ropeC, ropeD]) root.add(r.mesh);
    // axe
    const axe = new THREE.Group(); { const h = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 0.75, 10), std("#c08a4a", 0.6)); h.position.y = 0.3; axe.add(h);
      const hd = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.11, 0.2), std("#9aa0aa", 0.3, 0.85)); hd.position.set(0, 0.63, 0.07); axe.add(hd); shadowAll(axe); root.add(axe); }
    // brake model (bench): mini platform with a weight, posts + crossbar, leaf spring, rope
    const model = new THREE.Group();
    { const d = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.018, 0.1), wood); model.add(d);
      const wgt = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.08, 0.07), std("#c0392b", 0.5)); wgt.position.set(0, 0.05, 0); model.add(wgt);
      for (const sx of [-1, 1]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.14, 0.012), dark); p.position.set(sx * 0.12, 0.07, 0); model.add(p); }
      const cb = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.014, 0.02), dark); cb.position.y = 0.145; model.add(cb); }
    const springs: THREE.BufferGeometry[] = []; for (let i = 0; i <= 20; i++) { const k = i / 20; springs.push(springGeo(lerp(0.135, 0.176, k), lerp(0.045, 0.004, k), 0.0055)); }
    const miniSpring = new THREE.Mesh(springs[0], std("#3a3a44", 0.35, 0.7)); miniSpring.position.y = 0.16; model.add(miniSpring);
    shadowAll(model); root.add(model);
    const ropeM1 = new Rope(0.004, ropeM), ropeM2 = new Rope(0.004, ropeM); root.add(ropeM1.mesh, ropeM2.mesh);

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
    const sh = new THREE.ShadowMaterial({ opacity: 0.3 });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), sh); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; root.add(floor);
    const benchTop = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 0.75), sh); benchTop.rotation.x = -Math.PI / 2; benchTop.position.set(0.6, 0.921, -0.475); benchTop.receiveShadow = true; root.add(benchTop);
    const key = new THREE.DirectionalLight("#fff4e6", 2.1); key.castShadow = true; key.shadow.mapSize.set(2048, 2048);
    const c = key.shadow.camera as THREE.OrthographicCamera; c.left = -5; c.right = 5; c.top = 6; c.bottom = -6; c.far = 40; key.shadow.bias = -0.0005; key.shadow.radius = 6;
    root.add(key, key.target);
    const fill = new THREE.DirectionalLight("#fff2e4", 1.2); root.add(fill, fill.target);
    const hemi = new THREE.HemisphereLight("#eef6ff", "#d8b890", 1.05); root.add(hemi);
    return { root, otis, otisHat, worker, helper, crowd, lady, gent, operator, modern, cast, plat, bigSpring, ropeA, ropeB, ropeC, ropeD, axe, model, miniSpring, springs, ropeM1, ropeM2, holds, floor, benchTop, key, fill };
  }, []);

  gl.toneMapping = THREE.NeutralToneMapping; gl.toneMappingExposure = 1.0; gl.setClearColor(0x000000, 0); gl.shadowMap.type = THREE.PCFSoftShadowMap;
  scene.background = null;
  const si = shotAt(f); const [f0, pid] = SHOTS[si]; const C = PLATES.cams[pid]; const loc = C.loc as string; const t = f - f0;
  const cam = camera as THREE.PerspectiveCamera;
  cam.position.set(...(C.pos as unknown as V3)); cam.lookAt(...(C.look as unknown as V3)); cam.fov = C.fov; cam.near = 0.02; cam.far = 200; cam.updateProjectionMatrix();
  const cp = new THREE.Vector3(...(C.pos as unknown as V3)), lk = new THREE.Vector3(...(C.look as unknown as V3));
  S.key.position.set(lk.x - 3.2, lk.y + 3.6, lk.z + 2.6); S.key.target.position.copy(lk);
  S.fill.position.copy(cp).add(new THREE.Vector3(0.6, 0.8, 0)); S.fill.target.position.copy(lk);
  for (const [k, g] of Object.entries(S.holds)) g.visible = k === loc;
  S.benchTop.visible = loc === "bench"; S.floor.visible = loc !== "bench" && loc !== "city";
  for (const c of S.cast) c.root.visible = false;
  for (const o of [S.plat, S.axe, S.model, S.ropeA.mesh, S.ropeB.mesh, S.ropeC.mesh, S.ropeD.mesh, S.ropeM1.mesh, S.ropeM2.mesh]) o.visible = false;

  const O = talkAt("OTIS", f), Wk = talkAt("WORKER", f), A = talkAt("ASSISTANT", f);
  const show = (c: Char3D, p: Pose, y = 0) => { c.root.visible = true; c.pose(p); c.root.position.y = y; c.root.updateWorldMatrix(true, true); };
  const face = (x: number, z: number) => Math.atan2(cp.x - x, cp.z - z);
  const hand = (c: Char3D, h: V3) => { const v = new THREE.Vector3(...h); c.body.localToWorld(v); return v; };
  const hold = (o: THREE.Object3D, c: Char3D, h: V3, dy: number, rx = 0, ry?: number, rz = 0) => { o.visible = true; o.position.copy(hand(c, h)); o.position.y += dy; o.rotation.order = "YXZ"; o.rotation.set(rx, ry ?? c.root.rotation.y, rz); };
  const sway = (k: number) => Math.sin(f * 0.07 + k) * 0.03;

  // ----- the fair: platform height, ropes, Otis on top, the assistant, the crowd
  const fairState = () => {
    let py = PY;
    if (f >= 1035 && f < RISE_B) py = lerp(0.12, PY, sstep((f - RISE_A) / (RISE_B - RISE_A)));
    const dropT = f - DROP_F; let jolt = 0;
    if (f >= DROP_F) { py = PY - 0.1 * sstep(dropT / 4); jolt = dropT < 14 ? Math.exp(-dropT / 4) * Math.sin(dropT * 2.2) * 0.012 : 0; }
    else if (f >= CUT_F) py = PY; // H3 shows only the cut; the drop is seen in H1
    return { py: py + jolt, cut: f >= CUT_F };
  };
  const drawPlatform = (py: number, cut: boolean) => {
    S.plat.visible = true; S.plat.position.set(0, py, -2.0); S.plat.rotation.set(0, 0, 0);
    const sp = new THREE.Vector3(0, py + 2.62, -2.0);
    if (!cut) {
      S.ropeA.set(sp, new THREE.Vector3(0, 8.45, -2.0));
      S.ropeB.set(new THREE.Vector3(0.0, 8.76, -2.0), new THREE.Vector3(1.32, 8.76, -2.0));
      S.ropeC.set(new THREE.Vector3(1.48, 8.6, -2.0), new THREE.Vector3(1.43, 1.08, -1.9));
    } else { // cut: a short stub on the spring, the tail tied at the cleat hangs loose
      S.ropeA.set(sp, sp.clone().add(new THREE.Vector3(0.05, 0.35, 0.02)));
      S.ropeC.set(new THREE.Vector3(1.43, 1.08, -1.9), new THREE.Vector3(1.6, 0.6, -1.75));
    }
  };

  switch (pid) {
    case "H1": {
      const { py, cut } = fairState(); drawPlatform(py, cut);
      const shock = f >= DROP_F && f < DROP_F + 30;
      const onBoard = f < 1035 || f >= RISE_A - 6;
      if (onBoard) {
        show(S.otisHat, { x: -0.15, z: -1.95, yaw: face(-0.15, -1.95) * 0.6, headPitch: 0.25, expr: f >= DROP_F && f < DROP_F + 20 ? "shock" : f >= DROP_F + 20 ? "smile" : "smile",
          handR: f >= DROP_F + 22 ? [0.42, 1.35, 0.2] : [0.46, 1.5, 0.12], handL: f >= DROP_F + 22 ? [-0.42, 1.35, 0.2] : [-0.2, 0.88, 0.2], blink: blinkAt(f, 3) }, py + 0.1);
      } else { // walking up to the platform before it rises
        const wk = sstep((t - 2) / 26);
        show(S.otisHat, { x: lerp(-1.2, -0.15, wk), z: lerp(-0.6, -1.95, wk), yaw: 2.48, expr: "smile", walk: t / 10, handR: [0.18, 0.9, 0.15], handL: [-0.18, 0.9, 0.15], blink: blinkAt(f, 3) }, wk > 0.7 ? 0.12 : 0);
      }
      // the assistant at the cleat (with the axe)
      const swing = f >= CUT_F - 12 && f < CUT_F + 8 ? sstep((f - (CUT_F - 12)) / 10) : f >= CUT_F + 8 ? 1 : 0;
      show(S.helper, { x: 1.82, z: -1.5, yaw: -1.9, headPitch: -0.5, expr: shock ? "shock" : "nervous", handR: [0.2, lerp(1.45, 0.95, swing), 0.25], handL: [0.05, lerp(1.35, 0.9, swing), 0.25], blink: blinkAt(f, 7) });
      hold(S.axe, S.helper, [0.15, lerp(1.45, 0.95, swing), 0.25], -0.25, lerp(-0.4, 1.3, swing));
      const spots: [number, number][] = [[-2.3, 1.2], [-1.5, 2.0], [-0.7, 1.0], [0.4, 1.6], [1.2, 0.9], [-3.1, 1.7], [-2.6, 2.7]];
      S.crowd.forEach((c, i) => { const [x, z] = spots[i]; const look = Math.atan2(0 - x, -2.0 - z);
        const up = shock ? 0.25 : 0; const cheer = f >= DROP_F + 25 && f < 1356 + 200;
        show(c, { x, z, yaw: look + sway(i) * 3, headPitch: -0.45 - up * 0.2, headYaw: sway(i + 2) * 2, expr: shock ? "shock" : cheer ? "smile" : i % 2 ? "curious" : "nervous",
          handR: cheer && i % 2 ? [0.32, 1.45, 0.15] : shock && i % 3 === 0 ? [0.12, 1.18, 0.3] : [0.15, 0.85, 0.15], handL: cheer && i % 2 ? [-0.32, 1.45, 0.15] : [-0.15, 0.85, 0.15], blink: blinkAt(f, 11 + i), bounce: shock ? 0.02 * Math.exp(-(f - DROP_F) / 6) : 0 }); });
      break;
    }
    case "H2": {
      const { py, cut } = fairState(); drawPlatform(py, cut);
      const x = 0.0, z = -1.95; const y0 = face(x, z);
      let p: Pose;
      if (f < 165) p = { x, z, yaw: y0 + 0.15, headPitch: 0.18 - 0.2 * sstep((t - 30) / 15), headYaw: -0.2 + 0.2 * sstep((t - 30) / 15), expr: "smile", handR: [0.24, 0.92, 0.18], handL: [-0.24, 0.92, 0.18], blink: blinkAt(f, 3) };
      else if (f < 1356) { // "Cut the rope." / "Cut it!" - points down at the rope, determined
        const pt = sstep((t - 2) / 6); const second = f >= 1220;
        p = { x, z, yaw: y0 + 0.1, headPitch: second ? 0.05 : 0.0, headYaw: 0.0, expr: second ? "grit" : "stern", talk: O, lean: second ? 0.05 : 0,
          handR: [lerp(0.24, 0.4, pt), lerp(0.92, second ? 1.05 : 0.82, pt), lerp(0.18, 0.42, pt)], handL: [-0.2, 0.92, 0.2], blink: blinkAt(f, 5) };
      } else { // "All safe, gentlemen. All safe." - arms open, then a bow
        const open = sstep((t - 2) / 8), bow = sstep((f - 1405) / 10) * (1 - sstep((f - 1428) / 10));
        p = { x, z, yaw: y0, headPitch: bow * 0.35, expr: "smile", talk: O, lean: bow * 0.25,
          handR: [lerp(0.24, 0.5, open), lerp(0.92, 1.28, open), 0.22], handL: [lerp(-0.24, -0.5, open), lerp(0.92, 1.28, open), 0.22], blink: blinkAt(f, 2) };
      }
      show(S.otisHat, p, py + 0.1);
      break;
    }
    case "H3": {
      const { py, cut } = fairState(); drawPlatform(py, cut);
      const x = 1.58, z = -1.25; const y0 = face(x, z);
      if (f < 1248) { // looking up at Otis: "You're sure?"
        const up = f < 237 ? sstep((t - 10) / 15) : 0.6;
        show(S.helper, { x, z, yaw: y0 - 0.25, headPitch: -0.35 * up, headYaw: -0.25, expr: f < 237 ? "nervous" : "shock", talk: A,
          handR: [0.2, 0.75, 0.15], handL: [-0.22, 0.95, 0.25], blink: blinkAt(f, 7) });
        hold(S.axe, S.helper, [0.2, 0.75, 0.15], -0.28, 0.2, undefined, -0.1);
      } else { // the chop: raises the axe, swings it into the rope at the cleat
        const lift = sstep(t / 5), swing = sstep((f - (CUT_F - 4)) / 4);
        const hR: V3 = [lerp(0.3, 0.38 + lift * 0.05, lift) - swing * 0.12, lerp(0.85 + lift * 0.62, 0.95, swing), lerp(0.2, 0.08, lift) + swing * 0.3];
        show(S.helper, { x, z, yaw: y0 - 0.6, headPitch: 0.2, headYaw: -0.35, expr: f < CUT_F ? "grit" : "shock", handR: hR, handL: [hR[0] - 0.04, hR[1] - 0.2, hR[2] + 0.02], blink: blinkAt(f, 7) });
        hold(S.axe, S.helper, hR, -0.25, lerp(-0.6, 1.45, swing));
      }
      break;
    }
    case "F1": {
      if (f < 912) { // the worker eyes the hoist, Otis arrives
        const wk = sstep((t - 40) / 45);
        show(S.worker, { x: -0.3, z: -1.35, yaw: 0.6 - 0.5 * sstep((t - 110) / 20), headPitch: -0.25 + 0.25 * sstep((t - 110) / 20), expr: "nervous", handR: [0.2, 0.95, 0.25], handL: [-0.18, 0.9, 0.22], blink: blinkAt(f, 6) });
        show(S.otis, { x: lerp(2.0, 0.95, wk), z: lerp(0.2, -0.85, wk), yaw: -2.4 + 1.6 * wk, expr: "curious", walk: wk < 1 ? t / 11 : undefined, headPitch: 0.05, handR: [0.18, 0.9, 0.15], handL: [-0.18, 0.9, 0.15], blink: blinkAt(f, 3) });
      } else { // "Brilliant. Orders? Almost none. Nobody trusted it." - Otis shows the model, the worker shakes his head
        const shake = Math.sin(t * 0.5) * 0.35 * sstep((t - 40) / 8) * (1 - sstep((t - 90) / 8));
        show(S.otis, { x: 0.95, z: -0.85, yaw: face(0.95, -0.85) - 0.6, headPitch: t > 60 ? 0.2 : 0, expr: t < 30 ? "smile" : t < 60 ? "curious" : "nervous", handR: [0.3, t < 30 ? 1.15 : 0.95, 0.3], handL: [-0.2, 0.9, 0.25], blink: blinkAt(f, 3) });
        show(S.worker, { x: -0.3, z: -1.35, yaw: 0.9, headYaw: shake, expr: "stern", handR: [0.08, 1.02, 0.25], handL: [-0.08, 1.0, 0.25], blink: blinkAt(f, 6) });
      }
      break;
    }
    case "F2": { // WORKER: "I'm not riding that hoist. If the rope snaps, it drops like a rock."
      const x = -0.3, z = -1.35, y0 = face(x, z);
      const thumb = sstep((t - 4) / 8) * (1 - sstep((f - 470) / 8)), drop = sstep((f - 500) / 10);
      show(S.worker, { x, z, yaw: y0 - 0.1, headPitch: 0.0, headYaw: f < 470 ? -0.15 : 0, expr: f < 470 ? "stern" : "nervous", talk: Wk,
        handR: [lerp(0.18, 0.4, thumb), lerp(0.9, 1.15, thumb), 0.22], handL: [-0.2 - 0.12 * drop, lerp(0.95, 1.25, drop) - 0.35 * sstep((f - 525) / 6), 0.3], blink: blinkAt(f, 6) });
      break;
    }
    case "F3": { // OTIS: "Then we make it stop." / "An old wagon spring on top."
      const x = 0.95, z = -0.85, y0 = face(x, z);
      const first = f < 723; const g = sstep((t - 3) / 8);
      show(S.otis, { x, z, yaw: y0 - 0.12, headPitch: 0.0, headTilt: sway(1) * 0.4, expr: first ? "smile" : "curious", talk: O,
        handR: first ? [lerp(0.2, 0.34, g), lerp(0.9, 1.08, g), 0.3] : [lerp(0.2, 0.28, g), lerp(0.9, 1.12, g), 0.34], handL: first ? [-0.2, 0.9, 0.25] : [lerp(-0.2, -0.28, g), lerp(0.9, 1.12, g), 0.34], blink: blinkAt(f, 3) });
      break;
    }
    case "W1": { // the brake model: rope taut -> snaps -> spring flattens and bites into the teeth, platform drops a hair
      const snap = f >= SNAP_F; const k = snap ? sstep((f - SNAP_F) / 4) : 0;
      const my = 1.13 - (snap ? 0.018 * sstep((f - SNAP_F) / 4) : 0) + (snap && f - SNAP_F < 10 ? Math.exp(-(f - SNAP_F) / 3) * Math.sin((f - SNAP_F) * 2) * 0.003 : 0);
      S.model.visible = true; S.model.position.set(0, my, -0.3);
      S.miniSpring.geometry = S.springs[Math.round(k * 20)];
      const top = new THREE.Vector3(0, my + 0.16 + lerp(0.045, 0.004, k), -0.3);
      if (!snap) S.ropeM1.set(top, new THREE.Vector3(0, 1.665, -0.3));
      else { const fly = sstep((f - SNAP_F) / 6); S.ropeM1.set(new THREE.Vector3(0.0, lerp(top.y + 0.05, 1.6, fly), -0.3), new THREE.Vector3(0, 1.665, -0.3)); S.ropeM2.set(top, top.clone().add(new THREE.Vector3(0.012, 0.04 * (1 - fly * 0.5), 0))); }
      break;
    }
    case "S1": { // 1857: the first passenger elevator - a lady inside with the operator, a gentleman steps in
      const wk = sstep((t - 10) / 70);
      show(S.operator, { x: -0.25, z: -3.0, yaw: 0.25, expr: "smile", handR: [0.18, 1.0, 0.2], handL: [-0.18, 0.9, 0.2], blink: blinkAt(f, 4) }, 0.1);
      show(S.lady, { x: 0.45, z: -2.9, yaw: face(0.45, -2.9) - 0.2, headPitch: -0.05, expr: "smile", handR: [0.15, 0.95, 0.22], handL: [-0.15, 0.95, 0.25], blink: blinkAt(f, 1) }, 0.1);
      show(S.gent, { x: lerp(0.9, 0.2, wk), z: lerp(-0.6, -2.45, wk), yaw: Math.PI - 0.25, expr: "smile", walk: wk < 1 ? t / 11 : undefined, handR: [0.18, 0.9, 0.12], handL: [-0.18, 0.9, 0.12], blink: blinkAt(f, 8) }, wk > 0.97 ? 0.1 * sstep((wk - 0.97) / 0.03) : 0);
      break;
    }
    case "M1": { // today: she steps out of the elevator, glances at the nameplate, then asks the viewer
      const wk = sstep((t - 6) / 40); const q = sstep((f - 1752) / 12);
      const x = lerp(-0.7, -0.35, wk), z = lerp(-3.1, -1.25, wk);
      show(S.modern, { x, z, yaw: lerp(0.15, face(x, z), q) + (f >= 1690 && f < 1752 ? -0.5 : 0), headPitch: f >= 1690 && f < 1752 ? -0.25 : 0, headYaw: f >= 1690 && f < 1752 ? -0.3 : 0,
        expr: f < 1752 ? "curious" : "smile", walk: wk < 1 ? t / 11 : undefined,
        handR: [lerp(0.18, 0.4, q), lerp(0.9, 1.08, q), lerp(0.15, 0.3, q)], handL: [lerp(-0.18, -0.4, q), lerp(0.9, 1.08, q), lerp(0.15, 0.3, q)], blink: blinkAt(f, 5) });
      break;
    }
    default: break; // T1, K1: plate only
  }
  return <primitive object={S.root} dispose={null} />;
};

export const OtisLayer: React.FC = () => (
  <AbsoluteFill>
    <ThreeCanvas width={1080} height={1920} shadows gl={{ alpha: true, antialias: true, premultipliedAlpha: false }} camera={{ fov: 50, near: 0.02, far: 200 }}>
      <Inner />
    </ThreeCanvas>
  </AbsoluteFill>
);
