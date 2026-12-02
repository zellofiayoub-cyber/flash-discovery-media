// The five sets of the Alice Ball short, built procedurally, each with its own lighting rig.
//  A  Kalaupapa landing under the sea cliffs, dusk (x = 0)
//  B  Kalihi hospital ward, morning light (x = 200)
//  C  the College of Hawaii chemistry lab (x = 400)
//  D  the campus lawn: hall, palms, the chaulmoogra tree and its plaque (x = 600)
//  E  dark stage: the oil-vs-blood diagram and Dr Hollmann's desk (x = 800)
import * as THREE from "three";
import { std, emissive, rbox, box, cyl, sph, at, ctex, plankTex, noiseFill, rng, Smoke } from "./lib";
import { rowboat, cottage, bed, bottle, spoon, syringe, bucket, flask, beaker, burner, chaulTree, palm, paperWith, plaque, deskLamp, mortarboard, scroll, hall } from "./props";
import { Char3D, CharOpts } from "./char3d";
import { NOINK } from "./ink";

export type SetId = "A" | "B" | "C" | "D" | "E";
export const SET_X: Record<SetId, number> = { A: 0, B: 200, C: 400, D: 600, E: 800 };

const SKIN = { alice: "#6e4530", haw: "#9a6442", light: "#f0c8a2", ruddy: "#e3a985", mid: "#b07a55" };

export class World {
  root = new THREE.Group();
  sets: Record<SetId, THREE.Group> = { A: new THREE.Group(), B: new THREE.Group(), C: new THREE.Group(), D: new THREE.Group(), E: new THREE.Group() };
  cast: Char3D[] = [];
  // cast
  alice: Char3D; dean: Char3D; hollmann: Char3D; exile: Char3D; rower: Char3D; patient: Char3D; nurse: Char3D;
  doctors: Char3D[] = []; students: Char3D[] = []; exiles: Char3D[] = [];
  // props
  boat: ReturnType<typeof rowboat>; bundle: THREE.Mesh; bundle2: THREE.Mesh;
  spoon: THREE.Group; bottleB: THREE.Group; bucketB: THREE.Group; syringe: THREE.Group; arm: THREE.Group; lumps: THREE.Mesh[] = [];
  gas: Smoke; labFlask: THREE.Group; notebook: THREE.Mesh; deanPaper: THREE.Mesh; crate: THREE.Group;
  board: THREE.Group; scroll: THREE.Group; coatOnStool: THREE.Group;
  blob: THREE.Mesh; drops: THREE.Mesh[] = []; cells: THREE.Mesh[] = [];
  hollPaper: THREE.Mesh; penG: THREE.Group; doorGlow: THREE.Mesh;
  wardSun: THREE.DirectionalLight; labLamp: THREE.PointLight;

  constructor() {
    for (const k of Object.keys(this.sets) as SetId[]) { this.sets[k].position.x = SET_X[k]; this.root.add(this.sets[k]); }
    const C = (o: CharOpts) => { const c = new Char3D(o); this.cast.push(c); return c; };
    this.alice = C({ skin: SKIN.alice, hair: "#120c0a", hairStyle: "crew", bun: true, coat: "#f4f2ec", shirt: "#e8e0d0", vest: "#3a3450", skirt: "#2e2a40", noTie: true, shoes: "#2a1a14" });
    this.dean = C({ skin: SKIN.light, hair: "#b8b0a6", hairStyle: "bald-ring", glasses: true, moustache: true, shirt: "#f0ece2", vest: "#4a3a32", pants: "#3a3430", tie: "#7a2a2a" });
    this.hollmann = C({ skin: SKIN.ruddy, hair: "#6a4a2a", hairStyle: "side", moustache: true, coat: "#f2f0ea", shirt: "#e8e4da", pants: "#3a3a42", tie: "#2a4a6a" });
    this.exile = C({ skin: SKIN.haw, hair: "#140e0c", hairStyle: "crew", bun: true, shirt: "#3a8a86", vest: "#3a8a86", skirt: "#2e6e6a", noTie: true, shoes: "#3a2418" });
    this.rower = C({ skin: SKIN.ruddy, shirt: "#5a6a7a", pants: "#2a3038", noTie: true, cap: "#2a2a30", moustache: true });
    this.patient = C({ skin: SKIN.haw, hair: "#140e0c", hairStyle: "crew", shirt: "#dfe6ee", pants: "#dfe6ee", noTie: true, shoes: "#4a3a2a" });
    this.nurse = C({ skin: SKIN.light, hair: "#7a5030", hairStyle: "crew", bun: true, nurseCap: true, shirt: "#f6f4ee", vest: "#f6f4ee", skirt: "#f6f4ee", noTie: true, shoes: "#f0f0f0" });
    for (let i = 0; i < 5; i++) this.doctors.push(C({ skin: [SKIN.light, SKIN.ruddy, SKIN.mid][i % 3], hair: ["#3a2a1a", "#8a6a4a", "#2a2020"][i % 3], hairStyle: i % 2 ? "side" : "bald-ring", coat: "#f2f0ea", shirt: "#e8e4da", pants: "#2e2e36", tie: ["#7a2a2a", "#2a4a6a", "#3a5a3a"][i % 3], moustache: i % 2 === 0, glasses: i === 3 }));
    for (let i = 0; i < 4; i++) this.students.push(C({ skin: [SKIN.mid, SKIN.light, SKIN.haw, SKIN.alice][i], hair: ["#1a1210", "#8a5a2a", "#120c0a", "#1a1210"][i], hairStyle: "crew", bun: i % 2 === 1, shirt: ["#3a7ac8", "#e8c040", "#e86a4a", "#4aa86a"][i], pants: "#3a4a6a", skirt: i % 2 ? "#3a4a6a" : null, noTie: true, shoes: "#f0f0f0" }));
    for (let i = 0; i < 3; i++) this.exiles.push(C({ skin: [SKIN.haw, SKIN.mid, SKIN.haw][i], hair: "#140e0c", hairStyle: "crew", shirt: ["#8a7a5a", "#5a6a7a", "#9a5a3a"][i], pants: "#3a3530", skirt: i === 1 ? "#5a6a7a" : null, bun: i === 1, noTie: true, cap: i === 2 ? "#5a5048" : null }));
    this.buildLanding(); this.buildWard(); this.buildLab(); this.buildCampus(); this.buildDark();
    this.root.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh && !(m.material as THREE.Material).transparent) m.receiveShadow = true; });
  }

  private bundleMesh() { const b = new THREE.Mesh(new THREE.SphereGeometry(0.17, 16, 12), new THREE.MeshStandardMaterial({ map: ctex(128, 128, (g, w, h) => { noiseFill(g, w, h, "#c8b48a", 20, 800, 5); g.strokeStyle = "#8a3a2a"; g.lineWidth = 8; g.beginPath(); g.moveTo(0, h / 2); g.lineTo(w, h / 2); g.stroke(); }), roughness: 0.9 })); b.scale.set(1.2, 0.85, 0.9); b.castShadow = true; return b; }

  // ---------------- A: Kalaupapa landing, dusk ----------------
  private buildLanding() {
    const S = this.sets.A;
    const waterTex = ctex(512, 512, (g, w, h) => { noiseFill(g, w, h, "#1e4a5a", 26, 3000, 41); g.strokeStyle = "rgba(200,230,240,0.16)"; g.lineWidth = 3; const r = rng(4); for (let i = 0; i < 110; i++) { const x = r() * w, y = r() * h; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 20, y - 6, x + 44, y); g.stroke(); } }, [60, 60]);
    const water = new THREE.Mesh(new THREE.PlaneGeometry(1200, 1200), new THREE.MeshStandardMaterial({ map: waterTex, color: "#8ab8c8", roughness: 0.2, metalness: 0.5 }));
    water.rotation.x = -Math.PI / 2; water.position.y = -0.25; S.add(water);
    // peninsula: low land behind the beach
    const land = new THREE.Mesh(new THREE.PlaneGeometry(500, 300), new THREE.MeshStandardMaterial({ map: ctex(512, 512, (g, w, h) => noiseFill(g, w, h, "#6a7a3a", 30, 6000, 71), [60, 40]), roughness: 0.95 }));
    land.rotation.x = -Math.PI / 2; land.position.set(0, 0.2, -158); S.add(land);
    const beach = new THREE.Mesh(new THREE.PlaneGeometry(500, 10), new THREE.MeshStandardMaterial({ map: ctex(256, 256, (g, w, h) => noiseFill(g, w, h, "#3a3430", 30, 3000, 7), [60, 2]), roughness: 0.95 }));
    beach.rotation.x = -Math.PI / 2 + 0.03; beach.position.set(0, 0.0, -6); S.add(beach);
    // lava rocks along the shore
    const r = rng(12); const rock = std("#2a2624", 0.9);
    for (let i = 0; i < 40; i++) { const s = sph(0.3 + r() * 0.8, rock, 10, 8); s.position.set(-40 + r() * 80, 0, -2.5 - r() * 3); s.scale.y = 0.55; if (Math.abs(s.position.x - 3) < 3) continue; S.add(s); }
    // the cliffs: a wall of steep green ridges
    const cliffTex = ctex(512, 512, (g, w, h) => { noiseFill(g, w, h, "#2e5a2e", 60, 9000, 3); const rr = rng(9); for (let i = 0; i < 0; i++) { const x = rr() * w; g.strokeStyle = `rgba(${rr() > 0.5 ? "16,30,14" : "90,120,70"},0.25)`; g.lineWidth = 6 + rr() * 16; g.beginPath(); g.moveTo(x, 0); g.bezierCurveTo(x + 10, h * 0.3, x - 12, h * 0.7, x + 4, h); g.stroke(); } }, [6, 1]);
    const cm = new THREE.MeshStandardMaterial({ map: cliffTex, roughness: 0.95 });
    for (let i = 0; i < 9; i++) {
      const g = new THREE.ConeGeometry(60 + (i % 3) * 15, 260 + (i % 4) * 30, 9, 10); const pos = g.attributes.position as THREE.BufferAttribute;
      for (let k = 0; k < pos.count; k++) { const y = pos.getY(k); pos.setZ(k, pos.getZ(k) * 0.35); pos.setX(k, pos.getX(k) * (1 + 0.25 * Math.sin(y * 0.05 + k))); pos.setZ(k, pos.getZ(k) + 6 * Math.sin(k * 1.7)); }
      g.computeVertexNormals();
      const c = new THREE.Mesh(g, cm); c.position.set(-320 + i * 80, 110, -300 - (i % 2) * 30); S.add(c);
    }
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(900, 300), cm); wall.position.set(0, 110, -330); S.add(wall);
    // settlement
    const cols = ["#e8dcc0", "#d8e0d0", "#f0e4c8"];
    for (let i = 0; i < 8; i++) { const c = cottage(cols[i % 3], i % 2 ? "#7a3a2a" : "#4a5a6a"); c.position.set(-28 + i * 8 + r() * 2, 0.2, -22 - (i % 3) * 9); c.rotation.y = (r() - 0.5) * 0.4; S.add(c); }
    const church = cottage("#f4f0e6", "#5a3a2a"); church.scale.set(1.2, 1.6, 1.2); church.position.set(14, 0.2, -40); S.add(church);
    for (let i = 0; i < 10; i++) { const p = palm(6 + r() * 4, i + 3); p.position.set(-34 + i * 7.5, 0.2, -12 - r() * 20); S.add(p); }
    // landing pier
    const pw = new THREE.MeshStandardMaterial({ map: plankTex("#6a4a30", [1, 4], 7, 6), roughness: 0.8 });
    const pier = rbox(2.2, 0.15, 10, pw, 0.02); pier.position.set(4.5, 0.55, -3); S.add(pier);
    for (let z = 1.5; z > -8; z -= 2) for (const x of [3.5, 5.5]) S.add(at(cyl(0.1, 0.1, 1.6, std("#3a2a1c", 0.8), 8), x, -0.2, z));
    // boat + people in it
    this.boat = rowboat(); S.add(this.boat.g);
    this.bundle = this.bundleMesh(); this.exile.body.add(this.bundle); this.bundle.position.set(0, 0.72, 0.2);
    S.add(this.exile.root, this.rower.root);
    for (const c of this.exiles) S.add(c.root);
    // ship offshore
    const ship = new THREE.Group(); ship.position.set(-60, -0.3, 90); S.add(ship);
    ship.add(at(rbox(18, 3, 5, std("#2a2a30", 0.5), 0.6), 0, 1.2, 0)); ship.add(at(rbox(6, 2.4, 4, std("#e8e0d0", 0.7), 0.2), -2, 3.8, 0)); ship.add(at(cyl(0.7, 0.8, 5, std("#9a2a22", 0.5), 14), 2, 5, 0));
    // dusk light: low warm sun from the left-front, violet fill
    const sun = new THREE.DirectionalLight("#ffd8b0", 2.8); sun.position.set(-30, 12, 22); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
    const sc = sun.shadow.camera as THREE.OrthographicCamera; sc.left = -14; sc.right = 14; sc.top = 14; sc.bottom = -14; sc.near = 1; sc.far = 120;
    sun.target.position.set(2, 0, -2); S.add(sun, sun.target);
    S.add(new THREE.HemisphereLight("#8a9ad8", "#3a2a22", 1.0));
    const sunDisc = new THREE.Mesh(new THREE.CircleGeometry(16, 32), new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 2.0, 1.1), fog: false, toneMapped: false })); sunDisc.position.set(-420, 40, 300); sunDisc.lookAt(0, 0, 0); sunDisc.layers.set(NOINK); S.add(sunDisc);
  }

  // ---------------- B: hospital ward ----------------
  private buildWard() {
    const S = this.sets.B;
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(9, 26), new THREE.MeshStandardMaterial({ map: plankTex("#9a7a56", [6, 14], 23, 6), roughness: 0.55 }));
    floor.rotation.x = -Math.PI / 2; floor.position.z = -6; S.add(floor);
    const wallTex = ctex(512, 512, (g, w, h) => { noiseFill(g, w, h, "#e6e0cc", 10, 1500, 31); g.fillStyle = "#7a9a8a"; g.fillRect(0, h * 0.62, w, h * 0.38); g.fillStyle = "#5a7a6a"; g.fillRect(0, h * 0.6, w, 10); }, [4, 1]);
    const wm = new THREE.MeshStandardMaterial({ map: wallTex, roughness: 0.85, side: THREE.DoubleSide });
    for (const s of [-1, 1]) { const w = new THREE.Mesh(new THREE.PlaneGeometry(26, 4.2), wm); w.rotation.y = s * Math.PI / 2; w.position.set(-s * 4.5, 2.1, -6); S.add(w); }
    const back = new THREE.Mesh(new THREE.PlaneGeometry(9, 4.2), wm); back.position.set(0, 2.1, -19); S.add(back);
    const front = new THREE.Mesh(new THREE.PlaneGeometry(9, 4.2), wm); front.position.set(0, 2.1, 7); front.rotation.y = Math.PI; S.add(front);
    const ceil = new THREE.Mesh(new THREE.PlaneGeometry(9, 26), std("#efe9da", 0.9, 0, { side: THREE.DoubleSide })); ceil.rotation.x = Math.PI / 2; ceil.position.set(0, 4.2, -6); S.add(ceil);
    // windows on the left wall with light shafts
    for (let z = 4; z > -18; z -= 4) {
      const win = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 2.0), emissive("#fff2d8", 2.4)); win.rotation.y = Math.PI / 2; win.position.set(-4.48, 2.3, z); S.add(win);
      for (const dy of [-0.5, 0.5]) S.add(at(box(0.05, 0.05, 1.4, std("#f4f0e6", 0.6)), -4.45, 2.3 + dy, z));
      S.add(at(box(0.05, 2.0, 0.05, std("#f4f0e6", 0.6)), -4.45, 2.3, z));
    }
    // door at the far end, open to bright day
    this.doorGlow = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 2.6), emissive("#fff4dc", 3.2)); this.doorGlow.position.set(0, 1.3, -18.97); S.add(this.doorGlow);
    S.add(at(box(1.9, 0.15, 0.2, std("#5a4030", 0.6)), 0, 2.65, -18.9));
    // beds both sides
    for (let z = 3; z > -16; z -= 3) for (const x of [-3.2, 3.2]) { const b = bed(); b.position.set(x, 0, z); b.rotation.y = x < 0 ? 0 : Math.PI; S.add(b); }
    // bedside table at the patient's bed (right side, z=0)
    const table = rbox(0.5, 0.7, 0.5, std("#8a6a48", 0.7), 0.03); table.position.set(2.3, 0.35, 1.1); S.add(table);
    this.bottleB = bottle(); this.bottleB.position.set(2.25, 0.7, 1.05); S.add(this.bottleB);
    this.spoon = spoon(); S.add(this.spoon);
    this.bucketB = bucket(); this.bucketB.position.set(2.3, 0, -0.75); S.add(this.bucketB);
    S.add(this.patient.root, this.nurse.root, this.dean.root);
    // insert table: a big cartoon forearm, syringe, the lumps
    const cloth = rbox(1.6, 0.06, 1.0, std("#f4f2ec", 0.9), 0.02); cloth.position.set(-1.5, 0.8, 5.0); S.add(cloth);
    S.add(at(rbox(1.7, 0.75, 1.1, std("#7a5a3e", 0.7), 0.03), -1.5, 0.4, 5.0));
    this.arm = new THREE.Group(); this.arm.position.set(-1.5, 0.9, 5.0); this.arm.rotation.y = -Math.PI / 2; S.add(this.arm);
    const skin = std(SKIN.haw, 0.62);
    const fore = new THREE.Mesh(new THREE.CapsuleGeometry(0.09, 0.9, 8, 18), skin); fore.rotation.z = Math.PI / 2; fore.castShadow = true; this.arm.add(fore);
    const hand = sph(0.13, skin, 18, 12); hand.scale.set(1.2, 0.6, 1); hand.position.set(-0.62, 0, 0); this.arm.add(hand);
    const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.14, 0.35, 18), std("#dfe6ee", 0.8)); sleeve.rotation.z = Math.PI / 2; sleeve.position.x = 0.62; this.arm.add(sleeve);
    for (let i = 0; i < 4; i++) { const l = sph(0.05, std("#b0704e", 0.55), 14, 10); l.position.set(-0.2 + i * 0.13, 0.07, (i % 2 ? 0.03 : -0.02)); this.arm.add(l); this.lumps.push(l); }
    this.syringe = syringe(); this.syringe.scale.setScalar(1.15); S.add(this.syringe);
    // doctors' crate of mass-produced bottles
    this.crate = new THREE.Group(); S.add(this.crate);
    this.crate.add(at(rbox(0.9, 0.4, 0.6, new THREE.MeshStandardMaterial({ map: plankTex("#a07a4e", [1, 1], 41, 5), roughness: 0.85 }), 0.02), 0, 0.2, 0));
    for (let i = 0; i < 12; i++) { const b = bottle("#6a3a14", 0.2); b.position.set(-0.33 + (i % 4) * 0.22, 0.4, -0.18 + Math.floor(i / 4) * 0.18); this.crate.add(b); }
    for (const d of this.doctors) S.add(d.root);
    this.deanPaper = paperWith("dean", 0.36, 0.48); S.add(this.deanPaper);
    // light: morning sun through the windows + soft fill
    const sun = new THREE.DirectionalLight("#fff0d0", 2.6); sun.position.set(-14, 9, -2); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
    const sc = sun.shadow.camera as THREE.OrthographicCamera; sc.left = -10; sc.right = 10; sc.top = 10; sc.bottom = -10; sc.near = 1; sc.far = 60;
    sun.target.position.set(0, 0, -4); S.add(sun, sun.target); this.wardSun = sun;
    S.add(new THREE.HemisphereLight("#f4ecd8", "#6a5a48", 0.9));
    for (let z = 3; z > -16; z -= 6) { const p = new THREE.PointLight("#ffe6c0", 4, 9, 1.4); p.position.set(0, 3.6, z); S.add(p); }
    const doorL = new THREE.PointLight("#fff0d0", 8, 10, 1.4); doorL.position.set(0, 1.6, -17.5); S.add(doorL);
  }

  // ---------------- C: chemistry lab ----------------
  private buildLab() {
    const S = this.sets.C;
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(12, 12), new THREE.MeshStandardMaterial({ map: ctex(512, 512, (g, w, h) => { noiseFill(g, w, h, "#6a5040", 14, 1500, 51); g.strokeStyle = "rgba(30,20,14,0.5)"; g.lineWidth = 3; for (let i = 0; i < w; i += 64) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, h); g.stroke(); g.beginPath(); g.moveTo(0, i); g.lineTo(w, i); g.stroke(); } }, [4, 4]), roughness: 0.6 }));
    floor.rotation.x = -Math.PI / 2; S.add(floor);
    const wm = new THREE.MeshStandardMaterial({ map: ctex(512, 512, (g, w, h) => { noiseFill(g, w, h, "#d8ccae", 12, 1500, 61); g.fillStyle = "#5a4232"; g.fillRect(0, h * 0.7, w, h * 0.3); }, [3, 1]), roughness: 0.85, side: THREE.DoubleSide });
    const back = new THREE.Mesh(new THREE.PlaneGeometry(12, 4.4), wm); back.position.set(0, 2.2, -4); S.add(back);
    const left = new THREE.Mesh(new THREE.PlaneGeometry(12, 4.4), wm); left.rotation.y = Math.PI / 2; left.position.set(-5, 2.2, 2); S.add(left);
    const right = new THREE.Mesh(new THREE.PlaneGeometry(12, 4.4), wm); right.rotation.y = -Math.PI / 2; right.position.set(5, 2.2, 2); S.add(right);
    const ceil = new THREE.Mesh(new THREE.PlaneGeometry(12, 12), std("#e6dcc6", 0.9, 0, { side: THREE.DoubleSide })); ceil.rotation.x = Math.PI / 2; ceil.position.set(0, 4.4, 2); S.add(ceil);
    // big windows on the back wall
    for (const x of [-2.6, 2.6]) { const w = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 2.2), emissive("#e8f4ff", 2.2)); w.position.set(x, 2.5, -3.98); S.add(w); for (const dx of [-0.45, 0.45]) S.add(at(box(0.06, 2.2, 0.06, std("#f0ead8", 0.6)), x + dx, 2.5, -3.95)); S.add(at(box(1.8, 0.06, 0.06, std("#f0ead8", 0.6)), x, 2.5, -3.95)); }
    // door on the right wall
    const door = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 2.4), std("#5a3a24", 0.6)); door.rotation.y = -Math.PI / 2; door.position.set(4.98, 1.2, 3.2); S.add(door);
    // shelves of bottles on the left wall
    const r = rng(7); const shelfM = std("#5a3e28", 0.7);
    for (let k = 0; k < 3; k++) { S.add(at(box(0.35, 0.05, 5, shelfM), -4.8, 1.6 + k * 0.6, 0.5)); for (let i = 0; i < 12; i++) { const b = bottle(["#5a3414", "#2a5a3a", "#3a4a7a", "#7a2a2a"][Math.floor(r() * 4)], 0.18 + r() * 0.1); b.position.set(-4.8, 1.63 + k * 0.6, -1.7 + i * 0.38); S.add(b); } }
    // main bench (Alice's) in the middle, side bench at the back
    const top = std("#2a2420", 0.45);
    const bench = (x: number, z: number, w: number, d: number) => { S.add(at(rbox(w, 0.08, d, top, 0.02), x, 0.92, z)); S.add(at(rbox(w - 0.1, 0.86, d - 0.1, new THREE.MeshStandardMaterial({ map: plankTex("#7a5634", [3, 1], 17, 8), roughness: 0.8 }), 0.03), x, 0.45, z)); };
    bench(0, 0, 3.2, 1.1); bench(0, -3.4, 7, 0.9);
    // glassware on the main bench: burner under a flask of golden oil, retort, beakers, tubes rack
    const bu = burner(); bu.position.set(-0.4, 0.96, 0.05); S.add(bu);
    S.add(at(cyl(0.12, 0.12, 0.02, std("#3a3a3e", 0.4, 0.6), 4), -0.4, 1.2, 0.05));
    for (const a of [0, 2.1, 4.2]) S.add(at(cyl(0.008, 0.008, 0.25, std("#3a3a3e", 0.4, 0.6), 4), -0.4 + Math.cos(a) * 0.1, 1.08, 0.05 + Math.sin(a) * 0.1));
    this.labFlask = flask("#d8961e", 0.11, 0.25); this.labFlask.position.set(-0.4, 1.21, 0.05); S.add(this.labFlask);
    const tube = cyl(0.012, 0.012, 0.9, new THREE.MeshStandardMaterial({ color: "#e4f4ff", roughness: 0.05, transparent: true, opacity: 0.4 }), 8); tube.rotation.z = -1.1; tube.position.set(0.05, 1.62, 0.05); S.add(tube);
    const rec = flask("#f0d27a", 0.08, 0.15); rec.position.set(0.5, 0.96, 0.05); S.add(rec);
    for (let i = 0; i < 4; i++) { const b = beaker(["#7ac8e0", "#f0c060", "#c86a8a", "#a0d86a"][i], 0.12 + (i % 2) * 0.05); b.position.set(0.85 + (i % 2) * 0.2, 0.96, -0.3 + Math.floor(i / 2) * 0.3); S.add(b); }
    for (let i = 0; i < 6; i++) { const t = cyl(0.015, 0.015, 0.18, new THREE.MeshStandardMaterial({ color: ["#d8961e", "#f0d27a", "#e4f4ff"][i % 3], roughness: 0.1, transparent: true, opacity: 0.8 }), 8); t.position.set(-1.25 + i * 0.07, 1.06, 0.3); S.add(t); }
    S.add(at(rbox(0.5, 0.04, 0.12, std("#5a3e28", 0.7), 0.01), -1.08, 1.0, 0.3));
    // seeds (chaulmoogra) in a dish
    const dish = cyl(0.14, 0.12, 0.03, std("#e8e4d8", 0.3), 20); dish.position.set(-1.05, 0.975, -0.2); S.add(dish);
    for (let i = 0; i < 7; i++) { const s = sph(0.03, std("#6a4628", 0.6), 10, 8); s.position.set(-1.05 + Math.cos(i) * 0.06, 1.0, -0.2 + Math.sin(i * 1.7) * 0.06); S.add(s); }
    this.notebook = paperWith("alice", 0.3, 0.4); this.notebook.rotation.x = -Math.PI / 2; this.notebook.position.set(0.6, 0.97, 0.38); S.add(this.notebook);
    // back bench clutter + a fume cupboard
    for (let i = 0; i < 10; i++) { const f = i % 2 ? flask(["#a0d86a", "#7ac8e0", "#f0c060"][i % 3], 0.07) : beaker(["#c86a8a", "#e4f4ff"][i % 2], 0.14); f.position.set(-3 + i * 0.65, 0.96, -3.5); S.add(f); }
    const hood = rbox(1.4, 1.6, 0.8, std("#6a4a30", 0.7), 0.04); hood.position.set(3.5, 1.8, -3.5); S.add(hood);
    // stool + the coat draped on it (after her death)
    const stool = new THREE.Group(); stool.position.set(0.95, 0, 1.0); S.add(stool);
    stool.add(at(cyl(0.2, 0.2, 0.05, std("#6a4a30", 0.6), 16), 0, 0.7, 0));
    for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2; const l = cyl(0.02, 0.025, 0.72, std("#4a3220", 0.6), 6); l.position.set(Math.cos(a) * 0.14, 0.35, Math.sin(a) * 0.14); l.rotation.set(Math.sin(a) * 0.12, 0, -Math.cos(a) * 0.12); stool.add(l); }
    this.coatOnStool = new THREE.Group(); stool.add(this.coatOnStool);
    const coatM = std("#f4f2ec", 0.85);
    const c1 = rbox(0.34, 0.05, 0.24, coatM, 0.02); c1.position.y = 0.75; c1.rotation.y = 0.4; this.coatOnStool.add(c1);
    // gas from the demonstration flask
    this.gas = new Smoke(26, [-0.8, 1.0, -0.5], [0.6, 2.8, 0.6], "#a6dc5a", 0.6, [0.6, 1.4], 0.18, 71); S.add(this.gas.group);
    S.add(this.alice.root);
    // light: cool daylight from the windows, warm lamp over the bench
    const sun = new THREE.DirectionalLight("#eaf2ff", 1.8); sun.position.set(2, 8, -12); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
    const sc = sun.shadow.camera as THREE.OrthographicCamera; sc.left = -6; sc.right = 6; sc.top = 6; sc.bottom = -6; sc.near = 1; sc.far = 40;
    sun.target.position.set(0, 0, 0); S.add(sun, sun.target);
    S.add(new THREE.HemisphereLight("#d8e4f4", "#4a3a2a", 0.7));
    this.labLamp = new THREE.PointLight("#ffd29a", 10, 6, 1.3); this.labLamp.position.set(0.3, 2.6, 1.0); S.add(this.labLamp);
    const lampShade = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.25, 20, 1, true), std("#2a4a3a", 0.5, 0.3, { side: THREE.DoubleSide })); lampShade.position.set(0.3, 2.9, 0.4); S.add(lampShade);
    S.add(at(cyl(0.006, 0.006, 1.4, std("#222", 0.5), 4), 0.3, 3.7, 0.4));
    const bulb = sph(0.06, emissive("#fff0c0", 5)); bulb.position.set(0.3, 2.82, 0.4); S.add(bulb);
  }

  // ---------------- D: campus lawn ----------------
  private buildCampus() {
    const S = this.sets.D;
    const lawn = new THREE.Mesh(new THREE.PlaneGeometry(300, 300), new THREE.MeshStandardMaterial({ map: ctex(512, 512, (g, w, h) => noiseFill(g, w, h, "#5a8a3a", 26, 6000, 81), [60, 60]), roughness: 0.95 }));
    lawn.rotation.x = -Math.PI / 2; S.add(lawn);
    const path = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 40), std("#c8bca0", 0.9)); path.rotation.x = -Math.PI / 2; path.position.set(0, 0.01, 8); S.add(path);
    const H = hall(); H.position.set(0, 0, -12); S.add(H);
    const r = rng(5);
    for (let i = 0; i < 8; i++) { const p = palm(7 + r() * 4, i + 11); const sx = i % 2 ? 1 : -1; p.position.set(sx * (5 + Math.floor(i / 2) * 5 + r() * 2), 0, -4 + Math.floor(i / 2) * 4 + r() * 2); S.add(p); }
    const tree = chaulTree(); tree.position.set(6, 0, 4); S.add(tree);
    const pq = plaque(); pq.position.set(5.2, 0, 6.0); pq.rotation.y = -0.35; S.add(pq);
    for (let i = 0; i < 6; i++) { const b = sph(0.6 + r() * 0.4, std("#3e6e30", 0.85), 12, 8); b.position.set(-12 + i * 4.5, 0.3, -6.5); b.scale.y = 0.7; S.add(b); }
    const mountains = new THREE.Mesh(new THREE.ConeGeometry(160, 120, 6), std("#4a6a4a", 0.95)); mountains.position.set(-40, 50, -260); S.add(mountains);
    const m2 = mountains.clone(); m2.position.set(140, 40, -300); m2.scale.set(1.3, 0.8, 1); S.add(m2);
    this.board = mortarboard(); this.alice.head.add(this.board); this.board.position.set(0, 0.47, -0.02); this.board.rotation.x = -0.12;
    this.scroll = scroll(); S.add(this.scroll);
    for (const s of this.students) S.add(s.root);
    const sun = new THREE.DirectionalLight("#fff2dc", 2.8); sun.position.set(16, 24, 14); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
    const sc = sun.shadow.camera as THREE.OrthographicCamera; sc.left = -14; sc.right = 14; sc.top = 14; sc.bottom = -14; sc.near = 1; sc.far = 100;
    sun.target.position.set(2, 0, 2); S.add(sun, sun.target);
    S.add(new THREE.HemisphereLight("#a8c8f0", "#4a5a2a", 0.6));
  }

  // ---------------- E: dark stage (diagram + Hollmann's desk) ----------------
  private buildDark() {
    const S = this.sets.E;
    // the blood vessel: a translucent red tube along x with cells
    const vessel = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 14, 40, 1, true), new THREE.MeshStandardMaterial({ color: "#c83a3a", roughness: 0.3, transparent: true, opacity: 0.32, side: THREE.DoubleSide, depthWrite: false, emissive: "#3a0808" }));
    vessel.rotation.z = Math.PI / 2; vessel.position.set(4, 1.5, 0); S.add(vessel);
    const rimM = std("#a82a2a", 0.4); const rim = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.05, 10, 40), rimM); rim.rotation.y = Math.PI / 2; rim.position.set(-3, 1.5, 0); S.add(rim);
    const cellM = new THREE.MeshStandardMaterial({ color: "#d8282a", roughness: 0.35, emissive: "#4a0606" });
    for (let i = 0; i < 26; i++) { const c = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.055, 10, 18), cellM); c.castShadow = false; S.add(c); this.cells.push(c); }
    this.blob = new THREE.Mesh(new THREE.SphereGeometry(0.85, 32, 24), new THREE.MeshStandardMaterial({ color: "#d8961e", roughness: 0.12, metalness: 0.1, emissive: "#4a2a00" })); this.blob.position.set(-4.0, 1.5, 0); S.add(this.blob);
    const dm = new THREE.MeshStandardMaterial({ color: "#f0b02e", roughness: 0.12, emissive: "#5a3400" });
    for (let i = 0; i < 30; i++) { const d = new THREE.Mesh(new THREE.SphereGeometry(0.08, 14, 10), dm); S.add(d); this.drops.push(d); }
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), std("#1a1014", 0.9)); floor.rotation.x = -Math.PI / 2; S.add(floor);
    const kL = new THREE.PointLight("#ffd8b0", 30, 14, 1.4); kL.position.set(0, 4, 4); S.add(kL);
    const rL = new THREE.PointLight("#ff6a6a", 12, 12, 1.4); rL.position.set(6, 2.5, -3); S.add(rL);
    S.add(new THREE.HemisphereLight("#4a4048", "#120a0c", 0.5));
    // Hollmann's desk at x=+20 (local), night lamp
    const D = new THREE.Group(); D.position.set(20, 0, 0); S.add(D);
    const desk = rbox(1.6, 0.06, 0.8, std("#4a2e1e", 0.5), 0.02); desk.position.set(0, 0.78, 0); D.add(desk);
    D.add(at(rbox(1.5, 0.74, 0.7, new THREE.MeshStandardMaterial({ map: plankTex("#5a3a24", [2, 1], 5, 6), roughness: 0.75 }), 0.03), 0, 0.37, 0));
    const lamp = deskLamp(); lamp.position.set(-0.68, 0.81, -0.1); D.add(lamp);
    const ll = new THREE.PointLight("#ffd8a0", 6, 4, 1.4); ll.position.set(-0.6, 1.12, 0.05); D.add(ll); const fillH = new THREE.PointLight("#ffe8c8", 3, 4, 1.5); fillH.position.set(0.2, 1.7, -1.0); D.add(fillH);
    this.hollPaper = paperWith("alice", 0.32, 0.42); this.hollPaper.rotation.x = -Math.PI / 2; this.hollPaper.position.set(0.05, 0.815, 0.12); D.add(this.hollPaper);
    for (let i = 0; i < 5; i++) { const bk = rbox(0.1, 0.32, 0.24, std(["#7a2a2a", "#2a4a6a", "#3a5a3a", "#6a5a2a", "#4a2a4a"][i], 0.7), 0.01); bk.position.set(0.72, 0.97, 0.3 - i * 0.1); bk.rotation.y = Math.PI / 2; D.add(bk); }
    this.penG = new THREE.Group(); const pen = cyl(0.008, 0.005, 0.16, std("#1a1a1a", 0.3, 0.5), 8); pen.rotation.x = 0.5; this.penG.add(pen); S.add(this.penG);
    const chair = rbox(0.5, 0.06, 0.5, std("#4a2e1e", 0.6), 0.02); chair.position.set(0.05, 0.48, 0.75); D.add(chair);
    const backW = new THREE.Mesh(new THREE.PlaneGeometry(6, 3.2), new THREE.MeshStandardMaterial({ map: ctex(256, 256, (g, w, h) => { noiseFill(g, w, h, "#3a4a3e", 14, 900, 3); g.strokeStyle = "rgba(0,0,0,0.2)"; g.lineWidth = 2; for (let x = 0; x < w; x += 24) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); } }, [3, 1]), roughness: 0.9 })); backW.position.set(0, 1.6, -2.6); D.add(backW);
    S.add(this.hollmann.root);
  }
}
