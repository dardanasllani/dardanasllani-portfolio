// X-ray renderer (lazy chunk: only loaded when WebGL2 is available).
// Pass 1: every mesh adds signed view depth into a float target (front faces subtract,
// back faces add), so each pixel ends up holding how much material a ray crossed.
// Two channels: R = light (organic) material, G = dense (metal) material.
// Pass 2: a full-screen pass turns that into baggage-scanner false colour:
// orange for light, green for mixed, blue for dense, near-black where it piles up,
// with edge enhancement, sensor noise and the lens' magnifying rim.
import {
  AddEquation,
  BufferGeometry,
  CustomBlending,
  DoubleSide,
  Float32BufferAttribute,
  FloatType,
  HalfFloatType,
  Mesh,
  NearestFilter,
  OneFactor,
  OrthographicCamera,
  RGBAFormat,
  Scene,
  ShaderMaterial,
  Vector2,
  Vector3,
  WebGLRenderTarget,
  WebGLRenderer,
} from 'three';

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

// a flat image that writes density straight from a map (the portrait). The map
// is two grey halves: on top how dark the photo was (with local contrast), below
// the cut-out mask. Darkness sets how much material and what kind: skin reads
// as light material (orange), hair and beard as mixed (green), the dark shirt as
// dense (blue). The mask only thins it, so the soft edges keep their colour.
const imageVS = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const imageFS = /* glsl */ `
  uniform sampler2D tP;
  uniform float uK;       // material per unit of darkness
  uniform vec2 uMu;       // the post pass's absorption per light / dense unit
  varying vec2 vUv;
  void main() {
    float d = texture2D(tP, vec2(vUv.x, 0.5 + 0.5 * vUv.y)).r;
    // the mask's top edge meets the density half: filtering there must not
    // leak a line along the top of the image
    float m = texture2D(tP, vec2(vUv.x, 0.5 * vUv.y)).r * (1.0 - smoothstep(0.96, 0.99, vUv.y));
    float o = uK * pow(d, 0.9) * m;                          // total optical depth
    float z = mix(0.08, 0.85, smoothstep(0.35, 0.92, d));    // share that is dense
    gl_FragColor = vec4(o * (1.0 - z) / uMu.x, o * z / uMu.y, 0.0, 1.0);
  }
`;

const postVS = /* glsl */ `
  void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }
`;

const postFS = /* glsl */ `
  uniform sampler2D tD;
  uniform vec2 uRes;
  uniform vec3 uLens;     // centre x, y (buffer px, bottom origin), radius (buffer px)
  uniform float uRim;     // 0..1, how much loupe and glass rim (0 in a full scan and on phones)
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
    float rimK = uRim;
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

export type DensityMaterials = { organic: ShaderMaterial; mixed: ShaderMaterial; metal: ShaderMaterial; image: ShaderMaterial }

type XrayFrame = {
  scrollY: number
  lens: { x: number; y: number; r: number }
  /** 1 for the desktop lens's loupe and glass rim, fading to 0 in a full scan; 0 on phones */
  rim: number
  time: number
  /** [x, y, w, h] in CSS px, top-left origin: the only region drawn */
  box: [number, number, number, number]
}

type Xray = {
  scene: Scene
  materials: DensityMaterials
  setSize(w: number, h: number, dpr: number): void
  render(f: XrayFrame): void
  clear(): void
  dispose(): void
}

export function createXray(canvas: HTMLCanvasElement): Xray | null {
  let renderer: WebGLRenderer;
  try {
    renderer = new WebGLRenderer({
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

  const type = ext.has('EXT_float_blend') ? FloatType : HalfFloatType;
  const rt = new WebGLRenderTarget(4, 4, {
    type,
    format: RGBAFormat,
    minFilter: NearestFilter,
    magFilter: NearestFilter,
    depthBuffer: false,
    generateMipmaps: false,
  });

  const additive = {
    depthTest: false,
    depthWrite: false,
    transparent: true,
    blending: CustomBlending,
    blendEquation: AddEquation,
    blendSrc: OneFactor,
    blendDst: OneFactor,
    blendEquationAlpha: AddEquation,
    blendSrcAlpha: OneFactor,
    blendDstAlpha: OneFactor,
  } as const;
  const makeMat = (w: [number, number]) => new ShaderMaterial({
    uniforms: { uW: { value: new Vector2(w[0], w[1]) }, uRef: { value: REF } },
    vertexShader: densityVS,
    fragmentShader: densityFS,
    side: DoubleSide,
    ...additive,
  });

  const MU = new Vector2(2.4, 5.6);   // absorption per unit of light / dense material
  const materials: DensityMaterials = {
    organic: makeMat([1, 0]),        // plastics, rubber, paper
    mixed: makeMat([0.85, 0.24]),    // aluminium castings, sheet
    metal: makeMat([0, 1]),          // steel, brass, copper
    image: new ShaderMaterial({
      uniforms: { tP: { value: null }, uK: { value: 1.6 }, uMu: { value: MU } },
      vertexShader: imageVS,
      fragmentShader: imageFS,
      ...additive,
    }),
  };

  const scene = new Scene();
  const camera = new OrthographicCamera(0, 1, 0, -1, 1, REF * 3);
  camera.position.set(0, 0, REF);

  const postGeo = new BufferGeometry();
  postGeo.setAttribute('position', new Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  const post = new ShaderMaterial({
    uniforms: {
      tD: { value: rt.texture },
      uRes: { value: new Vector2(1, 1) },
      uLens: { value: new Vector3() },
      uRim: { value: 1 },
      uTime: { value: 0 },
      uDpr: { value: 1 },
      uMu: { value: MU },
    },
    vertexShader: postVS,
    fragmentShader: postFS,
    depthTest: false,
    depthWrite: false,
  });
  const postMesh = new Mesh(postGeo, post);
  postMesh.frustumCulled = false;
  const postScene = new Scene();
  postScene.add(postMesh);
  const postCam = new OrthographicCamera(-1, 1, 1, -1, 0, 1);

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

  function render({ scrollY, lens, rim, time, box }: XrayFrame) {
    camera.position.y = -scrollY;
    camera.updateMatrixWorld();

    const x = Math.max(0, Math.floor(box[0]));
    const y = Math.max(0, Math.floor(box[1]));
    const x2 = Math.min(W, Math.ceil(box[0] + box[2]));
    const y2 = Math.min(H, Math.ceil(box[1] + box[3]));
    const bw = Math.max(0, x2 - x), bh = Math.max(0, y2 - y);
    if (bw === 0 || bh === 0) { clear(); return; }

    const k = DPR * SS;
    rt.scissor.set(Math.floor(x * k), Math.floor((H - y2) * k), Math.ceil(bw * k), Math.ceil(bh * k));
    rt.scissorTest = true;
    renderer.setRenderTarget(rt);
    renderer.clear();
    renderer.render(scene, camera);

    const u = post.uniforms;
    u.uLens.value.set(lens.x * DPR, (H - lens.y) * DPR, lens.r * DPR);
    u.uRim.value = rim;
    u.uTime.value = time;

    // no full clear first: the canvas does not preserve its drawing buffer, so
    // the browser hands back a cleared one each frame, and the pass below
    // paints every pixel of the box
    renderer.setRenderTarget(null);
    renderer.setScissor(x, H - y2, bw, bh);
    renderer.setScissorTest(true);
    renderer.render(postScene, postCam);
  }

  // leave the canvas transparent
  function clear() {
    renderer.setScissorTest(false);
    renderer.setRenderTarget(null);
    renderer.clear();
  }

  function dispose() {
    rt.dispose();
    postGeo.dispose();
    post.dispose();
    Object.values(materials).forEach((m) => m.dispose());
    // geometries, and the image materials' maps (the logos have their own copies)
    scene.traverse((o) => {
      if (!(o instanceof Mesh)) return;
      o.geometry.dispose();
      const m = o.material as ShaderMaterial;
      if (m.uniforms?.tP) { m.uniforms.tP.value?.dispose(); m.dispose(); }
    });
    renderer.dispose();
  }

  return { scene, materials, setSize, render, clear, dispose };
}
