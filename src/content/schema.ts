// Everything the dashboard can change. The site and the dashboard both use these shapes.
import { z } from 'zod';
import { FIGURE_NAMES } from '@/scene/figures';

const line = (max: number) => z.string().trim().max(max);
const id = z.string().regex(/^[\w-]{1,40}$/);

/** A web address, or empty. "example.com" becomes "https://example.com". */
const link = line(500)
  .transform((s) => (s && !/^[a-z][a-z\d+.-]*:/i.test(s) ? `https://${s}` : s))
  .refine((s) => !s || (/^https?:\/\//i.test(s) && URL.canParse(s)), 'This is not a web address');
/** A picture that came with the site, was uploaded in the dashboard, or sits in a README on GitHub. */
const picture = line(500).refine(
  (s) => !s || /^\/(images|media)\/[\w./-]+$/.test(s) || /^https:\/\/raw\.githubusercontent\.com\//.test(s),
  'This picture cannot be used',
);
/** "2026-03", or only a year, or empty. */
const month = z.string().regex(/^(\d{4}(-(0[1-9]|1[0-2]))?)?$/, 'Choose a month');

const facts = z.object({ title: line(200), about: line(600), live: line(500), picture: line(700) });

const project = z.object({
  id,
  place: z.enum(['favourite', 'more']),
  hidden: z.boolean(),
  title: line(120).min(1, 'Every project needs a name'),
  about: line(400),
  made: line(120),
  live: link,
  code: link,
  codeLabel: line(40),
  figure: z.enum(FIGURE_NAMES),
  picture,
  /** owner/name on GitHub, or empty. */
  repo: line(140).regex(/^([\w.-]+\/[\w.-]+)?$/, 'Write it as owner/name'),
  /** Take over changes from the README after a push. */
  follow: z.boolean(),
  /** What the README said when the text above was written. */
  seen: facts,
});

const entry = z.object({
  id,
  hidden: z.boolean(),
  title: line(160).min(1, 'This needs a name'),
  org: line(160),
  about: line(600),
  from: month,
  to: month,
  now: z.boolean(),
  url: link,
});

export const contentSchema = z.object({
  about: z.object({
    name: line(60).min(1, 'Your name is missing'),
    lastName: line(60),
    /** The same name in other scripts. The defaults keep earlier saves readable. */
    nameAmharic: line(40).default('ሔዋን'),
    nameChinese: line(40).default('夏娃'),
    bio: line(700),
    bioLink: line(120),
    email: z.union([z.literal(''), z.email('This is not an email address')]),
    links: z.array(z.object({ id, label: line(40).min(1, 'This link needs a name'), url: link })).max(12),
    contactTitle: line(60),
    contactNote: line(200),
  }),
  look: z.object({
    front: z.enum(['gold', 'white']),
    /** Empty shows the picture that came with the site. */
    portrait: picture,
  }),
  projects: z.array(project).max(80),
  jobs: z.array(entry).max(60),
  education: z.array(entry).max(30),
  courses: z.array(entry).max(120),
  community: z.array(entry).max(60),
  skills: z
    .array(z.object({ id, name: line(60).min(1, 'This group needs a name'), items: line(600) }))
    .max(20),
  sources: z.object({
    github: line(39).regex(/^[A-Za-z\d-]*$/, 'Only letters, numbers and hyphens'),
    substack: line(200),
    /** Repositories that should not be offered again. */
    ignored: z.array(line(140)).max(300),
  }),
});

export type Content = z.infer<typeof contentSchema>;
export type Project = Content['projects'][number];
export type Entry = Content['jobs'][number];
export type SkillGroup = Content['skills'][number];
export type Facts = z.infer<typeof facts>;

export const NO_FACTS: Facts = { title: '', about: '', live: '', picture: '' };
export const newId = () => Math.random().toString(36).slice(2, 10);

export const newEntry = (): Entry => ({
  id: newId(),
  hidden: false,
  title: '',
  org: '',
  about: '',
  from: '',
  to: '',
  now: false,
  url: '',
});
export const newProject = (): Project => ({
  id: newId(),
  place: 'more',
  hidden: false,
  title: '',
  about: '',
  made: '',
  live: '',
  code: '',
  codeLabel: '',
  figure: 'pentagram',
  picture: '',
  repo: '',
  follow: true,
  seen: NO_FACTS,
});
