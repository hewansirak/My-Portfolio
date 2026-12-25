// The gold figures. Each one is the same 1,080 triangles, folded into another form.
import { add, cross, dot, len, mix, mul, sub, unit, type Vec } from './vec';
import { SHADE } from './shade';
import type { Form } from './figures';

type FaceOptions = { e?: Vec; tone?: number; hot?: number; flat?: number; flip?: number | boolean };
type Cap = Vec | number | undefined;
type SkinOptions = FaceOptions & { capA?: Cap; capB?: Cap };
type LatheOptions = SkinOptions & { x?: number; z?: number; twist?: number };
type TubeOptions = { half?: number; deep?: number; wide?: number };
/** Three corners, which edges are real folds, how light the metal is and how warm. */
export type Triangle = { v: [Vec, Vec, Vec]; e: Vec; tone: number; hot: number };
type Packed = Triangle & { s: number; c: Vec; k: number };
type Triangles = Triangle[] & {
  tri(a: Vec, b: Vec, c: Vec, o?: FaceOptions): void;
  quad(a: Vec, b: Vec, c: Vec, d: Vec, o?: FaceOptions): void;
};

const move = (T: Triangles, f: (p: Vec) => Vec) => {
  for (const t of T) t.v = [f(t.v[0]), f(t.v[1]), f(t.v[2])];
};
export const N = 1080;
const TAU = Math.PI * 2;
const rnd = (s: number) => () => (s = (s * 16807) % 2147483647) / 2147483647;
const make = (): Triangles => {
  const T = [] as unknown as Triangles;
  T.tri = (a, b, c, o = {}) =>
    T.push({ v: [a, b, c], e: [...(o.e || [1, 1, 1])] as Vec, tone: o.tone ?? 1, hot: o.hot || 0 });
  T.quad = (a, b, c, d, o = {}) => {
    if (o.flip) {
      T.tri(b, c, d, { ...o, e: [1, o.flat ? 0 : 1, 1] });
      T.tri(b, d, a, { ...o, e: [1, 1, o.flat ? 0 : 1] });
    } else {
      T.tri(a, b, c, { ...o, e: [1, o.flat ? 0 : 1, 1] });
      T.tri(a, c, d, { ...o, e: [1, 1, o.flat ? 0 : 1] });
    }
  };
  return T;
};
// rings joined into a folded skin
const skin = (T: Triangles, R: Vec[][], o: SkinOptions = {}) => {
  const n = R[0].length;
  for (let i = 0; i < R.length - 1; i++)
    for (let k = 0; k < n; k++) {
      const m = (k + 1) % n;
      T.quad(R[i][k], R[i][m], R[i + 1][m], R[i + 1][k], { ...o, flip: (i + k) % 2 });
    }
  for (const [r, on] of [
    [R[0], o.capA],
    [R[R.length - 1], o.capB],
  ] as [Vec[], Cap][])
    if (on) {
      const c = mul(
          r.reduce<Vec>((s, p) => add(s, p), [0, 0, 0]),
          1 / n,
        ),
        q = Array.isArray(on) ? on : c;
      for (let k = 0; k < n; k++) T.tri(q, r[k], r[(k + 1) % n], o);
    }
  return T;
};
// a bar or a stem: points in space with a thickness
const tube = (pts: Vec[], rad: number[], n: number, o: TubeOptions = {}) => {
  const f: Vec[][] = [];
  for (let i = 0; i < pts.length; i++) {
    const t = unit(sub(pts[Math.min(i + 1, pts.length - 1)], pts[Math.max(i - 1, 0)])),
      s = unit(add([0, 0, 1], t, -t[2])),
      u = cross(s, t);
    f.push(
      Array.from({ length: n }, (_, k) => {
        const a = ((k + (o.half ? 0.5 : 0)) / n) * TAU;
        return add(
          add(pts[i], u, Math.cos(a) * rad[i] * (o.deep || 1)),
          s,
          Math.sin(a) * rad[i] * (o.wide || 1),
        );
      }),
    );
  }
  return f;
};

const lift = (T: Triangles, y: number, k = 1, x = 0, z = 0) => {
  move(T, (p) => [p[0] * k + x, p[1] * k + y, p[2] * k + z]);
  return T;
};
const lathe = (T: Triangles, list: [number, number][], n: number, o: LatheOptions = {}) =>
  skin(
    T,
    list.map(([r, y], i) =>
      Array.from({ length: n }, (_, k) => {
        const a = ((k + (i % 2) * 0.5 * (o.twist ?? 1)) / n) * TAU;
        return [(o.x || 0) + Math.cos(a) * r, y, (o.z || 0) + Math.sin(a) * r] as Vec;
      }),
    ),
    o,
  );

function scales() {
  const T = make();
  lathe(
    T,
    [
      [0.4, 0],
      [0.42, 0.05],
      [0.3, 0.09],
      [0.17, 0.14],
      [0.075, 0.2],
      [0.055, 0.42],
      [0.082, 0.47],
      [0.05, 0.52],
      [0.04, 0.98],
      [0.066, 1.03],
      [0.04, 1.08],
      [0.03, 1.28],
    ],
    8,
    { capA: 1, capB: [0, 1.31, 0] },
  );
  const tilt = -0.115,
    end = (s: number): Vec => [s * 0.74, 1.22 - s * tilt, 0];
  for (const s of [1, -1]) {
    const E = end(s),
      p = Array.from({ length: 7 }, (_, i) => {
        const t = i / 6;
        return [E[0] * t, 1.2 + (E[1] - 1.2) * t + Math.sin(t * Math.PI) * 0.055, 0] as Vec;
      });
    skin(T, tube(p, [0.052, 0.046, 0.042, 0.036, 0.032, 0.028, 0.04], 4, { half: 1 }), { capB: 1 });
    const y = E[1] - 0.56;
    for (let k = 0; k < 3; k++) {
      const a = (k / 3) * TAU + 0.5,
        q: Vec = [E[0] + Math.cos(a) * 0.285, y + 0.02, Math.sin(a) * 0.285];
      skin(T, tube([E, q], [0.006, 0.006], 3), { tone: 0.9 });
    }
    lathe(
      T,
      [
        [0.3, y + 0.02],
        [0.235, y - 0.055],
        [0.12, y - 0.105],
      ],
      12,
      { x: E[0], capB: 1 },
    );
    lathe(
      T,
      [
        [0.3, y + 0.02],
        [0.27, y + 0.012],
      ],
      12,
      { x: E[0], capB: [E[0], y - 0.02, 0], tone: 0.7 },
    );
  }
  star(T, [0, 1.42, 0], 0.115, 0);
  // one side holds a single bright piece
  oct(T, [-0.74, 1.22 + tilt - 0.56 + 0.105, 0], 0.115, 1);
  return T;
}
const oct = (T: Triangles, c: Vec, r: number, hot = 0, sy = 1) => {
  const A = [0, 1, 2, 3, 4].map((i) => add(c, [Math.cos((i / 5) * TAU) * r, 0, Math.sin((i / 5) * TAU) * r])),
    up = add(c, [0, r * 1.15 * sy, 0]),
    dn = add(c, [0, -r * 0.9 * sy, 0]);
  for (let i = 0; i < 5; i++) {
    T.tri(up, A[i], A[(i + 1) % 5], { hot });
    T.tri(dn, A[(i + 1) % 5], A[i], { hot });
  }
};

// twelve five-pointed stars grown together into one: every flat face you see is a pentagram
const star = (T: Triangles, c: Vec, R: number, hot: number) => {
  const f = (1 + Math.sqrt(5)) / 2,
    ico: Vec[] = [];
  for (const s of [1, -1]) for (const q of [1, -1]) ico.push([0, s, q * f], [s, q * f, 0], [q * f, 0, s]);
  const k = 1 / Math.hypot(1, f),
    tips = ico.map((p) => mul(p, k));
  const faces: Vec[] = [];
  for (let a = 0; a < 12; a++)
    for (let b = a + 1; b < 12; b++)
      for (let d = b + 1; d < 12; d++)
        if (
          [
            [a, b],
            [b, d],
            [a, d],
          ].every(([x, y]) => len(sub(tips[x], tips[y])) < 1.1)
        )
          faces.push([a, b, d]);
  const mid = faces.map((q) => mul(unit(add(add(tips[q[0]], tips[q[1]]), tips[q[2]])), 0.425));
  const turn = (p: Vec): Vec => {
    const a = 0.42,
      b = 0.3,
      y = [p[0] * Math.cos(a) - p[2] * Math.sin(a), p[1], p[0] * Math.sin(a) + p[2] * Math.cos(a)];
    return [y[0], y[1] * Math.cos(b) - y[2] * Math.sin(b), y[1] * Math.sin(b) + y[2] * Math.cos(b)];
  };
  for (let t = 0; t < 12; t++) {
    const near = faces.map((q, i) => (q.includes(t) ? i : -1)).filter((i) => i >= 0),
      ax = tips[t],
      e1 = unit(sub(mid[near[0]], mul(ax, dot(mid[near[0]], ax)))),
      e2 = cross(ax, e1);
    near.sort(
      (i, j) => Math.atan2(dot(mid[i], e2), dot(mid[i], e1)) - Math.atan2(dot(mid[j], e2), dot(mid[j], e1)),
    );
    for (let i = 0; i < near.length; i++)
      T.tri(
        add(c, turn(mul(tips[t], R))),
        add(c, turn(mul(mid[near[i]], R))),
        add(c, turn(mul(mid[near[(i + 1) % near.length]], R))),
        { hot: hot && t === hot ? 1 : 0 },
      );
  }
};
function pentagram() {
  const T = make();
  star(T, [0, 1.02, 0], 0.92, 4);
  return T;
}

function book() {
  const T = make(),
    L = 9;
  for (const s of [1, -1]) {
    for (let i = 0; i < L; i++) {
      const t = i / (L - 1),
        a = ((8 + 74 * Math.pow(t, 1.25)) * Math.PI) / 180,
        w = 0.92 - 0.05 * t,
        bend = 0.2 * (1 - t * 0.55),
        row = (z: number) =>
          Array.from({ length: 5 }, (_, k) => {
            const u = k / 4,
              r = u * w;
            return [
              s * (Math.cos(a) * r + Math.sin(a) * bend * Math.sin(u * Math.PI) * 0.55 * (1 - t)),
              0.3 + Math.sin(a) * r + Math.cos(a) * bend * Math.sin(u * Math.PI * 0.95),
              z,
            ] as Vec;
          }),
        A = row(-0.6),
        M = row(0).map((p, k) => add(p, [0, k % 2 ? 0.012 : -0.004, 0])),
        B = row(0.6),
        hot = s > 0 && i === L - 2 ? 1 : 0;
      for (let k = 0; k < 4; k++) {
        T.quad(A[k], A[k + 1], M[k + 1], M[k], { hot, flip: k % 2, tone: i ? 1.45 : 0.85 });
        T.quad(M[k], M[k + 1], B[k + 1], B[k], { hot, flip: (k + 1) % 2, tone: i ? 1.45 : 0.85 });
      }
    }
  }
  skin(
    T,
    tube(
      [
        [0, 0.27, -0.62],
        [0, 0.255, 0],
        [0, 0.27, 0.62],
      ],
      [0.06, 0.06, 0.06],
      5,
    ),
    { capA: 1, capB: 1, tone: 0.62 },
  );
  move(T, ([x, y, z]) => {
    const a = 0.52,
      b = -0.42,
      X = x * Math.cos(b) - z * Math.sin(b),
      Z = x * Math.sin(b) + z * Math.cos(b);
    return [X, 0.48 + (y - 0.3) * Math.cos(a) - Z * Math.sin(a), (y - 0.3) * Math.sin(a) + Z * Math.cos(a)];
  });
  return T;
}

function planes() {
  const T = make(),
    plane = (c: Vec, s: number, yaw: number, pitch: number, roll: number, hot: number) => {
      const P = (
        [
          [-1, 0, 0],
          [0.62, 0.06, 0.62],
          [0.62, 0.06, -0.62],
          [0.62, 0.02, 0.1],
          [0.62, 0.02, -0.1],
          [0.58, -0.34, 0],
        ] as Vec[]
      ).map(([x, y, z]) => {
        let a = roll,
          q: Vec = [x, y * Math.cos(a) - z * Math.sin(a), y * Math.sin(a) + z * Math.cos(a)];
        a = pitch;
        q = [q[0] * Math.cos(a) - q[1] * Math.sin(a), q[0] * Math.sin(a) + q[1] * Math.cos(a), q[2]];
        a = yaw;
        q = [q[0] * Math.cos(a) - q[2] * Math.sin(a), q[1], q[0] * Math.sin(a) + q[2] * Math.cos(a)];
        return add(c, mul(q, s));
      });
      const [n, l, r, a, b, k] = P;
      T.tri(n, l, a, { hot, tone: 1.5 });
      T.tri(n, b, r, { hot, tone: 1.5 });
      T.tri(n, a, k, { hot, tone: 1.1 });
      T.tri(n, k, b, { hot, tone: 1.1 });
    };
  plane([-0.22, 1.08, 0.3], 0.86, 0.42, -0.3, 0.62, 0);
  plane([0.62, 1.66, -0.25], 0.46, 0.34, -0.34, 0.5, 0);
  plane([0.8, 0.74, 0.15], 0.4, 0.52, -0.22, 0.7, 1);
  plane([-0.52, 1.92, -0.5], 0.31, 0.34, -0.4, 0.42, 0);
  plane([0.08, 0.34, 0.4], 0.27, 0.44, -0.18, 0.66, 0);
  return T;
}

const ball = (n: number) => {
  const f = (1 + Math.sqrt(5)) / 2;
  const V = (
    [
      [-1, f, 0],
      [1, f, 0],
      [-1, -f, 0],
      [1, -f, 0],
      [0, -1, f],
      [0, 1, f],
      [0, -1, -f],
      [0, 1, -f],
      [f, 0, -1],
      [f, 0, 1],
      [-f, 0, -1],
      [-f, 0, 1],
    ] as Vec[]
  ).map(unit);
  let F: Vec[] = [
    [0, 11, 5],
    [0, 5, 1],
    [0, 1, 7],
    [0, 7, 10],
    [0, 10, 11],
    [1, 5, 9],
    [5, 11, 4],
    [11, 10, 2],
    [10, 7, 6],
    [7, 1, 8],
    [3, 9, 4],
    [3, 4, 2],
    [3, 2, 6],
    [3, 6, 8],
    [3, 8, 9],
    [4, 9, 5],
    [2, 4, 11],
    [6, 2, 10],
    [8, 6, 7],
    [9, 8, 1],
  ];
  for (let i = 0; i < n; i++) {
    const m: Record<string, number> = {},
      mid = (a: number, b: number) => {
        const k = a < b ? a + '_' + b : b + '_' + a;
        return (m[k] ??= V.push(unit(add(V[a], V[b]))) - 1);
      };
    F = F.flatMap(([a, b, c]) => {
      const x = mid(a, b),
        y = mid(b, c),
        z = mid(c, a);
      return [
        [a, x, z],
        [b, y, x],
        [c, z, y],
        [x, y, z],
      ] as Vec[];
    });
  }
  return { V, F };
};
// the side you see is finely folded, the far side only closes the shape
function brain() {
  const T = make(),
    wave = (x: number, y: number, z: number) =>
      Math.sin(x * 9 + 2.4 * Math.sin(y * 5.5 + 0.6) + z * 3) * 0.6 +
      Math.sin(y * 10.5 - x * 4.2 + 2 * Math.sin(x * 6 + z * 5)) * 0.5,
    side = (n: number, s: number) => {
      const B = ball(n),
        P = B.V.map(([x, y, z]) => {
          const g = 1 + 0.062 * wave(x, y, z) * (s > 0 ? 1 : 0.4),
            f = x < 0 ? 1 : 0.96,
            Y = y > 0 ? y * 0.66 : y * 0.4,
            X = x * 0.92 * f;
          return [
            X * g,
            1.12 + Y * g - 0.13 * x * x * (x > 0 ? 1.25 : 0.55),
            s * (Math.max(0, z) * 0.56 * g * (1 - 0.16 * Math.abs(x)) + 0.012),
          ] as Vec;
        });
      for (const [a, b, c] of B.F) {
        if (B.V[a][2] + B.V[b][2] + B.V[c][2] < 0.001) continue;
        const m = mul(add(add(P[a], P[b]), P[c]), 1 / 3);
        T.tri(P[a], P[b], P[c], { hot: s > 0 && len(sub(m, [-0.34, 1.42, 0.4])) < 0.205 ? 1 : 0 });
      }
    };
  side(3, 1);
  side(1, -1);
  const lump = (c: Vec, r: Vec, n: number, bump: number, tone: number) => {
    const B = ball(n),
      q = (i: number): Vec => {
        const [x, y, z] = B.V[i],
          g = 1 + bump * (n > 1 ? wave(x * 0.8, y, z) : Math.sin(y * 17));
        return [c[0] + x * r[0] * g, c[1] + y * r[1] * g, c[2] + z * r[2] * g];
      };
    for (const [a, b, d] of B.F) T.tri(q(a), q(b), q(d), { tone });
  };
  lump([-0.2, 0.8, 0.27], [0.47, 0.185, 0.21], 1, 0.03, 0.96);
  lump([0.55, 0.66, 0.06], [0.27, 0.17, 0.32], 1, 0.07, 0.84);
  skin(
    T,
    tube(
      [
        [0.22, 0.8, 0.02],
        [0.27, 0.56, 0.02],
        [0.33, 0.34, 0.02],
        [0.36, 0.14, 0.02],
      ],
      [0.13, 0.1, 0.078, 0.058],
      6,
    ),
    { capB: 1, tone: 0.8 },
  );
  return T;
}

function depth() {
  const T = make();
  for (let i = 0; i < 12; i++) {
    const t = i / 11,
      z = 0.95 - 1.9 * t,
      k = 0.84 - 0.2 * t,
      a0 = -0.2 + i * 0.085,
      w = 0.095,
      d = 0.038,
      hot = i === 3 || i === 8 ? 1 : 0,
      P = (r: number, zz: number) =>
        [0, 1, 2, 3, 4, 5].map((j) => {
          const a = a0 + ((j + 0.5) / 6) * TAU;
          return [Math.cos(a) * r, 1.0 + Math.sin(a) * r, zz] as Vec;
        }),
      A = P(k, z),
      B = P(k - w, z),
      C = P(k, z - d),
      D = P(k - w, z - d);
    for (let j = 0; j < 6; j++) {
      const m = (j + 1) % 6,
        o = { hot, flat: 1 };
      T.quad(A[j], A[m], B[m], B[j], { ...o, flat: 0, flip: j % 2 });
      T.quad(C[j], C[m], D[m], D[j], o);
      T.quad(A[j], A[m], C[m], C[j], o);
      T.quad(B[j], B[m], D[m], D[j], o);
    }
  }
  move(T, ([x, y, z]) => {
    const b = 0.56;
    return [x * Math.cos(b) + z * Math.sin(b), y, -x * Math.sin(b) + z * Math.cos(b)];
  });
  return lift(T, 0.1, 0.9);
}

// the flower on the contact page
function flower() {
  const T = make();
  for (const [n, r, up, off, w, y0] of [
    [8, 0.98, 0.3, 0, 0.3, 0.98],
    [8, 0.74, 0.56, 0.5, 0.26, 1.02],
    [6, 0.44, 0.78, 0.2, 0.2, 1.05],
  ])
    for (let i = 0; i < n; i++) {
      const a = ((i + off) / n) * TAU,
        d: Vec = [Math.cos(a), 0, Math.sin(a)],
        s: Vec = [-Math.sin(a), 0, Math.cos(a)],
        at = (t: number, side: number, lift: number) =>
          add(
            add(
              [0, y0 + Math.sin(up) * r * t - 0.16 * t * t * t * (up < 0.5 ? 1.6 : 0) + lift, 0],
              d,
              0.06 + Math.cos(up) * r * t,
            ),
            s,
            side,
          ),
        rib = [at(0, 0, 0), at(0.32, 0, -0.03), at(0.66, 0, -0.028), at(1, 0, 0.02)],
        L = [at(0.05, -0.05, 0), at(0.36, -w * 0.8, 0.035), at(0.7, -w * 0.72, 0.035)],
        Q = [at(0.05, 0.05, 0), at(0.36, w * 0.8, 0.035), at(0.7, w * 0.72, 0.035)];
      for (const [S, f] of [
        [L, 0],
        [Q, 1],
      ] as [Vec[], number][]) {
        T.tri(rib[0], S[0], rib[1]);
        T.quad(S[0], S[1], rib[2], rib[1], { flip: f });
        T.quad(S[1], S[2], rib[3], rib[2], { flip: 1 - f });
      }
    }
  const C = ball(1);
  for (const [a, b, c] of C.F) {
    const q = (i: number): Vec => {
      const [x, y, z] = C.V[i];
      return [x * 0.165, 1.09 + y * 0.1, z * 0.165];
    };
    T.tri(q(a), q(b), q(c), { hot: 1 });
  }
  {
    const c = Math.cos(0.82),
      k = Math.sin(0.82);
    move(T, ([x, y, z]) => [x, 1.04 + (y - 0.98) * c - z * k, (y - 0.98) * k + z * c]);
  }
  skin(
    T,
    tube(
      [
        [0, 0.98, 0],
        [0.03, 0.7, 0],
        [0.02, 0.36, 0.02],
        [-0.02, 0, 0],
        [-0.03, -0.2, 0],
      ],
      [0.04, 0.032, 0.03, 0.036, 0.04],
      5,
    ),
    { tone: 0.7 },
  );
  for (const [y, a, l] of [
    [0.42, 0.5, 0.62],
    [0.3, 3.5, 0.54],
  ]) {
    const d: Vec = [Math.cos(a), 0, Math.sin(a)],
      s: Vec = [-Math.sin(a), 0, Math.cos(a)],
      p = (t: number, w: number, h: number) =>
        add(add([0, y + 0.34 * t - 0.1 * t * t + h, 0], d, l * t), s, w);
    T.tri(p(0, 0, 0), p(0.45, 0.13, 0.03), p(0.5, 0, -0.02), { tone: 0.8 });
    T.tri(p(0, 0, 0), p(0.5, 0, -0.02), p(0.45, -0.13, 0.03), { tone: 0.8 });
    T.tri(p(0.45, 0.13, 0.03), p(1, 0, 0), p(0.5, 0, -0.02), { tone: 0.8 });
    T.tri(p(0.5, 0, -0.02), p(1, 0, 0), p(0.45, -0.13, 0.03), { tone: 0.8 });
  }
  return T;
}

// the sun on the front page: a flat round plate of gold, ring by ring, that later folds itself into the work
export const PLATE = { y: 0.95, z: -1.15, r: 1.66 };
function sun() {
  const T = make(),
    K = 13,
    at = (k: number, j: number): Vec => {
      const a = (j / (6 * k)) * TAU + (k % 2 ? 0 : (0.5 / (6 * k)) * TAU),
        r = (PLATE.r * k) / K;
      return k
        ? [Math.cos(a) * r, PLATE.y + Math.sin(a) * r, PLATE.z + 0.012]
        : [0, PLATE.y, PLATE.z + 0.012];
    };
  for (let k = 1; k <= K; k++)
    for (let q = 0; q < 6; q++)
      for (let j = 0; j < k; j++) {
        const o = q * k + j,
          i = q * (k - 1) + j,
          m = Math.max(1, 6 * (k - 1));
        T.tri(at(k - 1, k > 1 ? i % m : 0), at(k, o), at(k, o + 1), { tone: 10, hot: 1, e: [0, 0, 0] });
        if (j < k - 1)
          T.tri(at(k - 1, i % m), at(k, o + 1), at(k - 1, (i + 1) % m), { tone: 10, hot: 1, e: [0, 0, 0] });
      }
  return T;
}

// every form gets exactly N triangles: big ones are cut in two, without showing the cut
function fill(T: Triangles): Packed[] {
  const area = (t: Triangle) => len(cross(sub(t.v[1], t.v[0]), sub(t.v[2], t.v[0])));
  if (T.length > N) throw new Error('too many folds: ' + T.length);
  const Q: Packed[] = T.map((t) => ({ ...t, s: area(t), c: t.v[0], k: 0 }));
  while (Q.length < N) {
    let m = 0;
    for (let i = 1; i < Q.length; i++) if (Q[i].s > Q[m].s) m = i;
    const t = Q[m],
      l = [0, 1, 2].map((i) => len(sub(t.v[(i + 1) % 3], t.v[i]))),
      i = l.indexOf(Math.max(...l)),
      [a, b, c] = [t.v[i], t.v[(i + 1) % 3], t.v[(i + 2) % 3]],
      h = mix(a, b, 0.5),
      [ea, eb, ec] = [t.e[i], t.e[(i + 1) % 3], t.e[(i + 2) % 3]]; // e[k] is the edge across from corner k
    Q[m] = { ...t, v: [a, h, c], e: [0, eb, ec], s: t.s / 2 };
    Q.push({ ...t, v: [h, b, c], e: [ea, 0, ec], s: t.s / 2 });
  }
  const mid = (t: Triangle) => mul(add(add(t.v[0], t.v[1]), t.v[2]), 1 / 3),
    R = rnd(9);
  Q.forEach((t) => {
    t.c = mid(t);
    t.k = t.c[1] + 0.22 * (R() - 0.5);
  });
  return Q.sort((a, b) => a.k - b.k);
}
// three corners, then tone, warmth and which edges are real folds, then the baked shade for both sides
function pack(Q: Packed[], shade?: string) {
  const F = new Float32Array(N * 18);
  Q.forEach((t, i) => {
    const o = i * 18;
    for (let j = 0; j < 3; j++) {
      F.set(t.v[j], o + j * 3);
      for (let s = 0; s < 2; s++)
        F[o + 12 + s * 3 + j] = shade ? (shade.charCodeAt(i * 6 + s * 3 + j) - 65) / 15 : 0.95;
    }
    F[o + 9] = t.tone;
    F[o + 10] = t.hot;
    F[o + 11] = t.e[0] + t.e[1] * 2 + t.e[2] * 4;
  });
  return F;
}
const forms: Record<Form, () => Triangles> = { sun, scales, book, pentagram, planes, brain, depth, flower };
// an edge counts as a fold only where the surface really bends
function creases(T: Triangles, least: number) {
  const key = (p: Vec) => p.map((v) => Math.round(v * 2000)).join(),
    E = new Map<string, [number, number][]>(),
    N_ = T.map((t) => unit(cross(sub(t.v[1], t.v[0]), sub(t.v[2], t.v[0]))));
  T.forEach((t, i) => {
    for (let k = 0; k < 3; k++) {
      const a = key(t.v[(k + 1) % 3]),
        b = key(t.v[(k + 2) % 3]),
        id = a < b ? a + '|' + b : b + '|' + a;
      const list = E.get(id) || [];
      list.push([i, k]);
      E.set(id, list);
    }
  });
  for (const l of E.values()) {
    if (l.length !== 2) continue;
    const [[a, i], [b, j]] = l;
    if (Math.abs(dot(N_[a], N_[b])) > Math.cos((least * Math.PI) / 180)) T[a].e[i] = T[b].e[j] = 0;
  }
  return T;
}
export const raw = (k: Form) => fill(k === 'sun' ? forms[k]() : creases(forms[k](), k === 'brain' ? 24 : 15));

export const packed = (k: Form) => pack(raw(k), SHADE[k]);
