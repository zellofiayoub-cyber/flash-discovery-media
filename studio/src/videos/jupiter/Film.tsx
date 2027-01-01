// WQ01 "What if you fell into Jupiter?" (owner 12-31 question format, 32.2 s loop) - CHARACTER LAYER.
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
export const JUP_FRAMES = 966;
// [start frame, plate, camera dist, azimuth, elevation, frame-shift x, frame-shift y]
type Shot = [number, string, number, number, number, number, number];
export const SHOTS: Shot[] = [
  [0, "J1", 2.8, 0.25, 0.08, 0.0, 0.42],     // HOOK: hero close, looking down at Jupiter (sharp, no shake)
  [60, "J1", 3.4, -0.5, 0.6, 0.0, 0.0],      // 100,000 mph: head-first dive, heat glow
  [110, "J7", 4.2, 0.6, -0.2, 0.0, 0.0],     // the dive from below, planet huge
  [154, "J2", 3.0, 0.1, 0.3, 0.0, 0.0],      // bursts through ammonia ice clouds
  [196, "J2", 2.2, -0.6, 0.1, 0.0, 0.05],    // shivering close
  [229, "J3", 4.2, 0.0, 0.9, 0.0, 0.0],      // the wind: cartwheels
  [280, "J3", 3.2, 0.9, 0.3, 0.0, 0.0],      // blown across the frame
  [326, "J2", 3.6, 0.4, 0.2, 0.0, 0.0],      // the 1995 probe drops in beside him
  [384, "J2", 2.6, -0.4, 0.1, 0.0, 0.0],     // he waves at it
  [432, "J4", 3.6, 0.2, 0.3, 0.0, 0.0],      // the probe glows red, its light goes out
  [490, "J4", 2.3, -0.3, 0.05, 0.0, 0.05],   // sweating close
  [532, "J4", 3.0, 0.5, 0.5, 0.0, 0.0],      // "it gets worse!" - drops faster
  [574, "J5", 3.0, 0.0, 0.2, 0.0, 0.0],      // squeezed flat, splash into liquid metal
  [640, "J5", 2.6, -0.7, 0.15, 0.0, 0.0],    // bobbing in the silver sea
  [700, "J6", 3.2, 0.3, 0.4, 0.0, 0.0],      // hotter than the Sun: runs in the air
  [750, "J6", 2.3, -0.4, 0.1, 0.0, 0.05],    // fanning, steaming
  [792, "J4", 3.0, 0.3, 0.0, 0.0, 0.0],      // looks down for the ground
  [830, "J4", 2.4, 0.5, 0.1, 0.0, 0.0],      // shrug: never land
  [865, "J7", 9.0, 0.0, 0.0, 0.0, 0.0],      // pull-out: the whole planet, he is tiny
  [923, "J1", 2.8, 0.25, 0.08, 0.0, 0.42],   // loop tail -> frame 0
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
    const hemi = new THREE.HemisphereLight("#ffe8d0", "#6a3020", 0.7); root.add(hemi);
    const pm = new THREE.PMREMGenerator(gl); const es = new THREE.Scene(); es.background = new THREE.Color("#3a3040"); const l1 = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 8), new THREE.MeshBasicMaterial({ color: "#fff0d0" })); l1.position.set(3, 2, 2); es.add(l1); const l2 = l1.clone(); l2.material = new THREE.MeshBasicMaterial({ color: "#ff8a40" }); l2.position.set(-3, -3, -2); es.add(l2);
    const env = pm.fromScene(es, 0.04).texture;
    return { root, hero, pivot, heat, pr, streak, ice, puff, sweat, drops, key, rimL, fill, hemi, env };
  }, [gl]);
  gl.toneMapping = THREE.NeutralToneMapping; gl.toneMappingExposure = 1.0; gl.setClearColor(0x000000, 0); scene.background = null; scene.environment = S.env;
  const si = shotAt(f); const [f0, pid, dist, az, el, sx, sy] = SHOTS[si]; const f1 = si + 1 < SHOTS.length ? SHOTS[si + 1][0] : JUP_FRAMES; const u = f - f0, U = (f - f0) / (f1 - f0);
  // ---------------- hero motion (world): he falls along -y; the camera falls with him, so we keep him near the origin
  const H = new THREE.Vector3(0, 0, 0); const P = S.pivot; P.rotation.set(0, 0, 0); P.scale.set(1, 1, 1);
  const c = S.hero; const sn = (k: number, ph = 0) => Math.sin(f * k + ph);
  let pose: Pose = {}; let expr: Expr = "shock"; let blink = false; let heat = 0; let streaks = 0; let streakCol = "#fff6e0"; let iceAmt = 0; let wind = 0; let sweat = 0; let steam = 0; let metal = 0;
  const flail = (k = 0.5, amp = 1): Pose => ({ handL: [-0.42 - 0.05 * amp, 1.05 + 0.25 * amp * sn(k), 0.1 + 0.12 * sn(k * 0.7, 1)], handR: [0.42 + 0.05 * amp, 1.05 + 0.25 * amp * sn(k, 2), 0.1 + 0.12 * sn(k * 0.7, 3)],
    footL: [-0.14, 0.12 + 0.12 * amp * Math.max(0, sn(k * 0.9)), 0.15 * sn(k * 0.9)], footR: [0.14, 0.12 + 0.12 * amp * Math.max(0, sn(k * 0.9, Math.PI)), -0.15 * sn(k * 0.9)] });
  const ht = f >= 923 ? f - 966 : f; // loop: the tail runs into frame 0
  if (si === 0 || si === 19) {
    // HOOK: floating above Jupiter, sees it, shock -> arms windmill; sharp and readable from frame 0
    const t = ht + 40; const k = sstep((t - 30) / 20);
    pose = { ...flail(0.42, 0.6 + 0.6 * k), headPitch: 0.12, lean: 0.12, gaze: [0, 1] }; expr = t < 40 ? "curious" : "shock"; P.rotation.set(0.15 * sn(0.07), 0.2 * sn(0.05), 0.08 * sn(0.11)); H.y = 0.05 * sn(0.2);
  } else if (si === 1) {
    // DIVE: head-first toward the planet, arms forward like a superhero, heat glow builds
    const k = sstep(u / 14); P.rotation.set(0, 0, Math.PI * 0.92 * k); pose = { handL: [-0.16, 1.7, 0.12], handR: [0.16, 1.7, 0.12], footL: [-0.07, 0.1 + 0.08 * Math.abs(sn(0.9)), -0.05], footR: [0.07, 0.1 + 0.08 * Math.abs(sn(0.9, 1)), -0.05], headPitch: -0.2, gaze: [0, -1] };
    expr = u < 25 ? "shock" : "grit"; heat = sstep((u - 10) / 30); streaks = 1; H.x = 0.04 * sn(1.7) * k;
  } else if (si === 2) {
    P.rotation.set(0.5 * sn(0.05), 0, Math.PI * 0.92); pose = { handL: [-0.16, 1.7, 0.12], handR: [0.16, 1.7, 0.12], footL: [-0.08, 0.15, -0.1], footR: [0.08, 0.15, -0.1], headPitch: -0.2 }; expr = "grit"; heat = 1; streaks = 1;
  } else if (si === 3) {
    // BURST THROUGH THE AMMONIA ICE: upright again, arms up, ice flying
    P.rotation.set(-0.3 + 0.2 * sn(0.3), 0.6 * U, 0.3 * sn(0.25)); pose = { ...flail(0.7, 1.1) }; expr = "shock"; iceAmt = 1; streaks = 0.6; H.x = 0.15 * sn(0.4);
  } else if (si === 4) {
    // SHIVER: hugs himself, teeth chatter, ice on him
    const j = 0.012 * sn(3.1); H.x = j; pose = { handL: [0.16, 0.95, 0.2], handR: [-0.16, 0.92, 0.22], footL: [-0.06, 0.16, 0.1], footR: [0.06, 0.2, 0.06], headPitch: 0.1, headTilt: 0.08 * sn(2.7), gaze: [0.5 * Math.sign(sn(0.3)), 0] }; expr = "nervous"; iceAmt = 0.6; P.rotation.set(0.1, 0.15 * sn(0.2), 0.04 * sn(2.9));
  } else if (si === 5) {
    // THE WIND: cartwheels across
    P.rotation.set(0.2, 0.3, -u * 0.22); H.x = lerp(-0.8, 0.8, U); pose = { handL: [-0.62, 1.2, 0.0], handR: [0.62, 1.2, 0.0], footL: [-0.3, 0.05, 0.0], footR: [0.3, 0.05, 0.0] }; expr = "shock"; wind = 1;
  } else if (si === 6) {
    // blown across the frame, spinning on the other axis, grabbing at nothing
    P.rotation.set(u * 0.18, 0.4, 0.5 * sn(0.2)); H.x = lerp(1.0, -1.0, U); H.y = 0.3 * sn(0.15); pose = { ...flail(0.9, 1.3) }; expr = u % 30 < 15 ? "shock" : "nervous"; wind = 1.3;
  } else if (si === 7 || si === 8) {
    // THE PROBE: drops in beside him under its parachute; he waves, it ignores him
    const wave = si === 8; P.rotation.set(0.1 * sn(0.1), wave ? -0.4 : 0.2 * sn(0.07), 0.08 * sn(0.13)); H.x = wave ? -0.25 : -0.35;
    pose = wave ? { handR: [0.36 + 0.12 * sn(0.6), 1.62, 0.1], handL: [-0.36, 1.0, 0.18], footL: [-0.1, 0.12 + 0.08 * Math.abs(sn(0.4)), 0.05], footR: [0.1, 0.18, 0.0], headYaw: 0.6, gaze: [0.8, 0] } : { ...flail(0.45, 0.7), headYaw: 0.5, gaze: [1, 0] };
    expr = wave ? (u > 30 ? "smile" : "curious") : "curious"; streaks = 0.3;
  } else if (si === 9 || si === 10) {
    // the probe heats up red and its green light goes out; the hero panics
    const close = si === 10; P.rotation.set(0.1 * sn(0.2), close ? -0.25 : 0.4, 0.1 * sn(0.17)); H.x = close ? -0.15 : -0.4;
    pose = close ? { handL: [-0.2, 1.42 + 0.03 * sn(0.8), 0.08], handR: [0.2, 1.42 - 0.03 * sn(0.8), 0.08], footL: [-0.1, 0.1 + 0.1 * Math.abs(sn(0.5)), 0.1], footR: [0.1, 0.16, 0.0], headTilt: 0.1 * sn(0.4), gaze: [0.6, 0] } : { ...flail(0.8, 1), headYaw: 0.6, gaze: [1, 0] };
    expr = close ? "nervous" : "shock"; sweat = close ? 1 : 0.5;
  } else if (si === 11) {
    // "IT GETS WORSE!" - slaps his helmet, drops away fast (camera can't keep up)
    const k = sstep(u / 30); P.rotation.set(0.3 * k, 0, 0.2 * sn(0.3)); H.y = -1.0 * k * k; pose = { handL: [-0.18, 1.55, 0.12], handR: [0.18, 1.55, 0.12], footL: [-0.15, 0.3, 0.2], footR: [0.15, 0.25, -0.1] }; expr = "shock"; streaks = 1; streakCol = "#ffb080";
  } else if (si === 12) {
    // SQUEEZED: squashed flat by the pressure, then pops back and splashes into liquid metal
    const sq = u < 34 ? sstep(u / 12) : 1 - sstep((u - 34) / 8); const pop = u >= 34 ? Math.exp(-(u - 34) / 8) * Math.sin((u - 34) * 0.8) : 0;
    P.scale.set(1 + 0.4 * sq - 0.15 * pop, 1 - 0.42 * sq + 0.25 * pop, 1 + 0.4 * sq - 0.15 * pop); H.y = u >= 34 ? -0.25 * sstep((u - 34) / 20) : 0;
    pose = { handL: [-0.4, 0.9, 0.1], handR: [0.4, 0.9, 0.1], footL: [-0.2, 0.05, 0.05], footR: [0.2, 0.05, 0.05], headPitch: 0.05 }; expr = u < 34 ? "grit" : "shock"; metal = u >= 34 ? sstep((u - 34) / 6) : 0;
  } else if (si === 13) {
    // bobbing in the silver sea, paddling, laughing at it
    H.y = -0.3 + 0.07 * sn(0.25); P.rotation.set(0.1 * sn(0.2), 0.3 * sn(0.06), 0.12 * sn(0.25)); pose = { handL: [-0.48, 0.92 + 0.12 * sn(0.5), 0.2 + 0.15 * sn(0.5, 1)], handR: [0.48, 0.92 + 0.12 * sn(0.5, 2), 0.2 + 0.15 * sn(0.5, 3)], footL: [-0.12, 0.15 + 0.1 * Math.max(0, sn(0.6)), 0.12], footR: [0.12, 0.15 + 0.1 * Math.max(0, sn(0.6, 3)), 0.12] };
    expr = u < 30 ? "curious" : "smile"; metal = 0.4;
  } else if (si === 14) {
    // HOTTER THAN THE SUN: runs in mid-air, steaming
    P.rotation.set(0.25, 0.9 * sn(0.04), 0.06 * sn(0.4)); pose = { walk: f / 7, lean: 0.25, handL: [-0.3, 1.0 + 0.2 * sn(0.9), 0.25 * sn(0.9)], handR: [0.3, 1.0 - 0.2 * sn(0.9), -0.25 * sn(0.9)] };
    expr = "shock"; steam = 1; sweat = 1; heat = 0.6; H.y = 0.05 * Math.abs(sn(0.9));
  } else if (si === 15) {
    // fanning himself, tongue-out heat face (grit), steam
    P.rotation.set(0.05, -0.2 + 0.1 * sn(0.1), 0.05 * sn(0.3)); pose = { handR: [0.3, 1.3 + 0.12 * sn(1.4), 0.32], handL: [-0.3, 0.95, 0.14], footL: [-0.1, 0.12 + 0.12 * Math.abs(sn(0.7)), 0.08], footR: [0.12, 0.2, 0.0], headTilt: 0.12 * sn(0.5) };
    expr = u < 25 ? "grit" : "nervous"; steam = 1; sweat = 1; heat = 0.5;
  } else if (si === 16) {
    // looks down for the ground, hand shading his eyes, legs pedalling to "land"
    P.rotation.set(0.35, 0.2 * sn(0.06), 0.06 * sn(0.2)); pose = { handR: [0.2, 1.5, 0.28], handL: [-0.36, 0.95, 0.1], headPitch: 0.18, lean: 0.2, walk: f / 6, gaze: [0, 1] }; expr = "curious";
  } else if (si === 17) {
    // shrug: no ground, ever
    const k = sstep((u - 6) / 10); P.rotation.set(0.05, 0.15 * sn(0.08), 0.05 * sn(0.2)); pose = { handL: [lerp(-0.25, -0.5, k), lerp(0.85, 1.12, k), 0.25], handR: [lerp(0.25, 0.5, k), lerp(0.85, 1.12, k), 0.25], footL: [-0.12, 0.1 + 0.1 * Math.abs(sn(0.5)), 0.1], footR: [0.12, 0.14, 0.0], headTilt: 0.2 * k, bounce: 0.03 * k * Math.abs(sn(0.3)) }; expr = u < 14 ? "nervous" : "smile";
  } else if (si === 18) {
    // tiny against the whole planet, still flailing
    P.rotation.set(0.3 * sn(0.1), 0.5 * sn(0.05), f * 0.05); pose = { ...flail(0.8, 1.2) }; expr = "shock"; H.y = -0.4 * U;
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
  const L: Record<string, [string, string, number, number]> = { J1: ["#fff4e6", "#ffae60", 2.8, 1.4], J7: ["#fff4e6", "#ffae60", 2.8, 1.4], J2: ["#ffe6c0", "#ff9a40", 2.6, 1.4], J3: ["#ffd8b0", "#ff6a30", 2.6, 1.6],
    J4: ["#ffb880", "#ff4a10", 2.3, 2.2], J5: ["#e8eeff", "#6aa8ff", 2.4, 2.0], J6: ["#ffe0a0", "#ff5a10", 2.6, 2.6] };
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
  // the probe
  const showProbe = si >= 7 && si <= 10; S.pr.g.visible = showProbe;
  if (showProbe) { const ps = si <= 8 ? 1 : 0; const t = f - 326; const PX = new THREE.Vector3(si === 8 ? 0.6 : si === 10 ? 0.55 : si === 9 ? 0.35 : 0.5, si === 7 ? lerp(2.4, 0.2, sstep(u / 40)) : (si >= 9 ? 0.55 : 0.2) + 0.1 * sn(0.1), -0.5);
    S.pr.g.position.copy(PX); S.pr.g.scale.setScalar(0.6); S.pr.g.rotation.set(0.1 * sn(0.07), t * 0.01, 0.12 * sn(0.09)); S.pr.chute.forEach((o) => { o.visible = ps === 1; });
    const glow = si === 9 ? sstep(u / 40) : si === 10 ? 1 : 0; op(S.pr.hot, 0.8 * glow); S.pr.hot.visible = glow > 0; S.pr.mats.forEach((m) => { m.emissive = new THREE.Color("#ff3a08"); m.emissiveIntensity = 1.2 * glow; });
    const alive = !(si === 10 || (si === 9 && u > 46)) || (si === 9 && u > 46 && u < 52 && u % 2 === 0); (S.pr.lamp.material as THREE.MeshBasicMaterial).color.set(alive ? "#59ff7a" : "#202020"); S.pr.lg.visible = alive; }
  return <primitive object={S.root} dispose={null} />;
};
export const JupLayer: React.FC = () => (
  <AbsoluteFill><ThreeCanvas width={1440} height={2560} gl={{ alpha: true, antialias: true, premultipliedAlpha: false }} camera={{ fov: 46, near: 0.05, far: 200 }}><Inner /></ThreeCanvas></AbsoluteFill>
);
