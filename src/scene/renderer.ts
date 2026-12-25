// One round plate, one gold figure in front of it, one light. On the front page the plate is the sun.
import type { Form } from './figures';
import { N, packed } from './folds';
import * as S from './shaders';
import { add, axes, dot, unit, type Vec, type Vec4 } from './vec';

const SM = 1536; // the size of the shadow picture

type Program = { p: WebGLProgram; u: Record<string, WebGLUniformLocation | null> };
type Board = { t: WebGLTexture; f: WebGLFramebuffer; w: number; h: number; d?: WebGLRenderbuffer };
type Sharp = { f: WebGLFramebuffer; c: WebGLRenderbuffer; d: WebGLRenderbuffer };
type Uniforms = Record<string, number | (ArrayLike<number> & Iterable<number>)>;

export type Dots = { data: Float32Array<ArrayBuffer>; n: number };
/** Everything one frame needs. Points and directions are in the scene, `at` and `me` are in page pixels. */
export type Picture = {
  eye: Vec;
  aim: Vec;
  fx: number;
  fy: number;
  sx: number;
  sy: number;
  lamp: Vec;
  back: Vec;
  power: number;
  rim: number;
  /** The two forms the gold travels between, how far it is, and where each stands. */
  A: Form;
  B: Form;
  f: number;
  pa: Vec4;
  pb: Vec4;
  day: number;
  glow: number;
  disc: Vec4;
  high: [number, number];
  at: [number, number];
  noon: number;
  even?: boolean;
  ray: number;
  zone: Vec4;
  cap: number;
  /** The point of light, where the pointer is. A tiny one is only a dot. */
  orb: number;
  tiny: boolean;
  spot: [number, number];
  /** 0 leaves the sun a deep gold, 1 makes it and its glow pale. */
  light: number;
  dots: Dots | null;
  t: number;
  fade: number;
  me?: { x: number; y: number; q: number; show: number; base: number; lamp: number; at: Vec; foot: number };
  pond?: { focus: Vec; rings: Float32Array<ArrayBuffer>; horizon: number };
};
export type Renderer = ReturnType<typeof createRenderer>;

const times = (a: Float32Array, b: Float32Array) => {
  const o = new Float32Array(16);
  for (let c = 0; c < 4; c++)
    for (let r = 0; r < 4; r++)
      o[c * 4 + r] =
        a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
  return o;
};
const look = (e: Vec, t: Vec) => {
  const [x, y, z] = axes(e, t);
  return new Float32Array([
    x[0],
    y[0],
    z[0],
    0,
    x[1],
    y[1],
    z[1],
    0,
    x[2],
    y[2],
    z[2],
    0,
    -dot(x, e),
    -dot(y, e),
    -dot(z, e),
    1,
  ]);
};
const lens = (fx: number, fy: number, sx: number, sy: number, n: number, f: number) =>
  new Float32Array([
    fx,
    0,
    0,
    0,
    0,
    fy,
    0,
    0,
    -sx,
    -sy,
    -(f + n) / (f - n),
    -1,
    0,
    0,
    (-2 * f * n) / (f - n),
    0,
  ]);

export function createRenderer(cv: HTMLCanvasElement, gl: WebGL2RenderingContext) {
  let W = 1,
    H = 1,
    dpr = 1,
    ok = false;
  const P: Record<string, Program> = {};
  const made = new Map<Form, WebGLBuffer>();
  const quads = gl.createVertexArray(),
    folds = gl.createVertexArray(),
    dots = gl.createVertexArray(),
    dotData = gl.createBuffer();
  let loaded = '';
  const shadow = gl.createTexture(),
    shadowFrame = gl.createFramebuffer();
  let sharp: Sharp | undefined,
    main: Board,
    blurA: Board,
    blurB: Board,
    rayA: Board,
    rayB: Board,
    water: Board | undefined;
  let peaks: WebGLTexture | undefined, picture: WebGLTexture | undefined, facing: WebGLTexture | undefined;

  function compile(list: Record<string, [string, string]>) {
    const par = gl.getExtension('KHR_parallel_shader_compile');
    const work = Object.entries(list).map(([k, [v, f]]) => {
      const p = gl.createProgram(),
        s = (
          [
            [gl.VERTEX_SHADER, v],
            [gl.FRAGMENT_SHADER, f],
          ] as [number, string][]
        ).map(([t, src]) => {
          const x = gl.createShader(t)!;
          gl.shaderSource(x, src);
          gl.compileShader(x);
          gl.attachShader(p, x);
          return x;
        });
      gl.linkProgram(p);
      return { k, p, s };
    });
    return new Promise<void>((yes, no) => {
      const wait = () => {
        if (
          par &&
          !work.every(({ p }) => gl.isContextLost() || gl.getProgramParameter(p, par.COMPLETION_STATUS_KHR))
        )
          return setTimeout(wait, 20);
        for (const { k, p, s } of work) {
          if (!gl.getProgramParameter(p, gl.LINK_STATUS))
            return no(
              new Error(k + ' ' + s.map((x) => gl.getShaderInfoLog(x)).join(' ') + gl.getProgramInfoLog(p)),
            );
          const u: Program['u'] = {};
          for (let i = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i--;) {
            const a = gl.getActiveUniform(p, i)!;
            u[a.name.replace('[0]', '')] = gl.getUniformLocation(p, a.name);
          }
          P[k] = { p, u };
        }
        yes();
      };
      wait();
    });
  }
  const tex = (t: WebGLTexture, min: number, mag: number = gl.LINEAR, wrap: number = gl.CLAMP_TO_EDGE) => {
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, min);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, mag);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  };
  const board = (w: number, h: number, deep = false): Board => {
    const t = gl.createTexture(),
      f = gl.createFramebuffer();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGB10_A2, w, h);
    tex(t, gl.LINEAR);
    gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    let d: WebGLRenderbuffer | undefined;
    if (deep) {
      d = gl.createRenderbuffer();
      gl.bindRenderbuffer(gl.RENDERBUFFER, d);
      gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, d);
    }
    return { t, f, w, h, d };
  };
  const drop = (b?: Partial<Board & Sharp>) => {
    if (!b) return;
    if (b.t) gl.deleteTexture(b.t);
    if (b.f) gl.deleteFramebuffer(b.f);
    if (b.d) gl.deleteRenderbuffer(b.d);
    if (b.c) gl.deleteRenderbuffer(b.c);
  };

  async function init() {
    const ready = compile({
      dark: [S.VS_FOLD, S.FS_NONE],
      fold: [S.VS_FOLD, S.FS_FOLD],
      wall: [S.VS_WALL, S.FS_WALL],
      sky: [S.VS_SKY, S.FS_SKY],
      sea: [S.VS_SEA, S.FS_SEA],
      soft: [S.VS_FULL, S.FS_SOFT],
      mask: [S.VS_FULL, S.FS_MASK],
      rays: [S.VS_FULL, S.FS_RAYS],
      last: [S.VS_FULL, S.FS_LAST],
      me: [S.VS_ME, S.FS_ME],
      orb: [S.VS_ME, S.FS_ORB],
      dot: [S.VS_DOT, S.FS_DOT],
    });
    gl.bindVertexArray(quads);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindVertexArray(dots);
    gl.bindBuffer(gl.ARRAY_BUFFER, dotData);
    gl.bufferData(gl.ARRAY_BUFFER, 80 * 16, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 16, 0);
    gl.bindVertexArray(null);
    gl.bindTexture(gl.TEXTURE_2D, shadow);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, SM, SM);
    tex(shadow, gl.NEAREST, gl.NEAREST);
    gl.bindFramebuffer(gl.FRAMEBUFFER, shadowFrame);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, shadow, 0);
    gl.drawBuffers([gl.NONE]);
    gl.readBuffer(gl.NONE);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    await ready;
    ok = true;
  }

  // flat tops, sudden cliffs and a few lonely towers of rock
  function ridges() {
    const w = 4096,
      out = new Float32Array(w * 8);
    let s = 7;
    const R = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let k = 0; k < 8; k++) {
      const oct = Array.from({ length: 9 }, (_, o) => {
          const n = 5 << o,
            v = Array.from({ length: n }, R);
          return (x: number) => {
            const p = x * n,
              i = Math.floor(p),
              f = p - i,
              u = f * f * (3 - 2 * f);
            return v[i % n] * (1 - u) + v[(i + 1) % n] * u;
          };
        }),
        fine = (x: number) =>
          (oct[4](x) - 0.5) * 0.1 +
          (oct[5](x) - 0.5) * 0.06 +
          (oct[6](x) - 0.5) * 0.036 +
          (oct[7](x) - 0.5) * 0.022 +
          (oct[8](x) - 0.5) * 0.013;
      const step = 3 + k * 0.4;
      for (let i = 0; i < w; i++) {
        const x = i / w;
        let h = oct[0](x) * 0.5 + oct[1](x) * 0.3 + oct[2](x) * 0.2;
        h += (oct[3](x) - 0.5) * 0.1;
        const t = h * step,
          l = Math.floor(t),
          f = t - l,
          up = f < 0.72 ? f * 0.16 : 0.115 + 0.885 * Math.pow((f - 0.72) / 0.28, 1.5);
        h = (l + up) / step;
        const tower = Math.pow(oct[4](x), 9) * 0.32 * oct[2](x);
        out[k * w + i] = Math.min(1, Math.max(0, h * 0.92 + tower + fine(x) * (0.35 + h)));
      }
    }
    return out;
  }

  // the cut-out picture and the map of which way each part of it faces
  function photo(img: HTMLImageElement | HTMLCanvasElement, faces?: HTMLImageElement) {
    const load = (im: HTMLImageElement | HTMLCanvasElement, pre: boolean) => {
      const t = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, pre);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im);
      gl.generateMipmap(gl.TEXTURE_2D);
      return tex(t, gl.LINEAR_MIPMAP_LINEAR);
    };
    if (!ok) return;
    if (picture) gl.deleteTexture(picture);
    if (facing) gl.deleteTexture(facing);
    picture = load(img, true);
    if (faces) facing = load(faces, false);
    else {
      // a picture without such a map faces straight ahead
      facing = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, facing);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      gl.texImage2D(
        gl.TEXTURE_2D,
        0,
        gl.RGBA,
        1,
        1,
        0,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        new Uint8Array([128, 128, 255, 255]),
      );
      tex(facing, gl.LINEAR);
    }
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  }

  // the picture is always drawn sharp; only the scene behind it gets coarser on a slow machine
  function resize(w: number, h: number, ratio: number, share = 1) {
    if (!ok) return;
    const px = (v: number) => Math.max(2, Math.round(v * ratio)),
      cw = Math.max(2, Math.round(px(w) * share)),
      ch = Math.max(2, Math.round(px(h) * share));
    W = w;
    H = h;
    dpr = ratio;
    if (cv.width !== px(w) || cv.height !== px(h)) {
      cv.width = px(w);
      cv.height = px(h);
    }
    if (main && main.w === cw && main.h === ch) return;
    [sharp, main, blurA, blurB, rayA, rayB, water].forEach(drop);
    water = undefined;
    const f = gl.createFramebuffer(),
      c = gl.createRenderbuffer(),
      d = gl.createRenderbuffer(),
      n = Math.min(4, gl.getParameter(gl.MAX_SAMPLES));
    gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    gl.bindRenderbuffer(gl.RENDERBUFFER, c);
    gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, gl.RGB10_A2, cw, ch);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, c);
    gl.bindRenderbuffer(gl.RENDERBUFFER, d);
    gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, gl.DEPTH_COMPONENT24, cw, ch);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, d);
    sharp = { f, c, d };
    const small = () => board(Math.ceil(cw / 4), Math.ceil(ch / 4));
    main = board(cw, ch);
    blurA = small();
    blurB = small();
    rayA = small();
    rayB = small();
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  const form = (k: Form) => {
    let b = made.get(k);
    if (!b) {
      b = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, b);
      gl.bufferData(gl.ARRAY_BUFFER, packed(k), gl.STATIC_DRAW);
      made.set(k, b);
    }
    return b;
  };
  const select = (p: Program, set: Uniforms) => {
    gl.useProgram(p.p);
    for (const k in set) {
      const u = p.u[k],
        v = set[k];
      if (!u) continue;
      if (typeof v === 'number') gl.uniform1f(u, v);
      else if (v.length === 16) gl.uniformMatrix4fv(u, false, v);
      else if (v.length === 2) gl.uniform2fv(u, v);
      else if (v.length === 3) gl.uniform3fv(u, v);
      else gl.uniform4fv(u, v);
    }
  };
  const bind = (p: Program, name: string, unit: number, t: WebGLTexture) => {
    if (!p.u[name]) return;
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.uniform1i(p.u[name], unit);
  };

  function draw(s: Picture) {
    if (!ok || !main || !sharp) return;
    const cw = main.w,
      ch = main.h,
      pond = s.pond,
      V = times(lens(s.fx, s.fy, s.sx, s.sy, 0.25, pond ? 260 : 60), look(s.eye, s.aim)),
      [X, Y, Z] = axes(s.eye, s.aim);
    // the lamp looks at the figure, wide enough to see the whole plate behind it
    const ahead = unit(add(s.aim, s.lamp, -1));
    let least = 1;
    for (let i = 0; i < 12; i++)
      least = Math.min(
        least,
        dot(
          ahead,
          unit(
            add(
              [
                s.disc[0] + Math.cos(i * 0.5236) * s.disc[3],
                s.disc[1] + Math.sin(i * 0.5236) * s.disc[3],
                s.disc[2],
              ],
              s.lamp,
              -1,
            ),
          ),
        ),
      );
    const to = pond ? pond.focus : s.aim,
      half = pond
        ? Math.min(1.2, Math.atan(1.5 / Math.hypot(...add(s.lamp, to, -1))) + 0.1)
        : Math.min(1.25, Math.acos(least) + 0.03),
      wide = 1 / Math.tan(half),
      LM = times(lens(wide, wide, 0, 0, 0.1, 12), look(s.lamp, to));
    gl.bindVertexArray(folds);
    if (loaded !== s.A + s.B) {
      loaded = s.A + s.B;
      [s.A, s.B].forEach((k, j) => {
        gl.bindBuffer(gl.ARRAY_BUFFER, form(k));
        gl.bindVertexArray(folds);
        for (let i = 0; i < 6; i++) {
          const a = j * 6 + i;
          gl.enableVertexAttribArray(a);
          gl.vertexAttribPointer(a, 3, gl.FLOAT, false, 72, i * 12);
          gl.vertexAttribDivisor(a, 1);
        }
      });
    }
    const base = { uF: s.f, uA: s.pa, uB: s.pb },
      light = {
        uLM: LM,
        uE: s.eye,
        uL: s.lamp,
        uK: s.back,
        uPow: s.power,
        uSun: s.rim,
        uDisc: s.disc,
        uHigh: s.high,
      };
    const gilt = () => {
        gl.bindVertexArray(folds);
        gl.drawArraysInstanced(gl.TRIANGLES, 0, 3, N);
      },
      quad = () => {
        gl.bindVertexArray(quads);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      };
    // the shadow the light throws
    gl.enable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);
    gl.disable(gl.CULL_FACE);
    gl.depthFunc(gl.LEQUAL);
    gl.bindFramebuffer(gl.FRAMEBUFFER, shadowFrame);
    gl.viewport(0, 0, SM, SM);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    select(P.dark, { ...base, uV: LM, uMir: 1 });
    gilt();
    const ls = [(s.at[0] / W) * 2 - 1, 1 - (s.at[1] / H) * 2];
    const clear = (f: WebGLFramebuffer, w: number, h: number) => {
      gl.bindFramebuffer(gl.FRAMEBUFFER, f);
      gl.viewport(0, 0, w, h);
      gl.clearColor(0, 0, 0, 1);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    };
    const figure = (mir: number) => {
      select(P.fold, {
        ...base,
        ...light,
        uE: mir < 0 ? [s.eye[0], -s.eye[1], s.eye[2]] : s.eye,
        uV: V,
        uMir: mir,
        uClip: mir < 0 ? 1 : 0,
        uNoon: s.noon,
      });
      bind(P.fold, 'uS', 0, shadow);
      gilt();
    };
    if (pond) {
      // still water: first everything upside down, then the real thing with its reflection
      const mirror = (water ??= board(Math.ceil(cw * 0.6), Math.ceil(ch * 0.6), true));
      if (!peaks) {
        peaks = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, peaks);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, 4096, 8, 0, gl.RED, gl.FLOAT, ridges());
        tex(peaks, gl.LINEAR, gl.LINEAR, gl.REPEAT);
      }
      const sky = (mir: number) => {
        select(P.sky, {
          uLens: [s.fx, s.fy, s.sx, s.sy],
          uX: X,
          uYy: Y,
          uZz: Z,
          uLS: mir < 0 ? [ls[0], 2 * pond.horizon - ls[1]] : ls,
          uAsp: cw / ch,
          uMir: mir,
          uClip: mir < 0 ? 1 : 0,
          uSun: 1,
          uFar: 0,
        });
        bind(P.sky, 'uR', 0, peaks!);
        quad();
      };
      clear(mirror.f, mirror.w, mirror.h);
      figure(-1);
      sky(-1);
      clear(sharp.f, cw, ch);
      figure(1);
      select(P.sea, { uV: V, uE: s.eye, uL: s.lamp, uK: s.back, uT: s.t, uSun: 1, uRes: [cw, ch] });
      gl.uniform4fv(P.sea.u.uRing ?? null, pond.rings);
      bind(P.sea, 'uM', 0, mirror.t);
      quad();
      sky(1);
    } else {
      // the figure, then the wall behind it
      const k = (cv.width / W) * (cw / cv.width);
      clear(sharp.f, cw, ch);
      figure(1);
      select(P.wall, {
        ...light,
        uLens: [s.fx, s.fy, s.sx, s.sy],
        uX: X,
        uYy: Y,
        uZz: Z,
        uDay: s.day,
        uGlow: s.glow,
        uNoon: s.noon,
        uT: s.t,
        uPage: s.even
          ? [0, 0, 0, 0.27]
          : [s.at[0] * k, ch - s.at[1] * k, 1 / (k * 0.82 * Math.max(innerWidth, innerHeight)), 0],
      });
      bind(P.wall, 'uS', 0, shadow);
      quad();
    }
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, sharp.f);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, main.f);
    gl.blitFramebuffer(0, 0, cw, ch, 0, 0, cw, ch, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, [gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT]);
    gl.disable(gl.DEPTH_TEST);
    gl.viewport(0, 0, blurA.w, blurA.h);
    gl.bindFramebuffer(gl.FRAMEBUFFER, blurA.f);
    select(P.soft, { uDir: [1.6 / blurA.w, 0], uPick: 1 });
    bind(P.soft, 'uC', 0, main.t);
    quad();
    gl.bindFramebuffer(gl.FRAMEBUFFER, blurB.f);
    select(P.soft, { uDir: [0, 1.6 / blurA.h], uPick: 0 });
    bind(P.soft, 'uC', 0, blurA.t);
    quad();
    const m = s.me;
    if (s.ray > 0.001) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, rayA.f);
      select(P.mask, {
        uLS: ls,
        uRes: [W, H],
        uBox: m ? [m.x, m.y, m.q, m.q] : [0, 0, 1, 1],
        uShow: m && picture ? m.show : 0,
        uPond: pond ? 1 : 0,
      });
      bind(P.mask, 'uC', 0, main.t);
      bind(P.mask, 'uP', 1, picture || main.t);
      quad();
      gl.bindFramebuffer(gl.FRAMEBUFFER, rayB.f);
      select(P.rays, { uLS: ls, uStep: 0.92 });
      bind(P.rays, 'uC', 0, rayA.t);
      quad();
      gl.bindFramebuffer(gl.FRAMEBUFFER, rayA.f);
      select(P.rays, { uLS: ls, uStep: 0.3 });
      bind(P.rays, 'uC', 0, rayB.t);
      quad();
    }
    // colour, then the picture, then the light itself
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, cv.width, cv.height);
    select(P.last, {
      uRes: [W, H],
      uLS: ls,
      uT: s.t,
      uFade: s.fade,
      uRay: s.ray,
      uPond: pond ? 1 : 0,
      uZone: s.zone,
      uCap: s.cap,
      uLight: s.light,
    });
    bind(P.last, 'uC', 0, main.t);
    bind(P.last, 'uG', 1, blurB.t);
    bind(P.last, 'uY', 2, rayA.t);
    quad();
    gl.enable(gl.BLEND);
    if (m && picture && facing && m.show > 0.002) {
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      select(P.me, {
        uRes: [W, H],
        uBox: [m.x, m.y, m.q, m.q],
        uAt: m.at,
        uBase: m.base,
        uLamp: m.lamp,
        uShow: m.show,
        uFoot: m.foot,
      });
      bind(P.me, 'uP', 0, picture);
      bind(P.me, 'uN', 1, facing);
      quad();
    }
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_COLOR);
    if (s.orb > 0.01) {
      const r = s.tiny ? 40 : 190;
      select(P.orb, {
        uRes: [W, H],
        uBox: [s.spot[0] - r, s.spot[1] - r, r * 2, r * 2],
        uOrb: s.orb,
        uSize: r,
        uTiny: +s.tiny,
      });
      quad();
    }
    if (s.dots && s.dots.n) {
      select(P.dot, { uRes: [W, H], uDpr: dpr });
      gl.bindVertexArray(dots);
      gl.bindBuffer(gl.ARRAY_BUFFER, dotData);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, s.dots.data, 0, s.dots.n * 4);
      gl.drawArrays(gl.POINTS, 0, s.dots.n);
    }
    gl.disable(gl.BLEND);
    gl.bindVertexArray(null);
  }
  return {
    init,
    photo,
    resize,
    draw,
    warm: (k: Form) => {
      if (ok) form(k);
    },
  };
}
