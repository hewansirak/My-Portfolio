'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

export type NavLink = { href: string; label: string; wide?: boolean };

export function Header({ name, lastName, links }: { name: string; lastName: string; links: NavLink[] }) {
  const path = usePathname();
  return (
    <header className="top">
      <p className="who">
        <Link href="/">
          {name}
          {lastName && <span className="rest">&nbsp;{lastName}</span>}
        </Link>
      </p>
      <nav aria-label="Parts of the site">
        {links.map(({ href, label, wide }) => (
          <Link
            key={href}
            href={href}
            className={wide ? 'wide' : undefined}
            aria-current={path === href ? 'page' : path.startsWith(`${href}/`) ? 'true' : undefined}
          >
            {label}
          </Link>
        ))}
      </nav>
    </header>
  );
}
