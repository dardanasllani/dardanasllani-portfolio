import { BasketCount } from './basket'
import { PaperToggle, PrintButton } from './controls'

const nav = [
  { href: '#items', label: 'Items' },
  { href: '#stack', label: 'Stack' },
  { href: '#total', label: 'Total' },
]

/** The printer slot the receipt feeds out of. Navigation sits on the terminal, not the paper. */
export function Slot({ email }: { email?: string }) {
  return (
    <header className="no-print sticky top-0 z-40 bg-ground-raised shadow-[0_6px_14px_rgb(0_0_0/0.35)]">
      <div className="frame grid h-16 grid-cols-[1fr_auto] items-center gap-4 lg:grid-cols-[minmax(0,680px)_1fr]">
        <div className="flex items-center justify-between gap-4">
          <a href="#top" className="text-[13px] text-on-ground hover:text-white">
            dardanasllani.com
          </a>
          <nav aria-label="Receipt sections" className="hidden sm:block">
            <ul className="flex gap-1">
              {nav.map((n) => (
                <li key={n.href}>
                  <a href={n.href} className="rounded-[4px] px-2.5 py-2 text-[13px] text-on-ground-dim hover:bg-key hover:text-white">
                    {n.label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        </div>
        <div className="flex items-center justify-end gap-2">
          <PaperToggle />
          <div className="hidden lg:block">
            <PrintButton />
          </div>
          {email && (
            <a
              href={`mailto:${email}`}
              data-primary-action
              className="inline-flex h-10 items-center rounded-[5px] border border-transparent bg-[var(--paper)] px-4 text-[13px] font-bold text-ink shadow-[0_3px_8px_rgb(0_0_0/0.35)] transition-transform active:translate-y-[2px] active:border-ink"
            >
              Email<span className="hidden lg:inline">&nbsp;Dardan</span>
              <BasketCount />
            </a>
          )}
        </div>
      </div>
      {/* the slit */}
      <div className="frame pointer-events-none absolute inset-x-0 bottom-0 grid lg:grid-cols-[minmax(0,680px)_1fr]" aria-hidden>
        <div className="-mx-3 h-[7px] rounded-t-[3px] bg-[#0b0c0d] sm:-mx-4" />
      </div>
    </header>
  )
}
