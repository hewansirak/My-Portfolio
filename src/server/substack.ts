// Reads the public feed of the Substack that is named in the dashboard.
import 'server-only';
import { XMLParser } from 'fast-xml-parser';
import sanitizeHtml from 'sanitize-html';
import { clip, decode } from './readme';

export type Post = {
  slug: string;
  title: string;
  about: string;
  url: string;
  date: string;
  html: string;
  cover: string;
};
export type Blog = { feed: string; posts: Post[] };

/** Finds the feed from whatever was pasted: a name, the home page or a post. */
export function feedAddress(pasted: string) {
  const text = pasted.trim();
  if (!text) return '';
  const address = /^[a-z\d-]+$/i.test(text)
    ? `https://${text}.substack.com`
    : /^https?:/i.test(text)
      ? text
      : `https://${text}`;
  if (!URL.canParse(address)) throw new Error('This does not look like a web address.');
  const { hostname, pathname } = new URL(address);
  if (/^(www\.|open\.)?substack\.com$/.test(hostname)) {
    const name = /^\/(?:pub\/|@)([a-z\d-]+)/i.exec(pathname);
    if (!name) throw new Error('Open one of your posts and paste its address instead.');
    return `https://${name[1].toLowerCase()}.substack.com/feed`;
  }
  // only real, public host names
  if (!/^([a-z\d-]+\.)+[a-z]{2,}$/i.test(hostname) || /\.(local|internal|localhost)$/i.test(hostname))
    throw new Error('This does not look like a web address.');
  return `https://${hostname}/feed`;
}

const ONLY_SUBSTACK =
  /\b(subscription-widget|button-wrapper|captioned-button-wrap|poll-embed|digest-post-embed|image-link-expand)/;

const clean = (html: string) =>
  sanitizeHtml(html, {
    allowedTags: [
      ...[
        'p',
        'a',
        'h2',
        'h3',
        'h4',
        'ul',
        'ol',
        'li',
        'blockquote',
        'pre',
        'code',
        'em',
        'i',
        'strong',
        'b',
        's',
      ],
      ...[
        'br',
        'hr',
        'figure',
        'figcaption',
        'img',
        'sup',
        'sub',
        'table',
        'thead',
        'tbody',
        'tr',
        'th',
        'td',
      ],
    ],
    allowedAttributes: {
      a: ['href'],
      img: ['src', 'alt', 'width', 'height', 'loading', 'referrerpolicy'],
      pre: ['tabindex'],
    },
    allowedSchemes: ['https', 'http', 'mailto'],
    allowedSchemesByTag: { img: ['https'] },
    transformTags: {
      // sign-up boxes, buttons and polls only work on Substack, so they are dropped with everything in them
      '*': (tagName, attribs) => ({
        tagName: ONLY_SUBSTACK.test(attribs.class ?? '') ? 'button' : tagName,
        attribs,
      }),
      // the page has its own title, so a post starts one level lower
      h1: 'h2',
      img: (tagName, attribs) => ({
        tagName,
        attribs: { ...attribs, loading: 'lazy', referrerpolicy: 'no-referrer' },
      }),
      pre: (tagName) => ({ tagName, attribs: { tabindex: '0' } }),
    },
    exclusiveFilter: (e) => e.tag === 'p' && !e.text.trim() && !e.mediaChildren?.length,
    nonTextTags: ['style', 'script', 'textarea', 'option', 'noscript', 'button', 'form', 'svg'],
  });

type Item = Record<'title' | 'link' | 'description' | 'pubDate' | 'content:encoded', string | undefined> & {
  enclosure?: { '@_url'?: string };
};

/** The picture chosen for a post. Without one, Substack sends the small logo of the publication, which is left out. */
function readCover(item: Item) {
  const url = String(item.enclosure?.['@_url'] ?? '');
  if (!url.startsWith('https://') || !URL.canParse(url)) return '';
  const width = /_(\d+)x\d+\.\w+$/.exec(url)?.[1];
  if ((width && +width < 400) || /\/w_256,/.test(url)) return '';
  // Substack scales pictures itself
  return url.replace(/(\/image\/fetch\/\$s_![\w-]+!,)(?!w_)/, '$1w_1200,c_limit,');
}

/** The cover stands above the text, so it is not repeated inside it. */
function withoutCover(html: string, cover: string) {
  const file = cover.split(/\/|%2F/).pop();
  if (!file) return html;
  let found = false;
  return html.replace(/<figure>(?:(?!<\/figure>)[\s\S])*<\/figure>/g, (figure) => {
    if (found || !figure.includes(file) || figure.includes('<figcaption>')) return figure;
    found = true;
    return '';
  });
}

export function readFeed(xml: string): Post[] {
  const parser = new XMLParser({
    ignoreAttributes: (name) => name !== 'url',
    parseTagValue: false,
    processEntities: true,
    isArray: (name) => name === 'item',
  });
  const channel = parser.parse(xml)?.rss?.channel;
  if (!channel) throw new Error('This address has no list of posts.');
  const posts: Post[] = [];
  for (const item of (channel.item ?? []) as Item[]) {
    const url = String(item.link ?? '');
    const title = clip(decode(String(item.title ?? '')).trim(), 200);
    const date = new Date(String(item.pubDate));
    if (!title || !/^https?:\/\//.test(url) || !URL.canParse(url) || Number.isNaN(+date)) continue;
    const slug = new URL(url).pathname
      .split('/')
      .filter(Boolean)
      .pop()
      ?.toLowerCase()
      .replace(/[^a-z\d-]+/g, '-');
    // Substack writes this one itself when a publication is made
    if (!slug || (slug === 'coming-soon' && title === 'Coming soon')) continue;
    const about = decode(sanitizeHtml(String(item.description ?? ''), { allowedTags: [] })).trim();
    const cover = readCover(item);
    posts.push({
      slug,
      title,
      about: clip(about, 220),
      url,
      date: date.toISOString(),
      html: withoutCover(clean(String(item['content:encoded'] ?? '')), cover),
      cover,
    });
  }
  return posts;
}

/** One address, or several with a comma or a space between them. */
export const feedAddresses = (pasted: string) => [
  ...new Set(
    pasted
      .split(/[\s,]+/)
      .map(feedAddress)
      .filter(Boolean),
  ),
];

async function loadFeed(feed: string, before: Post[]) {
  const answer = await fetch(feed, {
    headers: { Accept: 'application/rss+xml, application/xml;q=0.9, */*;q=0.5' },
    cache: 'no-store',
    signal: AbortSignal.timeout(20000),
  });
  if (answer.status === 404) throw new Error(`There is no Substack at ${new URL(feed).hostname}.`);
  if (!answer.ok)
    throw new Error(`Substack did not answer (${answer.status}). The site tries again within an hour.`);
  const fresh = readFeed(await answer.text());
  // the feed only holds the newest posts, so older ones are kept from earlier
  const oldest = fresh.at(-1)?.date ?? '';
  return [...fresh, ...(fresh.length >= 20 ? before.filter((p) => p.date < oldest) : [])];
}

export async function loadBlog(address: string, before: Blog | null): Promise<Blog> {
  const feeds = feedAddresses(address);
  const earlier = (feed: string) =>
    before?.posts.filter((p) => new URL(p.url).host === new URL(feed).host) ?? [];
  const answers = await Promise.allSettled(feeds.map((feed) => loadFeed(feed, earlier(feed))));
  const failed = answers.find((a) => a.status === 'rejected');
  if (failed && !answers.some((a) => a.status === 'fulfilled')) throw failed.reason;
  // one Substack that does not answer keeps its earlier posts and does not hide the other
  const posts = answers.flatMap((a, i) => (a.status === 'fulfilled' ? a.value : earlier(feeds[i])));
  const taken = new Set<string>();
  return {
    feed: feeds.join(' '),
    posts: posts
      .sort((a, b) => b.date.localeCompare(a.date))
      .filter((p) => !taken.has(p.slug) && taken.add(p.slug)),
  };
}
