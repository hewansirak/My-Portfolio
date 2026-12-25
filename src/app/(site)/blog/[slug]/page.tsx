import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { Cover, coverKinds } from '@/components/cover';
import { OnPage } from '@/components/stage';
import { getSite } from '@/server/site';

type Props = { params: Promise<{ slug: string }> };

async function find(params: Props['params']) {
  const [{ slug }, { posts }] = await Promise.all([params, getSite()]);
  const at = posts.findIndex((p) => p.slug === slug);
  if (at < 0) return null;
  return {
    post: posts[at],
    next: posts[at + 1] ?? posts[0],
    kind: coverKinds(posts.map((p) => p.title))[at],
  };
}

export async function generateStaticParams() {
  const { posts } = await getSite();
  // Next needs at least one address while there are no posts yet
  return posts.length ? posts.map(({ slug }) => ({ slug })) : [{ slug: 'no-posts-yet' }];
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const found = await find(params);
  if (!found) return { title: 'Blog' };
  const { title, about, url, cover } = found.post;
  // the original stays on Substack, and search engines are told so
  return {
    title,
    description: about,
    alternates: { canonical: url },
    openGraph: { type: 'article', title, ...(cover && { images: cover }) },
  };
}

async function Article({ params }: Props) {
  const found = await find(params);
  if (!found) notFound();
  const { post, next, kind } = found;
  const day = new Date(post.date).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });
  return (
    <article>
      <p className="back">
        <Link href="/blog">All posts</Link>
      </p>
      <h1>{post.title}</h1>
      {post.about && <p className="lead">{post.about}</p>}
      <Cover title={post.title} kind={kind} picture={post.cover} className="wide" />
      {/* cleaned in src/server/substack.ts */}
      <div className="text" dangerouslySetInnerHTML={{ __html: post.html }} />
      <p className="origin">
        <time dateTime={post.date}>{day}</time>
        <a href={post.url}>Read it on Substack</a>
      </p>
      {next.slug !== post.slug && (
        <p className="next">
          <span>Next post</span>
          <Link href={`/blog/${next.slug}`}>
            <b>{next.title}</b>
          </Link>
        </p>
      )}
    </article>
  );
}

export default function PostPage({ params }: Props) {
  return (
    <main className="reading" id="content">
      <OnPage is="other" />
      <div className="calm">
        <Suspense>
          <Article params={params} />
        </Suspense>
      </div>
    </main>
  );
}
