// EP11 "Shaw" - CHARACTER LAYER ONLY (template: benedictus/Film.tsx): our 3D cartoon characters + moving props (the hero
// cat's eye stud that squashes under a tyre and squirts rainwater, the tyre, the cat on the fence whose eyes shine, the
// stud Percy holds up) on a transparent background, each shot with the SAME camera as its Blender plate
// (shorts/shaw/plates/plates.py CAMS), holdouts for the plate's foreground (plates.ts), shadow-catcher floor, lights
// matched to the plate. Owner 12-13 motion rules: eased pose changes (sstep), overlapping action (head 3 f, hands 5 f
// late), idle life (Pose.life), blinks. Composited by shorts/shaw/final/composite.py.
import React, { useMemo } from "react";
import * as THREE from "three";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import { Char3D, blinkAt, Pose, V3 } from "./char3d";
import { talkAt, AUDIO_END } from "./words";
import { PLATES, OS } from "./plates";

export const FPS = 30;
export const SHAW_FRAMES = Math.ceil(AUDIO_END * FPS);
type PlateId = keyof typeof PLATES.cams;
// shot list: [first frame, plate] - ~18 shots/min, one continuous move each (composite.py MOVES)
export const SHOTS: [number, PlateId][] = [
  [0, "R1"], [108, "R2"], [204, "N1"], [368, "N3"], [466, "N2"], [556, "N3"], [686, "N2"], [758, "N1"], [810, "W1"], [860, "W2"],
  [975, "R3"], [1212, "W3"], [1314, "B1"], [1424, "F1"], [1474, "H1"], [1578, "H2"], [1652, "H1"], [1703, "T1"], [1872, "N3"], [1898, "T1"],
];
export const shotAt = (f: number) => { let i = 0; while (i + 1 < SHOTS.length && SHOTS[i + 1][0] <= f) i++; return i; };
export const CAT_F = 568, WHOA_F = 690, TYRE_F = 1018; // eyes light up at "two eyes"; the jolt; tyre reaches the stud ~ "squashes"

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
const kf3 = (f: number, keys: [number, V3][]): V3 => {
  if (f <= keys[0][0]) return keys[0][1];
  for (let i = 0; i + 1 < keys.length; i++) { const [a, va] = keys[i], [b, vb] = keys[i + 1]; if (f < b) return lerp3(va, vb, sstep((f - a) / (b - a))); }
  return keys[keys.length - 1][1];
};

/** soft additive glow sprite (eyeshine / glints) */
let GLOWTEX: THREE.Texture | null = null;
function glowSprite(color: string) {
  if (!GLOWTEX) { const c = document.createElement("canvas"); c.width = c.height = 128; const g = c.getContext("2d")!;
    const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, "rgba(255,255,255,1)"); r.addColorStop(0.2, "rgba(255,255,255,0.55)"); r.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = r; g.fillRect(0, 0, 128, 128); GLOWTEX = new THREE.CanvasTexture(c); }
  return new THREE.Sprite(new THREE.SpriteMaterial({ map: GLOWTEX, color, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
}
/** the hero cat's eye: cast-iron base flush with the road, a white rubber dome (.padG squashes), two glass eyes facing
 * the lens (+z) and two facing away; .eyeM emissive + .glows = shine */
function makeStud() {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.01, 0.2), std("#7a7c82", 0.5, 0.5)); base.position.y = -0.003; g.add(base);
  for (const s of [-1, 1]) { const k = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.008, 0.022), std("#8a8c92", 0.45, 0.5)); k.position.set(0, 0.003, s * 0.09); g.add(k); }
  const padG = new THREE.Group(); g.add(padG);
  const pad = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), std("#f4f2ea", 0.5)); pad.scale.set(0.1, 0.042, 0.068); padG.add(pad);
  const eyeM = new THREE.MeshStandardMaterial({ color: "#fff6d8", roughness: 0.05, metalness: 0.3, emissive: "#ffe9a8", emissiveIntensity: 0.6 });
  const ringM = std("#2a2a2c", 0.6);
  const glows: THREE.Sprite[] = [];
  for (const s of [-1, 1]) for (const x of [-0.038, 0.038]) {
    const grp = new THREE.Group(); grp.position.set(x, 0.02, s * 0.052); grp.rotation.y = s > 0 ? 0 : Math.PI; grp.rotation.x = -0.35; padG.add(grp);
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.021, 0.021, 0.012, 24), ringM); ring.rotation.x = Math.PI / 2; grp.add(ring);
    const e = new THREE.Mesh(new THREE.SphereGeometry(0.016, 20, 14, 0, Math.PI * 2, 0, Math.PI / 2), eyeM); e.rotation.x = Math.PI / 2; e.position.z = 0.004; grp.add(e);
    if (s > 0) { const gs = glowSprite("#ffe6a0"); gs.position.z = 0.02; gs.scale.setScalar(0.05); grp.add(gs); glows.push(gs); }
  }
  shadowAll(g); return { g, padG, eyeM, glows };
}
/** a car tyre + wheel + a dark wing above it, rolls along x */
function makeTyre() {
  const g = new THREE.Group(); const spin = new THREE.Group(); g.add(spin);
  const t = new THREE.Mesh(new THREE.TorusGeometry(0.235, 0.095, 18, 40), std("#1b1b1e", 0.85)); spin.add(t);
  for (let k = 0; k < 28; k++) { const tr = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.03, 0.16), std("#141416", 0.9)); const a = (k / 28) * Math.PI * 2; tr.position.set(Math.cos(a) * 0.322, Math.sin(a) * 0.322, 0); tr.rotation.z = a; spin.add(tr); }
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.16, 28), std("#b9bec6", 0.3, 0.85)); hub.rotation.x = Math.PI / 2; spin.add(hub);
  for (let k = 0; k < 5; k++) { const n = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.18, 8), std("#5a5e66", 0.3, 0.9)); const a = (k / 5) * Math.PI * 2; n.rotation.x = Math.PI / 2; n.position.set(Math.cos(a) * 0.08, Math.sin(a) * 0.08, 0); spin.add(n); }
  const wing = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.44, 0.26, 32, 1, true, -Math.PI / 2 - 1.1, 2.2), new THREE.MeshStandardMaterial({ color: "#1f4f8a", roughness: 0.25, metalness: 0.3, side: THREE.DoubleSide }));
  wing.visible = false; g.add(wing);
  shadowAll(g); return { g, spin };
}
/** a tabby cat sitting on a fence post; .eyeM emissive = eyeshine */
function makeCat() {
  const g = new THREE.Group(); const fur = std("#7a6a5a", 0.85), dark = std("#4a3e34", 0.85), light = std("#e8ddcc", 0.85);
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.11, 24, 18), fur); body.scale.set(0.9, 1.25, 1.0); body.position.y = 0.13; g.add(body);
  const chest = new THREE.Mesh(new THREE.SphereGeometry(0.07, 18, 14), light); chest.position.set(0, 0.14, 0.07); chest.scale.set(1, 1.3, 0.7); g.add(chest);
  const head = new THREE.Group(); head.position.set(0, 0.3, 0.03); g.add(head);
  const hd = new THREE.Mesh(new THREE.SphereGeometry(0.085, 24, 18), fur); hd.scale.set(1.12, 0.95, 0.95); head.add(hd);
  const muz = new THREE.Mesh(new THREE.SphereGeometry(0.04, 16, 12), light); muz.position.set(0, -0.025, 0.07); muz.scale.set(1.2, 0.8, 0.8); head.add(muz);
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.01, 8, 6), std("#d07a80", 0.5)); nose.position.set(0, -0.012, 0.1); head.add(nose);
  for (const s of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.07, 12), fur); ear.position.set(s * 0.055, 0.08, -0.005); ear.rotation.z = -s * 0.3; head.add(ear);
    const inn = new THREE.Mesh(new THREE.ConeGeometry(0.02, 0.045, 10), std("#d89a90", 0.7)); inn.position.set(s * 0.055, 0.075, 0.012); inn.rotation.z = -s * 0.3; head.add(inn);
    for (const k of [0, 1]) { const st = new THREE.Mesh(new THREE.BoxGeometry(0.015, 0.05, 0.008), dark); st.position.set(s * 0.03 * (k + 0.5), 0.07, 0.05); head.add(st); }
    const paw = new THREE.Mesh(new THREE.SphereGeometry(0.028, 12, 10), light); paw.position.set(s * 0.04, 0.02, 0.08); paw.scale.set(1, 0.7, 1.3); g.add(paw);
    const hip = new THREE.Mesh(new THREE.SphereGeometry(0.06, 14, 12), fur); hip.position.set(s * 0.065, 0.06, -0.02); g.add(hip);
  }
  const eyeM = new THREE.MeshStandardMaterial({ color: "#d8f070", roughness: 0.2, emissive: "#e8ff80", emissiveIntensity: 0.2 });
  const pupM = std("#101010", 0.3); const glows: THREE.Sprite[] = [];
  for (const s of [-1, 1]) {
    const e = new THREE.Mesh(new THREE.SphereGeometry(0.024, 16, 12), eyeM); e.position.set(s * 0.036, 0.012, 0.068); e.scale.set(1, 1, 0.5); head.add(e);
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.007, 0.03, 0.006), pupM); p.position.set(s * 0.036, 0.012, 0.08); head.add(p);
    const gs = glowSprite("#e4ff70"); gs.position.set(s * 0.036, 0.012, 0.1); gs.scale.setScalar(0.001); head.add(gs); glows.push(gs);
  }
  const tail = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0.05, -0.1), new THREE.Vector3(0.08, -0.02, -0.12), new THREE.Vector3(0.12, -0.12, -0.06), new THREE.Vector3(0.1, -0.22, 0.0)]), 20, 0.018, 8), fur);
  g.add(tail);
  shadowAll(g); for (const gs of glows) gs.castShadow = false; return { g, head, eyeM, tail, glows };
}
/** water drops squirting from the squashed stud */
function makeDrops(n = 16) {
  const g = new THREE.Group(); const m = new THREE.MeshStandardMaterial({ color: "#cfe8ff", roughness: 0.05, metalness: 0.2, transparent: true, opacity: 0.85, emissive: "#6a9ac8", emissiveIntensity: 0.3 });
  const v: { d: THREE.Mesh; vx: number; vy: number; vz: number }[] = [];
  for (let i = 0; i < n; i++) { const d = new THREE.Mesh(new THREE.SphereGeometry(0.006 + (i % 3) * 0.003, 8, 6), m); g.add(d); const a = (i / n) * Math.PI * 2;
    v.push({ d, vx: Math.cos(a) * (0.4 + (i % 4) * 0.12), vy: 1.0 + (i % 5) * 0.25, vz: Math.sin(a) * (0.25 + (i % 3) * 0.1) }); }
  return { g, v };
}

const Inner: React.FC = () => {
  const f = useCurrentFrame();
  const { camera, scene, gl } = useThree();
  const S = useMemo(() => {
    const root = new THREE.Group();
    const percy = new Char3D({ skin: "#f0c4a0", hair: "#4a3424", cap: "#5d5446", shirt: "#f2ead8", tie: "#8a2a2a", vest: "#7a6446", coat: "#5e6a4e", pants: "#4a4236", limb: "#5e6a4e", shoes: "#3a2a1e" });
    const wk1 = new Char3D({ skin: "#e2b08a", hair: "#2a1a12", bun: true, shirt: "#f4efe4", vest: "#3f6fa8", skirt: "#3f6fa8", noTie: true, limb: "#3f6fa8", shoes: "#2a1a1a" });
    const wk2 = new Char3D({ skin: "#8a5a3c", hair: "#1a1210", hairStyle: "crew", shirt: "#e8dcc0", vest: "#2f6a4a", noTie: true, pants: "#3a3a44", limb: "#e8dcc0", cap: "#3a3a44" });
    const wk3 = new Char3D({ skin: "#f2cca8", hair: "#a0522d", bun: true, shirt: "#ffffff", vest: "#b04a3a", skirt: "#b04a3a", noTie: true, limb: "#b04a3a", shoes: "#2a1a1a" });
    const cast = [percy, wk1, wk2, wk3];
    for (const c of cast) { root.add(c.root); shadowAll(c.root); }
    const stud = makeStud(); root.add(stud.g);
    const held = makeStud(); root.add(held.g);
    const tyre = makeTyre(); root.add(tyre.g);
    const cat = makeCat(); root.add(cat.g);
    const drops = makeDrops(); root.add(drops.g);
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
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(24, 24), sh); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; root.add(floor);
    const key = new THREE.DirectionalLight("#fff4e6", 2.1); key.castShadow = true; key.shadow.mapSize.set(2048, 2048);
    const c = key.shadow.camera as THREE.OrthographicCamera; c.left = -5; c.right = 5; c.top = 6; c.bottom = -6; c.far = 40; key.shadow.bias = -0.0005; key.shadow.radius = 6;
    root.add(key, key.target);
    const fill = new THREE.DirectionalLight("#fff2e4", 1.2); root.add(fill, fill.target);
    const hemi = new THREE.HemisphereLight("#eef6ff", "#d8b890", 1.05); root.add(hemi);
    const glow = new THREE.PointLight("#ffd9a0", 0, 3, 2); root.add(glow); // headlamp spill onto faces at night
    return { root, percy, wk1, wk2, wk3, cast, stud, held, tyre, cat, drops, holds, floor, key, fill, hemi, glow };
  }, []);

  gl.toneMapping = THREE.NeutralToneMapping; gl.toneMappingExposure = 1.0; gl.setClearColor(0x000000, 0); gl.shadowMap.type = THREE.PCFSoftShadowMap;
  scene.background = null;
  const si = shotAt(f); const [, pid] = SHOTS[si]; const C = PLATES.cams[pid] as unknown as { loc: string; pos: V3; look: V3; fov: number }; const loc = C.loc;
  const cam = camera as THREE.PerspectiveCamera;
  cam.position.set(...C.pos); cam.lookAt(...C.look); cam.fov = (2 * Math.atan(OS * Math.tan((C.fov * Math.PI) / 360)) * 180) / Math.PI; cam.near = 0.02; cam.far = 300; cam.updateProjectionMatrix();
  const cp = new THREE.Vector3(...C.pos), lk = new THREE.Vector3(...C.look);
  S.key.position.set(lk.x + 3.0, lk.y + 2.6, lk.z + 0.6); S.key.target.position.copy(lk);
  S.fill.position.copy(cp).add(new THREE.Vector3(-0.4, 0.8, 0)); S.fill.target.position.copy(lk);
  S.key.color.set("#fff4e6"); S.fill.color.set("#fff2e4"); S.hemi.color.set("#eef6ff");
  S.key.intensity = 2.0; S.fill.intensity = 1.15; S.hemi.intensity = 1.0; S.glow.intensity = 0;
  if (loc === "road" || loc === "house") { S.key.position.set(lk.x - 3, lk.y + 4, lk.z - 3); S.key.intensity = 2.4; S.fill.intensity = 1.3; }
  const night = loc === "night" || pid === "B1";
  if (night) { S.key.color.set("#9fb8ff"); S.key.intensity = 1.1; S.fill.color.set("#ffd9a8"); S.fill.intensity = 1.0; S.hemi.color.set("#8aa0d0"); S.hemi.intensity = 0.45; }
  if (pid === "T1") { S.key.position.set(lk.x - 2, lk.y + 3, lk.z + 4); S.key.intensity = 1.6; S.hemi.intensity = 0.9; }
  for (const [k, g] of Object.entries(S.holds)) g.visible = k === loc;
  S.floor.visible = !(loc === "night" || loc === "town" || pid === "R1");
  for (const c of S.cast) c.root.visible = false;
  for (const o of [S.stud.g, S.held.g, S.tyre.g, S.cat.g, S.drops.g]) o.visible = false;

  const PT = talkAt("PERCY", f);
  const show = (c: Char3D, p: Pose, y = 0, seed = 1) => { c.root.visible = true; c.pose({ life: [f, seed], ...p }); c.root.position.y = y; c.root.updateWorldMatrix(true, true); };
  const hand = (c: Char3D, h: V3) => { const v = new THREE.Vector3(...h); c.body.localToWorld(v); return v; };
  const faceFrom = (ref: PlateId, x: number, z: number) => { const r = PLATES.cams[ref].pos as unknown as V3; return Math.atan2(r[0] - x, r[2] - z); };
  const lag = (n: number) => f - n;

  if (loc === "road") {
    // the hero stud at (0, 0, 0); glints sweep across its eyes; R1 second time (975..): a tyre rolls over it, the pad
    // squashes, rainwater squirts out of the base and the eyes come up clean and bright
    S.stud.g.visible = true; S.stud.g.position.set(0, 0, 0);
    const glint = f < 108 ? 0.4 + 1.6 * Math.max(0, Math.sin(f * 0.09)) ** 6 : 0.5;
    let squash = 0;
    if (f >= 975 && f < 1212) {
      const tx = kf(f, [[975, 2.6], [995, 2.6], [TYRE_F + 30, -0.0], [TYRE_F + 70, -2.8]]); // tyre centre x
      S.tyre.g.visible = true; S.tyre.g.position.set(tx, 0.33, 0); S.tyre.spin.rotation.z = -tx / 0.33;
      squash = Math.max(0, 1 - Math.abs(tx) / 0.2);
      const wet = f - (TYRE_F + 22);
      if (wet > 0 && wet < 26) { S.drops.g.visible = true; const t = wet / 30; S.drops.v.forEach(({ d, vx, vy, vz }) => d.position.set(vx * t, Math.max(0.005, 0.02 + vy * t - 4.9 * t * t), vz * t)); }
    }
    S.stud.padG.scale.y = 1 - 0.75 * squash; S.stud.padG.position.y = -0.012 * squash;
    const sh = f >= TYRE_F + 75 && f < 1212 ? 0.6 + 1.6 * Math.max(0, Math.sin((f - TYRE_F - 75) * 0.12)) ** 4 : glint;
    S.stud.eyeM.emissiveIntensity = sh; for (const gs of S.stud.glows) { gs.scale.setScalar(0.03 + 0.05 * sh); gs.material.opacity = Math.min(1, 0.25 + 0.4 * sh); }
  } else if (loc === "night") {
    // Percy at the wheel of the tourer (facing -z): peers into the fog, sees the cat's eyes, jerks the wheel
    S.glow.intensity = pid === "N2" ? 1.4 : 0; S.glow.position.set(0.0, 1.55, -2.1);
    const shock = f >= WHOA_F && f < 758; const lean = f < 466 ? 0.05 : f < 556 ? 0.16 : shock ? -0.08 : 0.1;
    const wheel = shock ? Math.sin((f - WHOA_F) * 0.5) * Math.exp(-(f - WHOA_F) / 14) * 0.12 : 0;
    const hR: V3 = [0.13 + wheel, 0.8 - wheel * 0.5, 0.3], hL: V3 = [-0.13 + wheel, 0.8 + wheel * 0.5, 0.3];
    show(S.percy, { x: 0.12, z: -1.03, yaw: Math.PI, lean: kf(lag(2), [[204, 0.05], [466, 0.05], [480, lean], [WHOA_F, lean], [WHOA_F + 6, -0.08]]),
      headYaw: f >= 600 && f < WHOA_F ? kf(lag(3), [[600, 0], [620, -0.32]]) : shock ? kf(lag(3), [[WHOA_F, -0.32], [WHOA_F + 8, 0.1]]) : 0,
      headPitch: 0.02, expr: shock ? (f < 718 ? "shock" : "grit") : f >= 556 ? "curious" : "nervous", talk: PT,
      bounce: shock && f < WHOA_F + 12 ? 0.03 * Math.exp(-(f - WHOA_F) / 3) : 0, handR: hR, handL: hL, blink: shock ? false : blinkAt(f, 3) }, 0.55, 1);
    // the cat on the fence post at the edge; its eyes catch the lamps at "two eyes"
    S.cat.g.visible = f >= 556; S.cat.g.position.set(-2.45, 1.045, -7.2); S.cat.g.rotation.y = Math.atan2(-0.55 - -2.45, -4.0 - -7.2) + 0.25;
    S.cat.head.rotation.y = f >= 1872 ? 0 : kf(f, [[556, -0.5], [600, 0.0]]); S.cat.head.rotation.z = Math.sin(f * 0.05) * 0.04;
    S.cat.eyeM.emissiveIntensity = f >= 1872 ? 3.2 : f < CAT_F ? 0.15 : kf(f, [[CAT_F, 0.15], [CAT_F + 6, 3.8], [640, 3.0]]);
    S.cat.tail.rotation.y = Math.sin(f * 0.08) * 0.25;
    for (const gs of S.cat.glows) { const k = S.cat.eyeM.emissiveIntensity; gs.scale.setScalar(k < 0.5 ? 0.001 : 0.03 + 0.03 * k); gs.material.opacity = Math.min(1, k / 3); }
    if (pid === "N4" || pid === "N1") S.cat.g.visible = pid === "N1" && f >= 556;
  } else if (loc === "shop") {
    if (f < 860) {
      // W1: at the bench, working the rubber pads; turns to us on "road:" holding a stud
      const turn = sstep((f - 846) / 14);
      const work = f < 846 ? Math.sin(f * 0.3) * 0.03 : 0;
      show(S.percy, { x: -0.3, z: -1.95, yaw: lerp(Math.PI, faceFrom("W1", -0.3, -1.95), turn), headPitch: kf(lag(3), [[810, 0.3], [846, 0.3], [858, 0.0]]),
        expr: f < 846 ? "curious" : "smile", handR: lerp3([0.16, 0.98 + work, 0.36], [0.12, 1.12, 0.36], turn), handL: lerp3([-0.18, 0.96 - work, 0.36], [-0.08, 1.1, 0.36], turn), blink: blinkAt(f, 3) }, 0, 1);
      if (turn > 0.3) { S.held.g.visible = true; const h = hand(S.percy, [0.02, 1.14, 0.38]); S.held.g.position.copy(h); S.held.g.rotation.set(0.5, S.percy.root.rotation.y, 0); S.held.g.scale.setScalar(1.15); }
    } else if (f < 975) {
      // W2: MCU, holds the stud up and tilts it so the glass eyes flash at us
      const to = faceFrom("W2", -0.35, -1.8);
      show(S.percy, { x: -0.35, z: -1.8, yaw: to, headPitch: kf(lag(3), [[860, 0.25], [905, 0.25], [920, 0.05]]), headTilt: 0.06,
        expr: f < 925 ? "curious" : "smile", handR: [0.1, 1.12, 0.38], handL: [-0.1, 1.1, 0.38], blink: blinkAt(f, 3) }, 0, 1);
      S.held.g.visible = true; const h = hand(S.percy, [0.0, 1.16, 0.42]); S.held.g.position.copy(h); S.held.g.scale.setScalar(1.15);
      S.held.g.rotation.set(kf(f, [[860, 0.9], [905, 0.6], [930, 0.15]]), S.percy.root.rotation.y + kf(f, [[860, 0.5], [935, 0.0]]), 0);
      { const k = 0.4 + 2.2 * Math.max(0, Math.sin((f - 890) * 0.1)) ** 6 * (f > 890 ? 1 : 0); S.held.eyeM.emissiveIntensity = k; for (const gs of S.held.glows) { gs.scale.setScalar(0.03 + 0.05 * k); gs.material.opacity = Math.min(1, 0.25 + 0.4 * k); } }
    } else {
      // W3: by the crates of unsold studs: hands on hips, then a sigh and a slow head shake on "Slow."
      const X = -1.75, Z = -0.95; const to = faceFrom("W3", X, Z);
      const shake = f >= 1296 ? Math.sin((f - 1296) * 0.4) * 0.22 * Math.exp(-(f - 1296) / 16) : 0;
      show(S.percy, { x: X, z: Z, yaw: to + 0.25, headYaw: shake, headPitch: kf(lag(3), [[1212, 0.0], [1268, 0.0], [1280, -0.12], [1296, 0.18]]),
        expr: f < 1268 ? "smile" : f < 1294 ? "curious" : "nervous", handR: kf3(lag(5), [[1212, [0.3, 0.9, 0.05]], [1294, [0.3, 0.9, 0.05]], [1306, [0.2, 0.8, 0.12]]]),
        handL: kf3(lag(5), [[1212, [-0.3, 0.9, 0.05]], [1294, [-0.3, 0.9, 0.05]], [1306, [-0.2, 0.8, 0.12]]]), blink: blinkAt(f, 3) }, 0, 1);
    }
  } else if (loc === "factory") {
    // three workers at the benches pressing pads into bases; Percy walks in front, delighted
    const press = (s: number) => Math.max(0, Math.sin(f * 0.35 + s)) * 0.06;
    show(S.wk1, { x: -2.4, z: -4.75, yaw: 0, headPitch: 0.35, expr: "smile", handR: [0.15, 0.97 - press(0), 0.4], handL: [-0.15, 0.97 - press(1.5), 0.4], blink: blinkAt(f, 21) }, 0, 21);
    show(S.wk2, { x: -0.3, z: -4.75, yaw: 0, headPitch: 0.35, expr: "curious", handR: [0.15, 0.97 - press(2.2), 0.4], handL: [-0.15, 0.97 - press(0.7), 0.4], blink: blinkAt(f, 22) }, 0, 22);
    show(S.wk3, { x: -1.3, z: -2.25, yaw: 0, headPitch: 0.35, expr: "smile", handR: [0.15, 0.97 - press(1.1), 0.4], handL: [-0.15, 0.97 - press(2.9), 0.4], blink: blinkAt(f, 23) }, 0, 23);
    const u = (f - 1424) / 50;
    show(S.percy, { x: lerp(1.2, 0.3, u), z: lerp(-0.3, 0.2, u), yaw: faceFrom("F1", 0.7, 0) - 0.6, walk: (f - 1424) / 16, expr: "smile", headYaw: 0.4,
      handR: [0.2, 0.88, 0.12], handL: [-0.2, 0.88, 0.12], blink: blinkAt(f, 3) }, 0, 1);
  } else if (loc === "house") {
    // beside the Rolls-Royce, proud: hands on the lapels, a little rise on his toes
    const X = 2.7, Z = 3.0; const to = faceFrom("H1", X, Z);
    const rise = f >= 1660 ? 0.02 * Math.max(0, Math.sin((f - 1660) * 0.25)) : 0;
    show(S.percy, { x: X, z: Z, yaw: to - 0.35, headYaw: f >= 1652 ? kf(lag(3), [[1652, 0.2], [1664, -0.55]]) : 0.2, headPitch: -0.04, expr: "smile",
      handR: [0.12, 1.12, 0.18], handL: [-0.12, 1.12, 0.18], bounce: rise, blink: blinkAt(f, 3) }, 0, 1);
  } else if (loc === "room") {
    // in the bare room: looks round the empty walls, shrugs, content
    const X = -0.35, Z = -1.55; const to = faceFrom("H2", X, Z);
    const shrug = f >= 1630 ? Math.sin(sstep((f - 1630) / 14) * Math.PI) : 0;
    show(S.percy, { x: X, z: Z, yaw: to - 0.1, headYaw: kf(lag(3), [[1578, 0.5], [1600, 0.5], [1612, -0.45], [1628, -0.45], [1638, 0.0]]), headPitch: 0.0,
      expr: "smile", handR: [0.28, 0.85 + shrug * 0.22, 0.2], handL: [-0.28, 0.85 + shrug * 0.22, 0.2], blink: blinkAt(f, 3) }, 0, 1);
  } else if (loc === "town" && pid === "T1") {
    // Percy at the wheel coming toward us along the rails (car in the plate at z -11, facing +z)
    show(S.percy, { x: 0.28, z: -10.97, yaw: 0, headPitch: 0.05, expr: "curious", handR: [0.14, 0.82, 0.4], handL: [-0.14, 0.82, 0.4], blink: blinkAt(f, 3) }, 0.55, 1);
  }
  return <primitive object={S.root} dispose={null} />;
};

export const ShawLayer: React.FC = () => (
  <AbsoluteFill>
    <ThreeCanvas width={1440} height={2560} shadows gl={{ alpha: true, antialias: true, premultipliedAlpha: false }} camera={{ fov: 50, near: 0.02, far: 300 }}>
      <Inner />
    </ThreeCanvas>
  </AbsoluteFill>
);
