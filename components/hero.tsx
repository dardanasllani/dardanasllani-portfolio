import Image from 'next/image'
import type { Profile } from '@/lib/types'
import { urlFor } from '@/sanity/image'
import { ArrowDown, SocialIcon } from './icons'

export function Hero({ profile, hasWork }: { profile: Profile; hasWork: boolean }) {
  const avatar = profile.avatar?.asset ? urlFor(profile.avatar).width(240).height(240).url() : null

  return (
    <section id="top" className="relative overflow-hidden">
      <div className="bg-grid pointer-events-none absolute inset-0" aria-hidden />
      <div
        className="pointer-events-none absolute -top-40 left-1/2 h-[520px] w-[820px] -translate-x-1/2 rounded-full bg-gradient-to-tr from-violet-600/25 via-fuchsia-500/10 to-cyan-400/20 blur-3xl"
        aria-hidden
      />

      <div className="relative mx-auto flex min-h-[92dvh] max-w-5xl flex-col justify-center px-6 pt-28 pb-20">
        <div className="animate-in flex flex-wrap items-center gap-4">
          {avatar && (
            <Image
              src={avatar}
              alt={profile.name}
              width={56}
              height={56}
              priority
              className="size-14 rounded-full border border-white/10 object-cover"
            />
          )}
          {profile.available && (
            <span className="inline-flex items-center gap-2 rounded-full border border-emerald-400/20 bg-emerald-400/10 px-3 py-1 text-xs font-medium text-emerald-300">
              <span className="relative flex size-2" aria-hidden>
                <span className="absolute inline-flex size-full motion-safe:animate-ping rounded-full bg-emerald-400 opacity-60" />
                <span className="relative inline-flex size-2 rounded-full bg-emerald-400" />
              </span>
              {profile.availabilityText || 'Available for work'}
            </span>
          )}
        </div>

        <p className="animate-in mt-8 font-mono text-sm text-zinc-400 [animation-delay:80ms]">
          Hi, I&apos;m {profile.name}
          {profile.role && <span className="text-zinc-400"> · </span>}
          {profile.role}
          {profile.location && <span className="text-zinc-400"> · {profile.location}</span>}
        </p>

        <h1 className="animate-in text-gradient mt-4 max-w-4xl text-4xl font-semibold leading-[1.05] tracking-tight [animation-delay:160ms] sm:text-6xl md:text-7xl">
          {profile.headline || profile.name}
        </h1>

        {profile.intro && (
          <p className="animate-in mt-6 max-w-2xl text-lg leading-relaxed text-zinc-400 [animation-delay:240ms]">
            {profile.intro}
          </p>
        )}

        <div className="animate-in mt-10 flex flex-wrap items-center gap-3 [animation-delay:320ms]">
          <a
            href={hasWork ? '#work' : '#about'}
            className="inline-flex items-center gap-2 rounded-full bg-white px-5 py-3 text-sm font-medium text-zinc-950 transition hover:bg-zinc-200"
          >
            {hasWork ? 'See my work' : 'More about me'}
            <ArrowDown />
          </a>
          <a
            href="#contact"
            className="inline-flex items-center gap-2 rounded-full border border-white/15 px-5 py-3 text-sm font-medium text-white transition hover:border-white/30 hover:bg-white/5"
          >
            Get in touch
          </a>
          <div className="ml-1 flex items-center gap-1">
            {profile.socials?.map((s) => (
              <a
                key={s.url}
                href={s.url}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`${s.label} (opens in a new tab)`}
                title={s.label}
                className="grid size-11 place-items-center rounded-full text-zinc-400 transition hover:bg-white/5 hover:text-white"
              >
                <SocialIcon url={s.url} label={s.label} className="size-5" />
              </a>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}
