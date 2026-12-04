// Timeline of "The Wiper Nobody Wanted" (Mary Anderson): shots anchored to the narration words (words.ts),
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
export type Light = "snow" | "room" | "hall";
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

// ---------- staging blocks ----------
const Y0 = 0.55; // streetcar floor
const FRONT = 4.0; // streetcar front face (local x)
const SIT: Pose = { bounce: -0.05, footL: [-0.11, 0, 0.3], footR: [0.11, 0, 0.3], handL: [-0.13, 0.64, 0.26], handR: [0.13, 0.64, 0.26] };
const tram = (W: World, x: number) => { W.tram.g.visible = true; W.tram.g.position.set(x, 0, 0); };
const onTram = (W: World, c: Char3D, tx: number, lx: number, lz: number, p: Pose, f: number, seed: number) => { show(c, { ...p, x: tx + lx, z: lz }, f, seed); c.root.position.y = Y0; };
const riders = (W: World, tx: number, f: number, maryExpr: Pose["expr"] = "neutral") => {
  onTram(W, W.mary, tx, 2.0, -0.78, { ...SIT, yaw: 0, expr: maryExpr }, f, 2);
  W.passengers.forEach((p, i) => onTram(W, p, tx, [0.6, -0.7, -2.0][i], i === 1 ? 0.78 : -0.78, { ...SIT, yaw: i === 1 ? Math.PI : 0, expr: "neutral" }, f, 50 + i));
};
const motor = (W: World, tx: number, p: Pose, f: number) => onTram(W, W.motorman, tx, 3.5, -0.1, { yaw: Math.PI / 2, handL: [-0.2, 1.0, 0.3], handR: [0.18, 0.62, 0.1], ...p }, f, 7);
const walkersOn = (W: World, t: number, f: number, x0 = 0) => {
  W.walkers.forEach((c, i) => {
    const side = i % 2 ? -1 : 1, dir = i % 3 === 0 ? -1 : 1;
    const x = x0 + 10 - i * 5 + dir * t * 0.03;
    show(c, { x, z: side * (7.0 + (i % 2) * 0.9), yaw: dir > 0 ? Math.PI / 2 : -Math.PI / 2, walk: t / 22 + i * 0.37, expr: "smile", handL: [-0.22, 0.62, 0.06], handR: [0.22, 0.62, 0.06] }, f, 20 + i);
    c.root.position.y = 0.16;
  });
};
/** a 1922 tourer with its wiper swinging; the glass clears where the blade has passed */
const tourerAt = (W: World, k: number, x: number, z: number, t: number, speed = 0.22, amp = 0.75) => {
  const c = W.cars22[k]; c.g.visible = true; c.g.position.set(x, 0, z); c.g.rotation.y = 0;
  const a = amp * Math.sin(t * speed); c.wiper.rotation.x = a;
  const m = t * speed < Math.PI / 2 ? Math.abs(a) : amp; c.setWipe(-m, m, 21 + k);
  return a;
};
const driverIn = (W: World, x: number, z: number, p: Pose, f: number) => { show(W.driver, { ...SIT, x: x - 0.7, z: z - 0.3, yaw: Math.PI / 2, handL: [-0.15, 0.95, 0.38], handR: [0.15, 0.95, 0.38], ...p }, f, 9); W.driver.root.position.y = 0.3; };
// study: Mary behind the desk
const MZ = -0.62;
const study = (W: World, c: Char3D, p: Pose, f: number, seed = 2) => show(c, { x: 0.15, z: MZ, yaw: 0, handL: [-0.2, 0.62, 0.08], handR: [0.2, 0.62, 0.08], ...p }, f, seed);
const T0 = 2; // tram x for the parked streetcar shots
const snowFace = (W: World, on: boolean) => {
  W.faceSnow.forEach((b, i) => {
    if (b.parent !== W.motorman.head) W.motorman.head.add(b);
    b.visible = on; const a = i * 2.2;
    b.position.set(Math.cos(a) * (0.05 + (i % 3) * 0.04), 0.24 + Math.sin(a) * 0.09, 0.195 - (i % 3) * 0.01);
  });
};

export const SHOTS: Shot[] = [
  // 1 "Every car on Earth uses her idea." ECU outside a car's windshield: the wiper sweeps the sleet away, the driver appears
  { id: 1, set: "A", light: "snow", w: 0, lead: 0, dof: 10, focus: [30.12, 1.66, 0],
    cam: (t, L) => glide(C([32.4, 1.78, 0.4], [30.1, 1.64, -0.15], 36, 0.05), C([32.9, 1.8, 0.8], [30.1, 1.6, -0.2], 38, -0.02), t, 0, L + 10),
    stage: (W, t, f) => { tourerAt(W, 0, 30, 0, t + 2, 0.2, 0.8); driverIn(W, 30, 0, { expr: t > 30 ? "smile" : "neutral", headYaw: 0.15 }, f); } },
  // 2 "She never earned a single cent from it." old Mary turns her purse upside down: nothing falls out
  { id: 2, set: "C", light: "room", w: 7, dof: 9, focus: [0.15, 1.35, -0.6],
    cam: (t) => crept(C([0.75, 1.48, 1.15], [0.12, 1.32, -0.6], 42, -0.04), t, 0.003),
    stage: (W, t, f) => {
      const k = sstep((t - 10) / 8), sh = t > 18 ? Math.sin(t * 1.6) * 0.04 : 0;
      const hr: V3 = [0.24 + sh, 0.92 + k * 0.1, 0.34];
      study(W, W.maryOld, { expr: t > 22 ? "nervous" : "curious", handR: hr, handL: [-0.1, 0.9, 0.3], headPitch: 0.15 + k * 0.1, headYaw: 0.2 }, f, 3);
      W.purseC.visible = true; W.purseC.position.copy(handWorld(W.maryOld, W.sets.C, [hr[0], hr[1] + 0.02, hr[2] + 0.05])); W.purseC.rotation.set(0, 0, Math.PI * k);
    } },
  // 3 "New York, winter, 1902." FLASH: snowy street, the yellow streetcar comes at us, walkers on the sidewalks
  { id: 3, set: "A", light: "snow", w: 15, lead: 1, dof: 0,
    cam: (t, L) => glide(C([22, 2.4, 3.6], [0, 2.6, -1.0], 42, 0.04), C([20.5, 2.0, 3.2], [0, 2.2, -0.5], 40, -0.02), t, 0, L),
    stage: (W, t, f) => { tram(W, -10 + t * 0.07); riders(W, -10 + t * 0.07, f); motor(W, -10 + t * 0.07, { expr: "nervous" }, f); walkersOn(W, t, f, 12); } },
  // 4 "Mary Anderson, a landlord from Alabama" Mary on the sidewalk in the snow, turns to us with a smile
  { id: 4, set: "A", light: "snow", w: 21, dof: 10, focus: [3, 1.45, 6.4],
    cam: (t, L) => glide(C([4.1, 1.55, 4.1], [3.0, 1.5, 6.4], 40, 0.04), C([3.9, 1.5, 4.5], [3.0, 1.5, 6.4], 38, -0.02), t, 0, L),
    stage: (W, t, f) => { show(W.mary, { x: 3, z: 6.4, yaw: face(3, 6.4, 4.1, 4.1) - (1 - sstep(t / 12)) * 1.2, expr: "smile", handL: [-0.12, 0.7, 0.2], handR: [0.12, 0.7, 0.2] }, f, 2); W.mary.root.position.y = 0.16; walkersOn(W, t + 40, f, -2); } },
  // 5 "and former California cattle rancher," a cow steps in beside her; she pats its head
  { id: 5, set: "A", light: "snow", w: 27, dof: 7, focus: [3.9, 1.3, 6.1],
    cam: (t) => snap(crept(C([4.4, 1.5, 3.0], [3.95, 1.3, 6.0], 44, -0.05), t, 0.002), t, rel(27, 30) - 2, 0.9, 7),
    stage: (W, t, f) => {
      W.moo.g.visible = true; W.moo.g.position.set(4.25, 0.16, 6.7); W.moo.g.rotation.y = 3.1; W.moo.head.rotation.set(Math.sin(t * 0.15) * 0.08, 0.15, 0);
      const pat = Math.abs(Math.sin(t * 0.3)) * 0.05;
      show(W.mary, { x: 3.7, z: 6.05, yaw: 2.84, expr: "smile", handL: [-0.5, 1.38 + pat, 0.35], handR: [0.2, 0.62, 0.08], headYaw: -0.25 }, f, 2); W.mary.root.position.y = 0.16;
    } },
  // 6 "rides a streetcar through the sleet." the streetcar rolls past, Mary in the window (camera tracks along)
  { id: 6, set: "A", light: "snow", w: 32, dof: 0,
    cam: (t) => { const x = -4 + t * 0.05; return C([x + 3.6, 1.9, 5.0], [x + 2.3, 1.85, -0.5], 44, 0.03, true); },
    stage: (W, t, f) => { const x = -4 + t * 0.05; tram(W, x); riders(W, x, f, "curious"); motor(W, x, { expr: "nervous" }, f); } },
  // 7 "The driver can't see a thing." through the side glass: the motorman squints into a white windshield
  { id: 7, set: "A", light: "snow", w: 38, dof: 9, focus: [T0 + 3.5, 1.92, -0.1],
    cam: (t) => crept(C([T0 + 3.75, 1.98, 1.95], [T0 + 3.6, 1.9, -0.3], 40, -0.04), t, 0.003),
    stage: (W, t, f) => { tram(W, T0); riders(W, T0, f); motor(W, T0, { expr: "nervous", lean: 0.12 + Math.sin(t * 0.2) * 0.04, headPitch: 0.05, headYaw: -1.0 + Math.sin(t * 0.13) * 0.15 }, f); } },
  // 8 "So he opens the window." outside, front: the centre pane slides up and his face appears
  { id: 8, set: "A", light: "snow", w: 44, dof: 8, focus: [T0 + 3.55, 1.92, 0],
    cam: (t) => crept(C([T0 + 5.6, 1.95, 0.5], [T0 + 3.6, 1.92, -0.05], 40, 0.05), t, 0.003),
    stage: (W, t, f) => {
      tram(W, T0); riders(W, T0, f);
      const k = sstep((t - rel(44, 46) + 2) / 8); W.tram.pane.position.y = Y0 + 1.45 + k * 1.0;
      motor(W, T0, { expr: k > 0.6 ? "shock" : "nervous", handR: k < 1 && t > 4 ? [0.12, 1.5, 0.45] : [0.18, 0.62, 0.1] }, f);
    } },
  // 9 "Then he leans out." he leans right out of the window into the sleet
  { id: 9, set: "A", light: "snow", w: 49, dof: 9, focus: [T0 + 4.15, 1.8, -0.1],
    cam: (t) => snap(crept(C([T0 + 5.5, 1.62, 1.05], [T0 + 4.1, 1.8, -0.1], 42, -0.06), t, 0.002), t, rel(49, 51) - 2, 0.82, 7),
    stage: (W, t, f) => {
      tram(W, T0); W.tram.pane.position.y = Y0 + 2.45;
      const k = sstep((t - rel(49, 51) + 4) / 8);
      motor(W, T0, { expr: k > 0.5 ? "grit" : "nervous", lean: k * 0.42, handL: [-0.3, 1.0, 0.45], handR: [0.3, 1.0, 0.45], headPitch: -0.15 * k }, f);
      W.motorman.root.position.x = T0 + 3.5 + k * 0.15;
      W.flakesHit.group.visible = true; W.flakesHit.group.position.set(T0 + 4.5, 1.8, -0.1); W.flakesHit.update(t / FPS * 4, 1.2);
    } },
  // 10 "Then he stops, climbs down," the car stops; he steps down into the street
  { id: 10, set: "A", light: "snow", w: 53, dof: 0,
    cam: (t, L) => glide(C([T0 + 7.2, 1.7, 4.0], [T0 + 3.5, 1.4, 0.4], 44, 0.04), C([T0 + 6.6, 1.6, 3.4], [T0 + 4.0, 1.3, 0.6], 42, -0.02), t, 0, L),
    stage: (W, t, f) => {
      const stop = sstep(t / 12); tram(W, T0 - 0.6 * (1 - stop)); riders(W, T0, f); W.tram.pane.position.y = Y0 + 2.45;
      const k = sstep((t - rel(53, 56) + 2) / 14);
      const x = T0 + 3.6 + k * 1.0, z = 1.45 - k * 1.2;
      show(W.motorman, { x, z, yaw: Math.PI / 2 + k * 0.5, walk: k > 0 && k < 1 ? t / 16 : undefined, expr: "grit", handL: [-0.22, 0.75, 0.15], handR: [0.22, 0.75, 0.15] }, f, 7);
      W.motorman.root.position.y = Y0 * (1 - sstep(k / 0.3));
    } },
  // 11 "and wipes the glass by hand." in front of the car he rubs the glass with his sleeve; Mary watches from inside
  { id: 11, set: "A", light: "snow", w: 58, dof: 8, focus: [T0 + 4.6, 1.6, 0.2],
    cam: (t) => crept(C([T0 + 5.0, 1.62, 2.0], [T0 + 4.3, 1.68, 0.0], 42, 0.05), t, 0.003),
    stage: (W, t, f) => {
      tram(W, T0); riders(W, T0, f, "curious"); W.tram.pane.position.y = Y0 + 1.45;
      const hr: V3 = [0.08 + Math.cos(t * 0.5) * 0.12, 1.58 + Math.sin(t * 0.5) * 0.1, 0.48];
      show(W.motorman, { x: T0 + 4.62, z: 0.15, yaw: -Math.PI / 2 + 0.15, expr: "grit", handR: hr, handL: [-0.2, 0.7, 0.15], headYaw: t > 18 && t < 42 ? 1.0 : 0.35, headPitch: -0.1 }, f, 7);
      W.rag.visible = true; W.rag.position.copy(handWorld(W.motorman, W.sets.A, [hr[0], hr[1], hr[2] + 0.04]));
    } },
  // 12 "Mary takes out a notebook." inside the car: Mary opens a notebook on her lap, pencil up, curious
  { id: 12, set: "A", light: "snow", w: 64, dof: 10, focus: [T0 + 2.0, 1.85, -0.75],
    cam: (t) => crept(C([T0 + 2.75, 1.92, 0.55], [T0 + 2.0, 1.75, -0.75], 44, -0.04), t, 0.003),
    stage: (W, t, f) => {
      tram(W, T0); riders(W, T0, f); W.mary.pose({ ...SIT, x: T0 + 2.0, z: -0.78, yaw: 0.25, expr: t > 12 ? "curious" : "neutral", handL: [-0.1, 0.82, 0.32], handR: [0.12, 0.92 + Math.sin(t * 0.9) * 0.02, 0.3], headPitch: 0.25, blink: blinkAt(f, 2) }); W.mary.root.position.y = Y0;
      W.book.visible = true; W.book.position.copy(handWorld(W.mary, W.sets.A, [0.0, 0.8, 0.33])); W.book.rotation.set(0.5, 0.25, 0);
    } },
  // 13 "Her fix: a lever inside," over Mary's shoulder: the brass lever on her model
  { id: 13, set: "C", light: "room", w: 69, dof: 12, focus: [0.15, 1.38, -0.08],
    cam: (t) => crept(C([0.42, 1.62, -0.75], [0.15, 1.42, -0.06], 40, 0.05), t, 0.003),
    stage: (W, t, f) => { W.model.g.visible = true; study(W, W.mary, { x: -0.2, z: -0.7, yaw: 0.4, expr: "curious", handR: [0.18, 1.2, 0.5], headPitch: 0.3 }, f); W.model.setAngle(0, 0, 0); } },
  // 14 "a rubber blade outside," front of the model: the black rubber blade on the sleet-white glass
  { id: 14, set: "C", light: "room", w: 74, dof: 12, focus: [0.15, 1.3, 0.1],
    cam: (t) => crept(C([0.5, 1.45, 1.05], [0.15, 1.3, 0.05], 40, -0.05), t, 0.003),
    stage: (W, t, f) => { W.model.g.visible = true; study(W, W.mary, { expr: "curious", headPitch: 0.15 }, f); W.model.setAngle(Math.sin(t * 0.1) * 0.05, 0, 0); } },
  // 15 "and a counterweight to press it on the glass." ECU: the little lead weight on its arm
  { id: 15, set: "C", light: "room", w: 78, dof: 13, focus: [0.15, 1.66, 0.1],
    cam: (t) => snap(crept(C([0.4, 1.74, 0.5], [0.15, 1.62, 0.09], 40, 0.06), t, 0.002), t, rel(78, 82) - 2, 0.85, 8),
    stage: (W, t, f) => { W.model.g.visible = true; study(W, W.mary, { expr: "curious" }, f); W.model.setAngle(Math.sin(t * 0.2) * 0.08, 0, 0); } },
  // 16 "Pull the lever, and the blade sweeps." Mary pulls the lever; the blade clears the glass and reveals her grin
  { id: 16, set: "C", light: "room", w: 87, dof: 8, focus: [0.15, 1.5, -0.4],
    cam: (t) => crept(C([0.18, 1.5, 1.4], [0.15, 1.42, -0.4], 40, 0.03), t, 0.003),
    stage: (W, t, f) => {
      W.model.g.visible = true; const go = rel(87, 89) - 2, k = clamp01((t - go) / 26);
      const a = k > 0 ? 0.95 * Math.sin(k * Math.PI * 2.5) : 0;
      const m = k <= 0 ? 0 : k < 0.2 ? Math.abs(a) : 0.95; W.model.setAngle(a, -m, m);
      study(W, W.mary, { expr: k > 0.3 ? "smile" : "curious", handR: [0.02 + Math.sin(a) * 0.1, 1.28, 0.55], handL: [-0.2, 0.62, 0.08], headPitch: 0.05 }, f);
    } },
  // 17 "In 1903, she gets a patent." she holds up the patent with its red seal, snap zoom on "patent"
  { id: 17, set: "C", light: "room", w: 94, dof: 9, focus: [0.15, 1.45, -0.4],
    cam: (t) => snap(crept(C([0.6, 1.45, 1.15], [0.15, 1.25, -0.5], 42, -0.04), t, 0.002), t, rel(94, 101) - 2, 0.8, 7),
    stage: (W, t, f) => {
      const hl: V3 = [-0.15, 0.86, 0.34], hr: V3 = [0.15, 0.86, 0.34];
      study(W, W.mary, { expr: "smile", handL: hl, handR: hr, bounce: t > rel(94, 101) && t < rel(94, 101) + 6 ? 0.03 : 0 }, f);
      W.model.setAngle(0, -0.95, 0.95);
      const a = handWorld(W.mary, W.sets.C, hl), b = handWorld(W.mary, W.sets.C, hr);
      W.patent.visible = true; W.patent.position.set((a.x + b.x) / 2, a.y + 0.08, a.z + 0.03); W.patent.rotation.set(-0.1, 0, 0);
    } },
  // 18 "She offers it to a Canadian company." she seals the envelope and slides it across the desk toward us
  { id: 18, set: "C", light: "room", w: 102, dof: 9, focus: [0.0, 0.95, 0.2],
    cam: (t) => crept(C([-0.2, 1.35, 1.65], [0.0, 1.15, -0.3], 44, 0.05), t, 0.003),
    stage: (W, t, f) => {
      const k = sstep((t - 8) / 18);
      const hr: V3 = [-0.12, 0.9, 0.38 + k * 0.25];
      study(W, W.mary, { x: -0.1, expr: "smile", handR: hr, lean: 0.12 + k * 0.1, headPitch: 0.1 }, f);
      W.env.visible = true; const p = handWorld(W.mary, W.sets.C, hr); W.env.position.set(p.x, 0.902, p.z - 0.02); W.env.rotation.set(-Math.PI / 2, 0, 0.15);
    } },
  // 19 "Their answer: not enough commercial value to sell it." two executives: one shakes his head, the other drops her sketch
  { id: 19, set: "B", light: "room", w: 109, dof: 7,
    cam: (t, L) => glide(C([0.1, 1.5, 2.9], [-0.1, 1.25, -0.6], 44, 0.04), C([0.05, 1.45, 2.4], [-0.1, 1.25, -0.6], 42, -0.03), t, 0, L),
    stage: (W, t, f) => {
      const drop = rel(109, 113) - 2, k = sstep((t - drop) / 8);
      const hl: V3 = [-0.12, 0.92 - k * 0.15, 0.4], hr: V3 = [0.12, 0.92 - k * 0.15, 0.4];
      show(W.execs[0], { x: -0.55, z: -0.62, yaw: 0.25, expr: "stern", handL: hl, handR: hr, headYaw: t > drop ? Math.sin(t * 0.45) * 0.35 : 0, headPitch: t > drop ? 0 : 0.25 }, f, 61);
      show(W.execs[1], { x: 0.55, z: -0.62, yaw: -0.3, expr: t > drop ? "stern" : "curious", handL: [-0.2, 0.62, 0.08], handR: [0.1, 1.15, 0.2], headYaw: -0.4 }, f, 62);
      const a = handWorld(W.execs[0], W.sets.B, hl), b = handWorld(W.execs[0], W.sets.B, hr);
      W.sketch.visible = true; W.sketch.position.set((a.x + b.x) / 2, Math.max(0.81, a.y + 0.1), (a.z + b.z) / 2 + 0.02); W.sketch.rotation.set(-k * 1.4, 0.25, 0);
    } },
  // 20 "Critics warn that a moving blade would distract drivers." a driver's head swings left-right with the wiper
  { id: 20, set: "A", light: "snow", w: 118, dof: 9, focus: [29.3, 1.66, -0.38],
    cam: (t) => crept(C([31.5, 1.75, 0.45], [29.6, 1.62, -0.3], 40, 0.04), t, 0.003),
    stage: (W, t, f) => {
      const a = tourerAt(W, 0, 30, 0, t + 40, 0.3, 0.8);
      driverIn(W, 30, 0, { expr: t > 30 ? "shock" : "curious", headYaw: -a * 0.9, headTilt: a * 0.25 }, f);
    } },
  // 21 "Apparently, the sleet didn't." CU: the motorman leaning out, face plastered with snow, deadpan
  { id: 21, set: "A", light: "snow", w: 127, dof: 11, focus: [T0 + 4.12, 1.82, -0.1],
    cam: (t) => crept(C([T0 + 5.7, 1.88, 0.6], [T0 + 4.1, 1.78, -0.1], 42, -0.05), t, 0.002),
    stage: (W, t, f) => {
      tram(W, T0); W.tram.pane.position.y = Y0 + 2.45;
      motor(W, T0, { expr: "stern", lean: 0.42, handL: [-0.3, 1.0, 0.45], handR: [0.3, 1.0, 0.45], headPitch: -0.12 }, f);
      W.motorman.root.position.x = T0 + 3.65;
      snowFace(W, true);
      W.flakesHit.group.visible = true; W.flakesHit.group.position.set(T0 + 4.6, 1.8, -0.1); W.flakesHit.update(t / FPS * 3, 1.0);
    } },
  // 22 "Nobody buys it." Mary sits, chin on her hand, and pushes the patent into the drawer
  { id: 22, set: "C", light: "room", w: 131, dof: 8, focus: [0.15, 1.2, -0.6],
    cam: (t) => crept(C([0.7, 1.35, 1.25], [0.1, 1.1, -0.5], 42, -0.04), t, 0.003),
    stage: (W, t, f) => {
      const k = sstep((t - 4) / 14);
      study(W, W.mary, { ...SIT, x: 0.15, z: -0.78, expr: "nervous", handL: [-0.05, 1.12, 0.3], handR: [0.2, 0.82, 0.45 - k * 0.1], headTilt: 0.2, headPitch: 0.15 }, f);
      W.mary.root.position.y = 0.0;
      W.patent.visible = k < 0.95; W.patent.position.set(0.25 - k * 0.1, 0.9 - sstep((k - 0.6) / 0.4) * 0.2, 0.25 - k * 0.6); W.patent.rotation.set(-Math.PI / 2, 0, 0.3);
    } },
  // 23 "In 1920, her patent runs out." ECU: the hourglass on the desk runs out
  { id: 23, set: "C", light: "room", w: 134, dof: 13, focus: [0.6, 1.1, 0.1],
    cam: (t) => crept(C([0.78, 1.18, 0.6], [0.6, 1.08, 0.1], 40, 0.05), t, 0.003),
    stage: (W, t) => { W.glassSand.set(clamp01(0.6 + t / (rel(134, 140) + 4) * 0.4)); } },
  // 24 "Two years later, Cadillac makes wipers standard." a row of 1922 cars drives at us, every wiper swinging
  { id: 24, set: "A", light: "snow", w: 141, dof: 0,
    cam: (t, L) => glide(C([47, 1.15, 0.2], [34, 1.5, 0.2], 44, 0.04), C([46.5, 1.5, 0.3], [34, 1.6, 0.2], 42, -0.03), t, 0, L),
    stage: (W, t, f) => {
      for (let i = 0; i < 4; i++) { const x = 32 + t * 0.05 - (i >> 1) * 8 - (i % 2) * 2.5; const z = i % 2 ? 2.6 : -2.2; tourerAt(W, i, x, z, t + i * 3, 0.26, 0.8); }
      driverIn(W, 32 + t * 0.05, -2.2, { expr: "smile" }, f);
      walkersOn(W, t + 90, f, 38);
    } },
  // 25 "Mary never got a cent." old Mary at the window, empty purse in hand
  { id: 25, set: "C", light: "room", w: 148, dof: 9, focus: [1.6, 1.4, -2.2],
    cam: (t) => crept(C([1.15, 1.5, -0.6], [1.6, 1.38, -2.25], 42, 0.04), t, 0.003),
    stage: (W, t, f) => {
      const hr: V3 = [0.12, 0.95, 0.3];
      show(W.maryOld, { x: 1.6, z: -2.25, yaw: face(1.6, -2.25, 1.15, -0.6) - 0.3, expr: "neutral", handR: hr, handL: [-0.06, 0.92, 0.3], headPitch: 0.1, headTilt: -0.08 }, f, 3);
      W.purseC.visible = true; W.purseC.position.copy(handWorld(W.maryOld, W.sets.C, [hr[0] - 0.05, hr[1] + 0.06, hr[2] + 0.04])); W.purseC.rotation.set(0, 0, 0);
    } },
  // 26 "In 2011, she finally entered the Inventors Hall of Fame." the gallery: her portrait in gold, visitors applaud
  { id: 26, set: "E", light: "hall", w: 153, dof: 0,
    cam: (t, L) => glide(C([0.9, 2.15, 3.9], [0, 1.75, -2.9], 44, 0.04), C([0.5, 2.3, 3.1], [0, 1.95, -2.9], 42, -0.02), t, 0, L),
    stage: (W, t, f) => {
      W.visitors.forEach((v, i) => {
        const x = [-0.95, -0.38, 0.38, 0.95][i], z = [0.1, 0.75, 0.75, 0.1][i];
        const clap = t > rel(153, 160) ? Math.abs(Math.sin(t * 0.9 + i)) * 0.08 : 0;
        show(v, { x, z, yaw: face(x, z, x * 0.3, 4.0), expr: t > rel(153, 160) ? "smile" : "curious", handL: [-0.04 - clap, 1.08, 0.3], handR: [0.04 + clap, 1.08, 0.3], headPitch: -0.15, headYaw: i === 1 && t > 50 ? 0.6 : 0 }, f, 80 + i);
      });
    } },
  // 27 "Be honest." Mary (1905) holding the letter, turns to look straight at us
  { id: 27, set: "C", light: "room", w: 164, dof: 10, focus: [0.15, 1.45, -0.62],
    cam: (t) => crept(C([0.3, 1.5, 0.75], [0.15, 1.42, -0.62], 40, 0.04), t, 0.003),
    stage: (W, t, f) => {
      const k = sstep(t / 10); const hr: V3 = [0.2, 1.05, 0.3];
      study(W, W.mary, { expr: "stern", yaw: -(1 - k) * 0.9, handR: hr, headPitch: 0.02 }, f);
      W.letter.visible = true; W.letter.position.copy(handWorld(W.mary, W.sets.C, [hr[0], hr[1] + 0.14, hr[2] + 0.03])); W.letter.rotation.set(-0.1, W.mary.root.rotation.y, -0.15);
    } },
  // 28 "After that letter, would you have given up? Yes or no." she lifts the letter beside her face, one brow up
  { id: 28, set: "C", light: "room", w: 166, dof: 11, focus: [0.15, 1.45, -0.62],
    cam: (t) => snap(crept(C([0.35, 1.5, 0.95], [0.12, 1.45, -0.62], 42, -0.03), t, 0.0025), t, rel(166, 169) - 2, 0.85, 8),
    stage: (W, t, f) => {
      const hr: V3 = [0.3, 1.38, 0.24];
      study(W, W.mary, { expr: "curious", handR: hr, headTilt: -0.12 }, f);
      W.letter.visible = true; W.letter.position.copy(handWorld(W.mary, W.sets.C, [hr[0] + 0.05, hr[1] + 0.12, hr[2]])); W.letter.rotation.set(0, -0.2, 0.1);
    } },
];

for (let i = 0; i < SHOTS.length; i++) { const s = SHOTS[i]; (s as any).a = i === 0 ? 0 : Math.max(0, ws(s.w) - (s.lead ?? 2)); }
export const shotA = (s: Shot) => (s as any).a as number;
export const shotB = (i: number) => (i + 1 < SHOTS.length ? shotA(SHOTS[i + 1]) : TOTAL);
export const shotIndexAt = (f: number) => { let k = 0; for (let i = 0; i < SHOTS.length; i++) if (f >= shotA(SHOTS[i])) k = i; return k; };
export const FLASH_AT = ws(15) - 2;
export const XFADE: Record<number, number> = { 26: 10 };
export const KICKS = (): number[] => [ws(55), ws(101), ws(140)];
export const kickAt = (f: number) => { let a = 0; for (const k of KICKS()) { const d = f - k; if (d >= 0 && d < 8) a += (d % 2 ? -1 : 1) * 0.04 * (1 - d / 8); } return a; };

export const camFor = (i: number, f: number, withKick = true): Cam => {
  const s = SHOTS[i];
  const t = f - shotA(s), L = shotB(i) - shotA(s);
  const c = s.cam(t, L);
  const ox = SET_X[s.set];
  const k = withKick ? kickAt(f) : 0;
  return { ...c, pos: [c.pos[0] + ox + k * 0.4, c.pos[1] + k * 0.25, c.pos[2]], look: [c.look[0] + ox, c.look[1], c.look[2]], roll: c.roll + k * 0.3 };
};
