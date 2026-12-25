export type Vec = [number, number, number];
export type Vec4 = [number, number, number, number];

export const add = (a: Vec, b: Vec, k = 1): Vec => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
export const sub = (a: Vec, b: Vec): Vec => add(a, b, -1);
export const mul = (a: Vec, k: number): Vec => [a[0] * k, a[1] * k, a[2] * k];
export const dot = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a: Vec, b: Vec): Vec => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
export const len = (a: Vec) => Math.hypot(...a);
export const unit = (a: Vec): Vec => mul(a, 1 / (len(a) || 1));
export const mix = (a: Vec, b: Vec, t: number): Vec => add(mul(a, 1 - t), b, t);

/** The three directions of a camera that stands at `eye` and looks at `aim`. */
export const axes = (eye: Vec, aim: Vec): [Vec, Vec, Vec] => {
  const z = unit(sub(eye, aim));
  const x = unit(cross([0, 1, 0], z));
  return [x, cross(z, x), z];
};

export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const smooth = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
