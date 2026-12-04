# dardanasllani.com

Personal portfolio. Next.js (App Router) + three.js, hosted on Netlify. The page is a
static CV with a scanner lens that X-rays the machinery behind each section; see `DESIGN.md` for
the design system. Content lives in `lib/content.ts`.

## Local development

```bash
npm install
npm run dev     # http://localhost:3000
```

## Content

All content lives in `lib/content.ts` (profile, experience, projects, stack, education).
Edit it, commit and push; Netlify rebuilds the site.

The downloadable CV (`public/Dardan_Asllani_CV.pdf`) is built from `cv/cv.html`. Edit that file, then run `sh cv/build.sh` (needs Google Chrome).

## Deploy (Netlify)

`netlify.toml` holds the build settings and declares the Next.js runtime plugin. The Netlify site
is linked to this GitHub repo and needs no environment variables.
