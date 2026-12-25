import { describe, expect, it, vi } from 'vitest';
import { howLong, monthCount, period } from '@/content/dates';
import { defaultContent } from '@/content/default';
import { contentSchema, type Facts, type Project } from '@/content/schema';

vi.mock('next/cache', () => ({ cacheLife: vi.fn(), cacheTag: vi.fn() }));
const { catchUp } = await import('@/server/site');

describe('content', () => {
  it('starts with text that the dashboard can save', () => {
    expect(contentSchema.parse(defaultContent)).toEqual(defaultContent);
  });
  it('still reads a save from before the Amharic and Chinese names', () => {
    const { nameAmharic, nameChinese, ...about } = defaultContent.about;
    const saved = contentSchema.parse({ ...defaultContent, about });
    expect(saved.about).toMatchObject({ nameAmharic, nameChinese });
  });
  it('knows every README the site starts with', () => {
    expect(defaultContent.projects.filter((p) => p.seen.title || p.seen.about)).toHaveLength(13);
  });
  it('completes web addresses and refuses unsafe ones', () => {
    const live = (url: string) => contentSchema.shape.projects.element.shape.live.safeParse(url).data;
    expect(live('example.com')).toBe('https://example.com');
    expect(live('')).toBe('');
    expect(live('javascript:alert(1)')).toBeUndefined();
    const picture = (url: string) =>
      contentSchema.shape.projects.element.shape.picture.safeParse(url).success;
    expect(picture('/media/a1.webp')).toBe(true);
    expect(picture('https://evil.example/a.png')).toBe(false);
  });
});

describe('dates', () => {
  const at = (from: string, to = '', now = false) => period({ from, to, now });
  it('says a period in words', () => {
    expect(at('2026-10', '', true)).toBe('October 2026 to now');
    expect(at('2026-02', '2026-06')).toBe('February to June 2026');
    expect(at('2024-09', '2025-03')).toBe('September 2024 to March 2025');
    expect(at('2022', '2027-02')).toBe('2022 to February 2027');
    expect(at('2026-12')).toBe('December 2026');
    expect(at('', '')).toBe('');
  });
  it('counts months', () => {
    expect(monthCount('2026-03') - monthCount('2025-12')).toBe(3);
    expect(howLong(1)).toBe('1 month');
    expect(howLong(26)).toBe('2 years 2 months');
  });
});

describe('catchUp', () => {
  const seen: Facts = { title: 'Old', about: 'Old words.', live: '', picture: '' };
  const project: Project = {
    ...defaultContent.projects[0],
    repo: 'Me/Tool',
    title: 'Mine',
    about: 'My words.',
    seen,
  };
  it('keeps your own text while the README stays the same', () => {
    expect(catchUp(project, { 'me/tool': seen })).toEqual(project);
    expect(catchUp(project, {})).toBe(project);
  });
  it('takes over only what changed in the README', () => {
    const now = { ...seen, title: 'New', live: 'https://tool.example.com' };
    expect(catchUp(project, { 'me/tool': now })).toMatchObject({
      title: 'New',
      about: 'My words.',
      live: 'https://tool.example.com',
      seen: now,
    });
  });
  it('keeps your text when something disappears from the README', () => {
    expect(catchUp(project, { 'me/tool': { ...seen, about: '' } }).about).toBe('My words.');
  });
  it('leaves a project alone when it should not update', () => {
    const fixed = { ...project, follow: false };
    expect(catchUp(fixed, { 'me/tool': { ...seen, title: 'New' } }).title).toBe('Mine');
  });
});
