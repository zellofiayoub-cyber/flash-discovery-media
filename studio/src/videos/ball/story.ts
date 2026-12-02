// Timeline of "The Cure With Someone Else's Name On It" (Alice Ball): shots anchored to the narration words
// (words.ts), Look v2 camera grammar (hard cuts into close-ups, whips, snap zooms, creeping holds, rolls, kicks).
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
export type Light = "dusk" | "ward" | "lab" | "day" | "dark" | "labdim";
export type Cam = { pos: V3; look: V3; fov: number; roll: number; track?: boolean };

export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const sstep = (x: number) => { const u = clamp01(x); return u * u * u * (u * (6 * u - 15) + 10); };
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const lv = (a: V3, b: V3, k: number): V3 => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
const creep = (pos: V3, look: V3, t: number, rate = 0.0025): V3 => { const k = Math.min(0.5, rate * t); return lv(pos, look, k); };
const C = (pos: V3, look: V3, fov = 40, roll = 0, track = false): Cam => ({ pos, look, fov, roll, track });
const glide = (a: Cam, b: Cam, t: number, t0: number, dur: number): Cam => {
  const k = sstep((t - t0) / dur);
  return { pos: lv(a.pos, b.pos, k), look: lv(a.look, b.look, k), fov: lerp(a.fov, b.fov, k), roll: lerp(a.roll, b.roll, k), track: k > 0 && k < 1 ? false : b.track };
};
const snap = (c: Cam, t: number, t0: number, k = 0.65, n = 7): Cam => ({ ...c, fov: c.fov * lerp(1, k, sstep((t - t0) / n)) });

export type Shot = {
  id: number; set: SetId; light: Light; w: number; lead?: number;
  cam: (t: number, L: number) => Cam;
  stage: (W: World, t: number, f: number) => void;
  dof?: number; focus?: V3;
};

const show = (c: Char3D, p: Pose, f: number, seed = 1) => { c.root.visible = true; c.pose({ blink: blinkAt(f, seed), ...p }); };
const orb = (sx: number, sz: number, a: number, d: number, h: number, ly: number, fov = 40, roll = 0, track = false): Cam =>
  C([sx + Math.sin(a) * d, h, sz + Math.cos(a) * d], [sx, ly, sz], fov, roll, track);
const crept = (c: Cam, t: number, rate = 0.0025): Cam => ({ ...c, pos: creep(c.pos, c.look, t, rate) });
const face = (x: number, z: number, tx: number, tz: number) => Math.atan2(tx - x, tz - z);
const rel = (i: number, j: number) => ws(j) - ws(i); // frames between two words

// ---------- staging blocks ----------
/** the boat on the water at (bx,bz) heading yaw, the rower rowing and the exile at the stern holding her bundle */
const boatScene = (W: World, t: number, f: number, bx: number, bz: number, yaw: number, exileExpr: Pose["expr"] = "nervous", exileLook = 0) => {
  const B = W.boat; B.g.visible = true;
  const bob = Math.sin(t * 0.12) * 0.04;
  B.g.position.set(bx, -0.15 + bob, bz); B.g.rotation.set(Math.sin(t * 0.09) * 0.03, yaw, Math.sin(t * 0.11) * 0.025);
  const row = Math.sin(t * 0.16);
  B.oars.forEach((o, i) => { o.rotation.y = (i ? -1 : 1) * row * 0.45; o.rotation.x = (i ? 1 : -1) * (0.15 + Math.max(0, Math.cos(t * 0.16)) * 0.12); });
  // body-space helpers: points along the boat axis
  const along = (d: number): [number, number] => [bx + Math.cos(yaw) * d, bz - Math.sin(yaw) * d];
  const [rx, rz] = along(0.25);
  show(W.rower, { x: rx, z: rz, yaw: yaw - Math.PI / 2, bounce: -0.28 + bob, lean: 0.25 + row * 0.25, handL: [-0.25, 0.7, 0.35 + row * 0.15], handR: [0.25, 0.7, 0.35 + row * 0.15], expr: "stern", footL: [-0.12, 0.3, 0.35], footR: [0.12, 0.3, 0.35] }, f, 7);
  const [ex, ez] = along(-1.35);
  show(W.exile, { x: ex, z: ez, yaw: yaw + Math.PI / 2 + exileLook, bounce: -0.3 + bob, expr: exileExpr, handL: [-0.12, 0.72, 0.24], handR: [0.12, 0.72, 0.24], headPitch: 0.08, footL: [-0.12, 0.3, 0.35], footR: [0.12, 0.3, 0.35] }, f, 8);
  W.bundle.visible = true;
};

/** where the exile sits for a boat at (bx,bz) with heading yaw, and the direction she faces */
const exileAt = (bx: number, bz: number, yaw: number) => ({ x: bx - Math.cos(yaw) * 1.35, z: bz + Math.sin(yaw) * 1.35, face: yaw + Math.PI / 2 });
const BOAT_YAW = Math.PI / 2 + 0.25;
const AB: V3 = [-0.15, 0, 1.12]; // Alice's spot in front of the main bench
const BED: V3 = [2.75, 0, 0]; // patient sits on the edge of the bed at x=3.2,z=0, facing the aisle (-x)

export const SHOTS: Shot[] = [
  // 1 "In 1915 Hawaii, leprosy meant exile." low over the water: the boat rows toward the dark shore, she looks back at us
  { id: 1, set: "A", light: "dusk", w: 0, lead: 0, dof: 7,
    cam: (t) => { const e = exileAt(0.3, 3.6 - t * 0.008, BOAT_YAW); return crept(orb(e.x, e.z, e.face - 0.8, 3.3, 1.65, 0.95, 40, -0.04), t, 0.0035); },
    stage: (W, t, f) => { boatScene(W, t, f, 0.3, 3.6 - t * 0.008, BOAT_YAW, "nervous", 0.0); } },
  // 2 "To a remote peninsula." aerial: the tiny settlement under enormous cliffs
  { id: 2, set: "A", light: "dusk", w: 6,
    cam: (t, L) => glide(C([26, 18, 46], [0, 50, -150], 48, 0.03), C([20, 24, 38], [0, 62, -170], 46, -0.02), t, 0, L + 10),
    stage: (W, t, f) => { boatScene(W, t + 80, f, 0.3, 2.0, BOAT_YAW, "nervous"); } },
  // 3 "For life." snap in on her face; the boat touches the pier
  { id: 3, set: "A", light: "dusk", w: 10, dof: 13,
    cam: (t) => { const e = exileAt(0.3, 1.6, BOAT_YAW); const c = crept(orb(e.x, e.z, e.face + 0.35, 1.9, 1.15, 0.98, 40, 0.05), t, 0.002); return snap(c, t, 3, 0.72, 7); },
    stage: (W, t, f) => { boatScene(W, 120 + t, f, 0.3, 1.6, BOAT_YAW, "nervous", 0.0); } },
  // 4 "The best medicine came from a tree." low under the chaulmoogra tree, tilting up the trunk to the fruit
  { id: 4, set: "D", light: "day", w: 12,
    cam: (t, L) => glide(C([2.2, 1.3, 14.5], [6, 3.0, 4], 44, 0.04), C([2.6, 1.5, 13.2], [6, 5.0, 4], 44, -0.04), t, 0, L),
    stage: () => {} },
  // 5 "Chaulmoogra oil." hard cut ECU: the bottle pours a slow golden drop into the spoon
  { id: 5, set: "B", light: "ward", w: 19, lead: 1, dof: 15, focus: [2.25, 0.9, 1.05],
    cam: (t) => crept(C([1.62, 1.12, 1.85], [2.22, 0.92, 1.05], 38, 0.06), t, 0.002),
    stage: (W, t) => { W.bottleB.position.set(2.25, 1.02, 1.05); W.bottleB.rotation.set(0, 0, 1.9 - Math.sin(t * 0.05) * 0.1); W.spoon.visible = true; W.spoon.position.set(2.2, 0.86, 1.08); W.spoon.rotation.set(0, 0.5, 0); } },
  // 6 "Swallow it, and it was so bitter you threw up." patient swallows, then lunges for the bucket
  { id: 6, set: "B", light: "ward", w: 21, dof: 9,
    cam: (t) => crept(orb(BED[0], BED[2], -1.35, 1.9, 1.25, 1.05, 40, 0.04), t, 0.003),
    stage: (W, t, f) => {
      const gag = rel(21, 29) - 4, k = clamp01((t - gag) / 6);
      show(W.patient, { x: BED[0] + 0.45, z: BED[2], yaw: -Math.PI / 2, bounce: 0.12 - k * 0.1, lean: k * 0.8, expr: t < 14 ? "neutral" : t < gag ? "grit" : "shock",
        handR: t < 16 ? [0.05, 1.18, 0.25] : [0.22, 0.75, 0.25 + k * 0.2], handL: [-0.25, 0.7, 0.2 + k * 0.2], headPitch: k * 0.4, footL: [-0.12, 0, 0.35], footR: [0.12, 0, 0.35] }, f, 30);
      W.spoon.visible = t < 16; if (t < 16) { W.spoon.position.set(BED[0] + 0.2, 1.17, BED[2] + 0.05); W.spoon.rotation.set(0, Math.PI / 2, 0.3); }
      W.bucketB.position.set(BED[0] - 0.25, 0, BED[2]);
      show(W.nurse, { x: BED[0] - 0.55, z: BED[2] + 0.75, yaw: face(BED[0] - 0.55, BED[2] + 0.75, BED[0] + 0.4, BED[2]), expr: t < gag ? "smile" : "shock", handR: [0.2, 0.95, 0.3], handL: [-0.2, 0.62, 0.1] }, f, 31);
      W.bottleB.position.set(BED[0] - 0.15, 0.95, BED[2] + 0.5); W.bottleB.rotation.set(0, 0, 0); W.bottleB.visible = false;
    } },
  // 7 "Inject it, and it sat under your skin in painful lumps." insert: the syringe goes in, lumps swell
  { id: 7, set: "B", light: "ward", w: 31, dof: 13, focus: [-1.5, 0.95, 5.0],
    cam: (t) => crept(C([-0.85, 1.4, 5.75], [-1.5, 0.94, 4.95], 40, -0.06), t, 0.0025),
    stage: (W, t) => {
      const inj = sstep(t / 10), out = sstep((t - 62) / 8);
      W.syringe.visible = true; W.syringe.position.set(-1.56, 1.1 + 0.22 * (1 - inj) + out * 0.4, 4.82); W.syringe.rotation.set(0.25, 0, 0.75);
      const sw = sstep((t - rel(31, 36)) / 14);
      W.lumps.forEach((l, i) => l.scale.setScalar(0.2 + sw * (1.0 + 0.25 * Math.sin(i * 2.3)) * (1 + 0.05 * Math.sin(t * 0.4 + i))));
    } },
  // 8 "Then a chemist walked in." low angle, the lab door: Alice strides in, the flasks in the foreground
  { id: 8, set: "C", light: "lab", w: 42, dof: 7,
    cam: (t) => crept(C([-1.6, 1.05, 1.9], [3.6, 1.5, 3.0], 40, 0.04), t, 0.002),
    stage: (W, t, f) => {
      const x = 4.4 - Math.min(1, t / 50) * 2.2;
      show(W.alice, { x, z: 3.1, yaw: face(x, 3.1, -1.6, 1.9), walk: t < 50 ? t / 22 : undefined, expr: "smile", handL: [-0.22, 0.62, 0.1], handR: [0.2, 0.85, 0.3] }, f, 40);
    } },
  // 9 "Alice Ball. Twenty-three years old." push in to her face at the bench, she looks up
  { id: 9, set: "C", light: "lab", w: 47, dof: 12,
    cam: (t, L) => glide(orb(AB[0], AB[2], 0.35, 2.3, 1.55, 1.42, 40, 0.04), orb(AB[0], AB[2], 0.35, 1.25, 1.5, 1.45, 36, -0.02), t, 0, Math.min(50, L)),
    stage: (W, t, f) => {
      show(W.alice, { x: AB[0], z: AB[2], yaw: 0.35, expr: t > 14 ? "smile" : "neutral", headPitch: t < 10 ? 0.3 : 0, handL: [-0.22, 0.62, 0.1], handR: [0.22, 0.62, 0.1] }, f, 40);
    } },
  // 10 "The first woman, and the first African American," campus: Alice in cap and gown on the hall steps, scroll held up
  { id: 10, set: "D", light: "day", w: 52, dof: 8,
    cam: (t, L) => glide(C([3.2, 1.3, 7.0], [0.4, 1.8, 0.6], 42, -0.03), C([1.8, 1.45, 4.6], [0.2, 1.5, 0.8], 38, 0.03), t, 0, L),
    stage: (W, t, f) => {
      W.board.visible = true;
      show(W.alice, { x: 0.2, z: 0.8, yaw: face(0.2, 0.8, 3, 7), expr: "smile", handR: [0.3, 1.45 + Math.sin(t * 0.1) * 0.03, 0.2], handL: [-0.22, 0.62, 0.1] }, f, 40);
      W.alice.root.position.y = 0.6;
      W.scroll.visible = true; const hp = new THREE.Vector3(0.3, 1.45, 0.2); W.alice.body.localToWorld(hp); W.sets.D.worldToLocal(hp); W.scroll.position.copy(hp); W.scroll.rotation.set(0, W.alice.root.rotation.y, 0.5);
      W.students.forEach((s, i) => { const x = -2.5 + i * 1.3, z = 4.2 + (i % 2) * 0.6; show(s, { x, z, yaw: face(x, z, 0.2, 0.8), expr: "smile", handL: [-0.12, 0.95 + Math.abs(Math.sin(t * 0.4 + i)) * 0.1, 0.3], handR: [0.12, 0.95 + Math.abs(Math.sin(t * 0.4 + i + 1)) * 0.1, 0.3] }, f, 50 + i); });
    } },
  // 10b "to earn a master's at the College of Hawaii." aerial of the hall and palms
  { id: 11, set: "D", light: "day", w: 60,
    cam: (t) => crept(C([-14, 9, 20], [0, 3, -6], 44, 0.04), t, 0.002),
    stage: (W, t, f) => {
      W.board.visible = true; show(W.alice, { x: 0.2, z: 0.8, yaw: 0.4, expr: "smile", handR: [0.3, 1.45, 0.2] }, f, 40); W.alice.root.position.y = 0.6;
      W.students.forEach((s, i) => { const x = -2.5 + i * 1.3, z = 4.2 + (i % 2) * 0.6; show(s, { x, z, yaw: face(x, z, 0.2, 0.8) }, f, 50 + i); });
    } },
  // 11 "Her trick?" she holds a flask of golden oil up to the light, snap zoom
  { id: 12, set: "C", light: "lab", w: 69, dof: 12,
    cam: (t) => snap(crept(orb(AB[0], AB[2], 0.6, 2.0, 1.5, 1.4, 40, -0.05), t, 0.002), t, 4, 0.85, 7),
    stage: (W, t, f) => {
      show(W.alice, { x: AB[0], z: AB[2], yaw: 0.6, expr: "curious", handR: [0.09, 0.98, 0.36], handL: [-0.09, 0.98, 0.36], headPitch: 0.12 }, f, 40);
      const hp = new THREE.Vector3(0, 0.98, 0.38); W.alice.body.localToWorld(hp); W.sets.C.worldToLocal(hp); W.labFlask.position.set(hp.x, hp.y - 0.2, hp.z);
    } },
  // 12 "The oil was too thick and greasy to get into the blood." diagram: a huge oil blob jams at the vessel mouth
  { id: 13, set: "E", light: "dark", w: 71, dof: 0,
    cam: (t) => crept(C([-7.6, 2.3, 2.2], [-2.6, 1.45, 0], 42, 0.03), t, 0.002),
    stage: (W, t) => { diagram(W, t, 0, 0); } },
  // 13 "So she turned it into a form the body could actually absorb." the blob splits into droplets that ride in
  { id: 14, set: "E", light: "dark", w: 83, dof: 0,
    cam: (t, L) => glide(C([-7.2, 2.2, 2.4], [-2.8, 1.45, 0], 42, -0.03), C([-1.0, 2.1, 2.6], [4.0, 1.5, 0], 42, 0.03), t, 14, L - 14),
    stage: (W, t) => { diagram(W, t, clamp01((t - 8) / 18), Math.max(0, t - 8) / 95); } },
  // 14 "Then, at twenty-four, she died." dim lab: the empty stool with her coat, the flask cold
  { id: 15, set: "C", light: "labdim", w: 95, dof: 10, focus: [0.9, 0.8, 1.2],
    cam: (t) => crept(C([1.9, 1.5, 3.6], [0.5, 0.95, 0.9], 40, 0.03), t, 0.0025),
    stage: (W) => { W.coatOnStool.visible = true; } },
  // 15 "Reportedly after breathing chlorine gas during a lab demonstration." green gas billows; Alice covers her mouth
  { id: 16, set: "C", light: "lab", w: 100, dof: 9,
    cam: (t) => crept(orb(AB[0], AB[2], -0.55, 2.4, 1.45, 1.3, 42, -0.05), t, 0.003),
    stage: (W, t, f) => {
      show(W.alice, { x: AB[0], z: AB[2], yaw: -0.55, expr: t > 25 ? "shock" : "nervous", lean: -0.1, handR: t > 22 ? [0.04, 1.26, 0.22] : [0.25, 1.0, 0.35], handL: [-0.22, 0.75, 0.25] }, f, 40);
      W.gas.group.visible = true; W.gas.update(t / FPS + 2, clamp01(t / 20));
    } },
  // 16 "Luckily, the college president, Arthur Dean, kept her work going." Dean at her bench, notebook open, beaming
  { id: 17, set: "C", light: "lab", w: 109, dof: 10,
    cam: (t, L) => glide(orb(0.1, 0.8, 0.5, 2.8, 1.5, 1.35, 40, 0.04), orb(0.1, 0.8, 0.5, 2.0, 1.5, 1.38, 38, -0.02), t, 0, L),
    stage: (W, t, f) => {
      show(W.dean, { x: 0.1, z: 0.8, yaw: 0.5, expr: "smile", handL: [-0.15, 1.0, 0.33], handR: [0.15, 1.0, 0.33], headPitch: 0.25 }, f, 60);
      const hp = new THREE.Vector3(0, 1.02, 0.36); W.dean.body.localToWorld(hp); W.sets.C.worldToLocal(hp); W.notebook.position.copy(hp); W.notebook.rotation.set(-1.0, 0.5, 0, "YXZ");
      W.notebook.rotation.set(-0.9, 0, 0); W.notebook.rotation.y = 0; W.notebook.quaternion.setFromEuler(new THREE.Euler(-0.9, 0.5, 0, "YXZ"));
    } },
  // 17 "Unluckily... he kept it going under his own name." his own portrait on the printed paper, snap zoom
  { id: 18, set: "B", light: "ward", w: 119, dof: 11,
    cam: (t) => { const c = crept(C([-0.15, 1.5, 2.5], [0.0, 1.35, 1.0], 40, 0.03), t, 0.002); return snap(c, t, rel(119, 124), 0.7, 8); },
    stage: (W, t, f) => {
      show(W.dean, { x: 0, z: 1.0 - 0.45, yaw: 0, expr: t > rel(119, 121) ? "smile" : "stern", handL: [-0.17, 1.15, 0.35], handR: [0.17, 1.15, 0.35] }, f, 60);
      W.deanPaper.visible = true; W.deanPaper.position.set(0, 1.18, 0.55 + 0.36); W.deanPaper.rotation.set(-0.1, 0, 0);
    } },
  // 18 "The Dean Method." doctors applaud Dean over a crate of bottles
  { id: 19, set: "B", light: "ward", w: 128, dof: 6,
    cam: (t) => crept(C([1.2, 1.7, 3.0], [0, 1.15, -1.0], 44, -0.04), t, 0.003),
    stage: (W, t, f) => {
      show(W.dean, { x: 0, z: -1.4, yaw: 0, expr: "smile", handR: [0.3, 1.45, 0.2], handL: [-0.22, 0.62, 0.1] }, f, 60);
      W.crate.visible = true; W.crate.position.set(0.0, 0, -0.6);
      W.doctors.forEach((d, i) => { const a = -1.3 + i * 0.65, x = Math.sin(a) * 1.5, z = -1.4 + Math.cos(a) * 1.5; const clap = Math.abs(Math.sin(t * 0.5 + i)) * 0.08; show(d, { x, z, yaw: face(x, z, 0, -1.4), expr: "smile", handL: [-0.04 - clap, 1.0, 0.3], handR: [0.04 + clap, 1.0, 0.3] }, f, 70 + i); });
    } },
  // 19 "Years later, a doctor finally wrote the truth:" Hollmann at his desk by lamplight
  { id: 20, set: "E", light: "dark", w: 131, dof: 10,
    cam: (t) => crept(C([20.5, 1.5, -1.9], [20.05, 1.3, 0.7], 40, 0.04), t, 0.0025),
    stage: (W, t, f) => {
      show(W.hollmann, { x: 20.05, z: 0.75, yaw: Math.PI, bounce: -0.12, expr: "stern", lean: 0.25, handR: [-0.05 + Math.sin(t * 0.6) * 0.04, 0.88, 0.5], handL: [0.2, 0.86, 0.4], headPitch: 0.35, footL: [-0.1, 0, 0.3], footR: [0.1, 0, 0.3] }, f, 80);
      const hp = new THREE.Vector3(-0.05 + Math.sin(t * 0.6) * 0.04, 0.88, 0.5); W.hollmann.body.localToWorld(hp); W.sets.E.worldToLocal(hp); W.penG.position.copy(hp); W.penG.rotation.set(0, Math.PI, 0);
    } },
  // 19b "Miss Ball solved the problem." insert: the page with her portrait, pen finishing a line
  { id: 21, set: "E", light: "dark", w: 139, lead: 2, dof: 14, focus: [20.05, 0.82, 0.12],
    cam: (t) => crept(C([20.15, 1.35, 0.55], [20.05, 0.82, 0.1], 38, 0.08), t, 0.0025),
    stage: (W, t) => { W.penG.position.set(20.2 - Math.min(t, 30) * 0.003, 0.88, 0.2); W.penG.rotation.set(0, Math.PI, 0); } },
  // 20 "For a few years, patients went home instead of into exile." the patient walks out the bright ward door, bundle in hand
  { id: 22, set: "B", light: "ward", w: 144, dof: 6,
    cam: (t) => crept(C([0.6, 1.4, -6.0], [0, 1.3, -15], 42, 0.03), t, 0.0018),
    stage: (W, t, f) => {
      const z = -10.5 - t * 0.045;
      show(W.patient, { x: 0.15, z, yaw: Math.PI, walk: t / 20, expr: "smile", handL: [-0.25, 0.65, 0.05], handR: [0.25, 0.65, 0.05] }, f, 30);
      show(W.nurse, { x: -1.1, z: -9.0, yaw: Math.PI - 0.3, expr: "smile", handR: [0.3, 1.5 + Math.sin(t * 0.5) * 0.08, 0.15] }, f, 31);
    } },
  // 21 "Her reward?" campus, low past the plaque toward the tree
  { id: 23, set: "D", light: "day", w: 155, dof: 6,
    cam: (t) => crept(C([2.2, 1.3, 12.5], [5.6, 2.4, 4.5], 42, 0.03), t, 0.003),
    stage: (W, t, f) => { W.students.forEach((s, i) => { const x = -1.5 + i * 0.4 + t * 0.03, z = 9 + i * 0.7; show(s, { x, z, yaw: Math.PI / 2, walk: t / 22 + i * 0.3, expr: "neutral" }, f, 50 + i); }); } },
  // 22 "A plaque under a chaulmoogra tree." CU of the bronze plaque, snap
  { id: 24, set: "D", light: "day", w: 157, dof: 12, focus: [5.25, 0.62, 6.1],
    cam: (t) => snap(crept(C([4.85, 1.65, 7.15], [5.17, 0.8, 6.08], 40, 0.04), t, 0.002), t, 2, 0.85, 7),
    stage: () => {} },
  // 22b "In the year two thousand." pull back: wide tree, plaque tiny, modern students pass by
  { id: 25, set: "D", light: "day", w: 163, dof: 0,
    cam: (t, L) => glide(C([4.2, 1.6, 10.5], [5.5, 2.4, 4], 44, 0.02), C([1.6, 3.2, 16], [5.5, 3.6, 3], 46, -0.03), t, 0, L),
    stage: (W, t, f) => { W.students.forEach((s, i) => { const x = 1.5 + i * 0.7 - t * 0.02, z = 9.5 + (i % 2) * 0.8; show(s, { x, z, yaw: -Math.PI / 2, walk: t / 22 + i * 0.3, expr: i % 2 ? "smile" : "neutral" }, f, 50 + i); }); } },
  // 23 "Who else deserves credit they never got?" Alice at her bench turns and looks straight at us
  { id: 26, set: "C", light: "lab", w: 168, dof: 11,
    cam: (t) => crept(orb(AB[0], AB[2], 0.15, 1.7, 1.5, 1.45, 38, 0.03), t, 0.003),
    stage: (W, t, f) => { const k = sstep(t / 14); show(W.alice, { x: AB[0], z: AB[2], yaw: 0.15 - (1 - k) * 2.2, expr: t > 16 ? "curious" : "neutral", handL: [-0.22, 0.62, 0.1], handR: [0.22, 0.62, 0.1] }, f, 40); } },
];

/** the oil/blood diagram: cells flow along the vessel (x from -3 to 11), the blob is stuck at the mouth until `split` */
function diagram(W: World, t: number, split: number, travel: number) {
  W.cells.forEach((c, i) => { const u = ((i / W.cells.length) + t * 0.004) % 1; c.position.set(-3 + u * 14, 1.5 + Math.sin(i * 3.1) * 0.3, Math.cos(i * 2.3) * 0.3); c.rotation.set(i + t * 0.03, i * 0.7, 0); });
  const jam = Math.sin(t * 0.5) * 0.06 * (1 - split);
  W.blob.visible = split < 0.98; W.blob.position.set(-4.0 + jam, 1.5, 0); W.blob.scale.setScalar(Math.max(0.01, 1 - split)); (W.blob.scale as THREE.Vector3).x *= 1 + Math.abs(jam) * 2;
  W.drops.forEach((d, i) => {
    d.visible = split > 0.02;
    const u = clamp01(travel * 1.25 - (i / W.drops.length) * 0.45);
    const sx = -4.0 + Math.sin(i * 1.7) * 0.6, sy = 1.5 + Math.cos(i * 2.1) * 0.5, sz = Math.sin(i * 0.9) * 0.5;
    const ex = -3.4 + u * 10 + (i % 5) * 0.25, ey = 1.5 + Math.sin(i * 3.7) * 0.32, ez = Math.cos(i * 1.3) * 0.32;
    d.position.set(lerp(sx, ex, u), lerp(sy, ey, sstep(u * 3)), lerp(sz, ez, sstep(u * 3)));
  });
}

for (let i = 0; i < SHOTS.length; i++) { const s = SHOTS[i]; (s as any).a = i === 0 ? 0 : Math.max(0, ws(s.w) - (s.lead ?? 2)); }
export const shotA = (s: Shot) => (s as any).a as number;
export const shotB = (i: number) => (i + 1 < SHOTS.length ? shotA(SHOTS[i + 1]) : TOTAL);
export const shotIndexAt = (f: number) => { let k = 0; for (let i = 0; i < SHOTS.length; i++) if (f >= shotA(SHOTS[i])) k = i; return k; };
export const FLASH_AT = ws(12) - 2;
export const XFADE: Record<number, number> = { 15: 10, 22: 8, 23: 8 };
export const KICKS = (): number[] => [ws(29), ws(31), ws(99), ws(129)];
export const kickAt = (f: number) => { let a = 0; for (const k of KICKS()) { const d = f - k; if (d >= 0 && d < 8) a += (d % 2 ? -1 : 1) * 0.06 * (1 - d / 8); } return a; };

export const camFor = (i: number, f: number, withKick = true): Cam => {
  const s = SHOTS[i];
  const t = f - shotA(s), L = shotB(i) - shotA(s);
  const c = s.cam(t, L);
  const ox = SET_X[s.set];
  const k = withKick ? kickAt(f) : 0;
  return { ...c, pos: [c.pos[0] + ox + k * 0.4, c.pos[1] + k * 0.25, c.pos[2]], look: [c.look[0] + ox, c.look[1], c.look[2]], roll: c.roll + k * 0.3 };
};
