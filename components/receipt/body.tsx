'use client'

import { useEffect } from 'react'

/*
 * Paper with a body. Each sheet marked data-body hangs in 3D: it leans a little
 * toward the cursor (or with the phone's tilt), swings when the page is scrolled
 * hard and settles on a spring, and turns slightly darker as it faces away from
 * the light. Values are small on purpose: it should be felt before it is noticed.
 * Only transform and opacity change, and the loop sleeps once everything is still.
 */

type Sheet = {
  el: HTMLElement
  shade: HTMLElement | null
  max: number // degrees of lean at the edge of the screen
  swing: number // how much scroll speed moves it
  rx: number
  ry: number
  vx: number
  vy: number
}

const STIFF = 0.055
const DAMP = 0.2

export function PaperBody() {
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return

    const sheets: Sheet[] = Array.from(document.querySelectorAll<HTMLElement>('[data-body]')).map((el) => ({
      el,
      shade: el.querySelector<HTMLElement>('[data-shade]'),
      max: Number(el.dataset.body) || 2,
      swing: Number(el.dataset.swing) || 1,
      rx: 0,
      ry: 0,
      vx: 0,
      vy: 0,
    }))
    if (!sheets.length) return

    // Where the "viewer" leans the paper: -1..1 on each axis
    let aimX = 0
    let aimY = 0
    let frame = 0
    let lastY = scrollY
    let lastT = performance.now()

    const clamp = (v: number, m: number) => Math.max(-m, Math.min(m, v))

    function step() {
      frame = 0
      let moving = false
      for (const s of sheets) {
        // A spring toward the aim, a little under-damped so a swing overshoots once.
        s.vx += (-aimY * s.max - s.rx) * STIFF - s.vx * DAMP
        s.vy += (aimX * s.max - s.ry) * STIFF - s.vy * DAMP
        s.rx = clamp(s.rx + s.vx, s.max * 1.5)
        s.ry = clamp(s.ry + s.vy, s.max * 1.5)

        const settled = Math.abs(s.vx) + Math.abs(s.vy) < 0.002 && Math.abs(s.rx + aimY * s.max) + Math.abs(s.ry - aimX * s.max) < 0.01
        if (settled && aimX === 0 && aimY === 0) {
          // Flat again: drop the transform so text renders crisp.
          s.rx = s.ry = s.vx = s.vy = 0
          s.el.style.transform = ''
          if (s.shade) s.shade.style.opacity = '0'
          continue
        }
        if (!settled) moving = true

        // Tilt around the middle of what is on screen, so the part being read stays put.
        const r = s.el.getBoundingClientRect()
        const oy = Math.min(Math.max(innerHeight / 2 - r.top, 0), r.height)
        s.el.style.transformOrigin = `50% ${oy.toFixed(0)}px`
        s.el.style.transform = `perspective(1600px) rotateX(${s.rx.toFixed(3)}deg) rotateY(${s.ry.toFixed(3)}deg)`
        // Light comes from the top left: leaning away from it dims the paper a touch.
        if (s.shade) s.shade.style.opacity = Math.max(0, Math.min(1, (s.ry - s.rx) / (s.max * 2))).toFixed(3)
      }
      if (moving) frame = requestAnimationFrame(step)
    }
    const wake = () => {
      if (!frame) frame = requestAnimationFrame(step)
    }

    const fine = matchMedia('(hover: hover) and (pointer: fine)')
    function onPointer(e: PointerEvent) {
      if (!fine.matches || e.pointerType !== 'mouse') return
      aimX = (e.clientX / innerWidth) * 2 - 1
      aimY = (e.clientY / innerHeight) * 2 - 1
      wake()
    }
    function onLeave() {
      aimX = aimY = 0
      wake()
    }
    // Phones: the paper follows the hand. Only where no permission prompt is needed.
    function onTilt(e: DeviceOrientationEvent) {
      if (e.beta == null || e.gamma == null) return
      aimX = clamp(e.gamma / 25, 1)
      aimY = clamp((e.beta - 45) / 25, 1)
      wake()
    }
    // A hard scroll swings the hanging paper; it settles on its own.
    function onScroll() {
      const t = performance.now()
      const v = (scrollY - lastY) / Math.max(t - lastT, 8)
      lastY = scrollY
      lastT = t
      for (const s of sheets) s.vx += clamp(v * 0.05 * s.swing, 0.16 * s.swing)
      wake()
    }

    addEventListener('pointermove', onPointer, { passive: true })
    document.documentElement.addEventListener('pointerleave', onLeave)
    addEventListener('scroll', onScroll, { passive: true })
    const needsPermission = typeof (DeviceOrientationEvent as unknown as { requestPermission?: unknown }).requestPermission === 'function'
    if (!fine.matches && !needsPermission) addEventListener('deviceorientation', onTilt, { passive: true })

    return () => {
      cancelAnimationFrame(frame)
      removeEventListener('pointermove', onPointer)
      document.documentElement.removeEventListener('pointerleave', onLeave)
      removeEventListener('scroll', onScroll)
      removeEventListener('deviceorientation', onTilt)
      for (const s of sheets) s.el.style.transform = ''
    }
  }, [])

  return null
}

/** The bottom of the roll, curling up off the counter the way thermal paper does. */
export function PaperTail() {
  return (
    <div aria-hidden className="tail no-print">
      <div className="tail-facet">
        <div className="tail-facet">
          <div className="tail-facet tear-bottom" />
        </div>
      </div>
    </div>
  )
}
