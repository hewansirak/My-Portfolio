'use client';

import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { howLong } from '@/content/dates';
import type { Site } from '@/server/site';

const YEAR = 12;
type Job = Site['jobs'][number];

/** One gold strip from the first job to today. It measures the job you are reading. */
function Ruler({ jobs, active, thisMonth }: { jobs: Job[]; active: Job; thisMonth: number }) {
  const label = useRef<HTMLSpanElement>(null);
  const first = Math.floor(Math.min(...jobs.flatMap((j) => j.start ?? [])) / YEAR) * YEAR;
  const last = Math.ceil(Math.max(thisMonth + 1, ...jobs.map((j) => j.end)) / YEAR) * YEAR;
  const all = last - first;
  const start = active.start ?? first;
  const months = active.start === null ? 0 : Math.max(active.end - start, 1);
  const from = (start - first) / all;
  const long = months / all;

  // keeps the words above the strip inside the page
  useEffect(() => {
    const place = () => {
      const text = label.current;
      const width = text?.closest('.ruler')?.clientWidth;
      if (!text || !width) return;
      const middle = (from + long / 2) * width;
      const half = text.offsetWidth / 2 + 2;
      const nudge = middle < half ? half - middle : middle > width - half ? width - half - middle : 0;
      text.style.setProperty('--nudge', `${nudge.toFixed(1)}px`);
    };
    place();
    addEventListener('resize', place);
    return () => removeEventListener('resize', place);
  }, [from, long]);

  return (
    <div
      className="ruler"
      aria-hidden="true"
      style={{ '--from': `${from * 100}%`, '--long': `${long * 100}%` } as CSSProperties}
    >
      <div className="strip">
        <div className="span" />
        <svg viewBox={`0 0 ${all} 46`} preserveAspectRatio="none" focusable="false">
          {Array.from({ length: all - 1 }, (_, i) => i + 1).map((i) => {
            const newYear = i % YEAR === 0;
            return (
              <line
                key={i}
                x1={i}
                x2={i}
                y1={0}
                y2={newYear ? 46 : i % 3 ? 9 : 15}
                stroke="#33200f"
                strokeOpacity={newYear ? 0.9 : 0.62}
                strokeWidth={newYear ? 1.5 : 1}
                vectorEffect="non-scaling-stroke"
              />
            );
          })}
        </svg>
        {Array.from({ length: all / YEAR }, (_, i) => (
          <b key={i} style={{ left: `${(i * YEAR * 100) / all}%` }}>
            {first / YEAR + i}
          </b>
        ))}
      </div>
      {months > 0 && (
        <div className="gauge">
          <span ref={label}>{howLong(months) + (active.now ? ' so far' : '')}</span>
        </div>
      )}
    </div>
  );
}

export function Experience({ jobs, thisMonth }: { jobs: Job[]; thisMonth: number }) {
  const [active, setActive] = useState(0);
  const section = useRef<HTMLElement>(null);
  const measured = jobs.some((j) => j.start !== null);

  // the job under the pointer, or else the first one below the ruler
  useEffect(() => {
    let waiting = false;
    const choose = () => {
      waiting = false;
      const ruler = section.current?.querySelector('.ruler')?.getBoundingClientRect();
      if (!ruler || ruler.bottom < 0 || ruler.top > innerHeight) return;
      const rows = [...section.current!.querySelectorAll('.jobs > li')];
      const pointed = matchMedia('(hover: hover)').matches ? rows.findIndex((e) => e.matches(':hover')) : -1;
      const reading = rows.findIndex((e) => e.getBoundingClientRect().bottom > ruler.bottom + 34);
      setActive(pointed >= 0 ? pointed : reading >= 0 ? reading : rows.length - 1);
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
    <section id="experience" ref={section}>
      <h2>Experience</h2>
      {measured && <Ruler jobs={jobs} active={jobs[active] ?? jobs[0]} thisMonth={thisMonth} />}
      <ol className="rows jobs">
        {jobs.map((job, i) => (
          <li key={job.id} className={i === active || !measured ? 'on' : undefined}>
            <div className="row">
              <span className="kind">{job.period}</span>
              <div className="body">
                <h3>{job.url ? <a href={job.url}>{job.title}</a> : job.title}</h3>
                {job.org && <p className="org">{job.org}</p>}
                {job.about && <p>{job.about}</p>}
              </div>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
