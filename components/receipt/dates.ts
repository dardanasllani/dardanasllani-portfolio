const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC']

function parts(iso: string) {
  const [y, m] = iso.split('-').map(Number)
  return { y, m }
}

export function monthYear(iso?: string) {
  if (!iso) return 'NOW'
  const { y, m } = parts(iso)
  return `${MONTHS[m - 1]} ${y}`
}

/** Inclusive month count, the way LinkedIn counts a role (Jul 2022 – Oct 2026 = 4y 4m). */
export function months(start: string, end?: string, now = new Date()) {
  const a = parts(start)
  const b = end ? parts(end) : { y: now.getUTCFullYear(), m: now.getUTCMonth() + 1 }
  return Math.max(1, (b.y - a.y) * 12 + (b.m - a.m) + 1)
}

export function duration(total: number) {
  const y = Math.floor(total / 12)
  const m = total % 12
  if (y === 0) return `${m}M`
  return `${y}Y ${String(m).padStart(2, '0')}M`
}

/** Decimal year position of a date, for the chart. */
export function yearPos(iso?: string, now = new Date()) {
  if (!iso) return now.getUTCFullYear() + now.getUTCMonth() / 12
  const { y, m } = parts(iso)
  return y + (m - 1) / 12
}
