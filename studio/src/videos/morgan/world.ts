// The four sets of the Morgan short, built procedurally, each with its own lighting rig.
//  A  the intake crib on Lake Erie at night (x = 0)
//  B  the shaft and the smoke-filled tunnel (x = 200)
//  C  the fairground demonstration (golden afternoon, x = 400)
//  D  the Cleveland street corner (day 1920s / dusk modern, x = 600)
import * as THREE from "three";
import { std, emissive, rbox, box, cyl, sph, at, ctex, brickTex, plankTex, canvasCloth, noiseFill, rng, Smoke, V3 } from "./lib";
import { lantern, horse, carriage, car1920, tSignal, trafficLight, newspaper, Hood } from "./props";
import { Char3D, CharOpts } from "./char3d";
import { NOINK } from "./ink";
import { stripeTex } from "./lib";

export type SetId = "A" | "B" | "C" | "D";
export const SET_X: Record<SetId, number> = { A: 0, B: 200, C: 400, D: 600 };

const SKIN = { dark: "#6e4530", mid: "#b07a55", light: "#f0c8a2", ruddy: "#e3a985" };

export class World {
  root = new THREE.Group();
  sets: Record<SetId, THREE.Group> = { A: new THREE.Group(), B: new THREE.Group(), C: new THREE.Group(), D: new THREE.Group() };
  // cast
  morganPJ: Char3D; morganPJHood: Hood; frank: Char3D; frankHood: Hood;
  morganSuit: Char3D; morganOld: Char3D; actor: Char3D;
  firemen: Char3D[] = []; workers: Char3D[] = []; fairCrowd: Char3D[] = []; buyers: Char3D[] = []; rescued: Char3D[] = [];
  reader: Char3D; driver: Char3D; coachman: Char3D;
  // props needing animation
  smokeTunnel: Smoke; smokeShaft: Smoke; smokeTent: Smoke; smokeCrib: Smoke; smokeDiagram: Smoke;
  explosion: THREE.PointLight; blast: THREE.Mesh;
  tunnelLamps: THREE.PointLight[] = [];
  dropLantern: THREE.Group; dropLight: THREE.PointLight;
  horseC: ReturnType<typeof horse>; carriageC: ReturnType<typeof carriage>; car: ReturnType<typeof car1920>;
  signal: ReturnType<typeof tSignal>; tlight: ReturnType<typeof trafficLight>;
  paper: THREE.Mesh; paper2: THREE.Mesh; crate: THREE.Group; letters: THREE.Group;
  watch: THREE.Group; watchHand: THREE.Mesh; tentFire: THREE.PointLight;
  airDots: THREE.Points; tubeDiagram: Hood; diagramMan: Char3D;
  lights: Record<SetId | "D2", THREE.Object3D[]> = { A: [], B: [], C: [], D: [], D2: [] };
  modernProps: THREE.Group = new THREE.Group(); oldProps: THREE.Group = new THREE.Group();
  stars: THREE.Points; carryLight: THREE.PointLight; suitHood: Hood;

  constructor() {
    for (const k of Object.keys(this.sets) as SetId[]) { this.sets[k].position.x = SET_X[k]; this.root.add(this.sets[k]); }
    const pj = stripeTex("#e6ecf4", "#4f6c9e", 9);
    this.morganPJ = new Char3D({ skin: SKIN.dark, shirtMap: pj, moustache: true, hair: "#15100d", hairStyle: "crew", noTie: true, shoes: "#5a3a2a" });
    this.morganPJHood = new Hood(); this.morganPJHood.attach(this.morganPJ);
    this.frank = new Char3D({ skin: "#5e3a28", shirt: "#4a4a52", pants: "#2c2c34", noTie: true, cap: "#3a3a40", hair: "#120c0a", hairStyle: "crew" });
    this.frankHood = new Hood(); this.frankHood.attach(this.frank);
    this.morganSuit = new Char3D({ skin: SKIN.dark, shirt: "#ece6d8", vest: "#3a3f52", pants: "#2c2f3c", tie: "#8c2f39", moustache: true, hair: "#15100d", hairStyle: "crew" });
    this.morganOld = new Char3D({ skin: SKIN.dark, shirt: "#ece6d8", vest: "#4a3a32", pants: "#33302c", tie: "#2f5a8c", moustache: true, hair: "#bdb6ad", hairStyle: "crew", glasses: true, hat: { color: "#3a342e", band: "#1d1a18" } });
    this.actor = new Char3D({ skin: SKIN.light, shirt: "#f3efe6", vest: "#7a2f2f", pants: "#2a2a30", tie: "#1d1d24", moustache: true, hair: "#c08a4a", hat: { color: "#1b1b20", band: "#a8843a" } });
    this.reader = new Char3D({ skin: SKIN.ruddy, shirt: "#e7e1d2", vest: "#5a4a3a", pants: "#3a3530", tie: "#2a4a6a", hair: "#7a5a3a", hat: { color: "#5a4a38", band: "#2a2018" }, glasses: true });
    this.driver = new Char3D({ skin: SKIN.light, shirt: "#e0dacb", vest: "#2a2a2e", pants: "#2a2a30", noTie: true, cap: "#2a2a2e" });
    this.coachman = new Char3D({ skin: SKIN.mid, shirt: "#d8d0bd", vest: "#3d2a1e", pants: "#2a2420", noTie: true, hat: { color: "#222", band: "#222" } });
    this.buildCrib(); this.buildTunnel(); this.buildFair(); this.buildStreet();
    this.root.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh && !(m.material as THREE.Material).transparent) { m.receiveShadow = true; } });
  }

  private char(o: CharOpts) { return new Char3D(o); }

  // ---------------- A: the crib at night ----------------
  private buildCrib() {
    const S = this.sets.A;
    // water
    const waterTex = ctex(512, 512, (g, w, h) => { noiseFill(g, w, h, "#0f1c2a", 30, 3000, 41); g.strokeStyle = "rgba(120,150,190,0.12)"; g.lineWidth = 3; const r = rng(4); for (let i = 0; i < 90; i++) { const x = r() * w, y = r() * h; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 20, y - 6, x + 44, y); g.stroke(); } }, [40, 40]);
    const water = new THREE.Mesh(new THREE.PlaneGeometry(800, 800), new THREE.MeshStandardMaterial({ map: waterTex, color: "#9ab4d0", roughness: 0.18, metalness: 0.55 }));
    water.rotation.x = -Math.PI / 2; water.position.y = -1.6; S.add(water);
    // crib: round timber-and-stone island
    const stone = new THREE.MeshStandardMaterial({ map: brickTex("#5f5a55", "#2a2826", 10, 24, [6, 1], 8), roughness: 0.85 });
    const wall = new THREE.Mesh(new THREE.CylinderGeometry(9, 9.4, 2.2, 48, 1, true), stone); wall.position.y = -0.9; S.add(wall);
    const deck = new THREE.Mesh(new THREE.CircleGeometry(9, 48), new THREE.MeshStandardMaterial({ map: plankTex("#6b4a30", [6, 6], 7, 8), roughness: 0.8 }));
    deck.rotation.x = -Math.PI / 2; deck.position.y = 0.2; S.add(deck);
    // shaft opening with a collar and a ladder going down
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(1.35, 1.45, 0.5, 32, 1, true), stone); collar.position.set(0, 0.45, 0); (collar.material as THREE.Material).side = THREE.DoubleSide; S.add(collar);
    const hole = new THREE.Mesh(new THREE.CircleGeometry(1.33, 32), new THREE.MeshBasicMaterial({ color: "#030303" })); hole.rotation.x = -Math.PI / 2; hole.position.set(0, 0.22, 0); S.add(hole);
    for (const s of [-1, 1]) S.add(at(box(0.06, 1.6, 0.06, std("#4a3420", 0.7)), s * 0.25, 0.6, -1.25));
    for (let i = 0; i < 5; i++) S.add(at(box(0.55, 0.04, 0.05, std("#4a3420", 0.7)), 0, 0.1 + i * 0.3, -1.25));
    // derrick (hoist frame) over the shaft
    const timber = std("#3a2a1c", 0.7);
    for (const [x, z] of [[-1.8, -1.8], [1.8, -1.8], [-1.8, 1.8], [1.8, 1.8]]) { const p = box(0.18, 5.2, 0.18, timber); p.position.set(x * 0.8, 2.6, z * 0.8); p.rotation.z = -x * 0.06; p.rotation.x = z * 0.06; S.add(p); }
    S.add(at(box(3.4, 0.2, 0.2, timber), 0, 5.0, 0)); S.add(at(cyl(0.22, 0.22, 0.4, std("#3c3c40", 0.4, 0.6), 16).rotateX(Math.PI / 2), 0, 4.75, 0));
    S.add(at(cyl(0.015, 0.015, 4.5, std("#22201e", 0.5, 0.5), 4), 0, 2.5, 0));
    // crib house: round wooden building with lit windows
    const house = new THREE.Group(); house.position.set(-5.2, 0.2, -3.6); S.add(house);
    const hw = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.4, 3.2, 24), new THREE.MeshStandardMaterial({ map: plankTex("#7a5a3e", [6, 1], 9, 10), roughness: 0.8 })); hw.position.y = 1.6; hw.castShadow = true; house.add(hw);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(2.8, 1.6, 24), std("#3a2622", 0.7)); roof.position.y = 4.0; roof.castShadow = true; house.add(roof);
    for (let i = 0; i < 6; i++) { const a = -0.3 + i * 0.55; const win = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.8), emissive("#ffb766", 2.2)); win.position.set(Math.sin(a) * 2.42, 1.8, Math.cos(a) * 2.42); win.rotation.y = a; house.add(win); }
    // railings
    for (let i = 0; i < 40; i++) { const a = (i / 40) * Math.PI * 2; S.add(at(cyl(0.04, 0.04, 1.0, timber, 6), Math.cos(a) * 8.7, 0.7, Math.sin(a) * 8.7)); }
    const rail = new THREE.Mesh(new THREE.TorusGeometry(8.7, 0.05, 6, 80), timber); rail.rotation.x = Math.PI / 2; rail.position.y = 1.2; S.add(rail);
    // props: coils of rope, crates, barrels, stretchers
    const r = rng(12);
    for (let i = 0; i < 7; i++) { const c = rbox(0.6 + r() * 0.3, 0.5, 0.6, std("#8a6a44", 0.8), 0.04); c.position.set(4 + r() * 3, 0.45, -3 + r() * 3); c.rotation.y = r(); S.add(c); }
    for (let i = 0; i < 4; i++) S.add(at(cyl(0.3, 0.3, 0.8, std("#5a3a24", 0.7), 14), -2 + i * 0.7, 0.6, 5.5 + (i % 2) * 0.5));
    for (let i = 0; i < 2; i++) { const st = rbox(0.6, 0.06, 2.0, std("#c9bfa8", 0.9), 0.02); st.position.set(2.5 + i * 0.9, 0.26, 2.8); S.add(st); }
    // lanterns + practical lights
    for (const [x, z] of [[1.6, 1.0], [-1.6, 1.2], [3.5, -2], [-3, 3.5]]) {
      const l = lantern(true, 6); l.position.set(x, 1.0, z); S.add(l);
      const post = cyl(0.03, 0.03, 0.8, timber, 6); post.position.set(x, 0.6, z); S.add(post);
      const pl = new THREE.PointLight("#ffa850", 6, 7, 1.6); pl.position.set(x, 1.3, z); S.add(pl); this.lights.A.push(pl);
    }
    // tug boat at the dock
    const boat = new THREE.Group(); boat.position.set(9.5, -1.4, 3); boat.rotation.y = 0.3; S.add(boat);
    const hull = rbox(5, 1.4, 2, std("#2a2e38", 0.5), 0.4); hull.position.y = 0.6; boat.add(hull);
    const cab = rbox(1.8, 1.3, 1.5, std("#d8cfbd", 0.7), 0.1); cab.position.set(-0.4, 1.9, 0); boat.add(cab);
    const funnel = cyl(0.3, 0.32, 1.4, std("#8a2a22", 0.5), 16); funnel.position.set(0.8, 2.4, 0); boat.add(funnel);
    const bw = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.4), emissive("#ffc070", 2)); bw.position.set(-0.4, 2.0, 0.76); boat.add(bw);
    // distant city lights on the horizon + moon + stars
    const cityPts: number[] = []; for (let i = 0; i < 400; i++) { const a = -0.9 + r() * 1.3; const d = 260 + r() * 30; cityPts.push(Math.sin(a) * d, -1.2 + r() * r() * 6, -Math.cos(a) * d); }
    const cg = new THREE.BufferGeometry(); cg.setAttribute("position", new THREE.Float32BufferAttribute(cityPts, 3));
    const city = new THREE.Points(cg, new THREE.PointsMaterial({ color: "#ffc27a", size: 2.2, sizeAttenuation: false, fog: false })); city.layers.set(NOINK); S.add(city);
    const st: number[] = []; for (let i = 0; i < 900; i++) { const a = r() * Math.PI * 2, e = 0.1 + r() * 1.3; st.push(Math.cos(a) * Math.cos(e) * 380, Math.sin(e) * 380, Math.sin(a) * Math.cos(e) * 380); }
    const sg = new THREE.BufferGeometry(); sg.setAttribute("position", new THREE.Float32BufferAttribute(st, 3));
    this.stars = new THREE.Points(sg, new THREE.PointsMaterial({ color: "#dfe8ff", size: 1.4, sizeAttenuation: false, fog: false })); this.stars.layers.set(NOINK); S.add(this.stars);
    const moon = new THREE.Mesh(new THREE.CircleGeometry(9, 32), new THREE.MeshBasicMaterial({ color: "#fff3d8", fog: false })); moon.position.set(120, 110, -280); moon.lookAt(0, 0, 0); moon.layers.set(NOINK); S.add(moon);
    // rising smoke from the shaft
    this.smokeCrib = new Smoke(18, [-1, 0.5, -1], [1, 9, 1], "#6a6660", 0.5, [1.2, 3.2], 0.5, 31); S.add(this.smokeCrib.group);
    // moon key light + cool fill
    const moonL = new THREE.DirectionalLight("#9fb6ff", 1.8); moonL.position.set(20, 30, -25); moonL.castShadow = true; moonL.shadow.mapSize.set(2048, 2048);
    const sc = moonL.shadow.camera as THREE.OrthographicCamera; sc.left = -12; sc.right = 12; sc.top = 12; sc.bottom = -12; sc.near = 1; sc.far = 100;
    moonL.target.position.set(0, 0, 0); S.add(moonL, moonL.target); this.lights.A.push(moonL);
    const hemi = new THREE.HemisphereLight("#4a5a98", "#1a1410", 0.9); S.add(hemi); this.lights.A.push(hemi);
    const spot = new THREE.PointLight("#ffb060", 14, 9, 1.4); spot.position.set(3.0, 2.6, 3.2); S.add(spot); this.lights.A.push(spot);
    const holeL = new THREE.PointLight("#ffa050", 10, 8, 1.4); holeL.position.set(0.6, 2.2, 1.6); S.add(holeL); this.lights.A.push(holeL);
    // firemen / police crowd
    for (let i = 0; i < 9; i++) {
      const c = this.char({ skin: [SKIN.light, SKIN.ruddy, SKIN.mid][i % 3], helmet: i % 4 === 3 ? null : "#1d1d22", hat: i % 4 === 3 ? { color: "#1c2340", band: "#1c2340" } : null, shirt: "#1d2a44", vest: "#1d2a44", pants: "#1a2236", noTie: true, moustache: i % 3 === 0 });
      S.add(c.root); this.firemen.push(c);
    }
    for (let i = 0; i < 2; i++) { const c = this.char({ skin: i ? SKIN.ruddy : SKIN.light, shirt: "#bfae8c", pants: "#4a5a6a", noTie: true, cap: "#5a5248" }); S.add(c.root); this.rescued.push(c); }
    S.add(this.morganPJ.root, this.frank.root);
  }

  // ---------------- B: shaft + tunnel ----------------
  private buildTunnel() {
    const S = this.sets.B;
    const brick = new THREE.MeshStandardMaterial({ map: brickTex("#6a3a2a", "#2a1c18", 14, 10, [8, 2], 15), roughness: 0.85, side: THREE.BackSide });
    const tunnel = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 1.7, 60, 32, 1, true), brick); tunnel.rotation.x = Math.PI / 2; tunnel.position.set(0, 1.4, -30); S.add(tunnel);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 60), new THREE.MeshStandardMaterial({ map: plankTex("#4a3a2c", [1, 20], 17, 4), roughness: 0.9 })); floor.rotation.x = -Math.PI / 2; floor.position.set(0, 0.0, -30); S.add(floor);
    const iron = std("#3a3632", 0.4, 0.7);
    for (const x of [-0.45, 0.45]) S.add(at(box(0.06, 0.08, 60, iron), x, 0.05, -30));
    for (let i = 0; i < 60; i++) S.add(at(box(1.3, 0.05, 0.16, std("#3a2a1e", 0.8)), 0, 0.02, -i));
    // timber sets every 3 m
    const tim = std("#4a3422", 0.75);
    for (let z = -2; z > -58; z -= 3) { for (const s of [-1, 1]) { const p = box(0.18, 2.4, 0.18, tim); p.position.set(s * 1.22, 1.2, z); S.add(p); } S.add(at(box(2.7, 0.2, 0.2, tim), 0, 2.45, z)); }
    // shaft: vertical brick cylinder above z=0 with a ladder
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(1.35, 1.35, 24, 28, 1, true), brick); shaft.position.set(0, 12.5, 1.2); S.add(shaft);
    for (const s of [-1, 1]) S.add(at(box(0.06, 24, 0.06, std("#4a3420", 0.7)), s * 0.25, 12, 0.0));
    for (let i = 0; i < 70; i++) S.add(at(box(0.55, 0.04, 0.05, std("#4a3420", 0.7)), 0, 0.3 + i * 0.32, 0.0));
    // mine cart, tools, dropped helmet, debris
    const cart = new THREE.Group(); cart.position.set(0, 0.1, -9); S.add(cart);
    cart.add(at(rbox(1.0, 0.6, 1.4, std("#4a4038", 0.5, 0.6), 0.05), 0, 0.55, 0));
    for (const x of [-0.45, 0.45]) for (const z of [-0.45, 0.45]) { const w = cyl(0.16, 0.16, 0.06, iron, 12); w.rotation.z = Math.PI / 2; w.position.set(x, 0.16, z); cart.add(w); }
    const r = rng(19);
    for (let i = 0; i < 30; i++) { const d = rbox(0.1 + r() * 0.2, 0.08 + r() * 0.14, 0.1 + r() * 0.2, std(r() > 0.5 ? "#5a4a3e" : "#6a3a2a", 0.9), 0.04); d.position.set((r() - 0.5) * 2, 0.06, -18 - r() * 7); d.rotation.set(r(), r(), r()); S.add(d); }
    const shovel = new THREE.Group(); shovel.add(at(cyl(0.02, 0.02, 1.1, std("#7a5a3a", 0.7), 6), 0, 0.55, 0)); shovel.add(at(box(0.22, 0.28, 0.02, iron), 0, 0.02, 0)); shovel.rotation.z = 1.4; shovel.position.set(0.7, 0.05, -6); S.add(shovel);
    const helmet = sph(0.2, std("#3a3a36", 0.5, 0.3), 16, 8); helmet.scale.set(1, 0.55, 1.15); helmet.position.set(-0.5, 0.1, -4.2); S.add(helmet);
    // dropped lantern (hook shot)
    this.dropLantern = lantern(true, 5); this.dropLantern.position.set(0.3, 0.12, -3.4); this.dropLantern.rotation.z = 1.5; S.add(this.dropLantern);
    this.dropLight = new THREE.PointLight("#ffa040", 3, 4, 1.5); this.dropLight.position.set(0.3, 0.35, -3.3); S.add(this.dropLight);
    // hanging lamps
    for (let z = -3; z > -40; z -= 6) { const l = lantern(true, 3.5); l.position.set(0.9, 1.9, z); S.add(l); const pl = new THREE.PointLight("#ffb882", 9, 8, 1.4); pl.position.set(0.8, 1.85, z); S.add(pl); this.tunnelLamps.push(pl); }
    this.explosion = new THREE.PointLight("#ff7a2a", 0, 30, 1.2); this.explosion.position.set(0, 1.4, -20); S.add(this.explosion);
    this.blast = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), new THREE.MeshBasicMaterial({ color: new THREE.Color(6, 3.2, 1.2), transparent: true, opacity: 0, depthWrite: false, toneMapped: false })); this.blast.position.set(0, 1.4, -20); this.blast.layers.set(NOINK); S.add(this.blast);
    this.smokeTunnel = new Smoke(60, [-1.3, 0.8, -26], [1.3, 2.9, 1], "#4e4a47", 0.6, [1.0, 2.4], 0.03, 51); S.add(this.smokeTunnel.group);
    this.smokeShaft = new Smoke(26, [-1.0, 0.5, -0.5], [1.0, 20, 2.4], "#56524e", 0.55, [1.2, 2.6], 0.6, 52); S.add(this.smokeShaft.group);
    const hemi = new THREE.HemisphereLight("#6a6058", "#1a1210", 0.75); S.add(hemi); this.lights.B.push(hemi);
    this.carryLight = new THREE.PointLight("#ffb060", 8, 7, 1.4); S.add(this.carryLight);
    const shaftL = new THREE.PointLight("#ffa050", 10, 10, 1.3); shaftL.position.set(0.6, 3, 0.8); S.add(shaftL);
    // trapped workers
    for (let i = 0; i < 4; i++) { const c = this.char({ skin: [SKIN.light, SKIN.ruddy, SKIN.mid, SKIN.light][i], shirt: ["#6a7a8a", "#8a7a5a", "#5a6a5a", "#7a6a6a"][i], pants: "#3a4a5a", noTie: true, cap: i % 2 ? "#4a4038" : null, hair: "#4a3a2a" }); S.add(c.root); this.workers.push(c); }
    // diagram cutaway: a man with the hood standing in a smoke layer, clean air dots near the floor
    this.diagramMan = new Char3D({ skin: SKIN.dark, shirt: "#4a4a52", pants: "#2c2c34", noTie: true, moustache: true, hair: "#15100d", hairStyle: "crew" });
    this.tubeDiagram = new Hood(); this.tubeDiagram.attach(this.diagramMan); S.add(this.diagramMan.root);
    this.smokeDiagram = new Smoke(40, [-1.4, 1.35, -33], [1.4, 3.0, -27], "#3e3a38", 0.7, [1.0, 2.0], 0.0, 61); S.add(this.smokeDiagram.group);
    const dots: number[] = []; for (let i = 0; i < 260; i++) dots.push((r() - 0.5) * 2.4, 0.05 + r() * 0.55, -33 + r() * 6);
    const dg = new THREE.BufferGeometry(); dg.setAttribute("position", new THREE.Float32BufferAttribute(dots, 3));
    this.airDots = new THREE.Points(dg, new THREE.PointsMaterial({ color: "#8fd8ff", size: 7, sizeAttenuation: false, transparent: true, opacity: 0.9, depthWrite: false })); this.airDots.layers.set(NOINK); S.add(this.airDots);
    const dl = new THREE.PointLight("#7fc8ff", 3, 6, 1.5); dl.position.set(0, 0.4, -30); S.add(dl); this.lights.B.push(dl);
  }

  // ---------------- C: fairground (golden) ----------------
  private buildFair() {
    const S = this.sets.C;
    const grass = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), new THREE.MeshStandardMaterial({ map: ctex(512, 512, (g, w, h) => { noiseFill(g, w, h, "#6f7a3a", 26, 6000, 71); }, [40, 40]), roughness: 0.95 }));
    grass.rotation.x = -Math.PI / 2; S.add(grass);
    // striped tent
    const stripes = ctex(512, 64, (g, w, h) => { for (let i = 0; i < 16; i++) { g.fillStyle = i % 2 ? "#ece0c4" : "#a8302a"; g.fillRect((i * w) / 16, 0, w / 16, h); } }, [1, 1]);
    const tm = new THREE.MeshStandardMaterial({ map: stripes, roughness: 0.85, side: THREE.DoubleSide });
    const tent = new THREE.Group(); tent.position.set(0, 0, -4); S.add(tent);
    const wallM = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.2, 2.4, 32, 1, true, 0.35, Math.PI * 2 - 0.7), tm); wallM.position.y = 1.2; wallM.rotation.y = Math.PI / 2 + Math.PI; tent.add(wallM);
    const top = new THREE.Mesh(new THREE.ConeGeometry(3.5, 2.4, 32, 1, true), tm); top.position.y = 3.6; tent.add(top);
    tent.add(at(cyl(0.06, 0.06, 5.6, std("#5a3a22", 0.7), 8), 0, 2.8, 0));
    const flag = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.35), std("#2a5a9a", 0.7, 0, { side: THREE.DoubleSide })); flag.position.set(0.3, 5.5, 0); tent.add(flag);
    const dark = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 2.2), new THREE.MeshBasicMaterial({ color: "#0d0a08" })); dark.position.set(0, 1.1, 3.15); tent.add(dark);
    this.smokeTent = new Smoke(30, [-0.9, 0.6, -1.0], [0.9, 7, 0.5], "#3c3632", 0.7, [1.4, 3.0], 0.55, 81); this.smokeTent.group.position.set(0, 0, -1.2); S.add(this.smokeTent.group);
    const fire = new THREE.Group(); fire.position.set(0.9, 0, -1.6); S.add(fire);
    fire.add(at(cyl(0.32, 0.3, 0.7, std("#3a3432", 0.5, 0.5), 14), 0, 0.35, 0));
    const flames = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.6, 10), emissive("#ff8a2a", 4)); flames.position.y = 0.95; flames.layers.set(NOINK); fire.add(flames);
    this.tentFire = new THREE.PointLight("#ff8a3a", 6, 6, 1.5); this.tentFire.position.set(0.9, 1.2, -1.4); S.add(this.tentFire);
    // the infamous fuel: manure pile + tar bucket + sulfur sack
    const manure = new THREE.Group(); manure.position.set(-1.6, 0, -0.6); S.add(manure);
    const r = rng(23);
    for (let i = 0; i < 9; i++) { const b = sph(0.16 + r() * 0.1, std("#4a3420", 0.9), 12, 8); b.position.set((r() - 0.5) * 0.6, 0.1 + r() * 0.15, (r() - 0.5) * 0.5); b.scale.y = 0.7; manure.add(b); }
    const fly = new THREE.Group(); for (let i = 0; i < 5; i++) { const f = sph(0.02, std("#111", 0.5)); f.position.set((r() - 0.5) * 0.6, 0.5 + r() * 0.3, (r() - 0.5) * 0.6); fly.add(f); } manure.add(fly); (manure as any).fly = fly;
    S.add(at(cyl(0.2, 0.18, 0.4, std("#1a1614", 0.3, 0.2), 14), -0.9, 0.2, -0.4));
    const sack = rbox(0.4, 0.55, 0.32, std("#d8c25a", 0.9), 0.12); sack.position.set(-2.3, 0.28, -0.2); S.add(sack);
    // stage + bunting
    const stage = rbox(3.2, 0.5, 1.6, new THREE.MeshStandardMaterial({ map: plankTex("#8a6440", [3, 1], 27, 8), roughness: 0.8 }), 0.04); stage.position.set(2.8, 0.25, 0.4); S.add(stage);
    const buntCols = ["#c23a2e", "#e8c35a", "#2f5f9a", "#ece0c4"];
    for (let i = 0; i < 18; i++) { const t = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.28, 3), std(buntCols[i % 4], 0.8)); t.rotation.x = Math.PI; t.position.set(-4 + i * 0.5, 3.6 - Math.sin((i / 17) * Math.PI) * 0.5, 1.8); S.add(t); }
    S.add(at(cyl(0.05, 0.05, 3.8, std("#5a3a22", 0.7), 6), -4.2, 1.9, 1.8)); S.add(at(cyl(0.05, 0.05, 3.8, std("#5a3a22", 0.7), 6), 4.8, 1.9, 1.8));
    // booth with hoods for sale
    const booth = new THREE.Group(); booth.position.set(-3.4, 0, 2.6); booth.rotation.y = 0.5; S.add(booth);
    booth.add(at(rbox(2.0, 0.9, 0.7, new THREE.MeshStandardMaterial({ map: plankTex("#7a5634", [2, 1], 31, 6), roughness: 0.8 }), 0.03), 0, 0.45, 0));
    const awn = ctex(256, 64, (g, w, h) => { for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? "#ece0c4" : "#2f6a5a"; g.fillRect((i * w) / 8, 0, w / 8, h); } });
    const aw = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 0.9), new THREE.MeshStandardMaterial({ map: awn, side: THREE.DoubleSide, roughness: 0.8 })); aw.position.set(0, 2.2, 0.3); aw.rotation.x = -0.9; booth.add(aw);
    for (const s of [-1, 1]) booth.add(at(cyl(0.04, 0.04, 2.2, std("#5a3a22", 0.7), 6), s * 1.0, 1.1, -0.1));
    for (let i = 0; i < 3; i++) { const hd = new Hood(); hd.bag.position.set(-0.6 + i * 0.6, 0.62, 0); hd.bag.scale.setScalar(0.75); booth.add(hd.bag); }
    // trees around (simple)
    for (let i = 0; i < 14; i++) { const a = r() * Math.PI - Math.PI * 1.05, d = 14 + r() * 20; const tr = new THREE.Group(); tr.position.set(Math.cos(a) * d, 0, Math.sin(a) * d); tr.add(at(cyl(0.15, 0.22, 2.4, std("#4a3424", 0.8), 8), 0, 1.2, 0)); tr.add(at(sph(1.4 + r(), std("#4a6a2a", 0.85), 14, 10), 0, 3.2, 0)); S.add(tr); }
    // sun (low, warm) + sky
    const sun = new THREE.DirectionalLight("#ffc98a", 3.0); sun.position.set(-18, 9, 12); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
    const sc = sun.shadow.camera as THREE.OrthographicCamera; sc.left = -10; sc.right = 10; sc.top = 10; sc.bottom = -10; sc.near = 1; sc.far = 80;
    sun.target.position.set(0, 0, 0); S.add(sun, sun.target); this.lights.C.push(sun);
    const hemi = new THREE.HemisphereLight("#9ab8e8", "#5a4a2a", 0.55); S.add(hemi); this.lights.C.push(hemi);
    // pocket watch insert prop
    this.watch = new THREE.Group(); this.watch.position.set(-6, 1.0, 6); S.add(this.watch);
    const face = new THREE.Mesh(new THREE.CircleGeometry(0.2, 40), new THREE.MeshStandardMaterial({ map: ctex(256, 256, (g, w) => { g.fillStyle = "#f4ecd8"; g.fillRect(0, 0, w, w); g.strokeStyle = "#2a2420"; g.lineWidth = 6; for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; g.beginPath(); g.moveTo(128 + Math.cos(a) * 100, 128 + Math.sin(a) * 100); g.lineTo(128 + Math.cos(a) * (i % 3 ? 112 : 86), 128 + Math.sin(a) * (i % 3 ? 112 : 86)); g.stroke(); } }), roughness: 0.4 }));
    this.watch.add(face);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.025, 10, 40), std("#c9a24a", 0.25, 0.85)); this.watch.add(rim);
    const crown = cyl(0.025, 0.025, 0.05, std("#c9a24a", 0.25, 0.85), 10); crown.position.y = 0.25; this.watch.add(crown);
    this.watchHand = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.16, 0.004), std("#1a1414", 0.4)); this.watchHand.geometry.translate(0, 0.07, 0.006); this.watch.add(this.watchHand);
    const hh = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.1, 0.004), std("#1a1414", 0.4)); hh.geometry.translate(0, 0.045, 0.005); hh.rotation.z = -1.2; this.watch.add(hh);
    // people
    this.suitHood = new Hood(); this.suitHood.attach(this.morganSuit);
    S.add(this.actor.root, this.morganSuit.root);
    for (let i = 0; i < 8; i++) {
      const c = this.char({ skin: [SKIN.light, SKIN.ruddy, SKIN.mid, SKIN.light][i % 4], shirt: ["#e6dfcf", "#d9c9a8", "#e8e0d0"][i % 3], vest: ["#4a5a7a", "#6a3a3a", "#3a5a4a", "#5a4a3a"][i % 4], pants: "#3a3632", hat: i % 2 ? { color: ["#2a2a30", "#6a5a42"][i % 2 ? 1 : 0], band: "#1a1a1a" } : null, cap: i % 2 ? null : "#5a5048", moustache: i % 3 === 1, hair: "#6a4a2a", coat: null });
      S.add(c.root); this.fairCrowd.push(c);
    }
    for (let i = 0; i < 2; i++) { const c = this.char({ skin: i ? SKIN.ruddy : SKIN.light, shirt: "#efe9dc", vest: i ? "#2a2a33" : "#3e3a30", pants: "#22222a", hat: { color: "#1c1c20", band: "#1c1c20" }, moustache: !i, glasses: !!i }); S.add(c.root); this.buyers.push(c); }
  }

  // ---------------- D: street corner ----------------
  private buildStreet() {
    const S = this.sets.D;
    const road = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), new THREE.MeshStandardMaterial({ map: ctex(512, 512, (g, w, h) => { noiseFill(g, w, h, "#4a4640", 18, 5000, 91); g.strokeStyle = "rgba(20,18,16,0.5)"; g.lineWidth = 3; for (let y = 0; y < h; y += 32) for (let x = (y / 32) % 2 ? 16 : 0; x < w; x += 32) g.strokeRect(x, y, 32, 32); }, [60, 60]), roughness: 0.8 }));
    road.rotation.x = -Math.PI / 2; S.add(road);
    // four corner blocks with sidewalks and brick facades
    const r = rng(33);
    const facadeCols = ["#7a3b2c", "#8a5a3a", "#6a4a3e", "#9a6a4a"];
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      const walk = rbox(20, 0.18, 20, std("#8a847a", 0.85), 0.03); walk.position.set(sx * 15, 0.09, sz * 15); S.add(walk);
      for (let k = 0; k < 3; k++) {
        const h = 7 + r() * 6, col = facadeCols[Math.floor(r() * 4)];
        const b = new THREE.Group(); S.add(b);
        const along = k * 6.6;
        if (Math.abs(sx) > 0) b.position.set(sx * (8 + along), 0, sz * 9.5);
        const bm = new THREE.MeshStandardMaterial({ map: brickTex(col, "#3a2a24", 30, 8, [2, 3], Math.floor(r() * 100)), roughness: 0.85 });
        const bl = new THREE.Mesh(new THREE.BoxGeometry(6.4, h, 6), bm); bl.position.y = h / 2; bl.castShadow = true; b.add(bl);
        const front = sz > 0 ? -1 : 1;
        for (let fl = 0; fl < Math.floor(h / 3); fl++) for (let wi = 0; wi < 3; wi++) {
          const lit = r() > 0.55;
          const win = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 1.4), lit ? emissive("#ffcf86", 0.0) : std("#1e2a36", 0.15, 0.4)); (win as any).lit = lit;
          win.position.set(-2 + wi * 2, 2.2 + fl * 3, front * 3.01); if (front < 0) win.rotation.y = Math.PI; b.add(win);
          const sill = box(1.1, 0.1, 0.15, std("#cfc4b0", 0.8)); sill.position.set(-2 + wi * 2, 1.45 + fl * 3, front * 3.05); b.add(sill);
        }
        const awn = new THREE.Mesh(new THREE.BoxGeometry(5.5, 0.08, 1.4), std(["#2f5a4a", "#7a2a2a", "#2a3a6a"][k], 0.8)); awn.position.set(0, 3.0, front * 3.6); awn.rotation.x = front * 0.3; b.add(awn);
        const cornice = box(6.6, 0.3, 6.2, std("#d0c4ae", 0.8)); cornice.position.y = h; b.add(cornice);
      }
    }
    // lamp posts
    for (const [x, z] of [[-6.5, -6.5], [6.5, 6.5], [6.5, -6.5]]) {
      S.add(at(cyl(0.07, 0.1, 4.2, std("#20241e", 0.5, 0.4), 10), x, 2.1, z));
      const lampG = new THREE.Mesh(new THREE.SphereGeometry(0.25, 16, 12), emissive("#ffe0a8", 0.0)); lampG.position.set(x, 4.35, z); S.add(lampG); (this.lights.D2 as THREE.Object3D[]).push(lampG);
      const pl = new THREE.PointLight("#ffcc88", 0, 12, 1.4); pl.position.set(x, 4.2, z); S.add(pl); this.lights.D2.push(pl);
    }
    // newspaper stand
    const stand = new THREE.Group(); stand.position.set(-7.5, 0.18, 7.2); stand.rotation.y = Math.PI * 0.75; S.add(stand);
    stand.add(at(rbox(1.6, 1.2, 0.8, std("#2f4a3a", 0.6), 0.05), 0, 0.6, 0));
    for (let i = 0; i < 6; i++) { const p = newspaper(); p.scale.setScalar(0.6); p.rotation.x = -1.2; p.position.set(-0.55 + (i % 3) * 0.55, 1.24, -0.15 + Math.floor(i / 3) * 0.3); stand.add(p); }
    this.paper = newspaper(); S.add(this.paper);
    this.paper2 = newspaper(); S.add(this.paper2);
    // returned crate + flying letters (orders cancelled)
    this.crate = new THREE.Group(); this.crate.position.set(-8.2, 0.18, 8.6); S.add(this.crate);
    this.crate.add(at(rbox(0.9, 0.6, 0.6, new THREE.MeshStandardMaterial({ map: plankTex("#9a7a4e", [1, 1], 41, 5), roughness: 0.85 }), 0.02), 0, 0.3, 0));
    for (let i = 0; i < 2; i++) { const hd = new Hood(); hd.bag.scale.setScalar(0.6); hd.bag.position.set(-0.2 + i * 0.4, 0.55, 0); this.crate.add(hd.bag); }
    this.letters = new THREE.Group(); S.add(this.letters);
    const letterTex = ctex(128, 90, (g, w, h) => { g.fillStyle = "#f2ead6"; g.fillRect(0, 0, w, h); g.strokeStyle = "#b02a22"; g.lineWidth = 9; g.beginPath(); g.moveTo(20, 15); g.lineTo(w - 20, h - 15); g.moveTo(w - 20, 15); g.lineTo(20, h - 15); g.stroke(); g.strokeStyle = "rgba(60,50,40,0.4)"; g.lineWidth = 3; for (let y = 14; y < h; y += 12) { g.beginPath(); g.moveTo(10, y); g.lineTo(w - 10, y); g.stroke(); } });
    for (let i = 0; i < 14; i++) { const l = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 0.2), new THREE.MeshStandardMaterial({ map: letterTex, side: THREE.DoubleSide, roughness: 0.9 })); this.letters.add(l); }
    // vehicles
    this.horseC = horse(); this.carriageC = carriage(); this.car = car1920();
    const team = new THREE.Group(); team.add(this.carriageC.g); this.horseC.g.position.set(3.4, 0, 0); team.add(this.horseC.g); this.oldProps.add(team); (this as any).team = team;
    this.oldProps.add(this.car.g);
    this.signal = tSignal(); this.signal.g.position.set(5.2, 0.18, -5.2); this.oldProps.add(this.signal.g);
    this.tlight = trafficLight(); this.tlight.g.position.set(5.2, 0.18, -5.2); this.modernProps.add(this.tlight.g);
    // modern car silhouette for the ending
    const mcar = new THREE.Group(); mcar.add(at(rbox(4.2, 0.8, 1.8, std("#9a2a2a", 0.25, 0.5), 0.3), 0, 0.65, 0)); mcar.add(at(rbox(2.2, 0.6, 1.6, std("#20262e", 0.1, 0.6), 0.25), -0.3, 1.25, 0));
    for (const x of [-1.3, 1.3]) for (const z of [-0.85, 0.85]) { const w = cyl(0.36, 0.36, 0.25, std("#111", 0.6), 16); w.rotation.x = Math.PI / 2; w.position.set(x, 0.36, z); mcar.add(w); }
    const tl = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.15), emissive("#ff2a1a", 3)); tl.position.set(-2.11, 0.85, 0.6); tl.rotation.y = -Math.PI / 2; mcar.add(tl); const tl2 = tl.clone(); tl2.position.z = -0.6; mcar.add(tl2);
    mcar.position.set(1.6, 0, 4); mcar.rotation.y = Math.PI / 2; this.modernProps.add(mcar);
    S.add(this.oldProps, this.modernProps);
    S.add(this.reader.root, this.driver.root, this.coachman.root, this.morganOld.root);
    const sun = new THREE.DirectionalLight("#fff0d8", 2.6); sun.position.set(14, 22, 10); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
    const sc = sun.shadow.camera as THREE.OrthographicCamera; sc.left = -14; sc.right = 14; sc.top = 14; sc.bottom = -14; sc.near = 1; sc.far = 100;
    sun.target.position.set(0, 0, 0); S.add(sun, sun.target); this.lights.D.push(sun);
    const hemi = new THREE.HemisphereLight("#a8c4ec", "#4a3e32", 0.55); S.add(hemi); this.lights.D.push(hemi);
  }
}
