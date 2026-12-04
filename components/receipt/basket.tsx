'use client'

import { useEffect, useSyncExternalStore } from 'react'
import { Leader } from './parts'

/*
 * The reading basket. Every part of the receipt marked with data-scan is an
 * item. Read one for a couple of seconds and it scans into the basket on the
 * stub; any email link becomes the checkout and carries the basket in the draft.
 * Nothing leaves the visitor's browser except the email they choose to send.
 */

type Line = { id: string; label: string; seconds: number }
type State = { lines: Line[]; total: number; key: string; checkouts: number }

const initial: State = { lines: [], total: 0, key: '', checkouts: 0 }
let state = initial
const listeners = new Set<() => void>()

function set(next: Partial<State>) {
  state = { ...state, ...next }
  listeners.forEach((l) => l())
}

function useBasket() {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    () => state,
    () => initial,
  )
}

const SCAN_AFTER = 2 // seconds of reading before an item scans in
const SHOWN = 4 // lines visible on the stub; older ones fold into a count

export function clock(s: number) {
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

function orderKey() {
  try {
    const saved = sessionStorage.getItem('order-key')
    if (saved) return saved
  } catch {}
  const bytes = crypto.getRandomValues(new Uint8Array(4))
  const key = 'DA-' + Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('').toUpperCase()
  try {
    sessionStorage.setItem('order-key', key)
  } catch {}
  return key
}

function draft(email: string) {
  const { lines, total, key } = state
  const subject = 'Hiring enquiry via dardanasllani.com'
  if (!lines.length) return `mailto:${email}?subject=${encodeURIComponent(subject)}`
  const body = [
    'Hi Dardan,',
    '',
    '',
    '',
    '--',
    `Read on your receipt: ${lines.map((l) => `${l.label} (${clock(l.seconds)})`).join(', ')}`,
    `Time at the counter: ${clock(total)}`,
    `Order ref: ${key}`,
  ].join('\r\n')
  return `mailto:${email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`
}

/** Watches what the visitor reads and turns email links into the checkout. Renders nothing. */
export function Scanner() {
  useEffect(() => {
    set({ key: orderKey() })

    const still = matchMedia('(prefers-reduced-motion: reduce)')
    const targets = Array.from(document.querySelectorAll<HTMLElement>('[data-scan]'))
    const inView = new Set<HTMLElement>()
    const dwell = new Map<HTMLElement, number>()
    const scanned = new Map<HTMLElement, Line>()

    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          const el = e.target as HTMLElement
          // Counts as being read when half of it shows, or it fills half the screen.
          const reading = e.isIntersecting && (e.intersectionRatio >= 0.5 || e.intersectionRect.height >= innerHeight * 0.45)
          if (reading) inView.add(el)
          else inView.delete(el)
        }
      },
      { threshold: [0, 0.25, 0.5, 0.75, 1] },
    )
    targets.forEach((t) => io.observe(t))

    const tick = setInterval(() => {
      if (document.hidden) return
      let lines = state.lines
      for (const el of inView) {
        const seconds = (dwell.get(el) ?? 0) + 1
        dwell.set(el, seconds)
        const line = scanned.get(el)
        if (line) {
          const next = { ...line, seconds }
          scanned.set(el, next)
          lines = lines.map((l) => (l.id === next.id ? next : l))
        } else if (seconds >= SCAN_AFTER) {
          const fresh = { id: el.dataset.scan!, label: el.dataset.scanLabel || el.dataset.scan!, seconds }
          scanned.set(el, fresh)
          lines = [...lines, fresh]
          if (!still.matches) {
            el.classList.remove('is-scanning')
            void el.offsetWidth
            el.classList.add('is-scanning')
            setTimeout(() => el.classList.remove('is-scanning'), 1800)
          }
        }
      }
      set({ lines, total: state.total + 1 })
    }, 1000)

    // Any email link is the checkout: it leaves with the basket in the draft.
    function checkout(ev: MouseEvent) {
      const link = (ev.target as Element | null)?.closest?.('a[href^="mailto:"]') as HTMLAnchorElement | null
      if (!link) return
      const email = (link.dataset.mailto ||= link.getAttribute('href')!.slice(7).split('?')[0])
      link.href = draft(email)
      set({ checkouts: state.checkouts + 1 })
    }
    document.addEventListener('click', checkout, true)

    return () => {
      io.disconnect()
      clearInterval(tick)
      document.removeEventListener('click', checkout, true)
    }
  }, [])

  return null
}

/** The basket, printed on the stub. */
export function Basket() {
  const { lines, total, key, checkouts } = useBasket()
  const hidden = Math.max(0, lines.length - SHOWN)

  return (
    <section aria-labelledby="basket-title" className="mt-5 border-t-[1.5px] border-dashed border-ink pt-4 text-[13px] leading-[1.5]">
      <h3 id="basket-title" className="wide font-bold uppercase tracking-[0.06em]">
        Your basket
      </h3>
      {lines.length === 0 ? (
        <p className="mt-1">Keep reading. Each part you read scans in here and goes along with your email.</p>
      ) : (
        <ol className="mt-1 uppercase" aria-label={`${lines.length} items read`}>
          {hidden > 0 && (
            <li className="narrow">
              + {hidden} earlier {hidden === 1 ? 'item' : 'items'}
            </li>
          )}
          {lines.slice(-SHOWN).map((l) => (
            <li key={l.id} className="basket-line">
              <Leader label={l.label} value={clock(l.seconds)} />
            </li>
          ))}
        </ol>
      )}
      <div className="mt-2 border-t-[1.5px] border-ink pt-1 uppercase">
        <Leader label="Time at the counter" value={clock(total)} />
      </div>
      {key && (
        <p className="mt-1 text-[0.88em] uppercase tracking-[0.06em] narrow">
          Idempotency key <span className="tabular-nums">{key}</span>
        </p>
      )}
      <p aria-live="polite" className="text-[0.88em] font-bold uppercase tracking-[0.06em] text-red empty:hidden">
        {checkouts > 1 ? 'Same key, same order. Not charged twice.' : ''}
      </p>
    </section>
  )
}

/** Item count on the terminal's Email key. */
export function BasketCount() {
  const { lines } = useBasket()
  if (!lines.length) return null
  return (
    <span aria-hidden className="ml-2 tabular-nums">
      · {lines.length}
    </span>
  )
}
