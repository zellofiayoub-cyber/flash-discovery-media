// Props for the Alice Ball short: rowboat, cottage, hospital bed, medicine bottle, spoon, syringe, bucket, lab glass,
// burner, chaulmoogra tree, bronze plaque, printed paper with a portrait, desk lamp, palm, column building.
import * as THREE from "three";
import { std, emissive, rbox, box, cyl, sph, at, ctex, rng, noiseFill, plankTex } from "./lib";
import { NOINK } from "./ink";

export function rowboat() {
  const g = new THREE.Group();
  const wood = new THREE.MeshStandardMaterial({ map: plankTex("#7a5232", [1, 1], 3, 5), roughness: 0.75, side: THREE.DoubleSide });
  const pts: THREE.Vector2[] = [];
  for (let i = 0; i <= 8; i++) { const a = (i / 8) * Math.PI / 2; pts.push(new THREE.Vector2(Math.sin(a) * 0.75 + 0.01, -Math.cos(a) * 0.45)); }
  const hg = new THREE.LatheGeometry(pts, 28); hg.scale(3.0, 1, 1);
  const hull = new THREE.Mesh(hg, wood); hull.position.y = 0.45; hull.castShadow = true; g.add(hull);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.76, 0.035, 6, 40), std("#4a2e1a", 0.7)); rim.rotation.x = Math.PI / 2; rim.scale.set(3.0, 1, 1); rim.position.y = 0.45; g.add(rim);
  for (const x of [-0.9, 0.2, 1.2]) g.add(at(box(0.3, 0.05, 1.3, std("#8a6040", 0.8)), x, 0.32, 0));
  const oars: THREE.Group[] = [];
  for (const s of [-1, 1]) {
    const o = new THREE.Group(); o.position.set(0.2, 0.5, s * 0.72); g.add(o);
    const shaft = cyl(0.025, 0.025, 2.4, std("#b08a5a", 0.7), 6); shaft.rotation.x = Math.PI / 2; shaft.position.z = s * 0.6; o.add(shaft);
    const blade = rbox(0.18, 0.02, 0.5, std("#b08a5a", 0.7), 0.01); blade.position.z = s * 1.7; o.add(blade);
    oars.push(o);
  }
  return { g, oars };
}

export function cottage(col = "#e8dcc0", roof = "#7a3a2a") {
  const g = new THREE.Group();
  const wall = rbox(4, 2.6, 3.2, new THREE.MeshStandardMaterial({ map: plankTex(col, [3, 1], 13, 10), roughness: 0.85 }), 0.04); wall.position.y = 1.3; g.add(wall);
  const rg = new THREE.CylinderGeometry(0.01, 2.9, 1.6, 4, 1); rg.rotateY(Math.PI / 4); rg.scale(1.05, 1, 0.85);
  const r = new THREE.Mesh(rg, std(roof, 0.75)); r.position.y = 3.4; r.castShadow = true; g.add(r);
  const porch = rbox(4.2, 0.15, 1.2, std("#6a4a30", 0.8), 0.02); porch.position.set(0, 0.25, 2.1); g.add(porch);
  for (const x of [-1.9, 1.9]) g.add(at(cyl(0.05, 0.05, 2.2, std("#f0ead8", 0.7), 6), x, 1.35, 2.6));
  g.add(at(rbox(4.3, 0.08, 1.4, std(roof, 0.75), 0.02), 0, 2.45, 2.1));
  const door = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 1.7), std("#4a3020", 0.7)); door.position.set(0, 0.95, 1.61); g.add(door);
  for (const x of [-1.3, 1.3]) { const w = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.8), emissive("#ffc47a", 1.6)); w.position.set(x, 1.5, 1.61); g.add(w); }
  return g;
}

export function bed() {
  const g = new THREE.Group();
  const iron = std("#e8e6e0", 0.4, 0.4);
  for (const x of [-0.95, 0.95]) {
    g.add(at(cyl(0.025, 0.025, 1.0, iron, 8), x, 0.5, -0.42)); g.add(at(cyl(0.025, 0.025, 1.0, iron, 8), x, 0.5, 0.42));
    const bar = cyl(0.02, 0.02, 0.84, iron, 8); bar.rotation.x = Math.PI / 2; bar.position.set(x, x < 0 ? 0.95 : 0.75, 0); g.add(bar);
  }
  const mat = rbox(1.9, 0.18, 0.86, std("#f2efe6", 0.9), 0.06); mat.position.y = 0.55; g.add(mat);
  const blanket = rbox(1.2, 0.08, 0.9, std("#8aa0b8", 0.9), 0.04); blanket.position.set(0.32, 0.66, 0); g.add(blanket);
  const pillow = rbox(0.4, 0.12, 0.6, std("#ffffff", 0.9), 0.06); pillow.position.set(-0.72, 0.7, 0); g.add(pillow);
  return g;
}

export function bottle(col = "#5a3414", h = 0.22) {
  const g = new THREE.Group();
  const glass = new THREE.MeshStandardMaterial({ color: col, roughness: 0.12, metalness: 0.1, transparent: true, opacity: 0.85 });
  g.add(at(cyl(0.055, 0.055, h * 0.7, glass, 18), 0, h * 0.35, 0));
  g.add(at(cyl(0.022, 0.055, h * 0.15, glass, 18), 0, h * 0.77, 0));
  g.add(at(cyl(0.022, 0.022, h * 0.12, glass, 12), 0, h * 0.9, 0));
  g.add(at(cyl(0.026, 0.026, h * 0.08, std("#d8c8a0", 0.8), 12), 0, h * 0.99, 0));
  const lbl = cyl(0.057, 0.057, h * 0.3, std("#efe6cc", 0.85), 18, true); lbl.position.y = h * 0.35; g.add(lbl);
  return g;
}

export function spoon() {
  const g = new THREE.Group(); const m = std("#d8d8dc", 0.2, 0.9);
  const bowl = sph(0.035, m, 16, 10); bowl.scale.set(1, 0.3, 1.4); g.add(bowl);
  const h = cyl(0.006, 0.006, 0.2, m, 6); h.rotation.x = Math.PI / 2; h.position.z = -0.13; g.add(h);
  const oil = sph(0.03, new THREE.MeshStandardMaterial({ color: "#c88a1a", roughness: 0.1, metalness: 0.2, emissive: "#3a2000" }), 14, 8); oil.scale.set(1, 0.25, 1.35); oil.position.y = 0.006; g.add(oil);
  return g;
}

export function syringe() {
  const g = new THREE.Group();
  const glass = new THREE.MeshStandardMaterial({ color: "#d8f0ff", roughness: 0.05, transparent: true, opacity: 0.45 });
  g.add(at(cyl(0.03, 0.03, 0.26, glass, 18), 0, 0, 0));
  const oil = cyl(0.026, 0.026, 0.16, new THREE.MeshStandardMaterial({ color: "#d0901e", roughness: 0.15, emissive: "#3a2400" }), 14); oil.position.y = -0.04; g.add(oil);
  g.add(at(cyl(0.004, 0.004, 0.14, std("#e0e0e8", 0.15, 1), 6), 0, -0.2, 0));
  const plunger = cyl(0.012, 0.012, 0.18, std("#c0c0c8", 0.3, 0.8), 8); plunger.position.y = 0.2; g.add(plunger);
  g.add(at(cyl(0.04, 0.04, 0.012, std("#c0c0c8", 0.3, 0.8), 14), 0, 0.29, 0));
  for (const s of [-1, 1]) { const ring = new THREE.Mesh(new THREE.TorusGeometry(0.022, 0.006, 6, 14), std("#c0c0c8", 0.3, 0.8)); ring.position.set(s * 0.05, 0.13, 0); g.add(ring); }
  return g;
}

export function bucket() {
  const g = new THREE.Group(); const m = std("#8a8e92", 0.35, 0.6); m.side = THREE.DoubleSide;
  g.add(at(cyl(0.17, 0.13, 0.3, m, 20, true), 0, 0.15, 0));
  const b = new THREE.Mesh(new THREE.CircleGeometry(0.13, 20), m); b.rotation.x = -Math.PI / 2; b.position.y = 0.01; g.add(b);
  const h = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.007, 6, 20, Math.PI), m); h.position.y = 0.3; g.add(h);
  return g;
}

export function flask(liquid = "#d0901e", r = 0.09, glow = 0) {
  const g = new THREE.Group();
  const glass = new THREE.MeshStandardMaterial({ color: "#e4f4ff", roughness: 0.04, transparent: true, opacity: 0.35, depthWrite: false });
  const body = sph(r, glass, 20, 14); body.position.y = r; g.add(body);
  g.add(at(cyl(r * 0.28, r * 0.3, r * 1.6, glass, 12, true), 0, r * 2.4, 0));
  const liq = sph(r * 0.86, new THREE.MeshStandardMaterial({ color: liquid, roughness: 0.15, emissive: liquid, emissiveIntensity: glow }), 18, 12);
  liq.position.y = r * 0.9; liq.scale.y = 0.7; g.add(liq);
  return g;
}

export function beaker(liquid = "#7ac8e0", h = 0.16) {
  const g = new THREE.Group();
  const glass = new THREE.MeshStandardMaterial({ color: "#e4f4ff", roughness: 0.04, transparent: true, opacity: 0.35, depthWrite: false, side: THREE.DoubleSide });
  g.add(at(cyl(0.06, 0.06, h, glass, 18, true), 0, h / 2, 0));
  g.add(at(cyl(0.055, 0.055, h * 0.55, new THREE.MeshStandardMaterial({ color: liquid, roughness: 0.15 }), 16), 0, h * 0.28, 0));
  return g;
}

export function burner() {
  const g = new THREE.Group();
  g.add(at(cyl(0.06, 0.07, 0.03, std("#3a3a3e", 0.4, 0.6), 14), 0, 0.015, 0));
  g.add(at(cyl(0.015, 0.015, 0.14, std("#a8843a", 0.3, 0.8), 10), 0, 0.1, 0));
  const fl = new THREE.Mesh(new THREE.ConeGeometry(0.025, 0.1, 10), emissive("#4a8aff", 3)); fl.position.y = 0.22; fl.layers.set(NOINK); g.add(fl);
  return g;
}

/** the chaulmoogra tree: thick trunk, broad dark crown, round brown fruits */
export function chaulTree(seed = 5) {
  const g = new THREE.Group(); const r = rng(seed);
  const bark = new THREE.MeshStandardMaterial({ map: ctex(256, 256, (c, w, h) => { noiseFill(c, w, h, "#5a4636", 22, 2000, 4); c.strokeStyle = "rgba(20,12,8,0.4)"; c.lineWidth = 3; for (let i = 0; i < 30; i++) { const x = r() * w; c.beginPath(); c.moveTo(x, 0); c.bezierCurveTo(x + 8, h * 0.3, x - 8, h * 0.6, x + 4, h); c.stroke(); } }, [2, 2]), roughness: 0.9 });
  g.add(at(cyl(0.32, 0.5, 4.2, bark, 14), 0, 2.1, 0));
  for (let i = 0; i < 4; i++) { const b = cyl(0.12, 0.2, 2.4, bark, 8); const a = (i / 4) * Math.PI * 2 + 0.4; b.position.set(Math.cos(a) * 0.7, 4.6, Math.sin(a) * 0.7); b.rotation.set(Math.sin(a) * 0.6, 0, -Math.cos(a) * 0.6); g.add(b); }
  const leaf = std("#2f5a2a", 0.8); const leaf2 = std("#3e6e30", 0.8);
  for (let i = 0; i < 16; i++) { const a = r() * Math.PI * 2, d = r() * 2.6; const s = sph(1.2 + r() * 0.9, i % 2 ? leaf : leaf2, 14, 10); s.position.set(Math.cos(a) * d, 5.6 + r() * 1.6, Math.sin(a) * d); s.scale.y = 0.7; g.add(s); }
  const fruitM = std("#7a5230", 0.6);
  for (let i = 0; i < 26; i++) { const a = r() * Math.PI * 2, d = 1.4 + r() * 2.0; const fr = sph(0.13, fruitM, 12, 10); fr.position.set(Math.cos(a) * d, 4.6 + r() * 0.8, Math.sin(a) * d); g.add(fr); }
  return g;
}

export function palm(h = 7, seed = 2) {
  const g = new THREE.Group(); const r = rng(seed);
  const trunk = std("#8a7458", 0.85);
  let y = 0, x = 0; const lean = 0.08 + r() * 0.08;
  for (let i = 0; i < 8; i++) { const s = cyl(0.16 - i * 0.01, 0.18 - i * 0.01, h / 8 + 0.05, trunk, 8); x += lean * h / 8; s.position.set(x, y + h / 16, 0); s.rotation.z = -lean; g.add(s); y += h / 8; }
  const fm = std("#3c6a2c", 0.8); fm.side = THREE.DoubleSide;
  for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2; const fg = new THREE.PlaneGeometry(0.5, 2.6, 1, 6); const pos = fg.attributes.position as THREE.BufferAttribute; for (let k = 0; k < pos.count; k++) { const v = pos.getY(k) + 1.3; pos.setZ(k, -0.12 * v * v); pos.setX(k, pos.getX(k) * (1 - v / 3)); } fg.translate(0, 1.3, 0); const f = new THREE.Mesh(fg, fm); f.position.set(x, y, 0); f.rotation.set(-1.0, a, 0, "YXZ"); g.add(f); }
  return g;
}

/** printed sheet / journal page: grey text lines and a framed portrait (no readable text) */
export function paperWith(face: "dean" | "alice" | "none", w = 0.42, h = 0.56) {
  const tex = ctex(420, 560, (g, W, H) => {
    noiseFill(g, W, H, "#efe7d2", 8, 600, 9);
    g.fillStyle = "#3a332c"; g.fillRect(30, 26, W - 60, 26);
    g.strokeStyle = "rgba(50,45,40,0.5)"; g.lineWidth = 5;
    const r = rng(4);
    for (let y = 80; y < H - 30; y += 15) { const x0 = y < 300 && face !== "none" ? 200 : 30; g.beginPath(); g.moveTo(x0, y); g.lineTo(x0 + (W - 30 - x0) * (0.6 + 0.4 * r()), y); g.stroke(); }
    if (face !== "none") {
      g.fillStyle = "#cfc4aa"; g.fillRect(30, 76, 150, 200); g.fillStyle = "#4a443c"; g.fillRect(36, 82, 138, 188);
      const skin = face === "alice" ? "#8a5a3e" : "#e8c0a0";
      g.fillStyle = face === "alice" ? "#1a1210" : "#d8d2c8"; g.beginPath(); g.ellipse(105, 160, 48, 56, 0, 0, Math.PI * 2); g.fill();
      if (face === "alice") { g.beginPath(); g.arc(105, 102, 22, 0, Math.PI * 2); g.fill(); }
      g.fillStyle = skin; g.beginPath(); g.ellipse(105, 172, 38, 46, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = "#1a1418"; g.beginPath(); g.arc(92, 166, 5, 0, Math.PI * 2); g.arc(118, 166, 5, 0, Math.PI * 2); g.fill();
      if (face === "dean") { g.strokeStyle = "#1a1418"; g.lineWidth = 3; g.beginPath(); g.arc(92, 166, 11, 0, Math.PI * 2); g.moveTo(129, 166); g.arc(118, 166, 11, 0, Math.PI * 2); g.stroke(); g.fillStyle = "#6a5a4a"; g.beginPath(); g.ellipse(105, 192, 20, 6, 0, 0, Math.PI * 2); g.fill(); }
      g.strokeStyle = "#1a1418"; g.lineWidth = 3; g.beginPath(); g.arc(105, 196, 12, 0.2, Math.PI - 0.2); g.stroke();
      g.fillStyle = face === "alice" ? "#f0ece0" : "#2a2a32"; g.fillRect(55, 222, 100, 48);
    }
  }, [1, 1]);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9, side: THREE.DoubleSide }));
  m.castShadow = true; return m;
}

/** bronze plaque on a lava-stone base, embossed portrait + lines (no readable text) */
export function plaque() {
  const g = new THREE.Group();
  const stone = new THREE.MeshStandardMaterial({ map: ctex(256, 256, (c, w, h) => noiseFill(c, w, h, "#3a3634", 40, 5000, 8), [1, 1]), roughness: 0.95 });
  const base = rbox(0.9, 0.7, 0.5, stone, 0.12); base.position.y = 0.35; g.add(base);
  const bronzeTex = ctex(256, 200, (c, w, h) => {
    c.fillStyle = "#7a5a2a"; c.fillRect(0, 0, w, h);
    c.fillStyle = "#b08840"; c.fillRect(8, 8, w - 16, h - 16);
    c.fillStyle = "#6a4a20"; c.beginPath(); c.ellipse(60, 100, 32, 40, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = "#d8aa5a"; c.beginPath(); c.ellipse(60, 108, 22, 28, 0, 0, Math.PI * 2); c.fill(); c.beginPath(); c.arc(60, 64, 14, 0, Math.PI * 2); c.fill();
    c.fillStyle = "#6a4a20"; for (let y = 40; y < 170; y += 14) c.fillRect(110, y, 120 - ((y * 7) % 40), 5);
  });
  const edge = std("#8a6430", 0.35, 0.8);
  const pl = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.46, 0.03), [edge, edge, edge, edge, new THREE.MeshStandardMaterial({ map: bronzeTex, roughness: 0.35, metalness: 0.6 }), edge]);
  pl.position.set(0, 0.76, 0.05); pl.rotation.x = -0.8; g.add(pl);
  return g;
}

export function deskLamp() {
  const g = new THREE.Group(); const brass = std("#b08a3a", 0.3, 0.8);
  g.add(at(cyl(0.08, 0.09, 0.02, brass, 16), 0, 0.01, 0));
  g.add(at(cyl(0.012, 0.012, 0.36, brass, 8), 0, 0.19, 0));
  const shade = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.1, 20, 1, true), std("#2a6a4a", 0.4, 0.2)); (shade.material as THREE.Material).side = THREE.DoubleSide; shade.position.y = 0.38; g.add(shade);
  const bulb = sph(0.03, emissive("#ffe0a0", 4)); bulb.position.y = 0.34; g.add(bulb);
  return g;
}

export function mortarboard() {
  const g = new THREE.Group(); const m = std("#1a1a22", 0.7);
  g.add(at(cyl(0.2, 0.21, 0.1, m, 20), 0, 0, 0));
  const top = box(0.5, 0.025, 0.5, m); top.position.y = 0.06; top.rotation.y = Math.PI / 4; g.add(top);
  const t = cyl(0.008, 0.008, 0.2, std("#d8b040", 0.5), 6); t.position.set(0.24, -0.04, 0); g.add(t);
  return g;
}

export function scroll() {
  const g = new THREE.Group();
  const s = cyl(0.03, 0.03, 0.32, std("#f2ead6", 0.8), 14); s.rotation.z = Math.PI / 2; g.add(s);
  const rib = cyl(0.033, 0.033, 0.035, std("#b02a2a", 0.6), 14); rib.rotation.z = Math.PI / 2; g.add(rib);
  return g;
}

/** campus hall: cream block with a portico of columns and a red roof */
export function hall() {
  const g = new THREE.Group();
  const cream = std("#ece2c8", 0.8);
  const body = rbox(16, 7, 8, cream, 0.1); body.position.set(0, 3.5, -3); g.add(body);
  const roof = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 10, 2.6, 4), std("#9a4a32", 0.7)); roof.rotation.y = Math.PI / 4; roof.scale.set(1.15, 1, 0.65); roof.position.set(0, 8.3, -3); g.add(roof);
  const step = rbox(10, 0.6, 3, std("#d8d0bc", 0.85), 0.04); step.position.set(0, 0.3, 2.4); g.add(step);
  for (let i = 0; i < 6; i++) { const c = cyl(0.32, 0.36, 5.6, std("#f4eedc", 0.6), 18); c.position.set(-4 + i * 1.6, 3.4, 2.6); g.add(c); }
  const ent = rbox(10.4, 1.0, 3.4, cream, 0.05); ent.position.set(0, 6.6, 2.3); g.add(ent);
  for (let fl = 0; fl < 2; fl++) for (let i = 0; i < 8; i++) { if (i > 1 && i < 6 && fl === 0) continue; const w = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 1.5), std("#2a3a4a", 0.15, 0.4)); w.position.set(-7 + i * 2, 2.2 + fl * 3, 1.01); g.add(w); }
  const door = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 2.8), std("#4a2e1e", 0.6)); door.position.set(0, 2.0, 1.02); g.add(door);
  return g;
}
