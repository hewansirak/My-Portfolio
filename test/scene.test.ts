import { describe, expect, it } from 'vitest';
import { FIGURE_NAMES } from '@/scene/figures';
import { N, raw } from '@/scene/folds';
import { SHADE } from '@/scene/shade';

describe('figures', () => {
  it.each(['sun', ...FIGURE_NAMES] as const)('%s fits the scene', (form) => {
    const triangles = raw(form);
    expect(triangles.length).toBeGreaterThan(0);
    expect(triangles.length).toBeLessThanOrEqual(N);
    expect(triangles.flatMap((t) => t.v.flat()).every(Number.isFinite)).toBe(true);
    // the baked shade holds six letters for every triangle
    if (SHADE[form]) expect(SHADE[form].length).toBeGreaterThanOrEqual(triangles.length * 6);
  });
});
