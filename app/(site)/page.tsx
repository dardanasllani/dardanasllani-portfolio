import type { Metadata } from 'next'
import { getPortfolio } from '@/lib/content'
import { Nav } from '@/components/nav'
import { Hero } from '@/components/hero'
import { About } from '@/components/about'
import { Work } from '@/components/work'
import { ExperienceList } from '@/components/experience'
import { Contact } from '@/components/contact'
import { Footer } from '@/components/footer'

export const revalidate = 60

export async function generateMetadata(): Promise<Metadata> {
  const { profile } = await getPortfolio()
  return {
    title: { absolute: [profile.name, profile.role].filter(Boolean).join(' — ') },
    description: profile.intro || profile.headline,
  }
}

export default async function HomePage() {
  const { profile, projects, experience } = await getPortfolio()

  const links = [
    { href: '#about', label: 'About' },
    ...(projects.length ? [{ href: '#work', label: 'Work' }] : []),
    ...(experience.length ? [{ href: '#experience', label: 'Experience' }] : []),
    { href: '#contact', label: 'Contact' },
  ]

  return (
    <>
      <Nav name={profile.name} links={links} />
      <main id="content">
        <Hero profile={profile} hasWork={projects.length > 0} />
        <About profile={profile} />
        {projects.length > 0 && <Work projects={projects} />}
        {experience.length > 0 && <ExperienceList items={experience} />}
        <Contact profile={profile} />
      </main>
      <Footer profile={profile} />
    </>
  )
}
