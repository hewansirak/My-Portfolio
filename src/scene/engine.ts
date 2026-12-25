// Scrolling folds the sun into each project and lets the day in. The pointer carries the light.
import { drawFlat, FLOWER } from './flat';
import { FIGURES, type Figure, type Form } from './figures';
import { PLATE } from './folds';
import { createRenderer, type Dots, type Picture, type Renderer } from './renderer';
import { add, axes, clamp, lerp, smooth, type Vec, type Vec4 } from './vec';

export type Page = 'home' | 'contact' | 'other';
export type Portrait = { src: string; facing?: string; round?: boolean };
type Options = { portrait: Portrait; look: 'gold' | 'white'; figures: Figure[] };
type Shot = { form: Form; turn: number; mid: number; spin: number };
type Box = { left: number; w: number; top: number; h: number };
type Plan = { R: number; cx: number; cy: number; me: { q: number; x: number; y: number } };
type Camera = Pick<Picture, 'eye' | 'aim' | 'fx' | 'fy'> & { mx: number; my: number };

const FAR = 6.4; // how far the camera stands from the figure
const UNIT = (FAR - PLATE.z) / FAR / PLATE.r;

const loadImage = async (src: string) => {
  const image = new Image();
  image.src = src;
  await image.decode();
  return image;
};

/** Cuts a picture into a circle. */
function circle(image: HTMLImageElement) {
  const canvas = document.createElement('canvas');
  const size = (canvas.width = canvas.height = Math.min(image.naturalWidth, image.naturalHeight, 1200));
  const g = canvas.getContext('2d')!;
  g.arc(size / 2, size / 2, size / 2 - 1, 0, 7);
  g.clip();
  g.drawImage(image, 0, 0, size, size);
  return canvas;
}

export function createEngine(options: Options) {
  const root = document.documentElement;
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const mouse = matchMedia('(hover:hover)');
  const closing = new AbortController();
  const { signal } = closing;

  // the engine owns these elements, so React never has to move them
  const stage = document.createElement('div');
  stage.className = 'stage';
  stage.setAttribute('aria-hidden', 'true');
  const sun = document.createElement('div');
  sun.className = 'sun';
  const canvas = document.createElement('canvas');
  stage.append(sun, canvas);
  const spark = document.createElement('div');
  spark.className = 'spark';
  spark.setAttribute('aria-hidden', 'true');
  document.body.append(spark);

  let renderer: Renderer | undefined;
  let shots: Shot[] = [];
  let page: Page = 'other';
  let started = false;

  // the size of things on the page
  let w = 1;
  let h = 1;
  let windowH = 1;
  let narrow = false;
  let side = 0;
  let top = 0;
  let plan: Plan = { R: 1, cx: 0, cy: 0, me: { q: 1, x: 0, y: 0 } };
  let scenes: HTMLElement[] = [];
  let words: HTMLElement[] = [];
  let boxes: Box[] = [];
  let stops: number[] = [];
  let shown: number[] = [];
  let gilt: HTMLElement[] = [];
  let covers: HTMLElement[] = [];
  let calm: HTMLElement | null = null;
  let calmTop = 0;
  let calmEnd = 0;

  // the light and the time
  const light = { x: 0, y: 0, tx: 0, ty: 0, vx: 0, vy: 0, seen: -1e9, tap: false };
  let at: [number, number] = [0, 0];
  let tilt: [number, number] = [0, 0];
  let s = 0; // how far the gold has travelled: 0 is the sun, 1 the first project, and so on
  let time = 0;
  let rise = 1;
  let gone = 0;
  let noon = 0;
  let arrive = 1;
  let bloom = 1;
  let zone: Vec4 = [0, -9e3, 1, 1];
  let drops: { x: number; z: number; t: number; a: number }[] = [];
  let lastDrop = 0;
  let quality = 1;
  let slow = 0;
  let running = false;
  let last = 0;
  let t0 = 0;
  let shownAt = 0;
  let warmed = 0;

  const setShots = (figures: Figure[]) => {
    const forms = figures.length ? figures : (['scales'] as Figure[]);
    shots = [{ form: 'sun', turn: 0, mid: 0, spin: 0 }, ...forms.map((form) => ({ form, ...FIGURES[form] }))];
    warmed = 0;
  };
  setShots(options.figures);

  // ---------- where things stand ----------

  /** The sun, and the picture that stands in front of it. */
  function makePlan(under: number): Plan {
    const picture = (R: number, cx: number, cy: number, me: Plan['me']): Plan => {
      if (!options.portrait.round) return { R, cx, cy, me };
      const q = R * 1.9;
      return { R, cx, cy, me: { q, x: cx - q / 2, y: cy - q / 2 } };
    };
    if (narrow) {
      const room = under - top;
      const R = Math.min(w * 0.42, (room - 4) / 2.3);
      const cx = w / 2;
      const cy = top + 8 + R + Math.max(0, room - 2.3 * R - 4) * 0.5;
      const q = (2.18 * R) / 0.781;
      return picture(R, cx, cy, { q, x: cx - 0.08 * R - 0.49 * q, y: cy + 1.32 * R - q });
    }
    const R = Math.min(h * 0.375, (w - side * 2) * 0.262);
    const cx = w - side - R;
    const cy = h * 0.49;
    const q = (h - cy + 0.86 * R) / 0.781 + 10;
    return picture(R, cx, cy, { q, x: cx - 0.3 * R - 0.49 * q, y: h + 8 - q });
  }

  function measure() {
    const width = root.clientWidth;
    const area = stage.getBoundingClientRect();
    const y = scrollY;
    const box = (e: Element): Box => {
      const b = e.getBoundingClientRect();
      return { left: b.left, w: b.width, top: b.top + y, h: b.height };
    };
    if (!area.width) return;
    windowH = innerHeight;
    w = area.width;
    h = area.height;
    narrow = width < 820 && windowH > width;
    side = clamp(width * 0.05, 20, 84) + Math.max(0, (width - 1480) / 2);
    top = document.querySelector<HTMLElement>('.top')?.offsetHeight ?? 60;
    boxes = words.map(box);
    plan = makePlan(page === 'home' && boxes[0] ? boxes[0].top : h * 0.56);
    const { R, cx, cy, me } = plan;
    for (const [k, v] of Object.entries({ r: R, cx, cy, mx: me.x, my: me.y, mq: me.q }))
      root.style.setProperty('--' + k, v.toFixed(1) + 'px');
    stops = boxes.map((b, i) =>
      !i ? 0 : narrow ? b.top + b.h - windowH * 0.95 : b.top + b.h / 2 - windowH / 2,
    );
    if (calm) {
      const b = box(calm);
      calmTop = b.top;
      calmEnd = b.top + b.h;
    }
    renderer?.resize(w, h, Math.min(devicePixelRatio || 1, narrow ? 2 : 1.75), quality);
  }

  /** The gold rests on every project and moves in between. */
  function where(y: number) {
    for (let i = 1; i < stops.length; i++)
      if (y < stops[i]) return i - 1 + clamp(((y - stops[i - 1]) / (stops[i] - stops[i - 1]) - 0.16) / 0.68);
    return Math.max(0, stops.length - 1);
  }

  /** Where the light rests when nobody is moving it: beside the face, a little above. */
  function rest(t: number): [number, number] {
    const { R, cx, cy } = plan;
    const q = still.matches ? 0 : 1;
    if (page !== 'home')
      return narrow
        ? [w * (0.5 + 0.28 * Math.sin(t * 0.23) * q), h * (0.17 + 0.05 * Math.sin(t * 0.37) * q)]
        : [w * (0.57 + 0.055 * Math.sin(t * 0.24) * q), h * (0.28 + 0.05 * Math.sin(t * 0.39) * q)];
    return [
      cx - R * (narrow ? 0.92 : 1.06) + R * 0.1 * Math.sin(t * 0.24) * q,
      cy - R * 0.58 + R * 0.08 * Math.sin(t * 0.39) * q,
    ];
  }

  // ---------- drawing ----------

  const orbit = (aim: Vec, yaw: number, pitch: number, lowest = -Infinity): Vec => [
    Math.sin(yaw) * Math.cos(pitch) * FAR,
    Math.max(lowest, aim[1] + Math.sin(pitch) * FAR),
    Math.cos(yaw) * Math.cos(pitch) * FAR,
  ];

  function direction(v: Camera, x: number, y: number): Vec {
    const [X, Y, Z] = axes(v.eye, v.aim);
    const a = (((x - v.mx) / w) * 2) / v.fx;
    const b = (-((y - v.my) / h) * 2) / v.fy;
    return add(add([-Z[0], -Z[1], -Z[2]], X, a), Y, b);
  }
  /** A point on the screen, followed into the scene until it reaches depth z. */
  function reach(v: Camera, x: number, y: number, z: number): Vec {
    const d = direction(v, x, y);
    return add(v.eye, d, (z - v.eye[2]) / d[2]);
  }
  const frame = (v: Camera) => ({
    eye: v.eye,
    aim: v.aim,
    fx: v.fx,
    fy: v.fy,
    sx: (v.mx / w) * 2 - 1,
    sy: 1 - (v.my / h) * 2,
  });

  function place(i: number): Vec4 {
    if (!i) return [0, 0, 0, 0];
    const { mid, turn, spin } = shots[i];
    const sway = still.matches ? 0 : spin ? time * spin : Math.sin(time * 0.21 + i) * 0.06;
    return [0, PLATE.y - mid, 0, turn + sway + tilt[0] * 0.1];
  }

  function drawHome(gl: Renderer) {
    const { R, cx, cy, me } = plan;
    const u = R * UNIT;
    const i = Math.min(Math.floor(s), shots.length - 2);
    const up = 1 - Math.pow(1 - rise, 3);
    const aim: Vec = [0, PLATE.y, 0];
    const v: Camera = {
      aim,
      eye: orbit(aim, tilt[0] * 0.075, 0.015 + tilt[1] * 0.045),
      fx: ((2 * u) / w) * FAR,
      fy: ((2 * u) / h) * FAR,
      mx: cx,
      my: cy + (1 - up) * R * 1.05,
    };
    // on the front page the light stands in a corner, then the pointer takes it along to the projects
    const held = Math.max(noon, smooth(0.05, 0.5, s));
    const x = lerp(0, at[0], held);
    const y = lerp(narrow ? 0 : h, at[1], held);
    const lamp = reach(v, x, y, 3.3);
    const back = reach(v, x, y, -2.6);
    const day = 1 - smooth(0.05, 0.62, s);
    const dusk = 1 - noon;
    lamp[0] = clamp(lamp[0], -4.4, 3.4);
    lamp[1] = clamp(lamp[1], -1.2, 3.6);
    back[0] = clamp(back[0], -6, 6);
    back[1] = clamp(back[1], -0.6, 4.5);
    gl.draw({
      ...frame(v),
      lamp,
      back,
      power: 3.7,
      rim: 0.55 + 0.5 * day,
      A: shots[i].form,
      B: shots[i + 1].form,
      f: s - i,
      pa: place(i),
      pb: place(i + 1),
      day,
      glow: 0.8 * day * smooth(0, 0.8, rise),
      light: 0.85,
      disc: [0, PLATE.y, PLATE.z, PLATE.r],
      high: [clamp(((x - cx) / R) * 0.22, -0.34, 0.34), clamp(((cy - y) / R) * 0.22, -0.34, 0.34)],
      at: [x, y],
      noon,
      even: !mouse.matches,
      ray: 0.62 * smooth(0.3, 1, rise) * dusk,
      zone,
      cap: 0.34,
      orb: mouse.matches && light.seen > 0 ? smooth(0.5, 1, rise) * dusk : 0,
      tiny: true,
      spot: at,
      dots: null,
      t: time,
      fade: lerp(smooth(0, 0.3, rise), 1, noon),
      me: {
        x: me.x - (options.portrait.round ? 0 : tilt[0] * 5),
        y: me.y + gone * me.q * 0.1,
        q: me.q,
        show: 1 - gone,
        base: lerp(0.1, 1, smooth(0.35, 1, rise)) * smooth(0, 0.3, rise),
        lamp: smooth(0.45, 1, rise),
        at: [(x - me.x) / me.q, (y - me.y) / me.q, 0.26],
        foot: narrow && !options.portrait.round ? 1 : 0,
      },
    });
  }

  // the contact page: evening light on still water. The sun goes down and folds into the flower
  function shore(): Camera & { x: number } {
    const u = narrow ? Math.min(w * 0.43, h * 0.205) : Math.min(h * 0.305, w * 0.222);
    const aim: Vec = [0, 0.62, 0];
    return {
      aim,
      eye: orbit(aim, tilt[0] * 0.055, 0.012 + tilt[1] * 0.022, 0.16),
      fx: ((2 * u) / w) * FAR,
      fy: ((2 * u) / h) * FAR,
      mx: w / 2,
      my: h * (narrow ? 0.4 : 0.585),
      x: narrow ? 0 : (w * 0.225) / u,
    };
  }
  function drawContact(gl: Renderer) {
    const v = shore();
    const [x, y] = at;
    const lamp = reach(v, x, y, 1.35);
    const back = reach(v, x, y, -3);
    const [, , Z] = axes(v.eye, v.aim);
    const sway = still.matches ? 0 : Math.sin(time * 0.21) * 0.045;
    const low: Vec4 = [v.x, -1.15, 0, 0];
    lamp[0] = v.x + clamp(lamp[0] - v.x, -2.6, 2.6);
    lamp[1] = clamp(lamp[1], 0.1, 3);
    back[0] = clamp(back[0], -8, 8);
    back[1] = clamp(back[1], -0.2, 4.5);
    const rings = new Float32Array(24);
    drops.forEach((d, i) => rings.set([d.x, d.z, time - d.t, d.a], i * 4));
    gl.draw({
      ...frame(v),
      lamp,
      back,
      power: 1,
      rim: 1,
      A: 'sun',
      B: 'flower',
      f: bloom,
      pa: low,
      pb: [v.x, 0, 0, FLOWER.turn + sway + tilt[0] * 0.1],
      day: 0,
      glow: 0,
      light: 0,
      disc: [v.x, PLATE.y + low[1], PLATE.z, PLATE.r],
      high: [0, 0.2],
      at,
      noon: 0,
      ray: 0.66,
      zone,
      cap: 0.17,
      orb: 1,
      tiny: false,
      spot: at,
      dots: dust,
      t: time,
      fade: arrive,
      pond: {
        focus: [v.x, 0.85, 0],
        rings,
        horizon: 1 - (v.my / h) * 2 - v.fy * Math.tan(-Math.asin(Z[1])),
      },
    });
  }

  // ---------- small things that follow the pointer ----------

  const dust: Dots = { data: new Float32Array(80 * 4), n: 0 };
  const specks: { x: number; y: number; vx: number; vy: number; a: number; r: number }[] = [];
  function moveDust(dt: number) {
    const speed = Math.hypot(light.vx, light.vy);
    const some = (size: number) => (Math.random() - 0.5) * size;
    if (
      !still.matches &&
      speed > 90 &&
      specks.length < 60 &&
      Math.random() < dt * 30 * Math.min(1, speed / 900)
    )
      specks.push({
        x: light.x + some(12),
        y: light.y + some(12),
        vx: light.vx * 0.04 + some(22),
        vy: light.vy * 0.04 + some(22),
        a: 1,
        r: 1.6 + Math.random() * 2.4,
      });
    dust.n = 0;
    for (let i = specks.length; i--;) {
      const b = specks[i];
      b.a -= dt * 0.8;
      if (b.a <= 0) {
        specks.splice(i, 1);
        continue;
      }
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.vy += 18 * dt;
      b.vx *= 0.985;
      dust.data.set([b.x, b.y, b.r * 2, b.a * b.a * 0.8], dust.n++ * 4);
    }
  }

  /** The pointer leaves rings on the water. */
  function ripple(t: number) {
    drops = drops.filter((d) => t - d.t < 9);
    if (still.matches) return;
    const { tap } = light;
    light.tap = false;
    if (!tap && !(Math.hypot(light.vx, light.vy) > 50 && t - lastDrop > 0.34)) return;
    const v = shore();
    const d = direction(v, tap ? light.tx : light.x, tap ? light.ty : light.y);
    if (d[1] > -0.02) return;
    const p = add(v.eye, d, -v.eye[1] / d[1]);
    if (p[2] < -7) return;
    lastDrop = t;
    drops = [{ x: p[0], z: p[2], t, a: tap ? 0.95 : 0.42 }, ...drops].slice(0, 6);
  }

  /** Letters catch the light, and the suns on the covers lean towards it. */
  function follow(x: number, y: number) {
    const visible = (e: HTMLElement) => {
      const r = e.getBoundingClientRect();
      return r.bottom < 0 || r.top > innerHeight || !r.width ? null : r;
    };
    for (const e of gilt) {
      const r = visible(e);
      if (r) e.style.setProperty('--at', `${Math.round(x - r.left)}px ${Math.round(y - r.top)}px`);
    }
    if (still.matches || !mouse.matches) return;
    for (const e of covers) {
      const r = visible(e);
      const sway = r && e.querySelector<SVGElement>('.sway');
      if (!r || !sway) continue;
      const dx = clamp((x - r.left - r.width / 2) / innerWidth, -1, 1) * 9;
      const dy = clamp((y - r.top - r.height / 2) / innerHeight, -1, 1) * 7;
      sway.style.transform = `translate(${dx.toFixed(1)}px,${dy.toFixed(1)}px)`;
    }
  }

  /** Only the words that belong to the figure on the plate are bright. */
  function fadeWords(y: number) {
    const z = boxes[0];
    zone =
      z && y < windowH
        ? [z.left + z.w / 2, z.top - y + z.h / 2, z.w / 2 + 60, z.h / 2 + 50]
        : [0, -9e3, 1, 1];
    if (page !== 'home') return;
    words.forEach((e, i) => {
      const b = boxes[i];
      if (!b) return;
      const middle = (b.top + b.h / 2 - y) / windowH;
      const free = Math.min((windowH - b.h) / 2 - 8, 136);
      const bright = narrow
        ? 1 - smooth(0.08, 0.24, (y - stops[i]) / windowH)
        : (1 - smooth(0.24, 0.44, Math.abs(middle - 0.5))) * (i ? smooth(free - 84, free, b.top - y) : 1);
      const a = Math.round(bright * 50) / 50;
      if (shown[i] !== a) e.style.opacity = String((shown[i] = a));
    });
  }

  // ---------- one step in time ----------

  function loop(now: number) {
    if (!running) return;
    requestAnimationFrame(loop);
    const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
    last = now;
    step(now / 1000, dt);
  }

  function step(t: number, dt: number) {
    const y = scrollY;
    const home = page === 'home';
    const lift = calm && home ? Math.max(0, h - calmTop + y) : 0;
    const idle = light.seen < 0 || (!mouse.matches && performance.now() - light.seen > 6000);
    if (idle) [light.tx, light.ty] = rest(t);
    const ease = (speed: number) => (still.matches ? 1 : 1 - Math.exp(-dt * speed));
    const k = ease(idle ? 2.2 : 9);
    const { x: px, y: py } = light;
    light.x += (light.tx - light.x) * k;
    light.y += (light.ty - light.y) * k;
    light.vx = idle ? 0 : lerp(light.vx, (light.x - px) / dt, 0.3);
    light.vy = idle ? 0 : lerp(light.vy, (light.y - py) / dt, 0.3);

    const goal = home ? where(y) : 0;
    const settled = Math.abs(goal - s) < 0.0006;
    if (still.matches) s = Math.round(goal);
    else s = settled || Math.abs(goal - s) > 2.2 ? goal : s + (goal - s) * ease(7);
    s = Math.min(s, shots.length - 1);

    const up = still.matches ? 9 : t - t0;
    const left = home && stops.length > 1 ? smooth(stops[1] * 0.02, stops[1] * 0.24, y) : 0;
    gone = still.matches ? +(left > 0.5) : gone + (left - gone) * ease(14);
    rise = clamp((up - 0.1) / 2.1);
    noon = home ? Math.max(options.look === 'white' ? 1 : 0, smooth(0.28, 0.6, s)) : 0;
    arrive = still.matches ? 1 : smooth(0, 0.7, t - shownAt);
    bloom = still.matches ? 1 : clamp((t - shownAt - 0.35) / 2.1);
    tilt = still.matches
      ? [0, 0]
      : [clamp((light.x / w) * 2 - 1, -1, 1), clamp((light.y / h) * 2 - 1, -1, 1)];
    at = [light.x, light.y + lift];
    time = t;

    const over = calm ? calmTop - y : 1e9;
    const bright = home && noon > 0.5;
    const leaving = lift > Math.max(8, plan.cy - plan.R - top);
    root.classList.toggle('on-calm', !!calm && (over < 40 || leaving) && calmEnd - y > 40);
    root.classList.toggle('bright', bright);
    root.classList.toggle('at-top', home && y < windowH * 0.5);

    const onPale = bright || (!!calm && over < light.y && calmEnd - y > light.y);
    spark.style.transform = `translate(${light.x}px,${light.y}px)`;
    spark.style.opacity = onPale && mouse.matches && light.seen > 0 ? '1' : '0';
    follow(light.x, light.y);
    if (page === 'other') return;

    fadeWords(y);
    if (!renderer) return root.style.setProperty('--gone', gone.toFixed(2));
    if (over <= -8) return;
    if (page === 'contact') ripple(t);
    moveDust(dt);
    if (page === 'contact') drawContact(renderer);
    else drawHome(renderer);
    tune(dt);
    if (home && warmed < shots.length && settled && up > 2.8) renderer.warm(shots[warmed++].form);
  }

  /** Draws the scene a little coarser on a slow machine. The picture always stays sharp. */
  function tune(dt: number) {
    slow = lerp(slow, dt > 0.031 ? 1 : 0, 0.04);
    if (slow > 0.6 && quality > 0.5 && performance.now() > 5000) {
      quality *= 0.8;
      slow = 0;
      measure();
    }
  }

  const go = () => {
    if (running || signal.aborted) return;
    running = true;
    last = performance.now();
    requestAnimationFrame(loop);
  };

  function flat() {
    root.classList.remove('lit');
    root.classList.add('flat');
    if (page === 'contact') drawFlat(scenes, [FLOWER], true);
    if (page === 'home') drawFlat(scenes.slice(1), shots.slice(1), false);
  }

  /** Call when another page is on screen, or when its projects changed. */
  function show(next: Page, figures: Figure[]) {
    setShots(figures);
    // pages that were left can still be in the document, but hidden
    const main = [...document.querySelectorAll('main')].find((e) => e.getClientRects().length);
    if (!main) return;
    const all = (selector: string) => [...main.querySelectorAll<HTMLElement>(selector)];
    page = next;
    document.body.dataset.page = page;
    shownAt = performance.now() / 1000;
    drops = [];
    const home = page === 'home' ? main.querySelector('.film') : null;
    if (stage.parentElement !== (home ?? document.body)) (home ?? document.body).prepend(stage);
    scenes = all('.scene');
    words = scenes.flatMap((e) => e.querySelector<HTMLElement>('.words') ?? []);
    words.forEach((e) => (e.style.opacity = ''));
    shown = [];
    gilt = all('.gilt,.scene h2');
    covers = all('.sheet');
    calm = main.querySelector('.calm');
    measure();
    s = page === 'home' ? where(scrollY) : 0;
    if (started && !renderer) flat();
  }

  async function start() {
    const move = (e: PointerEvent) => {
      light.tx = e.clientX;
      light.ty = e.clientY;
      light.seen = performance.now();
      root.style.setProperty('--lx', e.clientX + 'px');
      root.style.setProperty('--ly', e.clientY + 'px');
    };
    addEventListener('pointermove', move, { passive: true, signal });
    addEventListener(
      'pointerdown',
      (e) => {
        move(e);
        light.tap = true;
      },
      { passive: true, signal },
    );
    addEventListener(
      'touchmove',
      ({ touches: [touch] }) => {
        light.tx = touch.clientX;
        light.ty = touch.clientY;
        light.seen = performance.now();
      },
      { passive: true, signal },
    );
    let wait: ReturnType<typeof setTimeout>;
    addEventListener(
      'resize',
      () => {
        clearTimeout(wait);
        wait = setTimeout(measure, 60);
      },
      { signal },
    );
    const watch = new ResizeObserver(() => measure());
    watch.observe(document.body);
    signal.addEventListener('abort', () => watch.disconnect());
    document.addEventListener(
      'visibilitychange',
      () => {
        if (document.hidden) running = false;
        else if (started) go();
      },
      { signal },
    );

    const { portrait } = options;
    const pictures = Promise.all([
      loadImage(portrait.src),
      portrait.facing && !portrait.round ? loadImage(portrait.facing) : undefined,
    ]);
    pictures.catch(() => undefined);
    try {
      const gl = canvas.getContext('webgl2', {
        alpha: false,
        antialias: false,
        depth: false,
        powerPreference: 'high-performance',
      });
      if (gl) {
        const made = createRenderer(canvas, gl);
        await made.init();
        const [picture, facing] = await pictures;
        if (signal.aborted) return;
        made.photo(portrait.round ? circle(picture) : picture, facing);
        renderer = made;
        canvas.addEventListener(
          'webglcontextlost',
          () => {
            renderer = undefined;
            flat();
          },
          { signal },
        );
      }
    } catch (error) {
      console.error('The 3D scene could not start, so the page is drawn flat.', error);
      renderer = undefined;
    }
    if (signal.aborted) return;
    started = true;
    measure();
    [light.x, light.y] = [light.tx, light.ty] = rest(performance.now() / 1000);
    s = page === 'home' ? where(scrollY) : 0;
    shownAt = performance.now() / 1000;
    // the sun only rises for people who start at the top of the front page
    t0 = shownAt - (s > 0.5 || page !== 'home' ? 9 : 0);
    if (renderer) root.classList.add('lit');
    else flat();
    go();
  }

  function destroy() {
    running = false;
    closing.abort();
    canvas.getContext('webgl2')?.getExtension('WEBGL_lose_context')?.loseContext();
    stage.remove();
    spark.remove();
    root.classList.remove('lit', 'flat', 'bright', 'on-calm', 'at-top');
  }

  return { start, show, destroy };
}
