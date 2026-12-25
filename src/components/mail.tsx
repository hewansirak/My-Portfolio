'use client';

import { useState } from 'react';

/** Opens the visitor's mail app. Many computers have none, so a click also copies the address and offers Gmail. */
export function Mail({ email }: { email: string }) {
  const [clicked, setClicked] = useState<'copied' | 'not copied'>();
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(email);
      setClicked('copied');
    } catch {
      setClicked('not copied');
    }
  };
  return (
    <div>
      <a className="mail" href={`mailto:${email}`} onClick={copy}>
        {email}
      </a>
      <p className="mailed" role="status">
        {clicked && (
          <>
            {clicked === 'copied' && 'Address copied. '}
            <a
              href={`https://mail.google.com/mail/?view=cm&to=${encodeURIComponent(email)}`}
              target="_blank"
              rel="noreferrer"
            >
              Write in Gmail
            </a>
          </>
        )}
      </p>
    </div>
  );
}
