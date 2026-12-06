// Timeline of "His Own Blood Wasn't Allowed" (Dr. Charles R. Drew): shots anchored to the dialogue words (words.ts),
// Look v2 camera grammar (hard cuts into inserts, snap zooms, creeping holds, rolls, kicks), bright sets, dialogue
// format (narrator bridges, characters speak in medium close-ups with the mouth in the upper half of the frame).
import * as THREE from "three";
import { WORDS, AUDIO_END, talkAt } from "./words";
import type { World, SetId } from "./world";
import { SET_X, WARD_X } from "./world";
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
/** put a prop in a character's hand (prop centre ~dy below the hand) */
const inHand = (W: World, c: Char3D, set: SetId, h: V3, o: THREE.Object3D, dy = -0.12, ry = 0) => { if (o.parent !== W.sets[set]) W.sets[set].add(o); o.visible = true; o.position.copy(handWorld(c, W.sets[set], h)); o.position.y += dy; o.rotation.set(0, ry, 0); };

// ---------- staging blocks ----------
const SIT: Pose = { bounce: -0.05, footL: [-0.11, 0, 0.3], footR: [0.11, 0, 0.3], handL: [-0.13, 0.64, 0.26], handR: [0.13, 0.64, 0.26] };
const DREW_L: V3 = [0.05, 0, -0.75], NURSE_L: V3 = [1.2, 0, -0.75];
const drewLab = (W: World, f: number, p: Pose = {}) => show(W.drew, { x: DREW_L[0], z: DREW_L[2], yaw: 0.3, expr: "neutral", handL: [-0.2, 0.95, 0.3], handR: [0.2, 0.95, 0.3], ...p }, f, 2);
const nurseLab = (W: World, f: number, p: Pose = {}) => show(W.nurse, { x: NURSE_L[0], z: NURSE_L[2], yaw: -0.45, headYaw: -0.25, expr: "nervous", ...p }, f, 7);
/** donor i sitting on the edge of cot i (back row), arm out to the drip stand */
const donorSit = (W: World, i: number, ci: number, t: number, f: number, p: Pose = {}) => {
  show(W.donors[i], { ...SIT, x: WARD_X(ci) + 0.35, z: -1.42, yaw: 0, expr: i % 2 ? "smile" : "relief", handL: [-0.42, 0.78, 0.12], handR: [0.12, 0.66, 0.22], headYaw: Math.sin(t * 0.03 + i) * 0.15, ...p }, f, 20 + i);
  W.donors[i].root.position.y = 0.12;
};
const SW = 0.16; // sidewalk top
const DESK_O = { drew: [0, -0.75] as [number, number], off: [0.35, 0.85] as [number, number] };
const offFront = (W: World, f: number, p: Pose = {}) => show(W.official, { x: DESK_O.off[0], z: DESK_O.off[1], yaw: Math.PI + 0.25, expr: "stern", handL: [-0.22, 0.62, 0.06], handR: [0.22, 0.62, 0.06], ...p }, f, 9);
const drewDesk = (W: World, f: number, p: Pose = {}) => show(W.drewS, { x: DESK_O.drew[0], z: DESK_O.drew[1], yaw: 0.2, expr: "neutral", handL: [-0.22, 0.85, 0.32], handR: [0.22, 0.85, 0.32], ...p }, f, 3);
const queue = (W: World, t: number, f: number, n = 6) => {
  for (let i = 0; i < n; i++) {
    const x = -4.0 - i * 0.95, z = 3.9 + (i % 2) * 0.12;
    show(W.donors[i], { x, z, yaw: Math.PI / 2, expr: i % 2 ? "smile" : "curious", headYaw: Math.sin(t * 0.05 + i) * 0.2, handL: [-0.22, 0.62, 0.06], handR: [0.22, 0.62, 0.06], bounce: Math.sin(t * 0.08 + i) * 0.006 }, f, 30 + i);
  }
};

export const SHOTS: Shot[] = [
  // NARRATOR "He built the blood bank that saved soldiers." low glide over the bottle rack to Drew holding a bottle up
  { id: 1, set: "L", light: "room", w: 0, lead: 0, dof: 0,
    cam: (t, L) => glide(C([0.9, 1.05, 2.4], [0.05, 1.15, -0.6], 48, 0.04), C([0.5, 1.25, 1.85], [0.05, 1.18, -0.7], 44, -0.02), t, 0, L),
    stage: (W, t, f) => {
      const k = sstep((t - 8) / 14);
      drewLab(W, f, { yaw: 0.1, expr: "smile", handR: [0.34, 1.0 + k * 0.12, 0.36], headPitch: -0.05 });
      inHand(W, W.drew, "L", [0.34, 1.0 + k * 0.12, 0.36], W.held, -0.12);
    } },
  // NARRATOR "Then the military said ..." the ward: Drew on a cot, sleeve ready; an official holds up a flat palm
  { id: 2, set: "L", light: "room", w: 8, dof: 8, focus: [WARD_X(1), 1.3, -1.2],
    cam: (t) => crept(C([WARD_X(1) + 0.6, 1.4, 1.5], [WARD_X(1) + 0.42, 1.12, -1.15], 52, 0.03), t, 0.002),
    stage: (W, t, f) => {
      show(W.drew, { ...SIT, x: WARD_X(1) - 0.1, z: -1.42, yaw: 0.5, expr: "curious", handL: [-0.4, 0.8, 0.2], handR: [0.14, 0.66, 0.22] }, f, 2); W.drew.root.position.y = 0.12;
      show(W.official, { x: WARD_X(1) + 0.75, z: -0.9, yaw: face(WARD_X(1) + 0.75, -0.9, WARD_X(1), -1.4), expr: "stern", handR: [0.18, 1.2, 0.36], handL: [-0.22, 0.62, 0.06] }, f, 9);
    } },
  // NARRATOR "... his own blood wasn't allowed in it." snap zoom into Drew's shocked face
  { id: 3, set: "L", light: "room", w: 14, dof: 12, focus: [WARD_X(1) - 0.1, 1.45, -1.42],
    cam: (t) => snap(C([WARD_X(1) + 0.55, 1.42, -0.2], [WARD_X(1) - 0.1, 1.28, -1.42], 42, -0.04), t, 4, 0.82, 8),
    stage: (W, t, f) => {
      show(W.drew, { ...SIT, x: WARD_X(1) - 0.1, z: -1.42, yaw: 0.5, expr: "shock", bounce: -0.05 + (t > 4 && t < 9 ? 0.03 : 0), handL: [-0.4, 0.8, 0.2], handR: [0.14, 0.66, 0.22] }, f, 2); W.drew.root.position.y = 0.12;
    } },
  // NARRATOR "New York, nineteen forty." sunny street, crane down
  { id: 4, set: "A", light: "sun", w: 19, dof: 0,
    cam: (t, L) => glide(C([-6, 6.5, 4.5], [8, 3.5, -3], 52, 0), C([-4, 2.6, 4.2], [8, 2.4, -1], 48, -0.03), t, 0, L + 10),
    stage: (W, t, f) => {
      W.truck.g.visible = false;
      for (let i = 0; i < 5; i++) { const dir = i % 2 ? -1 : 1, x = 6 + i * 3.2 + dir * t * 0.035; show(W.donors[i], { x, z: i % 2 ? 7.0 : 7.9, yaw: dir * Math.PI / 2, walk: t / 22 + i * 0.37, expr: "smile" }, f, 20 + i); W.donors[i].root.position.y = SW; }
    } },
  // NARRATOR "Britain is being bombed. It needs blood." the harbour: dockers carry crates past the steamer
  { id: 5, set: "H", light: "sun", w: 23, dof: 0,
    cam: (t, L) => glide(C([-10, 1.9, 8.6], [-1, 2.8, 0], 48, 0.03), C([-8.6, 2.2, 8.2], [0, 3.2, 0], 46, -0.02), t, 0, L),
    stage: (W, t, f) => {
      for (let i = 0; i < 2; i++) { const x = -8.4 + i * 1.6 + t * 0.03; const h: V3 = [0, 1.0, 0.3];
        show(W.dockers[i], { x, z: 5.6 + i * 0.5, yaw: Math.PI / 2, walk: t / 18 + i * 0.5, expr: "grit", handL: [-0.2, 1.0, 0.3], handR: [0.2, 1.0, 0.3], lean: 0.08 }, f, 40 + i);
        W.dockers[i].root.position.y = 0.6; inHand(W, W.dockers[i], "H", h, W.carried[i], -0.14, Math.PI / 2); }
    } },
  // NURSE "Doctor Drew, every hospital does it differently." medium close-up over the bench
  { id: 6, set: "L", light: "room", w: 30, dof: 10, focus: [NURSE_L[0], 1.4, NURSE_L[2]],
    cam: (t) => crept(C([1.62, 1.44, 0.85], [1.18, 1.12, -0.75], 50, 0.02), t, 0.0025),
    stage: (W, t, f) => {
      nurseLab(W, f, { talk: talkAt("NURSE", f), handR: [0.0, 1.0, 0.45], handL: [-0.2, 0.95, 0.28] });
      W.badBottle.visible = true; W.badBottle.position.set(1.0, 0.9, 0.2);
      drewLab(W, f, { expr: "curious", headYaw: 0.2 });
    } },
  // NURSE "Some of this blood is contaminated." insert: the cloudy bottle, snap in
  { id: 7, set: "L", light: "room", w: 37, dof: 13, focus: [1.0, 1.0, 0.2],
    cam: (t) => snap(C([1.2, 1.14, 0.72], [1.0, 1.0, 0.2], 40, 0.05), t, 6, 0.75, 8),
    stage: (W, t, f) => {
      nurseLab(W, f, { talk: talkAt("NURSE", f), handR: [-0.05, 1.0 + Math.sin(t * 0.2) * 0.01, 0.42], handL: [-0.2, 0.95, 0.28] });
      W.badBottle.visible = true; W.badBottle.position.set(1.0, 0.9, 0.2);
    } },
  // DREW "Then we do it one way." medium close-up, one finger up
  { id: 8, set: "L", light: "room", w: 43, dof: 10, focus: [DREW_L[0], 1.4, DREW_L[2]],
    cam: (t) => crept(C([0.45, 1.44, 0.85], [0.04, 1.12, -0.75], 50, -0.02), t, 0.0025),
    stage: (W, t, f) => {
      const k = sstep((t - 6) / 8);
      drewLab(W, f, { yaw: 0.25, expr: "stern", talk: talkAt("DREW", f), handR: [0.3, 1.0 + k * 0.28, 0.28], handL: [-0.2, 0.95, 0.3], headYaw: 0.1 });
      nurseLab(W, f, { expr: "curious" });
    } },
  // DREW "Sterile." insert: the steam sterilizer
  { id: 9, set: "L", light: "room", w: 49, dof: 10, focus: [2.3, 1.3, -2.3],
    cam: (t) => snap(C([1.35, 1.55, -0.85], [2.3, 1.35, -2.3], 46, 0.04), t, 2, 0.85, 7),
    stage: (W, t, f) => { W.steam.update(t + 40, 1.2); drewLab(W, f); } },
  // DREW "Tested." Drew lifts a bottle to the light and checks it
  { id: 10, set: "L", light: "room", w: 50, dof: 11, focus: [DREW_L[0], 1.4, DREW_L[2]],
    cam: (t) => crept(C([-0.38, 1.42, 0.75], [0.05, 1.15, -0.75], 50, 0.03), t, 0.003),
    stage: (W, t, f) => {
      const h: V3 = [0.32, 1.18, 0.32];
      drewLab(W, f, { yaw: -0.2, expr: "curious", talk: talkAt("DREW", f), handR: h, headYaw: 0.3, headPitch: -0.05 });
      inHand(W, W.drew, "L", h, W.held, -0.12);
    } },
  // DREW "Every single bottle." tracking dolly along the line of bottles on the bench
  { id: 11, set: "L", light: "room", w: 51, dof: 12, focus: [0.0, 1.0, 0.2],
    cam: (t, L) => glide(C([-0.95, 1.04, 0.42], [0.4, 0.98, 0.18], 44, 0.03), C([-0.8, 1.06, 0.5], [0.4, 0.99, 0.18], 42, -0.02), t, 0, L),
    stage: (W, t, f) => { drewLab(W, f, { expr: "smile" }); } }, // dolly
  // NARRATOR "First Black American with a doctorate from Columbia." mortarboard + diploma by the window
  { id: 12, set: "L", light: "room", w: 54, dof: 9, focus: [3.6, 1.4, -1.7],
    cam: (t, L) => glide(C([4.15, 1.15, 0.2], [3.6, 1.3, -1.7], 42, -0.03), C([4.0, 1.25, -0.1], [3.6, 1.32, -1.7], 40, 0.02), t, 0, L),
    stage: (W, t, f) => {
      const h: V3 = [0.34, 1.2, 0.18];
      show(W.drew, { x: 3.6, z: -1.7, yaw: -0.15, expr: "smile", handR: h, handL: [-0.22, 0.62, 0.1], headTilt: 0.06 }, f, 2);
      W.mortar.visible = true; inHand(W, W.drew, "L", h, W.diploma, -0.02, 0.3);
    } },
  // NARRATOR "His thesis? Literally called Banked Blood." insert: the bound thesis, snap on "Banked"
  { id: 13, set: "L", light: "room", w: 62, dof: 14, focus: [0.55, 0.95, -0.08],
    cam: (t) => snap(C([0.66, 1.42, 0.42], [0.55, 0.93, -0.1], 40, -0.06), t, rel(62, 66), 0.62, 6),
    stage: (W, t, f) => { drewLab(W, f); } },
  // NARRATOR "Nearly fifteen thousand people donate." the donor ward, crane glide along the cots
  { id: 14, set: "L", light: "room", w: 68, dof: 0,
    cam: (t, L) => glide(C([5.1, 2.0, 0.35], [9.5, 0.9, -1.5], 46, 0.03), C([5.4, 1.8, 0.15], [9.9, 0.95, -1.5], 44, -0.02), t, 0, L),
    stage: (W, t, f) => {
      for (let i = 0; i < 5; i++) donorSit(W, i, i, t, f);
      show(W.nurse, { x: WARD_X(2) + 0.95, z: -0.95, yaw: face(WARD_X(2) + 0.95, -0.95, WARD_X(2) + 0.2, -1.4), expr: "smile", handR: [0.1, 1.0, 0.3] }, f, 7);
    } },
  // NARRATOR "The plasma crosses the ocean." the steamer sails out, crates on deck (camera follows the ship)
  { id: 15, set: "H", light: "sun", w: 73, dof: 0,
    cam: (t) => { const sx = -6 + t * 0.12; return C([sx + 6, 2.6, 4.6], [sx - 1, 4.5, -30], 46, 0.02, true); },
    stage: (W, t) => { W.shipH.position.set(-6 + t * 0.12, -0.4 + Math.sin(t * 0.08) * 0.05, -30); W.shipH.rotation.z = Math.sin(t * 0.06) * 0.01; } },
  // DREW "Next, we put the blood bank on wheels." Drew pats the bloodmobile
  { id: 16, set: "A", light: "sun", w: 78, dof: 9, focus: [0.2, 1.4, 5.3],
    cam: (t) => crept(C([0.95, 1.5, 7.3], [0.2, 1.15, 5.3], 50, 0.02), t, 0.0025),
    stage: (W, t, f) => {
      const k = Math.max(0, Math.sin(t * 0.25)) * 0.03;
      show(W.drew, { x: 0.2, z: 5.3, yaw: 0.25, expr: "smile", talk: talkAt("DREW", f), handL: [-0.3, 1.1 + k, -0.25], handR: [0.22, 0.9, 0.28] }, f, 2);
    } },
  // DREW "If people can't reach it," the bloodmobile drives down the street (camera tracks it)
  { id: 17, set: "A", light: "sun", w: 86, dof: 0,
    cam: (t) => { const x = -18 + t * 0.19; return C([x + 6, 1.6, 8.6], [x + 0.5, 1.5, 3.6], 42, 0.02, true); },
    stage: (W, t) => { const x = -18 + t * 0.19; W.truck.g.position.set(x, 0, 3.6); W.truck.setRoll(x); } },
  // DREW "we drive it to them." wide: the truck parked, a line of donors at its rear door, Drew waves them in
  { id: 18, set: "A", light: "sun", w: 91, dof: 0,
    cam: (t) => crept(C([2.2, 3.4, 8.9], [-4.5, 1.0, 4.0], 46, -0.03), t, 0.002),
    stage: (W, t, f) => {
      queue(W, t, f);
      const wv = Math.sin(t * 0.4) * 0.08;
      show(W.drew, { x: -3.3, z: 5.2, yaw: 0.6, expr: "smile", talk: talkAt("DREW", f), handR: [0.45, 1.55 + wv, 0.05], handL: [-0.22, 0.62, 0.06] }, f, 2);
    } },
  // NARRATOR "Nineteen forty one. Drew runs the Red Cross blood bank." the office, Drew busy at his desk
  { id: 19, set: "O", light: "room", w: 96, dof: 0,
    cam: (t, L) => glide(C([-1.9, 1.7, 2.6], [0.0, 1.0, -0.6], 46, 0.03), C([-1.4, 1.55, 2.1], [0.0, 1.05, -0.6], 42, -0.02), t, 0, L),
    stage: (W, t, f) => {
      const w = Math.sin(t * 0.5) * 0.02;
      show(W.drewS, { ...SIT, x: 0, z: -0.82, yaw: 0, expr: "smile", headPitch: 0.25, handR: [0.12 + w, 0.84, 0.42], handL: [-0.2, 0.84, 0.36] }, f, 3);
    } },
  // NARRATOR "Then an order arrives." insert: an envelope-letter slides onto the desk
  { id: 20, set: "O", light: "room", w: 106, dof: 12, focus: [0.05, 0.82, 0.1],
    cam: (t) => snap(C([0.3, 1.3, 0.62], [0.05, 0.82, 0.05], 40, 0.05), t, 8, 0.8, 7),
    stage: (W, t, f) => {
      const k = sstep(t / 14);
      W.letter.visible = true; W.letter.position.set(0.05, 0.806, lerp(0.75, 0.12, k)); W.letter.rotation.set(-Math.PI / 2, 0, 0.15 * (1 - k));
      offFront(W, f, { x: 0.35, z: 0.95, lean: 0.25, handR: [0.02, 0.9, lerp(0.75, 0.6, k)] });
      show(W.drewS, { ...SIT, x: 0, z: -0.82, yaw: 0, expr: "curious", headPitch: 0.35 }, f, 3);
    } },
  // OFFICIAL "The military says no blood from Black donors." medium close-up over Drew's shoulder, reading the letter
  { id: 21, set: "O", light: "room", w: 110, dof: 10, focus: [0.35, 1.4, 0.85],
    cam: (t) => crept(C([0.8, 1.46, -0.55], [0.37, 1.13, 0.85], 50, 0.02), t, 0.0025),
    stage: (W, t, f) => {
      const h: V3 = [0.12, 1.02, 0.34];
      offFront(W, f, { expr: "stern", talk: talkAt("OFFICIAL", f), handR: h, handL: [-0.15, 1.0, 0.33], headPitch: 0.12 });
      W.letter.visible = true; W.letter.position.copy(handWorldSafe(W, h)); W.letter.rotation.set(-0.35, W.official.root.rotation.y, 0);
    } },
  // DREW "So I can't even give blood to my own blood bank?" Drew stands, medium close-up from the visitor side
  { id: 22, set: "O", light: "room", w: 118, dof: 10, focus: [0, 1.4, -0.75],
    cam: (t) => crept(C([-0.5, 1.46, 0.9], [-0.02, 1.13, -0.75], 50, -0.02), t, 0.0025),
    stage: (W, t, f) => { drewDesk(W, f, { expr: t < 25 ? "shock" : "stern", talk: talkAt("DREW", f), handR: [0.3, 1.0, 0.28], handL: [-0.12, 1.02, 0.28], headTilt: -0.05 }); } },
  // OFFICIAL "Fine. You can give." open palms, a shrug
  { id: 23, set: "O", light: "room", w: 129, dof: 10, focus: [0.35, 1.4, 0.85],
    cam: (t) => crept(C([0.82, 1.46, -0.5], [0.37, 1.13, 0.85], 50, 0.02), t, 0.003),
    stage: (W, t, f) => { const k = sstep((t - 2) / 8); offFront(W, f, { expr: "nervous", talk: talkAt("OFFICIAL", f), handL: [-0.32, 0.8 + k * 0.2, 0.25], handR: [0.32, 0.8 + k * 0.2, 0.25], bounce: k * 0.015 }); } },
  // OFFICIAL "But we keep it separate." (cover shot) low over the desk from Drew's side: two identical bottles slide
  // apart while the official, behind them, chops the air with both hands
  { id: 24, set: "O", light: "room", w: 133, dof: 7, focus: [0.03, 0.95, 0.12],
    cam: (t) => crept(C([0.03, 1.0, -0.78], [0.03, 1.03, 0.6], 48, 0), t, 0.002),
    stage: (W, t, f) => {
      const k = sstep((t - 6) / 14), gap = lerp(0.035, 0.095, k);
      offFront(W, f, { x: 0.03, z: 1.05, yaw: Math.PI, expr: "stern", talk: talkAt("OFFICIAL", f), handL: [-0.12 - k * 0.2, 1.0, 0.32], handR: [0.12 + k * 0.2, 1.0, 0.32] });
      for (let i = 0; i < 2; i++) { W.pair[i].visible = true; W.pair[i].position.set(0.03 + (i ? gap : -gap), 0.8, 0.12); W.pair[i].rotation.set(0, 0.4, 0); }
    } },
  // DREW "Blood is blood." Drew holds the two identical bottles up side by side
  { id: 25, set: "O", light: "room", w: 138, dof: 10, focus: [0, 1.4, -0.75],
    cam: (t) => crept(C([-0.45, 1.44, 0.9], [-0.02, 1.1, -0.75], 50, -0.02), t, 0.003),
    stage: (W, t, f) => {
      const hl: V3 = [-0.25, 0.98, 0.3], hr: V3 = [0.25, 0.98, 0.3];
      drewDesk(W, f, { expr: "stern", talk: talkAt("DREW", f), handL: hl, handR: hr });
      inHand(W, W.drewS, "O", hl, W.pair[0], -0.12); inHand(W, W.drewS, "O", hr, W.pair[1], -0.12);
    } },
  // DREW "There is no scientific basis for this." low angle, closer, a hit on "basis"
  { id: 26, set: "O", light: "room", w: 141, dof: 12, focus: [0, 1.4, -0.75],
    cam: (t) => crept(C([0.32, 1.22, 0.62], [0.0, 1.2, -0.75], 48, 0.05), t, 0.003),
    stage: (W, t, f) => {
      const k = sstep((t - rel(141, 145) + 4) / 5);
      drewDesk(W, f, { expr: "grit", talk: talkAt("DREW", f), lean: 0.05 + k * 0.06, handR: [0.22, lerp(1.05, 0.86, k), 0.4], handL: [-0.2, 0.85, 0.35] });
      for (let i = 0; i < 2; i++) { W.pair[i].visible = true; W.pair[i].position.set(-0.25 + i * 0.5, 0.8, 0.2); }
    } },
  // NARRATOR "Even the Red Cross admits there's no science behind it." the official, sweating, shrugs
  { id: 27, set: "O", light: "room", w: 148, dof: 8, focus: [0.35, 1.4, 0.85],
    cam: (t, L) => glide(C([1.25, 1.5, -0.45], [0.35, 1.15, 0.85], 52, 0.03), C([1.0, 1.46, -0.5], [0.35, 1.15, 0.85], 48, 0.0), t, 0, L),
    stage: (W, t, f) => { offFront(W, f, { expr: "nervous", headYaw: -0.3, headTilt: 0.12, handL: [-0.3, 0.92, 0.2], handR: [0.3, 0.92, 0.2] }); } },
  // NARRATOR "The rule stays." insert: the rubber stamp slams onto the order
  { id: 28, set: "O", light: "room", w: 158, dof: 12, focus: [0.15, 0.82, 0.12],
    cam: (t) => C([0.42, 1.22, 0.62], [0.15, 0.85, 0.1], 38, 0.04),
    stage: (W, t, f) => {
      const hit = rel(158, 160) - 2, k = t < hit ? sstep((t - (hit - 7)) / 7) : 1 - sstep((t - hit - 4) / 8);
      W.letter.visible = true; W.letter.position.set(0.12, 0.806, 0.12); W.letter.rotation.set(-Math.PI / 2, 0, 0.1);
      W.stampO.visible = true; W.stampO.position.set(0.16, lerp(1.08, 0.808, k), 0.14);
      W.stampMark.visible = t >= hit; W.stampMark.position.set(0.16, 0.808, 0.14); W.stampMark.rotation.set(-Math.PI / 2, 0, 0);
    } },
  // NARRATOR "So he quits." Drew takes his hat and walks out through the door
  { id: 29, set: "O", light: "room", w: 161, dof: 0,
    cam: (t) => crept(C([-2.1, 1.65, 2.2], [1.8, 1.2, -1.9], 44, -0.02), t, 0.002),
    stage: (W, t, f) => {
      const k = clamp01(t / 50), x = lerp(0.9, 2.95, k), z = lerp(0.2, -2.1, k);
      show(W.drewS, { x, z, yaw: face(0.9, 0.2, 2.95, -2.3), walk: t / 16, expr: "stern" }, f, 3);
      W.doorO.leaf.rotation.y = -1.3 * sstep((t - 10) / 16);
      offFront(W, f, { x: -1.3, z: -0.4, yaw: face(-1.3, -0.4, x, z), expr: "nervous" });
    } },
  // NARRATOR "Have you ever given blood? Yes or no." back at the bloodmobile: Drew smiles to camera, donors in line
  { id: 30, set: "A", light: "sun", w: 164, dof: 7, focus: [-2.4, 1.4, 5.6],
    cam: (t) => crept(C([-1.55, 1.5, 7.6], [-2.6, 1.15, 5.0], 42, 0.02), t, 0.0025),
    stage: (W, t, f) => {
      queue(W, t, f);
      show(W.drew, { x: -2.4, z: 5.6, yaw: 0.35, expr: "smile", handR: [0.3, 1.0, 0.25], handL: [-0.22, 0.62, 0.06], headTilt: 0.05 }, f, 2);
    } },
];

/** world position of the official's hand (set O) */
function handWorldSafe(W: World, h: V3) { return handWorld(W.official, W.sets.O, h); }

for (let i = 0; i < SHOTS.length; i++) { const s = SHOTS[i]; (s as any).a = i === 0 ? 0 : Math.max(0, ws(s.w) - (s.lead ?? 2)); }
export const shotA = (s: Shot) => (s as any).a as number;
export const shotB = (i: number) => (i + 1 < SHOTS.length ? shotA(SHOTS[i + 1]) : TOTAL);
export const shotIndexAt = (f: number) => { let k = 0; for (let i = 0; i < SHOTS.length; i++) if (f >= shotA(SHOTS[i])) k = i; return k; };
export const FLASH_AT = ws(19) - 2;
export const XFADE: Record<number, number> = { 19: 8 };
export const KICKS = (): number[] => [ws(14), ws(66), ws(145) - 1, ws(160) - 2];
export const kickAt = (f: number) => { let a = 0; for (const k of KICKS()) { const d = f - k; if (d >= 0 && d < 8) a += (d % 2 ? -1 : 1) * 0.04 * (1 - d / 8); } return a; };

export const camFor = (i: number, f: number, withKick = true): Cam => {
  const s = SHOTS[i];
  const t = f - shotA(s), L = shotB(i) - shotA(s);
  const c = s.cam(t, L);
  const ox = SET_X[s.set];
  const k = withKick ? kickAt(f) : 0;
  return { ...c, pos: [c.pos[0] + ox + k * 0.4, c.pos[1] + k * 0.25, c.pos[2]], look: [c.look[0] + ox, c.look[1], c.look[2]], roll: c.roll + k * 0.3 };
};
