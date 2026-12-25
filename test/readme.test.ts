import { describe, expect, it } from 'vitest';
import { readReadme } from '@/server/readme';

const read = (text: string) => readReadme(text, 'someone/thing');

describe('readReadme', () => {
  it('finds the title, first sentences, picture and live link', () => {
    const facts = read(`<!-- hidden --># 🚀 My **Tool**

[![build](https://img.shields.io/x.svg)](https://ci.example.com)
![Screenshot](./docs/a%20b.png)

Live demo: [try it](https://tool.example.com/app).

It turns [plain words](https://x.example) into \`code\`. It is fast &amp; small.

- a list`);
    expect(facts).toEqual({
      title: 'My Tool',
      about: 'It turns plain words into code. It is fast & small.',
      live: 'https://tool.example.com/app',
      picture: 'https://raw.githubusercontent.com/someone/thing/HEAD/docs/a%20b.png',
    });
  });
  it('skips badges, moving pictures and pictures from other sites', () => {
    expect(
      read('![a](https://img.shields.io/a.png) ![b](demo.gif) ![c](https://evil.example/c.png)').picture,
    ).toBe('');
    expect(read('<img width="3" src="https://github.com/someone/thing/blob/main/c.png">').picture).toBe(
      'https://raw.githubusercontent.com/someone/thing/main/c.png',
    );
  });
  it('does not take a video for a live app', () => {
    expect(read('Demo: https://www.youtube.com/watch?v=1').live).toBe('');
  });
  it('ignores code, tables and headings', () => {
    const facts = read(
      '```\n# not a title\n```\n\n| a | b |\n\n## Setup\nThis is the first real sentence of the page.',
    );
    expect(facts.title).toBe('');
    expect(facts.about).toBe('This is the first real sentence of the page.');
  });
  it('keeps whole sentences and stays short', () => {
    const facts = read(`${'This sentence is here to fill the line. '.repeat(20)}`);
    expect(facts.about.length).toBeLessThanOrEqual(190);
    expect(facts.about.endsWith('line.')).toBe(true);
  });
  it('is empty for an empty file', () => {
    expect(read('')).toEqual({ title: '', about: '', live: '', picture: '' });
  });
});
