'use client';

import { useActionState } from 'react';
import { signIn } from './actions';
import css from './admin.module.css';

export function SignIn() {
  const [problem, act, busy] = useActionState(signIn, '');
  return (
    <form action={act} className={css.door}>
      <h1>Dashboard</h1>
      <label className={css.field}>
        <span>Password</span>
        <input type="password" name="password" autoComplete="current-password" required autoFocus />
      </label>
      {problem && <p role="alert">{problem}</p>}
      <button className={css.main} disabled={busy}>
        {busy ? 'Checking…' : 'Sign in'}
      </button>
    </form>
  );
}
