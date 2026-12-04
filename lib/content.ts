import type { Portfolio } from './types'

/**
 * Everything the site shows. Source: Dardan's CV and LinkedIn profile.
 * Edit here and redeploy; experience is listed newest first.
 * `inside` fields are the plain-words notes revealed under the scanner lens:
 * keep each one a restatement of that section's own facts.
 */
export const portfolio: Portfolio = {
  profile: {
    name: 'Dardan Asllani',
    role: 'Senior Software Engineer',
    focus: 'Payments & E-commerce',
    location: 'Prishtina, Kosovo',
    intro:
      'Full-stack engineer, 5+ years on production systems: backend-heavy applications, e-commerce and payments. I work mostly in PHP, Laravel, Vue and React on PostgreSQL and MySQL, with Symfony, Nuxt, NestJS and Node.js on recent projects.\n\nMost of my work sits around payment and checkout systems, commerce platform integrations and migrations, and the backend architecture behind them. I own complex systems on my own, from technical design through deployment, production support and long-term maintenance.',
    email: 'asllanidardan@gmail.com',
    cv: '/Dardan_Asllani_CV.pdf',
    socials: [
      { label: 'LinkedIn', url: 'https://www.linkedin.com/in/dardan-a-3669b6182/' },
    ],
    stack: [
      { label: 'Payments', items: ['Stripe', 'Adyen', 'Marketplace payouts', 'Webhooks', 'Reconciliation'] },
      { label: 'Backend', items: ['PHP', 'Symfony', 'Laravel', 'Node.js', 'NestJS'] },
      { label: 'Frontend', items: ['Vue', 'Nuxt', 'React', 'Next.js', 'TypeScript'] },
      { label: 'Data', items: ['PostgreSQL', 'MySQL'] },
      { label: 'E-commerce', items: ['Shopify', 'WooCommerce'] },
      { label: 'Delivery', items: ['Automated testing', 'Docker', 'CI/CD'] },
    ],
    education: [
      { school: 'Universum College', course: 'Computer Software Engineering', place: 'Lipjan', years: '2019 – 2022' },
      { school: 'Óbuda University', course: 'Computer Science exchange semester', place: 'Budapest', years: '2021' },
    ],
    notes: ['Fully funded scholarship from Universum College, selected from about 800 applicants'],
    certifications: [
      'Introduction to Cybersecurity',
      'Cybersecurity Essentials',
      'Fundamental Math for Data Science',
      'Developer Certificate',
    ],
    contactLine: 'Payments, checkout and commerce integrations, built and kept running. Write about a role or a project.',
    inside: {
      intro: 'Each system is owned end to end: designed, built and deployed, then supported and maintained in production.',
      stack: 'Six toolkits that work together: payments, backend, frontend, data, e-commerce and delivery.',
      education: 'A software engineering degree on a fully funded scholarship, with an exchange semester of computer science in Budapest.',
      contact: 'Email reaches Dardan directly. LinkedIn is the second way in.',
    },
  },
  experience: [
    {
      _id: 'woosa',
      company: 'Woosa',
      via: 'via tre plus',
      role: 'Senior Software Engineer',
      location: 'Netherlands',
      startDate: '2026-10-01',
      summary:
        'Plugins and integrations that connect WooCommerce and Shopify stores to marketplaces, dropshipping suppliers and payment providers.',
      highlights: [
        'Backend development on the middleware platform, built on PHP, Symfony and PostgreSQL',
        'Marketplace payments on Adyen and Stripe: merchant accounts, balances, payouts and reserves',
        'Webhook-driven payment lifecycle: captures, refunds and disputes',
        'Supplier catalog imports that survive partial feeds and stay within API rate limits',
        'Merchant payments dashboard in Nuxt, Vue and TypeScript',
        'Background jobs, monitoring and automated tests across the integrations',
      ],
      inside:
        'Payments arrive by webhook and are split into merchant balances, payouts and reserves. Supplier catalogs import in paced batches that cope with partial feeds, and background jobs keep it all running.',
    },
    {
      _id: 'sogody',
      company: 'Sogody',
      role: 'Software Engineer',
      location: 'Prishtina',
      startDate: '2022-07-01',
      endDate: '2026-10-01',
      summary: "Core engineer on the payment, checkout and commerce systems behind Sogody's production e-commerce products.",
      highlights: [
        'Stripe payments and checkout, including refunds, marketplace payouts and transfers',
        'Reconciliation, failure handling and idempotent payment processing',
        'Multi-product cart and checkout: pricing, promotions, wallet payments, shipping and order creation',
        'Migrations from Shopify to Laravel and Vue on PostgreSQL',
        'Internal applications and backend services with Symfony, Nuxt, NestJS and Node.js',
      ],
      inside:
        'Every payment is processed once, even when a request is retried, and reconciled afterwards. Items from many products merge into one cart, one checkout and one order.',
    },
    {
      _id: 'golden-web',
      company: 'Golden Web',
      via: 'contract',
      role: 'Software Engineer',
      location: 'Tbilisi, Georgia',
      startDate: '2024-11-01',
      endDate: '2025-03-01',
      summary: 'Full-stack work on international e-commerce and web-platform projects, alongside growth and business teams.',
      highlights: [
        'Conversion optimisation on Shopify, WooCommerce and Next.js, from hypothesis to A/B test to production',
        'Features owned from technical planning through testing and production rollout',
        'React, Next.js, TypeScript and Node.js features, plus reusable components for ongoing experiments',
        'Performance, accessibility, technical SEO and structured data',
        'Code review for the team and close work with marketing and business stakeholders',
      ],
      inside:
        'Ideas became A/B tests, and the versions that won went to production. Pages were tuned for speed, accessibility and search along the way.',
    },
    {
      _id: 'klan-kosova',
      company: 'Klan Kosova',
      role: 'Software Engineer & SEO Specialist',
      location: 'Prishtina',
      startDate: '2022-05-01',
      endDate: '2023-01-01',
      summary: "Engineering on one of Kosovo's highest-traffic media platforms.",
      highlights: [
        'Production features for a high-traffic news and media platform in PHP, JavaScript, MySQL and WordPress',
        'Performance and maintainability work across an established production codebase',
        'Technical SEO for crawlability, search visibility and content discovery',
        'Publishing and editorial needs turned into production software, with the editorial, SEO and business teams',
        'Debugging and maintenance for a platform serving a large public audience',
      ],
      inside:
        'Editorial needs turned into features on a news platform with a large public audience, kept fast, maintainable and easy for search engines to crawl.',
    },
    {
      _id: 'tactica',
      company: 'Tactica',
      role: 'Software Engineer & SEO Specialist',
      location: 'Prishtina',
      startDate: '2021-09-01',
      endDate: '2022-07-01',
      summary: 'Websites and web applications for clients across many industries.',
      highlights: [
        'Websites and web apps across client projects in PHP, JavaScript, MySQL and WordPress',
        'REST APIs and third-party service integrations',
        'Performance, accessibility, responsiveness and technical SEO',
        'Maintainable builds that kept up with changing client requirements, with designers, SEO specialists and project managers',
      ],
      inside:
        'Client sites connected to outside services through REST APIs, and built to keep up as requirements changed.',
    },
    {
      _id: 'vision-agency',
      company: 'Vision Agency',
      role: 'Software Engineer',
      location: 'Prishtina',
      startDate: '2019-09-01',
      endDate: '2020-12-01',
      summary: 'Work-study role on client projects alongside university studies.',
      highlights: [
        'Responsive websites and web apps in PHP, JavaScript, HTML, CSS, Bootstrap and WordPress',
        'Hands-on backend, mobile, networking and software testing work',
        'Client projects alongside senior developers, balanced with university studies',
      ],
      inside:
        'Responsive sites that fit every screen, built on client projects alongside senior developers while studying.',
    },
  ],
  projects: [
    {
      _id: 'mjekrra',
      title: 'Mjekrra Store',
      summary: 'Custom Shopify store, designed and built end to end: commerce features, responsive design, performance and technical SEO.',
      tags: ['Shopify', 'JavaScript'],
      years: '2024',
      inside: 'A Shopify store built end to end, from the shop features to how fast it loads and how well search engines read it.',
    },
    {
      _id: 'sogody-internal',
      title: 'Internal apps at Sogody',
      summary: 'Deployed full-stack apps and backend services used inside the company: APIs, authentication, business logic.',
      tags: ['Symfony', 'NestJS', 'Nuxt', 'Node.js'],
      years: '2023 – 2026',
      inside: 'Apps used inside the company, each with its own API, sign-in and the business rules behind it.',
    },
  ],
}
