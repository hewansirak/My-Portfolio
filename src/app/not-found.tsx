import Link from 'next/link';

export default function NotFound() {
  return (
    <main className="reading">
      <div className="calm">
        <article>
          <h1>This page does not exist.</h1>
          <p className="go">
            <Link href="/">Go to the front page</Link>
          </p>
        </article>
      </div>
    </main>
  );
}
