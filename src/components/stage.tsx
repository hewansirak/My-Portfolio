'use client';

import { useEffect } from 'react';
import type { createEngine, Page, Portrait } from '@/scene/engine';
import type { Figure } from '@/scene/figures';

type Engine = ReturnType<typeof createEngine>;

// one scene for the whole site: it keeps running while pages change
let engine: Engine | undefined;
let page: Page = 'other';
let shown: Figure[] = [];

/** The gold and the light. The 3D code only loads after the page can be read. */
export function Stage(props: { portrait: Portrait; look: 'gold' | 'white'; figures: Figure[] }) {
  const settings = JSON.stringify(props);
  useEffect(() => {
    const options = JSON.parse(settings) as typeof props;
    let left = false;
    shown = options.figures;
    void import('@/scene/engine').then(({ createEngine }) => {
      if (left) return;
      engine = createEngine(options);
      engine.show(page, shown);
      void engine.start();
    });
    return () => {
      left = true;
      engine?.destroy();
      engine = undefined;
    };
  }, [settings]);
  return null;
}

/** Tells the scene which page is open. */
export function OnPage({ is }: { is: Page }) {
  useEffect(() => {
    page = is;
    engine?.show(page, shown);
  }, [is]);
  return null;
}
