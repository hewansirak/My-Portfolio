'use server';

import { randomBytes } from 'node:crypto';
import { isDeepStrictEqual } from 'node:util';
import { updateTag } from 'next/cache';
import { redirect } from 'next/navigation';
import { contentSchema, NO_FACTS, type Content, type Facts } from '@/content/schema';
import { forget, requireSignIn, signInWith } from '@/server/auth';
import { readContent, readHistory, readVersion, writeContent } from '@/server/content';
import { readFacts } from '@/server/github';
import { SITE } from '@/server/site';
import { canSave, store } from '@/server/store';
import { feedAddresses } from '@/server/substack';

export async function signIn(_: string, form: FormData) {
  const problem = await signInWith(String(form.get('password') ?? ''));
  if (problem) return problem;
  redirect('/admin');
}

export async function signOut() {
  await forget();
  redirect('/admin');
}

type SaveResult =
  | { ok: true; savedAt: string; content: Content; history: Awaited<ReturnType<typeof readHistory>> }
  | { ok: false; problems: string[] };

const PLACES: Partial<Record<keyof Content, string>> = {
  about: 'About',
  look: 'Front page',
  projects: 'Projects',
  jobs: 'Experience',
  education: 'Education',
  courses: 'Courses',
  community: 'Community',
  skills: 'Skills',
  sources: 'GitHub and Substack',
};

/** Says where a mistake is, in the words of the dashboard. */
function explain(content: unknown, path: PropertyKey[], message: string) {
  const [section, index] = path;
  const rows = (content as Record<PropertyKey, unknown>)?.[section];
  const row = Array.isArray(rows) ? (rows[Number(index)] as { title?: string; name?: string }) : undefined;
  const place = PLACES[section as keyof Content] ?? 'The page';
  const name = row && (row.title || row.name || `number ${Number(index) + 1}`);
  return `${[place, name].filter(Boolean).join(', ')}: ${message}`;
}

/** basedOn is the version that was open, so that two open tabs cannot undo each other's work. */
export async function save(given: Content, basedOn: string): Promise<SaveResult> {
  await requireSignIn();
  if (!canSave)
    return { ok: false, problems: ['Connect a Blob store first. The steps are at the top of this page.'] };
  const { data, error } = contentSchema.safeParse(given);
  if (error)
    return { ok: false, problems: error.issues.slice(0, 6).map((i) => explain(given, i.path, i.message)) };
  try {
    feedAddresses(data.sources.substack);
  } catch (e) {
    return { ok: false, problems: [`Blog: ${(e as Error).message}`] };
  }
  const current = await readContent();
  if (current.savedAt !== basedOn)
    return {
      ok: false,
      problems: ['The site was changed in another window. Copy what you typed, then reload this page.'],
    };
  // a project that was just connected to GitHub starts from what its README says today
  await Promise.all(
    data.projects.map(async (p) => {
      const before = current.content.projects.find((x) => x.id === p.id);
      const connected = p.repo && p.repo !== (before?.repo ?? '');
      if (connected && isDeepStrictEqual(p.seen, before?.seen ?? NO_FACTS)) p.seen = await lookUp(p.repo);
    }),
  );
  const { savedAt, content } = await writeContent(data);
  updateTag(SITE);
  return { ok: true, savedAt, content, history: await readHistory() };
}

/** An earlier version, to look at before saving it again. */
export async function openVersion(key: string) {
  await requireSignIn();
  return readVersion(key);
}

/** Asks GitHub and Substack again now, instead of within the hour. */
export async function refresh() {
  await requireSignIn();
  updateTag(SITE);
}

/** The README of a project that is about to be added. */
export async function lookUp(repo: string): Promise<Facts> {
  await requireSignIn();
  if (!/^[\w.-]+\/[\w.-]+$/.test(repo)) return NO_FACTS;
  return (await readFacts(repo)) ?? NO_FACTS;
}

const LARGEST = 3_500_000;
/** The first bytes say what a picture really is. */
function pictureType(b: Buffer) {
  if (b.subarray(0, 4).toString('latin1') === 'RIFF' && b.subarray(8, 12).toString('latin1') === 'WEBP')
    return ['webp', 'image/webp'];
  if (b.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))) return ['jpg', 'image/jpeg'];
  if (b.subarray(0, 4).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47]))) return ['png', 'image/png'];
}
export async function addPicture(form: FormData): Promise<{ path: string } | { problem: string }> {
  await requireSignIn();
  if (!canSave) return { problem: 'Connect a Blob store first.' };
  const file = form.get('picture');
  if (!(file instanceof File) || file.size > LARGEST) return { problem: 'This picture is too large.' };
  const bytes = Buffer.from(await file.arrayBuffer());
  const type = pictureType(bytes);
  if (!type) return { problem: 'Use a JPG, PNG or WebP picture.' };
  const name = `${randomBytes(8).toString('hex')}.${type[0]}`;
  await store.write(`media/${name}`, new Uint8Array(bytes), type[1]);
  return { path: `/media/${name}` };
}
