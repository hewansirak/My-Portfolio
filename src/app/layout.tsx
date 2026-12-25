import type { Metadata, Viewport } from 'next';
import localFont from 'next/font/local';
import { siteUrl } from '@/server/address';
import { getSite } from '@/server/site';
import './globals.css';

const serif = localFont({
  src: '../fonts/cormorant-upright.woff2',
  variable: '--font-serif',
  weight: '500 600',
  fallback: ['Georgia', 'serif'],
});
const sans = localFont({
  src: '../fonts/instrument-sans.woff2',
  variable: '--font-sans',
  weight: '400 600',
  fallback: ['system-ui', 'sans-serif'],
});

// only fetched when the name is shown in these scripts
const ethiopic = localFont({
  src: '../fonts/noto-serif-ethiopic.woff2',
  variable: '--font-ethiopic',
  weight: '600',
  preload: false,
  adjustFontFallback: false,
});
/** Holds the characters names like this are written with. Others come from the visitor's device. */
const chinese = localFont({
  src: '../fonts/noto-serif-sc-names.woff2',
  variable: '--font-chinese',
  weight: '600',
  preload: false,
  adjustFontFallback: false,
});

export async function generateMetadata(): Promise<Metadata> {
  const { about } = await getSite();
  const name = `${about.name} ${about.lastName}`.trim();
  return {
    metadataBase: siteUrl,
    // the same pages also open on the vercel.app address, so searches are told which one counts
    alternates: { canonical: './' },
    title: { default: name, template: `%s, ${name}` },
    description: about.bio,
    openGraph: { type: 'website', siteName: name },
    twitter: { card: 'summary_large_image' },
  };
}
export const viewport: Viewport = { themeColor: '#1c1008' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      className={[serif, sans, ethiopic, chinese].map((font) => font.variable).join(' ')}
      data-scroll-behavior="smooth"
    >
      <body>{children}</body>
    </html>
  );
}
