/** Small printed parts shared across the receipt. */

export function Rule({ kind = 'dash' }: { kind?: 'dash' | 'double' | 'dots' }) {
  if (kind === 'double') return <hr className="my-5 h-[5px] border-0 border-y-[1.5px] border-ink" />
  if (kind === 'dots') return <hr className="my-5 h-[3px] border-0 dither-50" />
  return <hr className="my-5 border-0 border-t-[1.5px] border-dashed border-ink" />
}

/** A heading printed in reverse: paper-coloured type on a solid band of heat. */
export function Band({ id, children }: { id?: string; children: React.ReactNode }) {
  return (
    <h2
      id={id}
      className="wide mt-10 mb-5 bg-ink px-3 py-1.5 text-[0.95em] font-bold uppercase tracking-[0.08em] text-[var(--paper)] print:bg-transparent print:px-0 print:text-black print:border-b print:border-black print:break-after-avoid"
    >
      {children}
    </h2>
  )
}

/** Label ...... value, the way a till lines up a price. */
export function Leader({
  label,
  value,
  className = '',
}: {
  label: React.ReactNode
  value: React.ReactNode
  className?: string
}) {
  return (
    <div className={`flex items-baseline gap-2 ${className}`}>
      <span className="min-w-0">{label}</span>
      <span aria-hidden className="mb-[0.3em] min-w-4 flex-1 border-b-[1.5px] border-dotted border-ink" />
      <span className="shrink-0 whitespace-nowrap text-right tabular-nums">{value}</span>
    </div>
  )
}

export function ArrowOut({ className = 'size-[0.85em]' }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="square" className={className} aria-hidden>
      <path d="M4.5 11.5 11 5M5.5 4.5H11.5V10.5" />
    </svg>
  )
}
