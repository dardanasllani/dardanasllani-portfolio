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
  ExtrudeGeometry,
  Float32BufferAttribute,
  Group,
  LatheGeometry,
  Material,
  Mesh,
  Object3D,
  PlaneGeometry,
  Scene,
  ShaderMaterial,
  Shape,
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

const smooth = (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const wrap = (x: number, a: number, b: number) => a + ((((x - a) % (b - a)) + (b - a)) % (b - a));

/* ------------------------------------------------------------------ */
/* shapes for the figures                                               */
/* ------------------------------------------------------------------ */

// a rectangle outline, corners rounded by r (0: square)
function rrShape(w: number, h: number, r = 0) {
  const s = new Shape(), x = -w / 2, y = -h / 2;
  if (r <= 0) {
    s.moveTo(x, y); s.lineTo(x + w, y); s.lineTo(x + w, y + h); s.lineTo(x, y + h); s.closePath();
    return s;
  }
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y); s.absarc(x + w - r, y + r, r, -Math.PI / 2, 0, false);
  s.lineTo(x + w, y + h - r); s.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2, false);
  s.lineTo(x + r, y + h); s.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI, false);
  s.lineTo(x, y + r); s.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5, false);
  return s;
}
const rrect = (w: number, h: number, r: number, d: number) => ext(rrShape(w, h, r), d, 4);

// a rectangular frame: the outline with a hole t in from its edge
function frame(w: number, h: number, t: number, d: number, r = 0) {
  const s = rrShape(w, h, r);
  s.holes.push(rrShape(w - 2 * t, h - 2 * t, Math.max(0, r - t)));
  return ext(s, d, 4);
}

// a case as an X-ray shows one: its walls an outline, its face a thin plate
function shell(p: Object3D, w: number, h: number, r: number, d: number, x = 0, y = 0, z = 0) {
  add(p, frame(w, h, 0.05, d, r), MAT.organic, x, y, z);
  add(p, rrect(w - 0.06, h - 0.06, Math.max(0, r - 0.03), 0.012), MAT.organic, x, y, z);
}

// a ring sector between radii r0 and r1, angles a0 to a1
function sectorShape(r0: number, r1: number, a0: number, a1: number) {
  const s = new Shape();
  s.moveTo(Math.cos(a0) * r1, Math.sin(a0) * r1);
  s.absarc(0, 0, r1, a0, a1, false);
  s.lineTo(Math.cos(a1) * r0, Math.sin(a1) * r0);
  s.absarc(0, 0, r0, a1, a0, true);
  s.closePath();
  return s;
}

// a capsule along y: radius r, straight part L
function capsule(r: number, L: number) {
  const prof: P2[] = [];
  for (let i = 0; i <= 5; i++) { const a = -Math.PI / 2 + (i / 5) * (Math.PI / 2); prof.push([Math.cos(a) * r, -L / 2 + Math.sin(a) * r]); }
  for (let i = 0; i <= 5; i++) { const a = (i / 5) * (Math.PI / 2); prof.push([Math.cos(a) * r, L / 2 + Math.sin(a) * r]); }
  return lathe(prof, 16);
}

// a flat arrowhead pointing along +x, its tip at the origin
const headShape = (len: number, w: number, d: number) => ext(polyShape([[-len, -w / 2], [0, 0], [-len, w / 2]]), d, 1);

// an arrow in the parent's plane from (x0, y0) to (x1, y1): shaft and head
function arrow(p: Object3D, mat: Material, x0: number, y0: number, x1: number, y1: number, w = 0.065, head = 0.18, d = 0.12) {
  const L = Math.hypot(x1 - x0, y1 - y0);
  const g = grp(p, x0, y0, 0, Math.atan2(y1 - y0, x1 - x0));
  add(g, box(L - head, w, d), mat, (L - head) / 2, 0, 0);
  add(g, headShape(head, head, d), mat, L, 0, 0);
  return g;
}

// the clip of a value: 0 below a, 1 above b
const clip01 = (x: number) => Math.max(0, Math.min(1, x));

/* ------------------------------------------------------------------ */
/* figures: one computer-science figure per section                    */
/* Dense parts (chips, nodes, platters, heads) are metal and read blue; */
/* boards and blocks are mixed and read green; thin links and cases    */
/* are organic and read orange.                                         */
/* ------------------------------------------------------------------ */

// Intro: an open laptop as a bag scanner sees it, the base flat towards the
// viewer and the lid leaning back behind it. Battery cells under the palm
// rest, the board with its chips, an SSD, and a heat pipe from the processor
// to a fin stack and a spinning fan. On desktop it sits under the name, in
// the block with the lede and the intro copy.
function laptop(): Machine {
  const root = new Group();
  const { organic: light, mixed: mid, metal: dense } = MAT;
  const W = 3.6, D = 2.1;
  // base: the case, the trackpad on top, the battery cells under the palm rest
  shell(root, W, D, 0.14, 0.12, 0, -D / 2, 0);
  add(root, rrect(1.15, 0.6, 0.06, 0.02), light, 0, -1.68, 0.08);
  for (let i = 0; i < 4; i++) add(root, rrect(0.72, 0.48, 0.04, 0.12), dense, -1.17 + i * 0.78, -1.68, -0.02);
  // the board, the processor on its substrate, memory, a controller
  add(root, box(2.5, 1.05, 0.035), mid, 0.35, -0.68, 0.01);
  const CPU: P2 = [-0.3, -0.62];
  add(root, box(0.56, 0.56, 0.03), mid, CPU[0], CPU[1], 0.04);
  add(root, box(0.4, 0.4, 0.07), dense, CPU[0], CPU[1], 0.06);
  for (const y of [-0.42, -0.8]) add(root, box(0.42, 0.15, 0.05), dense, 0.42, y, 0.04);
  add(root, box(0.22, 0.22, 0.05), dense, 1.0, -0.42, 0.04);
  // SSD: a stick with its flash chips
  add(root, box(0.8, 0.22, 0.03), mid, 1.12, -0.95, 0.05);
  for (const x of [0.9, 1.13, 1.36]) add(root, box(0.17, 0.14, 0.04), dense, x, -0.95, 0.07);
  // the fan, its fin stack towards the hinge, the heat pipe from the processor
  const F: P2 = [-1.2, -0.62];
  add(root, Zx(pipe(0.4, 0.36, 0.08, 40)), light, F[0], F[1], 0.02);
  const fan = grp(root, F[0], F[1], 0.02);
  add(fan, Zx(cyl(0.1, 0.09, 18)), dense);
  for (let i = 0; i < 11; i++) { const a = (i / 11) * TAU; add(fan, box(0.2, 0.045, 0.05), light, Math.cos(a) * 0.21, Math.sin(a) * 0.21, 0, a + 0.7); }
  for (let i = 0; i < 9; i++) add(root, box(0.03, 0.17, 0.2), dense, -1.58 + i * 0.075, -0.12, 0.03);
  barBetween(root, dense, CPU[0], CPU[1], -0.75, -0.18, 0.07, 0.04, 0.08);
  barBetween(root, dense, -0.75, -0.18, -1.6, -0.18, 0.07, 0.04, 0.08);
  // ports on both sides
  for (const [x, y] of [[-1.76, -0.55], [-1.76, -0.85], [1.76, -0.6]] as P2[]) add(root, box(0.1, 0.18, 0.08), dense, x, y, 0);
  // the hinge, then the lid leaning back: case, panel, camera
  add(root, Xx(cyl(0.05, 3.2, 14)), dense, 0, 0.02, 0);
  const lid = grp(root, 0, 0.02, 0);
  lid.rotation.x = -1.2;
  const LH = 2.25;
  shell(lid, W, LH, 0.14, 0.05, 0, LH / 2, -0.03);
  add(lid, box(W - 0.26, LH - 0.32, 0.012), mid, 0, LH / 2 + 0.04, 0.01);
  add(lid, Zx(cyl(0.05, 0.04, 14)), dense, 0, LH - 0.08, 0.01);
  return { root, update(t) { fan.rotation.z = -t * 1.4; } };
}

// Woosa, marketplace payments: a tree. A webhook event drops into the root
// and travels down every branch at once to the leaves it updates: the
// balance, the payout and the reserve.
function eventTree(): Machine {
  const root = new Group();
  const { organic: light, mixed: mid, metal: dense } = MAT;
  const top: P2 = [0, 0.9];
  const mids: P2[] = [[-0.78, -0.1], [0.78, -0.1]];
  const leaves: { p: P2; up: number }[] = [{ p: [-1.22, -1.1], up: 0 }, { p: [-0.34, -1.1], up: 0 }, { p: [0.78, -1.1], up: 1 }];
  // the inlet the events come down, the branches, the nodes
  add(root, pipe(0.1, 0.075, 0.6, 24), light, 0, 1.52, 0);
  for (const m of mids) barBetween(root, light, top[0], top[1], m[0], m[1], 0.07, 0.12, -0.02);
  for (const l of leaves) barBetween(root, light, mids[l.up][0], mids[l.up][1], l.p[0], l.p[1], 0.07, 0.12, -0.02);
  for (const p of [top, ...mids]) add(root, Zx(cyl(0.2, 0.22, 30)), dense, p[0], p[1], 0);
  // the leaves: dense frames, each with its own mark
  const leafG = leaves.map((l, i) => {
    const g = grp(root, l.p[0], l.p[1], 0);
    add(g, frame(0.56, 0.4, 0.07, 0.22, 0.06), dense);
    if (i === 0) for (const y of [0.05, -0.05]) add(g, box(0.3, 0.035, 0.12), mid, 0, y, 0);    // balance: a ledger
    if (i === 1) {                                                                              // payout: money out
      add(g, box(0.05, 0.12, 0.12), mid, 0, 0.04, 0);
      add(g, ext(polyShape([[-0.09, -0.02], [0.09, -0.02], [0, -0.11]]), 0.12, 1), mid);
    }
    if (i === 2) { add(g, frame(0.24, 0.18, 0.035, 0.12), mid); add(g, Zx(cyl(0.03, 0.12, 12)), mid); }   // reserve: a vault
    return g;
  });
  const ev = leaves.map(() => add(root, capsule(0.07, 0.1), mid));
  const P = 4.2;
  return {
    root,
    update(t) {
      const f = (t % P) / P;
      const gone = smooth(0.8, 0.86, f), hit = smooth(0.8, 0.86, f) * (1 - smooth(0.88, 1, f));
      leaves.forEach((l, i) => {
        const e = ev[i], m = mids[l.up];
        let x: number, y: number, a = 0;
        if (f < 0.3) {
          x = top[0];
          y = 1.85 - (1.85 - top[1]) * smooth(0, 0.28, f);
        } else if (f < 0.58) {
          const u = smooth(0.3, 0.55, f);
          x = top[0] + (m[0] - top[0]) * u; y = top[1] + (m[1] - top[1]) * u;
          a = Math.atan2(m[1] - top[1], m[0] - top[0]) - Math.PI / 2;
        } else {
          const u = smooth(0.58, 0.8, f);
          x = m[0] + (l.p[0] - m[0]) * u; y = m[1] + (l.p[1] - m[1]) * u;
          a = Math.atan2(l.p[1] - m[1], l.p[0] - m[0]) - Math.PI / 2;
        }
        e.position.set(x, y, 0.16);
        e.rotation.z = a;
        // one event, then one per branch, then one per leaf
        e.visible = (f < 0.3 ? i === 0 : f < 0.58 ? i !== 1 : true) && gone < 1;
        e.scale.setScalar(1 - gone * 0.8);
        leafG[i].scale.setScalar(1 + 0.12 * hit);
      });
    },
  };
}

// Woosa, supplier catalog imports: a token bucket. A tap drips tokens into
// the bucket at a steady pace; batches queue at a gate, and each batch goes
// through only by spending a token, so imports keep to the rate limit.
function tokenBucket(): Machine {
  const root = new Group();
  const { organic: light, mixed: mid, metal: dense } = MAT;
  const TY = -0.95, BK: P2 = [-0.85, 0.3], GX = -0.14;
  // the tap
  add(root, pipe(0.09, 0.06, 0.5, 20), light, BK[0], 1.38, 0);
  add(root, box(0.26, 0.12, 0.2), dense, BK[0], 1.12, 0);
  add(root, cyl(0.04, 0.1, 12), dense, BK[0], 1.01, 0);
  // the bucket: a wall, a shorter wall with the spout under it, a floor
  add(root, box(0.06, 0.62, 0.42), light, BK[0] - 0.33, BK[1], 0);
  add(root, box(0.06, 0.5, 0.42), light, BK[0] + 0.33, BK[1] + 0.06, 0);
  add(root, box(0.72, 0.06, 0.42), light, BK[0], BK[1] - 0.31, 0);
  const slotY = (j: number) => BK[1] - 0.245 + j * 0.085;
  // the chute from the spout to the gate's slot
  const S0: P2 = [BK[0] + 0.45, slotY(0) - 0.05], S1: P2 = [GX, -0.36];
  barBetween(root, light, S0[0], S0[1] - 0.06, S1[0] + 0.08, S1[1] - 0.02, 0.035, 0.3, 0);
  // the gate: a post with a token slot, and an arm across the track
  add(root, box(0.09, 0.45, 0.14), dense, GX, TY + 0.225, -0.1);
  add(root, box(0.2, 0.12, 0.2), dense, GX, -0.44, -0.1);
  const arm = grp(root, GX, -0.72, 0.06);
  add(arm, box(0.62, 0.05, 0.06), mid, 0.31, 0, 0);
  add(root, box(3.6, 0.04, 0.34), light, 0.15, TY - 0.02, 0);
  // tokens: three places in the bucket, one falling, one on its way out
  const tok = () => add(root, cyl(0.13, 0.065, 20), dense);
  const stack = [tok(), tok(), tok()], fall = tok(), out = tok();
  // batches: crates of items
  const batches = Array.from({ length: 6 }, () => {
    const g = grp(root);
    add(g, box(0.4, 0.3, 0.3), light, 0, 0.15, 0);
    for (let i = 0; i < 3; i++) add(g, box(0.08, 0.13, 0.2), mid, -0.11 + i * 0.11, 0.13, 0);
    return g;
  });
  const T = 1.6;
  return {
    root,
    update(t) {
      const k = Math.floor(t / T), f = t / T - k;
      // a token drips in, then the bottom one leaves through the spout
      const leaving = f >= 0.45 && f < 0.7, d = smooth(0.45, 0.6, f);
      stack[0].visible = !leaving;
      stack[0].position.set(BK[0], slotY(0), 0);
      stack[1].position.set(BK[0], slotY(leaving ? 1 - d : 1), 0);
      stack[2].visible = (f >= 0.3 && f < 0.45) || leaving;
      stack[2].position.set(BK[0], slotY(leaving ? 2 - d : 2), 0);
      fall.visible = f < 0.3;
      const q = Math.min(1, f / 0.3);
      fall.position.set(BK[0], 0.96 - (0.96 - slotY(2)) * q * q, 0);
      out.visible = leaving;
      const u = smooth(0.45, 0.7, f);
      if (u < 0.35) {
        const v = u / 0.35;
        out.position.set(BK[0] + (S0[0] - BK[0]) * v, slotY(0) + (S0[1] - slotY(0)) * v, 0);
        out.rotation.z = 0;
      } else {
        const v = (u - 0.35) / 0.65;
        out.position.set(S0[0] + (S1[0] - S0[0]) * v, S0[1] + (S1[1] - S0[1]) * v, 0);
        out.rotation.z = Math.atan2(S1[1] - S0[1], S1[0] - S0[0]);
      }
      // the token in the slot lifts the arm; the front batch goes through
      arm.rotation.z = smooth(0.7, 0.78, f) * (1 - smooth(0.92, 1, f)) * 1.45;
      const shift = k + smooth(0.74, 0.92, f);
      batches.forEach((g, j) => {
        const p = wrap(j - shift, -2, 4);
        const x = p >= 0 ? 0.7 + p * 0.5 : p >= -1 ? 0.7 + p * 1.2 : -0.5 + (p + 1) * 0.8;
        g.position.set(x, TY, 0);
        g.scale.setScalar(Math.max(1e-3, smooth(-2, -1.4, p) * (1 - smooth(2.2, 2.9, p))));
      });
    },
  };
}

// Woosa, background jobs: a ring buffer. A circular queue of slots turns
// past the write pointer, where new jobs drop in, to the read pointer, where
// worker arms take them off one at a time. Some slots come round empty.
function ringBuffer(): Machine {
  const root = new Group();
  const { organic: light, mixed: mid, metal: dense } = MAT;
  const N = 12, R0 = 0.56, R1 = 0.92, RM = (R0 + R1) / 2, C: P2 = [0, 0.2];
  const AW = Math.PI / 2, w = 0.32;                 // the write pointer's angle; turn rate (rad/s)
  const ring = grp(root, C[0], C[1], 0);
  add(ring, Zx(cyl(0.14, 0.28, 24)), dense);
  for (let i = 0; i < 3; i++) { const a = (i / 3) * TAU; barBetween(ring, light, 0, 0, Math.cos(a) * R0, Math.sin(a) * R0, 0.06, 0.12); }
  for (let i = 0; i < N; i++) {
    const a0 = (i / N) * TAU + 0.05, a1 = ((i + 1) / N) * TAU - 0.05;
    const s = sectorShape(R0, R1, a0, a1);
    s.holes.push(sectorShape(R0 + 0.05, R1 - 0.05, a0 + 0.06, a1 - 0.06));
    add(ring, ext(s, 0.14, 10), mid);
  }
  // in: a chute and the write pointer at the top; out: the read pointer and
  // three workers below
  add(root, pipe(0.11, 0.085, 0.4, 24), light, C[0], C[1] + R1 + 0.3, 0);
  add(root, headShape(0.16, 0.2, 0.1), dense, -0.2, C[1] + R1 + 0.08, 0, -Math.PI / 2 + 0.6);
  const RP: P2 = [C[0], C[1] - R1 - 0.08];
  add(root, headShape(0.16, 0.2, 0.1), dense, RP[0], RP[1] + 0.02, 0, Math.PI / 2);
  const workers: P2[] = [[-1.28, -0.62], [0, -1.32], [1.28, -0.62]];
  for (const p of workers) {
    barBetween(root, light, RP[0], RP[1] - 0.12, p[0], p[1], 0.06, 0.12, -0.05);
    add(root, rrect(0.4, 0.3, 0.05, 0.26), mid, p[0], p[1], 0);
    add(root, box(0.14, 0.12, 0.3), dense, p[0], p[1], 0);
  }
  const jobs = Array.from({ length: N }, () => add(root, box(0.17, 0.12, 0.2), dense));
  const filled = (i: number, lap: number) => (((i * 7 + lap * 3) % 5) + 5) % 5 !== 0;
  const IN = 0.55, OUT = 0.7, TOP = C[1] + R1 + 0.5;
  return {
    root,
    update(t) {
      ring.rotation.z = -w * t;
      for (let i = 0; i < N; i++) {
        // how far the slot has come round since it last passed the write pointer
        const v = AW - ((i + 0.5) / N) * TAU + w * t, lap = Math.floor(v / TAU), s = v - lap * TAU;
        const th = AW - s, job = jobs[i];
        job.scale.setScalar(1);
        if (s < Math.PI) {
          job.visible = filled(i, lap);
          job.position.set(C[0] + Math.cos(th) * RM, C[1] + Math.sin(th) * RM, 0);
          job.rotation.z = th;
        } else if (s < Math.PI + OUT) {
          // taken off at the read pointer, carried to a worker
          const u = smooth(0, 1, (s - Math.PI) / OUT), p = workers[(((i + lap) % 3) + 3) % 3];
          job.visible = filled(i, lap);
          job.position.set(RP[0] + (p[0] - RP[0]) * u, RP[1] + (p[1] - RP[1]) * u, 0.05);
          job.rotation.z = -Math.PI / 2 * (1 - u);
          job.scale.setScalar(Math.max(1e-3, 1 - smooth(0.8, 1, u)));
        } else if (s > TAU - IN) {
          // dropping down the chute to meet the slot at the write pointer
          const u = (s - (TAU - IN)) / IN;
          job.visible = filled(i, lap + 1);
          job.position.set(C[0], TOP - (TOP - (C[1] + RM)) * u * u, 0);
          job.rotation.z = AW;
        } else job.visible = false;
      }
    },
  };
}

// Sogody, checkout: a hash table. Payments slide into the hash, which sends
// each one to its own bucket in a column. A retried payment hashes to the
// slot it already filled and bounces off, so it is processed once.
function hashTable(): Machine {
  const root = new Group();
  const { organic: light, mixed: mid, metal: dense } = MAT;
  const HX = -0.72, HY = 0.1, BX = 1.38, NB = 6;
  const by = (b: number) => 1.0 - b * 0.4;
  // the ramp, the hash block and its core
  const P0: P2 = [-1.95, 1.2], P1: P2 = [HX - 0.36, HY + 0.26];
  barBetween(root, light, P0[0], P0[1] - 0.13, P1[0], P1[1] - 0.13, 0.04, 0.34);
  add(root, rrect(0.62, 0.56, 0.06, 0.36), mid, HX, HY, 0);
  const core = add(root, box(0.24, 0.24, 0.4), dense, HX, HY, 0);
  // lanes out to the buckets, and the buckets: shelves open to the left
  const OUT: P2 = [HX + 0.31, HY];
  for (let b = 0; b < NB; b++) {
    barBetween(root, light, OUT[0], OUT[1], BX - 0.36, by(b), 0.045, 0.1, -0.1);
    add(root, box(0.6, 0.04, 0.32), mid, BX, by(b) - 0.15, 0);
    add(root, box(0.04, 0.36, 0.32), mid, BX + 0.3, by(b) + 0.05, 0);
  }
  add(root, box(0.6, 0.04, 0.32), mid, BX, by(0) + 0.25, 0);
  // payments: a card with a chip
  const card = () => {
    const g = grp(root);
    add(g, box(0.34, 0.2, 0.05), light);
    add(g, box(0.09, 0.07, 0.07), dense, -0.08, 0.02, 0);
    return g;
  };
  const rest = Array.from({ length: NB }, card), mover = card();
  const keys = [2, 4, 0, 2, 5, 1, 4, 3];
  const first = new Map<number, number>();
  keys.forEach((k, e) => { if (!first.has(k)) first.set(k, e); });
  const E = 1.6, END = keys.length * E, CYCLE = END + 1.6;
  const ramp = Math.atan2(P1[1] - P0[1], P1[0] - P0[0]);
  return {
    root,
    update(t) {
      const c = t % CYCLE, e = Math.floor(c / E), tau = c - e * E;
      const fade = 1 - smooth(END, END + 0.8, c);
      for (let b = 0; b < NB; b++) {
        const fe = first.get(b)!;
        rest[b].visible = (fe < e || (fe === e && tau >= 1.35)) && fade > 0.005;
        rest[b].position.set(BX - 0.03, by(b) - 0.03, 0);
        rest[b].scale.setScalar(Math.max(1e-3, fade));
      }
      core.scale.setScalar(1);
      mover.visible = e < keys.length && tau < 1.5 && (tau < 0.6 || tau >= 0.85);
      if (e >= keys.length) return;
      const b = keys[e], dup = first.get(b)! < e;
      const mouth: P2 = [BX - 0.37, by(b) - 0.03];
      mover.scale.setScalar(1);
      mover.rotation.z = 0;
      if (tau < 0.6) {
        const u = Math.pow(tau / 0.6, 1.6);
        mover.position.set(P0[0] + (P1[0] - P0[0]) * u, P0[1] + (P1[1] - P0[1]) * u, 0.05);
        mover.rotation.z = ramp;
      } else if (tau < 0.85) {
        core.scale.setScalar(1 + 0.2 * smooth(0.6, 0.68, tau) * (1 - smooth(0.76, 0.85, tau)));
      } else if (!dup) {
        const u = smooth(0.85, 1.35, tau);
        const v = Math.min(1, u / 0.7), z = Math.max(0, (u - 0.7) / 0.3);
        const x = u < 0.7 ? OUT[0] + (mouth[0] - OUT[0]) * v : mouth[0] + (BX - 0.03 - mouth[0]) * z;
        const y = u < 0.7 ? OUT[1] + (mouth[1] - OUT[1]) * v : mouth[1];
        mover.position.set(x, y, 0.05);
      } else {
        // the retry: up to its own filled slot, a bounce, then off the table
        const u = smooth(0.85, 1.1, tau), back = smooth(1.1, 1.5, tau);
        const x = OUT[0] + (mouth[0] - OUT[0]) * u - 0.4 * back;
        const y = OUT[1] + (mouth[1] - OUT[1]) * u - 0.35 * back * back;
        mover.position.set(x, y, 0.05);
        mover.rotation.z = 0.5 * back;
        mover.scale.setScalar(Math.max(1e-3, 1 - smooth(1.25, 1.5, tau)));
      }
    },
  };
}

// Golden Web, A/B tests: a git branch graph. Commits run along main; an
// experiment branches into A and B, traffic runs through both while each
// gathers a score, and the winner merges back into main while the loser is
// left behind.
function branchGraph(): Machine {
  const root = new Group();
  const { organic: light, mixed: mid, metal: dense } = MAT;
  const LA = 1.0, LB = -1.0;
  const pts: Record<string, P2> = {
    m0: [-1.5, 0], m1: [-1.0, 0], m2: [-0.5, 0], m3: [0.5, 0], m4: [1.0, 0], m5: [1.5, 0],
    a1: [0, LA], a2: [0.5, LA], b1: [0, LB], b2: [0.5, LB],
  };
  // when each commit appears, and when each edge grows (shares of the
  // cycle; -1: main so far, always there)
  const at: Record<string, number> = { m0: -1, m1: -1, m2: -1, m3: -1, a1: 0.1, b1: 0.1, a2: 0.2, b2: 0.2, m4: 0.68, m5: 0.82 };
  const edgeDefs: [string, string, number, number][] = [
    ['m0', 'm1', -1, -1], ['m1', 'm2', -1, -1], ['m2', 'm3', -1, -1], ['m2', 'a1', 0.05, 0.1], ['m2', 'b1', 0.05, 0.1],
    ['a1', 'a2', 0.15, 0.2], ['b1', 'b2', 0.15, 0.2], ['m3', 'm4', 0.62, 0.68], ['a2', 'm4', 0.6, 0.68], ['m4', 'm5', 0.78, 0.82],
  ];
  const edges = edgeDefs.map(([a, b, s, e]) => ({ a, b, s, e, lose: a[0] === 'b' || b[0] === 'b', m: add(root, box(0.08, 1, 0.14), light, 0, 0, -0.03) }));
  const nodes = Object.keys(pts).map((k) => {
    const g = grp(root, pts[k][0], pts[k][1], 0);
    add(g, Zx(cyl(0.15, 0.22, 26)), dense);
    if (k === 'm4') add(g, Zx(pipe(0.24, 0.2, 0.08, 32)), light);          // the merge commit
    return { k, g };
  });
  // each branch's score, and the traffic running through it
  const score = [LA, LB].map((y) => ({ y, m: add(root, box(0.12, 1, 0.12), mid) }));
  const dots = [LA, LA, LA, LB, LB, LB].map((y, i) => ({ y, k: i % 3, m: add(root, box(0.07, 0.07, 0.07), mid) }));
  const P = 12;
  return {
    root,
    update(t) {
      const u = (t % P) / P;
      const out = 1 - smooth(0.94, 1, u), lose = smooth(0.7, 0.78, u);
      for (const n of nodes) {
        const s = at[n.k] < 0 ? 1 : smooth(at[n.k], at[n.k] + 0.03, u) * out * (n.k[0] === 'b' ? 1 - 0.6 * lose : 1);
        n.g.visible = s > 0.005;
        n.g.scale.setScalar(Math.max(1e-3, s));
      }
      for (const e of edges) {
        const main = e.s < 0, g = main ? 1 : smooth(e.s, e.e, u), [x0, y0] = pts[e.a], [x1, y1] = pts[e.b];
        e.m.visible = main || (g > 0.005 && out > 0.005);
        between(e.m, x0, y0, x0 + (x1 - x0) * g, y0 + (y1 - y0) * g);
        const th = main ? 1 : Math.max(1e-3, out * (e.lose ? 1 - 0.6 * lose : 1));
        e.m.scale.x = e.m.scale.z = th;
      }
      const test = smooth(0.25, 0.55, u);
      score.forEach((s, i) => {
        const h = (i === 0 ? 0.45 : 0.22 * (1 - lose)) * test * out;
        s.m.visible = h > 0.005;
        between(s.m, 0.84, s.y - 0.2, 0.84, s.y - 0.2 + Math.max(1e-3, h));
      });
      const on = u > 0.24 && u < 0.6;
      for (const d of dots) {
        const v = ((t * 0.6 + d.k / 3) % 1 + 1) % 1;
        d.m.visible = on;
        d.m.position.set(v * 0.5, d.y, 0.14);
      }
    },
  };
}

// Klan Kosova, a high-traffic media platform: a load balancer. Requests pour
// in from the left in three streams, and the balancer deals them out in turn
// across a row of servers.
function loadBalancer(): Machine {
  const root = new Group();
  const { organic: light, mixed: mid, metal: dense } = MAT;
  const LB: P2 = [0, 0.72], SX = [-1.6, -0.8, 0, 0.8, 1.6], SY = -0.55;
  shell(root, 0.92, 0.46, 0.06, 0.3, LB[0], LB[1], 0);
  add(root, box(0.78, 0.32, 0.05), mid, LB[0], LB[1], 0.05);
  add(root, box(0.2, 0.2, 0.1), dense, LB[0] - 0.18, LB[1], 0.08);
  const DX = LB[0] + 0.22;
  add(root, Zx(cyl(0.13, 0.12, 24)), mid, DX, LB[1], 0.1);
  const dial = grp(root, DX, LB[1], 0.16);
  add(dial, box(0.035, 0.12, 0.06), dense, 0, -0.06, 0);
  for (const x of SX) {
    barBetween(root, light, LB[0], LB[1] - 0.23, x, SY + 0.42, 0.045, 0.1, -0.12);
    shell(root, 0.5, 0.78, 0.04, 0.3, x, SY, 0);
    add(root, box(0.38, 0.6, 0.04), mid, x, SY + 0.02, 0.05);
    for (const dy of [0.18, -0.02, -0.22]) add(root, box(0.32, 0.08, 0.3), dense, x, SY + dy, 0);
  }
  const lanes = [0.26, 0, -0.26];
  const DT = 0.2, IN = 1.4, HOLD = 0.2, OUTT = 0.8, LIFE = IN + HOLD + OUTT;
  const K = Math.ceil(LIFE / DT) + 1;
  const pk = Array.from({ length: K }, () => add(root, box(0.11, 0.07, 0.08), dense));
  const mod = (a: number, n: number) => ((a % n) + n) % n;
  return {
    root,
    update(t) {
      const now = Math.floor(t / DT);
      for (let k = 0; k < K; k++) {
        const j = now - mod(now - k, K), a = t - j * DT, m = pk[k];
        if (a < 0 || a > LIFE || (a > IN && a < IN + HOLD)) { m.visible = false; continue; }
        m.visible = true;
        if (a <= IN) {
          const u = a / IN;
          m.position.set(-2.1 + (LB[0] - 0.5 + 2.1) * u, LB[1] + lanes[mod(j, 3)] * (1 - u), 0.1);
        } else {
          const u = smooth(0, 1, (a - IN - HOLD) / OUTT), x = SX[mod(j, 5)];
          m.position.set(LB[0] + (x - LB[0]) * u, LB[1] - 0.25 + (SY + 0.4 - LB[1] + 0.25) * u, 0.1);
        }
      }
      // the dial points at the server the latest request went to
      const sx = SX[mod(Math.floor((t - IN) / DT), 5)];
      dial.rotation.z = Math.atan2(SY - LB[1], sx - DX) + Math.PI / 2;
    },
  };
}

// Tactica, client integrations: a network switch. Cables run from its ports
// out to the outside services a client site talks to, and packets travel out
// along them.
function networkSwitch(): Machine {
  const root = new Group();
  const { organic: light, mixed: mid, metal: dense } = MAT;
  const SY = -0.45;
  shell(root, 2.1, 0.46, 0.05, 0.4, 0, SY, 0);
  add(root, box(1.92, 0.3, 0.05), mid, 0, SY, 0.04);
  add(root, box(0.4, 0.12, 0.08), dense, 0, SY - 0.1, 0.06);
  const cables: CatmullRomCurve3[] = [];
  [155, 126, 100, 80, 54, 25].forEach((deg, i) => {
    const a = (deg * Math.PI) / 180, px = -0.75 + i * 0.3;
    add(root, box(0.2, 0.14, 0.3), dense, px, SY + 0.1, 0.1);           // port
    add(root, box(0.13, 0.12, 0.22), dense, px, SY + 0.25, 0.1);        // plug
    const sx = Math.cos(a) * 1.5, sy = SY + 0.4 + Math.sin(a) * 1.15;
    const curve = new CatmullRomCurve3([new V3(px, SY + 0.31, 0.1), new V3(px * 1.25, SY + 0.7, 0.05), new V3(sx, sy - 0.2, 0)], false, 'centripetal');
    add(root, wire(curve, 40, 0.032, 6), light);
    cables.push(curve);
    // the service at the far end: a database, an API, a queue
    const g = grp(root, sx, sy, 0);
    if (i % 3 === 0) {
      add(g, cyl(0.18, 0.32, 24), mid);
      for (const y of [0.08, -0.08]) add(g, cyl(0.19, 0.025, 24), dense, 0, y, 0);
    } else if (i % 3 === 1) {
      add(g, rrect(0.38, 0.28, 0.05, 0.22), mid);
      add(g, box(0.12, 0.1, 0.26), dense);
    } else {
      for (let k = 0; k < 3; k++) add(g, rrect(0.36, 0.08, 0.03, 0.2), mid, 0, -0.1 + k * 0.1, 0);
      add(g, box(0.08, 0.08, 0.24), dense, -0.12, 0.1, 0);
    }
  });
  const pk = cables.map(() => add(root, box(0.09, 0.09, 0.09), dense));
  const tmp = new V3();
  return {
    root,
    update(t) {
      cables.forEach((c, i) => {
        const u = (t * 0.3 + i * 0.37) % 1;
        c.getPointAt(u, tmp);
        pk[i].position.set(tmp.x, tmp.y, tmp.z + 0.02);
        pk[i].scale.setScalar(Math.max(1e-3, smooth(0, 0.08, u) * (1 - smooth(0.9, 1, u))));
      });
    },
  };
}

// Vision Agency, responsive client sites: a laptop, a tablet and a phone
// X-rayed side by side, batteries, boards and cameras showing, each with the
// same page laid out for its own screen and its content scrolling past.
function devices(): Machine {
  const root = new Group();
  const { organic: light, mixed: mid, metal: dense } = MAT;
  type Feed = { rows: Group[]; top: number; bottom: number; rowH: number };
  const feeds: Feed[] = [];
  // a page on a screen (w x h, centred on p): nav and hero fixed, rows of
  // cards (cols to a row) scrolling up under them
  const page = (p: Object3D, w: number, h: number, cols: number) => {
    const iw = w - 0.06, heroH = h * 0.22;
    add(p, box(w, 0.045, 0.02), mid, 0, h / 2 - 0.04, 0.05);
    add(p, box(iw, heroH, 0.02), mid, 0, h / 2 - 0.1 - heroH / 2, 0.05);
    const top = h / 2 - 0.13 - heroH, bottom = -h / 2 + 0.03;
    const cw = (iw - (cols - 1) * 0.03) / cols, rowH = cw * 0.62 + 0.04;
    const n = Math.ceil((top - bottom) / rowH) + 1;
    const rows: Group[] = [];
    for (let r = 0; r < n; r++) {
      const g = grp(p, 0, 0, 0.05);
      for (let c = 0; c < cols; c++) add(g, box(cw, rowH - 0.04, 0.02), light, -iw / 2 + cw / 2 + c * (cw + 0.03), 0, 0);
      rows.push(g);
    }
    feeds.push({ rows, top, bottom, rowH });
  };
  const camera = (p: Object3D, x: number, y: number, r = 0.025) => add(p, Zx(cyl(r, 0.04, 14)), dense, x, y, 0.02);
  // laptop: the lid face on, the base tipped towards the viewer
  const hinge = grp(root, -0.6, -0.35, 0);
  shell(hinge, 1.3, 0.86, 0.05, 0.06, 0, 0.43, 0);
  page(grp(hinge, 0, 0.45, 0), 1.18, 0.72, 3);
  camera(hinge, 0, 0.83, 0.02);
  const base = grp(hinge);
  base.rotation.x = -0.8;
  shell(base, 1.36, 0.62, 0.06, 0.06, 0, -0.31, 0);
  add(base, box(1.0, 0.18, 0.03), mid, 0, -0.15, 0.03);
  add(base, box(0.8, 0.2, 0.04), dense, 0, -0.45, 0.03);
  // tablet
  const tab = grp(root, 0.42, -0.14, 0);
  shell(tab, 0.56, 0.78, 0.05, 0.08);
  add(tab, box(0.4, 0.3, 0.035), dense, 0, -0.12, -0.01);
  add(tab, box(0.1, 0.5, 0.03), mid, 0.19, 0.04, -0.01);
  camera(tab, 0, 0.36);
  page(tab, 0.48, 0.68, 2);
  // phone
  const ph = grp(root, 0.9, -0.21, 0);
  shell(ph, 0.3, 0.6, 0.06, 0.08);
  add(ph, box(0.22, 0.26, 0.035), dense, 0, -0.1, -0.01);
  add(ph, box(0.22, 0.12, 0.03), mid, 0, 0.17, -0.01);
  camera(ph, -0.08, 0.25, 0.028);
  page(ph, 0.25, 0.52, 1);
  return {
    root,
    update(t) {
      for (const f of feeds) {
        const n = f.rows.length, o = t * 0.06;
        f.rows.forEach((g, r) => {
          const y = f.top - f.rowH / 2 - wrap(r * f.rowH - o, -f.rowH, (n - 1) * f.rowH);
          // only the part of the row inside the content area shows
          const lo = Math.max(y - f.rowH / 2, f.bottom), hi = Math.min(y + f.rowH / 2, f.top);
          const k = clip01((hi - lo) / f.rowH);
          g.visible = k > 0.01;
          g.scale.y = Math.max(1e-3, k);
          g.position.y = (lo + hi) / 2;
        });
      }
    },
  };
}

// Mjekrra Store, the shop's orders: a state machine. Cart, checkout, paid and
// shipped (the accepting state, double-ringed), joined by arrows, with a way
// back from checkout to the cart; an order token moves through them.
function stateMachine(): Machine {
  const root = new Group();
  const { organic: light, mixed: mid, metal: dense } = MAT;
  const S: P2[] = [[-0.78, 0.72], [0.78, 0.72], [0.78, -0.84], [-0.78, -0.84]];
  const R = 0.3;
  S.forEach((p, i) => {
    add(root, torus(R, 0.035, 48), dense, p[0], p[1], 0);
    add(root, Zx(cyl(R - 0.08, 0.12, 36)), mid, p[0], p[1], 0);
    if (i === 3) add(root, torus(R + 0.08, 0.03, 48), dense, p[0], p[1], 0);
  });
  const link = (a: P2, b: P2, ra: number, rb: number) => {
    const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy), ux = dx / L, uy = dy / L;
    arrow(root, light, a[0] + ux * ra, a[1] + uy * ra, b[0] - ux * rb, b[1] - uy * rb);
  };
  const START: P2 = [-1.45, 1.4];
  link(START, S[0], 0, R + 0.06);
  link(S[0], S[1], R + 0.06, R + 0.06);
  link(S[1], S[2], R + 0.06, R + 0.06);
  link(S[2], S[3], R + 0.06, R + 0.14);
  // back from checkout to the cart, over the top
  const c60 = Math.cos(Math.PI / 3) * (R + 0.06), s60 = Math.sin(Math.PI / 3) * (R + 0.06);
  const back = new CatmullRomCurve3([new V3(S[1][0] - c60, S[1][1] + s60, 0), new V3(0, 1.36, 0), new V3(S[0][0] + c60 + 0.04, S[0][1] + s60 + 0.05, 0)], false, 'centripetal');
  add(root, wire(back, 40, 0.032, 6), light);
  const tg = back.getTangentAt(1), end = back.getPointAt(1);
  add(root, headShape(0.18, 0.18, 0.12), light, end.x + tg.x * 0.06, end.y + tg.y * 0.06, 0, Math.atan2(tg.y, tg.x));
  // the order
  const tok = grp(root);
  add(tok, rrect(0.2, 0.16, 0.03, 0.16), dense);
  const route: P2[] = [START, ...S];
  const T = 8.4;
  return {
    root,
    update(t) {
      const c = t % T;
      let x = route[0][0], y = route[0][1];
      for (let i = 0; i < 4; i++) {
        const t0 = i * 1.9;
        if (c < t0) break;
        const u = smooth(t0, t0 + 0.9, c);
        x = route[i][0] + (route[i + 1][0] - route[i][0]) * u;
        y = route[i][1] + (route[i + 1][1] - route[i][1]) * u;
      }
      const s = smooth(0, 0.25, c) * (1 - smooth(7.6, 8.1, c));
      tok.visible = s > 0.005;
      tok.position.set(x, y, 0.12);
      tok.scale.setScalar(Math.max(1e-3, s));
    },
  };
}

// Internal apps at Sogody: a layered architecture, client, API, auth, logic
// and database stacked. A request drops through them; the auth layer opens
// only for a request carrying a valid token and turns the others back.
function layers(): Machine {
  const root = new Group();
  const { organic: light, mixed: mid, metal: dense } = MAT;
  const Y = [0.66, 0.33, 0, -0.33, -0.66], W = 2.3, H = 0.17, GAP = 0.34;
  const half = (W - GAP) / 2;
  for (let i = 0; i < 4; i++) {
    for (const s of [-1, 1]) {
      const cx = s * (GAP / 2 + half / 2);
      add(root, rrect(half, H, 0.03, 0.3), mid, cx, Y[i], 0);
      if (i === 0) for (const dx of [-0.25, 0.25]) add(root, frame(0.2, 0.13, 0.03, 0.34, 0.02), light, cx + dx, Y[i], 0);   // client: screens
      if (i === 1) for (let k = 0; k < 4; k++) add(root, box(0.05, 0.09, 0.34), dense, cx - 0.3 + k * 0.2, Y[i], 0);       // API: endpoints
      if (i === 2) add(root, frame(0.2, 0.12, 0.03, 0.34, 0.03), dense, cx, Y[i], 0);                                      // auth: checks
      if (i === 3) for (const dx of [-0.22, 0.22]) add(root, box(0.2, 0.11, 0.34), dense, cx + dx, Y[i], 0);             // logic: processors
    }
  }
  // the auth layer's doors, closing its gap
  const doors = [-1, 1].map((s) => add(root, box(GAP / 2, H * 0.9, 0.2), dense, (s * GAP) / 4, Y[2], 0));
  // the database: three stores
  for (const x of [-0.75, 0, 0.75]) {
    add(root, cyl(0.2, 0.24, 28), mid, x, Y[4], 0);
    for (const dy of [0.05, -0.05]) add(root, cyl(0.205, 0.02, 28), dense, x, Y[4] + dy, 0);
  }
  // the request, and its token when it has one
  const req = grp(root, 0, 0, 0.2);
  add(req, capsule(0.06, 0.1), light);
  const badge = add(req, box(0.07, 0.09, 0.06), dense, 0, 0, 0.02);
  const T = 4.6, yTop = 1.05, yGate = Y[2] + H / 2 + 0.11, yDb = Y[4] + 0.02;
  return {
    root,
    update(t) {
      const n = Math.floor(t / T), c = t - n * T, ok = ((n % 3) + 3) % 3 !== 2;
      badge.visible = ok;
      let y: number, s: number;
      if (c < 1.2) { y = yTop - (yTop - yGate) * smooth(0, 1.2, c); s = 1; }
      else if (ok) { y = yGate - (yGate - yDb) * smooth(1.45, 2.4, c); s = 1 - smooth(2.4, 2.8, c); }
      else {
        // turned back: a knock on the closed doors, then up and away
        const b = smooth(1.2, 1.5, c) * (1 - smooth(1.5, 1.8, c));
        y = yGate + 0.14 * b + 0.5 * smooth(1.9, 2.6, c);
        s = 1 - smooth(2.1, 2.6, c);
      }
      s *= smooth(0, 0.2, c);
      req.visible = s > 0.005;
      req.position.y = y;
      req.scale.setScalar(Math.max(1e-3, s));
      const open = ok ? smooth(1.15, 1.4, c) * (1 - smooth(2.2, 2.6, c)) : 0;
      doors[0].position.x = -GAP / 4 - (open * GAP) / 2;
      doors[1].position.x = GAP / 4 + (open * GAP) / 2;
    },
  };
}

// Stack: a server rack. Six units, one per group, each holding as many drives
// as that group has entries; their heads seek now and then.
function serverRack(groups: StackGroup[]): Machine {
  const root = new Group();
  const { mixed: mid, metal: dense } = MAT;
  const n = groups.length, gap = 0.46, topY = ((n - 1) * gap) / 2;
  for (const x of [-1.62, 1.62]) add(root, box(0.08, n * gap + 0.3, 0.12), dense, x, 0, 0);
  const heads: { g: Group; k: number }[] = [];
  groups.forEach((grpData, r) => {
    const y = topY - r * gap;
    shell(root, 3.1, 0.38, 0.04, 0.3, 0, y, 0);
    add(root, box(0.42, 0.26, 0.4), mid, 1.22, y, 0);                       // power supply
    const count = (grpData.items ?? []).length;
    for (let i = 0; i < count; i++) {
      const x = -1.22 + i * 0.47;
      add(root, rrect(0.42, 0.3, 0.03, 0.2), mid, x, y, 0);                   // drive bay
      add(root, Zx(cyl(0.11, 0.04, 26)), dense, x - 0.04, y, 0.06);          // platter
      const h = grp(root, x + 0.15, y - 0.11, 0.1);                           // head arm
      add(h, box(0.025, 0.17, 0.03), dense, 0, 0.085, 0);
      heads.push({ g: h, k: r * 1.3 + i * 0.7 });
    }
  });
  return { root, update(t) { for (const h of heads) h.g.rotation.z = 0.5 + 0.28 * Math.sin(t * 0.8 + h.k); } };
}

// Education, software engineering and computer science: a Turing machine. A
// tape of cells slides under a read/write head that counts in binary on it
// (0 a ring, 1 a bar); a dial shows the machine's state.
const TM = (() => {
  // states: 0 seek right, 1 carry, 2 return; symbols: 0 blank, 1 '0', 2 '1'
  const tape = new Map<number, number>([[0, 1]]);
  const R = 9, snap = () => Int8Array.from({ length: 2 * R + 1 }, (_, i) => tape.get(i - R) ?? 0);
  const steps: { pos: number; state: number; from: number; to: number; move: number; next: number; tape: Int8Array }[] = [];
  let pos = 0, state = 0;
  for (let i = 0; i < 64; i++) {
    const sym = tape.get(pos) ?? 0;
    let to = sym, move = 1, next = state;
    if (state === 0) { if (!sym) { move = -1; next = 1; } }
    else if (state === 1) { if (sym === 2) { to = 1; move = -1; } else { to = 2; move = -1; next = 2; } }
    else if (!sym) { move = 1; next = 0; } else move = -1;
    steps.push({ pos, state, from: sym, to, move, next, tape: snap() });
    tape.set(pos, to);
    pos += move;
    state = next;
  }
  return { steps, R };
})();
function turingMachine(): Machine {
  const root = new Group();
  const { organic: light, mixed: mid, metal: dense } = MAT;
  const CW = 0.3, TY = -0.35, K = 6;
  // guides above and below the tape
  for (const dy of [0.2, -0.2]) add(root, box(3.6, 0.025, 0.05), light, 0, TY + dy, -0.08);
  const cells = Array.from({ length: 2 * K + 1 }, () => {
    const g = grp(root, 0, TY, 0);
    add(g, frame(0.27, 0.34, 0.035, 0.12), light);
    const zero = add(g, torus(0.075, 0.022, 24), mid);
    const one = add(g, box(0.05, 0.2, 0.1), dense);
    return { g, zero, one };
  });
  // the head, its tip over the tape, and the state dial above it
  add(root, rrect(0.42, 0.36, 0.05, 0.36), mid, 0, 0.38, 0);
  add(root, box(0.16, 0.2, 0.4), dense, 0, 0.38, 0);
  const tip = add(root, ext(polyShape([[-0.07, 0.2], [0, -0.06], [0.07, 0.2]]), 0.12, 1), dense, 0, 0, 0);
  add(root, box(0.05, 0.18, 0.06), light, 0, 0.65, 0);
  const DY = 1.02, ANG = [0.9, 0, -0.9];
  add(root, Zx(cyl(0.28, 0.06, 36)), mid, 0, DY, 0);
  for (const a of ANG) add(root, box(0.04, 0.07, 0.08), dense, -Math.sin(a) * 0.22, DY + Math.cos(a) * 0.22, 0, a);
  const ptr = grp(root, 0, DY, 0.05);
  add(ptr, box(0.04, 0.18, 0.08), dense, 0, 0.08, 0);
  add(root, Zx(cyl(0.05, 0.12, 14)), dense, 0, DY, 0.05);
  const P = 0.9, S = TM.steps.length;
  return {
    root,
    update(t) {
      const n = Math.floor(t / P), f = t / P - n, s = ((n % S) + S) % S, st = TM.steps[s];
      const head = st.pos + st.move * smooth(0.5, 0.9, f);
      const base = Math.round(head);
      // all symbols fade out over the last step and back in over the first
      const gone = s === S - 1 ? 1 - smooth(0.5, 0.9, f) : s === 0 ? smooth(0, 0.3, f) : 1;
      cells.forEach((c, k) => {
        const i = base + k - K, x = (i - head) * CW;
        c.g.position.x = x;
        const vis = 1 - smooth(1.45, 1.78, Math.abs(x));
        c.g.visible = vis > 0.005;
        c.g.scale.setScalar(Math.max(1e-3, vis));
        let sym = Math.abs(i) <= TM.R ? st.tape[i + TM.R] : 0, k2 = 1;
        if (i === st.pos) {
          // the write: the old symbol shrinks away, the new one grows in
          if (f >= 0.35) { sym = st.to; k2 = smooth(0.35, 0.45, f); } else { sym = st.from; k2 = 1 - smooth(0.25, 0.35, f); }
        }
        const sc = Math.max(1e-3, k2 * gone);
        c.zero.visible = sym === 1;
        c.one.visible = sym === 2;
        c.zero.scale.setScalar(sc);
        c.one.scale.setScalar(sc);
      });
      tip.position.y = -0.05 * smooth(0.2, 0.3, f) * (1 - smooth(0.42, 0.5, f));
      ptr.rotation.z = ANG[st.state] + (ANG[st.next] - ANG[st.state]) * smooth(0.5, 0.9, f);
    },
  };
}

// Contact: a TCP handshake. Two machines with a timeline under each; SYN,
// SYN-ACK and ACK pass between them in turn (each packet carries its flags:
// SYN a block on the left, ACK one on the right), then the connection is up.
function tcpHandshake(): Machine {
  const root = new Group();
  const { organic: light, mixed: mid, metal: dense } = MAT;
  const XL = -0.7, XR = 0.7, MY = 0.85;
  for (const x of [XL, XR]) {
    shell(root, 0.56, 0.4, 0.05, 0.3, x, MY, 0);
    add(root, box(0.44, 0.26, 0.04), mid, x, MY, 0.05);
    add(root, box(0.16, 0.14, 0.14), dense, x + (x < 0 ? 0.1 : -0.1), MY, 0.06);
    add(root, box(0.045, 1.75, 0.12), light, x, MY - 0.2 - 0.875, -0.05);
  }
  const legs: { a: P2; b: P2; flags: [boolean, boolean] }[] = [
    { a: [XL, 0.35], b: [XR, -0.05], flags: [true, false] },
    { a: [XR, -0.18], b: [XL, -0.58], flags: [true, true] },
    { a: [XL, -0.71], b: [XR, -1.11], flags: [false, true] },
  ];
  const parts = legs.map((l) => {
    const shaft = add(root, box(0.05, 1, 0.12), light, 0, 0, -0.02);
    const head = grp(root, l.b[0], l.b[1], 0, Math.atan2(l.b[1] - l.a[1], l.b[0] - l.a[0]));
    add(head, headShape(0.18, 0.18, 0.12), light);
    const pk = grp(root);
    add(pk, rrect(0.4, 0.22, 0.06, 0.14), light);
    if (l.flags[0]) add(pk, box(0.09, 0.13, 0.18), dense, -0.09, 0, 0);
    if (l.flags[1]) add(pk, box(0.09, 0.13, 0.18), dense, 0.09, 0, 0);
    return { l, shaft, head, pk, L: Math.hypot(l.b[0] - l.a[0], l.b[1] - l.a[1]) };
  });
  const link = add(root, box(1, 0.07, 0.12), mid, 0, MY, 0);
  const T = 9, SPAN = XR - XL - 0.56;
  return {
    root,
    update(t) {
      const c = t % T, out = 1 - smooth(8.2, 8.8, c);
      parts.forEach((p, i) => {
        const t0 = 0.4 + i * 1.5, u = smooth(t0, t0 + 1.2, c), { a, b } = p.l;
        const x = a[0] + (b[0] - a[0]) * u, y = a[1] + (b[1] - a[1]) * u;
        const ue = u * (1 - 0.18 / p.L);
        p.shaft.visible = c >= t0 && out > 0.005;
        between(p.shaft, a[0], a[1], a[0] + (b[0] - a[0]) * ue, a[1] + (b[1] - a[1]) * ue);
        p.shaft.scale.x = p.shaft.scale.z = Math.max(1e-3, out);
        p.head.visible = u > 0.999 && out > 0.005;
        p.head.scale.setScalar(Math.max(1e-3, out));
        p.pk.visible = c >= t0 && u < 0.999;
        p.pk.position.set(x, y, 0.08);
      });
      const up = smooth(5.0, 5.6, c) * out;
      link.visible = up > 0.005;
      link.scale.x = Math.max(1e-3, up * SPAN);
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
    { anchor: 'intro', label: 'laptop', make: laptop, tilt: [-0.16, 0.18],
      d: { x: 0.5, y: 0.64, w: 0.78, h: 0.44 }, m: { x: 0.5, y: 0.4, w: 1.0, h: 0.42 } },
    { anchor: 'woosa', label: 'event tree', make: eventTree, tilt: [-0.18, -0.22],
      d: { x: COL.x, y: 0.26, w: 0.4, h: 0.28 }, f: { x: GUT.x, y: 0.42, w: GUT.w, h: 0.22 }, m: { x: 0.5, y: 0.2, w: 0.92, h: 0.24 } },
    { anchor: 'woosa', label: 'token bucket', make: tokenBucket, tilt: [-0.16, 0.25],
      d: { x: COL.x, y: 0.56, w: COL.w, h: 0.28 }, f: { x: GUT.x, y: 0.66, w: GUT.w, h: 0.2 }, m: { x: 0.5, y: 0.52, w: 0.92, h: 0.24 } },
    { anchor: 'woosa', label: 'ring buffer', make: ringBuffer, tilt: [-0.12, -0.3],
      d: { x: COL.x, y: 0.85, w: 0.4, h: 0.27 }, f: { x: GUT.x, y: 0.88, w: GUT.w, h: 0.2 }, m: { x: 0.5, y: 0.84, w: 0.8, h: 0.28 } },
    { anchor: 'sogody', label: 'hash table', make: hashTable, tilt: [-0.18, 0.24], ...job() },
    { anchor: 'golden-web', label: 'branch graph', make: branchGraph, tilt: [-0.16, -0.2], ...job() },
    { anchor: 'klan-kosova', label: 'load balancer', make: loadBalancer, tilt: [-0.2, 0.26], ...job() },
    { anchor: 'tactica', label: 'network switch', make: networkSwitch, tilt: [-0.16, -0.22], ...job(0.86) },
    { anchor: 'vision-agency', label: 'phone, tablet, laptop', make: devices, tilt: [-0.14, 0.24], ...job(0.86) },
    { anchor: 'mjekrra', label: 'state machine', make: stateMachine, tilt: [-0.12, 0.3], ...job(1.0),
      f: { x: GUT.x, y: 0.62, w: GUT.w, h: 0.66 } },
    { anchor: 'sogody-internal', label: 'layered architecture', make: layers, tilt: [-0.22, -0.3], ...job(1.0),
      f: { x: GUT.x, y: 0.62, w: GUT.w, h: 0.66 } },
    { anchor: 'intro', rect: 'portrait-slot', label: 'portrait', make: portrait, tilt: [0, 0],
      d: { x: 0.5, y: 0.5, w: 1, h: 1 }, m: { x: 0.5, y: 0.5, w: 1, h: 1 } },
    ...Object.keys(LOGOS).map((id): Def => ({
      anchor: id, rect: `logo-slot:${id}`, label: 'logo', make: logo(id), tilt: [0, 0], start: true,
      d: { x: 0, y: 0.5, w: 1, h: 1 }, m: { x: 0, y: 0.5, w: 1, h: 1 },
    })),
    { anchor: 'stack', label: 'server rack', make: () => serverRack(stack), tilt: [-0.14, -0.18],
      d: { x: 0.56, y: 0.56, w: 0.62, h: 0.74 }, m: { x: 0.5, y: 0.56, w: 1.0, h: 0.7 } },
    { anchor: 'education', label: 'turing machine', make: turingMachine, tilt: [-0.22, 0.2],
      d: { x: 0.56, y: 0.56, w: 0.56, h: 0.8 }, m: { x: 0.5, y: 0.5, w: 1.0, h: 0.6 } },
    { anchor: 'contact', label: 'tcp handshake', make: tcpHandshake, tilt: [-0.16, -0.2],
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
    layout(rectFor: (id: string) => DocRect | null, narrow: boolean) {
      const pose = (it: MachineItem, r: DocRect, p: Place): Pose => {
        const s = Math.min((p.w * r.width) / it.size.x, (p.h * r.height) / it.size.y);
        const x = it.start ? r.left + (it.size.x * s) / 2 : r.left + p.x * r.width, y = r.top + p.y * r.height;
        const hw = it.size.x * s * 0.62, hh = it.size.y * s * 0.62;
        return { x, y, s, box: { top: y - hh, bottom: y + hh, left: x - hw, right: x + hw } };
      };
      for (const it of list) {
        const r = rectFor(it.rect ?? it.anchor);
        if (!r) { it.outer.visible = false; it.lens = it.full = it.docBox = null; continue; }
        it.lens = pose(it, r, narrow ? it.m : it.d);
        it.full = narrow || !it.f ? it.lens : pose(it, r, it.f);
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
