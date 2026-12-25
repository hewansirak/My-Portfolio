import { store } from '@/server/store';

const TYPES: Record<string, string> = { webp: 'image/webp', jpg: 'image/jpeg', png: 'image/png' };

/** Pictures that were added in the dashboard. A new picture always gets a new name, so they can be kept for good. */
export async function GET(_: Request, { params }: { params: Promise<{ name: string }> }) {
  const { name } = await params;
  const type = TYPES[/^[a-z\d]+\.(webp|jpg|png)$/.exec(name)?.[1] ?? ''];
  const picture = type ? await store.read(`media/${name}`) : null;
  if (!picture) return new Response('Not found', { status: 404 });
  return new Response(picture, {
    headers: {
      'Content-Type': type,
      'Cache-Control': 'public, max-age=31536000, immutable',
      'Content-Security-Policy': "default-src 'none'",
    },
  });
}
