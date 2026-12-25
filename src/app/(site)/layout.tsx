import { Suspense } from 'react';
import { Header, type NavLink } from '@/components/header';
import { Stage } from '@/components/stage';
import { getSite } from '@/server/site';

// without JavaScript there is no light, so every part stands on paper and can be read
const plain = `.scene{background:#fdf4e3;color:#33200f}.scene.hero{flex-wrap:wrap;gap:32px}
.me{position:static;opacity:1;width:min(420px,90vw);height:auto}
.gilt,.scene h2{background:none;color:#33200f}.made{color:#6b4c2c}.top{position:static;color:#f8e8d0}`;

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const { about, look, favourites, more, jobs, skills, posts } = await getSite();
  const links: NavLink[] = [
    ...(favourites.length + more.length ? [{ href: '/#work', label: 'Work' }] : []),
    ...(jobs.length ? [{ href: '/#experience', label: 'Experience', wide: true }] : []),
    ...(skills.length ? [{ href: '/#skills', label: 'Skills', wide: true }] : []),
    ...(posts.length ? [{ href: '/blog', label: 'Blog' }] : []),
    { href: '/contact', label: 'Contact' },
  ];
  const portrait = look.portrait
    ? { src: look.portrait, round: true }
    : { src: '/images/hewan.webp', facing: '/images/hewan-light.webp' };
  return (
    <>
      <noscript>
        <style>{plain}</style>
      </noscript>
      <a className="skip" href="#content">
        Skip to the content
      </a>
      <Suspense>
        <Header name={about.name} lastName={about.lastName} links={links} />
      </Suspense>
      {children}
      <Stage portrait={portrait} look={look.front} figures={favourites.map((p) => p.figure)} />
    </>
  );
}
