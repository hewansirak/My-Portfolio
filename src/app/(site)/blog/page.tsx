import type { Metadata } from 'next';
import Link from 'next/link';
import { Cover, coverKinds } from '@/components/cover';
import { OnPage } from '@/components/stage';
import { getSite } from '@/server/site';

export const metadata: Metadata = { title: 'Blog' };

export default async function Blog() {
  const { posts } = await getSite();
  const kinds = coverKinds(posts.map((p) => p.title));
  return (
    <main className="library" id="content">
      <OnPage is="other" />
      <div className="calm">
        <section>
          <h1>Blog</h1>
          {posts.length ? (
            <ul className="posts">
              {posts.map(({ slug, title, about, cover }, i) => (
                <li key={slug}>
                  <Link href={`/blog/${slug}`}>
                    <Cover title={title} kind={kinds[i]} picture={cover} />
                    <span className="body">
                      <b>{title}</b>
                      <span>{about}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="note">The first post is on its way.</p>
          )}
        </section>
      </div>
    </main>
  );
}
