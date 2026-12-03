// Timeline of "The Man Who Got the Lead Out" (Clair Patterson): shots anchored to the narration words
// (words.ts), Look v2 camera grammar (hard cuts into close-ups, whips, snap zooms, creeping holds, rolls, kicks).
import * as THREE from "three";
import { WORDS, AUDIO_END } from "./words";
import type { World, SetId } from "./world";
import { SET_X, E_GLOBE, E_BONES, E_PRESS, E_BED, E_DESK, E_PANEL } from "./world";
import { Char3D, blinkAt, Pose } from "./char3d";

export const FPS = 30;
export const TOTAL = Math.ceil(AUDIO_END * FPS);
export const ws = (i: number) => Math.round(WORDS[Math.min(i, WORDS.length - 1)].s * FPS);
export const we = (i: number) => Math.round(WORDS[Math.min(i, WORDS.length - 1)].e * FPS);
export type V3 = [number, number, number];
export type Light = "smog" | "clean" | "lab" | "day" | "dark";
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
const SW = 0.15; // sidewalk height
/** traffic on the street: cars drive both ways in two lanes, wrapping inside [zMin, zMax] */
const traffic = (W: World, t: number, skip = -1) => {
  W.cars.forEach((c, i) => {
    if (i === skip) return;
    const dir = i % 2 ? -1 : 1; // even cars drive toward +z on x=+2.1, odd toward -z on x=-2.1
    const span = 110, base = -80 + ((i * 37) % span);
    const z = -85 + (((base + 85) + dir * t * 0.22) % span + span) % span;
    c.visible = true; c.position.set(dir > 0 ? 2.1 : -2.1, 0, z);
  });
};
/** pedestrians on both sidewalks */
const walkersOn = (W: World, t: number, f: number, expr: Pose["expr"] = "neutral", z0 = 0) => {
  W.walkers.forEach((c, i) => {
    const side = i % 2 ? -1 : 1, dir = i % 3 === 0 ? -1 : 1;
    const z = z0 + 8 - i * 4.5 + dir * t * 0.035;
    show(c, { x: side * (6.0 + (i % 2) * 0.4), z, yaw: dir > 0 ? 0 : Math.PI, walk: t / 22 + i * 0.37, expr, handL: [-0.22, 0.62, 0.06], handR: [0.22, 0.62, 0.06] }, f, 20 + i);
    c.root.position.y = SW;
  });
};
const exhaustAt = (W: World, car: THREE.Group, t: number, k = 1) => {
  // tailpipe in car space (-2.3, 0.3, 0.55) -> world
  car.updateWorldMatrix(true, false); const p = new THREE.Vector3(-2.35, 0.3, 0.55); car.localToWorld(p); W.sets.A.worldToLocal(p);
  W.exhaust.group.visible = true; W.exhaust.group.position.set(p.x - 0.3, p.y - 0.2, p.z - 0.3); W.exhaust.update(t / FPS, k);
};
const P0: V3 = [-0.15, 0, 1.12]; // Patterson's spot in front of the main lab bench
const handWorld = (c: Char3D, set: THREE.Object3D, h: V3) => { if (c.root.parent !== set) set.add(c.root); c.root.updateWorldMatrix(true, true); set.updateWorldMatrix(true, false); const v = new THREE.Vector3(...h); c.body.localToWorld(v); set.worldToLocal(v); return v; };

export const SHOTS: Shot[] = [
  // 1 "One scientist found poison" smoggy 1950s street at dusk, traffic and walkers, refinery stacks at the end
  { id: 1, set: "A", light: "smog", w: 0, lead: 0, dof: 0,
    cam: (t, L) => glide(C([4.1, 1.3, 20], [0, 4, -60], 44, 0.04), C([4.0, 1.7, 15.5], [0, 4.5, -60], 42, -0.02), t, 0, L + 10),
    stage: (W, t, f) => { traffic(W, t + 40); walkersOn(W, t, f, "neutral"); W.smog.group.visible = true; } },
  // 2 "in every human on Earth." a kid on the kerb right behind a puffing tailpipe
  { id: 2, set: "A", light: "smog", w: 5, dof: 11, focus: [5.2, 0.85, 2.0],
    cam: (t) => crept(C([3.95, 0.95, 4.3], [5.25, 0.82, 1.9], 40, 0.05), t, 0.003),
    stage: (W, t, f) => {
      const hc = W.heroCar; hc.visible = true; hc.position.set(3.3, 0, -1.0); hc.rotation.y = Math.PI / 2;
      exhaustAt(W, hc, t + 30, 1.5); W.exhaust.group.position.set(4.35, 0.25, 1.85);
      show(W.kids[0], { x: 5.25, z: 1.75, yaw: face(5.25, 1.75, 3.9, 4.3) - 0.3, expr: t > 12 ? "nervous" : "neutral", handR: t > 14 ? [0.04, 0.62, 0.16] : [0.2, 0.42, 0.06], handL: [-0.2, 0.42, 0.06], headPitch: t > 14 ? 0.15 : 0, bounce: t > 14 ? Math.abs(Math.sin(t * 0.7)) * 0.02 : 0 }, f, 41);
      W.kids[0].root.position.y = SW;
      show(W.walkers[1], { x: 6.0, z: 1.0, yaw: face(6.0, 1.0, 3.9, 4.3) - 0.4, expr: "nervous", handL: [-0.12, 0.85, 0.2], handR: [0.2, 0.62, 0.06] }, f, 21); W.walkers[1].root.position.y = SW;
      W.smog.group.visible = true;
    } },
  // 3 "The oil industry told him to stop." the oilman jabs a finger at Patterson across the bench, slams it on "stop"
  { id: 3, set: "C", light: "lab", w: 9, dof: 9,
    cam: (t) => crept(C([0.12, 1.5, 4.5], [0.1, 1.3, 1.25], 48, -0.04), t, 0.0025),
    stage: (W, t, f) => {
      const slam = rel(9, 15) - 2, k = sstep((t - slam) / 4);
      show(W.patterson, { x: -0.28, z: 1.3, yaw: 1.0, expr: t > slam ? "shock" : "stern", handL: [-0.2, 0.62, 0.08], handR: [0.2, 0.62, 0.08], bounce: t > slam && t < slam + 6 ? 0.03 : 0 }, f, 3);
      show(W.oilman, { x: 0.5, z: 1.25, yaw: -0.95, expr: "stern", lean: 0.12 + k * 0.1, handR: t < slam ? [0.12, 1.25 + Math.sin(t * 0.6) * 0.05, 0.42] : [0.15, 1.0 - k * 0.05, 0.5], handL: [-0.22, 0.62, 0.08] }, f, 4);
    } },
  // 4 "Clair Patterson just wanted to know how old the Earth is." push in: he holds a meteorite chunk up to the lamp
  { id: 4, set: "C", light: "lab", w: 16, dof: 12, focus: [-0.1, 1.38, 1.4],
    cam: (t, L) => glide(orb(P0[0], P0[2], 0.35, 2.4, 1.55, 1.38, 40, 0.04), orb(P0[0], P0[2], 0.35, 1.4, 1.5, 1.4, 38, -0.02), t, 0, Math.min(50, L)),
    stage: (W, t, f) => {
      show(W.patterson, { x: P0[0], z: P0[2], yaw: 0.35, expr: "curious", handR: [0.06, 1.08, 0.42], handL: [-0.22, 0.62, 0.08], headYaw: 0.1, headPitch: 0.2 }, f, 3);
      W.meteorC.visible = true; const hp = handWorld(W.patterson, W.sets.C, [0.06, 1.24, 0.47]); W.meteorC.position.copy(hp); W.meteorC.rotation.set(t * 0.02, t * 0.03, 0);
    } },
  // 5 "how old the Earth is." the Earth turning in the dark
  { id: 5, set: "E", light: "dark", w: 23, dof: 0,
    cam: (t) => crept(C([E_GLOBE[0] + 0.8, 1.9, 4.6], [E_GLOBE[0], 1.6, 0], 40, 0.03), t, 0.003),
    stage: (W, t) => { W.earth.g.visible = true; W.earth.earth.rotation.y = t * 0.012; } },
  // 6 "His problem?" snap in on his face
  { id: 6, set: "C", light: "lab", w: 27, dof: 12,
    cam: (t) => snap(crept(orb(P0[0], P0[2], 0.2, 1.9, 1.5, 1.42, 40, -0.05), t, 0.002), t, 3, 0.75, 7),
    stage: (W, t, f) => { show(W.patterson, { x: P0[0], z: P0[2], yaw: 0.2, expr: "stern", handL: [-0.22, 0.62, 0.08], handR: [0.22, 0.62, 0.08], headPitch: 0.05 }, f, 3); } },
  // 7 "Lead." hard cut ECU: the instrument's needle slams into the red
  { id: 7, set: "C", light: "lab", w: 29, lead: 1, dof: 14, focus: [0.73, 1.3, 0.03],
    cam: (t) => crept(C([0.62, 1.36, 0.62], [0.73, 1.3, 0.03], 40, 0.08), t, 0.002),
    stage: (W, t) => { const k = sstep(t / 5); W.needleC.rotation.z = 0.9 - k * 1.65 + Math.sin(t * 1.9) * 0.08 * k; } },
  // 8 "It was in the dust, the air," wide lab, grey dust hanging in the lamp light, he waves at it
  { id: 8, set: "C", light: "lab", w: 30, dof: 6,
    cam: (t, L) => glide(C([2.7, 1.75, 3.9], [-0.1, 1.45, 0.8], 44, 0.04), C([2.0, 1.6, 3.2], [-0.15, 1.4, 1.0], 42, -0.03), t, 0, L),
    stage: (W, t, f) => {
      W.dust.group.visible = true; W.dust.update(t / FPS + 3, 1.0);
      show(W.patterson, { x: P0[0], z: P0[2], yaw: 0.6, expr: "nervous", handR: [0.25 + Math.sin(t * 0.35) * 0.12, 1.3, 0.25], handL: [-0.22, 0.62, 0.08], headYaw: Math.sin(t * 0.08) * 0.4, headPitch: -0.2 }, f, 3);
    } },
  // 9 "even on his hands." he raises both hands: grey specks on them
  { id: 9, set: "C", light: "lab", w: 37, dof: 12, focus: [-0.15, 1.3, 1.45],
    cam: (t) => crept(orb(P0[0], P0[2], 0.15, 1.45, 1.42, 1.32, 40, 0.05), t, 0.003),
    stage: (W, t, f) => {
      const k = sstep(t / 8);
      show(W.patterson, { x: P0[0], z: P0[2], yaw: 0.15, expr: t > 10 ? "shock" : "curious", handL: [-0.12, 0.7 + k * 0.5, 0.12 + k * 0.2], handR: [0.12, 0.7 + k * 0.5, 0.12 + k * 0.2], headPitch: 0.3 }, f, 3);
      W.handSpecks.forEach((s, i) => { const h = W.patterson.arms[i % 2].hand; if (s.parent !== h) h.add(s); s.visible = true; const a = i * 2.4; s.position.set(Math.cos(a) * 0.05, Math.sin(a) * 0.05, 0.03); });
      W.dust.group.visible = true; W.dust.update(t / FPS + 6, 0.6);
    } },
  // 10 "It ruined every measurement." he crumples the readout and throws it; the needle twitches in the foreground
  { id: 10, set: "C", light: "lab", w: 41, dof: 9, focus: [-0.15, 1.35, 1.12],
    cam: (t) => crept(C([1.45, 1.38, 2.35], [-0.15, 1.3, 1.1], 42, -0.04), t, 0.0025),
    stage: (W, t, f) => {
      const thr = 16, k = clamp01((t - thr) / 14);
      show(W.patterson, { x: P0[0], z: P0[2], yaw: 0.75, expr: "grit", handR: t < thr ? [0.12, 1.05, 0.3] : [0.3, 1.25, 0.35], handL: t < thr ? [-0.08, 1.05, 0.3] : [-0.22, 0.62, 0.08], lean: t < thr ? 0.05 : -0.05 }, f, 3);
      W.crumple.visible = true;
      if (t < thr) W.crumple.position.copy(handWorld(W.patterson, W.sets.C, [0.02, 1.08, 0.32]));
      else { const s = handWorld(W.patterson, W.sets.C, [0.3, 1.25, 0.35]); W.crumple.position.set(s.x - k * 1.6, s.y + Math.sin(k * Math.PI) * 0.4 - k * 0.5, s.z - k * 1.2); }
      W.needleC.rotation.z = -0.4 + Math.sin(t * 2.3) * 0.5;
    } },
  // 11 "So he built one of the first clean rooms," bright white room, Patterson in a white suit walks to the bench
  { id: 11, set: "B", light: "clean", w: 45, dof: 0,
    cam: (t, L) => glide(C([3.1, 1.8, 4.6], [1.4, 1.2, 0.6], 46, 0.04), C([2.0, 1.6, 3.6], [0.5, 1.25, 0.6], 44, -0.02), t, 0, L),
    stage: (W, t, f) => { const k = clamp01(t / 45); const x = 2.6 - k * 2.1; show(W.pattersonW, { x, z: 0.85, yaw: face(x, 0.85, 0, 0.85) + (k >= 1 ? 0.6 : 0.3), walk: k < 1 ? t / 22 : undefined, expr: "smile", handL: [-0.22, 0.62, 0.08], handR: [0.22, 0.62, 0.08] }, f, 5); } },
  // 12 "and a meteorite finally gave him the answer." ECU meteorite in the spotlight, he leans in behind it
  { id: 12, set: "B", light: "clean", w: 54, dof: 14, focus: [0.35, 1.06, 0.1],
    cam: (t) => snap(crept(C([0.45, 1.36, 1.25], [0.35, 1.12, 0.0], 40, -0.05), t, 0.002), t, rel(54, 58) - 2, 0.85, 8),
    stage: (W, t, f) => { show(W.pattersonW, { x: 0.3, z: -0.85, yaw: 0, expr: t > rel(54, 58) ? "smile" : "curious", lean: 0.3, handL: [-0.2, 0.95, 0.3], handR: [0.2, 0.95, 0.3], headPitch: 0.3 }, f, 5); W.meteor.rotation.y = t * 0.01; } },
  // 13 "Four point five five billion years." FLASH: the Earth, pulling back
  { id: 13, set: "E", light: "dark", w: 62, dof: 0,
    cam: (t, L) => glide(C([E_GLOBE[0] + 0.3, 1.8, 2.7], [E_GLOBE[0], 1.6, 0], 40, -0.06), C([E_GLOBE[0] + 1.0, 2.1, 5.4], [E_GLOBE[0], 1.6, 0], 40, 0.04), t, 0, L),
    stage: (W, t) => { W.earth.g.visible = true; W.earth.earth.rotation.y = -0.4 + t * 0.02; } },
  // 14 "Then he asked: where is all this lead coming from?" at the window, looking out, puzzled
  { id: 14, set: "C", light: "lab", w: 68, dof: 9, focus: [2.3, 1.4, -2.4],
    cam: (t) => crept(C([3.55, 1.55, -0.55], [2.3, 1.42, -2.45], 42, 0.04), t, 0.0025),
    stage: (W, t, f) => { show(W.patterson, { x: 2.3, z: -2.4, yaw: 2.3 - sstep((t - 24) / 12) * 1.3, expr: "curious", handL: [-0.22, 0.62, 0.08], handR: [0.06, 1.18, 0.22], headPitch: -0.1 }, f, 3); } },
  // 15 "Gasoline." hard cut: the gas pump's glowing globe, snap zoom, a car waits
  { id: 15, set: "A", light: "smog", w: 78, lead: 1, dof: 9, focus: [-8.6, 1.5, 5.0],
    cam: (t) => snap(crept(C([-6.6, 1.25, 7.1], [-8.6, 1.55, 5.0], 42, 0.06), t, 0.002), t, 1, 0.78, 6),
    stage: (W, t) => { traffic(W, t + 120, 0); const hc = W.heroCar; hc.visible = true; hc.position.set(-6.3, 0, 3.2); hc.rotation.y = -Math.PI / 2; W.smog.group.visible = true; } },
  // 16 "Back in 1924, five refinery workers died making leaded fuel." the refinery shed leaking green fumes; workers stagger out
  { id: 16, set: "A", light: "smog", w: 79, dof: 5,
    cam: (t, L) => glide(C([64.6, 1.35, -49.6], [59.8, 1.7, -58.5], 44, 0.04), C([63.6, 1.45, -50.8], [59.8, 1.6, -58.0], 42, -0.02), t, 0, L),
    stage: (W, t, f) => {
      W.greenGas.group.visible = true; W.greenGas.update(t / FPS + 2, 1);
      const fall = rel(79, 86) - 3, k = sstep((t - fall) / 10);
      W.workers.forEach((w, i) => {
        const x = 60 - 1.6 + i * 1.6, z = -60 + 3.6 + i * 0.5 + Math.min(t, 60) * 0.01;
        const down = i === 1 ? k : 0;
        show(w, { x, z, yaw: 0.65 - i * 0.12, expr: i === 1 && t > fall ? "shock" : "nervous", walk: down > 0 ? undefined : t / 34 + i, lean: 0.25 + down * 0.55 + Math.sin(t * 0.2 + i) * 0.08, bounce: -down * 0.45, headPitch: 0.2, handL: [-0.25, 0.55 + down * 0.2, 0.25 + down * 0.3], handR: i === 0 ? [0.05, 1.3, 0.15] : [0.25, 0.55 + down * 0.2, 0.25 + down * 0.3] }, f, 30 + i);
        w.root.position.y = 0.02;
      });
    } },
  // 17 "So its champion, Thomas Midgley," over the reporters' hats: Midgley grins behind his table, flashbulbs pop
  { id: 17, set: "E", light: "dark", w: 90, dof: 7,
    cam: (t) => crept(C([E_PRESS + 0.75, 1.68, 3.45], [E_PRESS, 1.32, -0.5], 42, 0.04), t, 0.003),
    stage: (W, t, f) => { pressScene(W, t, f, "smile", false); } },
  // 18 "washed his hands in it for reporters," ECU: his hands rub in the bowl of red fluid, flash
  { id: 18, set: "E", light: "dark", w: 95, lead: 1, dof: 13, focus: [E_PRESS, 0.95, 0.05],
    cam: (t) => crept(C([E_PRESS + 0.12, 1.42, 1.02], [E_PRESS, 1.02, -0.1], 40, -0.06), t, 0.002),
    stage: (W, t, f) => { pressScene(W, t, f, "smile", true); } },
  // 19 "to prove it was safe." CU: big grin, wet hands up, flash
  { id: 19, set: "E", light: "dark", w: 102, dof: 11,
    cam: (t) => snap(crept(C([E_PRESS + 0.25, 1.5, 1.05], [E_PRESS, 1.42, -0.55], 40, 0.05), t, 0.002), t, rel(102, 106) - 2, 0.85, 7),
    stage: (W, t, f) => { pressScene(W, t + 50, f, "smile", false, true); } },
  // 20 "Months later, he was treated for lead poisoning." sick in bed, thermometer, sweating
  { id: 20, set: "E", light: "dark", w: 107, dof: 9,
    cam: (t) => crept(C([E_BED + 0.55, 1.45, 1.55], [E_BED, 1.05, -0.45], 42, -0.04), t, 0.003),
    stage: (W, t, f) => {
      show(W.midgley, { x: E_BED, z: -0.5, yaw: 0, expr: "nervous", bounce: -0.42 + Math.sin(t * 1.3) * 0.006, handL: [-0.18, 0.7, 0.3], handR: [0.18, 0.7, 0.3], footL: [-0.12, 0.1, 0.6], footR: [0.12, 0.1, 0.6], headTilt: 0.12 }, f, 6);
      W.midgley.root.position.y = 0.55;
      W.thermo.visible = true; W.midgley.root.updateWorldMatrix(true, true); W.sets.E.updateWorldMatrix(true, false); const p = new THREE.Vector3(0.05, 0.15, 0.22); W.midgley.head.localToWorld(p); W.sets.E.worldToLocal(p); W.thermo.position.copy(p); W.thermo.rotation.set(1.2, 0, 0.5);
    } },
  // 21 "Patterson checked ancient bones." glide across the two bones on their pedestals, both clean
  { id: 21, set: "E", light: "dark", w: 115, dof: 5, focus: [E_BONES, 1.1, 0],
    cam: (t, L) => glide(C([E_BONES - 0.9, 1.55, 3.8], [E_BONES, 1.1, 0], 42, 0.04), C([E_BONES - 0.5, 1.45, 3.3], [E_BONES, 1.1, 0], 42, -0.02), t, 0, L),
    stage: (W) => { W.specks.forEach((s) => (s.visible = false)); } },
  // 22 "Modern ones held hundreds of times more lead." the modern bone fills with grey lead specks, snap on "hundreds"
  { id: 22, set: "E", light: "dark", w: 119, dof: 10, focus: [E_BONES + 0.45, 1.1, 0.15],
    cam: (t) => snap(crept(C([E_BONES + 0.75, 1.3, 2.4], [E_BONES + 0.42, 1.1, 0], 42, 0.05), t, 0.002), t, rel(119, 122) - 2, 0.8, 7),
    stage: (W, t) => { const n = Math.floor(clamp01((t - 8) / 40) * W.specks.length); W.specks.forEach((s, i) => { s.visible = i < n; s.scale.setScalar(i < n - 3 ? 1 : 0.5); }); } },
  // 23 "The industry hit back. He lost contracts," the oilman tears the contract in two
  { id: 23, set: "E", light: "dark", w: 127, dof: 8,
    cam: (t) => crept(C([E_DESK + 0.35, 1.45, 1.95], [E_DESK, 1.22, -0.35], 42, 0.05), t, 0.003),
    stage: (W, t, f) => {
      const rip = rel(127, 129) - 1, k = sstep((t - rip) / 5);
      const hl: V3 = [-0.1 - k * 0.22, 1.12, 0.35], hr: V3 = [0.1 + k * 0.22, 1.12, 0.35];
      show(W.oilman, { x: E_DESK, z: -0.45, yaw: 0, expr: t > rip ? "grit" : "stern", handL: hl, handR: hr, lean: 0.05 }, f, 4);
      const a = handWorld(W.oilman, W.sets.E, hl), b = handWorld(W.oilman, W.sets.E, hr);
      W.paperL.visible = W.paperR.visible = true;
      W.paperL.position.set(a.x + 0.09, a.y - 0.06, a.z + 0.02); W.paperR.position.set(b.x - 0.09, b.y - 0.06, b.z + 0.02);
      W.paperL.rotation.set(0, 0, k * 0.35); W.paperR.rotation.set(0, 0, -k * 0.35);
    } },
  // 24 "and a seat on a national lead panel." the panel stares; the empty chair slides away from Patterson
  { id: 24, set: "E", light: "dark", w: 134, dof: 6,
    cam: (t) => crept(C([E_PANEL + 0.9, 2.35, -1.65], [E_PANEL + 2.75, 1.15, 0.45], 42, -0.04), t, 0.0025),
    stage: (W, t, f) => {
      W.panel.forEach((p, i) => { show(p, { x: E_PANEL - 1.6 + i * 1.0, z: -0.72, yaw: face(-1.6 + i, -0.72, 2.8, 0.4) * 0.5, expr: "stern", bounce: -0.3, handL: [-0.15, 0.82, 0.38], handR: [0.15, 0.82, 0.38], footL: [-0.12, 0, 0.35], footR: [0.12, 0, 0.35], headYaw: 0.5 }, f, 60 + i); });
      const k = sstep((t - rel(134, 136)) / 10);
      W.panelChair.visible = true; W.panelChair.position.set(2.45 - k * 1.6, 0, -0.35 - k * 0.9); W.panelChair.rotation.y = 0.4 + k * 0.6;
      show(W.patterson, { x: E_PANEL + 2.85, z: 0.45, yaw: face(2.85, 0.45, 0.7, -1.65), expr: t > rel(134, 136) + 4 ? "shock" : "neutral", handL: [-0.22, 0.62, 0.08], handR: [0.22, 0.62, 0.08] }, f, 3);
    } },
  // 25 "He kept fighting anyway." low angle: he strides down the campus path with his briefcase
  { id: 25, set: "D", light: "day", w: 142, dof: 6,
    cam: (t) => { const z = 3 + t * 0.045; return C([0.7, 0.75, z + 3.1], [0, 1.45, z], 44, 0.06, true); },
    stage: (W, t, f) => {
      const z = 3 + t * 0.045; const hr: V3 = [0.24, 0.6, 0.02];
      show(W.patterson, { x: 0, z, yaw: 0, walk: t / 20, expr: "grit", handR: hr, handL: [-0.22, 0.62, 0.06] }, f, 3);
      W.case_.visible = true; W.case_.position.copy(handWorld(W.patterson, W.sets.D, hr)); W.case_.rotation.set(0, 0, 0);
    } },
  // 26 "Leaded gas was phased out," clean day at the gas station, blue sky, traffic flowing
  { id: 26, set: "A", light: "day", w: 146, dof: 0,
    cam: (t, L) => glide(C([-5.3, 1.6, 11.5], [-8.4, 1.7, 4.0], 44, -0.03), C([-4.6, 2.0, 12.6], [-6.5, 2.4, 2.0], 44, 0.03), t, 0, L),
    stage: (W, t, f) => { traffic(W, t + 200); walkersOn(W, t, f, "smile", 6); } },
  // 27 "and Americans' blood lead fell by up to eighty percent." kids skip down the kerb, crane up into a clear sky
  { id: 27, set: "A", light: "day", w: 151, dof: 0,
    cam: (t, L) => glide(C([4.35, 1.0, 9.0], [5.8, 0.9, 2.5], 42, 0.03), C([4.3, 3.4, 12.0], [1.5, 6.0, -40], 46, -0.03), t, 26, L - 26),
    stage: (W, t, f) => {
      traffic(W, t + 260); walkersOn(W, t + 100, f, "smile", -6);
      W.kids.forEach((k, i) => { const z = 2.6 + i * 0.9 + t * 0.03; show(k, { x: 5.6 + i * 0.6, z, yaw: -0.25, walk: t / 14 + i * 0.5, bounce: Math.abs(Math.sin(t * 0.22 + i)) * 0.06, expr: "smile", handL: [-0.25, 0.9, 0.05], handR: [0.25, 0.9, 0.05] }, f, 41 + i); k.root.position.y = SW; });
    } },
  // 28 "The man who measured the age of the Earth" on the lawn he looks up at the sky, relieved
  { id: 28, set: "D", light: "day", w: 161, dof: 8,
    cam: (t, L) => glide(orb(0.6, 6, 0.3, 2.0, 1.15, 1.5, 42, 0.04), orb(0.6, 6, 0.3, 2.5, 0.95, 1.75, 42, -0.03), t, 0, L),
    stage: (W, t, f) => { show(W.patterson, { x: 0.6, z: 6, yaw: 0.3, expr: "relief", headPitch: -0.35, handL: [-0.22, 0.62, 0.06], handR: [0.22, 0.62, 0.06] }, f, 3); W.case_.visible = true; W.case_.position.set(0.95, 0.3, 6.1); } },
  // 29 "helped clean the air for everyone on it." the Earth again, bright and clear, slow pull back
  { id: 29, set: "E", light: "dark", w: 170, dof: 0,
    cam: (t, L) => glide(C([E_GLOBE[0] - 0.8, 1.9, 3.6], [E_GLOBE[0], 1.6, 0], 40, 0.04), C([E_GLOBE[0] - 1.2, 2.2, 5.6], [E_GLOBE[0], 1.7, 0], 42, -0.03), t, 0, L),
    stage: (W, t) => { W.earth.g.visible = true; W.earth.earth.rotation.y = 2.4 + t * 0.012; W.earth.atm.scale.setScalar(1 + 0.02 * Math.sin(t * 0.1)); } },
  // 30 "Would you have kept fighting, if it cost you your funding?" Patterson turns from the bench and looks at us
  { id: 30, set: "C", light: "lab", w: 178, dof: 11,
    cam: (t) => crept(orb(P0[0], P0[2], 0.15, 1.75, 1.5, 1.44, 38, 0.03), t, 0.003),
    stage: (W, t, f) => { const k = sstep(t / 14); show(W.patterson, { x: P0[0], z: P0[2], yaw: 0.15 - (1 - k) * 2.2, expr: t > 16 ? "curious" : "neutral", handL: [-0.22, 0.62, 0.08], handR: [0.22, 0.62, 0.08] }, f, 3); } },
];

/** Midgley at the press table with reporters around; wet = hands in the bowl, up = hands raised */
function pressScene(W: World, t: number, f: number, expr: Pose["expr"], wet: boolean, up = false) {
  const hl: V3 = wet ? [-0.07 - Math.sin(t * 0.5) * 0.03, 0.92, 0.58] : up ? [-0.28, 1.45, 0.25] : [-0.35, 1.0, 0.3];
  const hr: V3 = wet ? [0.07 + Math.sin(t * 0.5) * 0.03, 0.92, 0.6] : up ? [0.28, 1.45, 0.25] : [0.35, 1.0, 0.3];
  show(W.midgley, { x: E_PRESS, z: -0.55, yaw: 0, expr, handL: hl, handR: hr, lean: wet ? 0.18 : 0, headPitch: wet ? 0.3 : -0.05 }, f, 6);
  W.reporters.forEach((r, i) => {
    const a = [-1.25, -0.8, 0.8, 1.25][i], x = E_PRESS + Math.sin(a) * 2.0, z = -0.5 + Math.cos(a) * 2.0;
    const camH: V3 = [0.0, 1.38, 0.22];
    show(r, { x, z, yaw: face(x, z, E_PRESS, -0.5), expr: "curious", handL: [-0.08, 1.32, 0.22], handR: [0.08, 1.32, 0.22], headPitch: 0.05 }, f, 70 + i);
    const c = W.cams[i]; c.g.visible = true; const p = handWorld(r, W.sets.E, camH); c.g.position.copy(p); W.sets.E.worldToLocal(p.clone()); c.g.rotation.set(0, r.root.rotation.y, 0);
  });
  // flashbulbs: one pops every ~11 frames, round robin
  let fl = 0;
  W.cams.forEach((c, i) => { const ph = (t + i * 11) % 44; const k = ph < 4 ? [1, 0.6, 0.3, 0.1][ph] : 0; c.bulbM.emissiveIntensity = 0.3 + k * 30; fl = Math.max(fl, k); });
  W.flashL.intensity = fl * 40;
  W.splash.forEach((d, i) => { d.visible = wet; if (!wet) return; const u = ((t * 0.07 + i / W.splash.length) % 1); d.position.set(E_PRESS + Math.cos(i * 2.1) * (0.05 + u * 0.18), 0.92 + Math.sin(u * Math.PI) * 0.16, 0.05 + Math.sin(i * 1.7) * (0.05 + u * 0.12)); });
}

for (let i = 0; i < SHOTS.length; i++) { const s = SHOTS[i]; (s as any).a = i === 0 ? 0 : Math.max(0, ws(s.w) - (s.lead ?? 2)); }
export const shotA = (s: Shot) => (s as any).a as number;
export const shotB = (i: number) => (i + 1 < SHOTS.length ? shotA(SHOTS[i + 1]) : TOTAL);
export const shotIndexAt = (f: number) => { let k = 0; for (let i = 0; i < SHOTS.length; i++) if (f >= shotA(SHOTS[i])) k = i; return k; };
export const FLASH_AT = ws(62) - 2;
export const XFADE: Record<number, number> = { 26: 8, 29: 10 };
export const KICKS = (): number[] => [ws(15) - 1, ws(29), ws(129)];
export const kickAt = (f: number) => { let a = 0; for (const k of KICKS()) { const d = f - k; if (d >= 0 && d < 8) a += (d % 2 ? -1 : 1) * 0.06 * (1 - d / 8); } return a; };

export const camFor = (i: number, f: number, withKick = true): Cam => {
  const s = SHOTS[i];
  const t = f - shotA(s), L = shotB(i) - shotA(s);
  const c = s.cam(t, L);
  const ox = SET_X[s.set];
  const k = withKick ? kickAt(f) : 0;
  return { ...c, pos: [c.pos[0] + ox + k * 0.4, c.pos[1] + k * 0.25, c.pos[2]], look: [c.look[0] + ox, c.look[1], c.look[2]], roll: c.roll + k * 0.3 };
};
