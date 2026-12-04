# dardanasllani.com

Personal portfolio. Next.js (App Router) + Tailwind, hosted on Netlify. The page is a static
thermal receipt; see `DESIGN.md` for the design system.

## Local development

```bash
npm install
npm run dev     # http://localhost:3000
```

## Content

All content lives in `lib/content.ts` (profile, experience, projects, stack, education).
Edit it, commit and push; Netlify rebuilds the site.

## Deploy (Netlify)

`netlify.toml` holds the build settings and declares the Next.js runtime plugin. The Netlify site
is linked to this GitHub repo and needs no environment variables.
