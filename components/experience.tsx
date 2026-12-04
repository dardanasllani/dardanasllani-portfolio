import type { Experience } from '@/lib/types'
import { ArrowUpRight } from './icons'
import { Section } from './section'

const fmt = new Intl.DateTimeFormat('en', { month: 'short', year: 'numeric', timeZone: 'UTC' })
const formatDate = (d?: string) => (d ? fmt.format(new Date(d)) : 'Present')

export function ExperienceList({ items }: { items: Experience[] }) {
  return (
    <Section id="experience" label="Experience" title="Where I've worked">
      <ol className="relative border-l border-white/10">
        {items.map((item) => (
          <li key={item._id} className="relative pb-12 pl-8 last:pb-0">
            <span className="absolute -left-[5px] top-2 size-2.5 rounded-full border border-accent/60 bg-zinc-950" />
            <p className="font-mono text-xs uppercase tracking-wider text-zinc-400">
              {formatDate(item.startDate)} — {formatDate(item.endDate)}
              {item.location && ` · ${item.location}`}
            </p>
            <h3 className="mt-2 text-lg font-semibold text-white">
              {item.role}{' '}
              <span className="text-zinc-400">at</span>{' '}
              {item.url ? (
                <a href={item.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-accent hover:underline">
                  {item.company}
                  <ArrowUpRight className="size-3.5" />
                </a>
              ) : (
                <span className="text-accent">{item.company}</span>
              )}
            </h3>
            {item.summary && <p className="mt-3 max-w-2xl leading-relaxed text-zinc-400">{item.summary}</p>}
          </li>
        ))}
      </ol>
    </Section>
  )
}
