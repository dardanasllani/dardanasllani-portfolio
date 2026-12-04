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
  const cover = useRef<HTMLDivElement>(null)
  const gantry = useRef<HTMLDivElement>(null)
  const readout = useRef<HTMLDivElement>(null)

  // header turns solid once the page moves (the belt marks are part of the page
  // and scroll with it natively, so nothing else runs per scroll event here)
  useEffect(() => {
    const bar = document.querySelector('.bar')
    let solid: boolean | null = null
    const onScroll = () => {
      const next = scrollY > 40
      if (next !== solid) { solid = next; bar?.classList.toggle('is-scrolled', next) }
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
            cover: cover.current!,
            gantry: gantry.current!,
            readout: readout.current!,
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
        <div className="xr-track">
          <canvas className="xray-canvas" ref={canvas} />
          <div className="inside" ref={inside} inert />
        </div>
      </div>
      {/* phones: paper over the X-ray everywhere but the gantry's window. The
          X-ray and the real page scroll natively under a window that never moves
          (see engine.ts) */}
      <div className="cover-clip" ref={cover} aria-hidden="true">
        <i className="gc-t" />
        <i className="gc-w" />
        <i className="gc-b" />
      </div>
      <div className="belt belt-l" aria-hidden="true" />
      <div className="belt belt-r" aria-hidden="true" />
      {/* phones: the scanner gantry the page passes through */}
      <div className="gantry" ref={gantry} aria-hidden="true">
        <i className="g-c g-c-tl" />
        <i className="g-c g-c-tr" />
        <i className="g-c g-c-bl" />
        <i className="g-c g-c-br" />
        <i className="g-sweep" />
      </div>
      <div className="lens-ring" ref={ring} aria-hidden="true">
        <svg viewBox="-100 -100 200 200" preserveAspectRatio="none">
          <path d="M0 -100V-91M100 0H91M0 100V91M-100 0H-91" />
        </svg>
      </div>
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
