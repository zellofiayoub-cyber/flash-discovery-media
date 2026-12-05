// Timeline of "The Machine They Said Was Impossible" (Jan Matzeliger): shots anchored to the narration words (words.ts),
// Look v2 camera grammar (hard cuts into close-ups, whips, snap zooms, creeping holds, rolls, kicks), bright sets.
import * as THREE from "three";
import { WORDS, AUDIO_END } from "./words";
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
  // 1 "They told him this machine was impossible." Jan holds up his cigar-box model; two lasters laugh at it
  { id: 1, set: "F", light: "room", w: 0, lead: 0, dof: 9, focus: [-0.25, 1.3, 0.3],
    cam: (t) => snap(crept(C([-0.55, 1.45, 3.1], [0.15, 1.22, -0.5], 48, 0.04), t, 0.002), t, ws(6) - 3, 0.85, 8),
    stage: (W, t, f) => {
      const hl: V3 = [-0.13, 1.0, 0.36], hr: V3 = [0.13, 1.0, 0.36];
      show(W.jan, { x: -0.25, z: 0.3, yaw: 0.5, expr: t > ws(6) ? "grit" : "neutral", handL: hl, handR: hr, headYaw: t < 30 ? -0.6 : -0.1, headPitch: 0.05 }, f, 2);
      W.modelHeld.g.visible = true; W.sets.F.add(W.modelHeld.g); const p = between(W.jan, W.sets.F, hl, hr); W.modelHeld.g.position.set(p.x, p.y - 0.06, p.z + 0.02); W.modelHeld.g.rotation.y = 0.5; W.modelHeld.setT(t);
      [[0.75, -0.8], [1.15, -1.35]].forEach(([x, z], i) => {
        const laugh = Math.abs(Math.sin(t * 0.5 + i)) * 0.03;
        show(W.lasters[i], { x, z, yaw: face(x, z, -0.25, 0.3), expr: "smile", bounce: laugh, lean: -0.08, handR: [0.12, 1.08, 0.5], handL: [-0.15, 0.85 + laugh, 0.15], headTilt: 0.15 * (i ? -1 : 1) }, f, 30 + i);
      });
    } },
  // 2 "Then it cut the price of shoes in half." ECU: a shiny pair on the counter, the coin stack halves on "half"
  { id: 2, set: "F", light: "room", w: 7, dof: 12, focus: [-6.9, 1.06, 2.25],
    cam: (t) => crept(C([-6.8, 1.3, 3.3], [-6.92, 1.04, 2.24], 38, -0.05), t, 0.003),
    stage: (W, t) => { const n = t < rel(7, 15) - 1 ? 8 : Math.max(4, 8 - Math.floor((t - rel(7, 15) + 1) / 2)); W.coinsF.set(n); } },
  // 3 "Lynn, Massachusetts, 1877." FLASH: sunny street, the big shoe factory with its chimney, walkers, trees
  { id: 3, set: "A", light: "sun", w: 16, lead: 1, dof: 0,
    cam: (t, L) => glide(C([5.5, 1.7, 5.2], [-0.5, 6.5, -9.6], 56, 0.04), C([4.8, 1.9, 4.4], [-0.5, 6.0, -9.6], 54, -0.02), t, 0, L),
    stage: (W, t, f) => { walkersOn(W, t, f, 2); } },
  // 4 "Jan Matzeliger, twenty four, an immigrant from Suriname," Jan on the sidewalk turns to us, smiling
  { id: 4, set: "A", light: "sun", w: 21, dof: 10, focus: [-3, 1.5, -7.2],
    cam: (t, L) => glide(C([-2.1, 1.62, -5.0], [-3.0, 1.5, -7.2], 40, 0.04), C([-2.3, 1.58, -5.4], [-3.0, 1.5, -7.2], 38, -0.02), t, 0, L),
    stage: (W, t, f) => { show(W.jan, { x: -3, z: -7.2, yaw: face(-3, -7.2, -2.1, -5.0) - (1 - sstep(t / 14)) * 1.3, expr: "smile", handL: [-0.12, 0.7, 0.2], handR: [0.22, 0.62, 0.08] }, f, 2); W.jan.root.position.y = SW; walkersOn(W, t + 40, f, -8); } },
  // 5 "runs machines in a shoe factory." Jan at his stitching machine, needle bobbing
  { id: 5, set: "F", light: "room", w: 29, dof: 10, focus: [-3, 1.3, -0.6],
    cam: (t) => crept(C([-2.55, 1.42, 1.25], [-3.0, 1.12, -0.45], 42, -0.04), t, 0.003),
    stage: (W, t, f) => { janStitch(W, t, f, { expr: t > 25 ? "smile" : "neutral" }); pulling(W, 0, t, f); pulling(W, 1, t, f); } },
  // 6 "The slowest job there? Lasting." whip to a hand laster at his bench, snap zoom on "Lasting"
  { id: 6, set: "F", light: "room", w: 35, dof: 10, focus: [2.3, 1.3, -2.0],
    cam: (t) => snap(crept(C([2.75, 1.52, -0.1], [2.3, 1.2, -1.85], 42, 0.05), t, 0.002), t, rel(35, 39) - 2, 0.78, 7),
    stage: (W, t, f) => { pulling(W, 1, t, f, { expr: "nervous" }); pulling(W, 2, t, f); } },
  // 7 "Skilled men pull leather tight over a wooden foot, by hand." ECU: hands pulling leather over the last
  { id: 7, set: "F", light: "room", w: 40, dof: 13, focus: [2.3, 1.0, -1.45],
    cam: (t) => crept(C([2.32, 1.3, -0.4], [2.3, 1.1, -1.5], 44, -0.05), t, 0.003),
    stage: (W, t, f) => { pulling(W, 1, t * 1.6, f); W.benches[1].lea.flap.rotation.x = -0.6 + Math.sin(t * 0.56) * 0.25; } },
  // 8 "Fifty pairs a day." the laster wipes his brow beside his small pile of shoes
  { id: 8, set: "F", light: "room", w: 51, dof: 9, focus: [2.3, 1.35, -2.05],
    cam: (t) => crept(C([1.85, 1.5, 0.2], [2.15, 1.15, -1.8], 42, -0.04), t, 0.003),
    stage: (W, t, f) => { W.handPile.show(6); show(W.lasters[1], { x: BX(1), z: LZ, yaw: -0.2, expr: "nervous", handR: [0.05, 1.42, 0.2], handL: [-0.12, 1.0, 0.5], headTilt: 0.15 }, f, 31); } },
  // 9 "Everyone says no machine can do it." three lasters, arms crossed, shaking their heads
  { id: 9, set: "F", light: "room", w: 55, dof: 6, focus: [2.3, 1.35, -0.7],
    cam: (t, L) => glide(C([2.3, 1.55, 2.4], [2.3, 1.25, -0.8], 50, 0.03), C([2.3, 1.5, 2.0], [2.3, 1.28, -0.8], 48, -0.03), t, 0, L),
    stage: (W, t, f) => {
      [[1.72, -0.95], [2.3, -0.65], [2.88, -0.95]].forEach(([x, z], i) => show(W.lasters[i], { x, z, yaw: face(x, z, 2.3, 2.4), expr: "stern", handL: [0.14, 0.95, 0.2], handR: [-0.14, 0.92, 0.22], headYaw: t > 8 ? Math.sin(t * 0.45 + i * 0.7) * 0.35 : 0 }, f, 30 + i));
    } },
  // 10 "Jan builds one anyway." his room: Jan tinkering with the model on the table, lamp on
  { id: 10, set: "W", light: "room", w: 62, dof: 9, focus: [0, 1.25, -0.5],
    cam: (t) => crept(C([-0.5, 1.55, 1.3], [0.05, 1.15, -0.35], 42, 0.04), t, 0.003),
    stage: (W, t, f) => { W.modelW.setT(t); janTable(W, { expr: "grit", lean: 0.15, headPitch: 0.4, handL: [-0.12, 0.92, 0.55], handR: [0.3 + Math.sin(t * 0.7) * 0.03, 0.95, 0.62] }, f); } },
  // 11 "Out of wire, wood and cigar boxes." ECU: the cigar-box model, its arms working (cover shot)
  { id: 11, set: "W", light: "room", w: 66, dof: 10, focus: [0.35, 1.05, 0.1],
    cam: (t) => crept(C([0.8, 1.22, 0.92], [0.36, 1.05, 0.09], 40, -0.05), t, 0.0025),
    stage: (W, t, f) => { W.modelW.setT(t * 1.5); janTable(W, { expr: "smile", lean: 0.1, headPitch: 0.3, handR: [0.22, 0.95, 0.6], handL: [-0.2, 0.85, 0.4] }, f); } },
  // 12 "Someone offers him fifty dollars for it." over Jan's shoulder: a man in a top hat holds out the bills
  { id: 12, set: "W", light: "room", w: 73, dof: 9, focus: [0.95, 1.4, 0.55],
    cam: (t) => crept(C([0.55, 1.55, -1.5], [0.95, 1.35, 0.55], 42, 0.04), t, 0.002),
    stage: (W, t, f) => {
      janTable(W, { yaw: 0.6, expr: "curious", headYaw: 0.2 }, f);
      const k = sstep((t - 6) / 10), hr: V3 = [0.08, 1.0 + k * 0.12, 0.3 + k * 0.2];
      show(W.buyer, { x: BUY[0], z: BUY[2], yaw: face(BUY[0], BUY[2], 0, -0.6), expr: "smile", handR: hr, handL: [-0.2, 0.62, 0.08] }, f, 40);
      W.cash.visible = true; W.cash.position.copy(handWorld(W.buyer, W.sets.W, [hr[0], hr[1] + 0.06, hr[2] + 0.02])); W.cash.rotation.set(0, W.buyer.root.rotation.y, 0);
    } },
  // 13 "He says no." Jan, arms folded, shakes his head with a smile; the buyer's jaw drops
  { id: 13, set: "W", light: "room", w: 80, dof: 10, focus: [0, 1.4, -0.62],
    cam: (t) => crept(C([-0.12, 1.5, 0.8], [0.0, 1.38, -0.62], 40, -0.04), t, 0.003),
    stage: (W, t, f) => { janTable(W, { yaw: 0.15, expr: "smile", handL: [0.14, 0.95, 0.2], handR: [-0.14, 0.92, 0.22], headYaw: Math.sin(t * 0.5) * 0.35 }, f); } },
  // 14 "Meanwhile, the churches in town turn him away" the big stone church; Jan walks up the steps, a man blocks the door
  { id: 14, set: "A", light: "sun", w: 83, dof: 0,
    cam: (t, L) => glide(C([32.6, 1.65, -4.4], [30.1, 2.3, -9.4], 46, 0.04), C([32.2, 1.6, -4.9], [30.1, 2.1, -9.4], 44, -0.02), t, 0, L),
    stage: (W, t, f) => {
      doors(W, "big", 1.2);
      show(W.usher, { x: 30, z: -9.2, yaw: 0, expr: "stern", handR: t > 20 ? [0.3, 1.5, 0.3] : [0.2, 0.62, 0.08] }, f, 50); W.usher.root.position.y = 0.2;
      const k = sstep(t / 30); show(W.jan, { x: 30.4, z: -5.6 - k * 2.0, yaw: Math.PI + 0.1, walk: k < 1 ? t / 18 : undefined, expr: "neutral" }, f, 2); W.jan.root.position.y = W.jan.root.position.z < -6 ? SW : 0;
    } },
  // 15 "for the color of his skin." CU the usher, palm up; the doors swing shut behind him
  { id: 15, set: "A", light: "sun", w: 91, dof: 10, focus: [30, 1.55, -9.2],
    cam: (t) => crept(C([30.55, 1.55, -7.6], [30.0, 1.6, -9.3], 40, 0.05), t, 0.003),
    stage: (W, t, f) => {
      doors(W, "big", 1.2 * (1 - sstep((t - 8) / 14)));
      show(W.usher, { x: 30, z: -9.2, yaw: 0.2, expr: "stern", handR: [0.3, 1.5, 0.3], headPitch: -0.05 }, f, 50); W.usher.root.position.y = 0.2;
    } },
  // 16 "One small church lets him in." the white chapel: the pastor throws the doors open, arms wide
  { id: 16, set: "A", light: "sun", w: 97, dof: 8, focus: [-30, 1.5, -9.3],
    cam: (t, L) => glide(C([-29.0, 1.7, -5.8], [-30.0, 1.55, -9.3], 44, -0.04), C([-29.1, 1.68, -6.2], [-30.0, 1.55, -9.3], 42, 0.02), t, 0, L),
    stage: (W, t, f) => {
      const k = sstep((t - 4) / 12); doors(W, "small", 1.3 * k);
      show(W.pastor, { x: -30, z: -9.3, yaw: 0.2, expr: "smile", handL: [-0.35 - k * 0.15, 1.0 + k * 0.25, 0.3], handR: [0.35 + k * 0.15, 1.0 + k * 0.25, 0.3] }, f, 60); W.pastor.root.position.y = 0.2;
      show(W.jan, { x: -29.78, z: -7.5, yaw: Math.PI + 0.1, expr: k > 0.5 ? "smile" : "curious", handL: [-0.22, 0.62, 0.06], handR: [0.22, 0.62, 0.06] }, f, 2); W.jan.root.position.y = SW;
    } },
  // 17 "His drawings are so complicated, the Patent Office can't figure them out." the clerk turns the sheet round and round
  { id: 17, set: "P", light: "room", w: 103, dof: 9, focus: [0, 1.35, -0.4],
    cam: (t) => crept(C([0.3, 1.62, 1.35], [0.0, 1.22, -0.4], 44, 0.04), t, 0.003),
    stage: (W, t, f) => {
      const turn = sstep((t - 12) / 30) * Math.PI + sstep((t - 70) / 24) * Math.PI * 0.5;
      const hl: V3 = [-0.25, 0.98, 0.42], hr: V3 = [0.25, 0.98, 0.42];
      show(W.clerk, { x: 0, z: -0.6, yaw: 0, expr: t > 40 ? "nervous" : "curious", handL: hl, handR: hr, headTilt: Math.sin(turn) * 0.25, headPitch: 0.1 }, f, 70);
      const p = between(W.clerk, W.sets.P, hl, hr); W.drawP.visible = true; W.drawP.scale.setScalar(0.78); W.drawP.position.set(p.x, p.y + 0.06, p.z + 0.06); W.drawP.rotation.set(-0.75, 0, turn);
    } },
  // 18 "They send a man to Lynn just to watch it run." the examiner watches the machine work, jaw dropping
  { id: 18, set: "W", light: "room", w: 115, dof: 6, focus: [-1.72, 1.4, -0.62],
    cam: (t, L) => glide(C([-1.55, 1.5, 1.7], [-2.1, 1.3, -1.0], 48, 0.04), C([-1.6, 1.48, 1.35], [-2.1, 1.32, -1.0], 46, -0.02), t, 0, L),
    stage: (W, t, f) => {
      const run = sstep((t - rel(115, 123) + 4) / 10); W.machineW.setT(t, run);
      show(W.examiner, { x: -1.72, z: -0.62, yaw: face(-1.72, -0.62, -2.4, -1.3) + 1.3, expr: run > 0.6 ? "shock" : "curious", handL: [-0.2, 0.62, 0.08], handR: [0.15, 0.95, 0.3], headYaw: -0.5 + Math.sin(t * 0.55) * 0.12 * run, lean: -0.05 * run }, f, 45);
    } },
  // 19 "1883. Patent granted." ECU: the red stamp slams onto the patent (kick on "granted")
  { id: 19, set: "P", light: "room", w: 126, dof: 12, focus: [0, 0.86, 0.15],
    cam: (t) => snap(crept(C([0.18, 1.22, 0.78], [0.0, 0.86, 0.12], 40, -0.05), t, 0.002), t, rel(126, 130) - 2, 0.85, 6),
    stage: (W, t, f) => {
      W.patent.visible = true; W.patent.position.set(0, 0.842, 0.12); W.patent.rotation.set(-Math.PI / 2, 0, 0);
      const hit = rel(126, 130); const y = t < hit - 8 ? 1.02 : t < hit ? 1.02 - sstep((t - hit + 8) / 8) * 0.16 : 0.86 + sstep((t - hit - 6) / 10) * 0.14;
      W.stamp.visible = true; W.stamp.position.set(0.04, y - 0.0, 0.14);
      show(W.clerk, { x: 0, z: -0.6, yaw: 0, expr: "smile", lean: 0.2, handR: [0.04, y + 0.18, 0.72], handL: [-0.2, 0.85, 0.4], headPitch: 0.4 }, f, 70);
    } },
  // 20 "His machine lasts up to seven hundred pairs a day," the machine runs; the shoe mountain grows; Jan grins
  { id: 20, set: "F", light: "room", w: 131, dof: 0,
    cam: (t, L) => glide(C([6.95, 1.45, 3.3], [6.95, 1.15, 0.3], 50, 0.04), C([7.0, 1.65, 2.9], [6.95, 1.2, 0.3], 48, -0.03), t, 0, L),
    stage: (W, t, f) => {
      W.machineF.setT(t * 1.6, 1); W.bigPile.show(Math.min(70, 8 + Math.floor(t * 0.4)));
      show(W.jan, { x: 7.42, z: 0.62, yaw: face(7.42, 0.62, 6.95, 3.3), expr: "smile", handL: [-0.25, 1.0, 0.25], handR: [0.2, 0.62, 0.08], bounce: Math.abs(Math.sin(t * 0.25)) * 0.02 }, f, 2);
    } },
  // 21 "and shoe prices fall by half." two customers at the counter hold up their new shoes, beaming
  { id: 21, set: "F", light: "room", w: 141, dof: 8, focus: [-7.0, 1.4, 3.1],
    cam: (t) => crept(C([-6.75, 1.5, 5.2], [-7.0, 1.3, 2.9], 44, 0.04), t, 0.003),
    stage: (W, t, f) => {
      W.coinsF.set(4);
      [[-7.35, 3.05], [-6.65, 3.15]].forEach(([x, z], i) => {
        const hr: V3 = [0.28 * (i ? -1 : 1), 1.02 + Math.abs(Math.sin(t * 0.3 + i)) * 0.04, 0.3];
        show(W.customers[i], { x, z, yaw: face(x, z, -6.75, 5.2) + (i ? 0.2 : -0.2), expr: "smile", handR: hr, handL: [-0.2, 0.62, 0.08] }, f, 90 + i);
        const s = W.shoesHeld[i]; s.visible = true; s.position.copy(handWorld(W.customers[i], W.sets.F, [hr[0], hr[1] + 0.05, hr[2] + 0.05])); s.rotation.set(0, W.customers[i].root.rotation.y + 1.2, 0.3);
      });
    } },
  // 22 "Six years later, tuberculosis kills him." the empty room in soft sunlight: the model alone on the table
  { id: 22, set: "W", light: "room", w: 147, dof: 9, focus: [0.35, 1.0, 0.1],
    cam: (t) => crept(C([0.85, 1.55, 1.7], [0.0, 1.0, -0.1], 42, -0.02), t, 0.0025),
    stage: (W) => { W.hatW.visible = true; } },
  // 23 "He's thirty six." his bowler hat and jacket on the hook
  { id: 23, set: "W", light: "room", w: 153, dof: 11, focus: [-0.3, 0.92, 0.12],
    cam: (t) => crept(C([0.05, 1.12, 0.98], [-0.2, 0.95, 0.1], 40, 0.03), t, 0.002),
    stage: (W) => { W.hatW.visible = true; } },
  // 24 "He leaves his shares to that one small church." the pastor holds up the share certificate before his flock
  { id: 24, set: "C", light: "church", w: 156, dof: 8, focus: [0, 1.5, -2.4],
    cam: (t) => crept(C([0.2, 1.62, 0.15], [0.0, 1.42, -2.4], 42, 0.03), t, 0.003),
    stage: (W, t, f) => {
      const k = sstep((t - 6) / 12), hr: V3 = [0.3, 1.0 + k * 0.25, 0.3];
      show(W.pastor, { x: 0, z: -2.4, yaw: 0, expr: k > 0.5 ? "smile" : "neutral", handR: hr, handL: [-0.2, 0.62, 0.08], headPitch: -0.05 * k }, f, 60);
      W.cert.visible = true; W.cert.position.copy(handWorld(W.pastor, W.sets.C, [hr[0], hr[1] + 0.13, hr[2] + 0.02]));
      W.flock.forEach((c, i) => { show(c, { ...SIT, x: [-1.6, -1.0, 1.0, 1.6][i], z: -0.5, yaw: Math.PI, expr: "curious" }, f, 80 + i); });
    } },
  // 25 "Years later, those shares pull it out of debt." the congregation jumps up and cheers
  { id: 25, set: "C", light: "church", w: 165, dof: 0,
    cam: (t, L) => glide(C([0.0, 1.6, -3.4], [0.0, 1.35, 0.3], 56, 0.03), C([0.0, 1.55, -3.1], [0.0, 1.38, 0.3], 54, -0.03), t, 0, L),
    stage: (W, t, f) => {
      W.flock.forEach((c, i) => {
        const up = sstep((t - 6 - i * 2) / 8), j = up * Math.abs(Math.sin(t * 0.5 + i)) * 0.05;
        show(c, { x: [-0.72, -0.26, 0.26, 0.72][i], z: [-0.1, -0.45, -0.45, -0.1][i], yaw: Math.PI, expr: up > 0.4 ? "smile" : "curious", bounce: j, handL: [-0.2 - up * 0.2, 0.62 + up * 1.15, 0.08 + up * 0.12], handR: [0.2 + up * 0.2, 0.62 + up * 1.15, 0.08 + up * 0.12] }, f, 80 + i);
      });
    } },
  // 26 "Be honest." the buyer turns from Jan to look straight at us, bills still in hand
  { id: 26, set: "W", light: "room", w: 174, dof: 10, focus: [0.95, 1.4, 0.55],
    cam: (t) => crept(C([1.15, 1.5, 1.85], [0.95, 1.42, 0.55], 40, 0.04), t, 0.003),
    stage: (W, t, f) => {
      const k = sstep(t / 10), y0 = face(BUY[0], BUY[2], 0, -0.6), y1 = face(BUY[0], BUY[2], 1.15, 1.85);
      const hr: V3 = [0.1, 1.05, 0.35];
      show(W.buyer, { x: BUY[0], z: BUY[2], yaw: lerp(y0, y1, k), expr: "stern", handR: hr, handL: [-0.2, 0.62, 0.08] }, f, 40);
      W.cash.visible = true; W.cash.position.copy(handWorld(W.buyer, W.sets.W, [hr[0], hr[1] + 0.06, hr[2] + 0.02])); W.cash.rotation.set(0, W.buyer.root.rotation.y, 0);
    } },
  // 27 "Would you have taken the fifty dollars?" he pushes the bills toward the lens, one brow up (snap on "fifty")
  { id: 27, set: "W", light: "room", w: 176, dof: 11, focus: [0.95, 1.42, 0.55],
    cam: (t) => snap(crept(C([1.12, 1.48, 1.75], [0.95, 1.38, 0.55], 42, -0.03), t, 0.0025), t, rel(176, 181) - 2, 0.85, 8),
    stage: (W, t, f) => {
      const k = sstep((t - 6) / 14), hr: V3 = [0.12, 1.12 + k * 0.12, 0.35 + k * 0.25];
      show(W.buyer, { x: BUY[0], z: BUY[2], yaw: face(BUY[0], BUY[2], 1.12, 1.75), expr: "curious", handR: hr, handL: [-0.2, 0.62, 0.08], headTilt: -0.12 }, f, 40);
      W.cash.visible = true; W.cash.position.copy(handWorld(W.buyer, W.sets.W, [hr[0], hr[1] + 0.06, hr[2] + 0.02])); W.cash.rotation.set(0, W.buyer.root.rotation.y, 0);
    } },
];

for (let i = 0; i < SHOTS.length; i++) { const s = SHOTS[i]; (s as any).a = i === 0 ? 0 : Math.max(0, ws(s.w) - (s.lead ?? 2)); }
export const shotA = (s: Shot) => (s as any).a as number;
export const shotB = (i: number) => (i + 1 < SHOTS.length ? shotA(SHOTS[i + 1]) : TOTAL);
export const shotIndexAt = (f: number) => { let k = 0; for (let i = 0; i < SHOTS.length; i++) if (f >= shotA(SHOTS[i])) k = i; return k; };
export const FLASH_AT = ws(16) - 2;
export const XFADE: Record<number, number> = { 22: 12, 24: 10 };
export const KICKS = (): number[] => [ws(15), ws(130), ws(82)];
export const kickAt = (f: number) => { let a = 0; for (const k of KICKS()) { const d = f - k; if (d >= 0 && d < 8) a += (d % 2 ? -1 : 1) * 0.04 * (1 - d / 8); } return a; };

export const camFor = (i: number, f: number, withKick = true): Cam => {
  const s = SHOTS[i];
  const t = f - shotA(s), L = shotB(i) - shotA(s);
  const c = s.cam(t, L);
  const ox = SET_X[s.set];
  const k = withKick ? kickAt(f) : 0;
  return { ...c, pos: [c.pos[0] + ox + k * 0.4, c.pos[1] + k * 0.25, c.pos[2]], look: [c.look[0] + ox, c.look[1], c.look[2]], roll: c.roll + k * 0.3 };
};
