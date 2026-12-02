// Timeline of "The Man Who Walked Into the Smoke": shots anchored to the narration words (words.ts), camera
// grammar of Look v2 (hard cuts into close-ups, whips 6-8 f, snap zooms, creeping holds, rolls, impact kicks).
import * as THREE from "three";
import { WORDS, AUDIO_END } from "./words";
import type { World, SetId } from "./world";
import { SET_X } from "./world";
import { Char3D, blinkAt, Pose } from "./char3d";
import { poseHorse } from "./props";

export const FPS = 30;
export const TOTAL = Math.ceil(AUDIO_END * FPS);
export const ws = (i: number) => Math.round(WORDS[Math.min(i, WORDS.length - 1)].s * FPS);
export const we = (i: number) => Math.round(WORDS[Math.min(i, WORDS.length - 1)].e * FPS);
export type V3 = [number, number, number];
export type Light = "night" | "tunnel" | "golden" | "day" | "dusk";
export type Cam = { pos: V3; look: V3; fov: number; roll: number; track?: boolean };

export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const sstep = (x: number) => { const u = clamp01(x); return u * u * u * (u * (6 * u - 15) + 10); };
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const lv = (a: V3, b: V3, k: number): V3 => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
/** creep: dolly the camera toward the look point by rate per frame (fraction of distance) */
const creep = (pos: V3, look: V3, t: number, rate = 0.0025): V3 => { const k = Math.min(0.5, rate * t); return lv(pos, look, k); };
const C = (pos: V3, look: V3, fov = 40, roll = 0, track = false): Cam => ({ pos, look, fov, roll, track });
/** glide between two cams over [t0, t0+dur] */
const glide = (a: Cam, b: Cam, t: number, t0: number, dur: number): Cam => {
  const k = sstep((t - t0) / dur);
  return { pos: lv(a.pos, b.pos, k), look: lv(a.look, b.look, k), fov: lerp(a.fov, b.fov, k), roll: lerp(a.roll, b.roll, k), track: k > 0 && k < 1 ? false : b.track };
};
/** snap zoom: fov drops fast over n frames from t0 */
const snap = (c: Cam, t: number, t0: number, k = 0.65, n = 7): Cam => ({ ...c, fov: c.fov * lerp(1, k, sstep((t - t0) / n)) });

export type Shot = {
  id: number; set: SetId; light: Light; w: number; // first word index (start anchor)
  lead?: number; // frames before the word
  cam: (t: number, L: number) => Cam; // set-local coordinates
  stage: (W: World, t: number, f: number) => void;
  dof?: number; focus?: V3; fog?: [string, number, number];
};

const show = (c: Char3D, p: Pose, f: number, seed = 1) => { c.root.visible = true; c.pose({ blink: blinkAt(f, seed), ...p }); };
const sec = (i: number) => WORDS[i].s * FPS; // absolute frame of a word start (float)

// ---------- shared staging blocks ----------
const firemenRing = (W: World, f: number, look = 0, around: V3 = [0, 0, 0], n = 7, r = 2.6) => {
  W.firemen.forEach((c, i) => {
    if (i >= n) return;
    const a = -0.9 + (i / Math.max(1, n - 1)) * 1.8 + look;
    const x = around[0] + Math.sin(a) * r, z = around[2] + Math.cos(a) * r;
    show(c, { x, z, yaw: Math.atan2(around[0] - x, around[2] - z), expr: i % 3 === 0 ? "nervous" : "stern", headTilt: Math.sin(f * 0.05 + i) * 0.05, handL: [-0.22, 0.62, 0.08], handR: [0.22, 0.62, 0.08] }, f, i + 3);
  });
};

/** camera orbiting a subject point: angle a (rad, 0 = camera on +z of the subject), distance d, height h, look height ly */
const orb = (sx: number, sz: number, a: number, d: number, h: number, ly: number, fov = 40, roll = 0, track = false): Cam =>
  C([sx + Math.sin(a) * d, h, sz + Math.cos(a) * d], [sx, ly, sz], fov, roll, track);
const crept = (c: Cam, t: number, rate = 0.0025): Cam => ({ ...c, pos: creep(c.pos, c.look, t, rate) });
/** yaw that makes a character at (x,z) face the point (tx,tz) */
const face = (x: number, z: number, tx: number, tz: number) => Math.atan2(tx - x, tz - z);
const MP: V3 = [3.6, 0, 2.1]; // Morgan's spot on the crib deck

export const SHOTS: Shot[] = [
  // 1 "Eighteen men went down to save them." firemen ring the smoking shaft, one climbs down
  { id: 1, set: "A", light: "night", w: 0, lead: 0, dof: 6,
    cam: (t) => crept(C([1.3, 2.6, 4.0], [-0.1, 0.6, -0.4], 46, -0.05), t, 0.003),
    stage: (W, t, f) => {
      const n = 6;
      W.firemen.slice(0, n).forEach((c, i) => { const a = Math.PI * 0.55 + (i / (n - 1)) * Math.PI * 1.1; const x = Math.sin(a) * 2.1, z = Math.cos(a) * 2.1; show(c, { x, z, yaw: face(x, z, 0, 0), expr: i % 2 ? "nervous" : "stern", handL: [-0.22, 0.62, 0.08], handR: [0.22, 0.62, 0.08], headPitch: 0.25 }, f, i + 3); });
      show(W.firemen[6], { x: 0, z: -1.0, yaw: 0, bounce: -0.25 - (t / 100) * 0.9, handL: [-0.2, 1.45, 0.25], handR: [0.2, 1.25, 0.25], expr: "grit", headPitch: -0.2 }, f, 9);
      show(W.firemen[7], { x: -1.5, z: 1.3, yaw: face(-1.5, 1.3, 0, -1), expr: "nervous", handR: [0.25, 1.15, 0.3] }, f, 10);
      W.smokeCrib.update(f / FPS, 1);
    } },
  // 2 "Eleven never came back." dropped lantern guttering on the tunnel floor
  { id: 2, set: "B", light: "tunnel", w: 7, dof: 15, focus: [0.3, 0.2, -3.4],
    cam: (t) => crept(C([0.75, 0.32, -2.3], [0.2, 0.2, -3.6], 38, 0.08), t, 0.004),
    stage: (W, t, f) => { W.dropLight.intensity = 3 * Math.max(0, 1 - t / 70) * (0.6 + 0.4 * Math.sin(f * 1.7) * Math.sin(f * 0.83)); W.smokeTunnel.update(f / FPS, 1); } },
  // 3 "Then a man arrived." Morgan walks in from the dock into lantern light; firemen turn
  { id: 3, set: "A", light: "night", w: 11, dof: 7,
    cam: (t) => crept(C([1.2, 1.45, 4.4], [5.0, 1.25, 2.3], 42, 0.03), t, 0.002),
    stage: (W, t, f) => {
      const mx = 6.0 - Math.min(1, t / 55) * 1.3;
      show(W.morganPJ, { x: mx, z: 2.3, yaw: face(mx, 2.3, 1.2, 4.4), walk: t < 55 ? t / 24 : undefined, expr: "stern", handL: [-0.24, 0.6, 0.1], handR: [0.24, 0.6, 0.1] }, f, 2);
      W.morganPJHood.bag.visible = false; W.morganPJHood.tubes.visible = false;
      const spots: [number, number][] = [[2.6, 0.6], [3.2, 0.2], [2.4, 4.3], [3.3, 4.6]];
      spots.forEach(([x, z], i) => show(W.firemen[i], { x, z, yaw: face(x, z, mx, 2.3), expr: i % 2 ? "curious" : "shock", headYaw: 0.1 }, f, i + 3));
      W.smokeCrib.update(f / FPS, 0.8);
    } },
  // 3b "In his pajamas." tilt up the striped pajamas from the slippers to the stern face
  { id: 4, set: "A", light: "night", w: 15, dof: 12,
    cam: (t, L) => glide(orb(4.7, 2.3, -1.25, 1.5, 0.35, 0.3, 40, 0.05, true), orb(4.7, 2.3, -1.25, 1.15, 1.5, 1.42, 38, -0.04, true), t, 6, Math.max(20, L - 12)),
    stage: (W, t, f) => { show(W.morganPJ, { x: 4.7, z: 2.3, yaw: -1.25, expr: t > 24 ? "stern" : "neutral", handL: [-0.24, 0.6, 0.1], handR: [0.24, 0.6, 0.1] }, f, 2); W.morganPJHood.bag.visible = false; W.morganPJHood.tubes.visible = false; } },
  // 4 "Cleveland, 1916. Just before midnight," aerial of the crib on the black lake
  { id: 5, set: "A", light: "night", w: 18,
    cam: (t) => crept(C([-22, 12, 26], [0, 0.5, 0], 40, 0.02), t, 0.0018),
    stage: (W, t, f) => { W.firemen.slice(0, 6).forEach((c, i) => { const a = (i / 6) * Math.PI * 2; show(c, { x: Math.sin(a) * 2.2, z: Math.cos(a) * 2.2, yaw: a + Math.PI }, f, i); }); show(W.morganPJ, { x: 3.5, z: 2.0, yaw: -2.2 }, f, 2); W.morganPJHood.bag.visible = false; W.morganPJHood.tubes.visible = false; W.smokeCrib.update(f / FPS, 1); } },
  // 4b "gas exploded in a new tunnel, deep under Lake Erie." fireball rushing down the tunnel at the lens
  { id: 6, set: "B", light: "tunnel", w: 23, lead: 3,
    cam: (t) => crept(C([0.1, 1.3, -6], [0, 1.4, -24], 46, 0.0), t, 0.0015),
    stage: (W, t, f) => {
      const e = clamp01((t - 6) / 26);
      W.explosion.intensity = t < 6 ? 0 : 400 * Math.exp(-((t - 6) / 22)) * (0.8 + 0.2 * Math.sin(f * 2.3));
      W.explosion.position.z = -20 + e * 9; W.blast.position.z = -20 + e * 9; W.blast.scale.setScalar(0.3 + e * 1.4);
      (W.blast.material as THREE.MeshBasicMaterial).opacity = t < 6 ? 0 : 0.95 * (1 - e);
      W.smokeTunnel.update(f / FPS, clamp01((t - 10) / 30));
    } },
  // 5 "Workers were trapped in the smoke." coughing workers in the smoke
  { id: 7, set: "B", light: "tunnel", w: 33, dof: 10,
    cam: (t) => crept(orb(0, -14.9, 0.3, 3.6, 1.35, 0.7, 44, -0.06), t, 0.0035),
    stage: (W, t, f) => {
      W.carryLight.position.set(0.6, 1.6, -13.2); W.carryLight.intensity = 6;
      const ps: Pose[] = [
        { x: -0.45, z: -14.2, yaw: 0.6, lean: 0.5, expr: "nervous", handL: [-0.05, 1.25, 0.25], handR: [0.25, 0.6, 0.2], bounce: -0.3 + Math.abs(Math.sin(f * 0.4)) * 0.03 },
        { x: 0.55, z: -14.0, yaw: -0.2, lean: 0.25, expr: "shock", handL: [-0.25, 0.65, 0.2], handR: [0.05, 1.24, 0.22] },
        { x: 0.1, z: -15.4, yaw: 0.2, lean: 0.7, expr: "grit", bounce: -0.45, handL: [-0.3, 0.35, 0.4], handR: [0.3, 0.35, 0.4] },
        { x: -0.7, z: -16.2, yaw: 0.6, lean: 0.35, expr: "nervous", handR: [0.05, 1.24, 0.2] },
      ];
      W.workers.forEach((c, i) => show(c, ps[i], f, 20 + i));
      W.smokeTunnel.update(f / FPS, 0.8);
    } },
  // 6 "The man in pajamas was Garrett Morgan." past a fireman's shoulder, push in to Morgan's face
  { id: 8, set: "A", light: "night", w: 39, dof: 11,
    cam: (t, L) => glide(orb(MP[0], MP[2], 0.85, 2.6, 1.55, 1.45, 40, 0.05), orb(MP[0], MP[2], 0.85, 1.35, 1.5, 1.45, 36, 0.01), t, 4, Math.min(45, L)),
    stage: (W, t, f) => {
      show(W.morganPJ, { x: MP[0], z: MP[2], yaw: 0.85, expr: t > 18 ? "stern" : "neutral", handL: [-0.24, 0.6, 0.1], handR: [0.24, 0.6, 0.1] }, f, 2);
      W.morganPJHood.bag.visible = false; W.morganPJHood.tubes.visible = false;
      const fx = MP[0] + Math.sin(0.85) * 1.6 - Math.cos(0.85) * 0.55, fz = MP[2] + Math.cos(0.85) * 1.6 + Math.sin(0.85) * 0.55;
      show(W.firemen[0], { x: fx, z: fz, yaw: face(fx, fz, MP[0], MP[2]), expr: "stern" }, f, 4);
      W.smokeCrib.update(f / FPS, 0.8);
    } },
  // 6b "He'd invented a canvas hood with long tubes hanging down, like an elephant's trunk."
  { id: 9, set: "A", light: "night", w: 46, dof: 8,
    cam: (t, L) => { const c = crept(orb(MP[0], MP[2], 0.6, 2.3, 1.2, 0.95, 44, -0.04), t, 0.002); return t > L - 34 ? snap(c, t, L - 34, 0.82, 8) : c; },
    stage: (W, t, f) => {
      const L0 = ws(56) - ws(46);
      show(W.morganPJ, { x: MP[0], z: MP[2], yaw: 0.6, expr: "neutral", handL: [-0.25, 0.62, 0.12], handR: [0.25, 0.62, 0.12] }, f, 2);
      W.morganPJHood.setSwing(t > L0 - 6 ? 0.7 : 0.06, t / FPS);
      W.smokeCrib.update(f / FPS, 0.6);
    } },
  // 7 "Nobody wanted to buy it from a Black inventor." the booth: buyers turn and walk away
  { id: 10, set: "C", light: "golden", w: 60, dof: 8,
    cam: (t) => crept(C([-1.4, 1.45, 5.8], [-3.3, 1.15, 2.6], 40, 0.03), t, 0.0025),
    stage: (W, t, f) => {
      show(W.morganSuit, { x: -3.55, z: 2.15, yaw: face(-3.55, 2.15, -1.4, 5.8), expr: t > 30 ? "nervous" : "smile", handR: [0.3, 1.05, 0.35], handL: [-0.2, 0.62, 0.1] }, f, 30);
      const leave = clamp01((t - 20) / 45);
      W.buyers.forEach((c, i) => { const x = -2.7 + i * 0.6 + leave * 1.6, z = 3.5 + leave * 1.6; show(c, { x, z, yaw: leave > 0.02 ? face(x, z, x + 1.6, z + 1.6) : face(x, z, -3.55, 2.15), walk: leave > 0.02 && leave < 1 ? t / 22 + i * 0.3 : undefined, expr: "stern", headYaw: leave > 0.02 ? -0.6 : 0 }, f, 40 + i); });
    } },
  // 8 "So he hired a white actor to play the inventor..." the showman on stage over the crowd
  { id: 11, set: "C", light: "golden", w: 69, dof: 6,
    cam: (t, L) => glide(C([2.8, 1.6, 6.0], [2.8, 1.75, 0.4], 42, -0.03), C([2.8, 1.75, 4.6], [2.8, 1.85, 0.4], 38, 0.03), t, 0, L),
    stage: (W, t, f) => {
      const g = Math.sin(t * 0.12);
      show(W.actor, { x: 2.8, z: 0.4, yaw: 0, expr: "smile", handL: [-0.55, 1.35 + g * 0.08, 0.25], handR: [0.55, 1.35 - g * 0.08, 0.25], headYaw: g * 0.25 }, f, 50); W.actor.root.position.y = 0.5;
      W.fairCrowd.forEach((c, i) => { const x = 1.3 + (i % 4) * 1.0 + (i > 3 ? 0.5 : 0), z = 2.4 + Math.floor(i / 4) * 0.9; show(c, { x, z, yaw: face(x, z, 2.8, 0.4), expr: i % 3 ? "curious" : "smile", headPitch: -0.12 }, f, 60 + i); });
    } },
  // 8b "...and played the assistant himself," Morgan in the hood behind the actor
  { id: 12, set: "C", light: "golden", w: 79, dof: 10,
    cam: (t) => crept(C([1.0, 1.95, 2.6], [2.1, 1.85, -0.1], 40, 0.05), t, 0.003),
    stage: (W, t, f) => {
      show(W.actor, { x: 2.8, z: 0.4, yaw: -0.3, expr: "smile", handL: [-0.55, 1.3, 0.25], handR: [0.5, 1.4, 0.2] }, f, 50); W.actor.root.position.y = 0.5;
      show(W.morganSuit, { x: 1.9, z: -0.15, yaw: face(1.9, -0.15, 1.0, 2.6), expr: "neutral", handL: [-0.2, 0.62, 0.1], handR: [0.2, 0.62, 0.1] }, f, 30); W.morganSuit.root.position.y = 0.5;
      W.suitHood.bag.visible = true; W.suitHood.tubes.visible = true; W.suitHood.setSwing(0.05, t / FPS);
    } },
  // 9 "sitting twenty minutes in a tent of burning tar," smoke pours from the tent
  { id: 13, set: "C", light: "golden", w: 84, dof: 0,
    cam: (t) => crept(C([4.8, 2.0, 8.2], [0, 2.1, -3.5], 42, 0.03), t, 0.002),
    stage: (W, t, f) => {
      W.smokeTent.update(f / FPS, 1);
      W.fairCrowd.forEach((c, i) => { const x = -2.6 + (i % 4) * 1.5, z = 3.0 + Math.floor(i / 4) * 1.0; show(c, { x, z, yaw: face(x, z, 0, -2), expr: i % 2 ? "nervous" : "curious" }, f, 60 + i); });
      show(W.actor, { x: 1.9, z: 1.6, yaw: face(1.9, 1.6, 4.8, 8.2), expr: "smile", handR: [0.3, 1.5, 0.2] }, f, 50);
    } },
  // 9b pocket watch: the minute hand sweeps
  { id: 14, set: "C", light: "golden", w: 86, lead: 0, dof: 14, focus: [-6, 1.0, 6],
    cam: (t) => C([-6, 1.0, 6.55 - t * 0.0015], [-6, 1.0, 6], 40, 0.1 + t * 0.002),
    stage: (W, t) => { W.watchHand.rotation.z = -t * 0.12; } },
  // 9c "sulfur and manure." manure pile with flies; a spectator pinches his nose
  { id: 15, set: "C", light: "golden", w: 93, dof: 9,
    cam: (t) => crept(C([0.2, 1.3, 2.6], [-2.0, 0.75, -0.2], 42, -0.05), t, 0.003),
    stage: (W, t, f) => {
      const fly = (W.sets.C.children.find((o) => (o as any).fly) as any)?.fly as THREE.Group | undefined;
      fly?.children.forEach((m, i) => { m.position.set(Math.sin(f * 0.3 + i * 2) * 0.3, 0.5 + Math.sin(f * 0.5 + i) * 0.15, Math.cos(f * 0.27 + i) * 0.3); });
      W.smokeTent.update(f / FPS, 1);
      show(W.fairCrowd[1], { x: -1.1, z: 0.6, yaw: face(-1.1, 0.6, 0.2, 2.6), expr: "grit", handR: [0.02, 1.27, 0.22], handL: [-0.25, 0.62, 0.1], lean: -0.1, headYaw: -0.3 }, f, 61);
    } },
  // 10 "Tonight there was no actor." Morgan pulls the hood down over his face
  { id: 16, set: "A", light: "night", w: 96, dof: 11,
    cam: (t) => crept(orb(MP[0], MP[2], 0.85, 1.5, 1.55, 1.5, 36, 0.04), t, 0.003),
    stage: (W, t, f) => {
      const down = clamp01((t - 14) / 14);
      show(W.morganPJ, { x: MP[0], z: MP[2], yaw: 0.85, expr: "stern", handL: [-0.22, 1.4 + (1 - down) * 0.3, 0.12], handR: [0.22, 1.4 + (1 - down) * 0.3, 0.12] }, f, 2);
      W.morganPJHood.bag.position.y = (1 - down) * 0.48; W.morganPJHood.tubes.visible = down > 0.9; W.morganPJHood.setSwing(0.05, t / FPS);
      W.smokeCrib.update(f / FPS, 0.7);
    } },
  // 11 "Morgan and his brother climbed down into the dark." looking down the shaft at the hooded brothers
  { id: 17, set: "B", light: "tunnel", w: 101, dof: 0,
    cam: (t) => C([0.3, 15.5 - t * 0.012, 1.6], [0.0, 2, 0.4], 52, t * 0.004),
    stage: (W, t, f) => {
      const y = 10.5 - t * 0.05;
      show(W.morganPJ, { x: 0, z: 0.2, yaw: Math.PI, bounce: y, handL: [-0.2, 1.4, 0.15], handR: [0.2, 1.2, 0.15] }, f, 2);
      show(W.frank, { x: 0, z: 0.2, yaw: Math.PI, bounce: y + 2.0, handL: [-0.2, 1.2, 0.15], handR: [0.2, 1.4, 0.15] }, f, 3);
      W.morganPJHood.setSwing(0.1, t / FPS, -0.5); W.frankHood.setSwing(0.1, t / FPS, -0.5);
      W.carryLight.position.set(0.5, y + 2.5, 1.0); W.carryLight.intensity = 14;
      W.smokeShaft.update(f / FPS, 0.8);
    } },
  // 11b "Again." the hooded brothers carry a worker out of the smoke toward the lens
  { id: 18, set: "B", light: "tunnel", w: 110, dof: 7,
    cam: (t) => crept(C([0.25, 1.05, -1.6], [0, 1.0, -7], 42, 0.06), t, 0.002),
    stage: (W, t, f) => {
      const z = -6.8 + t * 0.05;
      show(W.morganPJ, { x: -0.35, z, yaw: 0, walk: t / 18, expr: "stern", handL: [-0.1, 0.95, 0.45], handR: [0.25, 0.95, 0.45], lean: 0.1 }, f, 2);
      show(W.frank, { x: 0.35, z: z - 1.2, yaw: 0, walk: t / 18 + 0.5, handL: [-0.25, 0.95, 0.45], handR: [0.1, 0.95, 0.45], lean: 0.1 }, f, 3);
      show(W.workers[0], { x: 0, z: z - 0.6, yaw: Math.PI / 2, lean: 1.45, bounce: 0.05, expr: "nervous", blink: true }, f, 20);
      W.morganPJHood.setSwing(0.15, t / FPS); W.frankHood.setSwing(0.15, t / FPS);
      W.carryLight.position.set(0.4, 2.0, z + 0.8); W.carryLight.intensity = 8;
      W.smokeTunnel.update(f / FPS, 0.8);
    } },
  // 11c "And again." whip up the ladder as Frank hauls another man up
  { id: 19, set: "B", light: "tunnel", w: 111, dof: 8,
    cam: (t) => glide(C([1.0, 1.2, -2.6], [0, 1.2, -6], 44, -0.08), C([1.0, 1.3, 2.2], [0, 2.4, 0.0], 46, 0.06), t, 2, 7),
    stage: (W, t, f) => {
      show(W.frank, { x: 0, z: 0.2, yaw: Math.PI, bounce: 1.0 + t * 0.03, handL: [-0.2, 1.45, 0.15], handR: [0.2, 1.25, 0.15] }, f, 3);
      show(W.workers[1], { x: 0.05, z: 0.35, yaw: Math.PI, bounce: -0.1 + t * 0.03, expr: "nervous", handL: [-0.2, 1.4, 0.1], handR: [0.2, 1.3, 0.1] }, f, 21);
      W.carryLight.position.set(0.6, 2.5, 1.2); W.carryLight.intensity = 10;
      W.smokeShaft.update(f / FPS, 0.8);
    } },
  // 12 "Two men came out alive." on the deck: two rescued men, alive; Morgan with the hood pushed up
  { id: 20, set: "A", light: "night", w: 113, dof: 8,
    cam: (t) => crept(C([-0.4, 1.4, 4.4], [0.9, 1.05, 1.0], 40, -0.04), t, 0.0025),
    stage: (W, t, f) => {
      show(W.rescued[0], { x: 0.5, z: 1.3, yaw: face(0.5, 1.3, -0.4, 4.4), lean: 0.35, expr: "relief", handL: [-0.05, 1.26, 0.2], handR: [0.3, 0.7, 0.2], bounce: Math.abs(Math.sin(t * 0.3)) * 0.02 }, f, 70);
      show(W.rescued[1], { x: -0.4, z: 1.7, yaw: face(-0.4, 1.7, -0.4, 4.4) + 0.3, expr: "relief", lean: 0.15, handL: [-0.3, 0.6, 0.15], handR: [0.3, 0.6, 0.15] }, f, 71);
      show(W.morganPJ, { x: 1.6, z: 0.6, yaw: face(1.6, 0.6, 0.2, 2.5), expr: "relief", handL: [-0.25, 0.62, 0.1], handR: [0.25, 0.62, 0.1] }, f, 2);
      W.morganPJHood.bag.position.y = 0.4; W.morganPJHood.bag.rotation.x = -0.7; W.morganPJHood.tubes.visible = false;
      [[2.2, 2.6], [-1.6, 0.4], [1.0, -0.6]].forEach(([x, z], i) => show(W.firemen[i], { x, z, yaw: face(x, z, 0.4, 1.4), expr: "relief" }, f, i + 3));
      W.smokeCrib.update(f / FPS, 0.6);
    } },
  // 13 "How? Smoke is hot, and hot air rises." cutaway: smoke layer under the roof above a hooded man
  { id: 21, set: "B", light: "tunnel", w: 118, dof: 0,
    cam: (t) => crept(C([1.6, 1.3, -26.6], [-0.1, 1.35, -30.4], 46, 0.0), t, 0.0018),
    stage: (W, t, f) => {
      show(W.diagramMan, { x: 0, z: -30.4, yaw: face(0, -30.4, 1.6, -26.6), expr: "stern", handL: [-0.22, 0.62, 0.1], handR: [0.22, 0.62, 0.1] }, f, 80);
      W.tubeDiagram.setSwing(0.02, t / FPS); W.smokeDiagram.update(f / FPS + 3, 1);
      (W.airDots.material as THREE.PointsMaterial).opacity = 0.25;
      W.carryLight.position.set(0.8, 1.0, -28.5); W.carryLight.intensity = 6;
    } },
  // 13b "The cleanest air hugs the floor." low along the floor through the clean-air dots
  { id: 22, set: "B", light: "tunnel", w: 126, dof: 9,
    cam: (t, L) => glide(C([1.5, 0.25, -27.4], [0, 0.3, -30.6], 44, 0.05), C([0.9, 0.32, -28.6], [0, 0.35, -30.6], 40, -0.03), t, 0, L),
    stage: (W, t, f) => {
      show(W.diagramMan, { x: 0, z: -30.4, yaw: face(0, -30.4, 1.6, -26.6), expr: "stern" }, f, 80);
      W.tubeDiagram.setSwing(0.02, t / FPS); W.smokeDiagram.update(f / FPS + 3, 1);
      const pos = W.airDots.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < pos.count; i++) pos.setY(i, 0.05 + ((i * 0.37 + f * 0.004) % 0.55));
      pos.needsUpdate = true; (W.airDots.material as THREE.PointsMaterial).opacity = 0.9;
      W.carryLight.position.set(0.8, 1.0, -28.5); W.carryLight.intensity = 6;
    } },
  // 13c "Morgan's tubes simply reached down and drank it, through a wet sponge." tilt up the tube
  { id: 23, set: "B", light: "tunnel", w: 132, dof: 11,
    cam: (t, L) => glide(C([0.75, 0.3, -29.3], [0.05, 0.12, -30.0], 38, 0.04, true), C([1.25, 1.5, -28.9], [0.0, 1.4, -30.4], 40, -0.04, true), t, 8, Math.max(24, L - 16)),
    stage: (W, t, f) => {
      show(W.diagramMan, { x: 0, z: -30.4, yaw: face(0, -30.4, 1.6, -26.6), expr: "stern" }, f, 80);
      W.tubeDiagram.setSwing(0.02, t / FPS); W.smokeDiagram.update(f / FPS + 3, 1);
      const pos = W.airDots.geometry.attributes.position as THREE.BufferAttribute;
      const yaw = face(0, -30.4, 1.6, -26.6);
      for (let i = 0; i < pos.count; i++) { if (i % 3) continue; const k = ((i * 0.13 + t * 0.012) % 1); const lx = (i % 2 ? 1 : -1) * 0.12, lz = 0.3; pos.setX(i, lx * Math.cos(yaw) + lz * Math.sin(yaw)); pos.setZ(i, -30.4 - lx * Math.sin(yaw) + lz * Math.cos(yaw)); pos.setY(i, 0.08 + k * 1.1); }
      pos.needsUpdate = true;
      W.carryLight.position.set(0.8, 1.0, -28.5); W.carryLight.intensity = 6;
    } },
  // 14 "Luckily, the newspapers printed his photo." a reader opens the paper: the hooded hero
  { id: 24, set: "D", light: "day", w: 144, dof: 9,
    cam: (t) => crept(C([-5.45, 1.35, 6.85], [-5.22, 1.05, 7.8], 40, 0.03), t, 0.003),
    stage: (W, t, f) => {
      show(W.reader, { x: -5.2, z: 8.2, yaw: Math.PI, expr: "smile", handL: [-0.24, 1.0, 0.36], handR: [0.24, 1.0, 0.36], headPitch: 0.15 }, f, 90);
      W.paper.visible = true; W.paper.position.set(-5.2, 1.05, 7.8); W.paper.rotation.set(-0.1, 0, 0);
    } },
  // 15 "Unluckily... the newspapers printed his photo. Orders were cancelled." his face over the paper drops
  { id: 25, set: "D", light: "day", w: 150, dof: 11,
    cam: (t) => { const c = crept(C([-5.12, 1.6, 7.0], [-5.2, 1.36, 8.2], 40, -0.05), t, 0.002); return snap(c, t, 14, 0.8, 7); },
    stage: (W, t, f) => {
      show(W.reader, { x: -5.2, z: 8.2, yaw: Math.PI, expr: t > 12 ? "stern" : "curious", handL: [-0.24, 0.85, 0.36], handR: [0.24, 0.85, 0.36], headTilt: t > 12 ? 0.12 : 0 }, f, 90);
      W.paper.visible = true; W.paper.position.set(-5.2, 0.88, 7.8); W.paper.rotation.set(-0.1, 0, 0);
    } },
  { id: 26, set: "D", light: "day", w: 156, dof: 8,
    cam: (t) => crept(C([-6.4, 1.2, 10.6], [-8.4, 0.8, 8.6], 42, 0.05), t, 0.003),
    stage: (W, t, f) => {
      W.letters.children.forEach((l, i) => { const k = (t * 0.02 + i * 0.13) % 1; l.position.set(-8.2 + Math.sin(i * 2.1) * (0.3 + k), 2.4 - k * 2.3, 8.6 + Math.cos(i * 1.7) * (0.3 + k * 0.8)); l.rotation.set(k * 6 + i, k * 4, i); });
      W.letters.visible = true;
      show(W.morganOld, { x: -9.2, z: 8.0, yaw: face(-9.2, 8.0, -6.4, 10.6), expr: "nervous", handL: [-0.22, 0.62, 0.1], handR: [0.22, 0.62, 0.1], headPitch: 0.15 }, f, 100); W.morganOld.root.position.y = 0.18;
    } },
  // 16 "So he kept inventing. Years later he watched..."
  { id: 27, set: "D", light: "day", w: 159, dof: 8,
    cam: (t) => crept(orb(5.6, 6.8, 0.5, 2.6, 1.6, 1.45, 40, 0.03), t, 0.0025),
    stage: (W, t, f) => { show(W.morganOld, { x: 5.6, z: 6.8, yaw: 0.5, expr: "curious", handL: [-0.12, 1.05, 0.35], handR: [0.15, 1.1, 0.3], headPitch: 0.25 }, f, 100); W.morganOld.root.position.y = 0.18; } },
  { id: 28, set: "D", light: "day", w: 166, dof: 0,
    cam: (t) => crept(C([6.5, 2.4, 9.5], [-1, 1.0, -1], 42, 0.02), t, 0.002),
    stage: (W, t, f) => {
      const hit = sec(169) - sec(166);
      const team = (W as any).team as THREE.Group;
      const u = Math.min(t, hit), back = hit - u;
      team.position.set(-1.0, 0.0, -3.9 - back * 0.08); team.rotation.y = -Math.PI / 2;
      const rear = t > hit ? clamp01((t - hit) / 8) * (1 - clamp01((t - hit - 30) / 20)) : 0;
      poseHorse(W.horseC, t / FPS, t < hit ? 1 : 0, rear);
      W.carriageC.wheels.forEach((w) => (w.rotation.z = -u * 0.08 / 0.5));
      W.car.g.position.set(-3.2 - back * 0.2, 0, 0.0); W.car.g.rotation.y = t > hit ? 0.3 * clamp01((t - hit) / 6) : 0;
      W.car.wheels.forEach((w) => (w.rotation.z = -u * 0.2 / 0.36));
      show(W.coachman, { expr: t > hit ? "shock" : "neutral", bounce: 1.15 + (t > hit ? Math.max(0, 0.3 - (t - hit) * 0.02) : 0) }, f, 110);
      W.coachman.root.position.set(team.position.x, 0, team.position.z + 0.95); W.coachman.root.rotation.y = 0;
      show(W.driver, { expr: t > hit ? "shock" : "stern", bounce: 0.7 }, f, 111);
      W.driver.root.position.set(W.car.g.position.x - 0.5, 0, 0.0); W.driver.root.rotation.y = Math.PI / 2;
      show(W.morganOld, { x: 5.4, z: 6.4, yaw: face(5.4, 6.4, -1, -1), expr: t > hit ? "shock" : "curious" }, f, 100); W.morganOld.root.position.y = 0.18;
    } },
  // 17 "and patented a signal with a third position: everybody, wait."
  { id: 29, set: "D", light: "day", w: 174, dof: 6,
    cam: (t, L) => glide(C([3.0, 1.1, -2.4], [5.2, 3.0, -5.2], 46, -0.05), C([3.3, 1.3, -2.8], [5.2, 3.1, -5.2], 42, 0.04), t, 0, L),
    stage: (W, t, f) => {
      const v = sstep((t - (sec(180) - sec(174))) / 10);
      W.signal.head.rotation.y = v * Math.PI / 4;
      W.signal.arms[0].rotation.z = Math.sin(clamp01(t / 30) * Math.PI) * 0.0;
      (W.signal.lamp.material as THREE.MeshStandardMaterial).emissiveIntensity = v > 0.5 ? 5 : 0.2;
      
    } },
  { id: 30, set: "D", light: "day", w: 182, dof: 0,
    cam: (t) => crept(C([9.0, 4.2, 9.0], [0, 0.6, 0], 42, 0.03), t, 0.002),
    stage: (W, t, f) => {
      const team = (W as any).team as THREE.Group; team.position.set(-1.0, 0, -6.5); team.rotation.y = -Math.PI / 2; poseHorse(W.horseC, t / FPS, 0, 0);
      W.car.g.position.set(-6.5, 0, 0.0); W.car.g.rotation.y = 0;
      show(W.coachman, { expr: "neutral", bounce: 1.15 }, f, 110); W.coachman.root.position.set(-1.0, 0, -5.55); W.coachman.root.rotation.y = 0;
      show(W.driver, { expr: "neutral", bounce: 0.7 }, f, 111); W.driver.root.position.set(-7.0, 0, 0.0); W.driver.root.rotation.y = Math.PI / 2;
      W.signal.head.rotation.y = Math.PI / 4; (W.signal.lamp.material as THREE.MeshStandardMaterial).emissiveIntensity = 5;
      show(W.morganOld, { x: 4.1, z: -3.6, yaw: face(4.1, -3.6, 9, 9), expr: "smile" }, f, 100); W.morganOld.root.position.y = 0.18;
    } },
  // 18 "Next time a yellow light slows you down," dusk, the modern amber lamp glows
  { id: 31, set: "D", light: "dusk", w: 184, dof: 12, focus: [5.2, 3.9, -5.0],
    cam: (t) => crept(C([4.6, 3.65, -3.3], [5.2, 3.9, -5.2], 34, -0.05), t, 0.003),
    stage: (W) => { W.tlight.lights.forEach((l, i) => ((l.material as THREE.MeshStandardMaterial).emissiveIntensity = i === 1 ? 6 : 0.05)); W.tlight.glow.intensity = 14; } },
  // 18b "thank its great-grandfather: Garrett Morgan. Still saving lives." Morgan tips his hat under the light
  { id: 32, set: "D", light: "dusk", w: 192, dof: 9,
    cam: (t, L) => glide(orb(4.4, -3.7, -0.55, 3.0, 1.6, 1.6, 40, 0.03), orb(4.4, -3.7, -0.55, 2.0, 1.6, 1.62, 36, -0.02), t, 0, L),
    stage: (W, t, f) => {
      W.tlight.lights.forEach((l, i) => ((l.material as THREE.MeshStandardMaterial).emissiveIntensity = i === 1 ? 6 : 0.05)); W.tlight.glow.intensity = 14;
      const tip = sstep((t - 30) / 12) * (1 - sstep((t - 64) / 12));
      show(W.morganOld, { x: 4.4, z: -3.7, yaw: -0.55, expr: "smile", handR: [0.12, 1.3 + tip * 0.32, 0.18], headTilt: tip * 0.12 }, f, 100); W.morganOld.root.position.y = 0.18;
    } },
  // 19 "Would you have gone down that tunnel?" back at the smoking shaft, push down into the dark
  { id: 33, set: "A", light: "night", w: 200, dof: 0,
    cam: (t) => C([0.0, 4.6 - Math.min(3.2, t * 0.03), 3.6 - Math.min(3.0, t * 0.026)], [0, -1.0, -0.2], 46, t * 0.002),
    stage: (W, t, f) => { W.smokeCrib.update(f / FPS, 1); } },
];

// absolute frame ranges
for (let i = 0; i < SHOTS.length; i++) {
  const s = SHOTS[i];
  (s as any).a = i === 0 ? 0 : Math.max(0, ws(s.w) - (s.lead ?? 2));
}
export const shotA = (s: Shot) => (s as any).a as number;
export const shotB = (i: number) => (i + 1 < SHOTS.length ? shotA(SHOTS[i + 1]) : TOTAL);
export const shotIndexAt = (f: number) => { let k = 0; for (let i = 0; i < SHOTS.length; i++) if (f >= shotA(SHOTS[i])) k = i; return k; };
export const FLASH_AT = ws(18) - 2;
export const XFADE: Record<number, number> = { 10: 8, 16: 8, 24: 8, 31: 10, 33: 8 }; // place/time changes (shot ids)

/** impact kicks: frames where the frame shakes (flip sign every frame, decay over 7 f) */
export const KICKS = (): number[] => [ws(24), ws(169), ws(110), ws(111)];
export const kickAt = (f: number) => {
  let a = 0;
  for (const k of KICKS()) { const d = f - k; if (d >= 0 && d < 8) a += (d % 2 ? -1 : 1) * 0.06 * (1 - d / 8); }
  return a;
};

export const camFor = (i: number, f: number, withKick = true): Cam => {
  const s = SHOTS[i];
  const t = f - shotA(s), L = shotB(i) - shotA(s);
  const c = s.cam(t, L);
  const ox = SET_X[s.set];
  const k = withKick ? kickAt(f) : 0;
  return { ...c, pos: [c.pos[0] + ox + k * 0.4, c.pos[1] + k * 0.25, c.pos[2]], look: [c.look[0] + ox, c.look[1], c.look[2]], roll: c.roll + k * 0.3 };
};
