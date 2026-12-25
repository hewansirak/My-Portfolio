import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { beforeAll, expect, it, vi } from 'vitest';
import { defaultContent } from '@/content/default';

let content: typeof import('@/server/content');
beforeAll(async () => {
  // everything is written into an empty folder of its own
  vi.spyOn(process, 'cwd').mockReturnValue(mkdtempSync(path.join(tmpdir(), 'portfolio-')));
  content = await import('@/server/content');
});

it('starts with the text of the site and then keeps what was saved', async () => {
  expect(await content.readContent()).toEqual({ savedAt: '', content: defaultContent });
  const changed = { ...defaultContent, skills: [] };
  const saved = await content.writeContent(changed);
  expect(await content.readContent()).toEqual(saved);
});

it('keeps the last 20 versions and opens an earlier one', async () => {
  for (let i = 0; i < 22; i++) {
    const skills = [{ id: 'a', name: `Group ${i}`, items: '' }];
    await content.writeContent({ ...defaultContent, skills });
    await new Promise((done) => setTimeout(done, 2));
  }
  const history = await content.readHistory();
  expect(history).toHaveLength(20);
  expect((await content.readVersion(history[1].key))?.skills[0].name).toBe('Group 20');
  expect(new Date(history[0].savedAt).getTime()).toBeGreaterThan(Date.now() - 60_000);
  expect(await content.readVersion('../content/current')).toBeNull();
});
