// "The Man Who Walked Into the Smoke" - composition. One World per canvas, posed per frame from story.ts.
// Post (own postprocessing composer, rendered in useFrame priority 1):
//   render -> ink -> lens pre -> lens main -> camera motion blur -> bloom + NEUTRAL tone map + grade + contrast/sat + vignette
import React, { useMemo } from "react";
import * as THREE from "three";
import { AbsoluteFill, useCurrentFrame, getInputProps } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useThree, useFrame } from "@react-three/fiber";
import { EffectComposer, RenderPass, EffectPass, BloomEffect, ToneMappingEffect, ToneMappingMode, BrightnessContrastEffect, HueSaturationEffect, VignetteEffect, BlendFunction } from "postprocessing";
import { World, SET_X, SetId } from "./world";
import { InkPass, noInkFallback, NOINK } from "./ink";
import { LensBlur } from "./lensblur";
import { GradeEffect, GRADES, gradeFor } from "./grade";
import { CamMotionBlur, envMap } from "./postfx";
import { SHOTS, TOTAL, FLASH_AT, XFADE, shotA, shotB, shotIndexAt, camFor, Light, FPS } from "./story";

export const MORGAN_FRAMES = TOTAL;

type LookDef = { top: string; hor: string; gnd: string; fog: string; near: number; far: number; env: number; exposure: number };
const LOOKS: Record<Light, LookDef> = {
  night: { top: "#070c1c", hor: "#22304e", gnd: "#06080c", fog: "#141e34", near: 40, far: 420, env: 0.7, exposure: 1.45 },
  tunnel: { top: "#2a1c12", hor: "#2a1c12", gnd: "#0a0706", fog: "#2a1e16", near: 6, far: 40, env: 0.55, exposure: 1.5 },
  golden: { top: "#6f8fc8", hor: "#ffc98a", gnd: "#4a3a22", fog: "#f0c08a", near: 30, far: 220, env: 0.85, exposure: 1.0 },
  day: { top: "#3e7fd2", hor: "#b8d0ec", gnd: "#4a4036", fog: "#b8d0ec", near: 35, far: 260, env: 0.8, exposure: 1.0 },
  dusk: { top: "#1c2048", hor: "#d07a62", gnd: "#1a1418", fog: "#5a4a5e", near: 25, far: 200, env: 0.75, exposure: 1.35 },
};

const skyMat = new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, fog: false,
  uniforms: { top: { value: new THREE.Color() }, hor: { value: new THREE.Color() }, gnd: { value: new THREE.Color() } },
  vertexShader: `varying vec3 vD; void main(){ vD = normalize(position); vec4 p = projectionMatrix*modelViewMatrix*vec4(position,1.0); gl_Position = p.xyww; }`,
  fragmentShader: `uniform vec3 top,hor,gnd; varying vec3 vD; void main(){ float y=vD.y; vec3 c = y>0.0 ? mix(hor,top,pow(clamp(y,0.0,1.0),0.55)) : mix(hor,gnd,pow(clamp(-y,0.0,1.0),0.35)); gl_FragColor=vec4(c,1.0); }`,
});

const toggles = () => ({ ink: true, lens: true, mb: true, ...((getInputProps() as { post?: Record<string, boolean> }).post ?? {}) });

const Inner: React.FC<{ idx: number }> = ({ idx }) => {
  const f = useCurrentFrame();
  const { camera, scene, gl } = useThree();
  const on = useMemo(toggles, []);
  const W = useMemo(() => new World(), []);
  const sky = useMemo(() => { const m = new THREE.Mesh(new THREE.SphereGeometry(900, 32, 16), skyMat.clone()); m.layers.set(NOINK); m.renderOrder = -10; m.frustumCulled = false; return m; }, []);
  const envs = useMemo(() => {
    const o: Partial<Record<Light, THREE.Texture>> = {};
    for (const k of Object.keys(LOOKS) as Light[]) { const L = LOOKS[k]; o[k] = envMap(gl, L.top, L.hor, L.gnd, k === "golden" ? "#ffcf9e" : k === "tunnel" ? "#ff9a48" : "#c8d8ff"); }
    return o as Record<Light, THREE.Texture>;
  }, [gl]);
  const prevCam = useMemo(() => new THREE.PerspectiveCamera(), []);
  const fx = useMemo(() => {
    const cam = camera as THREE.PerspectiveCamera;
    const ink = new InkPass(scene, cam);
    const lens = new LensBlur({ maxCoC: 24, nearScale: 1.2 });
    const mb = new CamMotionBlur();
    const bloom = new BloomEffect({ blendFunction: BlendFunction.ADD, intensity: 0.55, luminanceThreshold: 1.0, luminanceSmoothing: 0.2, mipmapBlur: true, levels: 6, radius: 0.6 });
    const tone = new ToneMappingEffect({ mode: ToneMappingMode.NEUTRAL });
    const grade = new GradeEffect(GRADES.day, 1);
    const bc = new BrightnessContrastEffect({ brightness: -0.03, contrast: 0.14 });
    const hs = new HueSaturationEffect({ saturation: 0.04 });
    const vig = new VignetteEffect({ offset: 0.22, darkness: 0.62 });
    const comp = new EffectComposer(gl, { multisampling: 4, frameBufferType: THREE.HalfFloatType });
    comp.addPass(new RenderPass(scene, cam));
    if (on.ink) comp.addPass(ink);
    if (on.lens) { comp.addPass(new EffectPass(cam, lens.pre)); comp.addPass(new EffectPass(cam, lens.main)); }
    if (on.mb) comp.addPass(new EffectPass(cam, mb));
    comp.addPass(new EffectPass(cam, bloom, tone, grade, bc, hs, vig));
    return { comp, ink, lens, mb, grade };
  }, [camera, scene, gl, on]);
  useFrame(() => { const c = gl.domElement; fx.comp.setSize(c.width / gl.getPixelRatio(), c.height / gl.getPixelRatio(), false); fx.comp.render(); }, 1);

  // ---------- pose the world for this frame ----------
  const s = SHOTS[idx];
  const L = LOOKS[s.light];
  for (const k of Object.keys(W.sets) as SetId[]) W.sets[k].visible = k === s.set;
  // reset per-shot state
  for (const c of [W.morganPJ, W.frank, W.morganSuit, W.morganOld, W.actor, W.reader, W.driver, W.coachman, W.diagramMan, ...W.firemen, ...W.workers, ...W.fairCrowd, ...W.buyers, ...W.rescued]) { c.root.visible = false; c.root.position.y = 0; }
  W.suitHood.bag.visible = false; W.suitHood.tubes.visible = false; W.carryLight.intensity = 0;
  W.morganPJHood.bag.visible = true; W.morganPJHood.tubes.visible = true; W.morganPJHood.bag.position.y = 0; W.morganPJHood.bag.rotation.x = 0;
  W.airDots.visible = s.id >= 21 && s.id <= 23; W.paper.visible = false; W.paper2.visible = false; W.letters.visible = false;
  W.explosion.intensity = 0; (W.blast.material as THREE.MeshBasicMaterial).opacity = 0;
  const modern = s.light === "dusk";
  W.modernProps.visible = modern; W.oldProps.visible = !modern;
  for (const o of W.lights.D) (o as THREE.Light).visible = !modern;
  for (const o of W.lights.D2) { if ((o as THREE.PointLight).isPointLight) (o as THREE.PointLight).intensity = modern ? 18 : 0; else ((o as THREE.Mesh).material as THREE.MeshStandardMaterial).emissiveIntensity = modern ? 4 : 0; }
  W.sets.D.traverse((o) => { const m = o as THREE.Mesh; if ((m as any).lit) (m.material as THREE.MeshStandardMaterial).emissiveIntensity = modern ? 2.2 : 0; });
  if (s.set === "D" && !modern) { const team = (W as any).team as THREE.Group; team.position.set(-1, 0, -30); W.car.g.position.set(-30, 0, 0.9); }
  W.sets[s.set].add(W.morganPJ.root, W.frank.root); // the brothers appear in sets A and B
  s.stage(W, f - shotA(s), f);
  // look
  const sm = sky.material as THREE.ShaderMaterial;
  sm.uniforms.top.value.set(L.top); sm.uniforms.hor.value.set(L.hor); sm.uniforms.gnd.value.set(L.gnd);
  scene.fog = new THREE.Fog(L.fog, L.near, L.far);
  scene.environment = envs[s.light]; (scene as any).environmentIntensity = L.env;
  scene.background = null;
  gl.toneMappingExposure = L.exposure;
  gradeFor(fx.grade, s.light === "golden" || s.light === "dusk" ? "golden" : "day");
  // camera
  const cam = camera as THREE.PerspectiveCamera;
  const c = camFor(idx, f, true);
  cam.position.set(...c.pos); cam.up.set(0, 1, 0); cam.lookAt(...c.look); cam.rotateZ(c.roll); cam.fov = c.fov; cam.near = 0.05; cam.far = 1500; cam.updateProjectionMatrix();
  sky.position.copy(cam.position);
  // motion blur: camera base (no kicks) at f-1 vs f, only inside the same shot and not while tracking a subject
  const cb = camFor(idx, f, false), pb = camFor(idx, f - 1, false);
  const curB = cam.clone(); curB.position.set(...cb.pos); curB.lookAt(...cb.look); curB.rotateZ(cb.roll); curB.fov = cb.fov; curB.updateProjectionMatrix();
  prevCam.copy(curB); prevCam.position.set(...pb.pos); prevCam.up.set(0, 1, 0); prevCam.lookAt(...pb.look); prevCam.rotateZ(pb.roll); prevCam.fov = pb.fov; prevCam.updateProjectionMatrix();
  fx.mb.setCams(curB, prevCam, f - 1 >= shotA(s) && !c.track);
  // lens
  const fwd = new THREE.Vector3(); cam.getWorldDirection(fwd);
  const fp = s.focus ? new THREE.Vector3(s.focus[0] + SET_X[s.set], s.focus[1], s.focus[2]) : new THREE.Vector3(...c.look);
  fx.lens.focus = Math.max(0.2, fp.sub(cam.position).dot(fwd));
  fx.lens.cInf = s.dof ?? 0;
  noInkFallback(W.root);
  return (<>
    <primitive object={W.root} dispose={null} />
    <primitive object={sky} dispose={null} />
  </>);
};

const dprOverride = () => (getInputProps() as { post?: { dpr?: number } }).post?.dpr;
const View: React.FC<{ idx: number; alpha: number }> = ({ idx, alpha }) => (
  <AbsoluteFill style={{ opacity: alpha }}>
    <ThreeCanvas width={1080} height={1920} {...(dprOverride() ? { dpr: dprOverride() } : {})} shadows gl={{ antialias: false, stencil: false, powerPreference: "high-performance" }} camera={{ fov: 40, near: 0.05, far: 1500 }}>
      <Inner idx={idx} />
    </ThreeCanvas>
  </AbsoluteFill>
);

const layersAt = (f: number): { idx: number; alpha: number }[] => {
  const i = shotIndexAt(f);
  for (let j = 1; j < SHOTS.length; j++) {
    const x = XFADE[SHOTS[j].id]; if (!x) continue;
    const a = shotA(SHOTS[j]);
    if (f >= a - x / 2 && f < a + x / 2) return [{ idx: j - 1, alpha: 1 }, { idx: j, alpha: (f - (a - x / 2) + 1) / (x + 1) }];
  }
  return [{ idx: i, alpha: 1 }];
};

export const MorganShort: React.FC = () => {
  const f = useCurrentFrame();
  const flash = f >= FLASH_AT && f < FLASH_AT + 4 ? [1, 0.75, 0.45, 0.2][f - FLASH_AT] : 0;
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      {layersAt(f).map((l, k) => <View key={k ? "over" : "base"} idx={l.idx} alpha={l.alpha} />)}
      {flash > 0 && <AbsoluteFill style={{ background: "#ffffff", opacity: flash }} />}
    </AbsoluteFill>
  );
};
