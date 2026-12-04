// Procedural machinery, one machine (or a small set) per section, each one
// matched to what that section says. Built from closed solids only, so the
// density pass can measure real thickness. Units are local; the engine scales them.
import {
  Box3,
  BoxGeometry,
  BufferGeometry,
  CatmullRomCurve3,
  Curve,
  CylinderGeometry,
  Euler,
  ExtrudeGeometry,
  Float32BufferAttribute,
  Group,
  LatheGeometry,
  Material,
  Mesh,
  Object3D,
  Path,
  PlaneGeometry,
  Scene,
  ShaderMaterial,
  Shape,
  SphereGeometry,
  TextureLoader,
  TorusGeometry,
  TubeGeometry,
  Vector2 as V2,
  Vector3 as V3,
} from 'three';
import type { StackGroup } from '@/lib/types';
import type { DensityMaterials } from './xray';

const TAU = Math.PI * 2;
let MAT: DensityMaterials;

type P2 = [number, number];
type Machine = { root: Group; update(t: number): void };
type HoleOpts = { bore?: number; hex?: number; holes?: number[]; windows?: number[]; saw?: boolean; x?: number; y?: number; z?: number };

/* ------------------------------------------------------------------ */
/* geometry helpers                                                     */
/* ------------------------------------------------------------------ */

// make every closed mesh wind outward (signed volume > 0), so front faces
// really are the faces a ray enters through
function orient<G extends BufferGeometry>(g: G): G {
  const pos = g.attributes.position;
  const idx = g.index;
  const n = idx ? idx.count : pos.count;
  const a = new V3(), b = new V3(), c = new V3();
  let vol = 0;
  for (let i = 0; i < n; i += 3) {
    const i0 = idx ? idx.getX(i) : i;
    const i1 = idx ? idx.getX(i + 1) : i + 1;
    const i2 = idx ? idx.getX(i + 2) : i + 2;
    a.fromBufferAttribute(pos, i0);
    b.fromBufferAttribute(pos, i1);
    c.fromBufferAttribute(pos, i2);
    vol += a.dot(b.cross(c));
  }
  if (vol < 0) {
    if (idx) {
      const arr = idx.array as Uint16Array | Uint32Array;
      for (let i = 0; i < arr.length; i += 3) { const t = arr[i + 1]; arr[i + 1] = arr[i + 2]; arr[i + 2] = t; }
      idx.needsUpdate = true;
    } else {
      const arr = pos.array as Float32Array;
      for (let i = 0; i < arr.length; i += 9) {
        for (let k = 0; k < 3; k++) { const t = arr[i + 3 + k]; arr[i + 3 + k] = arr[i + 6 + k]; arr[i + 6 + k] = t; }
      }
      pos.needsUpdate = true;
    }
  }
  g.computeBoundingSphere();
  return g;
}

const box = (w: number, h: number, d: number) => orient(new BoxGeometry(w, h, d));
const cyl = (r: number, L: number, seg = 22, r2 = r) => orient(new CylinderGeometry(r2, r, L, seg));
const sphere = (r: number) => orient(new SphereGeometry(r, 20, 14));
const torus = (R: number, r: number, seg = 44) => orient(new TorusGeometry(R, r, 10, seg));
const Zx = <G extends BufferGeometry>(g: G): G => { g.rotateX(Math.PI / 2); g.computeBoundingSphere(); return g; };   // y axis -> z axis
const Xx = <G extends BufferGeometry>(g: G): G => { g.rotateZ(-Math.PI / 2); g.computeBoundingSphere(); return g; };  // y axis -> x axis

function pipe(rO: number, rI: number, L: number, seg = 34) {
  const pts = [new V2(rI, -L / 2), new V2(rO, -L / 2), new V2(rO, L / 2), new V2(rI, L / 2), new V2(rI, -L / 2)];
  return orient(new LatheGeometry(pts, seg));
}

function lathe(profile: P2[], seg = 34) {
  const pts = profile.map(([x, y]) => new V2(x, y));
  pts.push(pts[0].clone());
  return orient(new LatheGeometry(pts, seg));
}

function ext(shape: Shape, depth: number, curveSegments = 14) {
  const g = new ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments });
  g.translate(0, 0, -depth / 2);
  return orient(g);
}

function circlePath(x: number, y: number, r: number) {
  const p = new Path();
  p.absarc(x, y, r, 0, TAU, true);
  return p;
}

function addHoles(s: Shape, o: HoleOpts = {}) {
  if (o.bore) s.holes.push(circlePath(0, 0, o.bore));
  if (o.hex) {
    const p = new Path();
    for (let i = 0; i <= 6; i++) {
      const a = i / 6 * TAU + Math.PI / 6;
      if (i === 0) p.moveTo(Math.cos(a) * o.hex, Math.sin(a) * o.hex); else p.lineTo(Math.cos(a) * o.hex, Math.sin(a) * o.hex);
    }
    s.holes.push(p);
  }
  if (o.holes) {
    const [n, R, h, off = 0] = o.holes;
    for (let i = 0; i < n; i++) { const a = off + i / n * TAU; s.holes.push(circlePath(Math.cos(a) * R, Math.sin(a) * R, h)); }
  }
  if (o.windows) {
    const [n, r1, r2, w] = o.windows;
    for (let i = 0; i < n; i++) {
      const base = i / n * TAU, next = (i + 1) / n * TAU;
      const ai0 = base + (w / 2) / r1, ai1 = next - (w / 2) / r1;
      const ao0 = base + (w / 2) / r2, ao1 = next - (w / 2) / r2;
      const p = new Path();
      p.moveTo(Math.cos(ao0) * r2, Math.sin(ao0) * r2);
      p.absarc(0, 0, r2, ao0, ao1, false);
      p.lineTo(Math.cos(ai1) * r1, Math.sin(ai1) * r1);
      p.absarc(0, 0, r1, ai1, ai0, true);
      p.closePath();
      s.holes.push(p);
    }
  }
  return s;
}

function gearShape(N: number, m: number, o: HoleOpts = {}) {
  const rp = m * N / 2, ra = rp + m, rr = rp - 1.25 * m, step = TAU / N;
  const pts: V2[] = [];
  const P = (r: number, a: number) => new V2(Math.cos(a) * r, Math.sin(a) * r);
  for (let k = 0; k < N; k++) {
    const c = k * step;
    if (o.saw) {
      pts.push(P(rr, c - step * 0.5), P(rr * 1.0, c - step * 0.34), P(ra, c + step * 0.2), P(ra * 0.97, c + step * 0.28), P(rr, c + step * 0.3));
    } else {
      pts.push(P(rr, c - step * 0.5), P(rr, c - step * 0.3), P(rp - 0.2 * m, c - step * 0.22), P(ra, c - step * 0.12), P(ra, c + step * 0.12), P(rp - 0.2 * m, c + step * 0.22), P(rr, c + step * 0.3));
    }
  }
  return addHoles(new Shape(pts), o);
}

function discShape(r: number, o: HoleOpts = {}) {
  const s = new Shape();
  s.absarc(0, 0, r, 0, TAU, false);
  return addHoles(s, o);
}

function polyShape(pts: P2[]) { return new Shape(pts.map(([x, y]) => new V2(x, y))); }

// a wire along a curve, with both ends capped so it is a closed solid
function wire(curve: Curve<V3>, segs: number, r: number, radial = 8) {
  const tube = new TubeGeometry(curve, segs, r, radial, false);
  const pos = tube.attributes.position;
  const idx = tube.index!.array;
  const v = (i: number) => new V3().fromBufferAttribute(pos, i);
  const out: number[] = [];
  const push = (...vs: V3[]) => { for (const p of vs) out.push(p.x, p.y, p.z); };
  let flip = false;
  {
    const a = v(idx[0]), b = v(idx[1]), c = v(idx[2]);
    const n = b.clone().sub(a).cross(c.clone().sub(a));
    const m = a.clone().add(b).add(c).divideScalar(3).sub(curve.getPointAt(0.5 / segs));
    flip = n.dot(m) < 0;
  }
  for (let i = 0; i < idx.length; i += 3) {
    const a = v(idx[i]), b = v(idx[i + 1]), c = v(idx[i + 2]);
    if (flip) push(a, c, b); else push(a, b, c);
  }
  const R = radial + 1;
  const cap = (ring: number, center: V3, outward: V3) => {
    for (let j = 0; j < radial; j++) {
      const b = v(ring * R + j), c = v(ring * R + j + 1);
      const n = b.clone().sub(center).cross(c.clone().sub(center));
      if (n.dot(outward) < 0) push(center, c, b); else push(center, b, c);
    }
  };
  cap(0, curve.getPointAt(0), curve.getTangentAt(0).negate());
  cap(segs, curve.getPointAt(1), curve.getTangentAt(1));
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(out, 3));
  g.computeBoundingSphere();
  tube.dispose();
  return g;
}

class Helix extends Curve<V3> {
  constructor(private R: number, private L: number, private turns: number) { super(); }
  getPoint(t: number, target = new V3()) {
    const a = t * this.turns * TAU;
    return target.set(Math.cos(a) * this.R, -this.L / 2 + t * this.L, Math.sin(a) * this.R);
  }
}
const spring = (R: number, L: number, turns: number, r: number) => wire(new Helix(R, L, turns), Math.ceil(turns * 26), r, 7);

// a flat strip following a 2D polyline (paper web, clock springs)
function strip(pts: P2[], half: number, depth: number) {
  const L: P2[] = [], Rr: P2[] = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
    let tx = b[0] - a[0], ty = b[1] - a[1];
    const l = Math.hypot(tx, ty) || 1; tx /= l; ty /= l;
    const nx = -ty, ny = tx;
    L.push([pts[i][0] + nx * half, pts[i][1] + ny * half]);
    Rr.push([pts[i][0] - nx * half, pts[i][1] - ny * half]);
  }
  return ext(polyShape([...L, ...Rr.reverse()]), depth, 1);
}

function spiralPts(r0: number, r1: number, turns: number, n = 220) {
  const pts: P2[] = [];
  for (let i = 0; i <= n; i++) { const t = i / n, a = t * turns * TAU, r = r0 + (r1 - r0) * t; pts.push([Math.cos(a) * r, Math.sin(a) * r]); }
  return pts;
}

// polyline with rounded corners; returns the points and each corner's centre
function fillet(points: P2[], radii: number[], seg = 14) {
  const out: P2[] = [points[0]], centers: P2[] = [];
  for (let i = 1; i < points.length - 1; i++) {
    const A = points[i - 1], P = points[i], B = points[i + 1], R = radii[i - 1];
    let d1x = P[0] - A[0], d1y = P[1] - A[1]; const l1 = Math.hypot(d1x, d1y); d1x /= l1; d1y /= l1;
    let d2x = B[0] - P[0], d2y = B[1] - P[1]; const l2 = Math.hypot(d2x, d2y); d2x /= l2; d2y /= l2;
    const th = Math.acos(Math.max(-1, Math.min(1, d1x * d2x + d1y * d2y)));
    const tl = R * Math.tan(th / 2);
    const S: P2 = [P[0] - d1x * tl, P[1] - d1y * tl], E = [P[0] + d2x * tl, P[1] + d2y * tl];
    const cross = d1x * d2y - d1y * d2x;
    const side = cross > 0 ? 1 : -1;
    const C: P2 = [S[0] - d1y * R * side, S[1] + d1x * R * side];
    centers.push(C);
    const a0 = Math.atan2(S[1] - C[1], S[0] - C[0]);
    let da = Math.atan2(E[1] - C[1], E[0] - C[0]) - a0;
    while (da > Math.PI) da -= TAU;
    while (da < -Math.PI) da += TAU;
    for (let k = 0; k <= seg; k++) out.push([C[0] + Math.cos(a0 + da * k / seg) * R, C[1] + Math.sin(a0 + da * k / seg) * R]);
  }
  out.push(points[points.length - 1]);
  return { pts: out, centers };
}

function sampler(pts: P2[]) {
  const acc = [0];
  for (let i = 1; i < pts.length; i++) acc.push(acc[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const total = acc[acc.length - 1];
  return {
    total,
    at(d: number) {
      d = Math.max(0, Math.min(total, d));
      let i = 1;
      while (i < acc.length - 1 && acc[i] < d) i++;
      const f = (d - acc[i - 1]) / ((acc[i] - acc[i - 1]) || 1);
      const a = pts[i - 1], b = pts[i];
      return { x: a[0] + (b[0] - a[0]) * f, y: a[1] + (b[1] - a[1]) * f, angle: Math.atan2(b[1] - a[1], b[0] - a[0]) };
    },
  };
}

/* scene helpers */
function add(p: Object3D, geo: BufferGeometry, mat: Material, x = 0, y = 0, z = 0, rz = 0) {
  const m = new Mesh(geo, mat);
  m.position.set(x, y, z);
  m.rotation.z = rz;
  p.add(m);
  return m;
}
function grp(p: Object3D, x = 0, y = 0, z = 0, rz = 0) {
  const g = new Group();
  g.position.set(x, y, z);
  g.rotation.z = rz;
  p.add(g);
  return g;
}
// place a unit-length (along y) mesh between two points in its parent's xy plane
function between(m: Object3D, x0: number, y0: number, x1: number, y1: number) {
  const dx = x1 - x0, dy = y1 - y0;
  m.position.x = (x0 + x1) / 2;
  m.position.y = (y0 + y1) / 2;
  m.rotation.z = Math.atan2(dy, dx) - Math.PI / 2;
  m.scale.y = Math.max(1e-3, Math.hypot(dx, dy));
}
function barBetween(p: Object3D, mat: Material, x0: number, y0: number, x1: number, y1: number, w: number, d: number, z = 0) {
  const m = add(p, box(w, 1, d), mat, 0, 0, z);
  between(m, x0, y0, x1, y1);
  return m;
}
function pipeBetween(p: Object3D, mat: Material, x0: number, y0: number, x1: number, y1: number, rO: number, rI: number, z = 0) {
  const L = Math.hypot(x1 - x0, y1 - y0);
  const m = add(p, pipe(rO, rI, L), mat, (x0 + x1) / 2, (y0 + y1) / 2, z, Math.atan2(y1 - y0, x1 - x0) - Math.PI / 2);
  return m;
}
function gear(p: Object3D, N: number, m: number, t: number, o: HoleOpts = {}, mat: Material = MAT.metal) {
  const me = add(p, ext(gearShape(N, m, o), t), mat, o.x || 0, o.y || 0, o.z || 0);
  me.userData.N = N;
  return me;
}

// angle of gear B so its teeth mesh with gear A; th = direction from A to B
const meshA = (aA: number, NA: number, NB: number, th: number) => -(NA / NB) * (aA - th) + th + Math.PI + Math.PI / NB;
const smooth = (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const stepper = (p: number, snap = 0.2) => Math.floor(p) + smooth(0, snap, p - Math.floor(p));
const wrap = (x: number, a: number, b: number) => a + ((((x - a) % (b - a)) + (b - a)) % (b - a));

// a parcel: light shell with an optional dense item inside
function parcel(p: Object3D, w: number, h: number, d: number, inner?: string | null) {
  const g = grp(p);
  d *= 1.4;
  add(g, box(w, h, d), MAT.organic);
  add(g, box(w * 1.02, h * 0.16, d * 1.02), MAT.organic);
  if (inner === 'bar') add(g, box(w * 0.55, h * 0.18, d * 0.25), MAT.metal, 0, -h * 0.1, 0, 0.3);
  if (inner === 'disc') add(g, Zx(cyl(h * 0.24, d * 0.2)), MAT.metal, w * 0.12, 0, 0);
  if (inner === 'cells') for (let i = 0; i < 3; i++) add(g, Zx(cyl(h * 0.13, d * 0.6, 14)), MAT.metal, (i - 1) * w * 0.24, -h * 0.05, 0);
  if (inner === 'block') add(g, box(w * 0.4, h * 0.45, d * 0.5), MAT.mixed, -w * 0.12, -h * 0.08, 0);
  return g;
}

/* ------------------------------------------------------------------ */
/* machines                                                             */
/* ------------------------------------------------------------------ */

// Intro: one line through four stations, the way each system is owned end to
// end. Design: a plotter draws the plan on a sheet. Build: a screw press turns
// the sheet into a boxed part. Deploy: a crane lifts it off the line. Run: the
// installed unit turns on its platform while a gauge keeps watch.
function productionLine(): Machine {
  const root = new Group();
  const BY = -0.55;                         // belt top
  const X0 = -2.7, X1 = 1.0;                // belt ends
  const S = { design: -2.0, build: -0.75, deploy: 0.55, run: 1.95 };

  // belt: two runs of rubber over a row of rollers
  add(root, box(X1 - X0 + 0.2, 0.035, 0.5), MAT.organic, (X0 + X1) / 2, BY - 0.02, 0);
  add(root, box(X1 - X0 + 0.2, 0.035, 0.5), MAT.organic, (X0 + X1) / 2, BY - 0.24, 0);
  const rollers: Mesh[] = [];
  for (let x = X0; x <= X1 + 0.01; x += 0.25) rollers.push(add(root, Zx(pipe(0.085, 0.04, 0.54, 22)), MAT.metal, x, BY - 0.13, 0));
  add(root, box(X1 - X0 + 0.5, 0.06, 0.12), MAT.mixed, (X0 + X1) / 2, BY - 0.38, -0.3);
  for (const x of [X0 + 0.1, (X0 + X1) / 2, X1 - 0.1]) add(root, box(0.07, 0.5, 0.1), MAT.mixed, x, BY - 0.62, -0.3);

  // design: gantry plotter
  for (const dx of [-0.42, 0.42]) add(root, box(0.06, 0.95, 0.08), MAT.metal, S.design + dx, BY + 0.45, -0.2);
  add(root, box(1.0, 0.08, 0.1), MAT.mixed, S.design, BY + 0.92, -0.2);
  const carriage = grp(root, S.design, BY + 0.92, 0);
  add(carriage, box(0.18, 0.16, 0.24), MAT.mixed);
  const pen = add(carriage, cyl(0.022, 0.5, 10), MAT.metal, 0, -0.3, 0);
  add(carriage, cyl(0.035, 0.1, 10), MAT.organic, 0, -0.1, 0);
  const lead = add(root, Xx(spring(0.03, 0.84, 14, 0.009)), MAT.metal, S.design, BY + 0.83, -0.2);
  lead.userData.k = 1;

  // build: screw press driven through a gear train. This is the densest corner
  // of the line, and it sits under the lens where it rests over the name.
  const P = S.build, GY = BY + 1.42;
  add(root, box(0.1, 1.2, 0.3), MAT.mixed, P - 0.4, BY + 0.6, -0.1);
  add(root, box(0.1, 1.2, 0.3), MAT.mixed, P + 0.4, BY + 0.6, -0.1);
  add(root, box(1.0, 0.16, 0.34), MAT.mixed, P, BY + 1.2, -0.1);
  const screw = grp(root, P, 0, 0);
  add(screw, cyl(0.05, 0.75, 12), MAT.metal, 0, 0, 0);
  add(screw, spring(0.065, 0.7, 9, 0.018), MAT.metal, 0, 0, 0);
  const ram = add(root, box(0.46, 0.12, 0.34), MAT.metal, P, 0, 0);
  // drive gear on the press head, a pinion on each side, a compound pair above
  const GAx = P + 0.42 + 0.3, thB = 0.9, GBx = GAx + 0.51 * Math.cos(thB), GBy = GY + 0.51 * Math.sin(thB);
  const wheel = gear(root, 28, 0.03, 0.16, { x: P, y: GY, z: 0.12, bore: 0.03, holes: [5, 0.25, 0.07] });
  add(root, Zx(cyl(0.07, 0.5, 18)), MAT.metal, P, GY, 0);
  const pL = gear(root, 12, 0.03, 0.18, { x: P - 0.42 - 0.18, y: GY, z: 0.12, bore: 0.02 });
  const gA = gear(root, 20, 0.03, 0.16, { x: GAx, y: GY, z: 0.12, bore: 0.03, holes: [4, 0.18, 0.045] });
  const pA = gear(root, 10, 0.03, 0.2, { x: GAx, y: GY, z: -0.1, bore: 0.02 });
  const gB = gear(root, 24, 0.03, 0.16, { x: GBx, y: GBy, z: -0.1, bore: 0.03, holes: [3, 0.2, 0.06] });
  add(root, Zx(cyl(0.05, 0.5, 14)), MAT.metal, GAx, GY, 0);
  add(root, Zx(cyl(0.05, 0.4, 14)), MAT.metal, GBx, GBy, -0.05);
  add(root, box(0.08, GY - BY - 1.2, 0.2), MAT.mixed, GAx, (GY + BY + 1.2) / 2, -0.25);

  // deploy: a crane lifting finished parts off the line
  const C = S.deploy;
  add(root, box(0.08, 2.1, 0.08), MAT.metal, C - 0.25, BY + 0.6, -0.25);
  add(root, box(0.08, 2.1, 0.08), MAT.metal, C - 0.05, BY + 0.6, -0.25);
  for (let i = 0; i < 6; i++) barBetween(root, MAT.metal, C - 0.25, BY - 0.3 + i * 0.32, C - 0.05, BY - 0.3 + (i + 1) * 0.32, 0.02, 0.02, -0.25);
  add(root, box(2.0, 0.07, 0.1), MAT.mixed, C + 0.55, BY + 1.65, -0.25);
  barBetween(root, MAT.metal, C - 0.15, BY + 2.0, C + 1.4, BY + 1.68, 0.02, 0.02, -0.25);
  add(root, box(0.3, 0.26, 0.12), MAT.metal, C - 0.55, BY + 1.6, -0.25);
  const trolley = add(root, box(0.16, 0.08, 0.18), MAT.metal, C, BY + 1.58, -0.1);
  const cable = add(root, box(0.012, 1, 0.012), MAT.metal, C, 0, -0.1);
  const hook = add(root, ext(polyShape([[-0.05, 0.06], [0.05, 0.06], [0.05, -0.04], [0.09, -0.1], [0.04, -0.16], [-0.02, -0.12], [0.02, -0.09], [0, -0.06], [-0.05, -0.04]]), 0.04), MAT.metal, C, 0, -0.1);
  const lifted = grp(root, C, 0, 0);
  add(lifted, box(0.36, 0.28, 0.42), MAT.organic, 0, -0.14, 0);
  add(lifted, box(0.22, 0.12, 0.2), MAT.metal, 0, -0.16, 0);

  // run: the installed unit on its platform, and a gauge
  const R = S.run;
  add(root, box(1.0, 0.07, 0.5), MAT.mixed, R, BY + 0.2, 0);
  for (const dx of [-0.4, 0.4]) add(root, box(0.06, 0.75, 0.08), MAT.mixed, R + dx, BY - 0.18, -0.2);
  add(root, Zx(pipe(0.36, 0.32, 0.4)), MAT.mixed, R, BY + 0.6, 0);
  add(root, box(0.46, 0.1, 0.4), MAT.mixed, R, BY + 0.28, 0);
  const runRotor = grp(root, R, BY + 0.6, 0);
  add(runRotor, Zx(cyl(0.08, 0.4, 18)), MAT.metal);
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * TAU;
    add(runRotor, box(0.2, 0.035, 0.3), MAT.metal, Math.cos(a) * 0.17, Math.sin(a) * 0.17, 0, a + 0.6);
  }
  const G = [R + 0.05, BY + 1.35] as P2;
  add(root, Zx(cyl(0.26, 0.04, 40)), MAT.mixed, G[0], G[1], 0);
  add(root, Zx(pipe(0.28, 0.25, 0.08, 40)), MAT.metal, G[0], G[1], 0);
  for (let i = 0; i <= 8; i++) {
    const a = Math.PI * (1.1 - (i / 8) * 1.2);
    add(root, box(0.05, 0.012, 0.05), MAT.metal, G[0] + Math.cos(a) * 0.19, G[1] + Math.sin(a) * 0.19, 0.03, a);
  }
  const needle = grp(root, G[0], G[1], 0.05);
  add(needle, box(0.016, 0.2, 0.03), MAT.metal, 0, 0.09, 0);
  add(needle, Zx(cyl(0.03, 0.05, 12)), MAT.metal);
  barBetween(root, MAT.metal, G[0], G[1] - 0.28, R, BY + 0.96, 0.02, 0.02, -0.05);

  // parts on the line: a sheet until the press, a boxed part after it
  const D = 0.85, speed = 0.18, span = D * 5;
  const items: { sheet: Mesh; boxed: Group; g: Group; k: number }[] = [];
  for (let k = 0; k < 5; k++) {
    const g = grp(root);
    const sheet = add(g, box(0.38, 0.03, 0.4), MAT.organic, 0, 0.015, 0);
    const boxed = grp(g);
    add(boxed, box(0.36, 0.28, 0.42), MAT.organic, 0, 0.14, 0);
    add(boxed, box(0.22, 0.12, 0.2), MAT.metal, 0, 0.12, 0);
    items.push({ sheet, boxed, g, k });
  }
  const start = X0 + 0.15;

  return {
    root,
    update(t) {
      const v = t * speed;
      for (const r of rollers) r.rotation.z = -v / 0.085;
      for (const it of items) {
        const x = start + wrap(v + it.k * D, 0, span);
        const after = x > S.build;
        it.sheet.visible = !after;
        it.boxed.visible = after;
        it.g.position.set(x, BY, 0);
        it.g.scale.setScalar(smooth(0, 0.12, x - start) * (1 - smooth(S.deploy - 0.04, S.deploy, x)) + 1e-3);
      }
      // plotter draws while a sheet passes underneath
      carriage.position.x = S.design + Math.sin(t * 1.3) * 0.3;
      pen.position.y = -0.3 - 0.06 * (0.5 + 0.5 * Math.sin(t * 2.6));
      // press: the ram comes down once per part
      const pp = wrap((v - (S.build - start)) / D, 0, 1);
      const down = smooth(0.0, 0.12, pp) * (1 - smooth(0.12, 0.3, pp));
      const ramY = BY + 0.62 - down * 0.2;
      ram.position.y = ramY;
      screw.position.y = ramY + 0.42;
      screw.rotation.y = down * 6;
      const wa = -t * 0.35 - down * 2.5;
      wheel.rotation.z = wa;
      pL.rotation.z = meshA(wa, 28, 12, Math.PI);
      gA.rotation.z = pA.rotation.z = meshA(wa, 28, 20, 0);
      gB.rotation.z = meshA(gA.rotation.z, 10, 24, thB);
      // crane: picks each part off the line and sets it on the run platform
      const cp = wrap((v - (S.deploy - start)) / D, 0, 1);
      const lift = smooth(0.02, 0.22, cp) * (1 - smooth(0.62, 0.72, cp));
      const travel = smooth(0.22, 0.5, cp) * (1 - smooth(0.78, 0.98, cp));
      const drop = smooth(0.5, 0.6, cp) * (1 - smooth(0.64, 0.7, cp));
      const hx = S.deploy + travel * (R - S.deploy);
      const hy = BY + 0.34 + lift * 0.95 - drop * 0.5 * travel;
      trolley.position.x = hx;
      hook.position.set(hx, hy, -0.1);
      between(cable, hx, BY + 1.56, hx, hy + 0.06);
      cable.position.z = -0.1;
      lifted.position.set(hx, hy - 0.12, 0);
      lifted.visible = cp < 0.62;
      runRotor.rotation.z = -t * 2.6;
      needle.rotation.z = -0.25 + Math.sin(t * 0.9) * 0.08;
    },
  };
}

// Woosa, marketplace payments: one inflow, a turbine, a manifold that splits
// it into many payout lines, and a reserve tank on the side.
function splitTurbine(): Machine {
  const root = new Group();
  add(root, pipe(0.13, 0.1, 0.84), MAT.metal, 0, 1.06, 0);
  add(root, Zx(pipe(0.66, 0.6, 0.3)), MAT.mixed, 0, 0, 0);
  add(root, Zx(cyl(0.6, 0.02, 40)), MAT.organic, 0, 0, 0.17);
  for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; add(root, Zx(cyl(0.025, 0.36, 10)), MAT.metal, Math.cos(a) * 0.63, Math.sin(a) * 0.63, 0); }
  const rotor = grp(root);
  add(rotor, Zx(cyl(0.15, 0.3, 24)), MAT.metal);
  for (let i = 0; i < 11; i++) {
    const a = i / 11 * TAU;
    const b = add(rotor, box(0.36, 0.045, 0.22), MAT.metal, Math.cos(a) * 0.36, Math.sin(a) * 0.36, 0, a + 0.5);
    b.rotation.x = 0.25;
  }
  add(root, pipe(0.1, 0.08, 0.32), MAT.metal, 0, -0.78, 0);
  add(root, Xx(pipe(0.12, 0.095, 2.6)), MAT.metal, 0.12, -1.0, 0);
  add(root, Xx(cyl(0.12, 0.04, 20)), MAT.metal, -1.18, -1.0, 0);

  const outlets: { coin: Mesh; phase: number }[] = [];
  for (let i = 0; i < 7; i++) {
    const x = -1.0 + i * (2.0 / 6);
    const og = grp(root, x, -1.08, 0, x * 0.3);
    add(og, pipe(0.055, 0.04, 0.6), MAT.metal, 0, -0.3, 0);
    add(og, torus(0.07, 0.014, 24), MAT.metal, 0, -0.34, 0.06);
    add(og, Zx(cyl(0.012, 0.1, 8)), MAT.metal, 0, -0.34, 0.06);
    const coin = add(og, Zx(cyl(0.034, 0.03, 18)), MAT.metal, 0, 0, 0);
    outlets.push({ coin, phase: i * 0.37 });
  }
  // reserve tank
  add(root, pipe(0.31, 0.285, 1.1), MAT.mixed, 1.66, -0.55, 0);
  add(root, cyl(0.31, 0.035, 34), MAT.mixed, 1.66, 0.02, 0);
  add(root, cyl(0.31, 0.035, 34), MAT.mixed, 1.66, -1.12, 0);
  const fillGeo = cyl(0.28, 1, 34); fillGeo.translate(0, 0.5, 0);
  const fill = add(root, fillGeo, MAT.organic, 1.66, -1.1, 0);
  add(root, Xx(cyl(0.024, 0.5, 10)), MAT.metal, 1.66, 0.15, 0);

  const inCoins = [0, 1, 2].map(() => add(root, Zx(cyl(0.05, 0.03, 18)), MAT.metal, 0, 0, 0));
  return {
    root,
    update(t) {
      rotor.rotation.z = -t * 2.4;
      for (const o of outlets) {
        const f = wrap(t * 0.55 + o.phase, 0, 1);
        o.coin.position.y = -0.05 - f * 0.58;
        o.coin.scale.setScalar(smooth(0, 0.08, f) * (1 - smooth(0.9, 1, f)) + 1e-3);
      }
      inCoins.forEach((c, i) => {
        const f = wrap(t * 0.5 + i / 3, 0, 1);
        c.position.y = 1.45 - f * 0.8;
        c.scale.setScalar(smooth(0, 0.08, f) * (1 - smooth(0.88, 1, f)) + 1e-3);
      });
      fill.scale.y = 0.42 + 0.06 * Math.sin(t * 0.7);
    },
  };
}

// Woosa, supplier catalog imports: a metering star wheel lets parcels through
// at a fixed pace (rate limits) onto a sorting rack; one shelf is part-filled.
function sortingRack(): Machine {
  const root = new Group();
  const chuteA = [-1.75, 1.2], chuteB = [-0.5, 0.78];
  barBetween(root, MAT.mixed, chuteA[0], chuteA[1], chuteB[0], chuteB[1], 0.035, 0.5);
  barBetween(root, MAT.mixed, chuteA[0], chuteA[1] + 0.02, chuteA[0], chuteA[1] + 0.22, 0.035, 0.5);
  const chuteAng = Math.atan2(chuteB[1] - chuteA[1], chuteB[0] - chuteA[0]);
  const feedPar: Group[] = [];
  const kinds = ['bar', null, 'cells', 'disc'];
  for (let i = 0; i < 4; i++) feedPar.push(parcel(root, 0.22, 0.15, 0.32, kinds[i]));

  const F = [-0.3, 0.52];
  add(root, Zx(pipe(0.36, 0.325, 0.5)), MAT.mixed, F[0], F[1], 0);
  const star = grp(root, F[0], F[1], 0);
  add(star, Zx(cyl(0.07, 0.5, 18)), MAT.metal);
  for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; add(star, box(0.26, 0.028, 0.46), MAT.metal, Math.cos(a) * 0.17, Math.sin(a) * 0.17, 0, a); }
  const pocket = parcel(root, 0.16, 0.12, 0.3, 'block');

  // rack
  for (const x of [-0.72, 1.42]) add(root, cyl(0.026, 1.62, 12), MAT.metal, x, -0.42, 0);
  add(root, box(2.3, 0.05, 0.5), MAT.mixed, 0.35, -1.24, 0);
  const shelves: { items: { g: Group; phase: number }[]; dir: number }[] = [];
  const fillCounts = [4, 3, 1, 4];
  for (let s = 0; s < 4; s++) {
    const y = 0.08 - s * 0.36, tilt = (s % 2 ? 1 : -1) * 0.07;
    const sg = grp(root, 0.35, y, 0, tilt);
    add(sg, box(2.14, 0.032, 0.48), MAT.mixed);
    const lowX = (s % 2 ? -1 : 1) * 1.04;
    add(sg, box(0.03, 0.12, 0.48), MAT.mixed, lowX, 0.06, 0);
    const items: { g: Group; phase: number }[] = [];
    const n = fillCounts[s];
    for (let i = 0; i < n; i++) {
      const w = 0.2 + ((i * 7 + s * 3) % 5) * 0.025, h = 0.12 + ((i * 3 + s) % 4) * 0.025;
      const pg = parcel(sg, w, h, 0.32, ['bar', null, 'cells', 'disc', 'block'][(i + s) % 5]);
      pg.position.y = 0.016 + h / 2;
      items.push({ g: pg, phase: i / Math.max(n, 3) });
    }
    shelves.push({ items, dir: s % 2 ? -1 : 1 });
  }
  return {
    root,
    update(t) {
      const beat = t * 0.55;
      star.rotation.z = -stepper(beat, 0.35) * (TAU / 6);
      feedPar.forEach((g, i) => {
        const f = wrap(beat * 0.25 + i / 4, 0, 1);
        const d = f * 1.3;
        g.position.set(chuteA[0] + Math.cos(chuteAng) * d + 0.04, chuteA[1] + Math.sin(chuteAng) * d + 0.1, 0);
        g.rotation.z = chuteAng;
        g.scale.setScalar(smooth(0, 0.1, f) * (1 - smooth(0.86, 1, f)) + 1e-3);
      });
      const pf = beat - Math.floor(beat);
      pocket.position.set(F[0] + 0.05, F[1] - 0.2 - pf * 0.5, 0);
      pocket.scale.setScalar(smooth(0.05, 0.2, pf) * (1 - smooth(0.75, 0.95, pf)) + 1e-3);
      for (const sh of shelves) {
        for (const it of sh.items) {
          const f = wrap(t * 0.045 + it.phase, 0, 1);
          it.g.position.x = sh.dir * (-0.95 + f * 1.8);
          it.g.scale.setScalar(smooth(0, 0.06, f) * (1 - smooth(0.94, 1, f)) + 1e-3);
        }
      }
    },
  };
}

// Woosa, background jobs: a clock train. Escape wheel, anchor and pendulum
// tick the work forward at a steady beat; the barrel spring stores the drive.
function clockTrain(): Machine {
  const root = new Group();
  const E = [0.42, 0.2];
  const Esc = gear(root, 20, 0.036, 0.05, { x: E[0], y: E[1], z: 0.06, saw: true, windows: [4, 0.07, 0.25, 0.04], bore: 0.025 });
  const Ep = gear(root, 8, 0.025, 0.08, { x: E[0], y: E[1], z: -0.04 });
  const thET = -2.3;
  const T = [E[0] + 0.6 * Math.cos(thET), E[1] + 0.6 * Math.sin(thET)];
  const Tw = gear(root, 40, 0.025, 0.05, { x: T[0], y: T[1], z: -0.04, windows: [4, 0.11, 0.42, 0.045], bore: 0.025 });
  const Tp = gear(root, 8, 0.025, 0.08, { x: T[0], y: T[1], z: -0.13 });
  const thTC = 3.05;
  const C = [T[0] + 0.7 * Math.cos(thTC), T[1] + 0.7 * Math.sin(thTC)];
  const Cw = gear(root, 48, 0.025, 0.05, { x: C[0], y: C[1], z: -0.13, windows: [5, 0.13, 0.52, 0.05], bore: 0.03 });
  // barrel with mainspring
  add(root, Zx(pipe(0.46, 0.42, 0.16)), MAT.mixed, C[0], C[1], -0.28);
  const main = add(root, strip(spiralPts(0.1, 0.4, 7.5), 0.007, 0.13), MAT.metal, C[0], C[1], -0.28);
  for (const c of [E, T, C]) add(root, Zx(cyl(0.022, 0.6, 10)), MAT.metal, c[0], c[1], -0.05);
  // plates' pillars
  for (const [x, y] of [[-1.25, 0.95], [1.05, 0.95], [-1.25, -0.95], [1.05, -0.95]]) add(root, Zx(cyl(0.05, 0.6, 14)), MAT.metal, x, y, -0.05);
  for (const [a, b] of [[[-1.25, 0.95], [1.05, 0.95]], [[-1.25, -0.95], [1.05, -0.95]]]) barBetween(root, MAT.mixed, a[0], a[1], b[0], b[1], 0.08, 0.04, -0.36);

  // anchor, crutch and pendulum hang from one pivot
  const A = [E[0], E[1] + 0.62];
  const anchor = grp(root, A[0], A[1], 0.06);
  const tipL = [E[0] - 0.4 * Math.sin(0.72) - A[0], E[1] + 0.4 * Math.cos(0.72) - A[1]];
  const tipR = [E[0] + 0.4 * Math.sin(0.72) - A[0], E[1] + 0.4 * Math.cos(0.72) - A[1]];
  barBetween(anchor, MAT.metal, 0, 0, tipL[0], tipL[1], 0.06, 0.05);
  barBetween(anchor, MAT.metal, 0, 0, tipR[0], tipR[1], 0.06, 0.05);
  add(anchor, box(0.05, 0.11, 0.06), MAT.metal, tipL[0], tipL[1] - 0.03, 0, -0.5);
  add(anchor, box(0.05, 0.11, 0.06), MAT.metal, tipR[0], tipR[1] - 0.03, 0, 0.5);
  add(anchor, Zx(cyl(0.06, 0.08, 18)), MAT.metal);
  const pend = grp(root, A[0], A[1], -0.42);
  add(pend, box(0.035, 2.05, 0.05), MAT.metal, 0, -1.02, 0);
  add(pend, Zx(cyl(0.22, 0.07, 36)), MAT.metal, 0, -2.08, 0);
  add(pend, Zx(cyl(0.05, 0.12, 12)), MAT.metal, 0, -2.08, 0);

  const step = TAU / 20;
  return {
    root,
    update(t) {
      const w = t * 2.2;
      const sw = Math.sin(w);
      anchor.rotation.z = sw * 0.09;
      pend.rotation.z = sw * 0.11;
      const ph = w / Math.PI;                 // one half-tooth per half swing
      const aE = -stepper(ph, 0.12) * step * 0.5;
      Esc.rotation.z = aE; Ep.rotation.z = aE;
      const aT = meshA(aE, 8, 40, thET); Tw.rotation.z = aT; Tp.rotation.z = aT;
      const aC = meshA(aT, 8, 48, thTC); Cw.rotation.z = aC;
      main.rotation.z = aC * 0.6;
    },
  };
}

// Sogody: cart lanes merge into one checkout line; a ratchet and pawl only
// lets the line move one step forward, never twice; a balance reconciles.
function checkoutMerge(): Machine {
  const root = new Group();
  const H = [-0.1, 0.22];
  const lanes: { len: number; rollers: Mesh[]; items: { g: Group; phase: number }[] }[] = [];
  const starts: P2[] = [[-1.8, 1.05], [-1.85, 0.5], [-1.8, -0.05]];
  starts.forEach((s, k) => {
    const e = [H[0] - 0.28, H[1] + 0.12 + (1 - k) * 0.06];
    const ang = Math.atan2(e[1] - s[1], e[0] - s[0]);
    const len = Math.hypot(e[0] - s[0], e[1] - s[1]);
    const lg = grp(root, s[0], s[1], 0, ang);
    add(lg, box(len, 0.03, 0.42), MAT.mixed, len / 2, -0.12, 0);
    const rollers: Mesh[] = [];
    for (let x = 0.08; x < len; x += 0.15) rollers.push(add(lg, Zx(pipe(0.045, 0.028, 0.4, 20)), MAT.metal, x, -0.055, 0));
    const items: { g: Group; phase: number }[] = [];
    for (let i = 0; i < 3; i++) {
      const w = 0.17 + ((i + k) % 3) * 0.03, h = 0.11 + ((i * 2 + k) % 3) * 0.02;
      const pg = parcel(lg, w, h, 0.3, ['cells', 'bar', 'disc', null][(i + k) % 4]);
      pg.position.y = -0.01 + h / 2;
      items.push({ g: pg, phase: i / 3 + k * 0.11 });
    }
    lanes.push({ len, rollers, items });
  });
  // hopper
  barBetween(root, MAT.mixed, H[0] - 0.32, H[1] + 0.32, H[0] - 0.04, H[1] - 0.22, 0.035, 0.46);
  barBetween(root, MAT.mixed, H[0] + 0.3, H[1] + 0.32, H[0] + 0.06, H[1] - 0.22, 0.035, 0.46);
  // output line
  const Y = -0.38, X0 = 0.0, X1 = 1.62;
  add(root, box(X1 - X0, 0.03, 0.46), MAT.organic, (X0 + X1) / 2, Y + 0.06, 0);
  add(root, box(X1 - X0, 0.03, 0.46), MAT.organic, (X0 + X1) / 2, Y - 0.12, 0);
  const endRollers = [X0, X1].map((x) => add(root, Zx(pipe(0.09, 0.03, 0.5, 26)), MAT.metal, x, Y - 0.03, 0));
  for (const x of [X0, X1]) add(root, Zx(cyl(0.02, 0.64, 10)), MAT.metal, x, Y - 0.03, 0);
  const orders: Group[] = [];
  for (let i = 0; i < 2; i++) {
    const og = grp(root);
    add(og, box(0.36, 0.22, 0.36), MAT.organic);
    for (let j = 0; j < 3; j++) add(og, box(0.07, 0.12, 0.12), MAT.metal, (j - 1) * 0.1, -0.02, 0, 0.2 * (j - 1));
    orders.push(og);
  }
  // ratchet + pawl on the end roller axle
  const Rw = gear(root, 18, 0.042, 0.06, { x: X1, y: Y - 0.03, z: 0.3, saw: true, bore: 0.03, holes: [5, 0.2, 0.05] });
  const pawlG = grp(root, X1 - 0.45, Y + 0.95, 0.3);
  pawlG.scale.setScalar(2);
  add(pawlG, ext(polyShape([[0, 0.04], [0.04, 0], [0.13, -0.26], [0.16, -0.33], [0.09, -0.3], [-0.03, -0.02]]), 0.05), MAT.metal);
  add(pawlG, Zx(cyl(0.035, 0.08, 14)), MAT.metal);
  const pawlSpring = add(root, spring(0.06, 0.4, 7, 0.016), MAT.metal, X1 - 0.85, Y + 0.72, 0.3);
  pawlSpring.rotation.z = -1.1;

  // balance: reconciling both sides
  const B = [-1.15, -0.62];
  add(root, cyl(0.03, 0.78, 12), MAT.metal, B[0], B[1] - 0.4, 0);
  add(root, box(0.6, 0.06, 0.3), MAT.mixed, B[0], B[1] - 0.82, 0);
  add(root, ext(polyShape([[-0.06, 0], [0.06, 0], [0, 0.1]]), 0.08), MAT.metal, B[0], B[1] - 0.02, 0);
  const beam = grp(root, B[0], B[1], 0);
  add(beam, box(1.2, 0.045, 0.06), MAT.metal);
  const panL = grp(root), panR = grp(root);
  for (const [pg, side] of [[panL, -1], [panR, 1]] as [Group, number][]) {
    add(pg, lathe([[0, -0.03], [0.22, -0.03], [0.25, 0.02], [0.23, 0.02], [0.2, -0.01], [0, -0.01]]), MAT.mixed);
    for (const dx of [-0.2, 0.2]) { const wbar = add(pg, box(0.008, 1, 0.012), MAT.metal); between(wbar, dx, 0, 0, 0.42); }
    if (side < 0) { add(pg, cyl(0.07, 0.1, 18), MAT.metal, -0.06, 0.04, 0); add(pg, cyl(0.05, 0.08, 18), MAT.metal, 0.08, 0.03, 0); }
    else { add(pg, box(0.22, 0.14, 0.22), MAT.organic, 0, 0.06, 0); add(pg, Zx(cyl(0.035, 0.12, 14)), MAT.metal, 0.03, 0.05, 0); }
  }
  return {
    root,
    update(t) {
      for (const ln of lanes) {
        for (const r of ln.rollers) r.rotation.z = -t * 2.2;
        for (const it of ln.items) {
          const f = wrap(t * 0.09 + it.phase, 0, 1);
          it.g.position.x = 0.08 + f * (ln.len - 0.2);
          it.g.scale.setScalar(smooth(0, 0.08, f) * (1 - smooth(0.88, 1, f)) + 1e-3);
        }
      }
      const beat = t * 0.6;
      const st = stepper(beat, 0.22);
      Rw.rotation.z = -st * (TAU / 18);
      endRollers.forEach((r) => { r.rotation.z = -st * (TAU / 18); });
      const f = beat - Math.floor(beat);
      pawlG.rotation.z = -0.16 * smooth(0, 0.18, f) * (1 - smooth(0.18, 0.26, f));
      orders.forEach((o, i) => {
        const g = wrap(st * 0.09 + i * 0.5, 0, 1);
        o.position.set(X0 + 0.1 + g * (X1 - X0 - 0.2), Y + 0.19, 0);
        o.scale.setScalar(smooth(0, 0.08, g) * (1 - smooth(0.9, 1, g)) + 1e-3);
      });
      const tilt = 0.05 * Math.sin(t * 0.5);
      beam.rotation.z = tilt;
      for (const [pg, side] of [[panL, -1], [panR, 1]] as [Group, number][]) {
        pg.position.set(B[0] + side * 0.58 * Math.cos(tilt), B[1] + side * 0.58 * Math.sin(tilt) - 0.44, 0);
      }
    },
  };
}

// Golden Web: a Y-junction with a flap that sends traffic two ways (A/B tests)
// into two collectors, and a flyball governor keeping speed in check.
function splitterGovernor(): Machine {
  const root = new Group();
  const J = [-0.55, 0.45];
  add(root, pipe(0.12, 0.092, 0.74), MAT.metal, J[0], J[1] + 0.52, 0);
  add(root, box(0.36, 0.3, 0.32), MAT.mixed, J[0], J[1] + 0.06, 0);
  const A = [-1.2, -0.42], Bp = [0.1, -0.42];
  pipeBetween(root, MAT.metal, J[0] - 0.08, J[1] - 0.05, A[0], A[1], 0.1, 0.078);
  pipeBetween(root, MAT.metal, J[0] + 0.08, J[1] - 0.05, Bp[0], Bp[1], 0.1, 0.078);
  const flap = grp(root, J[0], J[1] + 0.05, 0);
  add(flap, box(0.035, 0.3, 0.2), MAT.metal, 0, -0.15, 0);
  add(flap, Zx(cyl(0.03, 0.4, 12)), MAT.metal);
  const fills: Mesh[] = [];
  for (const P of [A, Bp]) {
    add(root, pipe(0.27, 0.25, 0.72), MAT.mixed, P[0], P[1] - 0.42, 0);
    add(root, cyl(0.27, 0.03, 34), MAT.mixed, P[0], P[1] - 0.79, 0);
    const fg = cyl(0.245, 1, 34); fg.translate(0, 0.5, 0);
    fills.push(add(root, fg, MAT.organic, P[0], P[1] - 0.77, 0));
  }
  const balls: { m: Mesh; i: number }[] = [];
  for (let i = 0; i < 4; i++) balls.push({ m: add(root, sphere(0.06), MAT.mixed), i });

  // governor
  const G = [1.25, 0];
  add(root, cyl(0.035, 2.3, 12), MAT.metal, G[0], G[1] - 0.15, 0);
  add(root, box(0.7, 0.16, 0.4), MAT.mixed, G[0], G[1] - 1.3, 0);
  add(root, Xx(cyl(0.03, 0.9, 10)), MAT.metal, G[0] - 0.3, G[1] - 1.3, 0.24);
  const bev = gear(root, 16, 0.04, 0.06, { bore: 0.03 }); bev.position.set(G[0], G[1] - 1.1, 0); bev.rotation.x = Math.PI / 2;
  const spin = grp(root, G[0], G[1], 0);
  const top = 0.95;
  add(spin, cyl(0.11, 0.08, 24), MAT.metal, 0, top + 0.05, 0);
  const arms: { m: Mesh; s: number }[] = [], links: { m: Mesh; s: number }[] = [], ballsG: { m: Mesh; s: number }[] = [];
  for (const s of [-1, 1]) {
    arms.push({ m: add(spin, cyl(0.022, 1, 10), MAT.metal), s });
    links.push({ m: add(spin, cyl(0.016, 1, 8), MAT.metal), s });
    ballsG.push({ m: add(spin, sphere(0.15), MAT.metal), s });
  }
  const collar = add(spin, pipe(0.09, 0.04, 0.14, 24), MAT.metal);
  return {
    root,
    update(t) {
      // one ball reaches the junction per beat; the flap turns to the side of the next one
      const u = t - 1.4, n = Math.floor(u);
      const side = (k: number) => (((k % 2) + 2) % 2 ? 1 : -1);
      const s0 = side(n), s1 = side(n + 1);
      const sw = smooth(0.05, 0.35, u - n);
      flap.rotation.z = -(s0 + (s1 - s0) * sw) * 0.38;
      for (const b of balls) {
        const f = wrap(t * 0.25 + b.i / 4, 0, 1);
        const P = b.i % 2 ? Bp : A;
        let x, y;
        if (f < 0.35) { x = J[0]; y = J[1] + 0.85 - (f / 0.35) * 0.85; }
        else { const g = (f - 0.35) / 0.65; x = J[0] + (P[0] - J[0]) * g; y = J[1] + (P[1] - J[1]) * g; }
        b.m.position.set(x, y, 0);
        b.m.scale.setScalar(smooth(0, 0.06, f) * (1 - smooth(0.9, 1, f)) + 1e-3);
      }
      fills[0].scale.y = 0.3 + 0.05 * Math.sin(t * 0.4);
      fills[1].scale.y = 0.3 + 0.05 * Math.sin(t * 0.4 + 2.2);
      spin.rotation.y = t * 1.6;
      const phi = 0.55 + 0.12 * Math.sin(t * 0.3);
      const L = 0.85;
      for (const a of arms) between(a.m, 0, top, a.s * L * Math.sin(phi), top - L * Math.cos(phi));
      for (const b of ballsG) b.m.position.set(b.s * L * Math.sin(phi), top - L * Math.cos(phi), 0);
      const yc = top - L * Math.cos(phi) - 0.12;
      for (const l of links) between(l.m, l.s * L * 0.5 * Math.sin(phi), top - L * 0.5 * Math.cos(phi), l.s * 0.08, yc);
      collar.position.set(0, yc, 0);
    },
  };
}

// Klan Kosova: a rotary press. A paper web runs off the reel through three
// printing units to a folder and a stack of copies: a large public audience.
function printingPress(): Machine {
  const root = new Group();
  const reelC = [-1.6, -0.45];
  add(root, Zx(pipe(0.52, 0.12, 0.55, 44)), MAT.organic, reelC[0], reelC[1], 0);
  add(root, Zx(pipe(0.12, 0.07, 0.75, 20)), MAT.metal, reelC[0], reelC[1], 0);
  const chuck = grp(root, reelC[0], reelC[1], 0.32);
  for (let i = 0; i < 3; i++) add(chuck, box(0.05, 0.24, 0.05), MAT.metal, 0, 0, 0, i / 3 * TAU).position.set(Math.cos(i / 3 * TAU + Math.PI / 2) * 0.12, Math.sin(i / 3 * TAU + Math.PI / 2) * 0.12, 0);
  add(root, box(0.1, 0.62, 0.1), MAT.mixed, reelC[0], reelC[1] - 0.3, -0.34);

  const WY = 0.62;
  const raw: P2[] = [[reelC[0] + 0.52, reelC[1] + 0.02], [-0.95, WY], [1.65, WY], [1.65, -0.42]];
  const { pts, centers } = fillet(raw, [0.11, 0.13]);
  add(root, strip(pts, 0.007, 0.5), MAT.organic);
  const guides = centers.map((c, i) => add(root, Zx(pipe([0.1, 0.12][i], 0.05, 0.6, 26)), MAT.metal, c[0], c[1], 0));
  const web = sampler(pts);

  const units: { up: Mesh; dn: Mesh; gu: Mesh; gd: Mesh; ink: Mesh[] }[] = [];
  for (const x of [-0.45, 0.3, 1.05]) {
    const up = add(root, Zx(pipe(0.2, 0.13, 0.56, 36)), MAT.metal, x, WY + 0.208, 0);
    const dn = add(root, Zx(pipe(0.2, 0.13, 0.56, 36)), MAT.metal, x, WY - 0.208, 0);
    const gu = gear(root, 24, 0.0167, 0.04, { x, y: WY + 0.208, z: -0.34, bore: 0.03, holes: [4, 0.11, 0.035] });
    const gd = gear(root, 24, 0.0167, 0.04, { x, y: WY - 0.208, z: -0.34, bore: 0.03, holes: [4, 0.11, 0.035] });
    const ink = [add(root, Zx(pipe(0.075, 0.025, 0.5, 22)), MAT.organic, x - 0.17, WY + 0.43, 0), add(root, Zx(pipe(0.075, 0.025, 0.5, 22)), MAT.organic, x + 0.15, WY + 0.46, 0)];
    add(root, box(0.08, 0.95, 0.08), MAT.mixed, x, WY + 0.05, -0.42);
    units.push({ up, dn, gu, gd, ink });
  }
  add(root, box(3.1, 0.1, 0.12), MAT.mixed, 0.3, WY - 0.48, -0.42);
  const marks: Mesh[] = [];
  for (let i = 0; i < 9; i++) marks.push(add(root, box(0.1, 0.018, 0.36), MAT.mixed));
  // folder and output stack
  add(root, ext(polyShape([[-0.26, 0], [0.26, 0], [0, -0.34]]), 0.04), MAT.mixed, 1.65, -0.42, 0.06);
  const stack = grp(root, 1.65, -1.05, 0);
  for (let i = 0; i < 7; i++) add(stack, box(0.62, 0.036, 0.46), MAT.organic, Math.sin(i * 2.1) * 0.025, i * 0.04, 0, Math.sin(i * 1.3) * 0.03);
  return {
    root,
    update(t) {
      const v = t * 0.32;
      for (const u of units) {
        u.up.rotation.z = -v / 0.2; u.dn.rotation.z = v / 0.2;
        u.gu.rotation.z = -v / 0.2; u.gd.rotation.z = v / 0.2 + Math.PI / 24;
        u.ink[0].rotation.z = v / 0.075; u.ink[1].rotation.z = v / 0.075;
      }
      guides.forEach((g, i) => { g.rotation.z = -v / [0.1, 0.12][i]; });
      marks.forEach((m, i) => {
        const d = wrap(v + i * (web.total / marks.length), 0, web.total);
        const p = web.at(d);
        m.position.set(p.x, p.y, 0);
        m.rotation.z = p.angle;
      });
    },
  };
}

// Tactica: one hub, many different fittings: REST APIs and third-party services
// coupled to client sites, each connection made with its own adapter.
function integrationHub(): Machine {
  const root = new Group();
  add(root, box(0.62, 0.62, 0.34), MAT.mixed);
  add(root, Zx(pipe(0.24, 0.2, 0.36)), MAT.metal);
  const imp = grp(root);
  for (let i = 0; i < 6; i++) add(imp, box(0.18, 0.03, 0.26), MAT.metal, Math.cos(i / 6 * TAU) * 0.09, Math.sin(i / 6 * TAU) * 0.09, 0, i / 6 * TAU + 0.6);
  for (const [x, y] of [[-0.24, -0.24], [0.24, -0.24], [-0.24, 0.24], [0.24, 0.24]]) add(root, Zx(cyl(0.03, 0.4, 10)), MAT.metal, x, y, 0);
  const arms = [
    { a: 2.75, L: 1.25, r: 0.13, end: 'flange' },
    { a: 1.75, L: 0.95, r: 0.085, end: 'nut' },
    { a: 0.45, L: 1.2, r: 0.12, end: 'valve' },
    { a: -0.6, L: 1.05, r: 0.075, end: 'coupler' },
    { a: -2.05, L: 1.0, r: 0.1, end: 'reducer' },
  ];
  const movers: { m: Mesh; L: number; k: number; dir: number }[] = [];
  let wheel: Group | null = null;
  for (const arm of arms) {
    const g = grp(root, 0, 0, 0, arm.a - Math.PI / 2);   // local +y points outward
    add(g, pipe(arm.r, arm.r * 0.78, arm.L - 0.3), MAT.metal, 0, 0.3 + (arm.L - 0.3) / 2, 0);
    const y = arm.L;
    if (arm.end === 'flange') {
      add(g, cyl(arm.r * 2.3, 0.06, 36), MAT.metal, 0, y, 0);
      add(g, cyl(arm.r * 2.3, 0.06, 36), MAT.metal, 0, y + 0.07, 0);
      for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; add(g, cyl(0.022, 0.2, 8), MAT.metal, Math.cos(a) * arm.r * 1.85, y + 0.035, Math.sin(a) * arm.r * 1.85); }
    } else if (arm.end === 'nut') {
      add(g, cyl(arm.r * 1.75, 0.2, 6), MAT.metal, 0, y, 0);
    } else if (arm.end === 'valve') {
      add(g, box(arm.r * 2.6, 0.26, arm.r * 2.6), MAT.mixed, 0, y, 0);
      add(g, cyl(0.025, 0.3, 8), MAT.metal, 0, y, 0).rotation.x = Math.PI / 2;
      wheel = grp(g, 0, y, 0.2);
      add(wheel, torus(0.17, 0.02, 40), MAT.metal);
      for (let i = 0; i < 4; i++) add(wheel, box(0.02, 0.34, 0.02), MAT.metal, 0, 0, 0, i / 4 * Math.PI);
      add(g, pipe(arm.r, arm.r * 0.78, 0.3), MAT.metal, 0, y + 0.28, 0);
    } else if (arm.end === 'coupler') {
      add(g, pipe(arm.r * 1.55, arm.r * 1.05, 0.22), MAT.metal, 0, y, 0);
      const sp = add(g, spring(arm.r * 1.4, 0.3, 6, 0.012), MAT.metal, 0, y - 0.3, 0);
      sp.userData.k = 1;
      add(g, torus(arm.r * 1.5, 0.02, 30), MAT.metal, 0, y + 0.13, 0).rotation.x = Math.PI / 2;
    } else if (arm.end === 'reducer') {
      add(g, lathe([[arm.r * 0.78, 0], [arm.r, 0], [arm.r * 0.55, 0.22], [arm.r * 0.4, 0.22]]), MAT.metal, 0, y - 0.01, 0);
      add(g, pipe(arm.r * 0.55, arm.r * 0.4, 0.3), MAT.metal, 0, y + 0.36, 0);
    }
    for (let i = 0; i < 2; i++) movers.push({ m: add(g, sphere(arm.r * 0.55), MAT.mixed), L: arm.L, k: i / 2, dir: (arms.indexOf(arm) % 2) ? 1 : -1 });
  }
  return {
    root,
    update(t) {
      imp.rotation.z = t * 1.8;
      if (wheel) wheel.rotation.z = Math.sin(t * 0.35) * 1.2;
      for (const mv of movers) {
        const f = wrap(t * 0.32 + mv.k, 0, 1);
        const ff = mv.dir > 0 ? f : 1 - f;
        mv.m.position.set(0, 0.32 + ff * (mv.L - 0.38), 0);
        mv.m.scale.setScalar(smooth(0, 0.1, f) * (1 - smooth(0.88, 1, f)) + 1e-3);
      }
    },
  };
}

// Vision Agency: a scissor lift carrying the same page on a phone, a tablet
// and a laptop, rising and lowering: layouts that fit every screen.
function scissorLift(): Machine {
  const root = new Group();
  add(root, box(1.9, 0.08, 0.5), MAT.mixed, 0, -1.0, 0);
  for (const x of [-0.75, 0.75]) add(root, Zx(cyl(0.08, 0.1, 20)), MAT.metal, x, -1.1, 0);
  const bars: { m: Mesh; s: number; k: number }[] = [], pins: Mesh[] = [];
  for (let s = 0; s < 3; s++) for (let k = 0; k < 2; k++) for (const z of [-0.16, 0.16]) bars.push({ m: add(root, box(0.055, 1, 0.05), MAT.metal, 0, 0, z), s, k });
  for (let i = 0; i < 10; i++) pins.push(add(root, Zx(cyl(0.035, 0.42, 14)), MAT.metal));
  const barrel = add(root, pipe(0.07, 0.05, 1, 20), MAT.metal);
  const ram = add(root, cyl(0.032, 1, 12), MAT.metal);

  const top = grp(root);
  add(top, box(1.95, 0.07, 0.5), MAT.mixed, 0, 0, 0);
  const device = (x: number, w: number, h: number, d: number, bat: P2) => {
    const g = grp(top, x, 0.035 + h / 2, 0);
    add(g, box(w, h, d), MAT.organic);
    add(g, box(w * 0.88, h * 0.82, d * 0.2), MAT.organic, 0, 0, d * 0.2);
    add(g, box(w * 0.7, 0.03, d * 0.3), MAT.mixed, 0, h * 0.3, 0);
    add(g, box(w * 0.5, 0.022, d * 0.3), MAT.mixed, -w * 0.1, h * 0.15, 0);
    add(g, box(w * 0.6, 0.022, d * 0.3), MAT.mixed, -w * 0.05, h * 0.05, 0);
    add(g, box(w * bat[0], h * bat[1], d * 0.45), MAT.metal, 0, -h * 0.2, 0);
    return g;
  };
  device(-0.48, 0.86, 0.56, 0.08, [0.5, 0.18]);
  add(top, box(0.92, 0.04, 0.4), MAT.organic, -0.48, 0.055, 0.12);
  device(0.24, 0.4, 0.54, 0.07, [0.6, 0.3]);
  device(0.68, 0.2, 0.38, 0.07, [0.6, 0.32]);
  return {
    root,
    update(t) {
      const Ht = 1.12 + 0.32 * Math.sin(t * 0.45);
      const base = -0.96, hs = Ht / 3, L = 0.95;
      const w = Math.sqrt(Math.max(0.01, L * L - hs * hs));
      let pi = 0;
      for (const b of bars) {
        const y0 = base + b.s * hs;
        if (b.k === 0) between(b.m, -w / 2, y0, w / 2, y0 + hs); else between(b.m, w / 2, y0, -w / 2, y0 + hs);
      }
      for (let s = 0; s <= 3; s++) {
        const y = base + s * hs;
        if (pi < pins.length) pins[pi++].position.set(-w / 2, y, 0);
        if (pi < pins.length) pins[pi++].position.set(w / 2, y, 0);
      }
      for (let s = 0; s < 3 && pi < pins.length; s++) pins[pi++].position.set(0, base + s * hs + hs / 2, 0);
      top.position.set(0, base + Ht + 0.035, 0);
      const p0 = [-0.62, -0.92], p1 = [0, base + hs / 2];
      const dx = p1[0] - p0[0], dy = p1[1] - p0[1], len = Math.hypot(dx, dy);
      const ux = dx / len, uy = dy / len;
      const bl = 0.42;
      between(barrel, p0[0], p0[1], p0[0] + ux * bl, p0[1] + uy * bl);
      barrel.position.z = 0;
      between(ram, p0[0] + ux * bl * 0.8, p0[1] + uy * bl * 0.8, p1[0], p1[1]);
    },
  };
}

// Stack: a tool board. Six rails, one per group, holding as many tools as
// that group has entries.
function toolRack(groups: StackGroup[]): Machine {
  const root = new Group();
  const n = groups.length;
  const gap = 0.44;
  const topY = (n - 1) * gap / 2;
  for (const x of [-1.5, 1.5]) add(root, cyl(0.04, n * gap + 0.4, 12), MAT.metal, x, 0, 0);
  const swing: { g: Group; k: number }[] = [];
  groups.forEach((grpData, r) => {
    const y = topY - r * gap;
    add(root, box(3.0, 0.045, 0.14), MAT.mixed, 0, y, 0);
    const count = (grpData.items ?? []).length;
    const kind = r % 3;
    for (let i = 0; i < count; i++) {
      const x = -1.2 + i * 0.5 + (r % 2) * 0.1;
      const tg = grp(root, x, y - 0.03, 0.09);
      if (kind === 0) {
        add(tg, cyl(0.06, 0.2, 8), MAT.organic, 0, -0.11, 0);
        add(tg, cyl(0.016, 0.16, 8), MAT.metal, 0, -0.29, 0);
        add(tg, box(0.045, 0.03, 0.01), MAT.metal, 0, -0.38, 0);
      } else if (kind === 1) {
        add(tg, box(0.05, 0.3, 0.03), MAT.metal, 0, -0.17, 0);
        add(tg, ext(discShape(0.07, { hex: 0.035 }), 0.035), MAT.metal, 0, -0.035, 0);
        add(tg, ext(discShape(0.05, { hex: 0.026 }), 0.035), MAT.metal, 0, -0.33, 0);
      } else {
        add(tg, box(0.03, 0.26, 0.03), MAT.metal, 0, -0.14, 0);
        add(tg, box(0.13, 0.03, 0.03), MAT.metal, 0.05, -0.27, 0);
        add(tg, box(0.12, 0.1, 0.06), MAT.organic, 0, -0.02, 0);
      }
      add(root, Zx(cyl(0.012, 0.16, 6)), MAT.metal, x, y - 0.03, 0.04);
      swing.push({ g: tg, k: r * 1.7 + i * 0.9 });
    }
  });
  return {
    root,
    update(t) {
      for (const s of swing) s.g.rotation.z = Math.sin(t * 0.7 + s.k) * 0.06;
    },
  };
}

// Education: an open ring binder with a page turning, a spiral-bound notebook
// for the exchange semester, and a drafting compass.
function binderDesk(): Machine {
  const root = new Group();
  const bg = grp(root, -0.25, 0.15, 0);
  add(bg, box(1.0, 1.35, 0.05), MAT.organic, -0.54, 0, 0);
  add(bg, box(1.0, 1.35, 0.05), MAT.organic, 0.54, 0, 0);
  add(bg, box(0.1, 1.35, 0.07), MAT.organic, 0, 0, 0);
  add(bg, box(0.94, 1.28, 0.14), MAT.organic, 0.53, 0, 0.09);
  add(bg, box(0.08, 1.05, 0.03), MAT.metal, 0.08, 0, 0.04);
  for (const y of [-0.42, 0, 0.42]) {
    const r = add(bg, torus(0.1, 0.014, 32), MAT.metal, 0.1, y, 0.12);
    r.rotation.x = Math.PI / 2;
  }
  const page = grp(bg, 0.08, 0, 0.2);
  add(page, box(0.92, 1.26, 0.025), MAT.organic, 0.48, 0, 0);
  for (let i = 0; i < 5; i++) add(page, box(0.6, 0.02, 0.026), MAT.mixed, 0.48 - (i % 2) * 0.06, 0.4 - i * 0.16, 0);

  const nb = grp(root, 1.25, -0.62, 0.05, 0.1);
  add(nb, box(0.82, 0.58, 0.06), MAT.organic);
  add(nb, box(0.78, 0.54, 0.1), MAT.organic, 0, -0.01, 0.05);
  const coil = add(nb, spring(0.045, 0.78, 15, 0.011), MAT.metal, 0, 0.3, 0.04);
  coil.rotation.z = Math.PI / 2;

  const cp = grp(root, -1.45, -0.2, 0.15);
  add(cp, cyl(0.03, 0.16, 12), MAT.metal, 0, 0.12, 0);
  add(cp, Zx(cyl(0.05, 0.06, 18)), MAT.metal);
  const legL = add(cp, box(0.035, 1, 0.03), MAT.metal);
  const legR = add(cp, box(0.035, 1, 0.03), MAT.metal);
  const lead = add(cp, cyl(0.012, 0.08, 8), MAT.organic);
  return {
    root,
    update(t) {
      const f = 0.5 - 0.5 * Math.cos(t * 0.35);
      page.rotation.y = -f * Math.PI;
      const open = 0.25 + 0.12 * Math.sin(t * 0.4);
      const L = 0.85;
      const lx = -Math.sin(open) * L, rx = Math.sin(open) * L, ly = -Math.cos(open) * L;
      between(legL, 0, 0, lx, ly);
      between(legR, 0, 0, rx, ly);
      lead.position.set(rx, ly - 0.03, 0);
    },
  };
}

// Contact: an envelope with a letter sliding out, held by a paper clip.
function envelope(): Machine {
  const root = new Group();
  add(root, box(1.7, 1.05, 0.06), MAT.organic, 0, -0.05, -0.08);
  const letter = grp(root, 0, 0, 0);
  add(letter, box(1.42, 0.92, 0.05), MAT.organic);
  for (let i = 0; i < 6; i++) add(letter, box(i === 5 ? 0.4 : 1.0 - (i % 3) * 0.12, 0.022, 0.052), MAT.mixed, -0.12 + (i % 3) * -0.04, 0.3 - i * 0.12, 0);
  add(letter, box(0.3, 0.024, 0.052), MAT.mixed, 0.42, -0.3, 0);
  add(root, ext(polyShape([[-0.85, -0.58], [0.85, -0.58], [0.85, 0.47], [0, -0.12], [-0.85, 0.47]]), 0.06), MAT.organic, 0, 0, 0.08);
  add(root, ext(polyShape([[-0.85, 0.47], [0.85, 0.47], [0, 1.0]]), 0.04), MAT.organic, 0, 0, -0.14);
  const clipPts = fillet([[0.06, -0.15], [0.06, 0.42], [-0.06, 0.42], [-0.06, -0.44], [0.1, -0.44], [0.1, 0.3], [-0.02, 0.3], [-0.02, -0.06]], [0.055, 0.055, 0.075, 0.075, 0.055, 0.055], 10).pts;
  const clipCurve = new CatmullRomCurve3(clipPts.map(([x, y]) => new V3(x * 1.3, y * 1.3, 0)), false, 'centripetal');
  add(root, wire(clipCurve, 220, 0.016, 8), MAT.metal, -0.6, 0.42, 0.16, -0.12);
  const stamp = grp(root, 0.6, 0.18, 0.12);
  add(stamp, box(0.3, 0.36, 0.03), MAT.organic);
  add(stamp, ext(discShape(0.09, { bore: 0.06 }), 0.032), MAT.mixed, 0.02, 0.02, 0);
  return {
    root,
    update(t) {
      const f = 0.5 - 0.5 * Math.cos(t * 0.45);
      letter.position.y = -0.08 + f * 0.62;
    },
  };
}

// Mjekrra Store: a shop, as a vending machine. Spiral coils move goods to the
// front, coins roll through the payment side: a store built end to end.
function vendingMachine(): Machine {
  const root = new Group();
  const D = 0.8;
  add(root, box(0.06, 2.5, D), MAT.mixed, -1.05, 0, 0);
  add(root, box(0.06, 2.5, D), MAT.mixed, 1.15, 0, 0);
  add(root, box(0.05, 2.4, D), MAT.mixed, 0.55, 0, 0);
  add(root, box(2.26, 0.06, D), MAT.mixed, 0.05, 1.25, 0);
  add(root, box(2.26, 0.08, D), MAT.mixed, 0.05, -1.25, 0);
  add(root, box(1.5, 1.7, 0.03), MAT.organic, -0.25, 0.3, 0.38);

  const pitch = 0.2, coilL = 1.4, x0 = -0.95;
  const rows: { coil: Group; goods: { g: Group; k: number }[] }[] = [];
  [0.85, 0.28, -0.29].forEach((y, r) => {
    add(root, box(1.52, 0.03, 0.7), MAT.mixed, -0.25, y - 0.2, 0);
    const holder = grp(root, -0.25, y - 0.07, 0, -Math.PI / 2);
    const coil = grp(holder);
    add(coil, spring(0.12, coilL, coilL / pitch, 0.014), MAT.metal);
    add(root, Zx(cyl(0.06, 0.2, 16)), MAT.metal, 0.47, y - 0.07, -0.25);
    const goods: { g: Group; k: number }[] = [];
    for (let k = 0; k < 6; k++) {
      if ((k + r) % 4 === 3) continue;
      const g = grp(root, 0, y - 0.185, 0);
      const kind = (k + r) % 3;
      if (kind === 0) {
        add(g, cyl(0.065, 0.2, 18), MAT.organic, 0, 0.1, 0);
        add(g, cyl(0.068, 0.035, 18), MAT.metal, 0, 0.215, 0);
      } else if (kind === 1) {
        add(g, lathe([[0, 0], [0.06, 0], [0.062, 0.16], [0.03, 0.2], [0.022, 0.26], [0, 0.26]]), MAT.organic);
        add(g, cyl(0.025, 0.03, 12), MAT.metal, 0, 0.26, 0);
      } else {
        add(g, box(0.15, 0.22, 0.14), MAT.organic, 0, 0.11, 0);
        add(g, box(0.07, 0.1, 0.06), MAT.mixed, 0, 0.1, 0);
      }
      goods.push({ g, k });
    }
    rows.push({ coil, goods });
  });
  // delivery chute and flap
  barBetween(root, MAT.mixed, -1.0, -0.62, 0.5, -0.9, 0.035, 0.7);
  add(root, box(1.3, 0.26, 0.04), MAT.organic, -0.25, -1.05, 0.38);

  // payment side: coin slot, a zigzag coin run, keypad, cash box
  add(root, box(0.04, 0.16, 0.2), MAT.metal, 0.85, 1.0, 0.3);
  for (let r = 0; r < 4; r++) for (let c = 0; c < 3; c++) add(root, box(0.1, 0.07, 0.05), MAT.mixed, 0.72 + c * 0.13, 0.7 - r * 0.1, 0.36);
  const zig: P2[] = [[0.85, 0.92], [1.05, 0.62], [0.68, 0.3], [1.05, -0.05], [0.68, -0.4], [0.88, -0.75]];
  for (let i = 0; i < zig.length - 1; i++) barBetween(root, MAT.metal, zig[i][0], zig[i][1] - 0.05, zig[i + 1][0], zig[i + 1][1] - 0.05, 0.02, 0.3);
  const run = sampler(zig);
  const coins: Mesh[] = [];
  for (let i = 0; i < 3; i++) coins.push(add(root, Zx(cyl(0.045, 0.02, 20)), MAT.metal));
  add(root, box(0.36, 0.3, 0.5), MAT.mixed, 0.86, -0.98, 0);
  for (let i = 0; i < 5; i++) add(root, cyl(0.06, 0.02, 18), MAT.metal, 0.82 + (i % 2) * 0.05, -1.08 + i * 0.022, 0);

  return {
    root,
    update(t) {
      const turn = t * 0.5;
      const shift = (turn / TAU) * pitch;
      for (const row of rows) {
        row.coil.rotation.y = turn;
        for (const gd of row.goods) {
          const u = wrap(gd.k * pitch + shift, 0, coilL);
          gd.g.position.x = x0 + u;
          gd.g.scale.setScalar(smooth(0, 0.06, u) * (1 - smooth(coilL - 0.08, coilL, u)) + 1e-3);
        }
      }
      coins.forEach((c, i) => {
        const f = wrap(t * 0.22 + i / 3, 0, 1);
        const p = run.at(f * run.total);
        c.position.set(p.x, p.y, 0.05);
        c.rotation.z = -f * 30;
        c.scale.setScalar(smooth(0, 0.05, f) * (1 - smooth(0.93, 1, f)) + 1e-3);
      });
    },
  };
}

// Internal apps at Sogody: sign-in as a pin-tumbler lock. The key lifts each
// pin stack to the shear line, the plug turns and the bolt draws back: an API
// that only lets the right request through to the business logic behind it.
function pinLock(): Machine {
  const root = new Group();
  const R = 0.27, plugL = 1.5, shear = R;
  // housing: body below and the pin tower above the plug
  add(root, box(1.6, 0.16, 0.6), MAT.mixed, 0, -R - 0.1, 0);
  add(root, box(1.6, 0.62, 0.6), MAT.mixed, 0, shear + 0.33, -0.02);
  add(root, Xx(pipe(R + 0.06, R + 0.01, plugL + 0.1, 36)), MAT.mixed, 0, 0, 0);
  add(root, Xx(cyl(R + 0.14, 0.08, 36)), MAT.metal, plugL / 2 + 0.06, 0, 0);
  const plug = grp(root);
  add(plug, Xx(pipe(R, 0.0, plugL, 36)), MAT.mixed);
  add(plug, box(plugL, 0.1, 0.07), MAT.organic, 0, -0.03, 0);

  // key: blade with cuts (bitting), shoulder and bow
  const pinsK = [0.22, 0.45, 0.68, 0.91, 1.14];
  const cuts = [0.06, 0.13, 0.03, 0.1, 0.07];
  const top0 = 0.13;
  const topAt = (x: number) => {
    let y = top0;
    if (x < 0.14) y = Math.min(y, 0.02 + x * 0.8);
    for (let i = 0; i < pinsK.length; i++) y = Math.min(y, top0 - Math.max(0, cuts[i] - Math.abs(x - pinsK[i]) * 0.75));
    return y;
  };
  const keyPts: P2[] = [[0, -0.1]];
  for (let x = 0; x <= 1.3001; x += 0.01) keyPts.push([x, topAt(x)]);
  keyPts.push([1.32, 0.18], [1.36, 0.18], [1.36, -0.16], [1.32, -0.16], [1.3, -0.1]);
  const keyShape = polyShape(keyPts);
  const key = grp(plug, 0, 0, 0);
  add(key, ext(keyShape, 0.05), MAT.metal, 0, -0.05, 0);
  const bow = ext(discShape(0.3, { bore: 0.08 }), 0.05);
  add(key, bow, MAT.metal, 1.62, -0.02, 0);

  // pin stacks: key pin, driver pin, spring
  const left = -plugL / 2;
  const fullX = left + 0.05;                      // key tip position when fully in
  const stacks = pinsK.map((pk, i) => {
    const x = fullX + pk;
    const keyLen = shear - (topAt(pk) - 0.05);
    const kp = add(plug, cyl(0.045, 1, 14), MAT.metal, x, 0, 0);
    const dp = add(root, cyl(0.045, 0.2, 14), MAT.metal, x, 0, 0);
    const sp = add(root, spring(0.04, 1, 7, 0.009), MAT.metal, x, 0, 0);
    kp.scale.y = keyLen;
    return { x, keyLen, kp, dp, sp, i };
  });
  // bolt drawn back by a tailpiece cam
  const bolt = add(root, box(0.9, 0.2, 0.3), MAT.metal, 0, -R - 0.42, 0);
  add(root, box(1.2, 0.04, 0.4), MAT.mixed, -0.2, -R - 0.56, 0);
  const cam = grp(root, left - 0.1, -0.05, 0);
  add(cam, box(0.08, 0.5, 0.08), MAT.metal, 0, -0.2, 0);
  add(cam, Zx(cyl(0.07, 0.1, 16)), MAT.metal);

  const towerTop = shear + 0.6;
  return {
    root,
    update(t) {
      const c = wrap(t * 0.16, 0, 1);
      const inK = smooth(0.0, 0.32, c) * (1 - smooth(0.78, 0.98, c));
      const turn = smooth(0.4, 0.55, c) * (1 - smooth(0.62, 0.74, c));
      const keyX = fullX + (1 - inK) * 1.55;      // tip position along the plug
      key.position.x = keyX;
      plug.rotation.x = turn * 0.9;
      for (const s of stacks) {
        const kx = s.x - keyX;
        const under = kx >= 0 && kx <= 1.32;
        const bottom = under ? topAt(kx) - 0.05 : -0.12;
        const kpTop = bottom + s.keyLen;
        s.kp.position.y = bottom + s.keyLen / 2;
        const driverBottom = Math.max(kpTop, -0.05);
        s.dp.position.y = driverBottom + 0.1;
        const springBottom = driverBottom + 0.2;
        const L = Math.max(0.05, towerTop - springBottom);
        s.sp.scale.y = L;
        s.sp.position.y = springBottom + L / 2;
      }
      cam.rotation.z = -turn * 0.9;
      bolt.position.x = -turn * 0.35;
    },
  };
}

// The intro, beside the name: the owner, scanned. A flat image that writes its
// density from a map made from a photo (public/scanner/portrait-density.jpg:
// the wall cut away, darker = denser), so it shows only under the scanner.
const PORTRAIT = { src: '/scanner/portrait-density.jpg', aspect: 400 / 481 };
function portrait(): Machine {
  const root = new Group();
  add(root, new PlaneGeometry(PORTRAIT.aspect * 2, 2), MAT.image);
  return { root, update() {} };
}

// Beside each company name (and the Mjekrra store's): the company's mark (the symbol only, never the
// name), made the same way as the portrait (public/scanner/logo-<id>.jpg, the
// background cut away), so it too shows only under the scanner. Each mark has
// its own map, so its own copy of the image material.
const LOGOS: Record<string, number> = {
  woosa: 192 / 130,
  sogody: 181 / 192,
  'golden-web': 189 / 192,
  'klan-kosova': 183 / 192,
  tactica: 192 / 111,
  'vision-agency': 166 / 192,
  mjekrra: 133 / 192,
};
const logoMats = new Map<string, ShaderMaterial>();
function logo(id: string): () => Machine {
  return () => {
    const root = new Group();
    let mat = logoMats.get(id);
    if (!mat) { mat = MAT.image.clone(); logoMats.set(id, mat); }
    add(root, new PlaneGeometry(LOGOS[id] * 2, 2), mat);
    return { root, update() {} };
  };
}

/* ------------------------------------------------------------------ */
/* catalogue: which machine sits behind which section, and where       */
/* ------------------------------------------------------------------ */

type Place = { x: number; y: number; w: number; h: number };
type Def = {
  anchor: string;          // id of the section element the machine sits behind
  rect?: string;           // what d/m are fractions of, if not the anchor's box
  label: string;           // shown in the lens readout: what the mechanism is
  make: () => Machine;
  tilt: P2;
  d: Place;                // desktop lens: fractions of the anchor box (x, y = centre; w, h = max share)
  f?: Place;               // desktop full scan: clear of the text column (defaults to d)
  m: Place;                // narrow screens
  focus?: P2;              // desktop: this local point lands where the lens rests before the pointer arrives
  start?: boolean;         // sit at the left edge of the box, not its centre (x is ignored)
};

type Box = { top: number; bottom: number; left: number; right: number };
type Pose = { x: number; y: number; s: number; box: Box };

type MachineItem = Def & {
  inst: Machine;
  outer: Group;
  size: V3;
  center: V3;
  lens: Pose | null;       // where it sits under the lens
  full: Pose | null;       // where it sits in a full scan
  docBox: Box | null;      // the box it currently covers
};

type DocRect = { left: number; top: number; width: number; height: number };

// Desktop lens placements fill the reading column, so whatever the lens covers
// shows a mechanism. In a full scan the job machines slide into the right
// gutter, past the text column (on a 1440 screen the job text column ends at
// about 0.79 of the article box); the copy is also knocked out on paper there.
const COL = { x: 0.52, w: 0.54 };            // job reading column, fractions of the article
const GUT = { x: 0.925, w: 0.23 };            // right gutter past it
const job = (h = 0.82): Pick<Def, 'd' | 'f' | 'm'> => ({
  d: { x: COL.x, y: 0.57, w: COL.w, h },
  f: { x: GUT.x, y: 0.64, w: GUT.w, h: 0.62 },
  m: { x: 0.5, y: 0.5, w: 0.95, h: 0.7 },
});

function catalogue(stack: StackGroup[]): Def[] {
  return [
    { anchor: 'intro', label: 'design, build, deploy, run', make: productionLine, tilt: [-0.16, 0.18],
      d: { x: 0.5, y: 0.34, w: 0.78, h: 0.62 }, m: { x: 0.5, y: 0.36, w: 1.0, h: 0.42 },
      focus: [-0.75 + 0.32, -0.55 + 1.44] },
    { anchor: 'woosa', label: 'payout splitter', make: splitTurbine, tilt: [-0.18, -0.22],
      d: { x: COL.x, y: 0.26, w: 0.4, h: 0.28 }, f: { x: GUT.x, y: 0.42, w: GUT.w, h: 0.22 }, m: { x: 0.5, y: 0.2, w: 0.92, h: 0.24 } },
    { anchor: 'woosa', label: 'catalog import rack', make: sortingRack, tilt: [-0.16, 0.25],
      d: { x: COL.x, y: 0.56, w: COL.w, h: 0.28 }, f: { x: GUT.x, y: 0.66, w: GUT.w, h: 0.2 }, m: { x: 0.5, y: 0.52, w: 0.92, h: 0.24 } },
    { anchor: 'woosa', label: 'job clock', make: clockTrain, tilt: [-0.12, -0.3],
      d: { x: COL.x, y: 0.85, w: 0.4, h: 0.27 }, f: { x: GUT.x, y: 0.88, w: GUT.w, h: 0.2 }, m: { x: 0.5, y: 0.84, w: 0.8, h: 0.28 } },
    { anchor: 'sogody', label: 'checkout line', make: checkoutMerge, tilt: [-0.18, 0.24], ...job() },
    { anchor: 'golden-web', label: 'a/b splitter', make: splitterGovernor, tilt: [-0.16, -0.2], ...job() },
    { anchor: 'klan-kosova', label: 'rotary press', make: printingPress, tilt: [-0.2, 0.26], ...job() },
    { anchor: 'tactica', label: 'integration hub', make: integrationHub, tilt: [-0.16, -0.22], ...job(0.86) },
    { anchor: 'vision-agency', label: 'scissor lift', make: scissorLift, tilt: [-0.14, 0.24], ...job(0.86) },
    { anchor: 'mjekrra', label: 'vending machine', make: vendingMachine, tilt: [-0.12, 0.3], ...job(1.0),
      f: { x: GUT.x, y: 0.62, w: GUT.w, h: 0.66 } },
    { anchor: 'sogody-internal', label: 'sign-in lock', make: pinLock, tilt: [-0.22, -0.3], ...job(1.0),
      f: { x: GUT.x, y: 0.62, w: GUT.w, h: 0.66 } },
    { anchor: 'intro', rect: 'portrait-slot', label: 'portrait', make: portrait, tilt: [0, 0],
      d: { x: 0.5, y: 0.5, w: 1, h: 1 }, m: { x: 0.5, y: 0.5, w: 1, h: 1 } },
    ...Object.keys(LOGOS).map((id): Def => ({
      anchor: id, rect: `logo-slot:${id}`, label: 'logo', make: logo(id), tilt: [0, 0], start: true,
      d: { x: 0, y: 0.5, w: 1, h: 1 }, m: { x: 0, y: 0.5, w: 1, h: 1 },
    })),
    { anchor: 'stack', label: 'tool board', make: () => toolRack(stack), tilt: [-0.14, -0.18],
      d: { x: 0.56, y: 0.56, w: 0.62, h: 0.74 }, m: { x: 0.5, y: 0.56, w: 1.0, h: 0.7 } },
    { anchor: 'education', label: 'ring binder', make: binderDesk, tilt: [-0.22, 0.2],
      d: { x: 0.56, y: 0.56, w: 0.56, h: 0.8 }, m: { x: 0.5, y: 0.5, w: 1.0, h: 0.6 } },
    { anchor: 'contact', label: 'envelope', make: envelope, tilt: [-0.16, -0.2],
      d: { x: 0.5, y: 0.5, w: 0.46, h: 0.8 }, m: { x: 0.5, y: 0.5, w: 0.95, h: 0.6 } },
  ];
}

// onReady: called once the portrait's map has loaded (it draws nothing before)
export function buildMachines(materials: DensityMaterials, stack: StackGroup[], onReady?: () => void) {
  MAT = materials;
  const loader = new TextureLoader();
  loader.load(PORTRAIT.src, (t) => { materials.image.uniforms.tP.value = t; onReady?.(); });
  logoMats.clear();
  const list: MachineItem[] = catalogue(stack).map((def) => {
    const inst = def.make();
    const outer = new Group();
    const tilt = new Group();
    tilt.rotation.set(def.tilt[0], def.tilt[1], 0);
    inst.update(0);
    inst.root.updateMatrixWorld(true);
    const bb = new Box3().setFromObject(inst.root);
    const size = bb.getSize(new V3());
    const center = bb.getCenter(new V3());
    inst.root.position.set(-center.x, -center.y, -center.z);
    tilt.add(inst.root);
    outer.add(tilt);
    return { ...def, inst, outer, size, center, lens: null, full: null, docBox: null };
  });
  logoMats.forEach((m, id) => loader.load(`/scanner/logo-${id}.jpg`, (t) => { m.uniforms.tP.value = t; onReady?.(); }));

  return {
    list,
    add(scene: Scene) { for (const it of list) scene.add(it.outer); },
    // rest: the document point the lens rests on before the pointer arrives
    layout(rectFor: (id: string) => DocRect | null, narrow: boolean, rest: { x: number; y: number } | null) {
      const pose = (it: MachineItem, r: DocRect, p: Place, focus: boolean): Pose => {
        const s = Math.min((p.w * r.width) / it.size.x, (p.h * r.height) / it.size.y);
        let x = it.start ? r.left + (it.size.x * s) / 2 : r.left + p.x * r.width, y = r.top + p.y * r.height;
        if (focus && it.focus && rest) {
          // put the focus point (after the tilt) on the resting point
          const v = new V3(it.focus[0] - it.center.x, it.focus[1] - it.center.y, 0)
            .applyEuler(new Euler(it.tilt[0], it.tilt[1], 0)).multiplyScalar(s);
          x = rest.x - v.x;
          y = rest.y + v.y;
        }
        const hw = it.size.x * s * 0.62, hh = it.size.y * s * 0.62;
        return { x, y, s, box: { top: y - hh, bottom: y + hh, left: x - hw, right: x + hw } };
      };
      for (const it of list) {
        const r = rectFor(it.rect ?? it.anchor);
        if (!r) { it.outer.visible = false; it.lens = it.full = it.docBox = null; continue; }
        it.lens = pose(it, r, narrow ? it.m : it.d, !narrow);
        it.full = narrow || !it.f ? it.lens : pose(it, r, it.f, false);
        it.docBox = it.lens.box;
        it.outer.position.set(it.lens.x, -it.lens.y, 0);
        it.outer.scale.setScalar(it.lens.s);
        it.outer.visible = true;
      }
    },
    // e: 0 under the lens, 1 in a full scan; machines with a full-scan pose slide to it.
    // Returns how many machines are in the view band.
    update(t: number, viewTop: number, viewBottom: number, e = 0) {
      let n = 0;
      for (const it of list) {
        if (!it.lens || !it.full) continue;
        const a = it.lens, b = it.full;
        const k = a === b ? 0 : e;
        const box = k < 0.5 ? a.box : b.box;
        it.docBox = box;
        const top = Math.min(a.box.top, b.box.top), bottom = Math.max(a.box.bottom, b.box.bottom);
        const vis = bottom > viewTop && top < viewBottom;
        it.outer.visible = vis;
        if (!vis) continue;
        n++;
        it.outer.position.set(a.x + (b.x - a.x) * k, -(a.y + (b.y - a.y) * k), 0);
        it.outer.scale.setScalar(a.s + (b.s - a.s) * k);
        it.inst.update(t);
      }
      return n;
    },
    // the machine nearest a document point, within one anchor
    nearest(anchor: string, x: number, y: number): MachineItem | null {
      let best: MachineItem | null = null, bd = Infinity;
      for (const it of list) {
        if (it.anchor !== anchor || !it.docBox) continue;
        const cx = (it.docBox.left + it.docBox.right) / 2, cy = (it.docBox.top + it.docBox.bottom) / 2;
        const d = Math.hypot(cx - x, cy - y);
        if (d < bd) { bd = d; best = it; }
      }
      return best;
    },
  };
}
