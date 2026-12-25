import { strToU8, zipSync } from 'fflate';
import { describe, expect, it } from 'vitest';
import { defaultContent } from '@/content/default';
import { compare, readLinkedIn, readMonth, readTable } from '@/content/linkedin';

describe('readTable', () => {
  it('reads quotes, commas, new lines and notes above the table', () => {
    const rows = readTable(
      '\uFEFFNotes:\r\n"Some, note"\r\n\r\nName,Url\r\n"A ""big"" one, really\nlong",x\r\n',
    );
    expect(rows).toEqual([{ name: 'A "big" one, really\nlong', url: 'x' }]);
  });
});

it('reads months', () => {
  expect(readMonth('Jan 2026')).toBe('2026-01');
  expect(readMonth('2026')).toBe('2026');
  expect(readMonth('')).toBe('');
});

describe('LinkedIn', () => {
  const zip = zipSync({
    'data/Positions.csv': strToU8(
      `Company Name,Title,Description,Location,Started On,Finished On
iCog Labs,AI Engineer,,,Mar 2025,Aug 2025
Amplitude Ventures AS,"Full Stack Engineer, AI Agents",,,Aug 2025,Mar 2026
New Place,Researcher,Reads policy,,Nov 2026,`,
    ),
    'Certifications.csv': strToU8(
      `Name,Url,Authority,Started On,Finished On,License Number
Internet Diplomacy,https://certs.example.com/1,ICANN,Aug 2026,,
AI Policy,https://certs.example.com/2,Some School,Sep 2026,,`,
    ),
    'Skills.csv': strToU8('Name\nPython\nPolicy Analysis'),
    'Education.csv': strToU8(
      'School Name,Start Date,End Date,Notes,Degree Name,Activities\nBITS College,2022,2027,,BSc,',
    ),
    'messages.csv': strToU8('Name\nprivate'),
  });
  const file = new File([zip as BlobPart], 'export.zip');

  it('opens only the files it needs', async () => {
    expect(Object.keys(await readLinkedIn([file])).sort()).toEqual([
      'certifications',
      'education',
      'positions',
      'skills',
    ]);
    await expect(readLinkedIn([new File(['x'], 'photo.csv')])).rejects.toThrow('Choose the zip');
  });

  it('suggests changes and applies only the chosen ones', async () => {
    const found = compare(await readLinkedIn([file]), defaultContent);
    expect(found.map((s) => s.label)).toEqual([
      'AI Engineer, iCog Labs',
      'Researcher, New Place',
      'Internet Diplomacy',
      'AI Policy, Some School',
      '1 skill that is not on the site',
    ]);
    expect(found[0].note).toBe('Your site says February to August 2025. LinkedIn says March to August 2025');
    const next = found.reduce((c, s) => s.apply(c), defaultContent);
    expect(next.jobs[0]).toMatchObject({ title: 'Researcher', now: true, about: 'Reads policy' });
    expect(next.jobs.find((j) => j.id === 'icog')?.from).toBe('2025-03');
    expect(next.courses[1]).toMatchObject({ title: 'AI Policy', from: '2026-09' });
    expect(next.courses.find((c) => c.id === 'icann-diplomacy')?.url).toBe('https://certs.example.com/1');
    expect(next.skills.at(-1)?.items).toBe('Policy Analysis');
    expect(defaultContent.jobs).toHaveLength(9);
  });
});
