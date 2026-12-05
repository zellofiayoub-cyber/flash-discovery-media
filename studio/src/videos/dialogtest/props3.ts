// Props for the Mary Anderson short: 1902 streetcar with an opening windshield pane, sleet glass, 1922 touring car
// with a swinging wiper, cow, wiper demo model (lever / blade / counterweight), hourglass, coin purse, envelope,
// patent with a seal, gold picture frame, brownstone facade, lamp post.
import * as THREE from "three";
import { std, emissive, rbox, box, cyl, sph, at, ctex, rng, noiseFill, plankTex } from "./lib";

/** sleet on glass: translucent blue-white with streaks and blobs; clearAng = [a0,a1] radians of a swept sector (pivot at top centre) */
export function paintSleet(g: CanvasRenderingContext2D, w: number, h: number, seed: number, wiped?: { a0: number; a1: number; px: number; py: number; r: number }) {
  g.clearRect(0, 0, w, h);
  g.fillStyle = "rgba(210,232,250,0.22)"; g.fillRect(0, 0, w, h);
  const r = rng(seed);
  for (let i = 0; i < 260; i++) {
    const x = r() * w, y = r() * h, rr = 3 + r() * 16;
    g.fillStyle = `rgba(248,252,255,${0.55 + r() * 0.4})`; g.beginPath(); g.ellipse(x, y, rr, rr * (0.6 + r() * 0.6), r() * 3, 0, Math.PI * 2); g.fill();
  }
  g.strokeStyle = "rgba(255,255,255,0.75)"; g.lineCap = "round";
  for (let i = 0; i < 90; i++) { const x = r() * w, y = r() * h; g.lineWidth = 2 + r() * 5; g.beginPath(); g.moveTo(x, y); g.lineTo(x - 10 - r() * 20, y + 30 + r() * 60); g.stroke(); }
  g.fillStyle = "rgba(255,255,255,0.5)"; g.fillRect(0, h * 0.86, w, h * 0.14); // sleet piled on the sill
  if (wiped && wiped.a1 > wiped.a0) {
    g.save(); g.globalCompositeOperation = "destination-out";
    g.beginPath(); g.moveTo(wiped.px, wiped.py); g.arc(wiped.px, wiped.py, wiped.r, Math.PI / 2 + wiped.a0, Math.PI / 2 + wiped.a1); g.closePath(); g.fillStyle = "rgba(0,0,0,0.92)"; g.fill();
    g.restore();
    g.fillStyle = "rgba(200,225,245,0.12)"; g.beginPath(); g.moveTo(wiped.px, wiped.py); g.arc(wiped.px, wiped.py, wiped.r, Math.PI / 2 + wiped.a0, Math.PI / 2 + wiped.a1); g.closePath(); g.fill();
  }
}
export function sleetGlass(w: number, h: number, seed = 3) {
  const t = ctex(256, Math.round(256 * h / w), (g, W, H) => paintSleet(g, W, H, seed), [1, 1]);
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  const m = new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: 0.15, metalness: 0.05, depthWrite: false, side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); mesh.renderOrder = 3;
  return mesh;
}

/** 1902 electric streetcar. Local frame: length along x (front at +x), floor at y 0.55. Returns handles. */
export function streetcar() {
  const g = new THREE.Group();
  const yellow = std("#f2c230", 0.45, 0.1), red = std("#c8362c", 0.45, 0.1), cream = std("#f6efdc", 0.6), wood = new THREE.MeshStandardMaterial({ map: plankTex("#b07a44", [2, 1], 7, 8), roughness: 0.7 });
  const dark = std("#2a2a30", 0.5, 0.5), brass = std("#d8a83a", 0.3, 0.8);
  const L = 8, W = 2.3, y0 = 0.55;
  // floor + lower panels
  g.add(at(rbox(L, 0.12, W, dark, 0.03), 0, y0 - 0.06, 0));
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(L - 0.2, W - 0.12), wood); floor.rotation.x = -Math.PI / 2; floor.position.y = y0 + 0.005; g.add(floor);
  for (const s of [-1, 1]) {
    g.add(at(rbox(L, 0.8, 0.07, yellow, 0.02), 0, y0 + 0.4, s * (W / 2)));
    g.add(at(rbox(L, 0.1, 0.09, red, 0.02), 0, y0 + 0.82, s * (W / 2)));
    g.add(at(rbox(L, 0.5, 0.07, red, 0.02), 0, y0 + 2.12, s * (W / 2))); // letterboard
    for (let i = 0; i <= 9; i++) g.add(at(rbox(0.09, 1.05, 0.08, yellow, 0.02), -L / 2 + 0.05 + i * ((L - 0.1) / 9), y0 + 1.37, s * (W / 2)));
    // side window glass (clear, slightly blue)
    const sg = new THREE.Mesh(new THREE.PlaneGeometry(L - 0.2, 1.0), new THREE.MeshStandardMaterial({ color: "#dff0ff", transparent: true, opacity: 0.12, roughness: 0.05, depthWrite: false, side: THREE.DoubleSide }));
    sg.position.set(0, y0 + 1.37, s * (W / 2)); sg.rotation.y = s > 0 ? 0 : Math.PI; g.add(sg);
    // stripe of gold lining
    g.add(at(box(L - 0.3, 0.03, 0.01, brass), 0, y0 + 0.55, s * (W / 2 + 0.04)));
  }
  // roof: clerestory
  g.add(at(rbox(L + 0.3, 0.14, W + 0.2, cream, 0.06), 0, y0 + 2.43, 0));
  g.add(at(rbox(L - 1.0, 0.3, 1.1, cream, 0.05), 0, y0 + 2.62, 0));
  const inner = new THREE.Mesh(new THREE.PlaneGeometry(L - 0.2, W - 0.1), std("#e9d9b8", 0.8, 0, { side: THREE.DoubleSide })); inner.rotation.x = Math.PI / 2; inner.position.y = y0 + 2.35; g.add(inner);
  // back wall
  g.add(at(rbox(0.07, 2.4, W, yellow, 0.02), -L / 2, y0 + 1.2, 0));
  // front end: lower dash, side panes, opening centre pane, header
  const fx = L / 2;
  g.add(at(rbox(0.08, 0.9, W, red, 0.03), fx, y0 + 0.45, 0));
  g.add(at(rbox(0.1, 0.35, W, yellow, 0.02), fx, y0 + 2.2, 0));
  for (const z of [-0.42, 0.42, -1.12, 1.12]) g.add(at(rbox(0.1, 1.15, 0.09, yellow, 0.02), fx, y0 + 1.47, z));
  const sideL = sleetGlass(0.66, 1.1, 11); sideL.rotation.y = Math.PI / 2; sideL.position.set(fx + 0.01, y0 + 1.45, -0.77); g.add(sideL);
  const sideR = sleetGlass(0.66, 1.1, 12); sideR.rotation.y = Math.PI / 2; sideR.position.set(fx + 0.01, y0 + 1.45, 0.77); g.add(sideR);
  const pane = new THREE.Group(); pane.position.set(fx + 0.03, y0 + 1.45, 0); g.add(pane); // slides up when opened
  const frame = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.02, 4, 4), yellow); frame.rotation.set(0, Math.PI / 2, Math.PI / 4); frame.scale.set(1, 1.55, 1); pane.add(frame);
  const centre = sleetGlass(0.76, 1.1, 13); centre.rotation.y = Math.PI / 2; pane.add(centre);
  // headlight + number plate + fender
  const hl = sph(0.13, emissive("#fff2c8", 2.0)); hl.position.set(fx + 0.1, y0 + 0.65, 0); g.add(hl);
  at(cyl(0.15, 0.15, 0.1, brass, 16), fx + 0.06, y0 + 0.65, 0, g).rotation.z = Math.PI / 2;
  g.add(at(rbox(0.4, 0.1, W - 0.2, dark, 0.03), fx + 0.25, 0.25, 0));
  // controller + brake wheel on the platform
  const ctrl = cyl(0.11, 0.13, 0.95, std("#3a3a44", 0.4, 0.6), 16); ctrl.position.set(fx - 0.25, y0 + 0.48, -0.35); g.add(ctrl);
  const crank = new THREE.Group(); crank.position.set(fx - 0.25, y0 + 0.98, -0.35); g.add(crank);
  crank.add(at(box(0.04, 0.03, 0.3, brass), 0, 0, 0.12)); crank.add(at(cyl(0.025, 0.025, 0.1, std("#2a1a12", 0.6), 8), 0, 0.05, 0.26));
  const bw = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.02, 6, 20), brass); bw.position.set(fx - 0.25, y0 + 1.1, 0.4); bw.rotation.x = Math.PI / 2; g.add(bw);
  g.add(at(cyl(0.025, 0.025, 1.0, brass, 8), fx - 0.25, y0 + 0.55, 0.4));
  // benches along both sides
  for (const s of [-1, 1]) { g.add(at(rbox(L - 2.0, 0.1, 0.5, wood, 0.03), -0.6, y0 + 0.48, s * 0.82)); g.add(at(rbox(L - 2.0, 0.45, 0.08, wood, 0.03), -0.6, y0 + 0.78, s * 1.06)); g.add(at(rbox(L - 2.0, 0.42, 0.06, red, 0.02), -0.6, y0 + 0.21, s * 0.6)); }
  // straps + lamps
  for (let i = 0; i < 6; i++) { const lp = sph(0.07, emissive("#ffe6b0", 2.2)); lp.position.set(-3 + i * 1.2, y0 + 2.28, 0); g.add(lp); }
  // trucks + wheels
  for (const x of [-2.6, 2.6]) { g.add(at(rbox(1.6, 0.25, 1.6, dark, 0.04), x, 0.32, 0)); for (const dx of [-0.5, 0.5]) for (const z of [-0.72, 0.72]) { const wh = cyl(0.3, 0.3, 0.1, std("#1a1a1e", 0.5, 0.7), 18); wh.rotation.x = Math.PI / 2; wh.position.set(x + dx, 0.3, z); g.add(wh); } }
  // trolley pole up to the wire
  const pole = cyl(0.03, 0.03, 4.0, dark, 8); pole.position.set(-1.6, y0 + 3.9, 0); pole.rotation.z = 0.9; g.add(pole);
  g.add(at(box(0.3, 0.15, 0.3, dark), 0.0, y0 + 2.82, 0));
  // snow on the roof
  g.add(at(rbox(L - 1.2, 0.08, 1.2, std("#ffffff", 0.9), 0.04), 0, y0 + 2.8, 0));
  const interiorLight = new THREE.PointLight("#ffe8c8", 6, 6, 1.4); interiorLight.position.set(0.8, y0 + 2.0, 0); g.add(interiorLight);
  return { g, pane, crank, centre, y0, front: fx };
}

/** 1922 touring car: open sides, roof on posts, upright windshield with a top-hung wiper. Front at +x. */
export function tourer(col = "#2a3a6a") {
  const g = new THREE.Group();
  const paint = std(col, 0.28, 0.35), black = std("#141418", 0.4, 0.3), chrome = std("#e4e6ea", 0.15, 0.9), seat = std("#7a3a2a", 0.7);
  g.add(at(rbox(2.0, 0.65, 1.55, paint, 0.12), 1.1, 0.95, 0)); // hood
  at(cyl(0.34, 0.34, 0.12, chrome, 20), 2.12, 0.98, 0, g).rotation.z = Math.PI / 2; // radiator
  g.add(at(rbox(0.06, 0.62, 0.62, std("#c8ccd0", 0.3, 0.7), 0.04), 2.14, 0.98, 0));
  g.add(at(rbox(2.4, 0.75, 1.65, paint, 0.12), -1.1, 0.95, 0)); // tub
  g.add(at(rbox(2.2, 0.1, 1.5, seat, 0.04), -1.1, 1.05, 0));
  g.add(at(rbox(0.22, 0.5, 1.5, seat, 0.06), -1.05, 1.3, 0)); g.add(at(rbox(0.22, 0.5, 1.5, seat, 0.06), -2.25, 1.3, 0));
  for (const s of [-1, 1]) {
    g.add(at(rbox(4.2, 0.06, 0.32, black, 0.02), 0.2, 0.52, s * 0.95)); // running board
    for (const x of [1.5, -1.6]) { const wh = new THREE.Group(); wh.position.set(x, 0.42, s * 0.82); g.add(wh);
      const t = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.08, 10, 24), std("#1a1a1a", 0.8)); wh.add(t);
      for (let k = 0; k < 10; k++) { const sp = box(0.03, 0.6, 0.03, std("#e8d8b0", 0.5)); sp.rotation.z = (k / 10) * Math.PI; wh.add(sp); }
      wh.add(sph(0.08, chrome)); }
    const fend = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.06, 6, 16, Math.PI), black); fend.scale.set(1, 1, 3.5); fend.position.set(1.5, 0.45, s * 0.82); g.add(fend);
    const fr = fend.clone(); fr.position.x = -1.6; g.add(fr);
    const hl = sph(0.14, emissive("#fff2c8", 1.8)); hl.position.set(2.15, 1.25, s * 0.55); g.add(hl); at(cyl(0.16, 0.16, 0.12, chrome, 16), 2.08, 1.25, s * 0.55, g).rotation.z = Math.PI / 2;
    for (const x of [0.15, -2.3]) g.add(at(cyl(0.025, 0.025, 1.1, black, 8), x, 1.85, s * 0.78));
  }
  g.add(at(rbox(2.7, 0.08, 1.75, black, 0.04), -1.05, 2.42, 0)); // roof
  // windshield frame + glass + wiper (pivot at the top centre of the glass)
  const wsX = 0.12;
  g.add(at(rbox(0.06, 0.06, 1.45, black, 0.02), wsX, 1.95, 0)); g.add(at(rbox(0.06, 0.06, 1.45, black, 0.02), wsX, 1.33, 0));
  for (const s of [-1, 1]) g.add(at(rbox(0.06, 0.66, 0.06, black, 0.02), wsX, 1.64, s * 0.71));
  const glassTex = ctex(256, 128, () => {}, [1, 1]);
  const glassMat = new THREE.MeshStandardMaterial({ map: glassTex, transparent: true, roughness: 0.1, depthWrite: false, side: THREE.DoubleSide });
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.58), glassMat); glass.rotation.y = Math.PI / 2; glass.position.set(wsX + 0.01, 1.64, 0); glass.renderOrder = 3; g.add(glass);
  const wiper = new THREE.Group(); wiper.position.set(wsX + 0.05, 1.92, 0); g.add(wiper);
  const arm = box(0.02, 0.5, 0.025, black); arm.position.y = -0.25; wiper.add(arm);
  const blade = rbox(0.03, 0.5, 0.05, std("#101010", 0.9), 0.01); blade.position.set(0.015, -0.3, 0); wiper.add(blade);
  wiper.add(sph(0.03, chrome));
  // repaint the glass for a wiper angle: sleet with the swept sector cleared
  let last = -99;
  const setWipe = (a0: number, a1: number, seed = 21) => {
    const key = Math.round(a0 * 50) * 1000 + Math.round(a1 * 50);
    if (key === last) return; last = key;
    const c = (glassTex.image as HTMLCanvasElement); const gg = c.getContext("2d")!;
    paintSleet(gg, c.width, c.height, seed, { a0, a1, px: c.width / 2, py: 0, r: c.height * 1.05 });
    glassTex.needsUpdate = true;
  };
  setWipe(0, 0);
  return { g, wiper, setWipe, driverSeat: new THREE.Vector3(-0.7, 0.95, -0.38) };
}

/** a cartoon dairy cow, ~1.4 m tall at the back, facing +z */
export function cow() {
  const g = new THREE.Group();
  const hide = new THREE.MeshStandardMaterial({ map: ctex(256, 256, (c, w, h) => { c.fillStyle = "#f8f6f0"; c.fillRect(0, 0, w, h); const r = rng(5); c.fillStyle = "#2a2226"; for (let i = 0; i < 9; i++) { c.beginPath(); const x = r() * w, y = r() * h; for (let k = 0; k <= 12; k++) { const a = (k / 12) * Math.PI * 2, rr = 18 + r() * 22; k ? c.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr) : c.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } c.fill(); } }), roughness: 0.8 });
  const body = rbox(0.75, 0.7, 1.5, hide, 0.25); body.position.y = 1.0; g.add(body);
  for (const x of [-0.25, 0.25]) for (const z of [-0.55, 0.55]) g.add(at(cyl(0.08, 0.07, 0.7, hide, 10), x, 0.35, z));
  for (const x of [-0.25, 0.25]) for (const z of [-0.55, 0.55]) g.add(at(cyl(0.085, 0.085, 0.08, std("#2a2226", 0.6), 10), x, 0.04, z));
  const head = new THREE.Group(); head.position.set(0, 1.25, 0.85); g.add(head);
  head.add(at(rbox(0.42, 0.45, 0.5, hide, 0.15), 0, 0, 0));
  const muzzle = rbox(0.44, 0.24, 0.22, std("#f2a8a8", 0.6), 0.08); muzzle.position.set(0, -0.12, 0.28); head.add(muzzle);
  for (const s of [-1, 1]) {
    head.add(at(sph(0.025, std("#5a2a2a", 0.5)), s * 0.08, -0.1, 0.4));
    const eye = sph(0.055, std("#ffffff", 0.4)); eye.position.set(s * 0.12, 0.1, 0.23); head.add(eye);
    const pup = sph(0.03, std("#1a1418", 0.3)); pup.position.set(s * 0.12, 0.1, 0.275); head.add(pup);
    const horn = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.18, 10), std("#efe4c8", 0.5)); horn.position.set(s * 0.17, 0.27, -0.05); horn.rotation.z = -s * 0.5; head.add(horn);
    const ear = sph(0.07, hide); ear.scale.set(1.6, 0.6, 0.8); ear.position.set(s * 0.27, 0.12, -0.05); head.add(ear);
  }
  const bell = cyl(0.06, 0.08, 0.1, std("#d8b040", 0.3, 0.8), 12); bell.position.set(0, 0.92, 0.85); g.add(bell);
  const tail = cyl(0.015, 0.015, 0.6, hide, 6); tail.position.set(0, 0.95, -0.8); tail.rotation.x = 0.25; g.add(tail);
  // a dusting of snow on its back
  g.add(at(rbox(0.6, 0.05, 1.2, std("#ffffff", 0.9), 0.03), 0, 1.36, 0));
  return { g, head };
}

/** desk demo of her design: window frame with sleet glass; lever on the inside (+z) turns a spindle; blade + counterweight outside (-z) */
export function wiperModel() {
  const g = new THREE.Group();
  const wood = std("#8a5a32", 0.6), brass = std("#d8a83a", 0.3, 0.8), black = std("#16161a", 0.7);
  g.add(at(rbox(0.82, 0.05, 0.3, wood, 0.02), 0, 0.025, 0));
  for (const s of [-1, 1]) g.add(at(rbox(0.05, 0.62, 0.06, wood, 0.01), s * 0.36, 0.33, 0));
  g.add(at(rbox(0.77, 0.05, 0.06, wood, 0.01), 0, 0.64, 0)); g.add(at(rbox(0.77, 0.04, 0.06, wood, 0.01), 0, 0.07, 0));
  const tex = ctex(256, 200, () => {}, [1, 1]); tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(0.67, 0.53), new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.1, depthWrite: false, side: THREE.DoubleSide })); glass.position.set(0, 0.355, 0); glass.renderOrder = 3; g.add(glass);
  // spindle through the top rail
  const sp = cyl(0.012, 0.012, 0.16, brass, 8); sp.rotation.x = Math.PI / 2; sp.position.set(0, 0.6, 0); g.add(sp);
  const blade = new THREE.Group(); blade.position.set(0, 0.6, -0.04); g.add(blade);
  blade.add(at(box(0.016, 0.45, 0.012, black), 0, -0.24, 0)); blade.add(at(rbox(0.035, 0.42, 0.035, std("#101012", 0.9), 0.01), 0, -0.26, -0.01));
  const cw = new THREE.Group(); blade.add(cw); cw.add(at(box(0.012, 0.16, 0.01, brass), 0, 0.08, 0)); const bob = sph(0.035, std("#5a5e68", 0.3, 0.8)); bob.position.y = 0.17; cw.add(bob);
  const lever = new THREE.Group(); lever.position.set(0, 0.6, 0.07); g.add(lever);
  lever.add(at(box(0.02, 0.22, 0.015, brass), 0, -0.1, 0)); lever.add(at(sph(0.03, std("#7a1a1a", 0.5)), 0, -0.22, 0.01));
  let last = -99;
  const setAngle = (a: number, swept0: number, swept1: number) => {
    blade.rotation.z = a; lever.rotation.z = a;
    const key = Math.round(swept0 * 40) * 1000 + Math.round(swept1 * 40);
    if (key !== last) { last = key; const c = tex.image as HTMLCanvasElement; paintSleet(c.getContext("2d")!, c.width, c.height, 31, { a0: swept0, a1: swept1, px: c.width / 2, py: c.height * 0.08, r: c.height * 0.95 }); tex.needsUpdate = true; }
  };
  setAngle(0, 0, 0);
  return { g, blade, lever, bob, setAngle };
}

export function hourglass() {
  const g = new THREE.Group(); const wood = std("#6a3e22", 0.5);
  g.add(at(cyl(0.11, 0.11, 0.03, wood, 20), 0, 0.015, 0)); g.add(at(cyl(0.11, 0.11, 0.03, wood, 20), 0, 0.4, 0));
  for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2; g.add(at(cyl(0.01, 0.01, 0.37, wood, 6), Math.cos(a) * 0.09, 0.2, Math.sin(a) * 0.09)); }
  const glassM = new THREE.MeshStandardMaterial({ color: "#e8f6ff", transparent: true, opacity: 0.28, roughness: 0.05, depthWrite: false });
  const pts: THREE.Vector2[] = []; for (let i = 0; i <= 16; i++) { const y = i / 16; pts.push(new THREE.Vector2(0.012 + 0.065 * Math.pow(Math.abs(y - 0.5) * 2, 0.8), 0.03 + y * 0.34)); }
  g.add(new THREE.Mesh(new THREE.LatheGeometry(pts, 20), glassM));
  const sand = std("#f2c86a", 0.8);
  const top = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.1, 18), sand); top.rotation.x = Math.PI; g.add(top);
  const bot = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.1, 18), sand); g.add(bot);
  const stream = cyl(0.004, 0.004, 0.15, sand, 6); stream.position.y = 0.13; g.add(stream);
  const set = (k: number) => { // k = 0 full top .. 1 empty top
    const a = Math.max(0.02, 1 - k), b = Math.max(0.02, k);
    top.scale.set(a, a, a); top.position.y = 0.215 + 0.05 * a; bot.scale.set(b, b, b); bot.position.y = 0.035 + 0.05 * b;
    stream.visible = k < 0.98;
  };
  set(0);
  return { g, set };
}

export function purse() {
  const g = new THREE.Group();
  const b = sph(0.1, std("#7a2a4a", 0.6), 18, 12); b.scale.set(1.2, 0.85, 0.55); g.add(b);
  const clasp = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.01, 6, 20, Math.PI), std("#d8b040", 0.3, 0.8)); clasp.position.y = 0.06; g.add(clasp);
  for (const s of [-1, 1]) g.add(at(sph(0.016, std("#d8b040", 0.3, 0.8)), s * 0.03, 0.17, 0));
  return g;
}

export function envelope() {
  const g = new THREE.Group();
  const e = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.16), new THREE.MeshStandardMaterial({ map: ctex(260, 160, (c, w, h) => { c.fillStyle = "#f4ead2"; c.fillRect(0, 0, w, h); c.strokeStyle = "rgba(120,90,50,0.5)"; c.lineWidth = 3; c.beginPath(); c.moveTo(0, 0); c.lineTo(w / 2, h * 0.55); c.lineTo(w, 0); c.stroke(); c.fillStyle = "#c83a2a"; c.fillRect(w - 52, 10, 40, 46); c.fillStyle = "#2a3a6a"; c.fillRect(20, h - 50, 120, 6); c.fillRect(20, h - 34, 90, 6); }), roughness: 0.85, side: THREE.DoubleSide }));
  g.add(e); return g;
}

/** a page with handwriting lines; seal = red wax seal + ribbon (patent), letterhead = dark header band (company letter) */
export function page(kind: "patent" | "letter" | "notes", w = 0.24, h = 0.32) {
  const t = ctex(240, 320, (c, W, H) => {
    noiseFill(c, W, H, "#f6efdc", 8, 300, 4);
    c.fillStyle = "rgba(40,40,70,0.65)";
    const r = rng(kind.length * 7);
    if (kind === "letter") { c.fillStyle = "#2a3a4a"; c.fillRect(20, 18, W - 40, 22); c.fillStyle = "rgba(40,40,70,0.65)"; }
    if (kind === "patent") { c.font = "bold 22px serif"; c.fillStyle = "#2a2a3a"; c.fillRect(40, 20, W - 80, 8); c.fillRect(60, 36, W - 120, 5); }
    for (let y = 60; y < H - 50; y += 16) { const L = 30 + r() * (W - 80); c.fillStyle = "rgba(40,40,80,0.55)"; c.fillRect(22, y, L, 3); }
    if (kind === "notes") { c.strokeStyle = "#2a3a7a"; c.lineWidth = 3; c.strokeRect(50, 150, 140, 100); c.beginPath(); c.moveTo(120, 152); c.lineTo(70, 240); c.stroke(); c.beginPath(); c.arc(120, 152, 6, 0, 7); c.stroke(); }
    if (kind === "patent") { c.fillStyle = "#c8202a"; c.beginPath(); c.arc(W - 60, H - 60, 30, 0, 7); c.fill(); c.fillStyle = "#e8b040"; c.fillRect(W - 66, H - 34, 6, 30); c.fillRect(W - 56, H - 34, 6, 34); }
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: t, roughness: 0.85, side: THREE.DoubleSide }));
  return m;
}

export function notebook() {
  const g = new THREE.Group();
  g.add(at(rbox(0.3, 0.02, 0.21, std("#2a5a3a", 0.6), 0.005), 0, 0, 0));
  const p = page("notes", 0.14, 0.2); p.rotation.set(-Math.PI / 2, 0, Math.PI / 2); p.position.set(0.075, 0.012, 0); g.add(p);
  const p2 = page("notes", 0.14, 0.2); p2.rotation.set(-Math.PI / 2, 0, Math.PI / 2); p2.position.set(-0.075, 0.012, 0); g.add(p2);
  const pencil = cyl(0.006, 0.006, 0.16, std("#e8b020", 0.5), 6); pencil.rotation.z = Math.PI / 2; pencil.position.set(0.02, 0.02, 0.06); g.add(pencil);
  return g;
}

/** gold frame with a painted cartoon portrait (an original drawing of a woman in a wide hat) */
export function portrait(w = 1.0, h = 1.3) {
  const g = new THREE.Group();
  const gold = std("#e0b040", 0.25, 0.85);
  g.add(at(rbox(w + 0.2, h + 0.2, 0.08, gold, 0.04), 0, 0, -0.02));
  const t = ctex(300, 390, (c, W, H) => {
    const gr = c.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, "#8ac0e8"); gr.addColorStop(1, "#d8ecf8"); c.fillStyle = gr; c.fillRect(0, 0, W, H);
    c.fillStyle = "#3a2a5a"; c.beginPath(); c.ellipse(W / 2, H * 0.98, W * 0.42, H * 0.3, 0, Math.PI, 0); c.fill(); // shoulders
    c.fillStyle = "#f0c8a2"; c.beginPath(); c.ellipse(W / 2, H * 0.52, W * 0.2, H * 0.17, 0, 0, Math.PI * 2); c.fill(); // face
    c.fillStyle = "#4a2e1e"; c.beginPath(); c.ellipse(W / 2, H * 0.4, W * 0.22, H * 0.08, 0, Math.PI, 0); c.fill();
    c.fillStyle = "#6a3a7a"; c.beginPath(); c.ellipse(W / 2, H * 0.34, W * 0.38, H * 0.05, -0.08, 0, Math.PI * 2); c.fill(); c.fillRect(W * 0.32, H * 0.22, W * 0.36, H * 0.12);
    c.fillStyle = "#f08aa8"; for (let i = 0; i < 4; i++) { c.beginPath(); c.arc(W * 0.6 + i * 12, H * 0.25 + (i % 2) * 8, 9, 0, 7); c.fill(); }
    c.fillStyle = "#241726"; for (const s of [-1, 1]) { c.beginPath(); c.ellipse(W / 2 + s * 24, H * 0.5, 6, 10, 0, 0, 7); c.fill(); }
    c.strokeStyle = "#241726"; c.lineWidth = 4; c.beginPath(); c.arc(W / 2, H * 0.57, 20, 0.2, Math.PI - 0.2); c.stroke();
  });
  const pic = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: t, roughness: 0.7 })); pic.position.z = 0.025; g.add(pic);
  return g;
}

/** a narrow row-house facade (4 floors) facing +z, with windows, cornice, stoop and snow on the ledges */
export function rowhouse(col: string, w = 6, seed = 1, shop = false) {
  const g = new THREE.Group(); const r = rng(seed);
  const H = 11 + r() * 3;
  g.add(at(rbox(w, H, 8, std(col, 0.85), 0.05), 0, H / 2, -4));
  const trim = std("#f4ecd8", 0.7), snow = std("#ffffff", 0.9);
  g.add(at(rbox(w + 0.3, 0.5, 0.5, trim, 0.05), 0, H - 0.25, 0.1)); g.add(at(rbox(w + 0.3, 0.12, 0.6, snow, 0.04), 0, H + 0.04, 0.1));
  const glass = std("#3a5a7a", 0.15, 0.4);
  const nf = 4, nw = Math.max(2, Math.round(w / 2));
  for (let f = shop ? 1 : 0; f < nf; f++) for (let i = 0; i < nw; i++) {
    const x = -w / 2 + (i + 0.5) * (w / nw), y = 1.6 + f * 2.7;
    g.add(at(rbox(0.95, 1.55, 0.12, trim, 0.03), x, y, 0.02));
    const gl = new THREE.Mesh(new THREE.PlaneGeometry(0.75, 1.35), r() > 0.7 ? emissive("#ffd9a0", 1.2) : glass); gl.position.set(x, y, 0.09); g.add(gl);
    g.add(at(rbox(1.05, 0.08, 0.3, snow, 0.02), x, y - 0.82, 0.14));
  }
  if (shop) {
    const sw = new THREE.Mesh(new THREE.PlaneGeometry(w - 1.2, 2.0), emissive("#ffe2b0", 1.4)); sw.position.set(0, 1.3, 0.05); g.add(sw);
    const aw = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.8, 1.4), new THREE.MeshStandardMaterial({ map: ctex(128, 64, (c, W, Hh) => { for (let i = 0; i < 8; i++) { c.fillStyle = i % 2 ? "#f4ecd8" : ["#c8362c", "#2a7a4a", "#2a5aa8"][seed % 3]; c.fillRect((i * W) / 8, 0, W / 8, Hh); } }), roughness: 0.8, side: THREE.DoubleSide }));
    aw.position.set(0, 2.75, 0.6); aw.rotation.x = -0.9; g.add(aw);
  } else {
    g.add(at(rbox(1.4, 0.5, 1.4, std("#b8a890", 0.8), 0.04), w * 0.25, 0.25, 0.7)); g.add(at(rbox(1.0, 2.2, 0.1, std("#3a2418", 0.6), 0.03), w * 0.25, 1.6, 0.05));
  }
  return g;
}

export function lampPost() {
  const g = new THREE.Group(); const m = std("#1e2a26", 0.5, 0.5);
  g.add(at(cyl(0.07, 0.1, 3.6, m, 10), 0, 1.8, 0));
  g.add(at(cyl(0.2, 0.12, 0.45, m, 6, true), 0, 3.8, 0));
  const l = sph(0.15, emissive("#ffe8b8", 2.0)); l.position.y = 3.75; g.add(l);
  g.add(at(cyl(0.22, 0.01, 0.2, std("#ffffff", 0.9), 6), 0, 4.1, 0));
  return g;
}
