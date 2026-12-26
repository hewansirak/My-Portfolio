'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState, useTransition } from 'react';
import type { Content } from '@/content/schema';
import type { Repo } from '@/server/github';
import { openVersion, refresh, save, signOut } from './actions';
import css from './admin.module.css';
import { About, Blog, Entries, LinkedIn, Projects, Skills, type EntrySection, type PostLine } from './panels';

type Version = { key: string; savedAt: string };
type Props = {
  content: Content;
  savedAt: string;
  history: Version[];
  canSave: boolean;
  repos: Repo[];
  reposProblem: string;
  posts: PostLine[];
  blogProblem: string;
};

const TABS = {
  about: 'About',
  projects: 'Projects',
  jobs: 'Experience',
  education: 'Education',
  courses: 'Courses',
  community: 'Community',
  skills: 'Skills',
  blog: 'Blog and GitHub',
  linkedin: 'LinkedIn',
  history: 'Earlier versions',
} as const;
type Tab = keyof typeof TABS;

const when = (date: string) =>
  new Date(date).toLocaleString('en-GB', {
    day: 'numeric',
    month: 'long',
    hour: '2-digit',
    minute: '2-digit',
  });

function NoStore() {
  return (
    <section className={css.new}>
      <h2>One step left: a place to keep your changes</h2>
      <ol className={css.steps}>
        <li>On Vercel, open your project, then Storage.</li>
        <li>Choose Create, then Blob, then Private, and connect it to this project. It is free.</li>
        <li>Open Deployments, and choose Redeploy on the newest one.</li>
      </ol>
      <p>Until then you can look around here, but nothing can be saved.</p>
    </section>
  );
}

export function Dashboard(props: Props) {
  const router = useRouter();
  const [tab, setTab] = useState<Tab>('projects');
  const [content, setContent] = useState(props.content);
  const [savedAt, setSavedAt] = useState(props.savedAt);
  const [history, setHistory] = useState(props.history);
  const [changed, setChanged] = useState(false);
  const [message, setMessage] = useState('');
  const [problems, setProblems] = useState<string[]>([]);
  const [busy, start] = useTransition();

  const edit = (next: Content, note = '') => {
    setContent(next);
    setChanged(true);
    setMessage(note);
  };
  const change = (part: Partial<Content>) => edit({ ...content, ...part });

  useEffect(() => {
    if (!changed) return;
    const stay = (e: BeforeUnloadEvent) => e.preventDefault();
    addEventListener('beforeunload', stay);
    return () => removeEventListener('beforeunload', stay);
  }, [changed]);

  const keep = () =>
    start(async () => {
      setProblems([]);
      try {
        const sent = content;
        const answer = await save(sent, savedAt);
        if (!answer.ok) return setProblems(answer.problems);
        setSavedAt(answer.savedAt);
        setHistory(answer.history);
        setContent(answer.content);
        setChanged(false);
        setMessage('Saved. The site shows it now.');
      } catch {
        setProblems([
          'It could not be saved. Check your internet, or sign in again in a new tab, then press Save once more.',
        ]);
      }
    });
  const look = () =>
    start(async () => {
      await refresh();
      router.refresh();
      setMessage('Asked GitHub and Substack again.');
    });
  const open = (version: Version) =>
    start(async () => {
      const old = await openVersion(version.key).catch(() => null);
      if (!old) return setProblems(['This version could not be opened.']);
      edit(old, `This is the version of ${when(version.savedAt)}. Press Save to bring it back.`);
      setTab('about');
    });

  const panel = { content, change };
  return (
    <>
      <header className={css.head}>
        <h1>Dashboard</h1>
        <a href="/" target="_blank">
          See the site
        </a>
        <form action={signOut}>
          <button>Sign out</button>
        </form>
      </header>
      {!props.canSave && <NoStore />}
      <div className={css.body}>
        <nav aria-label="Parts of the dashboard">
          {(Object.keys(TABS) as Tab[]).map((name) => (
            <button
              key={name}
              type="button"
              aria-current={tab === name || undefined}
              onClick={() => setTab(name)}
            >
              {TABS[name]}
            </button>
          ))}
        </nav>
        <fieldset className={css.panel} disabled={busy} key={tab}>
          {tab === 'about' && <About {...panel} />}
          {tab === 'projects' && <Projects {...panel} repos={props.repos} problem={props.reposProblem} />}
          {(['jobs', 'education', 'courses', 'community'] as EntrySection[]).map(
            (section) => tab === section && <Entries key={section} {...panel} section={section} />,
          )}
          {tab === 'skills' && <Skills {...panel} />}
          {tab === 'blog' && (
            <Blog {...panel} posts={props.posts} problem={props.blogProblem} onRefresh={look} />
          )}
          {tab === 'linkedin' && (
            <LinkedIn
              content={content}
              onApply={(next, count) =>
                edit(
                  next,
                  `${count === 1 ? '1 change is' : `${count} changes are`} ready. Press Save to show them.`,
                )
              }
            />
          )}
          {tab === 'history' && (
            <>
              <h2>Earlier versions</h2>
              <p>The last 20 saves. Opening one changes nothing until you press Save.</p>
              {history.length ? (
                <ul className={css.list}>
                  {history.map((v) => (
                    <li key={v.key} className={css.offer}>
                      <p suppressHydrationWarning>{when(v.savedAt)}</p>
                      <button type="button" onClick={() => open(v)}>
                        Open
                      </button>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className={css.empty}>Nothing has been saved yet.</p>
              )}
            </>
          )}
        </fieldset>
      </div>
      <footer className={css.bar}>
        <div role="status">
          {problems.length ? (
            <ul>
              {problems.map((p) => (
                <li key={p}>{p}</li>
              ))}
            </ul>
          ) : (
            message || (changed ? 'Not saved yet' : 'Everything is saved')
          )}
        </div>
        <button
          type="button"
          className={css.main}
          disabled={busy || !changed || !props.canSave}
          onClick={keep}
        >
          {busy ? 'One moment…' : 'Save'}
        </button>
      </footer>
    </>
  );
}
