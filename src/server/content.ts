import 'server-only';
import { defaultContent } from '@/content/default';
import { contentSchema, type Content } from '@/content/schema';
import { canSave, readJson, store, writeJson } from './store';

export type Saved = { savedAt: string; content: Content };

const CURRENT = 'content/current.json';
const HISTORY = 'history';
const KEEP = 20;
const historyName = (savedAt: string) => `${HISTORY}/${savedAt.replace(/[:.]/g, '-')}.json`;

/** What the dashboard saved last, or the text that came with the site. */
export async function readContent(): Promise<Saved> {
  const saved = canSave ? await readJson<Saved>(CURRENT, { fresh: true }) : null;
  if (!saved) return { savedAt: '', content: defaultContent };
  // fills in anything a newer version of the site added since the last save
  const { data, error } = contentSchema.safeParse({ ...defaultContent, ...saved.content });
  if (error) throw new Error(`The saved content cannot be read: ${error.issues[0]?.message}`);
  return { savedAt: saved.savedAt, content: data };
}

export async function writeContent(content: Content): Promise<Saved> {
  const saved = { savedAt: new Date().toISOString(), content };
  await writeJson(historyName(saved.savedAt), saved);
  await writeJson(CURRENT, saved);
  const names = await store.list(HISTORY);
  await store.remove(names.slice(0, -KEEP));
  return saved;
}

/** Earlier versions, newest first. */
export async function readHistory() {
  if (!canSave) return [];
  return (await store.list(HISTORY)).reverse().map((name) => {
    const key = name.slice(HISTORY.length + 1, -'.json'.length);
    return { key, savedAt: key.replace(/T(\d\d)-(\d\d)-(\d\d)-(\d+)Z/, 'T$1:$2:$3.$4Z') };
  });
}
export async function readVersion(key: string) {
  if (!/^[\dTZ-]+$/.test(key)) return null;
  const saved = await readJson<Saved>(`${HISTORY}/${key}.json`);
  return saved ? contentSchema.parse({ ...defaultContent, ...saved.content }) : null;
}
