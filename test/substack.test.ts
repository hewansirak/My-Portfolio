import { afterEach, describe, expect, it, vi } from 'vitest';
import { feedAddress, loadBlog, readFeed } from '@/server/substack';

describe('feedAddress', () => {
  it.each([
    ['', ''],
    ['someone', 'https://someone.substack.com/feed'],
    ['someone.substack.com', 'https://someone.substack.com/feed'],
    ['https://someone.substack.com/p/a-post?x=1', 'https://someone.substack.com/feed'],
    ['https://substack.com/@someone', 'https://someone.substack.com/feed'],
    ['https://open.substack.com/pub/someone/p/a-post', 'https://someone.substack.com/feed'],
    ['blog.example.com', 'https://blog.example.com/feed'],
  ])('%s', (given, feed) => expect(feedAddress(given)).toBe(feed));

  it.each([
    'https://substack.com/home',
    'http://localhost:3000',
    'http://127.0.0.1',
    'http://[::1]/',
    'https://a.internal',
  ])('refuses %s', (given) => expect(() => feedAddress(given)).toThrow());
});

const feed = (items: string) => `<?xml version="1.0"?><rss><channel><title>x</title>${items}</channel></rss>`;

describe('readFeed', () => {
  it('reads a post and cleans its text', () => {
    const [post] = readFeed(
      feed(`<item><title><![CDATA[Trust & doubt]]></title><description><![CDATA[Why it <b>matters</b>]]></description>
        <link>https://someone.substack.com/p/trust-and-doubt</link><pubDate>Mon, 21 Dec 2026 10:00:00 GMT</pubDate>
        <content:encoded><![CDATA[<h1>One</h1><p onclick="x()">Text <a href="javascript:x()">bad</a></p><script>x()</script>
        <div class="subscription-widget"><p>Subscribe</p></div><img src="https://cdn.example.com/a.png" onerror="x()">
        <iframe src="https://evil.example"></iframe>]]></content:encoded></item>`),
    );
    expect(post).toMatchObject({ slug: 'trust-and-doubt', title: 'Trust & doubt', about: 'Why it matters' });
    expect(post.date).toBe('2026-12-21T10:00:00.000Z');
    expect(post.html).toContain('<h2>One</h2>');
    expect(post.html).toContain('src="https://cdn.example.com/a.png"');
    expect(post.html).not.toMatch(/script|onclick|onerror|javascript|iframe|Subscribe/);
  });
  it('handles one post, no posts and broken posts', () => {
    expect(readFeed(feed(''))).toEqual([]);
    expect(readFeed(feed('<item><title>No link</title></item>'))).toEqual([]);
  });
  it('leaves out the post Substack writes for every new publication', () => {
    const post = (slug: string, title: string) =>
      `<item><title>${title}</title><link>https://a.substack.com/p/${slug}</link><pubDate>Thu, 12 Dec 2024 19:51:07 GMT</pubDate></item>`;
    const posts = readFeed(feed(post('coming-soon', 'Coming soon') + post('mine', 'Mine')));
    expect(posts.map((p) => p.title)).toEqual(['Mine']);
  });
  it('takes the cover of a post, once', () => {
    const cdn = 'https://substackcdn.com/image/fetch/$s_!Ab-1!,';
    const file = 'https%3A%2F%2Fexample.com%2Fpublic%2Fimages%2Fcover-1';
    const post = (enclosure: string) =>
      readFeed(
        feed(`<item><title>Mine</title><link>https://a.substack.com/p/mine</link><pubDate>Thu, 12 Dec 2026 19:51:07 GMT</pubDate>
          <enclosure url="${enclosure}" length="0" type="image/jpeg"/><content:encoded><![CDATA[
          <figure><img src="${cdn}w_1456,c_limit/${file}_1536x1024.png"></figure><p>Text</p>
          <figure><img src="${cdn}w_1456,c_limit/other_900x600.png"></figure>]]></content:encoded></item>`),
      )[0];
    const mine = post(`${cdn}f_auto,q_auto:good/${file}_1536x1024.png`);
    expect(mine.cover).toBe(`${cdn}w_1200,c_limit,f_auto,q_auto:good/${file}_1536x1024.png`);
    expect(mine.html).not.toContain('cover-1');
    expect(mine.html).toContain('other_900x600.png');
    // the logo of the publication is not a cover
    expect(post(`${cdn}w_256,c_limit,f_auto/logo_144x144.png`).cover).toBe('');
    expect(post('javascript:x()').cover).toBe('');
  });
  it('refuses a page that is not a feed', () => {
    expect(() => readFeed('<html><body>Not found</body></html>')).toThrow('no list of posts');
  });
});

describe('loadBlog', () => {
  afterEach(() => vi.unstubAllGlobals());
  const item = (host: string, title: string, day: string) =>
    `<item><title>${title}</title><link>https://${host}.substack.com/p/${title}</link><pubDate>${day} Dec 2026 10:00:00 GMT</pubDate></item>`;
  const answer = (down: string[]) =>
    vi.stubGlobal('fetch', async (url: string) =>
      down.some((host) => url.includes(host))
        ? new Response('', { status: 500 })
        : new Response(
            url.includes('//one.') ? feed(item('one', 'old', '1')) : feed(item('two', 'new', '9')),
          ),
    );
  const titles = (blog: { posts: { title: string }[] }) => blog.posts.map((p) => p.title);

  it('puts two Substacks together, newest first', async () => {
    answer([]);
    expect(titles(await loadBlog('one.substack.com, two', null))).toEqual(['new', 'old']);
  });
  it('keeps going when one of them does not answer', async () => {
    answer([]);
    const before = await loadBlog('one two', null);
    answer(['two']);
    expect(titles(await loadBlog('one two', null))).toEqual(['old']);
    expect(titles(await loadBlog('one two', before))).toEqual(['new', 'old']);
    answer(['one', 'two']);
    await expect(loadBlog('one two', before)).rejects.toThrow('did not answer');
  });
});
