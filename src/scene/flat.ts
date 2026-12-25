// Without 3D the same figures are drawn flat, once.
import { raw } from './folds';
import { FIGURES, type Figure, type Form } from './figures';
import { SHADE } from './shade';
import { clamp, cross, dot, len, lerp, mul, sub, type Vec } from './vec';

type Shot = { form: Form; turn: number; mid: number };
/** The flower of the contact page. */
export const FLOWER: Shot = { form: 'flower', turn: -0.3, mid: 0.95 };

const RAMP = [
  [0, 40, 24, 11],
  [0.22, 96, 62, 30],
  [0.48, 176, 118, 49],
  [0.72, 255, 195, 77],
  [0.9, 241, 208, 168],
  [1, 255, 246, 230],
];
function gold(brightness: number) {
  const v = clamp(brightness);
  const i = Math.max(
    1,
    RAMP.findIndex((r) => v <= r[0]),
  );
  const [a, b] = [RAMP[i - 1], RAMP[i]];
  const t = (v - a[0]) / (b[0] - a[0]);
  return `rgb(${[1, 2, 3].map((k) => Math.round(lerp(a[k], b[k], t))).join()})`;
}

const SIZE = 720;
const LIGHT: Vec = [-0.45, 0.62, 0.64];

function facets({ form, turn, mid }: Shot, evening: boolean) {
  const [c, s] = [Math.cos(turn), Math.sin(turn)];
  const shade = SHADE[form] ?? '';
  const triangles = raw(form).map((t, j) => {
    const p = t.v.map(([x, y, z]): Vec => [c * x + s * z, y - mid, -s * x + c * z]);
    const face = cross(sub(p[1], p[0]), sub(p[2], p[0]));
    const front = face[2] >= 0;
    const n = mul(face, (front ? 1 : -1) / (len(face) || 1));
    const open = [0, 1, 2].reduce(
      (sum, k) => sum + (shade.charCodeAt(j * 6 + (front ? 0 : 3) + k) - 65) / 45,
      0,
    );
    const k = Math.max(0, dot(n, LIGHT));
    const lit = (evening ? 0.12 : 0.24) + 0.64 * k + 0.34 * Math.pow(k, 9);
    return {
      p,
      depth: (p[0][2] + p[1][2] + p[2][2]) / 3,
      colour: gold(lit * (0.38 + 0.62 * open) * t.tone + t.hot * 0.3),
    };
  });
  return triangles.sort((a, b) => a.depth - b.depth);
}

function draw(g: CanvasRenderingContext2D, shot: Shot, evening: boolean) {
  const half = SIZE / 2;
  const scale = SIZE * 0.355;
  const list = facets(shot, evening);
  const trace = (p: Vec[], grow = 1, dx = 0, dy = 0) => {
    p.forEach(([x, y], k) =>
      g[k ? 'lineTo' : 'moveTo'](half + x * scale * grow + dx, half - y * scale * grow + dy),
    );
    g.closePath();
  };
  if (!evening) {
    const plate = g.createRadialGradient(SIZE * 0.36, SIZE * 0.3, 0, half, half, SIZE * 0.56);
    plate.addColorStop(0, '#fffefb');
    plate.addColorStop(1, '#f6e3c6');
    g.fillStyle = plate;
    g.strokeStyle = '#d99a2b';
    g.lineWidth = SIZE * 0.005;
    g.beginPath();
    g.arc(half, half, SIZE * 0.4975, 0, 7);
    g.fill();
    g.stroke();
  }
  // the shadow on the plate
  g.save();
  g.beginPath();
  g.arc(half, half, half, 0, 7);
  g.clip();
  g.filter = 'blur(9px)';
  g.fillStyle = evening ? 'rgba(40,22,8,.35)' : 'rgba(150,104,52,.42)';
  g.beginPath();
  for (const t of list) trace(t.p, 1.06, 30, 34);
  g.fill();
  g.restore();
  g.lineWidth = 0.6;
  for (const t of list) {
    g.beginPath();
    trace(t.p);
    g.fillStyle = g.strokeStyle = t.colour;
    g.fill();
    g.stroke();
  }
}

export function drawFlat(scenes: HTMLElement[], shots: Shot[], evening: boolean) {
  scenes.forEach((scene, i) => {
    const shot = shots[i];
    const old = scene.querySelector<HTMLCanvasElement>('.still');
    if (!shot || old?.dataset.form === shot.form) return;
    old?.remove();
    const canvas = document.createElement('canvas');
    canvas.className = 'still';
    canvas.dataset.form = shot.form;
    canvas.setAttribute('aria-hidden', 'true');
    canvas.width = canvas.height = SIZE * 1.5;
    const g = canvas.getContext('2d');
    if (!g) return;
    g.scale(1.5, 1.5);
    draw(g, shot, evening);
    scene.append(canvas);
  });
}

/** One figure on its plate, for the dashboard. */
export function drawFigure(canvas: HTMLCanvasElement, form: Figure) {
  const g = canvas.getContext('2d');
  if (!g) return;
  g.setTransform(canvas.width / SIZE, 0, 0, canvas.height / SIZE, 0, 0);
  g.clearRect(0, 0, SIZE, SIZE);
  draw(g, { form, ...FIGURES[form] }, false);
}
