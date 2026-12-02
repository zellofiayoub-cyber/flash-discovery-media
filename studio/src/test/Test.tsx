import React, { useMemo } from "react";
import * as THREE from "three";
import { AbsoluteFill, useCurrentFrame, getInputProps } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useThree, useFrame } from "@react-three/fiber";
import { EffectComposer, RenderPass, EffectPass, BloomEffect, ToneMappingEffect, ToneMappingMode, BrightnessContrastEffect, HueSaturationEffect, VignetteEffect } from "postprocessing";
import { Char3D } from "../videos/morgan/char3d";
import { InkPass } from "../videos/morgan/ink";
import { envMap } from "../videos/morgan/postfx";
import { stripeTex, std } from "../videos/morgan/lib";

const Inner: React.FC = () => {
  const f = useCurrentFrame();
  const { camera, scene, gl } = useThree();
  const world = useMemo(() => {
    const g = new THREE.Group();
    scene.environment = envMap(gl, "#3e5f8a", "#c9b79a", "#3a2f28");
    (scene as any).environmentIntensity = 0.75;
    scene.background = new THREE.Color("#2a2730");
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(20, 20), std("#6b5a48", 0.8)); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; g.add(floor);
    const sun = new THREE.DirectionalLight("#ffd9b0", 2.2); sun.position.set(3, 5, 4); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
    const sc = sun.shadow.camera as THREE.OrthographicCamera; sc.left = -3; sc.right = 3; sc.top = 3; sc.bottom = -3; g.add(sun);
    g.add(new THREE.HemisphereLight("#9db8e0", "#3a2a20", 0.35));
    const a = new Char3D({ skin: "#7a4a30", shirtMap: stripeTex(), moustache: true, hair: "#1a1210", hairStyle: "crew" });
    const b = new Char3D({ skin: "#f0c8a2", shirt: "#e9e4d6", vest: "#3d4a63", hair: "#6b3f22", hat: { color: "#2b2a33", band: "#7a2b2b" } });
    const c = new Char3D({ skin: "#c99572", helmet: "#2b2b2b", shirt: "#26324a", pants: "#26324a", noTie: true });
    a.root.name = "a"; g.add(a.root, b.root, c.root);
    (g as any).chars = [a, b, c];
    return g;
  }, [scene, gl]);
  const fx = useMemo(() => ({ ink: new InkPass(scene, camera as THREE.PerspectiveCamera), bloom: new BloomEffect({ luminanceThreshold: 1, intensity: 0.5, mipmapBlur: true }), tone: new ToneMappingEffect({ mode: ToneMappingMode.NEUTRAL }), bc: new BrightnessContrastEffect({ brightness: -0.03, contrast: 0.14 }), hs: new HueSaturationEffect({ saturation: 0.1 }), vig: new VignetteEffect({ offset: 0.22, darkness: 0.62 }) }), [scene, camera]);
  const [a, b, c] = (world as any).chars as Char3D[];
  const exprs = ["neutral", "smile", "shock", "nervous", "stern", "grit", "relief", "curious", "goo"] as const;
  const e = exprs[Math.floor(f / 10) % exprs.length];
  a.pose({ x: 0, z: 0, expr: e, handR: [0.3, 1.2, 0.25], headYaw: 0.2 });
  b.pose({ x: -0.8, z: -0.3, yaw: 0.4, expr: "smile", walk: f / 30 });
  c.pose({ x: 0.8, z: -0.2, yaw: -0.4, expr: "stern" });
  const cam = camera as THREE.PerspectiveCamera;
  cam.fov = 40; cam.position.set(0.3, 1.25, 3.6); cam.lookAt(0, 0.95, 0); cam.updateProjectionMatrix();
  const comp = useMemo(() => {
    const c = new EffectComposer(gl, { multisampling: 4, frameBufferType: THREE.HalfFloatType });
    c.addPass(new RenderPass(scene, camera));
    c.addPass(fx.ink);
    c.addPass(new EffectPass(camera, fx.bloom, fx.tone, fx.bc, fx.hs, fx.vig));
    return c;
  }, [gl, scene, camera, fx]);
  useFrame(() => { comp.setSize(gl.domElement.width, gl.domElement.height, false); comp.render(); }, 1);
  return <primitive object={world} dispose={null} />;
};
export const Test: React.FC = () => (
  <AbsoluteFill style={{ background: "#111" }}>
    <ThreeCanvas width={1080} height={1920} shadows gl={{ antialias: false, stencil: false }} camera={{ fov: 40, near: 0.05, far: 500 }}>
      <Inner />
    </ThreeCanvas>
  </AbsoluteFill>
);
