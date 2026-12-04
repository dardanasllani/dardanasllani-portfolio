import type { Portfolio } from './types'

/**
 * Everything the receipt prints. Source: Dardan's CV and LinkedIn profile.
 * Edit here and redeploy; experience is listed newest first.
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
    socials: [
      { label: 'LinkedIn', url: 'https://www.linkedin.com/in/dardan-a-3669b6182/' },
      { label: 'GitHub', url: 'https://github.com/dardanasllani' },
    ],
    stack: [
      { label: 'Payments', items: ['Stripe Connect', 'PaymentIntents', 'Adyen for Platforms', 'Webhooks', 'Reconciliation'] },
      { label: 'Backend', items: ['PHP 8.4', 'Symfony', 'Laravel', 'Node.js', 'NestJS', 'Ruby on Rails'] },
      { label: 'Frontend', items: ['Nuxt', 'Vue', 'React', 'Next.js', 'TypeScript', 'Tailwind CSS'] },
      { label: 'Data', items: ['PostgreSQL', 'MySQL'] },
      { label: 'Commerce', items: ['Shopify', 'Liquid', 'WooCommerce'] },
      { label: 'Ops & tests', items: ['Docker', 'Kubernetes', 'GitHub Actions', 'PHPUnit', 'Behat'] },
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
        'Middleware platform on PHP 8.4, Symfony and PostgreSQL',
        'Adyen for Platforms and Stripe Connect: account holders, balances, sweeps, rolling reserves',
        'Webhook-driven payment lifecycle: captures, refunds, chargebacks',
        'Supplier catalog imports over HTTP and FTP: upserts, stale records, truncated feeds, rate limits',
        'Merchant payments dashboard in Nuxt, Vue and TypeScript with embedded Adyen and Stripe components',
        'Background jobs, monitoring, PHPUnit and Behat tests',
      ],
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
        'Stripe payment and checkout flows: PaymentIntents, webhooks, refunds, connected accounts, transfers',
        'Reconciliation, failure handling and idempotency',
        'Multi-product cart and checkout: pricing, promotions, wallet payments, shipping, order creation',
        'Migrations from Shopify to Laravel and Vue on PostgreSQL',
        'Internal apps with Symfony, Nuxt, NestJS, Node.js and Rails on Docker and Kubernetes',
      ],
    },
    {
      _id: 'golden-web',
      company: 'Golden Web',
      via: 'contract',
      role: 'Software Engineer',
      location: 'Tbilisi, Georgia',
      startDate: '2024-11-01',
      endDate: '2025-03-01',
      summary: 'International e-commerce and web-platform projects.',
      highlights: [
        'Conversion work and A/B tests on Shopify, WooCommerce and Next.js',
        'Performance, accessibility, technical SEO and structured data',
        'React, Next.js and Node.js features; reviewed team implementations',
      ],
    },
    {
      _id: 'klan-kosova',
      company: 'Klan Kosova',
      role: 'Software Engineer & SEO Specialist',
      location: 'Prishtina',
      startDate: '2022-05-01',
      endDate: '2023-01-01',
      summary: "One of Kosovo's highest-traffic media platforms.",
      highlights: ['PHP, WordPress and MySQL features for a large public audience', 'Performance and technical SEO'],
    },
    {
      _id: 'tactica',
      company: 'Tactica',
      role: 'Software Engineer & SEO Specialist',
      location: 'Prishtina',
      startDate: '2021-09-01',
      endDate: '2022-07-01',
      summary: 'Websites and web apps for clients across industries.',
      highlights: ['PHP, JavaScript, WordPress, REST APIs and third-party integrations'],
    },
    {
      _id: 'vision-agency',
      company: 'Vision Agency',
      role: 'Software Engineer',
      location: 'Prishtina',
      startDate: '2019-09-01',
      endDate: '2020-12-01',
      summary: 'Work-study role alongside the Computer Science degree.',
      highlights: ['Responsive sites and apps in PHP, JavaScript and WordPress'],
    },
  ],
  projects: [
    {
      _id: 'mjekrra',
      title: 'Mjekrra Store',
      summary: 'Custom Shopify store, designed and built end to end: commerce features, responsive design, performance and technical SEO.',
      tags: ['Shopify', 'Liquid', 'JavaScript'],
      years: '2024',
    },
    {
      _id: 'sogody-internal',
      title: 'Internal apps at Sogody',
      summary: 'Deployed full-stack apps and backend services used inside the company: APIs, authentication, business logic.',
      tags: ['Node.js', 'NestJS', 'Nuxt', 'Symfony', 'Rails'],
      years: '2023 – 2026',
    },
  ],
}
