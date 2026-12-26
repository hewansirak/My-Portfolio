# Hewan Sirak Getahun, portfolio

My portfolio: gold figures folded from paper and a page for my blog.

![The front page](src/app/opengraph-image.jpg)

Built with Next.js, TypeScript and plain WebGL. No database and no 3D library.

## What it does

- **Projects follow GitHub.** When a README gets a new title, first sentence, picture or live link, the site shows it within an hour.
- **The blog follows Substack.** New posts show up by themselves, on pages of their own.

## Run it

You need Node 20.9 or newer.

```bash
npm install
npm run dev
```

Open http://localhost:3000.

## Put it online, for free

Import this repository on [Vercel](https://vercel.com/new). Every push to `master` goes live.

The texts are in `src/content/default.ts`.

`GITHUB_TOKEN` is optional. GitHub sometimes refuses to list new repositories to visitors without one. A fine-grained token with no permissions is enough.

## Where things are

| Folder           | What is in it                                                              |
| ---------------- | -------------------------------------------------------------------------- |
| `src/app/(site)` | The public pages                                                           |
| `src/dashboard`  | An editing page that is switched off: it has no address on the site        |
| `src/content`    | The shape of the content, the text the site starts with, the LinkedIn file |
| `src/server`     | GitHub, Substack and storage                                               |
| `src/scene`      | The gold: figures, light and shaders                                       |

```bash
npm run typecheck
npm run lint
npm test
npm run build
```

The fonts are Cormorant Upright, Instrument Sans, Noto Serif Ethiopic and Noto Serif SC, all under the SIL Open Font License.
