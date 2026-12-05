// Timeline of "The Machine They Said Was Impossible" (Jan Matzeliger): shots anchored to the narration words (words.ts),
// Look v2 camera grammar (hard cuts into close-ups, whips, snap zooms, creeping holds, rolls, kicks), bright sets.
import * as THREE from "three";
import { WORDS, AUDIO_END, talkAt } from "./words";
import type { World, SetId } from "./world";
import { SET_X } from "./world";
import { Char3D, blinkAt, Pose } from "./char3d";

export const FPS = 30;
export const TOTAL = Math.ceil(AUDIO_END * FPS);
export const ws = (i: number) => Math.round(WORDS[Math.min(i, WORDS.length - 1)].s * FPS);
export const we = (i: number) => Math.round(WORDS[Math.min(i, WORDS.length - 1)].e * FPS);
export type V3 = [number, number, number];
export type Light = "sun" | "room" | "church";
export type Cam = { pos: V3; look: V3; fov: number; roll: number; track?: boolean };

export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const sstep = (x: number) => { const u = clamp01(x); return u * u * u * (u * (6 * u - 15) + 10); };
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const lv = (a: V3, b: V3, k: number): V3 => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
const creep = (pos: V3, look: V3, t: number, rate = 0.0025): V3 => { const k = Math.min(0.5, rate * t); return lv(pos, look, k); };
const C = (pos: V3, look: V3, fov = 40, roll = 0, track = false): Cam => ({ pos, look, fov, roll, track });
const glide = (a: Cam, b: Cam, t: number, t0: number, dur: number): Cam => {
  const k = sstep((t - t0) / dur);
  return { pos: lv(a.pos, b.pos, k), look: lv(a.look, b.look, k), fov: lerp(a.fov, b.fov, k), roll: lerp(a.roll, b.roll, k), track: b.track };
};
const snap = (c: Cam, t: number, t0: number, k = 0.65, n = 7): Cam => ({ ...c, fov: c.fov * lerp(1, k, sstep((t - t0) / n)) });

export type Shot = {
  id: number; set: SetId; light: Light; w: number; lead?: number;
  cam: (t: number, L: number) => Cam;
  stage: (W: World, t: number, f: number) => void;
  dof?: number; focus?: V3;
};

const show = (c: Char3D, p: Pose, f: number, seed = 1) => { c.root.visible = true; c.pose({ blink: blinkAt(f, seed), ...p }); };
const crept = (c: Cam, t: number, rate = 0.0025): Cam => ({ ...c, pos: creep(c.pos, c.look, t, rate) });
const face = (x: number, z: number, tx: number, tz: number) => Math.atan2(tx - x, tz - z);
const rel = (i: number, j: number) => ws(j) - ws(i);
const handWorld = (c: Char3D, set: THREE.Object3D, h: V3) => { if (c.root.parent !== set) set.add(c.root); c.root.updateWorldMatrix(true, true); set.updateWorldMatrix(true, false); const v = new THREE.Vector3(...h); c.body.localToWorld(v); set.worldToLocal(v); return v; };
const between = (c: Char3D, set: THREE.Object3D, a: V3, b: V3) => { const p = handWorld(c, set, a), q = handWorld(c, set, b); return p.add(q).multiplyScalar(0.5); };

// ---------- staging blocks ----------
const SIT: Pose = { bounce: -0.05, footL: [-0.11, 0, 0.3], footR: [0.11, 0, 0.3], handL: [-0.13, 0.64, 0.26], handR: [0.13, 0.64, 0.26] };
const SW = 0.16; // sidewalk top
const LZ = -2.05; // lasters stand behind the benches
const BX = (i: number) => 0.6 + i * 1.7;
/** a laster pulling leather over the last on his bench */
const pulling = (W: World, i: number, t: number, f: number, p: Pose = {}) => {
  const k = Math.sin(t * 0.35 + i);
  show(W.lasters[i], { x: BX(i), z: LZ, yaw: 0, lean: 0.12, headPitch: 0.35, expr: "grit", handL: [-0.1 - k * 0.03, 1.02, 0.52], handR: [0.1 + k * 0.03, 1.0 + k * 0.02, 0.56], ...p }, f, 30 + i);
};
const janStitch = (W: World, t: number, f: number, p: Pose = {}) => {
  show(W.jan, { ...SIT, x: -3, z: -0.62, yaw: 0, expr: "neutral", headPitch: 0.3, handL: [-0.16, 0.82, 0.5], handR: [0.1, 0.82 + Math.sin(t * 0.6) * 0.01, 0.52], ...p }, f, 2);
  W.stitch.setT(t);
};
const janTable = (W: World, p: Pose, f: number) => show(W.jan, { x: 0, z: -0.62, yaw: 0, handL: [-0.2, 0.62, 0.08], handR: [0.2, 0.62, 0.08], ...p }, f, 2);
const walkersOn = (W: World, t: number, f: number, x0 = 0) => {
  W.walkers.forEach((c, i) => {
    const side = i % 2 ? -1 : 1, dir = i % 3 === 0 ? -1 : 1;
    const x = x0 + 8 - i * 4 + dir * t * 0.03;
    show(c, { x, z: side * (6.9 + (i % 2) * 0.9), yaw: dir > 0 ? Math.PI / 2 : -Math.PI / 2, walk: t / 22 + i * 0.37, expr: "smile", handL: [-0.22, 0.62, 0.06], handR: [0.22, 0.62, 0.06] }, f, 20 + i);
    c.root.position.y = SW;
  });
};
const doors = (W: World, which: "big" | "small", a: number) => { const d = (which === "big" ? W.bigChurch : W.smallChurch).doors; d[0].rotation.y = -a; d[1].rotation.y = a; };
const BUY: V3 = [0.95, 0, 0.55];

export const SHOTS: Shot[] = [
  // NARRATOR "Lynn, Massachusetts. A businessman walks into Jan's workshop." wide: Jan at his table, the buyer walks in
  { id: 1, set: "W", light: "room", w: 0, lead: 0, dof: 0,
    cam: (t, L) => glide(C([1.2, 1.6, 2.9], [0.5, 1.15, -0.1], 50, 0.04), C([1.1, 1.55, 2.6], [0.5, 1.15, -0.1], 48, -0.02), t, 0, L),
    stage: (W, t, f) => {
      W.modelW.setT(t); janTable(W, { expr: "grit", lean: 0.15, headPitch: 0.35, handL: [-0.1, 0.95, 0.5], handR: [0.32 + Math.sin(t * 0.7) * 0.03, 0.95, 0.62] }, f);
      const k = sstep((t - 10) / 70), x = lerp(2.2, BUY[0], k), z = lerp(1.2, BUY[2], k);
      show(W.buyer, { x, z, yaw: face(x, z, 0, -0.6), walk: k < 1 ? t / 16 : undefined, expr: "smile" }, f, 40);
    } },
  // STYLE LINE-UP: Jan (strong), the merchant (round), the clerk (slim), the pastor - shape language side by side
  { id: 2, set: "W", light: "room", w: 4, dof: 0,
    cam: (t) => crept(C([0.0, 1.3, 5.3], [0.0, 0.92, 0.9], 50, 0.0), t, 0.001),
    stage: (W, t, f) => {
      const L = [[W.jan, "smile", 2], [W.buyer, "curious", 40], [W.clerk, "nervous", 70], [W.pastor, "smile", 60]] as const;
      L.forEach(([c, ex, sd], i) => { const x = -0.78 + i * 0.52; show(c as Char3D, { x, z: 1.0, yaw: face(x, 1.0, 0, 5.3) + (i - 1.5) * 0.12, expr: ex as any, side: (i % 2 ? 1 : -1) * 0.05, handL: [-0.24, 0.62, 0.1], handR: [0.24, 0.62, 0.1] }, f, sd as number); });
    } },
  // BUYER "Fifty dollars for that little toy. Cash. Right now." he fans the bills at Jan
  { id: 3, set: "W", light: "room", w: 8, dof: 10, focus: [0.95, 1.4, 0.55],
    cam: (t) => crept(C([0.6, 1.5, -0.95], [0.95, 1.12, 0.55], 44, 0.03), t, 0.003),
    stage: (W, t, f) => {
      const k = sstep((t - 4) / 10), hr: V3 = [0.2, 1.12 + k * 0.06, 0.38 + k * 0.08];
      const hl: V3 = [-0.4, 0.98 + k * 0.08 + Math.sin(t * 0.4) * 0.015, 0.32];
      show(W.buyer, { x: BUY[0], z: BUY[2], yaw: face(BUY[0], BUY[2], 0, -0.6), expr: "smile", talk: talkAt("BUYER", f), handL: hl, handR: [0.22, 0.62, 0.08], headTilt: Math.sin(t * 0.2) * 0.06 }, f, 40); void hr;
      W.cash.visible = true; W.cash.position.copy(handWorld(W.buyer, W.sets.W, [hl[0], hl[1] + 0.1, hl[2] + 0.04])); W.cash.rotation.set(0, W.buyer.root.rotation.y, 0.25); W.cash.scale.setScalar(1.3);
    } },
  // JAN "It's not a toy. And it's not for sale." Jan folds his arms and answers, calm
  { id: 4, set: "W", light: "room", w: 17, dof: 10, focus: [0, 1.4, -0.62],
    cam: (t) => crept(C([-0.42, 1.48, 0.95], [0.0, 1.1, -0.62], 44, -0.03), t, 0.003),
    stage: (W, t, f) => {
      W.modelW.setT(0);
      janTable(W, { yaw: 0.3, expr: t > 50 ? "smile" : "stern", talk: talkAt("JAN", f), handL: [0.14, 0.98, 0.22], handR: [-0.14, 0.95, 0.24], headYaw: 0.1 }, f);
    } },
];

for (let i = 0; i < SHOTS.length; i++) { const s = SHOTS[i]; (s as any).a = i === 0 ? 0 : Math.max(0, ws(s.w) - (s.lead ?? 2)); }
export const shotA = (s: Shot) => (s as any).a as number;
export const shotB = (i: number) => (i + 1 < SHOTS.length ? shotA(SHOTS[i + 1]) : TOTAL);
export const shotIndexAt = (f: number) => { let k = 0; for (let i = 0; i < SHOTS.length; i++) if (f >= shotA(SHOTS[i])) k = i; return k; };
export const FLASH_AT = -100;
export const XFADE: Record<number, number> = {};
export const KICKS = (): number[] => [];
export const kickAt = (f: number) => { let a = 0; for (const k of KICKS()) { const d = f - k; if (d >= 0 && d < 8) a += (d % 2 ? -1 : 1) * 0.04 * (1 - d / 8); } return a; };

export const camFor = (i: number, f: number, withKick = true): Cam => {
  const s = SHOTS[i];
  const t = f - shotA(s), L = shotB(i) - shotA(s);
  const c = s.cam(t, L);
  const ox = SET_X[s.set];
  const k = withKick ? kickAt(f) : 0;
  return { ...c, pos: [c.pos[0] + ox + k * 0.4, c.pos[1] + k * 0.25, c.pos[2]], look: [c.look[0] + ox, c.look[1], c.look[2]], roll: c.roll + k * 0.3 };
};
