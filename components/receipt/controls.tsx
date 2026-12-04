'use client'

import { useEffect, useState } from 'react'

const keyClass =
  'inline-flex h-10 items-center gap-2 rounded-[5px] border border-white/10 bg-key px-3.5 text-[13px] text-on-ground shadow-[0_3px_8px_rgb(0_0_0/0.35)] transition-transform duration-100 hover:text-white active:translate-y-[2px] active:border-white/30'

/** Swaps the paper stock: customer copy (white) or merchant copy (yellow). */
export function PaperToggle() {
  const [merchant, setMerchant] = useState(false)

  useEffect(() => {
    setMerchant(document.documentElement.dataset.copy === 'merchant')
  }, [])

  function toggle() {
    const next = !merchant
    setMerchant(next)
    if (next) document.documentElement.dataset.copy = 'merchant'
    else delete document.documentElement.dataset.copy
    try {
      localStorage.setItem('copy', next ? 'merchant' : 'customer')
    } catch {}
  }

  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={merchant}
      aria-label="Merchant copy"
      title="Merchant copy"
      className={`${keyClass} max-lg:w-10 max-lg:justify-center max-lg:px-0`}
    >
      <span
        aria-hidden
        className="size-4 rounded-[2px] border border-white/30 lg:size-3"
        style={{ background: merchant ? '#f2d86a' : '#eef1ee' }}
      />
      <span aria-hidden className="hidden lg:inline">
        Merchant copy
      </span>
    </button>
  )
}

export function PrintButton() {
  return (
    <button type="button" onClick={() => window.print()} className={keyClass}>
      Print as CV
    </button>
  )
}

/** The visitor's own date and time, like any receipt printed at the counter. */
export function PrintTime() {
  const [stamp, setStamp] = useState<string | null>(null)

  useEffect(() => {
    const d = new Date()
    const pad = (n: number) => String(n).padStart(2, '0')
    setStamp(`${pad(d.getDate())}.${pad(d.getMonth() + 1)}.${d.getFullYear()}  ${pad(d.getHours())}:${pad(d.getMinutes())}`)
  }, [])

  return <span className="tabular-nums">{stamp ?? 'ON VISIT'}</span>
}

export function CopyEmail({ email }: { email: string }) {
  const [copied, setCopied] = useState(false)

  async function copy() {
    try {
      await navigator.clipboard.writeText(email)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      window.location.href = `mailto:${email}`
    }
  }

  return (
    <button
      type="button"
      onClick={copy}
      className="no-print text-[0.85em] font-bold uppercase tracking-[0.08em] underline decoration-[1.5px] hover:text-red"
    >
      <span aria-live="polite">{copied ? 'Copied' : 'Copy address'}</span>
    </button>
  )
}
