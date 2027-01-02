// WQ02 "What if you fell into the Mariana Trench?" (owner 12-31 question format, 30.2 s loop) - CHARACTER LAYER (from WQ01 jupiter).
// Our recurring hero (a kid astronaut in a blue suit with a yellow bolt) falls the whole film, so nothing touches the
// plates: the layer has its own camera that follows him, and every 1-1.5 s he does something new (D4).
// Plates: shorts/jupiter/plates/plates.py (J1-J7); composite: shorts/jupiter/final/composite.py.
import React, { useMemo } from "react";
import * as THREE from "three";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import { Char3D, blinkAt, Pose, V3, Expr } from "./char3d";

export const FPS = 30;
export const TR_FRAMES = 906;
// [start frame, plate, camera dist, azimuth, elevation, frame-shift x, frame-shift y]
type Shot = [number, string, number, number, number, number, number];
export const SHOTS: Shot[] = [
  [0, "T1", 2.8, 0.25, 0.08, 0.0, 0.42],     // HOOK: hero close under the bright surface, sinking, bubbles (sharp)
  [76, "T1", 3.4, -0.5, 0.6, 0.0, 0.0],      // "200 m": flips head-down, kicks downward
  [120, "T2", 3.0, 0.5, -0.35, 0.0, 0.0],    // looks up: the light dying above
  [178, "T3", 3.6, 0.0, 0.3, 0.0, 0.0],      // "1 km, pitch black": darkness, panics, lamp clicks on
  [222, "T3", 2.5, -0.5, 0.1, 0.0, 0.22],    // close: scared eyes in his own lamp light
  [256, "T3", 3.2, 0.7, 0.2, 0.0, 0.0],      // "glowing fish": spins round, amazed
  [292, "T3", 2.6, -0.3, -0.1, 0.0, 0.0],    // reaches for a spark, giggles
  [322, "T4", 3.4, 0.35, 0.1, 0.0, 0.0],     // the anglerfish looms behind him
  [366, "T4", 2.6, -0.4, 0.05, 0.0, 0.2],   // he turns, sees it: SHOCK, swims away
  [407, "T5", 3.6, 0.2, 0.5, 0.0, 0.0],      // "keep sinking": dives down the trench walls
  [447, "T5", 2.5, -0.4, 0.1, 0.0, 0.22],    // "freezing": shivers, ice on him
  [497, "T6", 3.4, 0.3, 0.45, 0.0, 0.0],     // "the bottom": settles down, sediment puff
  [548, "T6", 3.0, -0.5, 0.15, 0.0, 0.0],    // "11 km down": looks around, bounces
  [600, "T6", 2.8, 0.0, 0.2, 0.0, 0.0],      // "pressure... 1000 times": squashed flat
  [650, "T6", 2.5, 0.5, 0.05, 0.0, 0.2],    // pops back, gasps
  [684, "T6", 2.7, -0.2, 0.1, 0.0, 0.2],    // "craziest part?": finger up, curious
  [728, "T7", 9.0, 0.0, 0.0, 0.0, 0.0],      // "drop Mount Everest in here": tiny beside the mountain
  [790, "T7", 2.6, 0.4, -0.2, 0.0, 0.0],     // points up: "still over a mile underwater!"
  [836, "T7", 3.2, -0.4, -0.3, 0.0, 0.0],    // swims up, waves, pumps fists
  [870, "T1", 2.8, 0.25, 0.08, 0.0, 0.42],   // loop tail -> frame 0
];
export const shotAt = (f: number) => { let i = 0; while (i + 1 < SHOTS.length && SHOTS[i + 1][0] <= f) i++; return i; };
const sstep = (x: number) => { const u = Math.max(0, Math.min(1, x)); return u * u * (3 - 2 * u); };
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const hash = (k: number) => { const s = Math.sin(k * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
const std = (c: string, r = 0.6, m = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m });
let GLOWTEX: THREE.Texture | null = null;
function glowTex() {
  if (!GLOWTEX) { const c = document.createElement("canvas"); c.width = c.height = 128; const g = c.getContext("2d")!;
    const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, "rgba(255,255,255,1)"); r.addColorStop(0.25, "rgba(255,255,255,0.5)"); r.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = r; g.fillRect(0, 0, 128, 128); GLOWTEX = new THREE.CanvasTexture(c); }
  return GLOWTEX;
}
const sprite = (color: string) => new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color, blending: THREE.NormalBlending, depthWrite: false, transparent: true }));
const op = (o: THREE.Sprite | THREE.Mesh, v: number) => { ((o as THREE.Mesh).material as THREE.Material).opacity = v; };

/** the 1995 Galileo probe, our simplified drawing: a cone heat shield + capsule + parachute */
function probe() {
  const g = new THREE.Group(); const body = new THREE.Group(); g.add(body);
  const sh = new THREE.Mesh(new THREE.ConeGeometry(0.5, 0.36, 40, 1, true), std("#8a5a2a", 0.7)); sh.rotation.x = Math.PI; sh.position.y = -0.18; (sh.material as THREE.Material).side = THREE.DoubleSide; body.add(sh);
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.42, 0.32, 32), std("#d8dde6", 0.35, 0.7)); cap.position.y = 0.12; body.add(cap);
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.33, 0.05, 32), std("#e6b23a", 0.3, 0.8)); band.position.y = 0.2; body.add(band);
  const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.3, 8), std("#30343c", 0.4, 0.6)); ant.position.y = 0.42; body.add(ant);
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.04, 12, 10), new THREE.MeshBasicMaterial({ color: "#59ff7a" })); lamp.position.y = 0.58; body.add(lamp);
  const lg = sprite("#59ff7a"); lg.position.y = 0.58; lg.scale.setScalar(0.35); body.add(lg);
  const hot = sprite("#ff5a18"); hot.position.y = 0.0; hot.scale.setScalar(1.8); body.add(hot);
  const chute = new THREE.Mesh(new THREE.SphereGeometry(1.0, 32, 12, 0, Math.PI * 2, 0, 1.2), std("#ff7a1a", 0.8)); (chute.material as THREE.Material).side = THREE.DoubleSide; chute.position.y = 1.6; chute.scale.set(1, 0.6, 1); g.add(chute);
  const stripe = new THREE.Mesh(new THREE.SphereGeometry(1.01, 32, 4, 0, Math.PI * 2, 0.5, 0.25), std("#ffffff", 0.8)); stripe.position.copy(chute.position); stripe.scale.copy(chute.scale); (stripe.material as THREE.Material).side = THREE.DoubleSide; g.add(stripe);
  const lines: THREE.Mesh[] = []; for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2; const p0 = new THREE.Vector3(0, 0.3, 0), p1 = new THREE.Vector3(Math.cos(a) * 0.93, 1.6 + 0.6 * Math.cos(1.2) * 0.0 + 0.2, Math.sin(a) * 0.93);
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 1, 4), std("#f0f0f0", 0.6)); const d = p1.clone().sub(p0); m.position.copy(p0).addScaledVector(d, 0.5); m.scale.y = d.length(); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); g.add(m); lines.push(m); }
  return { g, body, lamp, lg, hot, chute: [chute, stripe, ...lines] as THREE.Object3D[], mats: [sh.material, cap.material] as THREE.MeshStandardMaterial[] };
}
/** a yellow lightning bolt badge (the channel's mark) for the chest */
function boltBadge() { const c = document.createElement("canvas"); c.width = c.height = 128; const x = c.getContext("2d")!; x.fillStyle = "#ffd21a"; x.strokeStyle = "#7a4a00"; x.lineWidth = 6;
  x.beginPath(); x.moveTo(74, 8); x.lineTo(30, 70); x.lineTo(60, 70); x.lineTo(46, 120); x.lineTo(98, 50); x.lineTo(66, 50); x.lineTo(84, 8); x.closePath(); x.fill(); x.stroke();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return new THREE.Mesh(new THREE.PlaneGeometry(0.17, 0.17), new THREE.MeshBasicMaterial({ map: t, transparent: true })); }

const Inner: React.FC = () => {
  const f = useCurrentFrame(); const { camera, scene, gl } = useThree();
  const S = useMemo(() => {
    const root = new THREE.Group();
    const hero = new Char3D({ skin: "#fdf3ec", hair: "#6a3518", hairStyle: "side", shirt: "#1e7cff", vest: "#1e7cff", noTie: true, pants: "#1e7cff", shoes: "#f4f4f8", limb: "#1660d8" });
    const pivot = new THREE.Group(); pivot.add(hero.root); root.add(pivot);
    // helmet bubble + rim + backpack + badge
    const glass = new THREE.Mesh(new THREE.SphereGeometry(0.36, 48, 32), new THREE.MeshPhysicalMaterial({ color: "#dff4ff", roughness: 0.02, transmission: 0.0, transparent: true, opacity: 0.16, clearcoat: 1, depthWrite: false }));
    glass.position.y = 0.22; glass.renderOrder = 5; hero.head.add(glass);
    const shine = sprite("#ffffff"); shine.position.set(-0.25, 0.26, 0.27); shine.scale.set(0.07, 0.13, 1); op(shine, 0.45); hero.head.add(shine);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.03, 12, 40), std("#ffd21a", 0.3, 0.6)); rim.rotation.x = Math.PI / 2; rim.position.y = 0.56 + 0.0; hero.body.add(rim); rim.position.y = 1.08;
    const pack = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.42, 0.16), std("#f2f4f8", 0.45)); pack.position.set(0, 0.86, -0.22); hero.body.add(pack);
    for (const s of [-1, 1]) { const t = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.36, 16), std("#ff8a1a", 0.35, 0.4)); t.position.set(s * 0.1, 0.86, -0.32); hero.body.add(t); }
    const badge = boltBadge(); badge.position.set(0.0, 0.86, 0.2); hero.body.add(badge);
    hero.root.traverse((o) => { o.frustumCulled = false; });
    const heat = sprite("#ff6a1a"); root.add(heat);
    const lampG = sprite("#fff6c8"); root.add(lampG); const lampL = new THREE.SpotLight("#fff2c0", 0, 8, 0.5, 0.6); root.add(lampL, lampL.target);
    const lampM = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.06, 20), std("#ffd21a", 0.3, 0.6)); lampM.rotation.x = Math.PI / 2; lampM.position.set(0, 0.42, 0.29); hero.head.add(lampM);
    const bubbles = Array.from({ length: 36 }, () => { const m = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), new THREE.MeshPhysicalMaterial({ color: "#e8f8ff", roughness: 0.02, transparent: true, opacity: 0.5, clearcoat: 1, emissive: "#8fdcff", emissiveIntensity: 0.25, depthWrite: false })); root.add(m); return m; });
    const pr = probe(); root.add(pr.g);
    // particles
    const streak = Array.from({ length: 70 }, () => { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.008, 1), new THREE.MeshBasicMaterial({ color: "#fff6e0", transparent: true, depthWrite: false, side: THREE.DoubleSide })); root.add(m); return m; });
    const ice = Array.from({ length: 90 }, () => { const m = new THREE.Mesh(new THREE.OctahedronGeometry(1, 0), new THREE.MeshStandardMaterial({ color: "#eaf6ff", roughness: 0.1, metalness: 0.2, emissive: "#9fd8ff", emissiveIntensity: 0.4 })); root.add(m); return m; });
    const puff = Array.from({ length: 30 }, () => { const s = sprite("#fff2e0"); root.add(s); return s; });
    const sweat = Array.from({ length: 8 }, () => { const m = new THREE.Mesh(new THREE.SphereGeometry(0.03, 12, 10), new THREE.MeshPhysicalMaterial({ color: "#bfe8ff", roughness: 0.05, transparent: true, opacity: 0.85 })); m.scale.set(1, 1.5, 1); root.add(m); return m; });
    const drops = Array.from({ length: 40 }, () => { const m = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10), new THREE.MeshStandardMaterial({ color: "#e8eeff", roughness: 0.15, metalness: 0.35, emissive: "#6a8cff", emissiveIntensity: 0.35 })); root.add(m); return m; });
    const key = new THREE.DirectionalLight("#ffffff", 2.6); root.add(key, key.target);
    const rimL = new THREE.DirectionalLight("#ff9a50", 1.6); root.add(rimL, rimL.target);
    const fill = new THREE.DirectionalLight("#bcd0ff", 0.8); root.add(fill, fill.target);
    const hemi = new THREE.HemisphereLight("#d8f4ff", "#0a2a50", 0.7); root.add(hemi);
    const pm = new THREE.PMREMGenerator(gl); const es = new THREE.Scene(); es.background = new THREE.Color("#1a3050"); const l1 = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 8), new THREE.MeshBasicMaterial({ color: "#fff0d0" })); l1.position.set(3, 2, 2); es.add(l1); const l2 = l1.clone(); l2.material = new THREE.MeshBasicMaterial({ color: "#40c8ff" }); l2.position.set(-3, -3, -2); es.add(l2);
    const env = pm.fromScene(es, 0.04).texture;
    return { root, hero, pivot, heat, lampG, lampL, lampM, bubbles, pr, streak, ice, puff, sweat, drops, key, rimL, fill, hemi, env };
  }, [gl]);
  gl.toneMapping = THREE.NeutralToneMapping; gl.toneMappingExposure = 1.0; gl.setClearColor(0x000000, 0); scene.background = null; scene.environment = S.env;
  const si = shotAt(f); const [f0, pid, dist, az, el, sx, sy] = SHOTS[si]; const f1 = si + 1 < SHOTS.length ? SHOTS[si + 1][0] : TR_FRAMES; const u = f - f0, U = (f - f0) / (f1 - f0);
  // ---------------- hero motion (world): he falls along -y; the camera falls with him, so we keep him near the origin
  const H = new THREE.Vector3(0, 0, 0); const P = S.pivot; P.rotation.set(0, 0, 0); P.scale.set(1, 1, 1);
  const c = S.hero; const sn = (k: number, ph = 0) => Math.sin(f * k + ph);
  let pose: Pose = {}; let expr: Expr = "shock"; let blink = false; let heat = 0; let streaks = 0; let streakCol = "#fff6e0"; let iceAmt = 0; let wind = 0; let sweat = 0; let steam = 0; let metal = 0;
  const flail = (k = 0.5, amp = 1): Pose => ({ handL: [-0.42 - 0.05 * amp, 1.05 + 0.25 * amp * sn(k), 0.1 + 0.12 * sn(k * 0.7, 1)], handR: [0.42 + 0.05 * amp, 1.05 + 0.25 * amp * sn(k, 2), 0.1 + 0.12 * sn(k * 0.7, 3)],
    footL: [-0.14, 0.12 + 0.12 * amp * Math.max(0, sn(k * 0.9)), 0.15 * sn(k * 0.9)], footR: [0.14, 0.12 + 0.12 * amp * Math.max(0, sn(k * 0.9, Math.PI)), -0.15 * sn(k * 0.9)] });
  const ht = f >= 870 ? f - 906 : f; // loop: the tail runs into frame 0
  let lamp = 0; let bub = 1; let sed = 0;
  if (si === 0 || si === 19) {
    // HOOK: sinking under the bright surface, sees the deep below, arms windmill; sharp from frame 0
    const t = ht + 40; const k = sstep((t - 30) / 20);
    pose = { ...flail(0.42, 0.6 + 0.6 * k), headPitch: 0.12, lean: 0.12, gaze: [0, 1] }; expr = t < 40 ? "curious" : "shock"; P.rotation.set(0.15 * sn(0.07), 0.2 * sn(0.05), 0.08 * sn(0.11)); H.y = 0.05 * sn(0.2);
  } else if (si === 1) {
    // flips head-down and kicks toward the deep
    const k = sstep(u / 14); P.rotation.set(0, 0, Math.PI * 0.9 * k); pose = { handL: [-0.16, 1.7, 0.12], handR: [0.16, 1.7, 0.12], footL: [-0.1, 0.1 + 0.14 * Math.abs(sn(0.6)), -0.05], footR: [0.1, 0.1 + 0.14 * Math.abs(sn(0.6, 1.5)), -0.05], headPitch: -0.2, gaze: [0, -1] };
    expr = u < 20 ? "shock" : "grit"; streaks = 0.8; streakCol = "#bfe8ff"; H.x = 0.05 * sn(1.1) * k;
  } else if (si === 2) {
    // looks UP at the light fading, swimming in place
    P.rotation.set(-0.35 + 0.1 * sn(0.2), 0.3 * sn(0.05), 0.08 * sn(0.2)); pose = { handL: [-0.5, 1.0 + 0.15 * sn(0.5), 0.15], handR: [0.5, 1.0 + 0.15 * sn(0.5, 2), 0.15], footL: [-0.12, 0.15 + 0.1 * Math.max(0, sn(0.6)), 0.1], footR: [0.12, 0.15 + 0.1 * Math.max(0, sn(0.6, 3)), 0.1], headPitch: -0.3, gaze: [0, 1] };
    expr = u < 28 ? "curious" : "nervous"; streaks = 0.3; streakCol = "#9fd0ff";
  } else if (si === 3) {
    // PITCH BLACK: flails, then clicks the helmet lamp on
    const on = u > 22; lamp = on ? 1 : (u > 18 && u % 4 < 2 ? 0.6 : 0); P.rotation.set(0.2 * sn(0.3), 0.5 * sn(0.1), 0.15 * sn(0.27));
    pose = on ? { handR: [0.22, 1.62, 0.2], handL: [-0.4, 1.0, 0.15], footL: [-0.1, 0.12 + 0.1 * Math.abs(sn(0.5)), 0.1], footR: [0.1, 0.18, 0.0], gaze: [0.4, 0] } : { ...flail(0.9, 1.2) }; expr = on ? "curious" : "shock";
  } else if (si === 4) {
    // close: scared eyes darting in his own lamp light
    lamp = 1; P.rotation.set(0.08, 0.2 * sn(0.12), 0.05 * sn(0.4)); pose = { handL: [-0.2, 1.38 + 0.03 * sn(0.8), 0.12], handR: [0.2, 1.38 - 0.03 * sn(0.8), 0.12], footL: [-0.1, 0.12 + 0.1 * Math.abs(sn(0.6)), 0.1], footR: [0.1, 0.16, 0.0], headYaw: 0.5 * Math.sign(sn(0.18)), gaze: [Math.sign(sn(0.18)), 0] };
    expr = "nervous"; sweat = 0.5;
  } else if (si === 5) {
    // glowing fish everywhere: spins round with arms out, amazed
    lamp = 1; P.rotation.set(0.1, u * 0.12, 0.1 * sn(0.2)); pose = { handL: [-0.6, 1.25, 0.05], handR: [0.6, 1.25, 0.05], footL: [-0.2, 0.1 + 0.1 * Math.abs(sn(0.6)), 0.05], footR: [0.2, 0.12, 0.05], headPitch: -0.1 }; expr = "smile";
  } else if (si === 6) {
    // reaches for a spark, it darts away, he giggles
    lamp = 1; P.rotation.set(0.15, -0.5 + 0.2 * sn(0.1), 0.1 * sn(0.3)); H.x = 0.15 * sn(0.15); pose = { handR: [0.5 + 0.1 * sn(0.5), 1.35 + 0.15 * sn(0.35), 0.35], handL: [-0.35, 1.0, 0.15], footL: [-0.12, 0.15 + 0.12 * Math.abs(sn(0.5)), 0.1], footR: [0.12, 0.18, 0.0], headYaw: 0.4, gaze: [0.8, 0.2] };
    expr = u < 16 ? "curious" : "smile";
  } else if (si === 7) {
    // the anglerfish looms behind; he doesn't see it, paddles along humming
    lamp = 1; P.rotation.set(0.1 * sn(0.2), 0.4 + 0.1 * sn(0.1), 0.08 * sn(0.2)); H.x = -0.35; pose = { handL: [-0.48, 0.92 + 0.12 * sn(0.5), 0.2], handR: [0.48, 0.92 + 0.12 * sn(0.5, 2), 0.2], footL: [-0.12, 0.15 + 0.1 * Math.max(0, sn(0.6)), 0.12], footR: [0.12, 0.15 + 0.1 * Math.max(0, sn(0.6, 3)), 0.12] };
    expr = "smile";
  } else if (si === 8) {
    // turns, SEES IT: jumps back, then swims for his life
    lamp = 1; const k = sstep(u / 8); P.rotation.set(-0.2 * k, -0.6 * k, 0.1 * sn(0.5)); H.x = -0.15 - 0.5 * sstep((u - 14) / 24); H.y = 0.15 * k;
    pose = u < 14 ? { handL: [-0.45, 1.5, 0.2], handR: [0.45, 1.5, 0.2], footL: [-0.2, 0.3, 0.2], footR: [0.2, 0.25, 0.1], headYaw: 0.7, gaze: [1, 0] } : { ...flail(1.1, 1.3), headYaw: 0.5, gaze: [1, 0] }; expr = "shock"; sweat = 1;
  } else if (si === 9) {
    // dives down between the trench walls
    lamp = 1; const k = sstep(u / 10); P.rotation.set(0, 0, Math.PI * 0.85 * k); pose = { handL: [-0.16, 1.7, 0.12], handR: [0.16, 1.7, 0.12], footL: [-0.1, 0.1 + 0.15 * Math.abs(sn(0.7)), -0.05], footR: [0.1, 0.1 + 0.15 * Math.abs(sn(0.7, 1.5)), -0.05], headPitch: -0.2 };
    expr = "grit"; streaks = 1; streakCol = "#a8d8ff"; H.x = 0.1 * sn(0.2);
  } else if (si === 10) {
    // FREEZING: hugs himself, teeth chatter, ice crystals
    lamp = 1; const j = 0.012 * sn(3.1); H.x = j; pose = { handL: [0.16, 0.95, 0.2], handR: [-0.16, 0.92, 0.22], footL: [-0.06, 0.16, 0.1], footR: [0.06, 0.2, 0.06], headPitch: 0.1, headTilt: 0.08 * sn(2.7), gaze: [0.5 * Math.sign(sn(0.3)), 0] }; expr = "nervous"; iceAmt = 0.7; P.rotation.set(0.1, 0.15 * sn(0.2), 0.04 * sn(2.9));
  } else if (si === 11) {
    // THE BOTTOM: drops in feet-first, lands, sediment puff, knees bend
    lamp = 1; const land = 24; const d = u < land ? 1 - sstep(u / land) : 0; H.y = 0.9 * d - (u >= land ? 0.06 * Math.exp(-(u - land) / 5) * Math.abs(Math.sin((u - land) * 0.6)) : 0);
    const sq = u >= land ? Math.exp(-(u - land) / 6) * 0.25 : 0; P.scale.set(1 + sq, 1 - sq, 1 + sq);
    pose = u < land ? { ...flail(0.7, 0.8) } : { handL: [-0.45, 1.1, 0.1], handR: [0.45, 1.1, 0.1], footL: [-0.16, 0.08, 0.05], footR: [0.16, 0.08, 0.05], bounce: -0.05 * sq }; expr = u < land ? "shock" : "curious"; sed = u >= land ? 1 : 0;
  } else if (si === 12) {
    // 11 km down: walks a few steps, looks around, bounces on the floor
    lamp = 1; P.rotation.set(0, 0.6 * sn(0.05), 0); H.y = 0.08 * Math.abs(sn(0.3)); pose = { walk: f / 7, lean: 0.1, headYaw: 0.5 * sn(0.08), gaze: [sn(0.08), 0] }; expr = "curious"; sed = 0.5;
  } else if (si === 13) {
    // PRESSURE: squashed flat, arms pushing up against nothing
    lamp = 1; const sq = sstep(u / 14); P.scale.set(1 + 0.42 * sq, 1 - 0.45 * sq + 0.03 * sn(1.5), 1 + 0.42 * sq);
    pose = { handL: [-0.3, 1.5 - 0.3 * sq, 0.1], handR: [0.3, 1.5 - 0.3 * sq, 0.1], footL: [-0.22, 0.05, 0.05], footR: [0.22, 0.05, 0.05], headPitch: 0.05 }; expr = "grit"; sweat = 1;
  } else if (si === 14) {
    // pops back like a spring, gasps
    lamp = 1; const pop = Math.exp(-u / 8) * Math.sin(u * 0.8); P.scale.set(1 - 0.18 * pop, 1 + 0.3 * pop, 1 - 0.18 * pop); H.y = 0.2 * Math.exp(-u / 10);
    pose = { handL: [-0.3, 1.0, 0.25], handR: [0.3, 1.0, 0.25], footL: [-0.12, 0.12 + 0.1 * Math.abs(sn(0.6)), 0.1], footR: [0.12, 0.14, 0.0], headTilt: 0.1 * sn(0.4) }; expr = "shock";
  } else if (si === 15) {
    // "but the craziest part?": finger up, leans in to camera
    lamp = 1; const k = sstep(u / 10); P.rotation.set(0.1 * k, 0.15 * sn(0.1), 0.04 * sn(0.2)); pose = { handR: [0.22, 1.5 + 0.03 * sn(0.6), 0.28], handL: [-0.35, 0.95, 0.1], lean: 0.15 * k, footL: [-0.1, 0.12 + 0.1 * Math.abs(sn(0.5)), 0.1], footR: [0.1, 0.14, 0.0], headTilt: 0.15 * sn(0.15) };
    expr = "curious";
  } else if (si === 16) {
    // tiny beside Everest: swims up along it, flailing
    P.rotation.set(0.3 * sn(0.1), 0.5 * sn(0.05), 0.2 * sn(0.2)); pose = { ...flail(0.8, 1.2) }; expr = "shock"; H.y = 0.5 * U;
  } else if (si === 17) {
    // points UP at the peak: still a mile under!
    const k = sstep(u / 8); P.rotation.set(-0.15, 0.2 * sn(0.1), 0.05 * sn(0.3)); pose = { handR: [0.25, lerp(1.2, 1.85, k), 0.15], handL: [-0.4, 1.0, 0.15], headPitch: -0.25, footL: [-0.12, 0.15 + 0.12 * Math.abs(sn(0.6)), 0.1], footR: [0.12, 0.18, 0.0], gaze: [0, 1] };
    expr = u < 14 ? "shock" : "smile";
  } else if (si === 18) {
    // kicks up toward the surface, pumping fists
    P.rotation.set(-0.1, 0.3 * sn(0.08), 0.08 * sn(0.3)); H.y = 0.3 * U; pose = { handL: [-0.35, 1.5 + 0.15 * sn(0.7), 0.15], handR: [0.35, 1.5 + 0.15 * sn(0.7, Math.PI), 0.15], footL: [-0.12, 0.1 + 0.15 * Math.abs(sn(0.6)), 0.05], footR: [0.12, 0.1 + 0.15 * Math.abs(sn(0.6, 1.5)), 0.05] };
    expr = "smile"; streaks = 0.4; streakCol = "#cfeeff";
  }
  if (!["shock", "grit"].includes(expr)) blink = blinkAt(f, 3);
  c.pose({ life: [f, 2], ...pose, expr, blink }); c.root.position.set(0, -0.86, 0); c.root.rotation.y = 0;
  P.position.copy(H); P.updateMatrixWorld(true);
  // ---------------- camera: orbit around the hero; frames 0-20 locked steady (rule 19)
  const cam = camera as THREE.PerspectiveCamera; const drift = si === 0 && f < 21 ? 0 : 1;
  const A = az + drift * 0.18 * (U - 0.5) * (si % 2 ? 1 : -1), E = el + drift * 0.06 * Math.sin(U * 3);
  const D = dist * (1 - 0.1 * U * drift);
  const tgt = new THREE.Vector3(sx, sy + (si === 11 ? -0.5 * sstep(u / 30) : 0), 0).add(si === 5 || si === 6 ? new THREE.Vector3(H.x * 0.6, 0, 0) : new THREE.Vector3(H.x * 0.3, H.y * 0.6, 0));
  cam.position.set(tgt.x + D * Math.sin(A) * Math.cos(E), tgt.y + D * Math.sin(E), tgt.z + D * Math.cos(A) * Math.cos(E));
  cam.up.set(0, 1, 0); cam.lookAt(tgt); cam.fov = 46; cam.near = 0.05; cam.far = 200; cam.updateProjectionMatrix(); cam.updateMatrixWorld(true);
  const cp = cam.position.clone(); const dir = tgt.clone().sub(cp).normalize(); const right = new THREE.Vector3().crossVectors(dir, new THREE.Vector3(0, 1, 0)).normalize(); const upv = new THREE.Vector3().crossVectors(right, dir);
  // ---------------- lights per place
  const L: Record<string, [string, string, number, number]> = { T1: ["#f0fbff", "#5ad8ff", 2.8, 1.6], T2: ["#d8f0ff", "#3a9cff", 2.6, 1.6], T3: ["#cfe4ff", "#28e0ff", 2.1, 2.0], T4: ["#cfe4ff", "#40ffe0", 2.1, 2.2],
    T5: ["#d8ecff", "#4a90ff", 2.3, 2.0], T6: ["#e8f2ff", "#5aa0ff", 2.4, 1.8], T7: ["#eaf8ff", "#4ac0ff", 2.6, 1.6] };
  const [kc, rc, ki, ri] = L[pid]; S.key.color.set(kc); S.key.intensity = ki; S.key.position.copy(cp).add(right.clone().multiplyScalar(3)).add(new THREE.Vector3(0, 3, 0)); S.key.target.position.copy(H);
  S.rimL.color.set(rc); S.rimL.intensity = ri; S.rimL.position.copy(H).add(dir.clone().multiplyScalar(4)).add(new THREE.Vector3(-2, -2, 0)); S.rimL.target.position.copy(H);
  S.fill.position.copy(cp).add(right.clone().multiplyScalar(-2)); S.fill.target.position.copy(H); S.fill.intensity = 0.9; S.hemi.intensity = 0.7;
  // ---------------- effects
  const hb = new THREE.Vector3(0, -0.7, 0).applyQuaternion(P.quaternion).add(H); // below his feet / ahead of a dive
  S.heat.visible = heat > 0.01; S.heat.position.copy(si === 1 || si === 2 ? new THREE.Vector3(0, -0.95, 0).applyQuaternion(P.quaternion).multiplyScalar(-1).add(H) : H); S.heat.scale.setScalar(1.4 + 0.6 * heat + 0.1 * sn(1.3)); op(S.heat, 0.55 * heat);
  S.streak.forEach((m, k) => { const on = k / 70 < streaks; m.visible = on; if (!on) return; const d = 1.0 + 6 * hash(k * 3.1); const hh = d * 0.45; const ph = (hash(k * 1.7) + f * (0.04 + 0.03 * hash(k))) % 1;
    m.position.copy(cp).addScaledVector(dir, d).addScaledVector(right, (hash(k * 5.3) * 2 - 1) * hh * 0.6).addScaledVector(upv, hh * (2 * ph - 1) * 1.4); m.scale.set(1, 0.8 + 1.6 * hash(k * 2.2), 1); m.quaternion.copy(cam.quaternion); (m.material as THREE.MeshBasicMaterial).color.set(streakCol); op(m, 0.3 * Math.sin(ph * Math.PI)); });
  S.ice.forEach((m, k) => { const on = k / 90 < iceAmt; m.visible = on; if (!on) return; const t = u; const a = hash(k) * Math.PI * 2, r = 0.3 + t * (0.02 + 0.03 * hash(k * 2)); m.position.set(H.x + Math.cos(a) * r, H.y + 0.2 + (hash(k * 4) - 0.5) * 2.2 + t * 0.03, H.z + Math.sin(a) * r * 0.7); m.scale.setScalar(0.02 + 0.03 * hash(k * 7)); m.rotation.set(f * 0.2 + k, f * 0.13, k); });
  S.puff.forEach((s, k) => { const isWind = wind > 0 && k < 24, isSteam = steam > 0 && k >= 12; s.visible = isWind || isSteam || (iceAmt > 0 && k < 10); if (!s.visible) return;
    if (isSteam) { const ph = ((f * 0.03 + hash(k)) % 1); s.position.set(H.x + (hash(k * 3) - 0.5) * 0.8, H.y + 0.4 + ph * 1.4, H.z + (hash(k * 5) - 0.5) * 0.4); s.scale.setScalar(0.3 + 0.7 * ph); (s.material as THREE.SpriteMaterial).color.set("#ffe8d8"); op(s, 0.45 * (1 - ph)); return; }
    if (isWind) { const ph = ((f * 0.05 * wind + hash(k)) % 1); s.position.copy(cp).addScaledVector(dir, 1.5 + 5 * hash(k * 2)).addScaledVector(right, (ph * 2 - 1) * 4).addScaledVector(upv, (hash(k * 9) - 0.5) * 5); s.scale.set(2.4, 0.35, 1); (s.material as THREE.SpriteMaterial).color.set("#fff4e8"); op(s, 0.5 * Math.sin(ph * Math.PI)); return; }
    const ph = ((u * 0.04 + hash(k)) % 1); s.position.set(H.x + (hash(k * 3) - 0.5) * 3, H.y + 1.5 - ph * 3.5, H.z - 0.5 + (hash(k * 5) - 0.5)); s.scale.setScalar(1.2 + hash(k)); (s.material as THREE.SpriteMaterial).color.set("#fffaf0"); op(s, 0.5 * Math.sin(ph * Math.PI)); });
  S.sweat.forEach((m, k) => { m.visible = sweat > 0 && k / 8 < sweat; if (!m.visible) return; const ph = ((f * 0.05 + k / 8) % 1); const side = k % 2 ? 1 : -1;
    const hp = new THREE.Vector3(side * (0.26 + 0.25 * ph), 1.32 + 0.12 * Math.sin(ph * Math.PI) - 0.3 * ph * ph, 0.08).applyMatrix4(c.root.matrixWorld); m.position.copy(hp); op(m, 0.9 * (1 - ph)); });
  S.drops.forEach((m, k) => { m.visible = metal > 0.01 && (si === 12 || k < 14); if (!m.visible) return; const t = si === 12 ? Math.max(0, u - 34) : (f * 0.6 + k * 7) % 40; const a = hash(k) * Math.PI * 2, sp = 0.03 + 0.03 * hash(k * 3);
    m.position.set(H.x + Math.cos(a) * sp * t, H.y - 0.6 + 0.09 * t - 0.0035 * t * t, H.z + Math.sin(a) * sp * t * 0.6); m.scale.setScalar((0.02 + 0.04 * hash(k * 5)) * metal); });
  // helmet lamp + bubbles + sediment
  { const lp = new THREE.Vector3(0, 0.42, 0.34).applyMatrix4(c.head.matrixWorld); const fw = new THREE.Vector3(0, 0.3, 1.5).applyMatrix4(c.head.matrixWorld);
    S.lampG.visible = lamp > 0; S.lampG.position.copy(lp); S.lampG.scale.setScalar(0.35 + 0.05 * sn(0.9)); op(S.lampG, 0.9 * lamp);
    S.lampL.intensity = 6 * lamp; S.lampL.position.copy(lp); S.lampL.target.position.copy(fw);
    S.lampM.visible = lamp > 0; const mm = S.lampM.material as THREE.MeshStandardMaterial; mm.emissive = new THREE.Color("#fff2a0"); mm.emissiveIntensity = 1.5 * lamp; }
  S.bubbles.forEach((m, k) => { m.visible = bub > 0; const ph = ((f * (0.012 + 0.01 * hash(k * 3)) + hash(k)) % 1); const hp = new THREE.Vector3(0.0, 1.45, 0.2).applyMatrix4(c.root.matrixWorld);
    m.position.set(hp.x + (hash(k * 5) - 0.5) * 0.5 + 0.05 * Math.sin(f * 0.2 + k), hp.y + ph * 2.6, hp.z + (hash(k * 7) - 0.5) * 0.4); m.scale.setScalar((0.015 + 0.03 * hash(k * 2)) * (0.6 + ph)); op(m, 0.55 * (1 - ph)); });
  if (sed > 0) S.puff.forEach((s2, k) => { s2.visible = k < 16; if (!s2.visible) return; const t = Math.max(0, u - (si === 11 ? 24 : 0)); const a2 = hash(k) * Math.PI * 2, r2 = 0.2 + t * 0.02 * (0.5 + hash(k * 3));
    s2.position.set(H.x + Math.cos(a2) * r2, H.y - 0.82 + 0.15 * hash(k * 4) + t * 0.004, H.z + Math.sin(a2) * r2 * 0.6); s2.scale.setScalar(0.4 + t * 0.02); (s2.material as THREE.SpriteMaterial).color.set("#cdbfa8"); op(s2, 0.5 * sed * Math.exp(-t / 50)); });
  // the probe
  const showProbe = false; S.pr.g.visible = showProbe;
  if (showProbe) { const ps = si <= 8 ? 1 : 0; const t = f - 326; const PX = new THREE.Vector3(si === 8 ? 0.6 : si === 10 ? 0.55 : si === 9 ? 0.35 : 0.5, si === 7 ? lerp(2.4, 0.2, sstep(u / 40)) : (si >= 9 ? 0.55 : 0.2) + 0.1 * sn(0.1), -0.5);
    S.pr.g.position.copy(PX); S.pr.g.scale.setScalar(0.6); S.pr.g.rotation.set(0.1 * sn(0.07), t * 0.01, 0.12 * sn(0.09)); S.pr.chute.forEach((o) => { o.visible = ps === 1; });
    const glow = si === 9 ? sstep(u / 40) : si === 10 ? 1 : 0; op(S.pr.hot, 0.8 * glow); S.pr.hot.visible = glow > 0; S.pr.mats.forEach((m) => { m.emissive = new THREE.Color("#ff3a08"); m.emissiveIntensity = 1.2 * glow; });
    const alive = !(si === 10 || (si === 9 && u > 46)) || (si === 9 && u > 46 && u < 52 && u % 2 === 0); (S.pr.lamp.material as THREE.MeshBasicMaterial).color.set(alive ? "#59ff7a" : "#202020"); S.pr.lg.visible = alive; }
  return <primitive object={S.root} dispose={null} />;
};
export const TrenchLayer: React.FC = () => (
  <AbsoluteFill><ThreeCanvas width={1440} height={2560} gl={{ alpha: true, antialias: true, premultipliedAlpha: false }} camera={{ fov: 46, near: 0.05, far: 200 }}><Inner /></ThreeCanvas></AbsoluteFill>
);
