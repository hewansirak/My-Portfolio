import type { MetadataRoute } from 'next';
import { siteUrl } from '@/server/address';
import { getSite } from '@/server/site';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const { posts } = await getSite();
  const pages = ['/', '/contact', ...(posts.length ? ['/blog'] : [])];
  return pages.map((path) => ({ url: new URL(path, siteUrl).href }));
}
