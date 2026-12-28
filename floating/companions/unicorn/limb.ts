/**
 * The unicorn's legs as one smooth skin each, and its haunches grown into its barrel.
 *
 * A `Limb` is a tube swept down a leg's three bones (upper leg, cannon, hoof): rings along a profile, each carried by
 * the bone it lies on, turning gradually from one bone to the next across each joint, so a knee or a hock bends as one
 * soft limb with no seam. A hind limb's profile swells at the top into the round haunch.
 *
 * A `HipBlend` melts each haunch into the barrel: where the two surfaces meet, both are lifted onto a smooth union of
 * them (a fillet of radius about `k`), and lit with the union's own normal, so the hip flows into the thigh.
 */
import { BufferAttribute, BufferGeometry, Matrix4, Quaternion, Vector2, Vector3 } from 'three';

/** A ring of a limb's profile, in its bind frame (the leg hanging straight down its top bone's -y). */
export type Ring = { y: number; rx: number; rz: number; ox: number; oz: number };
export type Bone = { m: Matrix4; q: Quaternion };

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const smooth01 = (x: number) => {
  const t = clamp01(x);
  return t * t * (3 - 2 * t);
};

/** A fine outline resampled to `n` rings evenly spaced along it (by its length in radius and height). */
export function resample(fine: Ring[], n: number): Ring[] {
  const acc = [0];
  for (let i = 1; i < fine.length; i++) acc.push(acc[i - 1] + Math.hypot(fine[i].rx - fine[i - 1].rx, fine[i].y - fine[i - 1].y));
  const total = acc[acc.length - 1];
  const out: Ring[] = [];
  let j = 0;
  for (let i = 0; i < n; i++) {
    const s = (i / (n - 1)) * total;
    while (j < fine.length - 2 && acc[j + 1] < s) j++;
    const t = clamp01((s - acc[j]) / (acc[j + 1] - acc[j] || 1));
    const a = fine[j];
    const b = fine[j + 1];
    out.push({
      y: a.y + (b.y - a.y) * t,
      rx: a.rx + (b.rx - a.rx) * t,
      rz: a.rz + (b.rz - a.rz) * t,
      ox: a.ox + (b.ox - a.ox) * t,
      oz: a.oz + (b.oz - a.oz) * t,
    });
  }
  return out;
}

export class Limb {
  readonly geo = new BufferGeometry();
  /** The vertices of the rings on its top bone alone (the haunch), the only ones a `HipBlend` touches. */
  readonly topCount: number;
  private readonly pos: Float32Array;
  private readonly nor: Float32Array;
  /** Each vertex's normal in its ring's own frame (the profile's slope and the ring's ellipse), turned with the ring. */
  private readonly bindN: Float32Array;
  private readonly cos: Float32Array;
  private readonly sin: Float32Array;
  private readonly A = new Vector3();
  private readonly B = new Vector3();
  private readonly X = new Vector3();
  private readonly Y = new Vector3();
  private readonly Z = new Vector3();
  private readonly Q = new Quaternion();
  /**
   * @param rings its profile, top to bottom
   * @param joints the heights of its middle and lowest bones' origins in the bind frame (knee or hock, fetlock)
   * @param soft how far either side of each joint its rings turn from one bone to the next
   */
  constructor(
    readonly rings: Ring[],
    private readonly joints: [number, number],
    private readonly soft: [number, number],
    private readonly m = 24,
  ) {
    const n = rings.length;
    const count = n * (m + 1);
    this.pos = new Float32Array(count * 3);
    this.cos = new Float32Array(m + 1);
    this.sin = new Float32Array(m + 1);
    for (let k = 0; k <= m; k++) {
      this.cos[k] = Math.cos((k / m) * Math.PI * 2);
      this.sin[k] = Math.sin((k / m) * Math.PI * 2);
    }
    const index: number[] = [];
    for (let i = 0; i < n - 1; i++) {
      for (let k = 0; k < m; k++) {
        const a = i * (m + 1) + k;
        const c = a + m + 1;
        index.push(a, a + 1, c, a + 1, c + 1, c);
      }
    }
    this.nor = new Float32Array(count * 3);
    this.geo.setAttribute('position', new BufferAttribute(this.pos, 3));
    this.geo.setAttribute('normal', new BufferAttribute(this.nor, 3));
    this.geo.setAttribute('color', new BufferAttribute(new Float32Array(count * 3).fill(1), 3));
    this.geo.setIndex(index);
    this.topCount = rings.filter((r) => r.y > joints[0] + soft[0]).length * (m + 1);
    // Normals across the surface (round the ring x down the profile), from the profile's rate of change down it.
    this.bindN = new Float32Array(count * 3);
    const v = new Vector3();
    for (let i = 0; i < n; i++) {
      const a = rings[Math.max(0, i - 1)];
      const b = rings[Math.min(n - 1, i + 1)];
      const r = rings[i];
      const [dox, dy, doz, drx, drz] = [b.ox - a.ox, b.y - a.y, b.oz - a.oz, b.rx - a.rx, b.rz - a.rz];
      for (let k = 0; k <= m; k++) {
        const c = this.cos[k];
        const sn = this.sin[k];
        // d/dtheta x d/ds, with d/dtheta = (-rx sin, 0, rz cos) and d/ds = (dox + drx cos, dy, doz + drz sin)
        const tx = -r.rx * sn;
        const tz = r.rz * c;
        const sx = dox + drx * c;
        const sz = doz + drz * sn;
        v.set(-tz * dy, tz * sx - tx * sz, tx * dy);
        if (v.lengthSq() < 1e-12) v.set(c, 0, sn);
        v.normalize();
        this.bindN.set([v.x, v.y, v.z], (i * (m + 1) + k) * 3);
      }
    }
  }

  private shade = -1;
  /**
   * Tints the leg (a far leg a little darker, as the flat drawing's): `amount` of `tint` (a factor on its colour),
   * down the leg by `down` (0..1 for a height in its bind frame), so it fades out where it meets the body.
   */
  tint(amount: number, tint: [number, number, number], down: (y: number) => number) {
    if (amount === this.shade) return;
    this.shade = amount;
    const col = this.geo.attributes.color;
    const a = col.array as Float32Array;
    for (let i = 0; i < this.rings.length; i++) {
      const w = amount * down(this.rings[i].y);
      for (let k = 0; k <= this.m; k++) {
        const o = (i * (this.m + 1) + k) * 3;
        a[o] = 1 + (tint[0] - 1) * w;
        a[o + 1] = 1 + (tint[1] - 1) * w;
        a[o + 2] = 1 + (tint[2] - 1) * w;
      }
    }
    col.needsUpdate = true;
  }

  /** Lays the skin along the bones as they are now (their matrices and turns in the frame it hangs in). */
  update(bones: [Bone, Bone, Bone]) {
    const { rings, m, pos, nor, bindN, cos, sin, A, B, X, Y, Z, Q } = this;
    const [j1, j2] = this.joints;
    const [s1, s2] = this.soft;
    const origin = [0, j1, j2];
    for (let i = 0; i < rings.length; i++) {
      const r = rings[i];
      let a = 0;
      let b = 0;
      let w = 0;
      if (r.y > j1 + s1) a = b = 0;
      else if (r.y > j1 - s1) [a, b, w] = [0, 1, smooth01((j1 + s1 - r.y) / (2 * s1))];
      else if (r.y > j2 + s2) a = b = 1;
      else if (r.y > j2 - s2) [a, b, w] = [1, 2, smooth01((j2 + s2 - r.y) / (2 * s2))];
      else a = b = 2;
      A.set(r.ox, r.y - origin[a], r.oz).applyMatrix4(bones[a].m);
      B.set(r.ox, r.y - origin[b], r.oz).applyMatrix4(bones[b].m);
      A.lerp(B, w);
      Q.slerpQuaternions(bones[a].q, bones[b].q, w);
      X.set(1, 0, 0).applyQuaternion(Q);
      Y.set(0, 1, 0).applyQuaternion(Q);
      Z.set(0, 0, 1).applyQuaternion(Q);
      for (let k = 0; k <= m; k++) {
        const cx = cos[k] * r.rx;
        const sz = sin[k] * r.rz;
        const o = (i * (m + 1) + k) * 3;
        pos[o] = A.x + X.x * cx + Z.x * sz;
        pos[o + 1] = A.y + X.y * cx + Z.y * sz;
        pos[o + 2] = A.z + X.z * cx + Z.z * sz;
        const nx = bindN[o];
        const ny = bindN[o + 1];
        const nz = bindN[o + 2];
        nor[o] = X.x * nx + Y.x * ny + Z.x * nz;
        nor[o + 1] = X.y * nx + Y.y * ny + Z.y * nz;
        nor[o + 2] = X.z * nx + Y.z * ny + Z.z * nz;
      }
    }
    this.geo.attributes.position.needsUpdate = true;
    this.geo.attributes.normal.needsUpdate = true;
  }
}

/** A haunch as the barrel sees it: an egg (taller above its middle than below) on the hind leg's top bone (its
 *  matrix `m`, inverse `inv` and turn `q`, in the barrel's frame), its middle at `c` on it. */
export type Haunch = { limb: Limb; m: Matrix4; inv: Matrix4; q: Quaternion; c: Vector3; rx: number; up: number; down: number; rz: number };

export class HipBlend {
  private readonly base: Float32Array;
  private readonly baseN: Float32Array;
  private readonly P = new Vector3();
  private readonly N = new Vector3();
  private readonly G = new Vector3();
  private readonly L = new Vector3();
  private readonly T = new Vector3();
  private readonly G0 = new Vector3();
  private readonly reach: { c: Vector3; r2: number }[] = [];
  /** The barrel's widest radius, to pass by points well outside it. */
  private readonly widest: number;
  /** Its outline's distance (and that distance's gradient, across and up) on a grid of radius x height, unscaled:
   *  a lathe's distance depends on nothing else. */
  private readonly table: Float32Array;
  private static readonly STEP = 0.25;
  private readonly cols: number;
  private readonly rows: number;
  private readonly y0: number;
  private readonly out = { d: 0, gr: 0, gy: 0 };
  /** The last blend, kept while the haunches stay put: the barrel's points and normals at scale `ref`, and each
   *  haunch's lifted points (index, point, normal). */
  private readonly done: { pos: Float32Array; nor: Float32Array; ref: Vector3; key: number[]; lifted: Float32Array[]; counts: number[] };
  /**
   * @param geo the barrel's lathe, unscaled (its own positions are kept as its rest and rewritten each frame)
   * @param profile the lathe's [radius, height] outline, bottom to top
   * @param k the fillet's size
   */
  constructor(
    private readonly geo: BufferGeometry,
    private readonly profile: Vector2[],
    public k: number,
  ) {
    this.base = Float32Array.from(geo.attributes.position.array as Float32Array);
    this.baseN = Float32Array.from(geo.attributes.normal.array as Float32Array);
    this.widest = Math.max(...profile.map((q) => q.x));
    const st = HipBlend.STEP;
    this.y0 = profile[0].y - 6;
    this.cols = Math.ceil((this.widest + 6) / st) + 1;
    this.rows = Math.ceil((profile[profile.length - 1].y + 6 - this.y0) / st) + 1;
    this.table = new Float32Array(this.cols * this.rows * 3);
    for (let r = 0; r < this.rows; r++) {
      for (let c = 0; c < this.cols; c++) {
        this.outline(c * st, this.y0 + r * st);
        this.table.set([this.out.d, this.out.gr, this.out.gy], (r * this.cols + c) * 3);
      }
    }
    this.done = { pos: new Float32Array(this.base.length), nor: new Float32Array(this.base.length), ref: new Vector3(), key: [], lifted: [], counts: [] };
  }

  /** Distance from `p` to a haunch, its gradient into `g`. */
  private haunch(p: Vector3, h: Haunch, g: Vector3) {
    const L = this.L.copy(p).applyMatrix4(h.inv).sub(h.c);
    const ry = L.y > 0 ? h.up : h.down;
    const ax = L.x / h.rx;
    const ay = L.y / ry;
    const az = L.z / h.rz;
    const k0 = Math.hypot(ax, ay, az);
    const bx = ax / h.rx;
    const by = ay / ry;
    const bz = az / h.rz;
    const k1 = Math.hypot(bx, by, bz) || 1e-6;
    g.set(bx, by, bz).normalize().applyQuaternion(h.q);
    return (k0 * (k0 - 1)) / k1;
  }

  /** The outline's signed distance from (rho, y) and its gradient, exactly, into `out`. */
  private outline(rho: number, y: number) {
    const pr = this.profile;
    // The segment at its height, then outward along the outline while nearer ones may lie there.
    let lo = 0;
    let hi = pr.length - 2;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (pr[mid].y <= y) lo = mid;
      else hi = mid - 1;
    }
    const j0 = lo;
    let best = Infinity;
    let cx = 0;
    let cy = 0;
    for (let pass = 0; pass < 2; pass++) {
      for (let j = pass ? j0 + 1 : j0; pass ? j < pr.length - 1 : j >= 0; pass ? j++ : j--) {
        if (j !== j0 && (pass ? pr[j].y - y : y - pr[j + 1].y) >= best) break;
        const a = pr[j];
        const b = pr[j + 1];
        const abx = b.x - a.x;
        const aby = b.y - a.y;
        const t = clamp01(((rho - a.x) * abx + (y - a.y) * aby) / (abx * abx + aby * aby || 1));
        const qx = a.x + abx * t;
        const qy = a.y + aby * t;
        const d = Math.hypot(rho - qx, y - qy);
        if (d < best) {
          best = d;
          cx = qx;
          cy = qy;
        }
      }
    }
    const a = pr[j0];
    const b = pr[j0 + 1];
    const inside = y >= pr[0].y && y <= pr[pr.length - 1].y && rho < a.x + (b.x - a.x) * clamp01((y - a.y) / (b.y - a.y || 1));
    const o = this.out;
    if (best > 1e-5) {
      o.gr = ((rho - cx) / best) * (inside ? -1 : 1);
      o.gy = ((y - cy) / best) * (inside ? -1 : 1);
    } else {
      const l = Math.hypot(b.y - a.y, b.x - a.x) || 1;
      o.gr = (b.y - a.y) / l;
      o.gy = -(b.x - a.x) / l;
    }
    o.d = inside ? -best : best;
  }

  /** Distance from `p` to the barrel scaled by `s`, its gradient into `g` (from the table, or exactly off it). */
  private barrel(p: Vector3, s: Vector3, g: Vector3) {
    const x = p.x / s.x;
    const y = p.y / s.y;
    const z = p.z / s.z;
    const rho = Math.hypot(x, z);
    const st = HipBlend.STEP;
    const fc = rho / st;
    const fr = (y - this.y0) / st;
    let d: number;
    let gr: number;
    let gy: number;
    if (fc < this.cols - 1 && fr >= 0 && fr < this.rows - 1) {
      const c = Math.floor(fc);
      const r = Math.floor(fr);
      const u = fc - c;
      const v = fr - r;
      const T = this.table;
      const i00 = (r * this.cols + c) * 3;
      const i01 = i00 + 3;
      const i10 = i00 + this.cols * 3;
      const i11 = i10 + 3;
      const w00 = (1 - u) * (1 - v);
      const w01 = u * (1 - v);
      const w10 = (1 - u) * v;
      const w11 = u * v;
      d = T[i00] * w00 + T[i01] * w01 + T[i10] * w10 + T[i11] * w11;
      gr = T[i00 + 1] * w00 + T[i01 + 1] * w01 + T[i10 + 1] * w10 + T[i11 + 1] * w11;
      gy = T[i00 + 2] * w00 + T[i01 + 2] * w01 + T[i10 + 2] * w10 + T[i11 + 2] * w11;
    } else {
      this.outline(rho, y);
      ({ d, gr, gy } = this.out);
    }
    const ux = rho > 1e-6 ? x / rho : 1;
    const uz = rho > 1e-6 ? z / rho : 0;
    g.set((gr * ux) / s.x, gy / s.y, (gr * uz) / s.z);
    const gl = g.length() || 1;
    g.divideScalar(gl);
    return d / gl;
  }

  /**
   * How far out along its normal a point of one surface must go to reach the union with the other, if the other's
   * distance from it is `d0` and changes by `c` for each step out: with the polynomial smooth minimum the union is
   * reached where t = (k - u)^2 / 4k, u = d0 + (c - 1) t, a quadratic whose smaller root this is.
   */
  private step(d0: number, c: number) {
    const { k } = this;
    const A = k - d0;
    const B = c - 1;
    const q = k + A * B;
    if (q < 0) return 0; // heading deeper into the other: out of sight, left where it is
    return Math.min(1.2 * k, Math.max(0, (A * A) / (A * B + 2 * k + 2 * Math.sqrt(k * q))));
  }

  /**
   * Lifts a point of one surface (normal `n`, both rewritten; `g0` is spent) onto the union with the other (a haunch, or the barrel
   * scaled by `s` when `h` is left out), given its distance `d0` from it and that distance's gradient `g0`; leaves it
   * where it is if that surface is far, or if the point lies deep inside it (out of sight).
   */
  private lift(p: Vector3, n: Vector3, d0: number, g0: Vector3, h: Haunch | undefined, s: Vector3) {
    const { k, G, T } = this;
    if (d0 >= k || d0 < -0.3 * k) return;
    let t = this.step(d0, n.dot(g0));
    if (t > 1e-3) {
      // Once more, with the other's change measured along the way.
      T.copy(p).addScaledVector(n, t);
      const d1 = h ? this.haunch(T, h, G) : this.barrel(T, s, G);
      t = this.step(d0, Math.max(-1, Math.min(1, (d1 - d0) / t)));
    }
    p.addScaledVector(n, t);
    const d = h ? this.haunch(p, h, G) : this.barrel(p, s, G);
    const w = clamp01(0.5 + (0.5 * (d - t)) / k);
    n.multiplyScalar(w).addScaledVector(G, 1 - w).normalize();
  }

  /** The barrel at scale `s`, each haunch's limb laid already: both lifted where they meet. */
  update(s: Vector3, haunches: Haunch[]) {
    const { base, baseN, P, N, G, k, done } = this;
    const pos = this.geo.attributes.position;
    const nor = this.geo.attributes.normal;
    const pa = pos.array as Float32Array;
    const na = nor.array as Float32Array;
    // While the haunches stay put and the barrel only breathes, the last blend serves, scaled.
    const key = [k, ...haunches.flatMap((h) => h.m.elements)];
    const same = key.length === done.key.length && key.every((v, i) => Math.abs(v - done.key[i]) < 1e-5);
    if (same && Math.abs(s.x / done.ref.x - 1) < 0.006 && Math.abs(s.y / done.ref.y - 1) < 0.006 && Math.abs(s.z / done.ref.z - 1) < 0.006) {
      const fx = s.x / done.ref.x;
      const fy = s.y / done.ref.y;
      const fz = s.z / done.ref.z;
      for (let o = 0; o < pa.length; o += 3) {
        pa[o] = done.pos[o] * fx;
        pa[o + 1] = done.pos[o + 1] * fy;
        pa[o + 2] = done.pos[o + 2] * fz;
      }
      pos.needsUpdate = true;
      haunches.forEach((h, j) => {
        const lp = h.limb.geo.attributes.position.array as Float32Array;
        const ln = h.limb.geo.attributes.normal.array as Float32Array;
        const l = done.lifted[j];
        for (let e = 0; e < done.counts[j]; e++) {
          const o = l[e * 7] * 3;
          lp.set(l.subarray(e * 7 + 1, e * 7 + 4), o);
          ln.set(l.subarray(e * 7 + 4, e * 7 + 7), o);
        }
        h.limb.geo.attributes.position.needsUpdate = true;
        h.limb.geo.attributes.normal.needsUpdate = true;
      });
      return;
    }
    done.key = key;
    done.ref.copy(s);
    // Each haunch's middle in the barrel's frame and how far from it the blend can reach, to pass by points beyond.
    const reach = this.reach;
    haunches.forEach((h, j) => {
      reach[j] ??= { c: new Vector3(), r2: 0 };
      reach[j].c.copy(h.c).applyMatrix4(h.m);
      reach[j].r2 = (Math.max(h.rx, h.up, h.down, h.rz) + k + 0.5) ** 2;
    });
    // The barrel near each haunch.
    const g0 = this.G0;
    for (let i = 0; i < pos.count; i++) {
      const o = i * 3;
      P.set(base[o] * s.x, base[o + 1] * s.y, base[o + 2] * s.z);
      N.set(baseN[o] / s.x, baseN[o + 1] / s.y, baseN[o + 2] / s.z).normalize();
      let near = -1;
      let dn = Infinity;
      for (let j = 0; j < haunches.length; j++) {
        if (P.distanceToSquared(reach[j].c) > reach[j].r2) continue;
        const d = this.haunch(P, haunches[j], G);
        if (d < dn) {
          dn = d;
          near = j;
          g0.copy(G);
        }
      }
      if (near >= 0 && dn < k) this.lift(P, N, dn, g0, haunches[near], s);
      pa[o] = done.pos[o] = P.x;
      pa[o + 1] = done.pos[o + 1] = P.y;
      pa[o + 2] = done.pos[o + 2] = P.z;
      na[o] = done.nor[o] = N.x;
      na[o + 1] = done.nor[o + 1] = N.y;
      na[o + 2] = done.nor[o + 2] = N.z;
    }
    pos.needsUpdate = true;
    nor.needsUpdate = true;
    // Each haunch near the barrel.
    haunches.forEach((h, j) => {
      const lp = h.limb.geo.attributes.position;
      const ln = h.limb.geo.attributes.normal;
      if (!done.lifted[j] || done.lifted[j].length < h.limb.topCount * 7) done.lifted[j] = new Float32Array(h.limb.topCount * 7);
      const l = done.lifted[j];
      let e = 0;
      const far = this.widest + (k + 0.5) / Math.min(s.x, s.z);
      for (let i = 0; i < h.limb.topCount; i++) {
        P.set(lp.getX(i), lp.getY(i), lp.getZ(i));
        if (Math.hypot(P.x / s.x, P.z / s.z) > far) continue;
        const d = this.barrel(P, s, G);
        if (d >= k || d < -0.3 * k) continue;
        N.set(ln.getX(i), ln.getY(i), ln.getZ(i));
        this.lift(P, N, d, this.G0.copy(G), undefined, s);
        lp.setXYZ(i, P.x, P.y, P.z);
        ln.setXYZ(i, N.x, N.y, N.z);
        l.set([i, P.x, P.y, P.z, N.x, N.y, N.z], e * 7);
        e++;
      }
      done.counts[j] = e;
      lp.needsUpdate = true;
      ln.needsUpdate = true;
    });
  }
}
