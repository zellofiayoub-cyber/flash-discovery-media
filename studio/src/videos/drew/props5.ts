// Props of the Charles Drew short (1940-41 blood banking): glass blood/plasma bottles with stoppers + labels, bottle
// racks, a glass-door blood refrigerator, a steam sterilizer, the bound thesis, donor cots with drip stands, a 1940s
// bloodmobile truck, a cargo ship, plasma crates, an office telephone, a rubber stamp, a panelled door.
// Crafted to the fineTable bar (bevels, trims, two-tone, labels, small hardware).
import * as THREE from "three";
import { std, emissive, rbox, box, cyl, sph, at, ctex, noiseFill, rng, plankTex } from "./lib";
import { bed } from "./props";

export const RED = "#8c0a1a";
export const PLASMA = "#f2c64a";
const chrome = () => std("#e4e6ea", 0.15, 0.9);

/** a 1940 glass collection bottle: thick glass, liquid inside, rubber stopper, paper label, graduation marks */
export function bloodBottle(liquid = RED, fill = 0.8, h = 0.26, cloudy = false) {
  const g = new THREE.Group(); const r = h * 0.2;
  const glass = new THREE.MeshStandardMaterial({ color: "#eaf6ff", roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.16, depthWrite: false });
  const prof = [[0, 0], [r, 0], [r * 1.02, h * 0.06], [r, h * 0.66], [r * 0.45, h * 0.82], [r * 0.38, h * 0.9], [r * 0.42, h * 0.92], [0, h * 0.92]].map(([x, y]) => new THREE.Vector2(x, y));
  const body = new THREE.Mesh(new THREE.LatheGeometry(prof, 24), glass); body.renderOrder = 4; g.add(body);
  const lc = cloudy ? "#6a6a32" : liquid;
  const liq = cyl(r * 0.9, r * 0.92, h * 0.66 * fill, new THREE.MeshStandardMaterial({ color: lc, roughness: cloudy ? 0.8 : 0.12, metalness: 0.05, emissive: lc, emissiveIntensity: cloudy ? 0.0 : 0.12 }), 22);
  liq.position.y = 0.006 + (h * 0.66 * fill) / 2; g.add(liq);
  if (cloudy) for (let i = 0; i < 6; i++) { const b = sph(r * 0.22, std("#d8c8a0", 0.9), 8, 6); b.position.set(Math.cos(i * 2) * r * 0.5, h * (0.12 + i * 0.07), Math.sin(i * 2) * r * 0.5); g.add(b); }
  g.add(at(cyl(r * 0.44, r * 0.38, h * 0.1, std("#3a3a40", 0.7), 16), 0, h * 0.96, 0)); // rubber stopper
  g.add(at(cyl(r * 0.5, r * 0.5, h * 0.02, std("#2a2a30", 0.6), 16), 0, h * 1.01, 0));
  const lt = ctex(256, 128, (c, w, hh) => { c.fillStyle = "#fbf6e8"; c.fillRect(0, 0, w, hh); c.fillStyle = cloudy ? "#7a5a3a" : "#b3132b"; c.fillRect(0, 0, w, 18); c.fillStyle = "rgba(40,40,70,0.7)"; for (let y = 38; y < hh - 10; y += 22) c.fillRect(20, y, 60 + ((y * 7) % 120), 6); });
  const lbl = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.01, r * 1.01, h * 0.24, 22, 1, true, -0.9, 1.8), new THREE.MeshStandardMaterial({ map: lt, roughness: 0.85 }));
  lbl.position.y = h * 0.36; g.add(lbl);
  for (let i = 0; i < 5; i++) { const m = box(r * 0.25, 0.003, 0.003, std("#ffffff", 0.3)); m.position.set(-r * 0.75, h * (0.1 + i * 0.1), r * 0.7); g.add(m); }
  return g;
}

/** a two-shelf steel bottle rack full of bottles */
export function bottleRack(cols = 6, rows = 2, liquids = [RED, RED, PLASMA], seed = 3) {
  const g = new THREE.Group(); const st = std("#c8d0d8", 0.25, 0.8); const r = rng(seed);
  const W = cols * 0.13 + 0.06;
  for (let k = 0; k < rows; k++) {
    g.add(at(rbox(W, 0.02, 0.18, st, 0.008), 0, k * 0.34, 0));
    for (let i = 0; i < cols; i++) { const b = bloodBottle(liquids[Math.floor(r() * liquids.length)], 0.55 + r() * 0.35, 0.24); b.position.set(-W / 2 + 0.095 + i * 0.13, k * 0.34 + 0.01, 0); g.add(b); }
  }
  for (const s of [-1, 1]) for (const z of [-0.08, 0.08]) g.add(at(cyl(0.008, 0.008, rows * 0.34, st, 6), s * W / 2, rows * 0.17, z));
  return g;
}

/** a glass-door blood refrigerator: enamel body, chrome handle + hinges, lit interior full of bottles */
export function bloodFridge() {
  const g = new THREE.Group();
  const enamel = std("#f6f4ee", 0.32, 0.05);
  g.add(at(rbox(1.0, 1.9, 0.7, enamel, 0.08, 4), 0, 1.0, 0));
  g.add(at(rbox(1.04, 0.1, 0.74, std("#2a3a4a", 0.5), 0.03), 0, 0.05, 0)); // kick plate
  const inside = new THREE.Mesh(new THREE.PlaneGeometry(0.82, 1.5), emissive("#e8f6ff", 0.9)); inside.position.set(0, 1.08, 0.27); g.add(inside);
  for (let k = 0; k < 4; k++) {
    g.add(at(box(0.82, 0.015, 0.3, std("#d8e0e8", 0.3, 0.6)), 0, 0.42 + k * 0.36, 0.2));
    for (let i = 0; i < 5; i++) { const b = bloodBottle(k === 3 ? PLASMA : RED, 0.7 + ((i + k) % 3) * 0.1, 0.22); b.position.set(-0.32 + i * 0.16, 0.43 + k * 0.36, 0.2); g.add(b); }
  }
  const gl = new THREE.Mesh(new THREE.PlaneGeometry(0.84, 1.56), new THREE.MeshStandardMaterial({ color: "#dff2ff", transparent: true, opacity: 0.14, roughness: 0.02, metalness: 0.3, depthWrite: false })); gl.position.set(0, 1.08, 0.36); gl.renderOrder = 5; g.add(gl);
  for (const [w, h, x, y] of [[0.95, 0.07, 0, 1.88], [0.95, 0.07, 0, 0.29], [0.07, 1.62, -0.45, 1.08], [0.07, 1.62, 0.45, 1.08]] as const) g.add(at(rbox(w, h, 0.05, enamel, 0.02), x, y, 0.36));
  g.add(at(rbox(0.04, 0.4, 0.05, chrome(), 0.015), 0.38, 1.1, 0.41));
  for (const y of [0.45, 1.7]) g.add(at(rbox(0.05, 0.12, 0.05, chrome(), 0.015), -0.49, y, 0.37));
  const badge = rbox(0.2, 0.06, 0.01, std("#b3132b", 0.4), 0.01); badge.position.set(0, 1.98, 0.36); g.add(badge);
  const thermo = cyl(0.05, 0.05, 0.02, chrome(), 20); thermo.rotation.x = Math.PI / 2; thermo.position.set(0.3, 1.98, 0.36); g.add(thermo);
  at(cyl(0.042, 0.042, 0.022, std("#fbf6e8", 0.6), 20), 0.3, 1.98, 0.37, g).rotation.x = Math.PI / 2;
  return g;
}

/** steam sterilizer: steel drum on legs, pressure dial, valve wheel, lid clamps */
export function sterilizer() {
  const g = new THREE.Group(); const st = std("#c8ced6", 0.22, 0.85);
  const drum = cyl(0.26, 0.26, 0.6, st, 28); drum.rotation.z = Math.PI / 2; drum.position.y = 1.15; g.add(drum);
  const lid = cyl(0.28, 0.28, 0.04, std("#aeb6c0", 0.25, 0.85), 28); lid.rotation.z = Math.PI / 2; lid.position.set(0.32, 1.15, 0); g.add(lid);
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; g.add(at(rbox(0.06, 0.05, 0.05, std("#2a2a30", 0.5, 0.5), 0.01), 0.34, 1.15 + Math.cos(a) * 0.27, Math.sin(a) * 0.27)); }
  const dial = cyl(0.08, 0.08, 0.03, chrome(), 24); dial.position.set(0, 1.45, 0); g.add(dial);
  g.add(at(cyl(0.068, 0.068, 0.032, std("#fbf6e8", 0.5), 24), 0, 1.452, 0));
  g.add(at(box(0.008, 0.035, 0.06, std("#b3132b", 0.5)), 0, 1.47, 0.02));
  const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.012, 8, 20), std("#b3132b", 0.45)); wheel.position.set(-0.36, 1.15, 0); wheel.rotation.y = Math.PI / 2; g.add(wheel);
  for (const x of [-0.22, 0.22]) for (const z of [-0.15, 0.15]) g.add(at(cyl(0.02, 0.025, 0.9, std("#3a4048", 0.4, 0.6), 8), x, 0.45, z));
  g.add(at(rbox(0.6, 0.04, 0.4, std("#3a4048", 0.4, 0.6), 0.01), 0, 0.85, 0));
  return g;
}

/** the bound thesis: maroon cloth, gold spine bands, gold title lines and a red drop emblem on the cover */
export function thesis() {
  const g = new THREE.Group();
  const cover = ctex(256, 340, (c, w, h) => {
    noiseFill(c, w, h, "#6a1a26", 14, 900, 4);
    c.strokeStyle = "#e8c060"; c.lineWidth = 6; c.strokeRect(14, 14, w - 28, h - 28); c.lineWidth = 2; c.strokeRect(24, 24, w - 48, h - 48);
    c.fillStyle = "#e8c060"; c.fillRect(48, 60, w - 96, 12); c.fillRect(70, 84, w - 140, 12);
    c.fillStyle = "#e8263a"; c.beginPath(); c.moveTo(w / 2, 140); c.bezierCurveTo(w / 2 + 50, 210, w / 2 + 46, 262, w / 2, 262); c.bezierCurveTo(w / 2 - 46, 262, w / 2 - 50, 210, w / 2, 140); c.fill();
    c.fillStyle = "rgba(255,255,255,0.6)"; c.beginPath(); c.ellipse(w / 2 - 14, 222, 7, 14, 0.3, 0, 7); c.fill();
    c.fillStyle = "#e8c060"; c.fillRect(80, 290, w - 160, 8);
  });
  const cm = new THREE.MeshStandardMaterial({ map: cover, roughness: 0.75 });
  const side = std("#6a1a26", 0.75), pages = std("#f6efdc", 0.9);
  g.add(at(rbox(0.24, 0.045, 0.32, pages, 0.004), 0.004, 0.0275, 0));
  const top = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.008, 0.33), [side, side, cm, side, side, side]); top.position.y = 0.054; g.add(top);
  g.add(at(rbox(0.25, 0.008, 0.33, side, 0.003), 0, 0.004, 0));
  const spine = rbox(0.02, 0.062, 0.33, side, 0.008); spine.position.set(-0.122, 0.031, 0); g.add(spine);
  for (const z of [-0.12, 0.12]) g.add(at(box(0.022, 0.064, 0.012, std("#e8c060", 0.3, 0.7)), -0.124, 0.031, z));
  return g;
}

/** donor cot: hospital bed + drip stand with a bottle and tube, white bedside cabinet */
export function donorCot(seed = 1) {
  const g = new THREE.Group();
  g.add(bed());
  const st = std("#d8dce2", 0.25, 0.8);
  const stand = new THREE.Group(); stand.position.set(-0.95, 0, 0.5); g.add(stand);
  stand.add(at(cyl(0.012, 0.012, 1.6, st, 8), 0, 0.8, 0));
  for (let i = 0; i < 3; i++) { const leg = cyl(0.01, 0.01, 0.32, st, 6); leg.rotation.z = Math.PI / 2.4; leg.position.set(Math.cos(i * 2.1) * 0.12, 0.05, Math.sin(i * 2.1) * 0.12); leg.rotation.y = -i * 2.1; stand.add(leg); }
  stand.add(at(box(0.25, 0.012, 0.012, st), 0, 1.6, 0));
  const b = bloodBottle(RED, 0.3 + (seed % 3) * 0.2, 0.24); b.rotation.x = Math.PI; b.position.set(0.1, 1.58, 0); stand.add(b);
  const tube = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(0.1, 1.33, 0), new THREE.Vector3(0.12, 1.0, 0.02), new THREE.Vector3(0.6, 0.8, 0.12), new THREE.Vector3(0.92, 0.74, 0.3)]), 20, 0.006, 6), std(RED, 0.4));
  stand.add(tube);
  const cab = rbox(0.42, 0.62, 0.42, std("#f6f4ee", 0.4), 0.03); cab.position.set(-1.25, 0.31, 0.1); g.add(cab);
  g.add(at(sph(0.018, chrome(), 10, 8), -1.25, 0.45, 0.32));
  return g;
}

/** 1940s bloodmobile: rounded cab + white box body with a red band and a red drop, chrome bumpers, spinning wheels */
export function bloodmobile() {
  const g = new THREE.Group();
  const cabCol = std("#c8202e", 0.28, 0.3), white = std("#f8f6f0", 0.32, 0.1), black = std("#16161a", 0.5, 0.2), ch = chrome();
  // body (box) at x -2.6..+0.6, cab at +0.6..+2.6, faces +x
  g.add(at(rbox(3.6, 2.2, 2.2, white, 0.14, 4), -1.2, 1.75, 0));
  for (const s of [-1, 1]) {
    g.add(at(rbox(3.62, 0.22, 0.02, cabCol, 0.01), -1.2, 1.25, s * 1.105));
    const drop = new THREE.Mesh(new THREE.CircleGeometry(0.36, 32), std("#d8182c", 0.35)); drop.position.set(-1.2, 2.05, s * 1.106); drop.rotation.y = s > 0 ? 0 : Math.PI; g.add(drop);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.5, 32, 1), std("#d8182c", 0.35)); tip.scale.z = 0.02; tip.position.set(-1.2, 2.45, s * 1.106); g.add(tip);
    for (const x of [-2.4, 0.2]) { const w = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.45), std("#3a5a7a", 0.1, 0.5)); w.position.set(x, 2.1, s * 1.107); w.rotation.y = s > 0 ? 0 : Math.PI; g.add(w); g.add(at(rbox(0.68, 0.53, 0.02, ch, 0.02), x, 2.1, s * 1.1)); }
  }
  // rear door + step
  g.add(at(rbox(0.03, 1.7, 1.2, std("#ecebe4", 0.35), 0.02), -3.0, 1.6, 0));
  g.add(at(rbox(0.03, 0.06, 0.2, ch, 0.01), -3.02, 1.6, 0.45));
  g.add(at(rbox(0.4, 0.08, 1.0, std("#5a6068", 0.4, 0.6), 0.02), -3.2, 0.45, 0));
  // cab
  g.add(at(rbox(1.3, 1.3, 2.0, cabCol, 0.22, 4), 1.25, 1.55, 0));
  g.add(at(rbox(1.4, 0.75, 1.7, cabCol, 0.25, 4), 2.3, 1.1, 0)); // hood
  const grille = rbox(0.06, 0.6, 0.7, ch, 0.03); grille.position.set(3.0, 1.05, 0); g.add(grille);
  for (let i = 0; i < 6; i++) g.add(at(box(0.07, 0.5, 0.015, std("#2a2a30", 0.4)), 3.02, 1.05, -0.28 + i * 0.112));
  const ws = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.55), std("#9ac8e8", 0.05, 0.5)); ws.position.set(1.91, 1.85, 0); ws.rotation.y = Math.PI / 2; ws.rotation.x = 0; g.add(ws);
  for (const s of [-1, 1]) { const sw = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.5), std("#9ac8e8", 0.05, 0.5)); sw.position.set(1.3, 1.85, s * 1.005); sw.rotation.y = s > 0 ? 0 : Math.PI; g.add(sw); }
  g.add(at(rbox(0.25, 0.18, 2.3, ch, 0.06), 3.05, 0.6, 0)); // front bumper
  g.add(at(rbox(0.2, 0.16, 2.3, ch, 0.05), -3.05, 0.6, 0));
  const wheels: THREE.Group[] = [];
  for (const s of [-1, 1]) {
    const hl = sph(0.13, emissive("#fff2c8", 1.6)); hl.position.set(2.95, 1.35, s * 0.62); g.add(hl);
    at(cyl(0.16, 0.16, 0.1, ch, 20), 2.92, 1.35, s * 0.62, g).rotation.z = Math.PI / 2;
    const fend = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.11, 8, 20, Math.PI), cabCol); fend.scale.set(1, 1, 2.2); fend.position.set(2.2, 0.55, s * 0.95); g.add(fend);
    for (const x of [2.2, -2.0]) {
      const wh = new THREE.Group(); wh.position.set(x, 0.45, s * 0.98); g.add(wh); wheels.push(wh);
      const tyre = new THREE.Mesh(new THREE.TorusGeometry(0.33, 0.12, 12, 28), std("#1a1a1c", 0.8)); wh.add(tyre);
      const hub = cyl(0.22, 0.22, 0.14, std("#f4f2ec", 0.3, 0.2), 20); hub.rotation.x = Math.PI / 2; wh.add(hub);
      const cap = sph(0.08, ch, 12, 8); cap.position.z = s * 0.07; wh.add(cap);
      for (let k = 0; k < 5; k++) { const n = sph(0.02, std("#b3132b", 0.5), 6, 4); n.position.set(Math.cos(k * 1.26) * 0.14, Math.sin(k * 1.26) * 0.14, s * 0.075); wh.add(n); }
    }
    g.add(at(rbox(1.0, 0.06, 0.3, black, 0.02), 1.0, 0.55, s * 1.08)); // running board
    const mirror = sph(0.07, ch, 10, 8); mirror.scale.z = 0.4; mirror.position.set(1.95, 2.0, s * 1.15); g.add(mirror);
  }
  g.add(at(box(6.2, 0.2, 1.6, black), -0.2, 0.5, 0)); // chassis
  const setRoll = (dist: number) => { for (const w of wheels) w.rotation.z = -dist / 0.45; };
  return { g, setRoll };
}

/** cargo steamer, bow toward +x: black hull + red boot topping, white superstructure, red/black funnel, masts, crates */
export function ship() {
  const g = new THREE.Group();
  const sh = new THREE.Shape(); sh.moveTo(-14, -2.6); sh.lineTo(10, -2.6); sh.quadraticCurveTo(15, -2.6, 17, 0); sh.quadraticCurveTo(15, 2.6, 10, 2.6); sh.lineTo(-14, 2.6); sh.quadraticCurveTo(-16, 0, -14, -2.6);
  const hullG = new THREE.ExtrudeGeometry(sh, { depth: 4.2, bevelEnabled: true, bevelThickness: 0.2, bevelSize: 0.2, bevelSegments: 2 }); hullG.rotateX(-Math.PI / 2); hullG.translate(0, -1.2, 0);
  const hull = new THREE.Mesh(hullG, std("#22242c", 0.45, 0.2)); hull.castShadow = true; g.add(hull);
  const bootG = new THREE.ExtrudeGeometry(sh, { depth: 1.0, bevelEnabled: false }); bootG.rotateX(-Math.PI / 2); bootG.scale(1.004, 1, 1.01); bootG.translate(0, -1.25, 0);
  g.add(new THREE.Mesh(bootG, std("#b3132b", 0.5)));
  const deck = new THREE.Mesh(new THREE.ShapeGeometry(sh), new THREE.MeshStandardMaterial({ map: plankTex("#c89a62", [6, 1], 41, 10), roughness: 0.6 })); deck.rotation.x = -Math.PI / 2; deck.position.y = 3.02; g.add(deck);
  for (let i = 0; i < 26; i++) { const p = sph(0.18, std("#f2e8c8", 0.3, 0.6), 10, 8); p.scale.z = 0.3; p.position.set(-12 + i * 1.0, 2.0, 2.62); g.add(p); }
  const wh = std("#f8f6f0", 0.4);
  g.add(at(rbox(6, 2.2, 4.0, wh, 0.12), -4, 4.1, 0)); g.add(at(rbox(4.2, 1.6, 3.4, wh, 0.12), -4, 6.0, 0));
  for (let i = 0; i < 6; i++) for (const s of [-1, 1]) { const w = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.5), std("#2a4a6a", 0.1, 0.5)); w.position.set(-6.5 + i * 1.0, 4.3, s * 2.01); w.rotation.y = s > 0 ? 0 : Math.PI; g.add(w); }
  g.add(at(rbox(4.6, 0.16, 3.8, std("#2a7a9a", 0.5), 0.04), -4, 6.85, 0));
  const fun = cyl(0.8, 0.9, 3.4, std("#b3132b", 0.45), 24); fun.position.set(-4, 8.4, 0); g.add(fun);
  g.add(at(cyl(0.82, 0.82, 0.8, std("#1a1a1e", 0.5), 24), -4, 9.8, 0));
  g.add(at(cyl(0.83, 0.83, 0.25, std("#f8f6f0", 0.5), 24), -4, 8.8, 0));
  for (const x of [6, -11]) { g.add(at(cyl(0.12, 0.16, 9, std("#8a5a32", 0.6), 10), x, 7.5, 0)); at(cyl(0.06, 0.06, 4, std("#8a5a32", 0.6), 8), x, 10, 0, g).rotation.x = Math.PI / 2; }
  for (const x of [11, 3]) for (const z of [-1, 1]) g.add(at(crate(x + z), x + z * 0.6, 3.45, z * 1.0));
  for (let i = -12; i <= 14; i += 1.0) for (const s of [-1, 1]) g.add(at(cyl(0.03, 0.03, 0.7, std("#f8f6f0", 0.4), 6), i, 3.35, s * 2.45));
  for (const s of [-1, 1]) g.add(at(box(26, 0.04, 0.04, std("#f8f6f0", 0.4)), 1, 3.7, s * 2.45));
  return g;
}

/** a slatted plasma crate with rope handles and a red drop stencil */
export function crate(seed = 1) {
  const g = new THREE.Group();
  const t = ctex(256, 256, (c, w, h) => {
    noiseFill(c, w, h, "#d2a468", 16, 800, seed);
    c.fillStyle = "rgba(80,40,10,0.45)"; for (let y = 0; y < h; y += 64) c.fillRect(0, y, w, 4);
    c.fillStyle = "#c8202e"; c.beginPath(); c.moveTo(w / 2, 70); c.bezierCurveTo(w / 2 + 44, 130, w / 2 + 40, 180, w / 2, 180); c.bezierCurveTo(w / 2 - 40, 180, w / 2 - 44, 130, w / 2, 70); c.fill();
    c.fillStyle = "rgba(40,30,20,0.75)"; c.fillRect(70, 200, w - 140, 10);
  });
  const m = new THREE.MeshStandardMaterial({ map: t, roughness: 0.75 });
  g.add(at(rbox(1.0, 0.8, 0.8, m, 0.03), 0, 0.4, 0));
  const dark = std("#8a5a2a", 0.7);
  for (const y of [0.04, 0.76]) for (const s of [-1, 1]) g.add(at(rbox(1.04, 0.08, 0.06, dark, 0.01), 0, y, s * 0.41));
  for (const x of [-0.48, 0.48]) for (const s of [-1, 1]) g.add(at(rbox(0.06, 0.8, 0.06, dark, 0.01), x, 0.4, s * 0.41));
  return g;
}

/** desk telephone, candlestick style: base, stem, mouthpiece, receiver on its hook with a cord */
export function telephone() {
  const g = new THREE.Group(); const bk = std("#141418", 0.3, 0.3);
  g.add(at(cyl(0.065, 0.08, 0.04, bk, 20), 0, 0.02, 0));
  g.add(at(cyl(0.018, 0.022, 0.26, bk, 12), 0, 0.17, 0));
  const mp = cyl(0.035, 0.02, 0.07, bk, 14); mp.rotation.x = Math.PI / 2.3; mp.position.set(0, 0.31, 0.04); g.add(mp);
  g.add(at(rbox(0.03, 0.02, 0.04, std("#c8a040", 0.3, 0.8), 0.006), 0.035, 0.26, 0));
  const rc = cyl(0.022, 0.016, 0.12, bk, 12); rc.position.set(0.06, 0.22, 0); g.add(rc);
  return g;
}

/** rubber stamp: red ink pad base + turned wooden handle (stamp body moves; pad stays) */
export function stamp() {
  const g = new THREE.Group();
  g.add(at(cyl(0.05, 0.05, 0.04, std("#c8202a", 0.5), 16), 0, 0.02, 0));
  g.add(at(cyl(0.018, 0.03, 0.1, std("#6a3a22", 0.6), 12), 0, 0.09, 0));
  g.add(at(sph(0.04, std("#6a3a22", 0.6), 14, 10), 0, 0.16, 0));
  return g;
}

/** a panelled office door in a frame, hinged on its left edge: returns the leaf pivot */
export function door(col = "#6a3a22") {
  const g = new THREE.Group(); const fr = std("#f4ecd8", 0.6);
  g.add(at(rbox(0.12, 2.3, 0.16, fr, 0.02), -0.56, 1.15, 0)); g.add(at(rbox(0.12, 2.3, 0.16, fr, 0.02), 0.56, 1.15, 0)); g.add(at(rbox(1.24, 0.14, 0.16, fr, 0.02), 0, 2.33, 0));
  const leaf = new THREE.Group(); leaf.position.set(-0.5, 0, 0); g.add(leaf);
  const wood = new THREE.MeshStandardMaterial({ map: plankTex(col, [1, 1], 7, 4), roughness: 0.5 });
  leaf.add(at(rbox(1.0, 2.24, 0.05, wood, 0.015), 0.5, 1.12, 0));
  for (const y of [0.6, 1.6]) leaf.add(at(rbox(0.7, 0.7, 0.07, std(new THREE.Color(col).multiplyScalar(0.8).getStyle(), 0.55), 0.03), 0.5, y, 0));
  const glassP = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.55), std("#e8f2f8", 0.05, 0.2)); glassP.position.set(0.5, 1.65, 0.04); leaf.add(glassP);
  leaf.add(at(sph(0.035, std("#e8b840", 0.25, 0.85), 12, 8), 0.88, 1.05, 0.06));
  return { g, leaf };
}

/** typewriter-free office desk set: blotter, inkstand, pen, name block, in-tray with papers */
export function deskSet() {
  const g = new THREE.Group();
  g.add(at(rbox(0.6, 0.012, 0.4, std("#2a6a4a", 0.8), 0.004), 0, 0.006, 0));
  g.add(at(rbox(0.22, 0.04, 0.1, std("#6a3a22", 0.5), 0.01), 0.4, 0.02, -0.12));
  for (const x of [0.35, 0.45]) g.add(at(cyl(0.025, 0.025, 0.05, std("#1a2a4a", 0.1, 0.3), 12), x, 0.065, -0.12));
  const pen = cyl(0.006, 0.006, 0.16, std("#141418", 0.3), 8); pen.rotation.z = 1.1; pen.position.set(0.42, 0.1, -0.08); g.add(pen);
  g.add(at(rbox(0.32, 0.06, 0.24, std("#8a5a32", 0.6), 0.01), -0.48, 0.03, -0.05));
  for (let i = 0; i < 4; i++) { const p = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.29), std("#fbf6e8", 0.9)); p.rotation.set(-Math.PI / 2, 0, (i - 2) * 0.04); p.position.set(-0.48, 0.062 + i * 0.004, -0.05); g.add(p); }
  return g;
}
