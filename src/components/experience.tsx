'use client';

import { useEffect, useRef, useState } from 'react';
import { howLong } from '@/content/dates';
import type { Site } from '@/server/site';
import { Tower } from './tower';

type Job = Site['jobs'][number];

/** "1 year 2 months", or nothing for a job without a start. */
const length = ({ start, end, now }: Job) =>
  start === null ? '' : howLong(Math.max(end - start, 1)) + (now ? ' so far' : '');

export function Experience({ jobs }: { jobs: Job[] }) {
  const [active, setActive] = useState(0);
  const list = useRef<HTMLOListElement>(null);

  // the job under the pointer, or else the one nearest to the middle of the window
  useEffect(() => {
    let waiting = false;
    const choose = () => {
      waiting = false;
      const box = list.current?.getBoundingClientRect();
      if (!box || box.bottom < 0 || box.top > innerHeight) return;
      const rows = [...list.current!.children];
      const pointed = matchMedia('(hover: hover)').matches ? rows.findIndex((e) => e.matches(':hover')) : -1;
      const away = rows.map((e) => {
        const { top, bottom } = e.getBoundingClientRect();
        return Math.abs((top + bottom) / 2 - innerHeight * 0.46);
      });
      setActive(pointed >= 0 ? pointed : away.indexOf(Math.min(...away)));
    };
    const later = () => {
      if (waiting) return;
      waiting = true;
      requestAnimationFrame(choose);
    };
    addEventListener('scroll', later, { passive: true });
    addEventListener('pointermove', later, { passive: true });
    return () => {
      removeEventListener('scroll', later);
      removeEventListener('pointermove', later);
    };
  }, []);

  return (
    <section id="experience">
      <h2>Experience</h2>
      <div className="career">
        <Tower windows={jobs.length} active={Math.min(active, jobs.length - 1)} />
        <ol className="rows jobs" ref={list}>
          {jobs.map((job, i) => (
            <li key={job.id} className={i === active ? 'on' : undefined}>
              <p className="kind">{[job.period, length(job)].filter(Boolean).join(', ')}</p>
              <div className="body">
                <h3>{job.url ? <a href={job.url}>{job.title}</a> : job.title}</h3>
                {job.org && <p className="org">{job.org}</p>}
                {job.about && <p>{job.about}</p>}
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
