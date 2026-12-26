'use client';

import { useEffect, useRef, useState } from 'react';
import { period } from '@/content/dates';
import { compare, readLinkedIn, type Suggestion } from '@/content/linkedin';
import { newEntry, newId, newProject, type Content, type Entry, type Project } from '@/content/schema';
import { FIGURE_NAMES, type Figure } from '@/scene/figures';
import type { Repo } from '@/server/github';
import { lookUp } from './actions';
import css from './admin.module.css';
import { Area, Choice, List, Month, Picture, Text, Toggle } from './fields';

export type Panel = { content: Content; change: (part: Partial<Content>) => void };

export function About({ content: { about, look }, change }: Panel) {
  const set = (part: Partial<Content['about']>) => change({ about: { ...about, ...part } });
  return (
    <>
      <h2>About</h2>
      <div className={css.form}>
        <div className={css.pair}>
          <Text
            label="Name"
            help="Large on the front page"
            value={about.name}
            max={60}
            onChange={(name) => set({ name })}
          />
          <Text
            label="Last name"
            value={about.lastName}
            max={60}
            onChange={(lastName) => set({ lastName })}
          />
        </div>
        <div className={css.pair}>
          <Text
            label="Name in Amharic"
            help="Shown under your name. Empty leaves it out"
            value={about.nameAmharic}
            max={40}
            onChange={(nameAmharic) => set({ nameAmharic })}
          />
          <Text
            label="Name in Chinese"
            help="Empty leaves it out"
            value={about.nameChinese}
            max={40}
            onChange={(nameChinese) => set({ nameChinese })}
          />
        </div>
        <Area label="About you" value={about.bio} max={700} onChange={(bio) => set({ bio })} />
        <Text
          label="Words that lead to the contact page"
          help="They have to be part of the text above"
          value={about.bioLink}
          max={120}
          onChange={(bioLink) => set({ bioLink })}
        />
        <Choice
          label="Front page"
          value={look.front}
          onChange={(front) => change({ look: { ...look, front } })}
          options={[
            { value: 'gold', label: 'Gold' },
            { value: 'white', label: 'White' },
          ]}
        />
        <Picture
          label="Your picture"
          help="A new picture is shown as a circle in front of the sun. Without one, the picture that came with the site is shown."
          without="The picture that came with the site"
          square
          value={look.portrait}
          onChange={(portrait) => change({ look: { ...look, portrait } })}
        />
      </div>
      <h2>Contact page</h2>
      <div className={css.form}>
        <Text
          label="Email"
          type="email"
          help={about.email ? undefined : 'Not filled in yet, so the contact page shows no email'}
          value={about.email}
          onChange={(email) => set({ email })}
        />
        <div className={css.pair}>
          <Text
            label="Large words"
            value={about.contactTitle}
            max={60}
            onChange={(contactTitle) => set({ contactTitle })}
          />
          <Text
            label="Small line"
            value={about.contactNote}
            max={200}
            onChange={(contactNote) => set({ contactNote })}
          />
        </div>
      </div>
      <h3>Links</h3>
      <List
        items={about.links}
        onChange={(links) => set({ links })}
        title={(l) => l.label}
        note={(l) => l.url}
        empty="No links yet."
      >
        {(link, edit) => (
          <>
            <Text label="Name" value={link.label} max={40} onChange={(label) => edit({ label })} />
            <Text label="Address" type="url" value={link.url} onChange={(url) => edit({ url })} />
          </>
        )}
      </List>
      <button
        type="button"
        onClick={() => set({ links: [...about.links, { id: newId(), label: '', url: '' }] })}
      >
        Add a link
      </button>
    </>
  );
}

const FIGURE_LABELS: Record<Figure, string> = {
  scales: 'Scales',
  book: 'Book',
  pentagram: 'Star',
  planes: 'Paper planes',
  brain: 'Brain',
  depth: 'Layers',
  flower: 'Flower',
};
function FigurePicture({ form }: { form: Figure }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    void import('@/scene/flat').then(({ drawFigure }) => canvas.current && drawFigure(canvas.current, form));
  }, [form]);
  return <canvas ref={canvas} width={216} height={216} aria-hidden="true" />;
}

function ProjectForm({ project, edit }: { project: Project; edit: (part: Partial<Project>) => void }) {
  return (
    <>
      <Choice
        label="Where"
        value={project.place}
        onChange={(place) => edit({ place })}
        options={[
          { value: 'favourite', label: 'Large, with a gold figure' },
          { value: 'more', label: 'Under More Work' },
        ]}
      />
      <Text label="Name" value={project.title} max={120} onChange={(title) => edit({ title })} />
      <Area
        label="What it is"
        help="One or two sentences"
        value={project.about}
        max={400}
        onChange={(about) => edit({ about })}
      />
      <div className={css.pair}>
        <Text label="Live app" type="url" value={project.live} onChange={(live) => edit({ live })} />
        <Text label="Code" type="url" value={project.code} onChange={(code) => edit({ code })} />
      </div>
      {project.place === 'favourite' ? (
        <>
          <div className={css.pair}>
            <Text
              label="Made with"
              help="For example: Python, PyTorch"
              value={project.made}
              max={120}
              onChange={(made) => edit({ made })}
            />
            <Text
              label="Words for the code link"
              help="Empty means “Read the code”"
              value={project.codeLabel}
              max={40}
              onChange={(codeLabel) => edit({ codeLabel })}
            />
          </div>
          <Choice
            label="Gold figure"
            value={project.figure}
            onChange={(figure) => edit({ figure })}
            options={FIGURE_NAMES.map((value) => ({
              value,
              label: (
                <span className={css.figure}>
                  <FigurePicture form={value} />
                  {FIGURE_LABELS[value]}
                </span>
              ),
            }))}
          />
        </>
      ) : (
        <Picture
          label="Picture"
          help="A screenshot works best"
          without="Without a picture, a small sun is shown"
          value={project.picture}
          onChange={(picture) => edit({ picture })}
        />
      )}
      <Text
        label="Project on GitHub"
        help="Written as owner/name"
        value={project.repo}
        onChange={(repo) => edit({ repo })}
      />
      <Toggle
        label="Update by itself"
        help="When you push a README with a new title, first sentence, picture or live link, the site takes it over"
        value={project.follow}
        onChange={(follow) => edit({ follow })}
      />
    </>
  );
}

export function Projects({ content, change, repos, problem }: Panel & { repos: Repo[]; problem: string }) {
  const { projects, sources } = content;
  const [added, setAdded] = useState('');
  const [busy, setBusy] = useState('');
  // the newest content, also after waiting for GitHub
  const latest = useRef(content);
  useEffect(() => {
    latest.current = content;
  });
  const place = (p: Project['place']) => projects.filter((x) => x.place === p);
  const replace = (p: Project['place'], list: Project[]) =>
    change({
      projects: p === 'favourite' ? [...list, ...place('more')] : [...place('favourite'), ...list],
    });
  const add = (project: Project) => {
    change({ projects: [project, ...latest.current.projects] });
    setAdded(project.id);
  };

  const known = new Set(projects.map((p) => p.repo.toLowerCase()));
  const ignored = new Set(sources.ignored.map((r) => r.toLowerCase()));
  const fresh = repos.filter((r) => !known.has(r.fullName.toLowerCase()));
  const waiting = fresh.filter((r) => !ignored.has(r.fullName.toLowerCase()));
  const addRepo = async (repo: Repo) => {
    setBusy(repo.fullName);
    const seen = await lookUp(repo.fullName).catch(() => null);
    add({
      ...newProject(),
      title: seen?.title || repo.name.replace(/[-_]+/g, ' '),
      about: (seen?.about || repo.about).slice(0, 400),
      live: seen?.live || repo.live,
      code: repo.url,
      picture: seen?.picture ?? '',
      repo: repo.fullName,
      ...(seen && { seen }),
    });
    setBusy('');
  };
  const ignore = (list: string[]) => change({ sources: { ...sources, ignored: list } });

  const list = (where: Project['place'], empty: string) => (
    <List
      items={place(where)}
      onChange={(items) => replace(where, items)}
      title={(p) => p.title}
      note={(p) => (p.live ? 'Live' : p.code ? 'Code' : 'No link')}
      open={added}
      empty={empty}
    >
      {(project, edit) => <ProjectForm project={project} edit={edit} />}
    </List>
  );
  return (
    <>
      <h2>Projects</h2>
      <button type="button" className={css.main} onClick={() => add(newProject())}>
        Add a project
      </button>
      {(waiting.length > 0 || problem) && (
        <section className={css.new}>
          <h3>New on your GitHub</h3>
          {problem && <p>{problem}</p>}
          <ul className={css.list}>
            {waiting.map((repo) => (
              <li key={repo.fullName} className={css.offer}>
                <p>
                  <a href={repo.url} target="_blank" rel="noreferrer">
                    {repo.name}
                  </a>
                  <small>{repo.about}</small>
                </p>
                <p className={css.actions}>
                  <button type="button" disabled={!!busy} onClick={() => void addRepo(repo)}>
                    {busy === repo.fullName ? 'Adding…' : 'Add'}
                  </button>
                  <button type="button" onClick={() => ignore([...sources.ignored, repo.fullName])}>
                    Leave out
                  </button>
                </p>
              </li>
            ))}
          </ul>
        </section>
      )}
      <h3>Large, with a gold figure</h3>
      {list('favourite', 'No large projects yet.')}
      <h3>More Work</h3>
      {list('more', 'Nothing here yet.')}
      {sources.ignored.length > 0 && (
        <details className={css.quiet}>
          <summary>Left out ({sources.ignored.length})</summary>
          <ul className={css.list}>
            {sources.ignored.map((name) => (
              <li key={name} className={css.offer}>
                <p>{name}</p>
                <button type="button" onClick={() => ignore(sources.ignored.filter((r) => r !== name))}>
                  Offer it again
                </button>
              </li>
            ))}
          </ul>
        </details>
      )}
    </>
  );
}

const ENTRIES = {
  jobs: { name: 'Experience', add: 'Add a job', title: 'Job title', org: 'Where', one: false },
  education: { name: 'Education', add: 'Add a school', title: 'Degree', org: 'School', one: false },
  courses: { name: 'Courses', add: 'Add a course', title: 'Course', org: 'Given by', one: true },
  community: { name: 'Community', add: 'Add a group', title: 'Group', org: 'Your role', one: false },
} as const;
export type EntrySection = keyof typeof ENTRIES;

export function Entries({ content, change, section }: Panel & { section: EntrySection }) {
  const words = ENTRIES[section];
  const [added, setAdded] = useState('');
  const add = () => {
    const entry = newEntry();
    change({ [section]: [entry, ...content[section]] });
    setAdded(entry.id);
  };
  return (
    <>
      <h2>{words.name}</h2>
      <button type="button" className={css.main} onClick={add}>
        {words.add}
      </button>
      <List<Entry>
        items={content[section]}
        onChange={(items) => change({ [section]: items })}
        title={(e) => [e.title, e.org].filter(Boolean).join(', ')}
        note={(e) => period(e) || 'No date yet'}
        open={added}
        empty="Nothing here yet, so the site leaves this part out."
      >
        {(entry, edit) => (
          <>
            <div className={css.pair}>
              <Text label={words.title} value={entry.title} max={160} onChange={(title) => edit({ title })} />
              <Text label={words.org} value={entry.org} max={160} onChange={(org) => edit({ org })} />
            </div>
            {words.one ? (
              <Month label="Finished" value={entry.from} onChange={(from) => edit({ from })} />
            ) : (
              <>
                <div className={css.pair}>
                  <Month label="From" value={entry.from} onChange={(from) => edit({ from })} />
                  <Month label="To" value={entry.to} disabled={entry.now} onChange={(to) => edit({ to })} />
                </div>
                <Toggle
                  label="Still going on"
                  value={entry.now}
                  onChange={(now) => edit(now ? { now, to: '' } : { now })}
                />
              </>
            )}
            <Text
              label={words.one ? 'Link to the certificate' : 'Link'}
              type="url"
              value={entry.url}
              onChange={(url) => edit({ url })}
            />
            <Area
              label="A sentence about it"
              value={entry.about}
              max={600}
              onChange={(about) => edit({ about })}
            />
          </>
        )}
      </List>
    </>
  );
}

export function Skills({ content: { skills }, change }: Panel) {
  const [added, setAdded] = useState('');
  return (
    <>
      <h2>Skills</h2>
      <button
        type="button"
        className={css.main}
        onClick={() => {
          const id = newId();
          change({ skills: [...skills, { id, name: '', items: '' }] });
          setAdded(id);
        }}
      >
        Add a group
      </button>
      <List
        items={skills}
        onChange={(list) => change({ skills: list })}
        title={(g) => g.name}
        note={(g) => g.items}
        open={added}
        empty="Nothing here yet, so the site leaves this part out."
      >
        {(group, edit) => (
          <>
            <Text label="Group" value={group.name} max={60} onChange={(name) => edit({ name })} />
            <Area
              label="Skills, with commas between them"
              value={group.items}
              max={600}
              onChange={(items) => edit({ items })}
            />
          </>
        )}
      </List>
    </>
  );
}

export type PostLine = { slug: string; title: string; date: string };
export function Blog({
  content: { sources },
  change,
  posts,
  problem,
  onRefresh,
}: Panel & { posts: PostLine[]; problem: string; onRefresh: () => void }) {
  const set = (part: Partial<Content['sources']>) => change({ sources: { ...sources, ...part } });
  return (
    <>
      <h2>Blog and GitHub</h2>
      <div className={css.form}>
        <Text
          label="Your Substack"
          help="Paste its address, for example yourname.substack.com. New posts then show up by themselves. Write a comma between two addresses."
          value={sources.substack}
          onChange={(substack) => set({ substack })}
        />
        <Text label="Your GitHub name" value={sources.github} onChange={(github) => set({ github })} />
      </div>
      <p>The site looks for new posts and pushed projects every hour, when someone visits.</p>
      <button type="button" onClick={onRefresh}>
        Look now
      </button>
      {problem && <p role="alert">{problem}</p>}
      <h3>Posts on the site</h3>
      {posts.length ? (
        <ul className={css.list}>
          {posts.map((p) => (
            <li key={p.slug} className={css.offer}>
              <a href={`/blog/${p.slug}`} target="_blank" rel="noreferrer">
                {p.title}
              </a>
              <small>{p.date.slice(0, 10)}</small>
            </li>
          ))}
        </ul>
      ) : (
        <p className={css.empty}>No posts yet. The blog stays out of the menu until the first one arrives.</p>
      )}
    </>
  );
}

export function LinkedIn({
  content,
  onApply,
}: {
  content: Content;
  onApply: (content: Content, count: number) => void;
}) {
  const [found, setFound] = useState<Suggestion[] | null>(null);
  const [picked, setPicked] = useState<string[]>([]);
  const [problem, setProblem] = useState('');
  const read = async (files: File[]) => {
    setProblem('');
    setPicked([]);
    try {
      setFound(compare(await readLinkedIn(files), content));
    } catch (e) {
      setFound(null);
      setProblem(e instanceof Error ? e.message : 'This file could not be read.');
    }
  };
  return (
    <>
      <h2>LinkedIn</h2>
      <p>LinkedIn does not let websites read a profile, but it gives you a copy of your own data.</p>
      <ol className={css.steps}>
        <li>
          On LinkedIn, open{' '}
          <a
            href="https://www.linkedin.com/mypreferences/d/download-my-data"
            target="_blank"
            rel="noreferrer"
          >
            Get a copy of your data
          </a>{' '}
          and ask for it.
        </li>
        <li>LinkedIn sends you an email with a zip file.</li>
        <li>Choose that zip here. It stays on this computer, and you pick what changes.</li>
      </ol>
      <label className={css.button}>
        Choose the zip
        <input
          type="file"
          accept=".zip,.csv"
          multiple
          onChange={(e) => {
            void read([...(e.target.files ?? [])]);
            e.target.value = '';
          }}
        />
      </label>
      {problem && <p role="alert">{problem}</p>}
      {found && !found.length && <p role="status">Your site already has everything from this file.</p>}
      {found && found.length > 0 && (
        <div className={css.form}>
          {found.map((s) => (
            <Toggle
              key={s.id}
              label={s.label}
              help={s.note}
              value={picked.includes(s.id)}
              onChange={(on) => setPicked(on ? [...picked, s.id] : picked.filter((id) => id !== s.id))}
            />
          ))}
          <button
            type="button"
            className={css.main}
            disabled={!picked.length}
            onClick={() => {
              const chosen = found.filter((s) => picked.includes(s.id));
              onApply(
                chosen.reduce((c, s) => s.apply(c), content),
                chosen.length,
              );
              setFound(found.filter((s) => !picked.includes(s.id)));
              setPicked([]);
            }}
          >
            Use what I picked
          </button>
        </div>
      )}
    </>
  );
}
