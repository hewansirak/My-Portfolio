// Puts the saved content, GitHub and Substack together. The result is kept for an hour.
import 'server-only';
import { cacheLife, cacheTag } from 'next/cache';
import type { Content, Entry, Facts, Project } from '@/content/schema';
import { monthCount, period } from '@/content/dates';
import { readContent } from './content';
import { loadReadmes, loadRepos, type Readmes, type Repos } from './github';
import { canSave, readJson, writeJson } from './store';
import { loadBlog, type Blog } from './substack';

export const SITE = 'site';

/** The newest answer, or the last good one when the other side does not answer. */
async function lastGood<T>(name: string, load: (before: T | null) => Promise<T>) {
  const file = `feeds/${name}.json`;
  const before = canSave ? await readJson<T>(file, { fresh: true }).catch(() => null) : null;
  try {
    const data = await load(before);
    if (canSave && JSON.stringify(data) !== JSON.stringify(before))
      await writeJson(file, data).catch(console.error);
    return { data, problem: '' };
  } catch (error) {
    const problem =
      error instanceof Error && error.name === 'Error'
        ? error.message
        : 'No answer. The site tries again within an hour.';
    return { data: before, problem };
  }
}

export async function loadSources({ sources, ...content }: Content) {
  const [repos, readmes, blog] = await Promise.all([
    lastGood<Repos>('repos', () => loadRepos(sources.github)),
    lastGood<Readmes>('readmes', (before) => loadReadmes({ sources, ...content }, before)),
    lastGood<Blog>('substack', (before) => loadBlog(sources.substack, before)),
  ]);
  return {
    repos: { ...repos, data: repos.data?.user === sources.github ? repos.data.list : [] },
    readmes: readmes.data ?? {},
    blog,
  };
}

/** Your own text stays until the README says something new. Then the site shows that. */
export function catchUp(project: Project, readmes: Readmes): Project {
  const facts = readmes[project.repo.toLowerCase()];
  if (!facts) return project;
  if (!project.follow) return { ...project, seen: facts };
  const pick = (field: keyof Facts) =>
    facts[field] && facts[field] !== project.seen[field] ? facts[field] : project[field];
  return {
    ...project,
    title: pick('title'),
    about: pick('about'),
    live: pick('live'),
    picture: pick('picture'),
    seen: facts,
  };
}

const visible = <T extends { hidden: boolean }>(list: T[]) => list.filter((e) => !e.hidden);

export async function getSite() {
  'use cache';
  cacheTag(SITE);
  cacheLife({ stale: 300, revalidate: 3600, expire: 60 * 60 * 24 * 365 });

  const { content } = await readContent();
  const { readmes, blog } = await loadSources(content);
  const today = new Date().toISOString().slice(0, 7);
  const dated = (list: Entry[]) => visible(list).map((e) => ({ ...e, period: period(e) }));

  const projects = visible(content.projects).map((p) => catchUp(p, readmes));
  return {
    about: content.about,
    look: content.look,
    favourites: projects.filter((p) => p.place === 'favourite'),
    more: projects.filter((p) => p.place === 'more'),
    jobs: dated(content.jobs).map((e) => ({
      ...e,
      start: e.from ? monthCount(e.from) : null,
      end: monthCount(e.now || !e.to ? today : e.to, true) + 1,
    })),
    thisMonth: monthCount(today),
    education: dated(content.education),
    courses: dated(content.courses),
    community: dated(content.community),
    skills: content.skills,
    posts: blog.data?.posts ?? [],
  };
}
export type Site = Awaited<ReturnType<typeof getSite>>;
