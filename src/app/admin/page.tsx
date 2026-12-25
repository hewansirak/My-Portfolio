import { Suspense } from 'react';
import { isSignedIn, passwordState, SHORTEST } from '@/server/auth';
import { readContent, readHistory } from '@/server/content';
import { catchUp, loadSources } from '@/server/site';
import { canSave } from '@/server/store';
import css from './admin.module.css';
import { Dashboard } from './dashboard';
import { SignIn } from './sign-in';

function NoPassword() {
  return (
    <div className={css.door}>
      <h1>Choose a password first</h1>
      <p>
        {passwordState === 'short' ? 'Your ADMIN_PASSWORD is too short. ' : ''}The dashboard opens once the
        site has a password of at least {SHORTEST} characters.
      </p>
      <ol>
        <li>On Vercel, open your project, then Settings, then Environment Variables.</li>
        <li>
          Add one called <code>ADMIN_PASSWORD</code> with your password as its value.
        </li>
        <li>Open Deployments, and choose Redeploy on the newest one.</li>
      </ol>
      <p>
        On your own computer, put <code>ADMIN_PASSWORD=...</code> in a file called <code>.env.local</code>.
      </p>
    </div>
  );
}

async function Admin() {
  const signedIn = await isSignedIn();
  if (passwordState !== 'ready') return <NoPassword />;
  if (!signedIn) return <SignIn />;
  const [{ savedAt, content }, history] = await Promise.all([readContent(), readHistory()]);
  const { repos, readmes, blog } = await loadSources(content);
  // the texts as the site shows them now, with what was pushed to GitHub since the last save
  const shown = { ...content, projects: content.projects.map((p) => catchUp(p, readmes)) };
  return (
    <Dashboard
      content={shown}
      savedAt={savedAt}
      history={history}
      canSave={canSave}
      repos={repos.data}
      reposProblem={repos.problem}
      posts={(blog.data?.posts ?? []).map(({ slug, title, date }) => ({ slug, title, date }))}
      blogProblem={blog.problem}
    />
  );
}

export default function AdminPage() {
  return (
    <main className={css.page}>
      <Suspense fallback={<p className={css.door}>Opening the dashboard…</p>}>
        <Admin />
      </Suspense>
    </main>
  );
}
