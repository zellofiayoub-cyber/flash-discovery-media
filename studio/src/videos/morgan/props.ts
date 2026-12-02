// Props for the Morgan short: the safety hood, horse, 1920s car, carriage, T-signal, modern traffic light, lantern, newspaper.
import * as THREE from "three";
import { std, emissive, rbox, box, cyl, sph, at, ctex, canvasCloth, rng, noiseFill } from "./lib";
import { Char3D } from "./char3d";

const cloth = () => new THREE.MeshStandardMaterial({ map: canvasCloth("#b9a274", 4), roughness: 0.92 });

/** Morgan's safety hood: canvas bag over the head with two eye windows, plus two hose tubes hanging to the floor.
 *  attach(c) puts the bag on the head and the tubes on the body; setSwing animates the "elephant trunk". */
export class Hood {
  bag = new THREE.Group();
  tubes = new THREE.Group();
  private tubeMeshes: THREE.Mesh[] = [];
  private mat = new THREE.MeshStandardMaterial({ color: "#9a8a6a", roughness: 0.65 });
  private ends: THREE.Mesh[] = [];
  constructor() {
    const cm = cloth();
    const g = new THREE.SphereGeometry(0.27, 28, 20); g.scale(1, 1.12, 0.98);
    const bag = new THREE.Mesh(g, cm); bag.position.y = 0.24; bag.castShadow = true; this.bag.add(bag);
    const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.33, 0.22, 24, 1, true), cm); skirt.position.y = -0.02; (skirt.material as THREE.Material).side = THREE.DoubleSide; this.bag.add(skirt);
    for (const s of [-1, 1]) {
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.014, 10, 24), std("#6f6a60", 0.35, 0.6)); rim.position.set(s * 0.085, 0.27, 0.255); rim.rotation.y = s * 0.3; this.bag.add(rim);
      const glass = new THREE.Mesh(new THREE.CircleGeometry(0.052, 20), std("#20262b", 0.08, 0.4)); glass.position.copy(rim.position).add(new THREE.Vector3(0, 0, -0.004)); glass.rotation.y = s * 0.3; this.bag.add(glass);
    }
    // stitched seam
    const seam = new THREE.Mesh(new THREE.TorusGeometry(0.272, 0.006, 6, 40, Math.PI), std("#6b5a3a", 0.9)); seam.rotation.y = Math.PI / 2; seam.position.y = 0.24; this.bag.add(seam);
    for (let i = 0; i < 2; i++) {
      const m = new THREE.Mesh(new THREE.BufferGeometry(), this.mat); m.castShadow = true; this.tubes.add(m); this.tubeMeshes.push(m);
      const end = rbox(0.09, 0.05, 0.07, std("#c8b27a", 0.95), 0.015); this.tubes.add(end); this.ends.push(end); // wet sponge box
    }
    this.setSwing(0, 0);
  }
  attach(c: Char3D) { c.head.add(this.bag); c.body.add(this.tubes); }
  /** u: swing amount (rad-ish), t: time */
  setSwing(u: number, t: number, floorY = 0.04) {
    for (let i = 0; i < 2; i++) {
      const s = i ? 1 : -1;
      const a = new THREE.Vector3(s * 0.06, 1.17, 0.2);
      const sw = Math.sin(t * 5 + i) * u;
      const b = new THREE.Vector3(s * 0.1 + sw * 0.2, 0.75, 0.32 + Math.abs(sw) * 0.1);
      const c2 = new THREE.Vector3(s * 0.12 + sw * 0.35, 0.3, 0.3 + sw * 0.1);
      const d = new THREE.Vector3(s * 0.12 + sw * 0.4, floorY + 0.03, 0.28 + sw * 0.15);
      const curve = new THREE.CatmullRomCurve3([a, b, c2, d]);
      this.tubeMeshes[i].geometry.dispose();
      this.tubeMeshes[i].geometry = new THREE.TubeGeometry(curve, 28, 0.036, 10, false);
      this.ends[i].position.copy(d);
    }
  }
}

export function lantern(lit = true, k = 4) {
  const g = new THREE.Group();
  const metal = std("#2b2622", 0.45, 0.6);
  g.add(at(cyl(0.07, 0.08, 0.02, metal, 12), 0, 0, 0));
  g.add(at(cyl(0.055, 0.055, 0.16, lit ? emissive("#ffb257", k) : std("#7a7060", 0.2), 12), 0, 0.09, 0));
  for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2; g.add(at(cyl(0.006, 0.006, 0.17, metal, 4), Math.cos(a) * 0.065, 0.09, Math.sin(a) * 0.065)); }
  g.add(at(cyl(0.02, 0.075, 0.05, metal, 12), 0, 0.2, 0));
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.035, 0.006, 6, 12), metal); ring.position.y = 0.25; g.add(ring);
  return g;
}

export function horse() {
  const g = new THREE.Group();
  const coat = std("#7a4a2a", 0.7), dark = std("#2b1a12", 0.8);
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.32, 0.9, 6, 16), coat); body.rotation.z = Math.PI / 2; body.position.y = 1.25; body.castShadow = true; g.add(body);
  const neckPivot = new THREE.Group(); neckPivot.position.set(0.55, 1.4, 0); g.add(neckPivot);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.22, 0.7, 12), coat); neck.position.set(0.15, 0.3, 0); neck.rotation.z = -0.6; neck.castShadow = true; neckPivot.add(neck);
  const head = new THREE.Mesh(new THREE.CapsuleGeometry(0.13, 0.36, 6, 12), coat); head.position.set(0.42, 0.55, 0); head.rotation.z = -1.9; head.castShadow = true; neckPivot.add(head);
  const muzzle = sph(0.12, std("#5a3420", 0.7)); muzzle.position.set(0.62, 0.42, 0); neckPivot.add(muzzle);
  for (const s of [-1, 1]) { const e = sph(0.025, std("#0a0606", 0.2)); e.position.set(0.44, 0.66, s * 0.11); neckPivot.add(e); const ear = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.12, 6), coat); ear.position.set(0.3, 0.78, s * 0.07); neckPivot.add(ear); }
  const mane = rbox(0.5, 0.12, 0.05, dark, 0.02); mane.position.set(0.12, 0.4, 0); mane.rotation.z = -0.6; neckPivot.add(mane);
  const legs: THREE.Group[] = [];
  for (const [x, z] of [[0.5, 0.17], [0.5, -0.17], [-0.5, 0.17], [-0.5, -0.17]]) {
    const L = new THREE.Group(); L.position.set(x, 1.05, z); g.add(L);
    const up = cyl(0.07, 0.05, 1.0, coat, 8); up.position.y = -0.5; L.add(up);
    const hoof = cyl(0.06, 0.07, 0.08, dark, 8); hoof.position.y = -1.02; L.add(hoof);
    legs.push(L);
  }
  const tail = new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.5, 4, 8), dark); tail.position.set(-0.85, 1.05, 0); tail.rotation.z = 0.5; g.add(tail);
  // harness
  const strap = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.025, 6, 20), std("#3a2414", 0.6)); strap.position.set(0.25, 1.25, 0); strap.rotation.y = Math.PI / 2; g.add(strap);
  return { g, neckPivot, legs, body };
}

export function poseHorse(h: ReturnType<typeof horse>, t: number, walk: number, rear = 0) {
  h.legs.forEach((L, i) => { L.rotation.z = Math.sin(t * walk * 6 + (i % 2 ? Math.PI : 0) + (i > 1 ? Math.PI / 2 : 0)) * 0.35 * Math.min(1, walk); });
  h.g.rotation.z = rear * 0.55;
  if (rear > 0) { h.legs[0].rotation.z = -1.0 * rear; h.legs[1].rotation.z = -0.8 * rear; }
  h.neckPivot.rotation.z = rear * 0.4 + Math.sin(t * 3) * 0.04;
}

export function carriage() {
  const g = new THREE.Group();
  const wood = std("#3a2418", 0.55), trim = std("#a8843a", 0.35, 0.5), dark = std("#151014", 0.6);
  const bodyM = rbox(1.5, 0.8, 1.2, wood, 0.08); bodyM.position.set(0, 1.05, 0); g.add(bodyM);
  const roof = rbox(1.6, 0.08, 1.3, dark, 0.03); roof.position.set(-0.1, 1.95, 0); g.add(roof);
  for (const x of [-0.75, 0.55]) for (const z of [-0.6, 0.6]) g.add(at(cyl(0.025, 0.025, 0.55, dark, 6), x, 1.67, z));
  const seat = rbox(0.5, 0.12, 1.1, std("#5a1f22", 0.8), 0.04); seat.position.set(0.95, 1.45, 0); g.add(seat);
  const wheels: THREE.Group[] = [];
  for (const [x, r] of [[-0.55, 0.55], [0.6, 0.42]] as const) for (const z of [-0.68, 0.68]) {
    const w = new THREE.Group(); w.position.set(x, r, z); g.add(w);
    const tire = new THREE.Mesh(new THREE.TorusGeometry(r, 0.035, 8, 28), dark); w.add(tire);
    for (let i = 0; i < 10; i++) { const sp = cyl(0.012, 0.012, r * 2, trim, 4); sp.rotation.z = (i / 10) * Math.PI; w.add(sp); }
    w.add(cyl(0.06, 0.06, 0.08, trim, 10).rotateX(Math.PI / 2));
    wheels.push(w);
  }
  const shaftM = std("#4a2e1a", 0.6);
  for (const z of [-0.35, 0.35]) { const s = cyl(0.03, 0.03, 2.0, shaftM, 6); s.rotation.z = Math.PI / 2 - 0.06; s.position.set(1.9, 1.0, z); g.add(s); }
  return { g, wheels };
}

export function car1920() {
  const g = new THREE.Group();
  const paint = std("#16161a", 0.25, 0.4), brass = std("#b08a3a", 0.3, 0.7), seatM = std("#4a2a1e", 0.7), dark = std("#0c0c0e", 0.7);
  const hood = rbox(0.9, 0.5, 0.75, paint, 0.1); hood.position.set(0.95, 0.95, 0); g.add(hood);
  const rad = rbox(0.08, 0.55, 0.7, brass, 0.03); rad.position.set(1.43, 0.97, 0); g.add(rad);
  const tub = rbox(1.5, 0.6, 1.2, paint, 0.12); tub.position.set(-0.25, 1.0, 0); g.add(tub);
  const seatB = rbox(0.4, 0.5, 1.05, seatM, 0.08); seatB.position.set(-0.6, 1.45, 0); g.add(seatB);
  const wind = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 0.45), std("#9fb8c8", 0.05, 0.3, { transparent: true, opacity: 0.35 })); wind.rotation.y = Math.PI / 2; wind.position.set(0.42, 1.55, 0); g.add(wind);
  for (const z of [-0.5, 0.5]) g.add(at(cyl(0.015, 0.015, 0.5, brass, 6), 0.42, 1.55, z));
  const roof = rbox(1.2, 0.05, 1.25, dark, 0.02); roof.position.set(-0.15, 2.15, 0); g.add(roof);
  for (const x of [0.4, -0.75]) for (const z of [-0.58, 0.58]) g.add(at(cyl(0.015, 0.015, 0.75, dark, 6), x, 1.78, z));
  for (const z of [-0.36, 0.36]) { const l = cyl(0.09, 0.09, 0.1, brass, 14); l.rotation.z = Math.PI / 2; l.position.set(1.5, 1.32, z); g.add(l); const glass = new THREE.Mesh(new THREE.CircleGeometry(0.075, 14), emissive("#ffe6b0", 1.2)); glass.position.set(1.556, 1.32, z); glass.rotation.y = Math.PI / 2; g.add(glass); }
  const wheels: THREE.Group[] = [];
  for (const x of [1.0, -0.7]) for (const z of [-0.62, 0.62]) {
    const w = new THREE.Group(); w.position.set(x, 0.42, z); g.add(w);
    w.add(new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.07, 10, 28), dark));
    for (let i = 0; i < 12; i++) { const sp = cyl(0.014, 0.014, 0.7, std("#c8bfa8", 0.5), 4); sp.rotation.z = (i / 12) * Math.PI; w.add(sp); }
    wheels.push(w);
  }
  for (const z of [-0.6, 0.6]) { const fender = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.06, 6, 16, Math.PI), paint); fender.position.set(1.0, 0.45, z); fender.scale.set(1, 1, 3); g.add(fender); const f2 = fender.clone(); f2.position.x = -0.7; g.add(f2); }
  const board = box(1.2, 0.04, 0.2, dark); board.position.set(0.15, 0.5, 0.72); g.add(board); const b2 = board.clone(); b2.position.z = -0.72; g.add(b2);
  return { g, wheels };
}

/** Morgan's T-shaped three-position signal: a post with two crossed arms that rotate; returns setter */
export function tSignal() {
  const g = new THREE.Group();
  const post = std("#2f3a2c", 0.5, 0.3), white = std("#f1ece0", 0.5), red = std("#b3271f", 0.45), green = std("#2c7a3a", 0.45);
  g.add(at(cyl(0.07, 0.09, 3.0, post, 12), 0, 1.5, 0));
  g.add(at(cyl(0.22, 0.26, 0.15, post, 12), 0, 0.07, 0));
  const head = new THREE.Group(); head.position.y = 3.05; g.add(head);
  head.add(at(rbox(0.26, 0.26, 0.26, post, 0.04), 0, 0, 0));
  const arms: THREE.Group[] = [];
  for (let i = 0; i < 2; i++) {
    const a = new THREE.Group(); a.rotation.y = (i * Math.PI) / 2; head.add(a);
    const arm = new THREE.Group(); a.add(arm);
    const blade = rbox(1.5, 0.22, 0.04, i ? red : green, 0.02); arm.add(blade);
    const band = box(0.18, 0.23, 0.045, white); band.position.x = 0.55; arm.add(band); const b2 = band.clone(); b2.position.x = -0.55; arm.add(b2);
    arms.push(arm);
  }
  // warning lantern on top
  const lamp = cyl(0.08, 0.08, 0.16, emissive("#ffc34a", 0.2), 12); lamp.position.y = 0.25; head.add(lamp);
  return { g, arms, lamp, head };
}

export function trafficLight() {
  const g = new THREE.Group();
  const body = std("#262a22", 0.45, 0.3);
  g.add(at(cyl(0.06, 0.08, 3.4, body, 12), 0, 1.7, 0));
  const hous = rbox(0.42, 1.2, 0.36, std("#c9a227", 0.4, 0.2), 0.05); hous.position.set(0, 3.9, 0); g.add(hous);
  const lights: THREE.Mesh[] = [];
  const cols = ["#ff3b2b", "#ffb21e", "#29d65a"];
  for (let i = 0; i < 3; i++) {
    const vis = rbox(0.34, 0.05, 0.24, std("#1a1a1a", 0.5), 0.02); vis.position.set(0, 4.3 - i * 0.38 + 0.13, 0.25); g.add(vis);
    const l = new THREE.Mesh(new THREE.CircleGeometry(0.12, 24), emissive(cols[i], 0.05)); l.position.set(0, 4.3 - i * 0.38, 0.185); g.add(l); lights.push(l);
  }
  const glow = new THREE.PointLight("#ffb21e", 0, 9, 1.3); glow.position.set(0, 3.9, 0.8); g.add(glow);
  return { g, lights, glow };
}

/** a newspaper with a printed photo of the hooded hero (no readable text: grey squiggle lines) */
export function newspaper(photoOf: "hood" | "none" = "hood") {
  const tex = ctex(512, 700, (g, w, h) => {
    noiseFill(g, w, h, "#e9e1cc", 10, 900, 21);
    g.fillStyle = "#2a2622"; g.fillRect(24, 20, w - 48, 70); // masthead bar (no letters)
    g.fillStyle = "#e9e1cc"; for (let i = 0; i < 9; i++) g.fillRect(44 + i * 48, 38, 30, 34);
    g.fillStyle = "#3a3530"; g.fillRect(24, 110, w - 48, 34);
    // photo
    g.fillStyle = "#cfc6b0"; g.fillRect(40, 170, 270, 330);
    g.fillStyle = "#3e3a34"; g.fillRect(48, 178, 254, 314);
    if (photoOf === "hood") {
      g.fillStyle = "#8f8670"; g.beginPath(); g.ellipse(175, 300, 70, 82, 0, 0, Math.PI * 2); g.fill(); // hood
      g.fillStyle = "#1c1a18"; g.beginPath(); g.arc(150, 290, 16, 0, Math.PI * 2); g.arc(200, 290, 16, 0, Math.PI * 2); g.fill();
      g.fillStyle = "#6c6556"; g.fillRect(118, 380, 114, 110); // shoulders
      g.strokeStyle = "#2a2622"; g.lineWidth = 10; g.beginPath(); g.moveTo(160, 370); g.quadraticCurveTo(140, 430, 150, 490); g.moveTo(190, 370); g.quadraticCurveTo(210, 430, 200, 490); g.stroke();
    }
    g.strokeStyle = "rgba(50,45,40,0.55)"; g.lineWidth = 5;
    const r = rng(3);
    for (let y = 175; y < 660; y += 16) { const x0 = y < 510 ? 330 : 40; g.beginPath(); g.moveTo(x0, y); g.lineTo(x0 + (w - 70 - x0) * (0.6 + 0.4 * r()), y); g.stroke(); }
  }, [1, 1]);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.68), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9, side: THREE.DoubleSide }));
  m.castShadow = true;
  return m;
}
