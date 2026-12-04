import type { Experience } from '@/lib/types'
import { yearPos } from './dates'

/** Roles plotted along the years, printed in dot density: solid for now, dithered for past. */
export function YearChart({ items }: { items: Experience[] }) {
  if (items.length === 0) return null
  const now = new Date()
  const first = Math.floor(Math.min(...items.map((i) => yearPos(i.startDate))))
  const last = Math.ceil(yearPos(undefined, now) + 0.01)
  const span = last - first
  const years = Array.from({ length: span + 1 }, (_, k) => first + k)
  const rows = [...items].sort((a, b) => yearPos(b.startDate) - yearPos(a.startDate))

  return (
    <figure className="avoid-break">
      <div aria-hidden className="grid grid-cols-[13ch_1fr] pr-[1.4ch] gap-x-3 gap-y-1.5 text-[0.78em]">
        {rows.map((r) => {
          const start = yearPos(r.startDate)
          const end = yearPos(r.endDate, now)
          const left = ((start - first) / span) * 100
          const width = Math.max(((end - start) / span) * 100, 1.2)
          return (
            <div key={r._id} className="contents">
              <span className="narrow truncate uppercase">{r.company}</span>
              <span className="relative h-3.5 self-center">
                <span
                  className={`absolute inset-y-0 ${r.endDate ? 'dither-50' : 'bg-ink'}`}
                  style={{ left: `${left}%`, width: `${width}%` }}
                />
              </span>
            </div>
          )
        })}
        <span />
        <span className="relative mt-1 h-5 border-t-[1.5px] border-ink">
          {years.map((y) => (
            <span
              key={y}
              className="absolute top-0 -translate-x-1/2 pt-1 tabular-nums before:absolute before:left-1/2 before:top-0 before:h-1.5 before:border-l-[1.5px] before:border-ink"
              style={{ left: `${((y - first) / span) * 100}%` }}
            >
              <span className={y === first || y === last || y % 2 === 1 ? '' : 'max-sm:invisible'}>
                {`'${String(y).slice(2)}`}
              </span>
            </span>
          ))}
        </span>
      </div>
      <figcaption className="mt-5 text-[0.8em] narrow text-ink">
        Solid is the current role; dotted bars are finished ones. Overlaps were part-time or contract work.
      </figcaption>
    </figure>
  )
}
