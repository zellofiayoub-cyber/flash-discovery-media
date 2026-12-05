// Look v2 post: camera motion blur (depth reprojection), environment map for PBR.
import * as THREE from "three";
import { Effect, EffectAttribute, BlendFunction } from "postprocessing";

const mbFrag = /* glsl */ `
uniform mat4 prevViewProj;
uniform mat4 invViewProj;
uniform float strength;   // shutter fraction
uniform float clampUv;
uniform float enabled;
void mainImage(const in vec4 inputColor, const in vec2 uv, const in float depth, out vec4 outputColor) {
  if (enabled < 0.5) { outputColor = inputColor; return; }
  vec4 ndc = vec4(uv * 2.0 - 1.0, depth * 2.0 - 1.0, 1.0);
  vec4 wp = invViewProj * ndc; wp /= wp.w;
  vec4 pp = prevViewProj * wp; pp /= pp.w;
  vec2 puv = pp.xy * 0.5 + 0.5;
  vec2 vel = (uv - puv) * strength;
  float L = length(vel);
  if (L > clampUv) vel *= clampUv / L;
  if (length(vel * resolution) < 0.6) { outputColor = inputColor; return; }
  vec4 acc = vec4(0.0);
  const int N = 15;
  for (int i = 0; i < N; i++) {
    float t = float(i) / float(N - 1) - 0.5;
    acc += texture2D(inputBuffer, clamp(uv + vel * t, 0.001, 0.999));
  }
  outputColor = acc / float(N);
}`;

export class CamMotionBlur extends Effect {
  constructor() {
    super("CamMotionBlur", mbFrag, {
      blendFunction: BlendFunction.NORMAL,
      attributes: EffectAttribute.DEPTH,
      uniforms: new Map<string, THREE.Uniform>([
        ["prevViewProj", new THREE.Uniform(new THREE.Matrix4())],
        ["invViewProj", new THREE.Uniform(new THREE.Matrix4())],
        ["strength", new THREE.Uniform(0.3)],
        ["clampUv", new THREE.Uniform(0.07)],
        ["enabled", new THREE.Uniform(1)],
      ]),
    });
  }
  /** set from the camera pose at f (current) and f-1 (previous, without impact kicks) */
  setCams(cur: THREE.PerspectiveCamera, prev: THREE.PerspectiveCamera, on: boolean) {
    cur.updateMatrixWorld(); prev.updateMatrixWorld();
    const vp = new THREE.Matrix4().multiplyMatrices(cur.projectionMatrix, cur.matrixWorldInverse);
    this.uniforms.get("invViewProj")!.value.copy(vp).invert();
    this.uniforms.get("prevViewProj")!.value.multiplyMatrices(prev.projectionMatrix, prev.matrixWorldInverse);
    this.uniforms.get("enabled")!.value = on ? 1 : 0;
  }
}

/** gradient sky dome with a warm spot, baked to a PMREM env map */
export function envMap(renderer: THREE.WebGLRenderer, top: string, horizon: string, ground: string, spot = "#ffd9a8", spotDir: THREE.Vector3 = new THREE.Vector3(0.3, 0.6, 0.5)) {
  const scene = new THREE.Scene();
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    uniforms: { top: { value: new THREE.Color(top) }, hor: { value: new THREE.Color(horizon) }, gnd: { value: new THREE.Color(ground) }, spot: { value: new THREE.Color(spot) }, dir: { value: spotDir.clone().normalize() } },
    vertexShader: `varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0);} `,
    fragmentShader: `uniform vec3 top,hor,gnd,spot,dir; varying vec3 vD; void main(){ float y=vD.y; vec3 c = y>0.0 ? mix(hor,top,pow(y,0.6)) : mix(hor,gnd,pow(-y,0.4)); c += spot*pow(max(dot(vD,dir),0.0),24.0)*3.0; gl_FragColor=vec4(c,1.0);} `,
  });
  scene.add(new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), mat));
  const pm = new THREE.PMREMGenerator(renderer);
  const rt = pm.fromScene(scene, 0.02);
  pm.dispose();
  return rt.texture;
}
