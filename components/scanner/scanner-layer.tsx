'use client'

import { useEffect, useRef } from 'react'
import type { StackGroup } from '@/lib/types'

// Fixed chrome around the page (header state, conveyor belts) plus the scanner.
// The scanner engine (three.js) is imported only after a WebGL2 check passes.
function canScan(): boolean {
  if (new URLSearchParams(location.search).has('nogl')) return false
  try {
    const c = document.createElement('canvas')
    const gl = c.getContext('webgl2')
    if (!gl) return false
    const ok = !!(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'))
    return ok
  } catch {
    return false
  }
}

export function ScannerLayer({ stack }: { stack: StackGroup[] }) {
  const layer = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const inside = useRef<HTMLDivElement>(null)
  const ring = useRef<HTMLDivElement>(null)
  const readout = useRef<HTMLDivElement>(null)
  const bandTop = useRef<HTMLDivElement>(null)
  const bandBottom = useRef<HTMLDivElement>(null)
  const beltL = useRef<HTMLDivElement>(null)
  const beltR = useRef<HTMLDivElement>(null)

  // header turns solid once the page moves; belt marks travel with the scroll
  useEffect(() => {
    const bar = document.querySelector('.bar')
    const onScroll = () => {
      bar?.classList.toggle('is-scrolled', scrollY > 40)
      const y = `0 ${-scrollY}px`
      if (beltL.current) beltL.current.style.backgroundPosition = y
      if (beltR.current) beltR.current.style.backgroundPosition = y
    }
    onScroll()
    addEventListener('scroll', onScroll, { passive: true })
    return () => removeEventListener('scroll', onScroll)
  }, [])

  useEffect(() => {
    const root = document.documentElement
    if (!canScan()) {
      root.classList.add('no-gl')
      return
    }
    let stop: (() => void) | null = null
    let cancelled = false
    const surface = document.getElementById('surface')
    import('./engine')
      .then(({ startScanner }) => {
        if (cancelled || !surface) return
        stop = startScanner(
          {
            surface,
            layer: layer.current!,
            canvas: canvas.current!,
            inside: inside.current!,
            ring: ring.current!,
            readout: readout.current!,
            bandTop: bandTop.current!,
            bandBottom: bandBottom.current!,
          },
          stack,
        )
        if (!stop) root.classList.add('no-gl')
      })
      .catch(() => root.classList.add('no-gl'))
    return () => {
      cancelled = true
      stop?.()
    }
  }, [stack])

  return (
    <>
      <div className="lens-layer" ref={layer} aria-hidden="true">
        <canvas className="xray-canvas" ref={canvas} />
        <div className="inside" ref={inside} inert />
      </div>
      <div className="belt belt-l" ref={beltL} aria-hidden="true" />
      <div className="belt belt-r" ref={beltR} aria-hidden="true" />
      <div className="lens-ring" ref={ring} aria-hidden="true">
        <svg viewBox="-100 -100 200 200" preserveAspectRatio="none">
          <path d="M0 -100V-91M100 0H91M0 100V91M-100 0H-91" />
        </svg>
      </div>
      <div className="band-edge band-top" ref={bandTop} aria-hidden="true" />
      <div className="band-edge band-bottom" ref={bandBottom} aria-hidden="true" />
      <div className="readout" ref={readout} aria-hidden="true">
        <div className="ro-row">
          <span className="ro-dot" />
          <span className="ro-k">Scanning:</span>
          <span className="ro-v" data-ro="section">intro</span>
        </div>
        <div className="ro-row ro-mech" data-ro="mechanism" />
        <div className="ro-row ro-hint">Hold to widen</div>
        <div className="ro-row ro-legend">
          <i className="c-or" />
          light <i className="c-gr" />
          mixed <i className="c-bl" />
          dense
        </div>
      </div>
    </>
  )
}
