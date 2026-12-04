'use client'

import { useEffect, useState } from 'react'
import { ScanIcon } from '@/components/site/icons'
import { SCANNER_READY, SCANNER_STATE, SCANNER_TOGGLE, type ScannerStateDetail } from './events'

// Full scan: X-rays the whole page until pressed again (or Esc).
// Only shown once the scanner is running; without WebGL there is nothing to scan.
export function ScanToggle() {
  const [ready, setReady] = useState(false)
  const [on, setOn] = useState(false)

  useEffect(() => {
    const onReady = () => setReady(true)
    const onState = (e: Event) => setOn((e as CustomEvent<ScannerStateDetail>).detail.full)
    window.addEventListener(SCANNER_READY, onReady)
    window.addEventListener(SCANNER_STATE, onState)
    if (document.documentElement.classList.contains('gl')) setReady(true)
    return () => {
      window.removeEventListener(SCANNER_READY, onReady)
      window.removeEventListener(SCANNER_STATE, onState)
    }
  }, [])

  if (!ready) return null
  return (
    <button
      className="scan-toggle"
      type="button"
      aria-pressed={on}
      onClick={() => window.dispatchEvent(new CustomEvent(SCANNER_TOGGLE))}
    >
      <ScanIcon />
      <span>Full scan</span>
    </button>
  )
}
