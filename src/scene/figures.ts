// The figures a favourite project can have, with the name the dashboard shows.
export const FIGURES = {
  scales: { name: 'Scales', turn: -0.32, mid: 0.78, spin: 0 },
  book: { name: 'Open book', turn: -0.16, mid: 0.8, spin: 0 },
  pentagram: { name: 'Star', turn: 0.2, mid: 1.02, spin: 0.1 },
  planes: { name: 'Paper planes', turn: 0.15, mid: 1.12, spin: 0 },
  brain: { name: 'Brain', turn: -0.45, mid: 0.97, spin: 0 },
  depth: { name: 'Layers', turn: -0.1, mid: 1, spin: 0 },
  flower: { name: 'Flower', turn: -0.3, mid: 0.95, spin: 0 },
} as const;

export type Figure = keyof typeof FIGURES;
/** Every form the gold can take: the sun of the front page and all figures. */
export type Form = Figure | 'sun';
export const FIGURE_NAMES = Object.keys(FIGURES) as [Figure, ...Figure[]];
