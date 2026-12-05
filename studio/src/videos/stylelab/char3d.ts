// Look v2 3D cartoon characters: bean head with a painted face shell, pear torso, tube limbs with simple 2-bone IK,
// ink-dot hands, chunky shoes, optional glasses / hat / lab coat / hair. Everything MeshStandardMaterial so practical
// lights land on faces. Original designs for this channel only.
import * as THREE from "three";

export type Expr = "neutral" | "smile" | "shock" | "nervous" | "stern" | "grit" | "relief" | "curious" | "goo";
export type V3 = [number, number, number];

export type CharOpts = {
  skin?: string; shirt?: string; tie?: string; pants?: string; shoes?: string; limb?: string;
  coat?: string | null; vest?: string | null; hair?: string | null; hairStyle?: "side" | "crew" | "bald-ring";
  glasses?: boolean; moustache?: boolean; hat?: { color: string; band: string } | null; scale?: number;
  shirtMap?: THREE.Texture | null; helmet?: string | null; cap?: string | null; noTie?: boolean;
  body?: "pear" | "strong" | "round" | "slim";
  skirt?: string | null; bun?: boolean; ladyHat?: { color: string; band: string; flower: string } | null; nurseCap?: boolean; lei?: boolean;
};

const std = (c: string, rough = 0.62, metal = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: rough, metalness: metal });
const INK = "#241726";

/** face textures, cached by expression + blink */
const faceCache = new Map<string, THREE.CanvasTexture>();
function faceTex(e: Expr, blink: boolean, moustache: boolean, skin: string, talk = 0): THREE.CanvasTexture {
  const key = `${e}|${blink}|${moustache}|${skin}|${talk}`;
  const hit = faceCache.get(key);
  if (hit) return hit;
  const W = 1024, H = 512;
  const c = document.createElement("canvas"); c.width = W; c.height = H;
  const g = c.getContext("2d")!;
  g.clearRect(0, 0, W, H);
  g.lineCap = "round"; g.lineJoin = "round";
  // texture space: u 0..1 maps theta 0.62..2.17 (left->right across the face), v maps phi (top->bottom)
  const cx = W / 2, ey = H * 0.4, dx = W * 0.13;
  g.translate(cx, H * 0.47); g.scale(1.75, 1.75); g.translate(-cx, -H * 0.47);
  const eye = (x: number) => {
    if (blink) { g.strokeStyle = INK; g.lineWidth = 14; g.beginPath(); g.moveTo(x - 34, ey + 4); g.quadraticCurveTo(x, ey + 22, x + 34, ey + 4); g.stroke(); return; }
    if (e === "shock" || e === "goo") {
      g.fillStyle = "#ffffff"; g.beginPath(); g.ellipse(x, ey, 46, 56, 0, 0, Math.PI * 2); g.fill();
      g.strokeStyle = INK; g.lineWidth = 9; g.stroke();
      g.fillStyle = INK; g.beginPath(); g.arc(x, ey, 13, 0, Math.PI * 2); g.fill();
      return;
    }
    // style v3 (12-05): sclera + coloured iris + pupil + two catch-lights; lids carry the expression
    const ew = 30, eh = 38, look = e === "curious" ? 6 : 3;
    g.save(); g.beginPath(); g.ellipse(x, ey, ew, eh, 0, 0, Math.PI * 2); g.fillStyle = "#fbf8f2"; g.fill(); g.clip();
    g.fillStyle = "#6a3e22"; g.beginPath(); g.arc(x + look, ey + 4, 21, 0, Math.PI * 2); g.fill();
    g.fillStyle = "#3a2010"; g.beginPath(); g.arc(x + look, ey + 4, 21, 0, Math.PI * 2); g.lineWidth = 4; g.strokeStyle = "#2a160a"; g.stroke();
    g.fillStyle = "#120a06"; g.beginPath(); g.arc(x + look, ey + 4, 10, 0, Math.PI * 2); g.fill();
    g.fillStyle = "#ffffff"; g.beginPath(); g.arc(x + look + 8, ey - 6, 6.5, 0, Math.PI * 2); g.fill(); g.beginPath(); g.arc(x + look - 7, ey + 13, 3, 0, Math.PI * 2); g.fill();
    // lids (skin coloured) close from the top for stern/grit/neutral, from the bottom for smile/relief
    g.fillStyle = skin;
    const top = e === "stern" || e === "grit" ? 0.32 : e === "nervous" ? 0.22 : e === "smile" || e === "relief" ? 0.08 : 0.1;
    g.fillRect(x - ew - 2, ey - eh - 2, ew * 2 + 4, eh * 2 * top + 2);
    if (e === "smile" || e === "relief") { g.beginPath(); g.ellipse(x, ey + eh + 14, ew + 6, eh * 0.75, 0, 0, Math.PI * 2); g.fill(); }
    g.restore();
    g.strokeStyle = INK; g.lineWidth = 6; g.beginPath(); g.ellipse(x, ey, ew, eh, 0, 0, Math.PI * 2); g.stroke();
    g.lineWidth = 12; g.beginPath(); g.moveTo(x - ew - 4, ey - eh + eh * 2 * top); g.quadraticCurveTo(x, ey - eh - 6 + eh * 2 * top, x + ew + 4, ey - eh + eh * 2 * top); g.stroke();
  };
  eye(cx - dx); eye(cx + dx);
  // brows
  g.strokeStyle = INK; g.lineWidth = 15;
  const brow = (x: number, s: number) => {
    let y0 = ey - 80, tilt = 0;
    if (e === "shock" || e === "goo") y0 = ey - 104;
    if (e === "stern" || e === "grit") { y0 = ey - 66; tilt = 16; }
    if (e === "nervous" || e === "relief") { tilt = -14; }
    if (e === "curious") { y0 = s > 0 ? ey - 100 : ey - 74; }
    g.beginPath(); g.moveTo(x - 40 * s, y0 - tilt); g.quadraticCurveTo(x, y0 - 14, x + 40 * s, y0 + tilt); g.stroke();
  };
  brow(cx - dx, 1); brow(cx + dx, -1);
  // nose arc
  const my = ey + 150;
  if (moustache) {
    g.fillStyle = "#4a2d22";
    g.beginPath(); g.moveTo(cx, my - 36);
    g.bezierCurveTo(cx - 40, my - 54, cx - 100, my - 40, cx - 110, my - 14);
    g.bezierCurveTo(cx - 70, my - 22, cx - 30, my - 18, cx, my - 22);
    g.bezierCurveTo(cx + 30, my - 18, cx + 70, my - 22, cx + 110, my - 14);
    g.bezierCurveTo(cx + 100, my - 40, cx + 40, my - 54, cx, my - 36); g.fill();
  }
  g.strokeStyle = INK; g.lineWidth = 12;
  if (talk > 0) { // speaking: open mouth (3 sizes) with teeth + tongue, synced to the speaker's voice envelope
    const mw = 44 + talk * 12, mh = 14 + talk * 17, smile = e === "smile" || e === "relief" ? 8 : 0;
    g.fillStyle = "#3b1420"; g.beginPath(); g.ellipse(cx, my + 6 + smile, mw, mh, 0, 0, Math.PI * 2); g.fill();
    g.save(); g.clip();
    g.fillStyle = "#ffffff"; g.fillRect(cx - mw, my + 6 + smile - mh, mw * 2, Math.max(6, mh * 0.32));
    g.fillStyle = "#e0707a"; g.beginPath(); g.ellipse(cx, my + 6 + smile + mh * 0.85, mw * 0.7, mh * 0.55, 0, 0, Math.PI * 2); g.fill();
    g.restore();
    g.strokeStyle = INK; g.lineWidth = 11; g.beginPath(); g.ellipse(cx, my + 6 + smile, mw, mh, 0, 0, Math.PI * 2); g.stroke();
  } else switch (e) {
    case "smile": case "relief":
      g.fillStyle = "#5a1f2a"; g.beginPath(); g.moveTo(cx - 70, my - 8); g.quadraticCurveTo(cx, my + 70, cx + 70, my - 8); g.closePath(); g.fill(); g.stroke(); break;
    case "shock": case "goo":
      g.fillStyle = "#3b1420"; g.beginPath(); g.ellipse(cx, my + 12, 30, 40, 0, 0, Math.PI * 2); g.fill(); g.stroke(); break;
    case "nervous": {
      g.beginPath(); g.moveTo(cx - 60, my);
      for (let i = 1; i <= 6; i++) g.lineTo(cx - 60 + i * 20, my + (i % 2 ? -10 : 8));
      g.stroke();
      g.fillStyle = "#bfe8ff"; g.strokeStyle = "#5a8fb8"; g.lineWidth = 5;
      g.beginPath(); g.moveTo(cx + 2.2 * dx, ey - 70); g.quadraticCurveTo(cx + 2.2 * dx + 26, ey - 20, cx + 2.2 * dx, ey - 10); g.quadraticCurveTo(cx + 2.2 * dx - 26, ey - 20, cx + 2.2 * dx, ey - 70); g.fill(); g.stroke();
      break;
    }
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

const UP = new THREE.Vector3(0, 1, 0);
const tmpA = new THREE.Vector3(), tmpB = new THREE.Vector3(), tmpD = new THREE.Vector3();

/** a unit cylinder (height 1 along +y, from y=0) stretched between two points */
class Bone {
  mesh: THREE.Mesh;
  constructor(mat: THREE.Material, r: number, parent: THREE.Object3D, r1 = r) {
    const g = new THREE.CylinderGeometry(r1, r, 1, 14, 1, false); g.translate(0, 0.5, 0);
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
  talk?: number; // 0..1 mouth openness while speaking (use talkAt() from the dialogue envelope)
};

export class Char3D {
  root = new THREE.Group(); // world placement
  body = new THREE.Group(); // lean / bounce
  head = new THREE.Group();
  private faceMat: THREE.MeshStandardMaterial;
  arms: { up: Bone; lo: Bone; hand: THREE.Group; elbow: THREE.Mesh; shoulder: THREE.Mesh; thumb: THREE.Mesh }[] = [];
  private legs: { up: Bone; lo: Bone; shoe: THREE.Mesh }[] = [];
  private o: CharOpts & { skin: string; moustache: boolean; scale: number; hairStyle: "side" | "crew" | "bald-ring"; shirt: string; tie: string; pants: string; shoes: string; limb: string };
  readonly sh = 1.05; // shoulder height
  shX = 0.168; armK = 1; chestZ = 0;
  readonly hip = 0.56;
  constructor(opts: CharOpts = {}) {
    this.o = { skin: "#f1c6a0", shirt: "#e9e4d6", tie: "#8c2f39", pants: "#3e3a4a", shoes: "#2a1d1a", limb: "#2b1d2b", glasses: false, moustache: false, hairStyle: "side", scale: 1, ...opts };
    const o = this.o;
    this.root.add(this.body);
    this.root.scale.setScalar(o.scale);
    const skin = std(o.skin, 0.68), shirt = o.shirtMap ? new THREE.MeshStandardMaterial({ map: o.shirtMap, roughness: 0.8 }) : std(o.shirt, 0.7), pants = o.shirtMap ? new THREE.MeshStandardMaterial({ map: o.shirtMap, roughness: 0.8 }) : std(o.pants, 0.72), limb = std(o.limb, 0.6), shoe = std(o.shoes, 0.45);
    // torso: pear lathe from hips to neck
    const prof: THREE.Vector2[] = [];
    // style v3 shape language: strong = broad V chest (heroes), round = pear belly (comic / greedy), slim = narrow (clerks)
    const TP: Record<string, number[][]> = {
      pear: [[0, 0.0], [0.17, 0.0], [0.205, 0.08], [0.2, 0.22], [0.18, 0.36], [0.155, 0.46], [0.09, 0.52], [0, 0.54]],
      strong: [[0, 0.0], [0.15, 0.0], [0.165, 0.08], [0.185, 0.22], [0.225, 0.36], [0.22, 0.45], [0.12, 0.53], [0, 0.55]],
      round: [[0, 0.0], [0.2, 0.0], [0.255, 0.1], [0.265, 0.22], [0.22, 0.36], [0.165, 0.46], [0.09, 0.52], [0, 0.54]],
      slim: [[0, 0.0], [0.135, 0.0], [0.145, 0.1], [0.14, 0.25], [0.15, 0.38], [0.14, 0.46], [0.08, 0.52], [0, 0.54]],
    };
    const tp = TP[o.body ?? "pear"];
    this.shX = o.body === "strong" ? 0.205 : o.body === "slim" ? 0.15 : o.body === "round" ? 0.172 : 0.168;
    this.armK = o.body === "strong" ? 1.12 : o.body === "slim" ? 0.88 : 1;
    this.chestZ = o.body === "strong" ? 0.036 : o.body === "round" ? 0.012 : 0;
    // shirt collar wings
    for (const sx of [-1, 1]) { const cw = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.08, 3), shirt); cw.scale.set(1, 1, 0.35); cw.rotation.set(0.3, 0, sx * 2.6); cw.position.set(sx * 0.04, this.hip + 0.52, 0.085 + this.chestZ * 0.5); this.body.add(cw); }
    for (const [r, y] of tp) prof.push(new THREE.Vector2(r, y));
    const torsoG = new THREE.LatheGeometry(prof, 28); torsoG.scale(1, 1, 0.78);
    const torso = new THREE.Mesh(torsoG, o.vest ? std(o.vest, 0.75) : shirt); torso.position.y = this.hip - 0.02; torso.castShadow = true; this.body.add(torso);
    // shirt V + tie
    const vG = new THREE.CircleGeometry(0.075, 3); const v = new THREE.Mesh(vG, shirt); v.rotation.z = -Math.PI / 2; v.position.set(0, this.hip + 0.43, 0.128 + this.chestZ); v.scale.set(1.1, 0.9, 1); this.body.add(v);
    const tieG = new THREE.ConeGeometry(0.032, 0.22, 4); const tie = new THREE.Mesh(tieG, std(o.tie, 0.5)); tie.visible = !o.noTie; tie.rotation.x = Math.PI; tie.position.set(0, this.hip + 0.37, 0.142 + this.chestZ); tie.scale.set(1, 1, 0.3); this.body.add(tie);
    // buttons
    if (o.vest) for (let i = 0; i < 3; i++) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.013, 8, 6), std("#c9a24a", 0.3, 0.6)); b.position.set(0.045, this.hip + 0.12 + i * 0.075, 0.158 - i * 0.004 + this.chestZ * (i / 2)); this.body.add(b); }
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
    this.head.position.y = this.hip + 0.58; this.body.add(this.head);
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
    // face shell: partial sphere slightly larger, transparent painted canvas
    this.faceMat = new THREE.MeshStandardMaterial({ map: faceTex("neutral", false, o.moustache, o.skin), transparent: true, alphaTest: 0.08, roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -2, depthWrite: false });
    const fg = new THREE.SphereGeometry(R * 1.008, 48, 24, Math.PI / 2 - 0.95, 1.9, 0.62, 1.55);
    const fp = fg.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < fp.count; i++) {
      let x = fp.getX(i), y = fp.getY(i), z = fp.getZ(i);
      if (y < 0) { const k = 1 + (0.16 * y) / R; x *= k; z *= k; } else { const k = 1 - (0.06 * y) / R; x *= k; z *= k; }
      fp.setXYZ(i, x, y * 1.04, z * 0.93 + 0.002);
    }
    // phiStart was chosen so the shell faces +z; mirror u so the texture reads left-right correctly
    const face = new THREE.Mesh(fg, this.faceMat); face.position.y = R * 1.04; face.renderOrder = 2; this.head.add(face);
    // 3D nose (style v3)
    { const n = new THREE.Mesh(new THREE.SphereGeometry(0.03, 16, 12), skin); n.scale.set(1.0, 0.9, 0.85); n.position.set(0, R * 1.0, R * 0.97); n.castShadow = true; this.head.add(n); }
    // ears
    for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.045, 12, 10), skin); e.scale.set(0.5, 1, 0.8); e.position.set(s * R * 0.97, R * 1.0, -0.01); this.head.add(e); }
    // hair
    if (o.hair) {
      const hm = std(o.hair, 0.85);
      if (o.hairStyle === "bald-ring") {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(R * 0.93, 0.05, 10, 32, Math.PI * 1.2), hm); ring.rotation.set(Math.PI / 2, 0, -Math.PI * 0.1 + Math.PI); ring.position.y = R * 0.98; ring.scale.set(1, 0.95, 1); this.head.add(ring);
        ring.rotation.z = Math.PI * -0.1; ring.rotation.x = Math.PI / 2; ring.rotation.y = 0; ring.position.z = -0.01; ring.rotateZ(Math.PI * 0.9);
      } else {
        const cap = new THREE.Mesh(new THREE.SphereGeometry(R * 1.04, 32, 16, 0, Math.PI * 2, 0, o.hairStyle === "crew" ? 1.05 : 1.2), hm);
        cap.position.y = R * 1.08; cap.rotation.x = -0.32; cap.scale.set(1, 1.02, 0.97); this.head.add(cap);
        if (o.hairStyle === "side") { const q = new THREE.Mesh(new THREE.SphereGeometry(0.09, 16, 10), hm); q.scale.set(1.6, 0.55, 1); q.position.set(0.07, R * 1.95, 0.11); q.rotation.z = -0.3; this.head.add(q); }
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
    if (o.bun && o.hair) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.1, 16, 12), std(o.hair, 0.85)); b.position.set(0, R * 1.75, -R * 0.78); this.head.add(b); }
    if (o.nurseCap) { const nc = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.17, 0.09, 20), std("#f4f2ec", 0.8)); nc.position.set(0, R * 2.02, -0.02); nc.rotation.x = -0.25; this.head.add(nc);
      const cr = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.016, 0.004), std("#c22a2a", 0.6)); cr.position.set(0, R * 2.04, 0.115); this.head.add(cr); const cr2 = cr.clone(); cr2.rotation.z = Math.PI / 2; this.head.add(cr2); }
    if (o.lei) { const cols = ["#ffd23a", "#ff7a3a", "#ff4a7a", "#fff2c8"]; for (let i = 0; i < 18; i++) { const a = (i / 18) * Math.PI * 2; const fl = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 6), std(cols[i % 4], 0.7)); fl.position.set(Math.sin(a) * 0.15, this.hip + 0.5 - Math.max(0, Math.cos(a)) * 0.07, Math.cos(a) * 0.13); this.body.add(fl); } }
    // limbs
    for (let i = 0; i < 2; i++) {
      const sleeve = o.coat ? std(o.coat, 0.8) : shirt;
      // owner 12-05: arms must look attached and solid - a rounded shoulder cap joins the sleeve to the torso,
      // thicker tapered sleeves, a cuff, and a skin-coloured mitten hand with a thumb (no floating ink dots)
      const up = new Bone(sleeve, 0.058 * this.armK, this.body, 0.047 * this.armK), lo = new Bone(sleeve, 0.047 * this.armK, this.body, 0.037 * this.armK);
      const shoulder = new THREE.Mesh(new THREE.SphereGeometry(0.064, 16, 12), o.vest && !o.coat ? std(o.vest, 0.75) : sleeve); shoulder.scale.set(1.08, 1, 0.95); shoulder.castShadow = true; this.body.add(shoulder);
      const elbow = new THREE.Mesh(new THREE.SphereGeometry(0.05, 12, 10), sleeve); this.body.add(elbow);
      const hand = new THREE.Group(); this.body.add(hand);
      const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.049, 0.049, 0.03, 14), std("#f6f2ea", 0.7)); cuff.position.y = 0.035; hand.add(cuff);
      const palm = new THREE.Mesh(new THREE.SphereGeometry(0.05, 16, 12), skin); palm.scale.set(1.0, 0.9, 0.58); palm.position.y = -0.02; palm.castShadow = true; hand.add(palm);
      for (let k = 0; k < 3; k++) { const fg = new THREE.Mesh(new THREE.CapsuleGeometry(0.0155, 0.042, 4, 10), skin); fg.position.set((k - 1) * 0.027, -0.07 + Math.abs(k - 1) * 0.008, 0.006); fg.rotation.x = 0.28; fg.castShadow = true; hand.add(fg); }
      const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.016, 0.03, 4, 10), skin); thumb.position.set((i === 0 ? 1 : -1) * 0.046, -0.02, 0.022); thumb.rotation.z = (i === 0 ? -1 : 1) * 0.65; hand.add(thumb);
      this.arms.push({ up, lo, hand, elbow, shoulder, thumb });
      const lu = new Bone(pants, 0.07 * this.armK, this.body, 0.056 * this.armK), ll = new Bone(pants, 0.056 * this.armK, this.body, 0.044 * this.armK);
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
    this.body.position.y = bounce + walkBob;
    this.body.rotation.set(p.lean ?? 0, p.twist ?? 0, p.side ?? 0);
    this.head.rotation.set(p.headPitch ?? 0, p.headYaw ?? 0, p.headTilt ?? 0, "YXZ");
    this.faceMat.map = faceTex(p.expr ?? "neutral", !!p.blink && !(p.talk && p.talk > 0), o.moustache, o.skin, Math.max(0, Math.min(3, Math.round((p.talk ?? 0) * 3))));
    // arms (body space)
    const hands: V3[] = [p.handL ?? [-0.22, 0.6, 0.06], p.handR ?? [0.22, 0.6, 0.06]];
    for (let i = 0; i < 2; i++) {
      const s = i === 0 ? -1 : 1;
      const S = tmpA.set(s * this.shX, this.sh - 0.025, 0);
      const Hd = tmpB.set(...hands[i]);
      const E = new THREE.Vector3();
      this.ik(S, Hd, 0.29, 0.3, new THREE.Vector3(s * 0.6, -0.5, -0.6), E);
      const A = this.arms[i];
      const S2 = E.clone().sub(S).normalize().multiplyScalar(0.045).add(S); A.up.set(S2, E); A.lo.set(E, Hd); // sleeve starts inside the cap A.elbow.position.copy(E); A.shoulder.position.copy(S);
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
