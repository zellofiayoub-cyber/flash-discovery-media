// Look v2 3D cartoon characters: bean head with a painted face shell, pear torso, tube limbs with simple 2-bone IK,
// ink-dot hands, chunky shoes, optional glasses / hat / lab coat / hair. Everything MeshStandardMaterial so practical
// lights land on faces. Original designs for this channel only.
// EP18 (owner 12-20 look rules): very light skin by default, arms + legs one solid colour (black by default), women
// read as women (rosy cheeks, lipstick, lashes, a modest bust/waist/hip silhouette under loose clothes), hair is a
// fitted shell with a realistic strand material (anisotropic-looking strands, sheen) that follows the head shape.
import * as THREE from "three";

export type Expr = "neutral" | "smile" | "shock" | "nervous" | "stern" | "grit" | "relief" | "curious" | "goo";
export type V3 = [number, number, number];

export type CharOpts = {
  skin?: string; shirt?: string; tie?: string; pants?: string; shoes?: string; limb?: string;
  coat?: string | null; vest?: string | null; hair?: string | null; hairStyle?: "side" | "crew" | "bald-ring";
  glasses?: boolean; moustache?: boolean; beard?: string; hat?: { color: string; band: string } | null; scale?: number;
  shirtMap?: THREE.Texture | null; helmet?: string | null; cap?: string | null; noTie?: boolean;
  skirt?: string | null; bun?: boolean; female?: boolean; hairDo?: "bob" | "rolls" | null; lips?: string; ladyHat?: { color: string; band: string; flower: string } | null; nurseCap?: boolean; lei?: boolean;
};

const std = (c: string, rough = 0.62, metal = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: rough, metalness: metal });
const INK = "#241726";

/** face textures, cached by expression + blink */
const faceCache = new Map<string, THREE.CanvasTexture>();
function faceTex(e: Expr, blink: boolean, moustache: boolean, skin: string, talk = 0, fem = false, lips = "#c42a3c", gx = 0, gy = 0): THREE.CanvasTexture {
  const key = `${e}|${blink}|${moustache}|${skin}|${talk}|${fem}|${lips}|${gx}|${gy}`;
  const hit = faceCache.get(key);
  if (hit) return hit;
  const W = 1024, H = 628;
  const c = document.createElement("canvas"); c.width = W; c.height = H;
  const g = c.getContext("2d")!;
  g.clearRect(0, 0, W, H);
  g.lineCap = "round"; g.lineJoin = "round";
  // texture space: u 0..1 maps theta 0.62..2.17 (left->right across the face), v maps phi (top->bottom)
  const cx = W / 2, ey = 205, dx = 86;
  g.translate(cx, 272); g.scale(1.42, 1.42); g.translate(-cx, -240);
  const big = e === "shock" || e === "goo"; const rx = big ? 88 : 80, ry = big ? 112 : 98;
  const eye = (x: number) => {
    const s = Math.sign(x - cx);
    if (blink) { g.strokeStyle = INK; g.lineWidth = 13; g.beginPath(); g.moveTo(x - 66, ey + 14); g.quadraticCurveTo(x, ey + 58, x + 66, ey + 14); g.stroke(); return; }
    g.fillStyle = "#ffffff"; g.beginPath(); g.ellipse(x, ey, rx, ry, 0, 0, Math.PI * 2); g.fill();
    g.save(); g.clip();
    const pr = big ? 17 : 37, px = x - s * (big ? 8 : 20) + gx * 24, py = ey + 6 + gy * 34;
    g.fillStyle = INK; g.beginPath(); g.ellipse(px, py, pr, pr * 1.18, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = "#ffffff"; g.beginPath(); g.arc(px + pr * 0.35, py - pr * 0.45, pr * 0.3, 0, Math.PI * 2); g.fill();
    const lid = e === "stern" || e === "grit" ? 0.36 : e === "curious" && s < 0 ? 0.26 : 0;
    if (lid) { g.fillStyle = skin; g.strokeStyle = INK; g.lineWidth = 11; const yi = ey - ry + ry * 2 * lid + (e === "curious" ? 0 : 26), yo = ey - ry + ry * 2 * lid - (e === "curious" ? 0 : 26);
      g.beginPath(); g.moveTo(x - 110, s < 0 ? yo : yi); g.lineTo(x + 110, s < 0 ? yi : yo); g.lineTo(x + 110, ey - 160); g.lineTo(x - 110, ey - 160); g.closePath(); g.fill(); g.beginPath(); g.moveTo(x - 110, s < 0 ? yo : yi); g.lineTo(x + 110, s < 0 ? yi : yo); g.stroke(); }
    if (false) { g.fillStyle = skin; g.strokeStyle = INK; g.lineWidth = 9; g.beginPath(); g.ellipse(x, ey + ry * 1.25, rx * 1.25, ry * 0.62, 0, 0, Math.PI * 2); g.fill(); g.stroke(); }
    g.restore();
    g.strokeStyle = INK; g.lineWidth = 10; g.beginPath(); g.ellipse(x, ey, rx, ry, 0, 0, Math.PI * 2); g.stroke();
  };
  if (fem || true) { // rosy cheeks (owner 12-20: visible on women; a faint flush on everyone)
    for (const s of [-1, 1]) { const x = cx + s * 192, y = ey + 122; const r = g.createRadialGradient(x, y, 0, x, y, 62);
      r.addColorStop(0, fem ? "rgba(236,92,110,0.62)" : "rgba(236,110,110,0.22)"); r.addColorStop(1, "rgba(236,92,110,0)"); g.fillStyle = r; g.fillRect(x - 70, y - 70, 140, 140); }
  }
  eye(cx - dx); eye(cx + dx);
  if (fem && !blink) { // lashes: three strokes on the outer top of each eye
    g.strokeStyle = INK; g.lineWidth = 8;
    for (const s of [-1, 1]) { const x = cx + s * dx; const top = ey - ry * 0.86;
      for (let k = 0; k < 3; k++) { const a = (0.25 + k * 0.32) * s; g.beginPath(); g.moveTo(x + s * (34 + k * 19), top + k * 15); g.lineTo(x + s * (34 + k * 19) + Math.sin(a) * 34, top + k * 15 - 26 + k * 6); g.stroke(); } }
  }
  // brows
  g.strokeStyle = INK; g.lineWidth = 15;
  const brow = (x: number, s: number) => {
    let y0 = ey - 122, tilt = 0;
    if (e === "shock" || e === "goo") y0 = ey - 146;
    if (e === "stern" || e === "grit") { y0 = ey - 92; tilt = 24; }
    if (e === "nervous" || e === "relief") { tilt = -14; }
    if (e === "curious") { y0 = s > 0 ? ey - 96 : ey - 142; }
    g.beginPath(); g.moveTo(x - 58 * s, y0 - tilt); g.quadraticCurveTo(x, y0 - 18, x + 52 * s, y0 + tilt); g.stroke();
  };
  brow(cx - dx, 1); brow(cx + dx, -1);
  // nose arc
  g.lineWidth = 10; g.beginPath(); g.moveTo(cx - 12, ey + 92); g.quadraticCurveTo(cx + 24, ey + 100, cx + 4, ey + 116); g.stroke();
  const my = ey + 172;
  if (moustache) {
    g.fillStyle = "#3a2018";
    g.beginPath(); g.moveTo(cx, my - 36);
    g.bezierCurveTo(cx - 40, my - 54, cx - 100, my - 40, cx - 110, my - 14);
    g.bezierCurveTo(cx - 70, my - 22, cx - 30, my - 18, cx, my - 22);
    g.bezierCurveTo(cx + 30, my - 18, cx + 70, my - 22, cx + 110, my - 14);
    g.bezierCurveTo(cx + 100, my - 40, cx + 40, my - 54, cx, my - 36); g.fill();
  }
  g.strokeStyle = fem ? lips : INK; g.lineWidth = fem ? 16 : 12;
  if (talk > 0) { // speaking: open mouth (3 sizes) with teeth + tongue, synced to the speaker's voice envelope
    const mw = 44 + talk * 12, mh = 14 + talk * 17, smile = e === "smile" || e === "relief" ? 8 : 0;
    g.fillStyle = "#3b1420"; g.beginPath(); g.ellipse(cx, my + 6 + smile, mw, mh, 0, 0, Math.PI * 2); g.fill();
    g.save(); g.clip();
    g.fillStyle = "#ffffff"; g.fillRect(cx - mw, my + 6 + smile - mh, mw * 2, Math.max(6, mh * 0.32));
    g.fillStyle = "#e0707a"; g.beginPath(); g.ellipse(cx, my + 6 + smile + mh * 0.85, mw * 0.7, mh * 0.55, 0, 0, Math.PI * 2); g.fill();
    g.restore();
    g.strokeStyle = fem ? lips : INK; g.lineWidth = fem ? 15 : 11; g.beginPath(); g.ellipse(cx, my + 6 + smile, mw, mh, 0, 0, Math.PI * 2); g.stroke();
  } else switch (e) {
    case "smile": case "relief":
      g.fillStyle = "#5a1f2a"; g.beginPath(); g.moveTo(cx - 82, my - 12); g.quadraticCurveTo(cx, my + 86, cx + 82, my - 12); g.closePath(); g.fill(); g.save(); g.clip(); g.fillStyle = "#ffffff"; g.fillRect(cx - 84, my - 14, 168, 20); g.fillStyle = "#e0707a"; g.beginPath(); g.ellipse(cx, my + 48, 36, 20, 0, 0, 7); g.fill(); g.restore(); g.beginPath(); g.moveTo(cx - 82, my - 12); g.quadraticCurveTo(cx, my + 86, cx + 82, my - 12); g.closePath(); g.stroke(); break;
    case "shock": case "goo":
      g.fillStyle = "#3b1420"; g.beginPath(); g.ellipse(cx, my + 22, 46, 54, 0, 0, Math.PI * 2); g.fill(); g.save(); g.clip(); g.fillStyle = "#ffffff"; g.fillRect(cx - 50, my - 36, 100, 18); g.fillStyle = "#e0707a"; g.beginPath(); g.ellipse(cx, my + 66, 34, 24, 0, 0, 7); g.fill(); g.restore(); g.beginPath(); g.ellipse(cx, my + 22, 46, 54, 0, 0, Math.PI * 2); g.stroke(); break;
    case "nervous": {
      g.beginPath(); g.moveTo(cx - 60, my);
      for (let i = 1; i <= 6; i++) g.lineTo(cx - 60 + i * 20, my + (i % 2 ? -10 : 8));
      g.stroke();
      g.fillStyle = "#bfe8ff"; g.strokeStyle = "#5a8fb8"; g.lineWidth = 5;
      g.beginPath(); g.moveTo(cx + 2.2 * dx, ey - 70); g.quadraticCurveTo(cx + 2.2 * dx + 26, ey - 20, cx + 2.2 * dx, ey - 10); g.quadraticCurveTo(cx + 2.2 * dx - 26, ey - 20, cx + 2.2 * dx, ey - 70); g.fill(); g.stroke();
      break;
    }
    case "neutral": if (fem) { g.fillStyle = lips; g.beginPath(); g.moveTo(cx - 40, my); g.quadraticCurveTo(cx - 18, my - 16, cx, my - 6); g.quadraticCurveTo(cx + 18, my - 16, cx + 40, my); g.quadraticCurveTo(cx, my + 26, cx - 40, my); g.fill(); break; }
      g.beginPath(); g.moveTo(cx - 44, my); g.quadraticCurveTo(cx, my + 22, cx + 44, my); g.stroke(); break;
    case "stern": g.beginPath(); g.moveTo(cx - 50, my + 6); g.lineTo(cx + 50, my + 2); g.stroke(); break;
    case "grit":
      g.fillStyle = "#ffffff"; g.beginPath(); g.roundRect(cx - 64, my - 16, 128, 38, 12); g.fill(); g.stroke();
      g.lineWidth = 5; for (let i = -2; i <= 2; i++) { g.beginPath(); g.moveTo(cx + i * 22, my - 16); g.lineTo(cx + i * 22, my + 22); g.stroke(); }
      g.beginPath(); g.moveTo(cx - 64, my + 3); g.lineTo(cx + 64, my + 3); g.stroke(); break;
    case "curious": g.beginPath(); g.moveTo(cx - 40, my + 8); g.quadraticCurveTo(cx + 10, my - 10, cx + 50, my); g.stroke(); break;
    default: g.beginPath(); g.moveTo(cx - 44, my); g.quadraticCurveTo(cx, my + 22, cx + 44, my); g.stroke();
  }
  if (e === "goo") { // egg yolk and white splattered over the face
    const blob = (x: number, y: number, r: number, col: string) => {
      g.fillStyle = col; g.beginPath();
      for (let i = 0; i <= 24; i++) { const a = (i / 24) * Math.PI * 2; const rr = r * (0.78 + 0.22 * Math.sin(i * 2.7 + x)); const px = x + Math.cos(a) * rr, py = y + Math.sin(a) * rr * 0.85; i ? g.lineTo(px, py) : g.moveTo(px, py); }
      g.fill();
    };
    blob(cx + 40, ey + 40, 150, "rgba(250,248,232,0.88)");
    blob(cx - 150, ey + 120, 70, "rgba(250,248,232,0.85)");
    blob(cx + 30, ey + 30, 70, "#f2b01e");
    blob(cx - 120, ey - 40, 34, "#f2b01e");
    blob(cx + 170, ey + 120, 28, "#f2b01e");
    g.fillStyle = "rgba(255,255,255,0.8)"; g.beginPath(); g.arc(cx + 10, ey + 10, 14, 0, Math.PI * 2); g.fill();
    for (let i = 0; i < 4; i++) { g.fillStyle = "#f2b01e"; g.beginPath(); g.ellipse(cx - 60 + i * 50, ey + 200 + (i % 2) * 40, 12, 30, 0, 0, Math.PI * 2); g.fill(); }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  faceCache.set(key, t);
  return t;
}

/** the head's bean shape (chin narrowed, crown a bit pointier, depth flattened) - shared by head and hair shells */
export function bean(g: THREE.BufferGeometry, R: number) {
  const p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) { let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    if (y < 0) { const k = 1 + (0.16 * y) / R; x *= k; z *= k; } else { const k = 1 - (0.06 * y) / R; x *= k; z *= k; }
    p.setXYZ(i, x, y * 1.04, z * 0.93); }
  g.computeVertexNormals();
}
const hairCache = new Map<string, THREE.Material>();
/** realistic hair material: thousands of fine strands (varied light/dark), darker roots, a soft sheen highlight band */
export function hairMat(col: string) {
  const hit = hairCache.get(col); if (hit) return hit;
  const W = 512, H = 512; const c = document.createElement("canvas"); c.width = W; c.height = H; const g = c.getContext("2d")!;
  const base = new THREE.Color(col); const hex = (k: number) => "#" + base.clone().multiplyScalar(k).getHexString();
  const grd = g.createLinearGradient(0, 0, 0, H); grd.addColorStop(0, hex(0.7)); grd.addColorStop(0.35, hex(1.0)); grd.addColorStop(1, hex(0.9)); g.fillStyle = grd; g.fillRect(0, 0, W, H);
  let sd = 1234; const rnd = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; };
  for (let k = 0; k < 2600; k++) { const x = rnd() * W, w = 0.6 + rnd() * 1.4, kk = 0.6 + rnd() * 0.9; g.strokeStyle = hex(kk); g.globalAlpha = 0.25 + rnd() * 0.45; g.lineWidth = w;
    g.beginPath(); g.moveTo(x, -4); g.bezierCurveTo(x + (rnd() - 0.5) * 18, H * 0.33, x + (rnd() - 0.5) * 18, H * 0.66, x + (rnd() - 0.5) * 12, H + 4); g.stroke(); }
  g.globalAlpha = 1;
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(4, 1); t.anisotropy = 8;
  const m = new THREE.MeshPhysicalMaterial({ map: t, roughness: 0.42, metalness: 0, sheen: 1.0, sheenRoughness: 0.35, sheenColor: base.clone().lerp(new THREE.Color("#ffffff"), 0.45), clearcoat: 0.25, clearcoatRoughness: 0.5 });
  hairCache.set(col, m); return m;
}

const UP = new THREE.Vector3(0, 1, 0);
const tmpA = new THREE.Vector3(), tmpB = new THREE.Vector3(), tmpD = new THREE.Vector3();

/** a unit cylinder (height 1 along +y, from y=0) stretched between two points */
class Bone {
  mesh: THREE.Mesh;
  constructor(mat: THREE.Material, r: number, parent: THREE.Object3D) {
    const g = new THREE.CylinderGeometry(r, r, 1, 10, 1, false); g.translate(0, 0.5, 0);
    this.mesh = new THREE.Mesh(g, mat); this.mesh.castShadow = true; parent.add(this.mesh);
  }
  set(a: THREE.Vector3, b: THREE.Vector3) {
    tmpD.subVectors(b, a); const L = tmpD.length();
    this.mesh.position.copy(a); this.mesh.scale.set(1, Math.max(L, 1e-4), 1);
    this.mesh.quaternion.setFromUnitVectors(UP, tmpD.normalize());
  }
}

export type Pose = {
  x?: number; z?: number; yaw?: number; // placement in the world
  headYaw?: number; headPitch?: number; headTilt?: number; lean?: number; side?: number; twist?: number;
  bounce?: number; // vertical jolt (m)
  handL?: V3; handR?: V3; // body space: x right(+)/left(-) of the character, y up from floor, z forward
  footL?: V3; footR?: V3;
  expr?: Expr; blink?: boolean;
  walk?: number; // walk phase (cycles); overrides feet
  gaze?: [number, number]; // pupils: -1..1 right(+)/left(-) of the picture, -1 up .. 1 down
  talk?: number; // 0..1 mouth openness while speaking (use talkAt() from the dialogue envelope)
  life?: [number, number]; // EP10 idle life (owner 12-13): [frame, seed] -> breathing, head drift, weight shift
};

export class Char3D {
  root = new THREE.Group(); // world placement
  body = new THREE.Group(); // lean / bounce
  head = new THREE.Group();
  private faceMat: THREE.MeshStandardMaterial;
  arms: { up: Bone; lo: Bone; hand: THREE.Group; elbow: THREE.Mesh; shoulder: THREE.Mesh; thumb: THREE.Mesh }[] = [];
  legs: { up: Bone; lo: Bone; shoe: THREE.Mesh }[] = [];
  /** EP15: hide the legs (seated in the sled tub) */
  showLegs(v: boolean) { for (const L of this.legs) { L.up.mesh.visible = v; L.lo.mesh.visible = v; L.shoe.visible = v; } }
  private o: CharOpts & { skin: string; moustache: boolean; scale: number; hairStyle: "side" | "crew" | "bald-ring"; shirt: string; tie: string; pants: string; shoes: string; limb: string };
  readonly sh = 1.05; // shoulder height
  readonly hip = 0.56;
  constructor(opts: CharOpts = {}) {
    this.o = { skin: "#fbefe7", shirt: "#e9e4d6", tie: "#8c2f39", pants: "#3e3a4a", shoes: "#2a1d1a", limb: "#141216", glasses: false, moustache: false, hairStyle: "side", scale: 1, ...opts };
    const o = this.o;
    this.root.add(this.body);
    this.root.scale.setScalar(o.scale);
    const skin = std(o.skin, 0.68), shirt = o.shirtMap ? new THREE.MeshStandardMaterial({ map: o.shirtMap, roughness: 0.8 }) : std(o.shirt, 0.7), pants = o.shirtMap ? new THREE.MeshStandardMaterial({ map: o.shirtMap, roughness: 0.8 }) : std(o.pants, 0.72), limb = std(o.limb, 0.6), shoe = std(o.shoes, 0.45);
    // torso: pear lathe from hips to neck
    const prof: THREE.Vector2[] = [];
    // women (owner 12-20): a clearly feminine but modest silhouette - softer shoulders, a narrower waist, a soft bust
    // line and wider hips (the loose top hangs over it; no line or detail on the chest)
    const tp = o.female ? [[0, 0.0], [0.175, 0.0], [0.215, 0.07], [0.19, 0.15], [0.158, 0.23], [0.175, 0.31], [0.182, 0.36], [0.15, 0.44], [0.085, 0.52], [0, 0.54]]
      : [[0, 0.0], [0.17, 0.0], [0.205, 0.08], [0.2, 0.22], [0.18, 0.36], [0.155, 0.46], [0.11, 0.52], [0, 0.545]];
    for (const [r, y] of tp) prof.push(new THREE.Vector2(r, y));
    const torsoG = new THREE.LatheGeometry(prof, 36); torsoG.scale(1, 1, 0.78);
    if (o.female) { const tpp = torsoG.attributes.position as THREE.BufferAttribute; // soft forward bust curve (~11 % depth)
      for (let i = 0; i < tpp.count; i++) { const y = tpp.getY(i), z = tpp.getZ(i); if (z > 0) { const b = Math.exp(-((y - 0.34) ** 2) / (2 * 0.045 ** 2)); const fx = Math.cos(Math.atan2(tpp.getX(i), z)); tpp.setZ(i, z + 0.028 * b * Math.max(0, fx) ** 2); } }
      torsoG.computeVertexNormals(); }
    const torso = new THREE.Mesh(torsoG, o.vest ? std(o.vest, 0.75) : shirt); torso.position.y = this.hip - 0.02; torso.castShadow = true; this.body.add(torso);
    // shirt V + tie
    const vG = new THREE.CircleGeometry(0.075, 3); const v = new THREE.Mesh(vG, shirt); v.rotation.z = -Math.PI / 2; v.position.set(0, this.hip + 0.43, 0.128); v.scale.set(1.1, 0.9, 1); this.body.add(v);
    const tieG = new THREE.ConeGeometry(0.032, 0.22, 4); const tie = new THREE.Mesh(tieG, std(o.tie, 0.5)); tie.visible = !o.noTie; tie.rotation.x = Math.PI; tie.position.set(0, this.hip + 0.37, 0.142); tie.scale.set(1, 1, 0.3); this.body.add(tie);
    // buttons
    if (o.vest) for (let i = 0; i < 3; i++) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.013, 8, 6), std("#c9a24a", 0.3, 0.6)); b.position.set(0.045, this.hip + 0.12 + i * 0.075, 0.158 - i * 0.004); this.body.add(b); }
    // lab coat: flared open shell to the knee
    if (o.coat) {
      const cp: THREE.Vector2[] = [];
      for (const [r, y] of [[0.235, -0.3], [0.225, -0.1], [0.215, 0.08], [0.212, 0.22], [0.192, 0.36], [0.165, 0.46], [0.1, 0.53]]) cp.push(new THREE.Vector2(r, y));
      const cg = new THREE.LatheGeometry(cp, 28, Math.PI * 0.62, Math.PI * 1.76); cg.scale(1, 1, 0.8);
      const coatMat = std(o.coat, 0.8); coatMat.side = THREE.DoubleSide;
      const coat = new THREE.Mesh(cg, coatMat); coat.position.y = this.hip - 0.02; coat.castShadow = true; this.body.add(coat);
      const pk = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.07, 0.01), std(o.coat, 0.85)); pk.position.set(-0.13, this.hip + 0.3, 0.135); pk.rotation.y = -0.45; this.body.add(pk);
      const pen = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.09), std("#1d3f8a", 0.4)); pen.position.set(-0.14, this.hip + 0.34, 0.14); this.body.add(pen);
    }
    // neck + head
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.055, 0.08, 12), skin); neck.position.y = this.hip + 0.55; this.body.add(neck);
    this.head.position.y = this.hip + 0.545; this.body.add(this.head);
    const R = 0.22;
    const hg = new THREE.SphereGeometry(R, 40, 30);
    const p = hg.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) { // bean: chin narrowed, crown a bit pointier, depth flattened
      let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      if (y < 0) { const k = 1 + (0.16 * y) / R; x *= k; z *= k; }
      else { const k = 1 - (0.06 * y) / R; x *= k; z *= k; }
      z *= 0.93; y *= 1.04;
      p.setXYZ(i, x, y, z);
    }
    hg.computeVertexNormals();
    const headM = new THREE.Mesh(hg, skin); headM.position.y = R * 1.04; headM.castShadow = true; this.head.add(headM);
    if (o.beard) { // EP08: chin-curtain beard along the jaw (mouth stays clear)
      const bd = new THREE.Mesh(new THREE.SphereGeometry(R * 1.05, 28, 10, -0.15, Math.PI + 0.3, 2.3, 0.84), std(o.beard, 0.9)); bd.position.y = R * 1.04; bd.scale.set(0.86, 1.04, 0.93); bd.castShadow = true; this.head.add(bd);
    }
    // face shell: partial sphere slightly larger, transparent painted canvas
    this.faceMat = new THREE.MeshStandardMaterial({ map: faceTex("neutral", false, o.moustache, o.skin, 0, !!o.female, o.lips ?? "#c42a3c"), transparent: true, alphaTest: 0.08, roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -2, depthWrite: false });
    const fg = new THREE.SphereGeometry(R * 1.008, 48, 24, Math.PI / 2 - 0.95, 1.9, 0.62, 1.9);
    const fp = fg.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < fp.count; i++) {
      let x = fp.getX(i), y = fp.getY(i), z = fp.getZ(i);
      if (y < 0) { const k = 1 + (0.16 * y) / R; x *= k; z *= k; } else { const k = 1 - (0.06 * y) / R; x *= k; z *= k; }
      fp.setXYZ(i, x, y * 1.04, z * 0.93 + 0.002);
    }
    // phiStart was chosen so the shell faces +z; mirror u so the texture reads left-right correctly
    const face = new THREE.Mesh(fg, this.faceMat); face.position.y = R * 1.04; face.renderOrder = 2; this.head.add(face);
    // ears
    for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.045, 12, 10), skin); e.scale.set(0.5, 1, 0.8); e.position.set(s * R * 0.97, R * 1.0, -0.01); this.head.add(e); }
    // hair (owner 12-20: realistic hair, fitted smoothly to the head, no seams or gaps): shells cut from the SAME bean
    // shape as the head, 3-4 % bigger, with a strand material (fine light/dark strands, root-to-tip gradient, sheen)
    if (o.hair) {
      const hm = hairMat(o.hair);
      const shell = (k: number, th0: number, th1: number, ph0 = 0, phL = Math.PI * 2) => {
        const g = new THREE.SphereGeometry(R * k, 48, 28, ph0, phL, th0, th1 - th0); bean(g, R * k); const m = new THREE.Mesh(g, hm); m.position.y = R * 1.04; m.castShadow = true; this.head.add(m); return m; };
      if (o.hairStyle === "bald-ring") {
        shell(1.03, 1.15, 1.75, Math.PI / 2 + 1.0, Math.PI * 2 - 2.0);
      } else if (o.hairDo === "bob" || o.hairDo === "rolls") {
        // a 1940s shoulder-length style: crown + a back/side drape that leaves the face open, curled ends, (rolls) two
        // victory rolls on top
        const crown = shell(1.05, 0, 1.12); crown.rotation.x = -0.42;
        const drape = shell(1.06, 0.8, 2.35, Math.PI / 2 + 0.95, Math.PI * 2 - 1.9);
        const dp = drape.geometry.attributes.position as THREE.BufferAttribute;   // flare the ends outwards a little
        for (let i = 0; i < dp.count; i++) { const y = dp.getY(i); if (y < 0) { const f = 1 + Math.min(0.22, -y * 0.9); dp.setX(i, dp.getX(i) * f); dp.setZ(i, dp.getZ(i) * f); } }
        drape.geometry.computeVertexNormals();
        if (o.hairDo === "rolls") for (const sx of [-1, 1]) { const rl = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.042, 12, 24), hm); rl.position.set(sx * 0.09, R * 1.98, 0.06); rl.rotation.set(0, Math.PI / 2, 0.2 * sx); this.head.add(rl); }
      } else {
        const cap = shell(1.045, 0, 1.12); cap.rotation.x = -0.42;
        const back = shell(1.035, 1.0, 1.75, Math.PI / 2 + 1.25, Math.PI * 2 - 2.5);
        if (o.hairStyle === "side") { const q = new THREE.Mesh(new THREE.SphereGeometry(0.09, 20, 12), hm); q.scale.set(1.6, 0.55, 1); q.position.set(0.05, R * 2.06, 0.07); q.rotation.z = -0.3; this.head.add(q); }
        void back;
      }
    }
    if (o.glasses) {
      const gm = std("#1a1418", 0.35, 0.3);
      for (const s of [-1, 1]) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.058, 0.009, 8, 24), gm); r.position.set(s * 0.068, R * 1.06, R * 0.93); r.rotation.y = s * 0.28; this.head.add(r);
        const lens = new THREE.Mesh(new THREE.CircleGeometry(0.056, 20), new THREE.MeshStandardMaterial({ color: "#cfe6ff", transparent: true, opacity: 0.12, roughness: 0.05, metalness: 0.2, depthWrite: false })); lens.position.copy(r.position); lens.rotation.y = s * 0.28; this.head.add(lens);
        const arm = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.008, 0.2), gm); arm.position.set(s * 0.2, R * 1.08, R * 0.45); arm.rotation.y = s * 0.1; this.head.add(arm); }
      const br = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.03), gm); br.rotation.z = Math.PI / 2; br.position.set(0, R * 1.08, R * 0.98); this.head.add(br);
    }
    if (o.hat) {
      const hm = std(o.hat.color, 0.7), bm = std(o.hat.band, 0.55);
      const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.2, 0.14, 24), hm); crown.position.y = R * 2.0; this.head.add(crown);
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.202, 0.202, 0.035, 24), bm); band.position.y = R * 1.86; this.head.add(band);
      const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.014, 28), hm); brim.position.y = R * 1.82; this.head.add(brim);
    }
    if (o.helmet) { // fireman helmet: dome + long back brim + front shield
      const hm = std(o.helmet, 0.35, 0.2);
      const dome = new THREE.Mesh(new THREE.SphereGeometry(R * 1.1, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), hm); dome.position.y = R * 1.3; dome.scale.set(1, 0.9, 1.08); this.head.add(dome);
      const brim = new THREE.Mesh(new THREE.CylinderGeometry(R * 1.45, R * 1.5, 0.02, 28), hm); brim.position.set(0, R * 1.3, -0.04); brim.scale.set(1, 1, 1.25); this.head.add(brim);
      const shield = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.12, 0.015), std("#c9a24a", 0.3, 0.7)); shield.position.set(0, R * 1.62, R * 1.0); shield.rotation.x = -0.2; this.head.add(shield);
    }
    if (o.cap) { // flat worker cap
      const cm = std(o.cap, 0.85);
      const c1 = new THREE.Mesh(new THREE.SphereGeometry(R * 1.06, 24, 10, 0, Math.PI * 2, 0, Math.PI / 2.4), cm); c1.position.y = R * 1.62; c1.scale.set(1.05, 0.55, 1.1); this.head.add(c1);
      const peak = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.016, 20, 1, false, -Math.PI / 2, Math.PI), cm); peak.position.set(0, R * 1.66, R * 0.78); peak.scale.set(1.3, 1, 0.8); this.head.add(peak);
    }
    if (o.skirt) { // long skirt from the waist to the ankle
      const sp: THREE.Vector2[] = [];
      for (const [r, y] of [[0.3, -0.5], [0.27, -0.3], [0.235, -0.1], [0.21, 0.05], [0.19, 0.14]]) sp.push(new THREE.Vector2(r, y));
      const sg = new THREE.LatheGeometry(sp, 28); sg.scale(1, 1, 0.85);
      const sm = std(o.skirt, 0.8); sm.side = THREE.DoubleSide;
      const sk = new THREE.Mesh(sg, sm); sk.position.y = this.hip - 0.02; sk.castShadow = true; this.body.add(sk);
    }
    if (o.ladyHat) { // wide-brimmed Edwardian hat with a band and a flower
      const hm = std(o.ladyHat.color, 0.75);
      const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.37, 0.02, 32), hm); brim.position.set(0, R * 1.86, 0.02); brim.rotation.x = -0.12; this.head.add(brim);
      const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.19, 0.13, 24), hm); crown.position.set(0, R * 2.18, 0.0); crown.rotation.x = -0.12; this.head.add(crown);
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.192, 0.192, 0.04, 24), std(o.ladyHat.band, 0.6)); band.position.set(0, R * 2.02, 0.0); band.rotation.x = -0.12; this.head.add(band);
      for (let i = 0; i < 5; i++) { const fl = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), std(o.ladyHat.flower, 0.6)); const a = -0.6 + i * 0.3; fl.position.set(Math.sin(a) * 0.2 + 0.05, R * 2.05 + (i % 2) * 0.03, Math.cos(a) * 0.2 * 0.6 + 0.05); this.head.add(fl); }
    }
    if (o.bun && o.hair) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.1, 24, 16), hairMat(o.hair)); b.position.set(0, R * 1.75, -R * 0.78); this.head.add(b); }
    if (o.nurseCap) { const nc = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.17, 0.09, 20), std("#f4f2ec", 0.8)); nc.position.set(0, R * 2.02, -0.02); nc.rotation.x = -0.25; this.head.add(nc);
      const cr = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.016, 0.004), std("#c22a2a", 0.6)); cr.position.set(0, R * 2.04, 0.115); this.head.add(cr); const cr2 = cr.clone(); cr2.rotation.z = Math.PI / 2; this.head.add(cr2); }
    if (o.lei) { const cols = ["#ffd23a", "#ff7a3a", "#ff4a7a", "#fff2c8"]; for (let i = 0; i < 18; i++) { const a = (i / 18) * Math.PI * 2; const fl = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 6), std(cols[i % 4], 0.7)); fl.position.set(Math.sin(a) * 0.15, this.hip + 0.5 - Math.max(0, Math.cos(a)) * 0.07, Math.cos(a) * 0.13); this.body.add(fl); } }
    // limbs
    for (let i = 0; i < 2; i++) {
      const sleeve = o.coat ? std(o.coat, 0.8) : shirt;
      // owner 12-05: arms must look attached and solid - a rounded shoulder cap joins the sleeve to the torso,
      // thicker tapered sleeves, a cuff, and a skin-coloured mitten hand with a thumb (no floating ink dots)
      const up = new Bone(limb, o.female ? 0.044 : 0.05, this.body), lo = new Bone(limb, o.female ? 0.038 : 0.043, this.body);   // owner 12-20: limbs one solid colour
      const shoulder = new THREE.Mesh(new THREE.SphereGeometry(o.female ? 0.056 : 0.064, 16, 12), o.vest && !o.coat ? std(o.vest, 0.75) : (o.coat ? sleeve : (o.female ? shirt : sleeve))); shoulder.scale.set(1.08, 1, 0.95); shoulder.castShadow = true; this.body.add(shoulder);
      const elbow = new THREE.Mesh(new THREE.SphereGeometry(o.female ? 0.039 : 0.044, 12, 10), limb); this.body.add(elbow);
      const hand = new THREE.Group(); this.body.add(hand);
      const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.03, 14), limb); cuff.position.y = 0.035; hand.add(cuff);
      const palm = new THREE.Mesh(new THREE.SphereGeometry(0.05, 16, 12), skin); palm.scale.set(0.95, 1.15, 0.62); palm.position.y = -0.03; palm.castShadow = true; hand.add(palm);
      const thumb = new THREE.Mesh(new THREE.SphereGeometry(0.02, 10, 8), skin); thumb.scale.set(1, 1.6, 1); thumb.position.set((i === 0 ? 1 : -1) * 0.042, -0.01, 0.018); thumb.rotation.z = (i === 0 ? -1 : 1) * 0.5; hand.add(thumb);
      this.arms.push({ up, lo, hand, elbow, shoulder, thumb });
      const lu = new Bone(limb, o.female ? 0.05 : 0.056, this.body), ll = new Bone(limb, o.female ? 0.042 : 0.048, this.body);
      const sg = new THREE.SphereGeometry(0.07, 16, 10); sg.scale(0.9, 0.55, 1.5);
      const sh = new THREE.Mesh(sg, shoe); sh.castShadow = true; this.root.add(sh);
      this.legs.push({ up: lu, lo: ll, shoe: sh });
    }
    this.root.traverse((m) => { (m as THREE.Mesh).receiveShadow = true; });
    this.pose({});
  }

  private ik(s: THREE.Vector3, h: THREE.Vector3, a: number, b: number, bend: THREE.Vector3, out: THREE.Vector3) {
    tmpD.subVectors(h, s); let d = tmpD.length();
    if (d > a + b - 1e-3) { h.copy(s).addScaledVector(tmpD.normalize(), a + b - 1e-3); d = a + b - 1e-3; tmpD.subVectors(h, s); }
    const x = (a * a - b * b + d * d) / (2 * d);
    const y = Math.sqrt(Math.max(0, a * a - x * x));
    const dir = tmpD.clone().normalize();
    const perp = bend.clone().addScaledVector(dir, -bend.dot(dir)).normalize();
    out.copy(s).addScaledVector(dir, x).addScaledVector(perp, y);
  }

  pose(p: Pose) {
    const o = this.o;
    this.root.position.set(p.x ?? 0, 0, p.z ?? 0);
    this.root.rotation.y = p.yaw ?? 0;
    const bounce = p.bounce ?? 0;
    // walk cycle
    let fL = p.footL ?? [-0.1, 0, 0.02], fR = p.footR ?? [0.1, 0, 0.02];
    let walkBob = 0;
    if (p.walk !== undefined) {
      const ph = p.walk * Math.PI * 2;
      fL = [-0.1, Math.max(0, Math.sin(ph)) * 0.08, Math.cos(ph) * 0.2];
      fR = [0.1, Math.max(0, -Math.sin(ph)) * 0.08, -Math.cos(ph) * 0.2];
      walkBob = Math.abs(Math.cos(ph)) * 0.035 - 0.02;
    }
    let br = 0, hy = 0, hp = 0, ws = 0;
    if (p.life) { const t = p.life[0] / 30, k = p.life[1];
      br = Math.sin(2 * Math.PI * 0.25 * t + k * 1.7); hy = 0.035 * Math.sin(0.55 * t + k) + 0.015 * Math.sin(1.3 * t + k * 3);
      hp = 0.02 * Math.sin(0.41 * t + k * 2.1); ws = 0.012 * Math.sin(0.23 * t + k * 0.7); }
    this.body.position.y = bounce + walkBob;
    this.body.position.x = ws;
    this.body.scale.set(1 - br * 0.006, 1 + br * 0.013, 1 + br * 0.01);
    this.body.rotation.set(p.lean ?? 0, p.twist ?? 0, (p.side ?? 0) - ws * 1.5);
    this.head.rotation.set((p.headPitch ?? 0) + hp, (p.headYaw ?? 0) + hy, (p.headTilt ?? 0) + ws * 2, "YXZ");
    this.faceMat.map = faceTex(p.expr ?? "neutral", !!p.blink && !(p.talk && p.talk > 0), o.moustache, o.skin, Math.max(0, Math.min(3, Math.round((p.talk ?? 0) * 3))), !!o.female, o.lips ?? "#c42a3c", Math.round((p.gaze?.[0] ?? 0) * 3) / 3, Math.round((p.gaze?.[1] ?? 0) * 3) / 3);
    // arms (body space)
    const hands: V3[] = [p.handL ?? [-0.22, 0.6, 0.06], p.handR ?? [0.22, 0.6, 0.06]];
    for (let i = 0; i < 2; i++) {
      const s = i === 0 ? -1 : 1;
      const S = tmpA.set(s * 0.168, this.sh - 0.025, 0);
      const Hd = tmpB.set(...hands[i]);
      const E = new THREE.Vector3();
      this.ik(S, Hd, 0.29, 0.3, new THREE.Vector3(s * 0.6, -0.5, -0.6), E);
      const A = this.arms[i];
      const S2 = E.clone().sub(S).normalize().multiplyScalar(0.045).add(S); A.up.set(S2, E); A.lo.set(E, Hd); // sleeve starts inside the cap
      A.elbow.position.copy(E); A.shoulder.position.copy(S);
      A.hand.position.copy(Hd); A.hand.quaternion.setFromUnitVectors(UP, tmpD.subVectors(E, Hd).normalize());
    }
    // legs: hips in body space, feet in root space (planted)
    const feet = [fL, fR];
    for (let i = 0; i < 2; i++) {
      const s = i === 0 ? -1 : 1;
      const Hp = new THREE.Vector3(s * 0.09, this.hip + 0.02 + bounce + walkBob, 0);
      const F = new THREE.Vector3(feet[i][0], feet[i][1] + 0.075, feet[i][2]);
      const K = new THREE.Vector3();
      this.ik(Hp, F, 0.27, 0.27, new THREE.Vector3(0, 0, 1), K);
      const L = this.legs[i];
      // legs are children of body (which leans); compensate simply by un-rotating: keep legs vertical-ish via body rotation small
      L.up.set(Hp.clone().setY(Hp.y - (this.body.position.y)), K.clone().setY(K.y - this.body.position.y));
      L.lo.set(K.clone().setY(K.y - this.body.position.y), F.clone().setY(F.y - this.body.position.y));
      L.shoe.position.set(F.x, F.y - 0.045, F.z + 0.05);
    }
    return this;
  }
}

/** deterministic blink: true for 4 frames every 0.5-2.3 s */
export const blinkAt = (f: number, seed: number) => {
  let t = 0, k = seed * 7.13;
  while (t < f + 200) {
    k = (k * 9301 + 49297) % 233280;
    const gap = 15 + Math.floor((k / 233280) * 54);
    t += gap;
    if (f >= t && f < t + 4) return true;
    if (t > f) return false;
  }
  return false;
};
