import type { Profile } from '@/lib/types'
import { Section } from './section'

export function About({ profile }: { profile: Profile }) {
  const paragraphs = (profile.about ?? '').split(/\n\s*\n/).filter((p) => p.trim())

  return (
    <Section id="about" label="About" title="A bit about me">
      <div className="grid gap-12 md:grid-cols-5">
        <div className="space-y-5 text-lg leading-relaxed text-zinc-400 md:col-span-3">
          {paragraphs.map((p, i) => (
            <p key={i}>{p}</p>
          ))}
        </div>
        {profile.skills && profile.skills.length > 0 && (
          <div className="md:col-span-2">
            <h3 className="font-mono text-xs uppercase tracking-[0.2em] text-zinc-400">Tools I work with</h3>
            <ul className="mt-5 flex flex-wrap gap-2">
              {profile.skills.map((s) => (
                <li
                  key={s}
                  className="rounded-full border border-white/10 bg-white/[0.03] px-3.5 py-1.5 text-sm text-zinc-300 transition hover:border-accent/40 hover:text-white"
                >
                  {s}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </Section>
  )
}
