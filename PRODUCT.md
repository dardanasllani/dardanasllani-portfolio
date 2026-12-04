# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Hiring managers, recruiters and engineering leads looking for a senior backend / payments engineer. They arrive from a LinkedIn profile, a CV link or a job application, skim for a minute, and decide whether to reach out.

## Product Purpose

Personal portfolio of Dardan Asllani, Senior Full-Stack Software Engineer in Prishtina, Kosovo, at dardanasllani.com. Success: a hiring manager understands within seconds that he owns payment and commerce systems end to end, and then emails him or opens his LinkedIn.

## Positioning

Most of his work is invisible by nature: payment lifecycles, webhooks, reconciliation, idempotency, catalog syncs, migrations. The site's claim is depth in the plumbing behind checkout and payouts (Stripe, Adyen, Shopify and WooCommerce integrations), owned from design through production support, not a gallery of screenshots.

## Operating Context

- Read on a laptop between other candidates' profiles, or on a phone from a LinkedIn message.
- Content is edited by Dardan in `lib/content.ts` and published by pushing to GitHub; there is no CMS.
- Hosted on Netlify (Next.js runtime plugin declared in `netlify.toml`); custom domain dardanasllani.com.

## Capabilities and Constraints

- Next.js 16 (App Router), React 19, plain CSS, three.js loaded lazily for the scanner; the page is fully static.
- Public contact: email asllanidardan@gmail.com and LinkedIn (linkedin.com/in/dardan-a-3669b6182). Never publish the phone number or home address from the LinkedIn export.
- Employment wording follows LinkedIn: Woosa (engaged via tre plus) as current since Oct 2026; Sogody Jul 2022 to Oct 2026.
- No downloadable CV on the site for now.
- Wording names platforms, not API objects or versions: "PHP", not "PHP 8.4"; "Stripe" and "Adyen", not "Stripe Connect" or "PaymentIntents". No Kubernetes, no GitHub link.

## Evidence on Hand

Source documents (not in the repo): CV `Dardan_Asllani_FullStack_Resume (2).pdf` and LinkedIn export `Profile.pdf`.

- Woosa (via tre plus), Senior Software Engineer, Oct 2026 to present, Netherlands: middleware platform on PHP 8.4, Symfony, PostgreSQL connecting WooCommerce/Shopify stores to marketplaces, supplier feeds and payment providers; Adyen for Platforms and Stripe Connect (account holders, balances, sweeps, rolling reserves, webhook-driven captures, refunds, chargebacks); supplier catalog imports over HTTP/FTP (upsert syncing, stale records, truncated-feed detection, rate limits); merchant payments dashboard in Nuxt/Vue/TS with embedded Adyen and Stripe components; PHPUnit, Behat.
- Sogody, Software Engineer, Jul 2022 to Oct 2026, Prishtina: Stripe payment and checkout flows (PaymentIntents, webhooks, refunds, connected accounts, transfers, reconciliation, failure handling, idempotency); multi-product cart and checkout architecture; Shopify to Laravel/Vue/PostgreSQL migrations; internal apps with Symfony, Nuxt, NestJS, Node.js, Ruby on Rails on Docker/Kubernetes.
- Golden Web (contract), Nov 2024 to Mar 2025, Tbilisi: CRO and A/B testing on Shopify, WooCommerce, Next.js; performance, accessibility, technical SEO, structured data.
- Klan Kosova, May 2022 to Jan 2023: one of Kosovo's highest-traffic media platforms; PHP, WordPress, MySQL, technical SEO.
- Tactica, Sep 2021 to Jul 2022: client websites and apps; PHP, WordPress, REST APIs, SEO.
- Vision Agency, 2019 to 2020: work-study internship; fully funded scholarship from Universum College, selected from about 800 applicants.
- Education: Universum College (Computer Software Engineering, 2019 to 2022); exchange semester at Óbuda University, Budapest (Feb to Jun 2021).
- Project: Mjekrra Store, custom Shopify store built end to end (May to Oct 2024).
- LinkedIn top skills: Stripe Connect, PHPUnit, Payment Gateways. Certifications: Introduction to Cybersecurity, Cybersecurity Essentials, Fundamental Math for Data Science, Developer Certificate.
- No portrait photo, testimonials, metrics or client logos supplied; do not invent any.

## Product Principles

- Show the depth of payment and commerce work through concrete, true specifics, never inflated claims or invented numbers.
- A hiring manager should reach "email him" or "open LinkedIn" from any point on the page.
- Content lives in the repo, so the site has no runtime dependencies that can take it down.

## Accessibility & Inclusion

WCAG 2.2 AA: keyboard reachable, visible focus, sufficient contrast, reduced-motion respected.
