import type { Portfolio } from './types'

/**
 * Shown when Sanity isn't connected or a field is empty in Sanity.
 * Once you fill in the Profile in /studio, those values win.
 */
export const fallback: Portfolio = {
  profile: {
    name: 'Dardan Asllani',
    role: 'Software Engineer',
    headline: 'I build reliable web products, from payment backends to polished frontends.',
    intro:
      'Full-stack engineer who enjoys turning messy, real-world problems into clean, dependable software.',
    about:
      'I work across the stack: designing APIs and data models, integrating third-party platforms, and shipping interfaces people actually enjoy using.\n\nI care about clear code, fast feedback loops and software that keeps working long after launch.',
    available: true,
    availabilityText: 'Open to new opportunities',
    socials: [
      { label: 'LinkedIn', url: 'https://www.linkedin.com/in/dardan-a-3669b6182/' },
      { label: 'GitHub', url: 'https://github.com/dardanasllani' },
    ],
    skills: [
      'TypeScript',
      'PHP',
      'Symfony',
      'Vue / Nuxt',
      'React / Next.js',
      'PostgreSQL',
      'REST APIs',
      'Stripe',
      'Adyen',
      'Shopify',
      'WooCommerce',
      'Docker',
    ],
  },
  projects: [],
  experience: [],
}
