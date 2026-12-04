import type { Profile } from '@/lib/types'
import { ArrowUpRight, MailIcon, SocialIcon } from './icons'

export function Contact({ profile }: { profile: Profile }) {
  const linkedin = profile.socials?.find((s) => s.url.includes('linkedin'))
  const primary = profile.email
    ? { href: `mailto:${profile.email}`, label: profile.email, icon: <MailIcon className="size-5" /> }
    : linkedin
      ? { href: linkedin.url, label: 'Message me on LinkedIn', icon: <SocialIcon url={linkedin.url} label="LinkedIn" className="size-5" /> }
      : null

  return (
    <section id="contact" className="reveal mx-auto max-w-5xl px-6 py-24 sm:py-32">
      <div className="relative overflow-hidden rounded-[2rem] border border-white/10 bg-gradient-to-br from-violet-500/15 via-zinc-950 to-cyan-400/10 px-8 py-16 text-center sm:px-16 sm:py-20">
        <div className="bg-grid pointer-events-none absolute inset-0 opacity-60" aria-hidden />
        <div className="relative">
          <p className="font-mono text-xs uppercase tracking-[0.2em] text-accent">Contact</p>
          <h2 className="mx-auto mt-4 max-w-2xl text-3xl font-semibold tracking-tight text-white sm:text-5xl">
            Have a project in mind? Let&apos;s build it together.
          </h2>
          <p className="mx-auto mt-5 max-w-xl text-zinc-400">
            I&apos;m always happy to talk about new ideas, freelance work or full-time roles.
          </p>
          {primary && (
            <a
              href={primary.href}
              target={primary.href.startsWith('mailto:') ? undefined : '_blank'}
              rel="noopener noreferrer"
              className="mt-10 inline-flex items-center gap-3 rounded-full bg-white px-6 py-3.5 font-medium text-zinc-950 transition hover:bg-zinc-200"
            >
              {primary.icon}
              {primary.label}
              <ArrowUpRight />
            </a>
          )}
        </div>
      </div>
    </section>
  )
}
