import type { Metadata } from 'next';
import { OnPage } from '@/components/stage';
import { getSite } from '@/server/site';

export const metadata: Metadata = { title: 'Contact' };

export default async function Contact() {
  const { about } = await getSite();
  return (
    <main className="hello" id="content">
      <OnPage is="contact" />
      <section className="scene end">
        <div className="words">
          <h1 className="gilt">{about.contactTitle || 'Contact'}</h1>
          {about.email && (
            <p>
              <a className="mail" href={`mailto:${about.email}`}>
                {about.email}
              </a>
            </p>
          )}
          <p className="go">
            {about.links.map(({ id, label, url }) => (
              <a key={id} href={url} rel="me">
                {label}
              </a>
            ))}
          </p>
          {about.contactNote && <p className="made">{about.contactNote}</p>}
        </div>
      </section>
    </main>
  );
}
