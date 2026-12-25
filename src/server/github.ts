// Reads public GitHub projects. Nothing here can change anything on GitHub.
import 'server-only';
import { NO_FACTS, type Content, type Facts } from '@/content/schema';
import { clip, readReadme } from './readme';

export type Repo = { fullName: string; name: string; url: string; about: string; live: string };
export type Repos = { user: string; list: Repo[] };
/** What every README says now, by "owner/name" in small letters. */
export type Readmes = Record<string, Facts>;

type ApiRepo = {
  full_name: string;
  name: string;
  html_url: string;
  description: string | null;
  homepage: string | null;
  fork: boolean;
  private: boolean;
};

const ask = (url: string, headers: HeadersInit = {}) =>
  fetch(url, { headers, cache: 'no-store', signal: AbortSignal.timeout(15_000) });

export async function loadRepos(user: string): Promise<Repos> {
  const token = process.env.GITHUB_TOKEN;
  const list: Repo[] = [];
  for (let page = 1; user && page <= 5; page++) {
    const answer = await ask(
      `https://api.github.com/users/${user}/repos?per_page=100&sort=created&page=${page}`,
      { Accept: 'application/vnd.github+json', ...(token && { Authorization: `Bearer ${token}` }) },
    );
    if (answer.status === 404) throw new Error('GitHub has no user with that name.');
    if (answer.status === 403 || answer.status === 429)
      throw new Error('GitHub is busy and did not share the list of projects. The site tries again later.');
    if (!answer.ok) throw new Error(`GitHub answered with an error (${answer.status}).`);
    const rows = (await answer.json()) as ApiRepo[];
    for (const r of rows)
      if (!r.fork && !r.private)
        list.push({
          fullName: r.full_name,
          name: r.name,
          url: r.html_url,
          about: clip(r.description?.trim() ?? '', 400),
          live: /^https?:\/\//.test(r.homepage ?? '') ? r.homepage! : '',
        });
    if (rows.length < 100) break;
  }
  return { user, list };
}

/** What one README says now. Null when GitHub did not answer. */
export async function readFacts(repo: string): Promise<Facts | null> {
  for (const file of ['README.md', 'readme.md', 'Readme.md']) {
    const answer = await ask(`https://raw.githubusercontent.com/${repo}/HEAD/${file}`).catch(() => null);
    if (answer?.ok) return readReadme(await answer.text(), repo);
    if (answer?.status !== 404) return null;
  }
  return NO_FACTS;
}

export async function loadReadmes(content: Content, before: Readmes | null): Promise<Readmes> {
  const wanted = [...new Set(content.projects.map((p) => p.repo).filter(Boolean))].sort();
  const facts = await Promise.all(wanted.map(readFacts));
  const found: Readmes = {};
  wanted.forEach((repo, i) => {
    const key = repo.toLowerCase();
    // a project that could not be read keeps what was known before, or stays as it is
    const known = facts[i] ?? before?.[key];
    if (known) found[key] = known;
  });
  return found;
}
