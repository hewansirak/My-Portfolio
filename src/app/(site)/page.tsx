import Link from 'next/link';
import type { CSSProperties } from 'react';
import { Cover, coverKinds } from '@/components/cover';
import { Experience } from '@/components/experience';
import { OnPage } from '@/components/stage';
import { getSite, type Site } from '@/server/site';

/** Keeps "AI Governance" and "Responsible AI" on one line. */
const tidy = (text: string) =>
  text.replace(/\bAI (?!and\b)/g, 'AI\u00a0').replace(/(\w) AI(?= and\b|[,.])/g, '$1\u00a0AI');

/** Keeps words like "LLM-as-a-judge" on one line. */
const unbroken = (text: string) =>
  text.split(/((?:[^\s-]+-){2,}[^\s-]+)/).map((part, i) =>
    i % 2 ? (
      <span key={i} className="one">
        {part}
      </span>
    ) : (
      part
    ),
  );

function Bio({ text, link }: { text: string; link: string }) {
  const at = link ? text.indexOf(link) : -1;
  if (at < 0) return <p className="bio">{tidy(text)}</p>;
  return (
    <p className="bio">
      {tidy(text.slice(0, at))}
      <Link href="/contact">{link}</Link>
      {tidy(text.slice(at + link.length))}
    </p>
  );
}

function Favourite({ project, first }: { project: Site['favourites'][number]; first: boolean }) {
  const { title, about, made, live, code, codeLabel } = project;
  return (
    <section className="scene day" id={first ? 'work' : undefined}>
      <div className="words">
        <h2>{title}</h2>
        {about && <p>{unbroken(about)}</p>}
        {made && <p className="made">{made}</p>}
        {(live || code) && (
          <p className="go">
            {live && <a href={live}>Open the live app</a>}
            {code && <a href={code}>{codeLabel || 'Read the code'}</a>}
          </p>
        )}
      </div>
    </section>
  );
}

function MoreWork({ projects, id }: { projects: Site['more']; id: string }) {
  return (
    <section id={id}>
      <h2>More Work</h2>
      <ul className="shelf">
        {projects.map(({ id, title, about, live, code, picture }) => {
          const card = (
            <>
              {picture ? (
                <span
                  className="shot"
                  style={{ '--pic': `url(${JSON.stringify(picture)})` } as CSSProperties}
                />
              ) : (
                <Cover title={title} />
              )}
              <span className="body">
                <b>{title}</b>
                <span>{about}</span>
              </span>
            </>
          );
          const link = live || code;
          return (
            <li key={id}>
              {link ? (
                <a className="card" href={link}>
                  {card}
                </a>
              ) : (
                <div className="card">{card}</div>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

type Row = Site['courses'][number];
function Rows({ id, title, rows, pairs }: { id: string; title: string; rows: Row[]; pairs?: boolean }) {
  if (!rows.length) return null;
  return (
    <section id={id}>
      <h2>{title}</h2>
      <ul className={pairs ? 'rows pairs' : 'rows'}>
        {rows.map((e) => {
          const row = (
            <>
              <span className="kind">{e.period}</span>
              <span className="body">
                <b>{e.title}</b>
                {e.org && <span className="org">{e.org}</span>}
                {e.about && <span>{e.about}</span>}
              </span>
            </>
          );
          return (
            <li key={e.id}>
              {e.url ? (
                <a className="row" href={e.url}>
                  {row}
                </a>
              ) : (
                <div className="row">{row}</div>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export default async function Home() {
  const site = await getSite();
  const { about, look, favourites, more, jobs, skills, posts } = site;
  const kinds = coverKinds(posts.map((p) => p.title));
  return (
    <main className="home" id="content">
      <OnPage is="home" />
      <div className={look.front === 'white' ? 'film white' : 'film'}>
        <section className="scene hero">
          {/* the scene draws this picture itself; this one shows on devices without 3D */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            className={look.portrait ? 'me round' : 'me'}
            src={look.portrait || '/images/hewan.webp'}
            width={1200}
            height={1200}
            alt={`${about.name} ${about.lastName}`.trim()}
          />
          <div className="words">
            <h1 className="gilt">{about.name}</h1>
            {(about.nameAmharic || about.nameChinese) && (
              <p className="names gilt">
                {about.nameAmharic && <span lang="am">{about.nameAmharic}</span>}
                {about.nameChinese && <span lang="zh">{about.nameChinese}</span>}
              </p>
            )}
            <Bio text={about.bio} link={about.bioLink} />
          </div>
        </section>
        {favourites.map((project, i) => (
          <Favourite key={project.id} project={project} first={!i} />
        ))}
      </div>
      <div className="calm">
        {more.length > 0 && <MoreWork projects={more} id={favourites.length ? 'more' : 'work'} />}
        {jobs.length > 0 && <Experience jobs={jobs} />}
        <Rows id="education" title="Education" rows={site.education} />
        <Rows id="courses" title="Courses" rows={site.courses} pairs />
        <Rows id="community" title="Community" rows={site.community} />
        {skills.length > 0 && (
          <section id="skills">
            <h2>Skills</h2>
            <ul className="rows kit">
              {skills.map(({ id, name, items }) => (
                <li key={id}>
                  <div className="row">
                    <span className="kind">{name}</span>
                    <p className="body">{items}</p>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        )}
        {posts.length > 0 && (
          <section id="posts">
            <h2>From My Blog</h2>
            <ul className="three">
              {posts.slice(0, 3).map(({ slug, title }, i) => (
                <li key={slug}>
                  <Link href={`/blog/${slug}`}>
                    <Cover title={title} kind={kinds[i]} />
                    <b>{title}</b>
                  </Link>
                </li>
              ))}
            </ul>
            <p className="go">
              <Link href="/blog">All posts</Link>
            </p>
          </section>
        )}
        <section id="contact">
          <div>
            <h2>{about.contactTitle || 'Contact'}</h2>
            <div>
              {about.email && (
                <p>
                  <a className="mail" href={`mailto:${about.email}`}>
                    {about.email}
                  </a>
                </p>
              )}
              <p className="go">
                {about.links.map(({ id, label, url }) => (
                  <a key={id} href={url} rel="me">
                    {label}
                  </a>
                ))}
              </p>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
