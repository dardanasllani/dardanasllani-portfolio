// X-ray renderer (lazy chunk: only loaded when WebGL2 is available).
// Pass 1: every mesh adds signed view depth into a float target (front faces subtract,
// back faces add), so each pixel ends up holding how much material a ray crossed.
// Two channels: R = light (organic) material, G = dense (metal) material.
// Pass 2: a full-screen pass turns that into baggage-scanner false colour:
// orange for light, green for mixed, blue for dense, near-black where it piles up,
// with edge enhancement, sensor noise and the lens' magnifying rim.
import * as THREE from 'three';

const REF = 1000; // camera distance to the z = 0 plane

const densityVS = /* glsl */ `
  uniform float uRef;
  varying float vD;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    float sc = length(modelMatrix[0].xyz);
    vD = (-mv.z - uRef) / sc;
    gl_Position = projectionMatrix * mv;
  }
`;

const densityFS = /* glsl */ `
  uniform vec2 uW;
  varying float vD;
  void main() {
    float s = gl_FrontFacing ? -1.0 : 1.0;
    gl_FragColor = vec4(uW * (s * vD), 0.0, 1.0);
  }
`;

const postVS = /* glsl */ `
  void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }
`;

const postFS = /* glsl */ `
  uniform sampler2D tD;
  uniform vec2 uRes;
  uniform vec3 uLens;     // centre x, y (buffer px, bottom origin), radius (buffer px)
  uniform float uMode;    // 0 lens, 1 band
  uniform float uFull;    // 0..1, how far the lens has widened
  uniform float uTime;
  uniform float uDpr;
  uniform vec2 uMu;       // absorption per unit of light / dense material

  float hash(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }

  float od(vec2 uv) {
    vec2 t = max(texture2D(tD, uv).rg, 0.0);
    return dot(t, uMu);
  }

  void main() {
    vec2 p = gl_FragCoord.xy;
    vec2 q = p;
    float d = length(p - uLens.xy) / max(uLens.z, 1.0);
    float rimK = (1.0 - uFull) * (1.0 - step(0.5, uMode));
    // loupe: slight overall magnification, stronger toward the rim
    float mag = 1.0 + rimK * (0.035 + 0.12 * smoothstep(0.62, 1.0, d));
    q = uLens.xy + (p - uLens.xy) / mag;

    vec2 uv = q / uRes;
    vec2 e = vec2(1.25 * uDpr) / uRes;

    // 2x2 taps: the density target is supersampled, this resolves it
    vec2 h = vec2(0.25) / uRes;
    vec2 t0 = (max(texture2D(tD, uv + vec2(-h.x, -h.y)).rg, 0.0) + max(texture2D(tD, uv + vec2(h.x, -h.y)).rg, 0.0)
             + max(texture2D(tD, uv + vec2(-h.x, h.y)).rg, 0.0) + max(texture2D(tD, uv + vec2(h.x, h.y)).rg, 0.0)) * 0.25;
    float o0 = dot(t0, uMu);
    float oa = (od(uv + vec2(e.x, 0.0)) + od(uv - vec2(e.x, 0.0)) + od(uv + vec2(0.0, e.y)) + od(uv - vec2(0.0, e.y))) * 0.25;
    float o = max(o0 + 1.1 * (o0 - oa), 0.0);     // edge enhancement (unsharp)
    float A = 1.0 - exp(-o);                       // absorbed fraction

    float z = (t0.y * uMu.y) / (o0 + 1e-4);        // effective "atomic number": 0 light, 1 dense
    float g = smoothstep(0.22, 0.42, z);
    float b = smoothstep(0.56, 0.78, z);
    vec3 L = mix(mix(vec3(0.99, 0.79, 0.55), vec3(0.70, 0.86, 0.60), g), vec3(0.64, 0.77, 0.96), b);
    vec3 M = mix(mix(vec3(0.94, 0.57, 0.22), vec3(0.37, 0.63, 0.34), g), vec3(0.29, 0.47, 0.82), b);
    vec3 D = mix(mix(vec3(0.58, 0.28, 0.08), vec3(0.12, 0.34, 0.17), g), vec3(0.08, 0.17, 0.45), b);

    vec3 bg = vec3(0.969, 0.977, 0.982);
    vec3 col = mix(bg, L, smoothstep(0.0, 0.26, A));
    col = mix(col, M, smoothstep(0.22, 0.7, A));
    col = mix(col, D, smoothstep(0.66, 0.93, A));
    col = mix(col, vec3(0.035, 0.05, 0.09), smoothstep(0.93, 0.997, A));

    // sensor noise: grain per pixel, a faint line-scan streak per row
    float fr = floor(uTime * 12.0);
    vec2 cell = floor(p / max(uDpr, 1.0));
    float n = hash(cell + fr * vec2(37.1, 17.3)) - 0.5;
    float row = hash(vec2(cell.y, fr * 3.7)) - 0.5;
    col += (n * 0.032 + row * 0.01) * (0.45 + A);

    // glass rim: a little darker right at the edge
    col *= 1.0 - rimK * 0.07 * smoothstep(0.84, 1.0, d);

    gl_FragColor = vec4(col, 1.0);
  }
`;

export type DensityMaterials = { organic: THREE.ShaderMaterial; mixed: THREE.ShaderMaterial; metal: THREE.ShaderMaterial }

export type XrayFrame = {
  scrollY: number
  lens: { x: number; y: number; r: number }
  mode: 'lens' | 'band'
  full: number
  time: number
  /** [x, y, w, h] in CSS px, top-left origin: the only region drawn */
  box: [number, number, number, number]
}

export type Xray = {
  renderer: THREE.WebGLRenderer
  scene: THREE.Scene
  materials: DensityMaterials
  setSize(w: number, h: number, dpr: number): void
  render(f: XrayFrame): void
  dispose(): void
}

export function createXray(canvas: HTMLCanvasElement): Xray | null {
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: false,
      alpha: true,
      depth: false,
      stencil: false,
      powerPreference: 'high-performance',
    });
  } catch {
    return null;
  }
  const ext = renderer.extensions;
  if (!ext.has('EXT_color_buffer_float') && !ext.has('EXT_color_buffer_half_float')) {
    renderer.dispose();
    return null;
  }
  renderer.autoClear = false;
  renderer.setClearColor(0x000000, 0);

  const type = ext.has('EXT_float_blend') ? THREE.FloatType : THREE.HalfFloatType;
  const rt = new THREE.WebGLRenderTarget(4, 4, {
    type,
    format: THREE.RGBAFormat,
    minFilter: THREE.NearestFilter,
    magFilter: THREE.NearestFilter,
    depthBuffer: false,
    generateMipmaps: false,
  });

  const makeMat = (w: [number, number]) => new THREE.ShaderMaterial({
    uniforms: { uW: { value: new THREE.Vector2(w[0], w[1]) }, uRef: { value: REF } },
    vertexShader: densityVS,
    fragmentShader: densityFS,
    side: THREE.DoubleSide,
    depthTest: false,
    depthWrite: false,
    transparent: true,
    blending: THREE.CustomBlending,
    blendEquation: THREE.AddEquation,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneFactor,
    blendEquationAlpha: THREE.AddEquation,
    blendSrcAlpha: THREE.OneFactor,
    blendDstAlpha: THREE.OneFactor,
  });

  const materials: DensityMaterials = {
    organic: makeMat([1, 0]),        // plastics, rubber, paper
    mixed: makeMat([0.85, 0.24]),    // aluminium castings, sheet
    metal: makeMat([0, 1]),          // steel, brass, copper
  };

  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(0, 1, 0, -1, 1, REF * 3);
  camera.position.set(0, 0, REF);

  const postGeo = new THREE.BufferGeometry();
  postGeo.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  const post = new THREE.ShaderMaterial({
    uniforms: {
      tD: { value: rt.texture },
      uRes: { value: new THREE.Vector2(1, 1) },
      uLens: { value: new THREE.Vector3() },
      uMode: { value: 0 },
      uFull: { value: 0 },
      uTime: { value: 0 },
      uDpr: { value: 1 },
      uMu: { value: new THREE.Vector2(2.4, 5.6) },
    },
    vertexShader: postVS,
    fragmentShader: postFS,
    depthTest: false,
    depthWrite: false,
  });
  const postMesh = new THREE.Mesh(postGeo, post);
  postMesh.frustumCulled = false;
  const postScene = new THREE.Scene();
  postScene.add(postMesh);
  const postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

  let W = 1, H = 1, DPR = 1, SS = 1;

  function setSize(w: number, h: number, dpr: number) {
    W = w; H = h; DPR = dpr;
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
    const bw = Math.max(1, Math.floor(w * dpr));
    const bh = Math.max(1, Math.floor(h * dpr));
    SS = dpr < 1.5 ? 2 : 1;            // supersample the density pass on 1x screens
    rt.setSize(bw * SS, bh * SS);
    camera.left = 0; camera.right = w; camera.top = 0; camera.bottom = -h;
    camera.updateProjectionMatrix();
    post.uniforms.uRes.value.set(bw, bh);
    post.uniforms.uDpr.value = dpr;
  }

  function render({ scrollY, lens, mode, full, time, box }: XrayFrame) {
    camera.position.y = -scrollY;
    camera.updateMatrixWorld();

    const x = Math.max(0, Math.floor(box[0]));
    const y = Math.max(0, Math.floor(box[1]));
    const x2 = Math.min(W, Math.ceil(box[0] + box[2]));
    const y2 = Math.min(H, Math.ceil(box[1] + box[3]));
    const bw = Math.max(0, x2 - x), bh = Math.max(0, y2 - y);
    if (bw === 0 || bh === 0) { renderer.setScissorTest(false); renderer.setRenderTarget(null); renderer.clear(); return; }

    const k = DPR * SS;
    rt.scissor.set(Math.floor(x * k), Math.floor((H - y2) * k), Math.ceil(bw * k), Math.ceil(bh * k));
    rt.scissorTest = true;
    renderer.setRenderTarget(rt);
    renderer.clear();
    renderer.render(scene, camera);

    const u = post.uniforms;
    u.uLens.value.set(lens.x * DPR, (H - lens.y) * DPR, lens.r * DPR);
    u.uMode.value = mode === 'band' ? 1 : 0;
    u.uFull.value = full;
    u.uTime.value = time;

    renderer.setRenderTarget(null);
    renderer.setScissorTest(false);
    renderer.clear();
    renderer.setScissor(x, H - y2, bw, bh);
    renderer.setScissorTest(true);
    renderer.render(postScene, postCam);
  }

  function dispose() {
    rt.dispose();
    postGeo.dispose();
    post.dispose();
    Object.values(materials).forEach((m) => m.dispose());
    scene.traverse((o) => { if (o instanceof THREE.Mesh) o.geometry.dispose(); });
    renderer.dispose();
  }

  return { renderer, scene, materials, setSize, render, dispose };
}
