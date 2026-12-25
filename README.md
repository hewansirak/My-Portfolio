# Hewan Sirak Getahun, portfolio

My portfolio: gold figures folded from paper, a page for my blog, and a private dashboard where I change everything without touching the code.

![The front page](src/app/opengraph-image.jpg)

Built with Next.js, TypeScript and plain WebGL. No database and no 3D library.

## What it does

- **Dashboard at `/admin`.** Projects, jobs, courses, community, skills, pictures and texts. Every save keeps the version before it, so any of the last 20 can come back.
- **Projects follow GitHub.** When a README gets a new title, first sentence, picture or live link, the site shows it within an hour. New repositories wait in the dashboard until they are added.
- **The blog follows Substack.** New posts show up by themselves, on pages of their own.
- **LinkedIn.** The dashboard reads the copy of your data that LinkedIn sends you, and suggests what is new. The file stays in the browser.

## Run it

You need Node 20.9 or newer.

```bash
npm install
cp .env.example .env.local   # then choose a password in .env.local
npm run dev
```

Open http://localhost:3000, and http://localhost:3000/admin for the dashboard. On your own computer, changes are kept in the folder `.data`, which Git ignores.

## Put it online, for free

1. Import this repository on [Vercel](https://vercel.com/new).
2. Under Settings, Environment Variables, add `ADMIN_PASSWORD` with at least 12 characters.
3. Under Storage, create a **private** Blob store and connect it to the project. The dashboard keeps texts and pictures there.
4. Redeploy once, so that the site knows both.

After that, changes from the dashboard show up right away and need no commit.

`GITHUB_TOKEN` is optional. GitHub sometimes refuses to list new repositories to visitors without one. A fine-grained token with no permissions is enough.

## Where things are

| Folder           | What is in it                                                              |
| ---------------- | -------------------------------------------------------------------------- |
| `src/app/(site)` | The public pages                                                           |
| `src/app/admin`  | The dashboard                                                              |
| `src/content`    | The shape of the content, the text the site starts with, the LinkedIn file |
| `src/server`     | Storage, sign-in, GitHub and Substack                                      |
| `src/scene`      | The gold: figures, light and shaders                                       |

```bash
npm run typecheck
npm run lint
npm test
npm run build
```

The fonts are Cormorant Upright, Instrument Sans, Noto Serif Ethiopic and Noto Serif SC, all under the SIL Open Font License.
