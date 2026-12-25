// Reads the copy of your own data that LinkedIn sends you, and suggests changes. Runs in the browser:
// the file is never uploaded. Only the files below are opened, not messages or contacts.
import { strFromU8, unzipSync } from 'fflate';
import { period } from './dates';
import { newEntry, newId, type Content, type Entry } from './schema';

const FILES = ['positions', 'education', 'skills', 'certifications', 'volunteering'] as const;
type Table = Record<string, string>[];
export type LinkedIn = Partial<Record<(typeof FILES)[number], Table>>;
export type Suggestion = { id: string; label: string; note: string; apply: (content: Content) => Content };

const fileName = (path: string) => FILES.find((f) => path.toLowerCase().split('/').pop() === `${f}.csv`);

export function readTable(csv: string): Table {
  const rows: string[][] = [[]];
  let cell = '';
  let quoted = false;
  const text = csv.replace(/^\uFEFF/, '');
  const endCell = () => {
    rows.at(-1)!.push(cell.trim());
    cell = '';
  };
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c !== '"') cell += c;
      else if (text[i + 1] === '"') cell += text[++i];
      else quoted = false;
    } else if (c === '"') quoted = true;
    else if (c === ',') endCell();
    else if (c === '\n') {
      endCell();
      rows.push([]);
    } else cell += c;
  }
  endCell();
  // some files start with notes, so look for the line with the column names
  const isHead = (row: string[]) => row.some((c) => /^(company name|school name|name)$/i.test(c));
  const at = rows.findIndex(isHead);
  if (at < 0) return [];
  const head = rows[at].map((c) => c.toLowerCase());
  return rows
    .slice(at + 1)
    .filter((row) => row.some(Boolean))
    .map((row) => Object.fromEntries(head.map((name, i) => [name, row[i] ?? ''])));
}

export async function readLinkedIn(files: File[]): Promise<LinkedIn> {
  const found: LinkedIn = {};
  for (const file of files) {
    const bytes = new Uint8Array(await file.arrayBuffer());
    if (/\.zip$/i.test(file.name)) {
      const parts = unzipSync(bytes, { filter: (f) => !!fileName(f.name) && f.originalSize < 5e6 });
      for (const [path, data] of Object.entries(parts)) found[fileName(path)!] = readTable(strFromU8(data));
    } else {
      const name = fileName(file.name);
      if (name) found[name] = readTable(strFromU8(bytes));
    }
  }
  if (!Object.keys(found).length)
    throw new Error(
      'This file has no jobs, education, skills or certificates. Choose the zip from LinkedIn.',
    );
  return found;
}

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
/** "Jan 2026" becomes "2026-01". A year alone stays a year. */
export function readMonth(text = '') {
  const year = /\b(\d{4})\b/.exec(text)?.[1];
  if (!year) return '';
  const month = MONTHS.indexOf(/[a-z]{3}/i.exec(text)?.[0].toLowerCase() ?? '') + 1;
  return month ? `${year}-${String(month).padStart(2, '0')}` : year;
}

const key = (text: string) => text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');
/** "BITS College" and "BITS College Ethiopia" are the same place. */
function alike(a: string, b: string) {
  const [short, long] = [key(a), key(b)].sort((x, y) => x.length - y.length);
  return !!short && (short === long || (short.length >= 5 && long.startsWith(short)));
}

type Section = 'jobs' | 'education' | 'courses' | 'community';
const clip = (text: string, max: number) => (text.length > max ? `${text.slice(0, max - 1)}…` : text);

/** Newest first, like the rest of the list. */
function insert(list: Entry[], entry: Entry) {
  const at = list.findIndex((e) => e.from && e.from < entry.from);
  return at < 0 || !entry.from ? [...list, entry] : list.toSpliced(at, 0, entry);
}

export function compare(linkedIn: LinkedIn, content: Content): Suggestion[] {
  const out: Suggestion[] = [];

  const add = (section: Section, title: string, org: string, more: Partial<Entry>) => {
    const entry: Entry = { ...newEntry(), ...more, title: clip(title, 160), org: clip(org, 160) };
    out.push({
      id: entry.id,
      label: [title, org].filter(Boolean).join(', '),
      note: ['Not on the site yet', period(entry)].filter(Boolean).join('. '),
      apply: (c) => ({ ...c, [section]: insert(c[section], entry) }),
    });
  };

  /** Looks for the same entry on the site. A matching title counts more than matching dates. */
  const matchDates = (section: 'jobs' | 'community', rows: Table, titleKey: string) => {
    const used = new Set<string>();
    for (const row of rows) {
      const org = row['company name'];
      const role = row[titleKey];
      if (!org || !role) continue;
      const from = readMonth(row['started on']);
      const to = readMonth(row['finished on']);
      const now = !to;
      // jobs show the role first, community shows the group first
      const [title, second] = section === 'jobs' ? [role, org] : [org, role];
      let best: Entry | undefined;
      let most = 0;
      for (const e of content[section]) {
        const [place, does] = section === 'jobs' ? [e.org, e.title] : [e.title, e.org];
        if (used.has(e.id) || !alike(place, org)) continue;
        const overlap = !e.from || !from || ((e.to || '9999') >= from && e.from <= (to || '9999'));
        const score = (alike(does, role) ? 4 : 0) + (e.from === from ? 2 : 0) + (overlap ? 1 : 0);
        if (score > most) [most, best] = [score, e];
      }
      if (!best) {
        add(section, title, second, { from, to, now, about: clip(row.description ?? '', 600) });
        continue;
      }
      const { id } = best;
      used.add(id);
      const dates = { from: from || best.from, to, now };
      if (dates.from === best.from && to === best.to && now === best.now) continue;
      out.push({
        id: newId(),
        label: [best.title, best.org].filter(Boolean).join(', '),
        note: `Your site says ${period(best) || 'no date'}. LinkedIn says ${period(dates)}`,
        apply: (c) => ({ ...c, [section]: c[section].map((e) => (e.id === id ? { ...e, ...dates } : e)) }),
      });
    }
  };

  matchDates('jobs', linkedIn.positions ?? [], 'title');
  matchDates('community', linkedIn.volunteering ?? [], 'role');

  for (const row of linkedIn.education ?? []) {
    const school = row['school name'];
    if (!school || content.education.some((e) => alike(e.org, school) || alike(e.title, school))) continue;
    add('education', row['degree name'] || school, row['degree name'] ? school : '', {
      from: readMonth(row['start date']),
      to: readMonth(row['end date']),
    });
  }
  for (const row of linkedIn.certifications ?? []) {
    if (!row.name) continue;
    const url = /^https?:\/\//i.test(row.url ?? '') ? row.url : '';
    const have = content.courses.find((e) => alike(e.title, row.name));
    if (!have) add('courses', row.name, row.authority ?? '', { from: readMonth(row['started on']), url });
    else if (url && !have.url)
      out.push({
        id: newId(),
        label: have.title,
        note: 'LinkedIn has a link to the certificate',
        apply: (c) => ({ ...c, courses: c.courses.map((e) => (e.id === have.id ? { ...e, url } : e)) }),
      });
  }

  const have = new Set(content.skills.flatMap((g) => g.items.split(',')).map(key));
  const missing = [...new Set((linkedIn.skills ?? []).map((r) => r.name?.replaceAll(',', ' ')))].filter(
    (s) => s && !have.has(key(s)),
  );
  if (missing.length) {
    const items = clip(missing.join(', '), 600);
    out.push({
      id: newId(),
      label:
        missing.length === 1
          ? '1 skill that is not on the site'
          : `${missing.length} skills that are not on the site`,
      note: items,
      apply: (c) => ({ ...c, skills: [...c.skills, { id: newId(), name: 'More', items }] }),
    });
  }
  return out;
}
