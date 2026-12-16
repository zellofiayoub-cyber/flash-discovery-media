// EP12 "Wouldhave" - CHARACTER LAYER ONLY (template: shaw/Film.tsx): our 3D cartoon characters + moving props (the tin
// self-righting model that flips and rolls back up in its tub, the curved wooden float in the bucket, the guinea, the
// money bag, sailors on the wreck's yards) on a transparent background, each shot with the SAME camera as its Blender
// plate (shorts/wouldhave/plates/plates.py CAMS), holdouts for the plate's foreground (plates.ts), shadow-catcher
// floor, lights matched to the plate. Owner 12-13 motion rules: eased pose changes (sstep), overlapping action (head
// 3 f, hands 5 f late), idle life (Pose.life), blinks. Composited by shorts/wouldhave/final/composite.py.
import React, { useMemo } from "react";
import * as THREE from "three";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import { Char3D, blinkAt, Pose, V3, Expr } from "./char3d";
import { talkAt, AUDIO_END } from "./words";
import { PLATES, OS } from "./plates";

export const FPS = 30;
export const WOULD_FRAMES = Math.ceil(AUDIO_END * FPS);
type PlateId = keyof typeof PLATES.cams;
// shot list: [first frame, plate]
export const SHOTS: [number, PlateId][] = [
  [0, "K1"], [110, "B1"], [232, "B2"], [357, "B3"], [449, "B2"], [534, "H1"], [669, "W1"], [808, "W2"], [927, "W3"], [993, "W4"],
  [1061, "K2"], [1117, "H1"], [1210, "H2"], [1240, "H1"], [1278, "H2"], [1332, "Y1"], [1501, "Z1"], [1607, "Y1"], [1679, "G1"],
  [1796, "K1"], [1846, "W4"], [1866, "Y1"], [1894, "K1"],
];
export const shotAt = (f: number) => { let i = 0; while (i + 1 < SHOTS.length && SHOTS[i + 1][0] <= f) i++; return i; };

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
/** a righting roll: 0 = upright. Tipped to `a0` at frame f0, then rolls back with a damped overshoot */
const rightRoll = (f: number, f0: number, a0: number) => { if (f < f0) return 0; const t = (f - f0) / 30; return a0 * Math.exp(-t * 2.6) * Math.cos(t * 7.5); };

let GLOWTEX: THREE.Texture | null = null;
function glowSprite(color: string) {
  if (!GLOWTEX) { const c = document.createElement("canvas"); c.width = c.height = 128; const g = c.getContext("2d")!;
    const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, "rgba(255,255,255,1)"); r.addColorStop(0.2, "rgba(255,255,255,0.55)"); r.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = r; g.fillRect(0, 0, 128, 128); GLOWTEX = new THREE.CanvasTexture(c); }
  return new THREE.Sprite(new THREE.SpriteMaterial({ map: GLOWTEX, color, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
}

/** double-ended open hull along x (same formula as plates.py hull()): returns a BufferGeometry */
function hullGeo(L: number, B: number, D: number, rise: number, keel: number, nx = 28, na = 14) {
  const pos: number[] = [], idx: number[] = [];
  for (let i = 0; i <= nx; i++) {
    const u = -1 + (2 * i) / nx, x = (u * L) / 2;
    const b = (B / 2) * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(u), 2.2)), 0.55) + 0.002 * L;
    const sh = D + rise * u * u, bot = keel * Math.pow(u, 4);
    for (let j = 0; j <= na; j++) { const a = (Math.PI * j) / na; pos.push(x, bot + (sh - bot) * Math.pow(1 - Math.sin(a), 0.55), -b * Math.cos(a)); }
  }
  for (let i = 0; i < nx; i++) for (let j = 0; j < na; j++) { const a = i * (na + 1) + j; idx.push(a, a + 1, a + na + 2, a, a + na + 2, a + na + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
/** Wouldhave's tin model: a shiny tin double-ended hull, raised air boxes at both ends, three thwarts, a red waterline.
 * Origin = the waterline centre; .roll group rolls about x (the long axis) */
function makeTinBoat() {
  const g = new THREE.Group(); const roll = new THREE.Group(); g.add(roll);
  const tin = new THREE.MeshStandardMaterial({ color: "#d6dce4", roughness: 0.32, metalness: 0.35, side: THREE.DoubleSide, emissive: "#3a4048", emissiveIntensity: 0.25 });
  const h = new THREE.Mesh(hullGeo(0.34, 0.11, 0.06, 0.03, 0.012), tin); h.position.y = -0.03; roll.add(h);
  const red = new THREE.Mesh(hullGeo(0.33, 0.112, 0.012, 0.0, 0.004), new THREE.MeshStandardMaterial({ color: "#c23a2a", roughness: 0.4, side: THREE.DoubleSide })); red.position.y = -0.006; red.scale.set(1.0, 1, 1.02); roll.add(red);
  for (const s of [-1, 1]) { const ab = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.03, 0.06), std("#b8bec6", 0.3, 0.35)); ab.position.set(s * 0.12, 0.03, 0); roll.add(ab); }
  for (const x of [-0.06, 0, 0.06]) { const th = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.005, 0.09), std("#8a6a44", 0.6)); th.position.set(x, 0.022, 0); roll.add(th); }
  const glint = glowSprite("#ffffff"); glint.position.set(0.02, 0.045, 0.05); glint.scale.setScalar(0.04); roll.add(glint);
  shadowAll(g); return { g, roll, glint };
}
/** a wooden stirring stick (pokes the boat / the float over) */
function makeStick() {
  const g = new THREE.Group(); const s = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.009, 0.5, 10), std("#a07a4a", 0.6)); s.position.y = 0.25; g.add(s); shadowAll(g); return g;
}
/** the curved wooden float (a half-moon of wood) */
function makeFloat() {
  const g = new THREE.Group(); const roll = new THREE.Group(); g.add(roll);
  const geo = new THREE.SphereGeometry(0.07, 28, 14, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2); // lower hemisphere = a bowl
  const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: "#b07a42", roughness: 0.55, side: THREE.DoubleSide })); m.scale.set(1.35, 0.6, 0.85); roll.add(m);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.006, 8, 32), std("#8a5a2e", 0.6)); rim.rotation.x = Math.PI / 2; rim.scale.set(1.35, 0.85, 1); roll.add(rim);
  shadowAll(g); return { g, roll };
}
function makeCoin() {
  const g = new THREE.Group(); const c = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.004, 40), new THREE.MeshStandardMaterial({ color: "#f2c24a", roughness: 0.3, metalness: 0.7, emissive: "#8a6a20", emissiveIntensity: 0.5 }));
  g.add(c); const gl = glowSprite("#fff0b0"); gl.position.y = 0.006; gl.scale.setScalar(0.05); g.add(gl); shadowAll(g); return { g, gl };
}
function makeBag() {
  const g = new THREE.Group(); const sack = new THREE.Mesh(new THREE.SphereGeometry(0.1, 20, 16), std("#8a6a3a", 0.85)); sack.scale.set(1, 1.15, 1); g.add(sack);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.05, 0.06, 14), std("#8a6a3a", 0.85)); neck.position.y = 0.12; g.add(neck);
  const tie = new THREE.Mesh(new THREE.TorusGeometry(0.032, 0.008, 8, 20), std("#c23a2a", 0.5)); tie.rotation.x = Math.PI / 2; tie.position.y = 0.11; g.add(tie);
  const lab = new THREE.Mesh(new THREE.CircleGeometry(0.045, 24), std("#f2e6c0", 0.7)); lab.position.set(0, 0.0, 0.1); g.add(lab);
  const p = new THREE.Mesh(new THREE.TorusGeometry(0.02, 0.006, 6, 16, Math.PI * 1.5), std("#2a2a2a", 0.5)); p.position.set(0, 0.0, 0.102); g.add(p);
  shadowAll(g); return g;
}

const Inner: React.FC = () => {
  const f = useCurrentFrame();
  const { camera, scene, gl } = useThree();
  const S = useMemo(() => {
    const root = new THREE.Group();
    const would = new Char3D({ skin: "#f0c4a0", hair: "#5a3a22", hairStyle: "crew", shirt: "#f4f0e6", tie: "#f4f0e6", vest: "#c8902e", coat: "#2c3e6e", pants: "#2a2a34", limb: "#2c3e6e", shoes: "#1e1a1a", hat: { color: "#24242c", band: "#3a3a44" } });
    const great = new Char3D({ skin: "#e8b48c", hair: "#3a2a1a", hairStyle: "crew", shirt: "#f2ede2", vest: "#8a5a32", noTie: true, pants: "#3e5a72", limb: "#f2ede2", shoes: "#3a2a1e", cap: "#5a4a3a", moustache: true });
    const chair = new Char3D({ skin: "#f2c8a8", hair: "#e8e4dc", hairStyle: "bald-ring", glasses: true, shirt: "#ffffff", tie: "#ffffff", vest: "#d8b048", coat: "#7a2232", pants: "#2a2a34", limb: "#7a2232" });
    const gent2 = new Char3D({ skin: "#e4b090", hair: "#d8d4cc", shirt: "#ffffff", tie: "#ffffff", vest: "#e8dcc0", coat: "#2f5a40", pants: "#2a2a34", limb: "#2f5a40" });
    const gent3 = new Char3D({ skin: "#c8946c", hair: "#2a2018", shirt: "#ffffff", tie: "#ffffff", vest: "#b85a3a", coat: "#3a4a7a", pants: "#2a2a34", limb: "#3a4a7a" });
    const girl = new Char3D({ skin: "#d8a07a", hair: "#6a3a1e", bun: true, shirt: "#ffffff", vest: "#e0b84a", skirt: "#c0503a", noTie: true, limb: "#ffffff", shoes: "#2a1a1a", scale: 0.82 });
    const crowdOpts = [
      { skin: "#f0c4a0", hair: "#3a2414", shirt: "#e8dcc0", vest: "#5a7a4a", noTie: true, pants: "#4a4236", limb: "#e8dcc0", cap: "#4a3a2a" },
      { skin: "#a86c48", hair: "#1a1210", bun: true, shirt: "#f4efe4", vest: "#3f6fa8", skirt: "#3f6fa8", noTie: true, limb: "#3f6fa8" },
      { skin: "#e2b08a", hair: "#7a4a2a", hairStyle: "crew" as const, shirt: "#d8e4f0", vest: "#8a3a2a", noTie: true, pants: "#3a3a44", limb: "#d8e4f0" },
      { skin: "#f2cca8", hair: "#a0522d", bun: true, shirt: "#ffffff", vest: "#2f7a6a", skirt: "#6a4a8a", noTie: true, limb: "#2f7a6a" },
      { skin: "#8a5a3c", hair: "#1a1210", shirt: "#f2ead8", vest: "#c8902e", noTie: true, pants: "#2f3a5a", limb: "#f2ead8", hat: { color: "#3a3028", band: "#6a2a1a" } },
      { skin: "#e8bc98", hair: "#c8c0b0", hairStyle: "bald-ring" as const, shirt: "#e8e0d0", vest: "#4a5a7a", noTie: true, pants: "#4a4236", limb: "#4a5a7a" },
    ];
    const crowd = crowdOpts.map((o) => new Char3D(o));
    const sailors = [0, 1, 2].map((k) => new Char3D({ skin: ["#e2b08a", "#a86c48", "#f0c4a0"][k], hair: "#2a1a12", shirt: ["#f2f2f2", "#c8d8e8", "#e8dcc0"][k], vest: ["#2a3a6a", "#7a2a2a", "#3a5a3a"][k], noTie: true, pants: "#3a3a44", limb: "#f2f2f2", cap: "#2a2a34" }));
    const cast = [would, great, chair, gent2, gent3, girl, ...crowd, ...sailors];
    for (const c of cast) { root.add(c.root); shadowAll(c.root); }
    const boat = makeTinBoat(); root.add(boat.g);
    const stick = makeStick(); root.add(stick);
    const flt = makeFloat(); root.add(flt.g);
    const coin = makeCoin(); root.add(coin.g);
    const bag = makeBag(); root.add(bag);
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
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), sh); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; root.add(floor);
    const key = new THREE.DirectionalLight("#fff4e6", 2.1); key.castShadow = true; key.shadow.mapSize.set(2048, 2048);
    const c = key.shadow.camera as THREE.OrthographicCamera; c.left = -6; c.right = 6; c.top = 6; c.bottom = -6; c.far = 60; key.shadow.bias = -0.0005; key.shadow.radius = 6;
    root.add(key, key.target);
    const fill = new THREE.DirectionalLight("#fff2e4", 1.2); root.add(fill, fill.target);
    const hemi = new THREE.HemisphereLight("#eef6ff", "#d8b890", 1.05); root.add(hemi);
    return { root, would, great, chair, gent2, gent3, girl, crowd, sailors, cast, boat, stick, flt, coin, bag, holds, floor, key, fill, hemi };
  }, []);

  gl.toneMapping = THREE.NeutralToneMapping; gl.toneMappingExposure = 1.0; gl.setClearColor(0x000000, 0); gl.shadowMap.type = THREE.PCFSoftShadowMap;
  scene.background = null;
  const si = shotAt(f); const [, pid] = SHOTS[si]; const C = PLATES.cams[pid] as unknown as { loc: string; pos: V3; look: V3; fov: number }; const loc = C.loc;
  const cam = camera as THREE.PerspectiveCamera;
  cam.position.set(...C.pos); cam.lookAt(...C.look); cam.fov = (2 * Math.atan(OS * Math.tan((C.fov * Math.PI) / 360)) * 180) / Math.PI; cam.near = 0.02; cam.far = 400; cam.updateProjectionMatrix();
  const cp = new THREE.Vector3(...C.pos), lk = new THREE.Vector3(...C.look);
  // key from the plate's light side, fill from the camera side (faces always lit)
  S.key.position.set(lk.x + 3.0, lk.y + 2.6, lk.z + 0.6); S.key.target.position.copy(lk);
  S.fill.position.copy(cp).add(new THREE.Vector3(-0.4, 0.8, 0)); S.fill.target.position.copy(lk);
  S.key.intensity = 2.0; S.fill.intensity = 1.2; S.hemi.intensity = 1.0;
  if (loc === "beach") { S.key.position.set(lk.x + 4, lk.y + 3, lk.z - 2); S.key.intensity = 2.2; S.fill.intensity = 1.35; }
  if (pid === "B2") { S.key.position.set(lk.x + 30, lk.y + 30, lk.z + 20); S.key.intensity = 1.8; S.hemi.intensity = 1.2; }
  if (loc === "yard" || loc === "well" || loc === "grave") { S.key.position.set(lk.x - 3, lk.y + 4, lk.z + 1); S.key.intensity = 2.3; S.fill.intensity = 1.3; }
  for (const [k, g] of Object.entries(S.holds)) g.visible = k === loc;
  S.floor.visible = pid !== "B2" && pid !== "K1";
  for (const c of S.cast) c.root.visible = false;
  for (const o of [S.boat.g, S.stick, S.flt.g, S.coin.g, S.bag]) o.visible = false;

  const WT = talkAt("WOULDHAVE", f);
  const show = (c: Char3D, p: Pose, y = 0, seed = 1) => { c.root.visible = true; c.pose({ life: [f, seed], ...p }); c.root.position.y = y; c.root.updateWorldMatrix(true, true); };
  const faceFrom = (ref: PlateId, x: number, z: number) => { const r = PLATES.cams[ref].pos as unknown as V3; return Math.atan2(r[0] - x, r[2] - z); };
  const faceTo = (x: number, z: number, tx: number, tz: number) => Math.atan2(tx - x, tz - z);
  const lag = (n: number) => f - n;
  const hands = (dn = 0.6): { handR: V3; handL: V3 } => ({ handR: [0.26, dn, 0.03], handL: [-0.26, dn, 0.03] });

  if (loc === "home") {
    // the tin boat floats in the tub at (0, 0.925, -1.1), long axis along x
    S.boat.g.visible = true; S.boat.g.position.set(0, 0.925 + Math.sin(f * 0.12) * 0.002, -1.1); S.boat.g.rotation.y = 0.55; S.boat.g.scale.setScalar(0.8);
    let roll = 0;
    if (f < 110) {
      // HOOK: the stick pushes the boat over (to upside down), lifts away, the boat rolls back upright
      const push = kf(f, [[0, 0], [10, 0], [34, Math.PI * 0.98]]);
      roll = f < 40 ? push : rightRoll(f, 40, Math.PI * 0.98);
      S.stick.visible = f < 52; S.stick.position.set(0.0 + 0.06 * Math.sin(push * 0.5), 0.95 + kf(f, [[0, 0.25], [10, 0.02], [34, 0.0], [52, 0.35]]), -1.1 - 0.07 + 0.05 * (push / Math.PI)); S.stick.rotation.set(0.5, 0, 0.0);
    } else if (f >= 1796) {
      // ending: rocked by the stick again on "who invented", then on "Type W or G"
      roll = rightRoll(f, 1800, 1.3) + rightRoll(f, 1900, 1.0);
    } else {
      // K2: Wouldhave pokes his model over, it rights itself
      roll = rightRoll(f, 1080, 2.4);
    }
    S.boat.roll.rotation.x = roll;
    S.boat.glint.material.opacity = 0.4 + 0.6 * Math.max(0, Math.sin(f * 0.08)) ** 4;
    if (pid === "K2") {
      const X = -0.05, Z = -1.95;
      const poke = kf(lag(5), [[1061, 0], [1068, 1], [1080, 1], [1092, 0]]);
      show(S.would, { x: X, z: Z, yaw: faceFrom("K2", X, Z) - 0.15, headPitch: kf(lag(3), [[1061, 0.35], [1095, 0.35], [1105, 0.1]]), headTilt: 0.05,
        expr: f < 1095 ? "curious" : "smile", handR: lerp3([0.2, 0.86, 0.15], [0.1, 0.98, 0.62], poke), handL: [-0.22, 0.83, 0.18], blink: blinkAt(f, 3) }, 0, 1);
    }
  } else if (loc === "beach" && pid !== "Z1") {
    // the crowd on the sand looking out to the wreck (their faces toward -z), the sailors on the yards
    const spots: [number, number][] = [[0.2, 0.6], [1.3, 0.2], [2.5, 0.9], [-0.9, 1.2], [3.4, 0.0], [-1.6, 0.1], [1.8, 2.0]];
    const people = [...S.crowd];
    people.forEach((c, k) => {
      const [x, z] = spots[k]; const look = faceTo(x, z, 8, -138);
      const alarm = f >= 449 ? 1 : 0;
      show(c, { x, z, yaw: look + (pid === "B3" ? 0 : 0), headPitch: -0.05 + 0.03 * Math.sin(f * 0.05 + k), headYaw: 0.08 * Math.sin(f * 0.03 + k * 1.7),
        expr: (["shock", "nervous", "shock", "nervous", "grit", "nervous", "shock"] as Expr[])[k], blink: blinkAt(f, 10 + k),
        handR: k % 3 === 0 && alarm ? [0.12, 1.32, 0.2] : k % 3 === 1 ? [0.1, 1.05, 0.22] : [0.26, 0.6, 0.03], handL: k % 3 === 0 && alarm ? [-0.12, 1.32, 0.2] : [-0.26, 0.6, 0.03] }, 0, 10 + k);
    });
    const SP: V3[] = [[4.71, 13.6, -135.26], [5.63, 12.97, -132.92], [14.81, 15.7, -136.26]]; // hands on the lower yards (plates.py wreck heel)
    S.sailors.forEach((c, k) => {
      let [x, y, z] = SP[k];
      if (k === 1 && f >= 489 && f < 534) { const t = (f - 489) / 30; y -= 4.9 * t * t * 2.5; } // one drops at "drop"
      if (k === 1 && f >= 520) { c.root.visible = false; return; }
      show(c, { x, z, yaw: faceTo(x, z, 0, 0), handR: [0.18, 1.72, 0.05], handL: [-0.18, 1.72, 0.05], expr: "shock", footL: [-0.12, 0.1, 0.0], footR: [0.12, 0.05, 0.05],
        bounce: 0.03 * Math.sin(f * 0.3 + k), blink: blinkAt(f, 40 + k) }, y - 1.6, 40 + k);
    });
    if (pid === "B2") for (const c of people) c.root.visible = false;
  } else if (pid === "Z1") {
    // Redcar: the Zetland on the beach, her crew + the rescued sailors, the crowd cheering
    const spots: [number, number, Expr][] = [[1.3, -8.6, "smile"], [2.3, -7.6, "relief"], [1.2, -7.0, "smile"], [3.1, -8.8, "smile"], [2.6, -6.2, "relief"], [3.6, -7.2, "smile"]];
    S.crowd.forEach((c, k) => {
      const [x, z, e] = spots[k]; const cheer = Math.max(0, Math.sin((f - 1501) * 0.25 + k)) * (k % 2 ? 1 : 0);
      show(c, { x, z, yaw: faceFrom("Z1", x, z) + (k % 2 ? 0.3 : -0.4), expr: e, headYaw: 0.1 * Math.sin(f * 0.05 + k), blink: blinkAt(f, 60 + k),
        handR: k % 2 ? [0.24, 1.6 + cheer * 0.12, 0.12] : [0.26, 0.6, 0.03], handL: k % 2 ? [-0.24, 1.6 + cheer * 0.12, 0.12] : [-0.26, 0.6, 0.03], bounce: k % 2 ? 0.02 * cheer : 0 }, 0, 60 + k);
    });
    S.sailors.forEach((c, k) => {
      const x = 0.9 + k * 0.6, z = -5.0 - (k % 2) * 0.5;
      show(c, { x, z, yaw: faceFrom("Z1", x, z) - 0.2, expr: "relief", headPitch: 0.1, blink: blinkAt(f, 70 + k), handR: [0.16, 1.0, 0.2], handL: [-0.16, 1.0, 0.2] }, 0, 70 + k);
    });
  } else if (loc === "hall") {
    // the committee behind the baize table (z -1.95), Wouldhave in front of it facing them
    const gents: [Char3D, number][] = [[S.chair, 0.0], [S.gent2, -1.1], [S.gent3, 1.1]];
    const WX = 0.35, WZ = -0.05;
    if (pid === "H1") {
      gents.forEach(([c, x], k) => {
        const talk = k === 0 && f >= 534 && f < 669 ? 0.4 + 0.4 * Math.abs(Math.sin(f * 0.45)) : 0;
        const point = k === 0 && f >= 560 && f < 669;
        show(c, { x, z: -1.95, yaw: faceFrom("H1", x, -1.95) * 0.5, expr: f >= 1240 && f < 1278 ? "shock" : k === 0 ? "smile" : "curious", talk, headYaw: 0.1 * Math.sin(f * 0.04 + k),
          handR: point ? [0.42, 1.3, 0.18] : [0.18, 0.86, 0.25], handL: [-0.18, 0.86, 0.25], blink: blinkAt(f, 20 + k) }, 0, 20 + k);
      });
      if (f >= 1117 && f < 1210) {
        // the chairman slides ONE guinea across; Wouldhave looks at it, then at him
        show(S.would, { x: WX, z: WZ, yaw: Math.PI + 0.2, headPitch: kf(lag(3), [[1117, 0.0], [1150, 0.35], [1175, 0.0]]), expr: f < 1170 ? "curious" : "stern", blink: blinkAt(f, 3), ...hands() }, 0, 1);
        S.coin.g.visible = true; S.coin.g.position.set(kf(f, [[1125, -0.2], [1150, 0.25]]), 0.802, -0.5);
      }
      if (f >= 1240) {
        // storms out toward the right of frame
        const u = sstep((f - 1244) / 30);
        show(S.would, { x: lerp(WX, 2.4, u), z: lerp(WZ, 0.9, u), yaw: f < 1246 ? Math.PI + 0.2 : faceTo(WX, WZ, 2.4, 0.9), walk: (f - 1244) / 13, expr: "grit", blink: false,
          handR: [0.18, 0.95, 0.15], handL: [-0.18, 0.95, 0.15] }, 0, 1);
      }
    } else {
      // H2 insert: the guinea slammed down onto the ledger, spinning; later it is quietly picked up ("he kept it")
      S.coin.g.visible = f < 1308; const c0 = f < 1240 ? 1210 : 1278;
      if (f < 1240) {
        const drop = kf(f, [[1210, 0.25], [1216, 0.0]]); S.coin.g.position.set(0.5, 0.808 + drop, -0.79);
        const spin = (f - 1216) * 0.9; const wob = Math.max(0, 1 - (f - 1216) / 26);
        S.coin.g.rotation.set(f < 1216 ? 1.2 : wob * 1.1 * Math.sin(spin), spin, 0);
      } else {
        // lying flat next to the "PAID" line, then lifted out of frame at "he kept it"
        const up = kf(f, [[1296, 0], [1312, 0.4]]); S.coin.g.position.set(0.5, 0.81 + up, -0.79 + up * 0.4); S.coin.g.rotation.set(0.45, 0, 0);
      }
      S.coin.gl.scale.setScalar(0.02 + 0.03 * Math.max(0, Math.sin((f - c0) * 0.15)));
    }
  } else if (loc === "well") {
    const GX = 1.2, GZ = 0.95;   // the girl, by the bucket
    const WX = 1.4, WZ = -0.6;   // Wouldhave, watching
    if (pid === "W1") {
      // walks down the street toward the well, trips on a cobble at "colourful language", shakes his fist
      const u = sstep((f - 669) / 110);
      const x = lerp(0.6, WX + 0.3, u), z = lerp(-6.0, WZ + 1.4, u);
      const trip = f >= 748 && f < 772; const fist = f >= 760 && f < 808;
      show(S.would, { x, z, yaw: f < 770 ? faceTo(0.6, -6.0, WX + 0.3, WZ + 1.4) : faceFrom("W1", x, z) - 0.4, walk: f < 748 ? (f - 669) / 14 : 0, lean: trip ? 0.25 : 0,
        bounce: trip ? 0.03 * Math.exp(-(f - 748) / 4) : 0, expr: f < 748 ? "smile" : f < 760 ? "shock" : "grit", talk: fist ? 0.3 + 0.4 * Math.abs(Math.sin(f * 0.6)) : 0,
        handR: fist ? [0.3, 1.62 + 0.05 * Math.sin(f * 0.9), 0.25] : [0.26, 0.6, 0.03], handL: [-0.26, 0.6, 0.03], blink: blinkAt(f, 3) }, 0, 1);
      show(S.girl, { x: GX, z: GZ, yaw: faceTo(GX, GZ, 0.95, 0.35), headPitch: 0.3, expr: "smile", handR: [0.15, 0.5, 0.25], handL: [-0.15, 0.5, 0.25], blink: blinkAt(f, 5) }, 0, 5);
    } else if (pid === "W2") {
      const G2X = 1.25, G2Z = -0.15, W2X = 1.0, W2Z = -1.4; // W2 framing: both on the lens axis, girl nearer
      show(S.girl, { x: G2X, z: G2Z, yaw: faceTo(G2X, G2Z, 0.95, 0.35), headPitch: 0.35, expr: "smile", handR: [0.15, 0.48, 0.28], handL: [-0.15, 0.48, 0.28], blink: blinkAt(f, 5) }, 0, 5);
      show(S.would, { x: W2X, z: W2Z, yaw: faceTo(W2X, W2Z, 0.95, 0.35), headPitch: kf(lag(3), [[808, 0.1], [860, 0.45]]), headYaw: kf(lag(3), [[808, 0.3], [860, -0.4]]),
        expr: f < 860 ? "curious" : "shock", blink: blinkAt(f, 3), ...hands() }, 0, 1);
    } else if (pid === "W4") {
      // MCU: the idea! (his line) - and later "The clerk"
      const ex = f < 1846;
      show(S.would, { x: WX, z: WZ, yaw: faceFrom("W4", WX, WZ) + 0.15, headPitch: -0.04, headTilt: 0.05, expr: ex ? (f < 1000 ? "shock" : "smile") : "smile", talk: WT,
        bounce: ex && f < 1010 ? 0.02 * Math.exp(-(f - 993) / 5) : 0, handR: ex && f > 1003 ? [0.26, 1.66, 0.28] : [0.26, 0.6, 0.03], handL: [-0.26, 0.6, 0.03], blink: blinkAt(f, 3) }, 0, 1);
    }
    // the float in the bucket (bucket at (0.95, 0, 0.35), water at y 0.24)
    S.flt.g.visible = true; S.flt.g.position.set(0.95, 0.245 + Math.sin(f * 0.15) * 0.003, 0.35); S.flt.g.rotation.y = 0.4;
    S.flt.roll.rotation.x = pid === "W3" ? (f < 961 ? kf(f, [[935, 0], [958, 2.9]]) : rightRoll(f, 961, 2.9)) : 0.05 * Math.sin(f * 0.1);
    if (pid === "W3") { S.stick.visible = f < 966; S.stick.position.set(0.95 + kf(f, [[927, 0.12], [935, 0.05], [958, -0.02], [966, 0.1]]), 0.25 + kf(f, [[927, 0.2], [935, 0.02], [958, 0.02], [966, 0.3]]), 0.35 + 0.04); S.stick.rotation.set(0.2, 0, -0.5); }
  } else if (loc === "yard") {
    // Greathead by the bow of the lifeboat; later with Parliament's money bag
    const X = 3.3, Z = 3.3; const bagOn = f >= 1607 && f < 1872;
    show(S.great, { x: X, z: Z, yaw: faceFrom("Y1", X, Z) - 0.35, headYaw: kf(lag(3), [[1332, -0.5], [1380, -0.5], [1395, 0.2]]), headPitch: -0.05,
      expr: bagOn ? "smile" : f >= 1872 ? "smile" : "curious", handR: bagOn ? [0.14, 0.98, 0.3] : [0.26, 0.6, 0.03], handL: bagOn ? [-0.06, 0.92, 0.3] : [-0.26, 0.6, 0.03],
      bounce: bagOn ? 0.015 * Math.max(0, Math.sin((f - 1607) * 0.3)) : 0, blink: blinkAt(f, 7) }, 0, 7);
    if (bagOn) { S.bag.visible = true; const yaw = S.great.root.rotation.y; const v = new THREE.Vector3(0.04, 0.98, 0.36); S.great.body.localToWorld(v); S.bag.position.copy(v); S.bag.rotation.y = yaw; }
  } else if (loc === "grave") {
    // nobody: the stone alone
  }
  return <primitive object={S.root} dispose={null} />;
};

export const WouldLayer: React.FC = () => (
  <AbsoluteFill>
    <ThreeCanvas width={1440} height={2560} shadows gl={{ alpha: true, antialias: true, premultipliedAlpha: false }} camera={{ fov: 50, near: 0.02, far: 400 }}>
      <Inner />
    </ThreeCanvas>
  </AbsoluteFill>
);
