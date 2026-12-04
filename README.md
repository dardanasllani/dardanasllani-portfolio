# dardanasllani.com

Personal portfolio. Next.js (App Router) + Tailwind, content from Sanity, hosted on Netlify.

## Local development

```bash
npm install
cp .env.example .env.local   # fill in the Sanity project ID
npm run dev                  # http://localhost:3000, Studio at /studio
```

Without the Sanity env vars the site still builds and shows the fallback content from `lib/fallback.ts`.

## Content (Sanity)

Edit content at `/studio`: **Profile** (name, headline, about, skills, socials), **Projects** and **Experience**.
Published changes show on the live site within about a minute (pages revalidate every 60 seconds).

One-time Sanity setup (sanity.io/manage → your project → API → CORS origins): add
`http://localhost:3000` and `https://dardanasllani.com`, both with **Allow credentials** on.

## Deploy (Netlify)

`netlify.toml` holds the build settings. The Netlify site must be linked to this GitHub repo
(Site configuration → Build & deploy → Continuous deployment), with these environment variables:

- `NEXT_PUBLIC_SANITY_PROJECT_ID`
- `NEXT_PUBLIC_SANITY_DATASET` (usually `production`)
