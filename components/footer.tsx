import type { Profile } from '@/lib/types'
import { SocialIcon } from './icons'

export function Footer({ profile }: { profile: Profile }) {
  return (
    <footer className="border-t border-white/5">
      <div className="mx-auto flex max-w-5xl flex-col items-center justify-between gap-4 px-6 py-10 text-sm text-zinc-400 sm:flex-row">
        <p>
          © {new Date().getFullYear()} {profile.name}
        </p>
        <div className="flex items-center gap-1">
          {profile.socials?.map((s) => (
            <a
              key={s.url}
              href={s.url}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`${s.label} (opens in a new tab)`}
              className="grid size-9 place-items-center rounded-full transition hover:bg-white/5 hover:text-white"
            >
              <SocialIcon url={s.url} label={s.label} />
            </a>
          ))}
        </div>
      </div>
    </footer>
  )
}
