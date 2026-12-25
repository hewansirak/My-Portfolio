// A small sun for every post and for projects without a picture. The title decides where it stands.
import { useId, type ReactNode } from 'react';

const PAPER = '#fffaf1';
const BROWN = '#603E1E';
const PALE = '#F1D0A8';
const GOLD = '#FFC34D';
const DEEP_GOLD = '#f2a92a';
const KINDS = 5;

function hash(text: string) {
  let h = 2166136261;
  for (const c of text) h = Math.imul(h ^ c.codePointAt(0)!, 16777619) >>> 0;
  return h;
}
function numbers(seed: number) {
  let h = seed;
  return () => {
    h = (h + 0x6d2b79f5) >>> 0;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Picks a cover for every title, so that two neighbours never look alike. Older posts keep theirs. */
export function coverKinds(titles: string[]) {
  const kinds: number[] = [];
  for (const title of titles.toReversed()) {
    const h = hash(title);
    const kind = h % KINDS;
    kinds.push(kind === kinds.at(-1) ? (kind + 1 + ((h >>> 8) % (KINDS - 1))) % KINDS : kind);
  }
  return kinds.reverse();
}

const round = (v: number) => Math.round(v * 10) / 10;
const Field = ({ fill }: { fill: string }) => <rect width="300" height="200" fill={fill} />;
function Disc({ x, y, r, fill, clip }: { x: number; y: number; r: number; fill: string; clip?: string }) {
  return <circle cx={round(x)} cy={round(y)} r={round(r)} fill={fill} clipPath={clip} />;
}

function art(id: string, title: string, kind?: number): ReactNode {
  const seed = hash(title);
  const next = numbers(seed);
  const onLeft = next() < 0.5;
  const middle = onLeft ? 78 + next() * 46 : 176 + next() * 46;

  const halo = (x: number, y: number, r: number) => (
    <>
      <radialGradient id={`${id}h`}>
        <stop offset="0" stopColor={GOLD} stopOpacity=".55" />
        <stop offset=".55" stopColor={GOLD} stopOpacity=".16" />
        <stop offset="1" stopColor={GOLD} stopOpacity="0" />
      </radialGradient>
      <Disc x={x} y={y} r={r} fill={`url(#${id}h)`} />
    </>
  );

  switch (kind ?? seed % KINDS) {
    case 0: {
      // a sun half behind the horizon
      const y = 128 + next() * 16;
      const r = 50 + next() * 24;
      return (
        <>
          <Field fill={PAPER} />
          {halo(middle, y, r * 2.1)}
          <g className="sway">
            <Disc x={middle} y={y} r={r} fill={GOLD} />
          </g>
          <rect y={round(y)} width="300" height="100" fill={PALE} />
        </>
      );
    }
    case 1: {
      // a large sun in the corner
      const x = onLeft ? -6 + next() * 40 : 266 + next() * 40;
      const y = 214 + next() * 26;
      const r = 132 + next() * 34;
      return (
        <>
          <Field fill={PAPER} />
          {halo(x, y, r * 1.6)}
          <g className="sway">
            <Disc x={x} y={y} r={r} fill={GOLD} />
          </g>
        </>
      );
    }
    case 2: {
      // an eclipse
      const y = 92 + next() * 18;
      const r = 58 + next() * 12;
      const shift = (onLeft ? 1 : -1) * r * (0.36 + next() * 0.2);
      return (
        <>
          <Field fill={PALE} />
          <mask id={`${id}m`}>
            <Field fill="#fff" />
            <Disc x={middle + shift} y={y - r * 0.16} r={r * 0.93} fill="#000" />
          </mask>
          <Disc x={middle} y={y} r={r} fill={PAPER} />
          <g className="sway">
            <g mask={`url(#${id}m)`}>
              <Disc x={middle} y={y} r={r + 0.6} fill={DEEP_GOLD} />
            </g>
          </g>
        </>
      );
    }
    case 3: {
      // a small dark sun over pale ground
      const y = 58 + next() * 20;
      const r = 24 + next() * 12;
      const ground = 146 + next() * 14;
      return (
        <>
          <Field fill={GOLD} />
          <rect y={round(ground)} width="300" height="80" fill={PALE} />
          <g className="sway">
            <Disc x={middle} y={y} r={r} fill={BROWN} />
          </g>
        </>
      );
    }
    default: {
      // half gold, half paper
      const edge = round(onLeft ? 112 + next() * 22 : 166 + next() * 22);
      const y = 96 + next() * 12;
      const r = 52 + next() * 12;
      const x = edge + (next() - 0.5) * 26;
      return (
        <>
          <Field fill={PAPER} />
          <rect x={edge} width="300" height="200" fill={GOLD} />
          <clipPath id={`${id}a`}>
            <rect width={edge} height="200" />
          </clipPath>
          <clipPath id={`${id}b`}>
            <rect x={edge} width="300" height="200" />
          </clipPath>
          <g className="sway">
            <Disc x={x} y={y} r={r} fill={GOLD} clip={`url(#${id}a)`} />
            <Disc x={x} y={y} r={r} fill={PAPER} clip={`url(#${id}b)`} />
          </g>
        </>
      );
    }
  }
}

export function Cover({
  title,
  kind,
  picture,
  className = '',
}: {
  title: string;
  kind?: number;
  /** The cover chosen on Substack. It takes the place of the sun. */
  picture?: string;
  className?: string;
}) {
  const id = useId();
  if (picture)
    return (
      <span className={`sheet photo ${className}`.trim()}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={picture} alt="" width={1200} height={800} loading="lazy" referrerPolicy="no-referrer" />
      </span>
    );
  return (
    <span className={`sheet ${className}`.trim()}>
      <svg viewBox="0 0 300 200" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
        {art(id, title, kind)}
      </svg>
    </span>
  );
}
