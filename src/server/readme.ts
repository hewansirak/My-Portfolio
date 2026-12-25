// Finds the title, first sentences, picture and live link in a project's README.
import type { Facts } from '@/content/schema';
import { NO_FACTS } from '@/content/schema';

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
export const decode = (s: string) =>
  s
    .replace(/&#x([\da-f]{1,6});/gi, (_, n) => String.fromCodePoint(Math.min(parseInt(n, 16), 0x10ffff)))
    .replace(/&#(\d{1,7});/g, (_, n) => String.fromCodePoint(Math.min(+n, 0x10ffff)))
    .replace(/&([a-z]+);/gi, (all, n) => ENTITIES[n.toLowerCase()] ?? all);

export function clip(s: string, max: number) {
  if (s.length <= max) return s;
  return s.slice(0, max - 1).replace(/\s+\S*$/, '') + '…';
}

function plain(markdown: string) {
  const text = markdown
    .replace(/\[!\[[^\]]*\]\([^)]*\)\]\([^)]*\)/g, '')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/<[^>]+>/g, '');
  return decode(text)
    .replace(/\*\*|__|`|~~/g, '')
    .replace(/(?<![\p{L}\p{N}])[*_]([^*_\n]+)[*_](?![\p{L}\p{N}])/gu, '$1')
    .replace(/\p{Extended_Pictographic}|\uFE0F|\u200D/gu, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Keeps whole sentences, up to about two lines on the page. */
function sentences(text: string) {
  let out = '';
  for (const s of text.split(/(?<=[.!?])\s+(?=[\p{Lu}\d"“])/u)) {
    if (out && `${out} ${s}`.length > 190) break;
    out = `${out} ${s}`.trim();
  }
  return clip(out, 230);
}

/** Turns a README picture into a full address on GitHub, and skips badges. */
function pictureAddress(address: string, repo: string) {
  const u = decode(address.trim());
  if (/shields\.io|badge|\/actions\/workflows\/|producthunt|\.(svg|gif)(\?|$)/i.test(u)) return '';
  if (!/^https?:\/\//i.test(u)) {
    if (/^[a-z]+:/i.test(u) || u.includes('..')) return '';
    const path = u.replace(/^(\.?\/)+/, '');
    try {
      return `https://raw.githubusercontent.com/${repo}/HEAD/${path
        .split('/')
        .map((p) => encodeURIComponent(decodeURIComponent(p)))
        .join('/')}`;
    } catch {
      return '';
    }
  }
  const raw = u.replace(
    /^https?:\/\/github\.com\/([^/]+\/[^/]+)\/(?:blob|raw)\//i,
    'https://raw.githubusercontent.com/$1/',
  );
  return raw.startsWith('https://raw.githubusercontent.com/') ? raw : '';
}

export function readReadme(source: string, repo: string): Facts {
  const text = source.replace(/\r\n?/g, '\n').replace(/<!--[\s\S]*?-->/g, '');
  const prose = text.replace(/^```[\s\S]*?^```\s*$/gm, '');
  const facts = { ...NO_FACTS };

  const title = /^\s{0,3}#\s+(.+?)\s*#*\s*$/m.exec(prose) ?? /<h1[^>]*>([\s\S]*?)<\/h1>/i.exec(prose);
  if (title) facts.title = clip(plain(title[1]), 90);

  for (const m of prose.matchAll(
    /!\[[^\]]*\]\(\s*<?([^)\s>]+)>?[^)]*\)|<img\b[^>]*?\bsrc=["']([^"']+)["']/gi,
  )) {
    facts.picture = pictureAddress(m[1] ?? m[2], repo);
    if (facts.picture) break;
  }

  for (const part of prose.split(/\n\s*\n/)) {
    const block = part.replace(/^\s{0,3}#{1,6}\s.*$/gm, '').trim();
    if (!block || /^(\||>|[-*+]\s|\d+\.\s|---|===|\*\*\*)/.test(block)) continue;
    const words = plain(block);
    if (words.length < 25 || !/\s\S+\s/.test(words)) continue;
    if (/^(live( demo| site)?|demo|references?|status|table of contents)\b\s*:?/i.test(words)) continue;
    facts.about = sentences(words);
    break;
  }

  const live =
    /\b(?:live(?:\s+(?:demo|site|link|app|version))?|demo)\b[^\n]{0,20}?(?:\]\(|:\W{0,4}\[[^\]\n]*\]\(|:\W{0,4}<?)(https?:\/\/[^\s)>\]]+)/i.exec(
      prose,
    );
  if (live) {
    const u = live[1].replace(/[.,;*_]+$/, '');
    const host = URL.canParse(u) ? new URL(u).hostname : '';
    if (host && !/(^|\.)(youtube\.com|youtu\.be|github\.com|shields\.io|loom\.com)$/.test(host))
      facts.live = u;
  }
  return facts;
}
