// The scanner: lens, X-ray renderer and machines. Loaded lazily (dynamic import)
// and only after a WebGL2 check, so three.js never ships in the initial bundle.
//
// Layering: the real page (#surface) is never masked or moved. Above it sits a
// fixed, viewport-sized lens layer holding the X-ray canvas and an aria-hidden
// copy of the page translated by -scrollY; only that small fixed layer is masked
// to the lens shape. Pointer events pass straight through to the real page.
import type { StackGroup } from '@/lib/types'
import { createXray } from './xray'
import { buildMachines } from './machines'
import { SCANNER_READY, SCANNER_STATE, SCANNER_TOGGLE, type ScannerStateDetail } from './events'

export type ScannerElements = {
  surface: HTMLElement
  layer: HTMLElement
  canvas: HTMLCanvasElement
  inside: HTMLElement
  ring: HTMLElement
  readout: HTMLElement
  bandTop: HTMLElement
  bandBottom: HTMLElement
}

const IDLE_MS = 1800       // stop drawing this long after the last input
const REST_MS = 650        // the lens grows once the pointer has rested this long
const FEATHER = 14         // soft edge of the lens, px

export function startScanner(el: ScannerElements, stack: StackGroup[]): (() => void) | null {
  const xr = createXray(el.canvas)
  if (!xr) return null

  const root = document.documentElement
  const ac = new AbortController()
  const on = <K extends keyof WindowEventMap>(type: K, fn: (e: WindowEventMap[K]) => void, opts: AddEventListenerOptions = {}) =>
    window.addEventListener(type, fn, { ...opts, signal: ac.signal })

  const machines = buildMachines(xr.materials, stack)
  machines.add(xr.scene)

  // the inside copy: same markup, no ids, no links, out of the accessibility tree
  el.inside.innerHTML = el.surface.innerHTML
  el.inside.querySelectorAll('[id]').forEach((n) => n.removeAttribute('id'))
  el.inside.querySelectorAll('[aria-labelledby]').forEach((n) => n.removeAttribute('aria-labelledby'))
  el.inside.querySelectorAll('a').forEach((a) => { a.removeAttribute('href'); a.removeAttribute('rel') })
  // every run of text gets its own inline box carrying a feathered paper backing
  // (.ln), so glyphs always sit on near-paper. The text itself goes in a
  // positioned inner span (.lt): positioned content paints after all in-flow
  // backgrounds, so one run's soft backing never covers its neighbour's glyphs.
  const tw = document.createTreeWalker(el.inside, NodeFilter.SHOW_TEXT, {
    acceptNode: (n) => (n.nodeValue?.trim() && !n.parentElement?.closest('svg') ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT),
  })
  const texts: Text[] = []
  while (tw.nextNode()) texts.push(tw.currentNode as Text)
  for (const t of texts) {
    const ln = document.createElement('span')
    const lt = document.createElement('span')
    ln.className = 'ln'
    lt.className = 'lt'
    t.replaceWith(ln)
    lt.appendChild(t)
    ln.appendChild(lt)
  }

  const roSection = el.readout.querySelector<HTMLElement>('[data-ro="section"]')!
  const roMech = el.readout.querySelector<HTMLElement>('[data-ro="mechanism"]')!

  const reducedMQ = matchMedia('(prefers-reduced-motion: reduce)')
  const coarseMQ = matchMedia('(hover: none) and (pointer: coarse)')
  let reduced = reducedMQ.matches

  const S = {
    vw: innerWidth, vh: innerHeight, narrow: false,
    tx: 0, ty: 0, x: 0, y: 0, vx: 0, vy: 0,
    hasPointer: false, lastMove: 0, lastInput: performance.now(),
    r: 150, rv: 0, base: 150,
    hold: false, lock: false, full: 0,
    speed: 1, t: 2.4, lastSy: scrollY,
    sections: [] as { top: number; bottom: number; label: string; id: string }[],
    metas: [] as { top: number; bottom: number; left: number; right: number }[],
    surfTop: 0,
    label: '', mech: '', roFull: false, roW: 0, roH: 0, knock: false,
    slot: { left: 14, mid: 30, room: 0 },
    written: { mask: '', tf: '', ring: '', ro: '', band: '' },
  }

  // phones: the header's free left slot the readout chip docks in (the bar is
  // fixed; re-measured when its actions change size, e.g. the scan toggle mounting)
  const bar = document.querySelector<HTMLElement>('.bar')
  function measureSlot() {
    if (!bar) return
    const name = bar.querySelector<HTMLElement>('.bar-name')
    const acts = bar.querySelector<HTMLElement>('.bar-actions')
    const br = bar.getBoundingClientRect()
    S.slot = {
      left: name && name.offsetWidth ? name.getBoundingClientRect().right + 12 : 14,
      mid: br.top + br.height / 2,
      room: acts ? acts.getBoundingClientRect().left - 10 : S.vw,
    }
    S.written.ro = ''
  }
  const slotRO = new ResizeObserver(() => { measureSlot(); wake() })
  const barActs = bar?.querySelector<HTMLElement>('.bar-actions')
  if (barActs) slotRO.observe(barActs)

  function layout() {
    S.vw = innerWidth
    S.vh = innerHeight
    S.narrow = S.vw <= 760 || coarseMQ.matches
    root.classList.toggle('mode-band', S.narrow)
    root.classList.toggle('mode-lens', !S.narrow)
    xr!.setSize(S.vw, S.vh, Math.min(devicePixelRatio || 1, 2))
    S.base = Math.round(Math.min(178, Math.max(112, S.vw * 0.105)))
    const sy = scrollY
    S.surfTop = el.surface.getBoundingClientRect().top + sy
    measureSlot()
    el.inside.style.width = `${el.surface.clientWidth}px`
    // the date column's text, which the full-scan readout keeps clear of
    S.metas = [...el.surface.querySelectorAll<HTMLElement>('.job-meta, .edu-meta, .when')].map((n) => {
      const r = n.getBoundingClientRect()
      return { top: r.top + sy, bottom: r.bottom + sy, left: r.left, right: r.right }
    })
    S.sections = [...el.surface.querySelectorAll<HTMLElement>('.scan')].map((n) => {
      const r = n.getBoundingClientRect()
      return { top: r.top + sy, bottom: r.bottom + sy, label: n.dataset.scan ?? '', id: n.id }
    })
    machines.layout((id) => {
      const n = document.getElementById(id)
      if (!n) return null
      const r = n.getBoundingClientRect()
      return { left: r.left, top: r.top + sy, width: r.width, height: r.height }
    }, S.narrow, S.narrow ? null : (() => { const p = restPoint(); return p && { x: p.x, y: p.y + sy } })())
    if (!S.hasPointer) parkLens()
    S.written = { mask: '', tf: '', ring: '', ro: '', band: '' }
    S.label = ''
    wake()
  }

  // before the pointer arrives, the lens rests over the name
  function restPoint() {
    const nm = el.surface.querySelector('.name')
    if (!nm) return null
    const r = nm.getBoundingClientRect()
    return { x: r.left + r.width * 0.36, y: r.top + r.height * 0.5 }
  }
  function parkLens() {
    const p = restPoint()
    if (!p) return
    S.tx = S.x = p.x
    S.ty = S.y = Math.max(p.y, 120)
  }

  /* input */
  let holdTimer = 0, downX = 0, downY = 0
  const setLock = (v: boolean) => {
    S.lock = v
    window.dispatchEvent(new CustomEvent<ScannerStateDetail>(SCANNER_STATE, { detail: { full: v } }))
    wake()
  }
  on('pointermove', (e) => {
    if (e.pointerType === 'touch') return
    S.tx = e.clientX
    S.ty = e.clientY
    if (!S.hasPointer) { S.hasPointer = true; if (reduced) { S.x = S.tx; S.y = S.ty } }
    S.lastMove = performance.now()
    if (holdTimer && Math.hypot(e.clientX - downX, e.clientY - downY) > 6) { clearTimeout(holdTimer); holdTimer = 0 }
    wake()
  }, { passive: true })
  on('pointerdown', (e) => {
    if (e.pointerType === 'touch' || e.button !== 0 || S.narrow) return
    if ((e.target as Element | null)?.closest('a, button, input, textarea, select, label')) return
    downX = e.clientX
    downY = e.clientY
    clearTimeout(holdTimer)
    holdTimer = window.setTimeout(() => {
      holdTimer = 0
      S.hold = true
      root.classList.add('is-holding')
      getSelection()?.removeAllRanges()
      wake()
    }, 200)
  })
  const release = () => {
    clearTimeout(holdTimer)
    holdTimer = 0
    if (S.hold) { S.hold = false; root.classList.remove('is-holding'); wake() }
  }
  on('pointerup', release)
  on('pointercancel', release)
  on('blur', release)
  on('keydown', (e) => { if (e.key === 'Escape' && S.lock) setLock(false) })
  on(SCANNER_TOGGLE as keyof WindowEventMap, () => setLock(!S.lock))

  // keyboard users get the lens too: it moves onto whatever takes focus
  el.surface.addEventListener('focusin', (e) => {
    if (S.narrow) return
    const t = e.target as HTMLElement
    if (!t.matches(':focus-visible')) return
    const r = t.getBoundingClientRect()
    S.tx = r.left + Math.min(r.width, 320) / 2
    S.ty = r.top + r.height / 2
    S.hasPointer = true
    S.lastMove = performance.now()
    if (reduced) { S.x = S.tx; S.y = S.ty }
    wake()
  }, { signal: ac.signal })

  on('scroll', () => wake(), { passive: true })
  on('resize', layout)
  const ro = new ResizeObserver(layout)
  ro.observe(el.surface)
  reducedMQ.addEventListener('change', () => { reduced = reducedMQ.matches; wake() }, { signal: ac.signal })
  document.addEventListener('visibilitychange', () => { if (!document.hidden) wake() }, { signal: ac.signal })

  /* loop: runs while something moves, idles shortly after the last input */
  let raf = 0
  let last = performance.now()
  function wake() {
    S.lastInput = performance.now()
    if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame) }
  }
  const setStyle = (key: keyof typeof S.written, value: string, apply: (v: string) => void) => {
    if (S.written[key] === value) return
    S.written[key] = value
    apply(value)
  }

  function frame(now: number) {
    raf = 0
    const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000))
    last = now
    const sy = scrollY

    // machinery: slow turn, faster while the page moves
    const sv = Math.abs(sy - S.lastSy) / dt
    S.lastSy = sy
    if (!reduced) {
      const target = 1 + Math.min(sv / 260, 6)
      S.speed += (target - S.speed) * Math.min(1, dt * (target > S.speed ? 6 : 1.6))
      S.t += dt * 0.42 * S.speed
    }

    // lens position: a spring, or direct when motion is reduced
    let lx: number, ly: number
    if (S.narrow) {
      lx = S.vw / 2
      ly = S.vh / 2
    } else if (reduced) {
      S.x = S.tx; S.y = S.ty; lx = S.x; ly = S.y
    } else {
      const k = 120, c = 2 * Math.sqrt(k) * 0.82
      S.vx += (k * (S.tx - S.x) - c * S.vx) * dt
      S.vy += (k * (S.ty - S.y) - c * S.vy) * dt
      S.x += S.vx * dt
      S.y += S.vy * dt
      lx = S.x; ly = S.y
    }

    // radius: grows a little at rest; held or locked, it widens to the whole screen
    const resting = S.hasPointer && now - S.lastMove > REST_MS
    const rTarget = S.base * (resting ? 1.2 : 1)
    if (reduced) S.r = rTarget
    else {
      const k = 90, c = 2 * Math.sqrt(k) * 0.9
      S.rv += (k * (rTarget - S.r) - c * S.rv) * dt
      S.r += S.rv * dt
    }
    const wantFull = S.hold || S.lock ? 1 : 0
    S.full = reduced ? wantFull : S.full + (wantFull - S.full) * Math.min(1, dt * (wantFull ? 5 : 7))
    if (Math.abs(S.full - wantFull) < 0.002) S.full = wantFull
    const e = S.full * S.full * (3 - 2 * S.full)
    const diag = Math.hypot(S.vw, S.vh) + 60
    const lr = S.r + (diag - S.r) * e

    // narrow screens: a fixed band across the middle the page scrolls through
    const bh = Math.round(Math.min(180, Math.max(150, S.vh * 0.2)))
    let b0 = S.vh / 2 - bh / 2, b1 = S.vh / 2 + bh / 2
    b0 -= (b0 + 20) * e
    b1 += (S.vh - b1 + 20) * e

    // mask the fixed lens layer (viewport-sized), never the document
    const f = (n: number) => n.toFixed(1)
    let region: [number, number, number, number]
    if (S.narrow) {
      setStyle('mask', `linear-gradient(to bottom, transparent ${f(b0 - FEATHER)}px, #000 ${f(b0)}px, #000 ${f(b1)}px, transparent ${f(b1 + FEATHER)}px)`, (v) => { el.layer.style.maskImage = v; el.layer.style.webkitMaskImage = v })
      region = [0, b0 - FEATHER - 4, S.vw, b1 - b0 + 2 * FEATHER + 8]
    } else {
      setStyle('mask', `radial-gradient(circle ${f(lr)}px at ${f(lx)}px ${f(ly)}px, #000 ${f(lr - FEATHER)}px, transparent ${f(lr)}px)`, (v) => { el.layer.style.maskImage = v; el.layer.style.webkitMaskImage = v })
      region = [lx - lr - 4, ly - lr - 4, 2 * lr + 8, 2 * lr + 8]
    }

    // the inside copy follows the page, slightly magnified about the lens centre
    const m = S.narrow ? 1 : 1 + 0.035 * (1 - e)
    const oy = -(sy - S.surfTop)
    setStyle('tf', m === 1 ? `translate3d(0, ${f(oy)}px, 0)` : `translate3d(${f(lx * (1 - m))}px, ${f(ly * (1 - m))}px, 0) scale(${m.toFixed(4)}) translate3d(0, ${f(oy)}px, 0)`, (v) => { el.inside.style.transform = v })

    // full scan: the copy sits on paper so the X-ray never runs under a line
    const knock = e > 0.12
    if (knock !== S.knock) { S.knock = knock; root.classList.toggle('is-fullscan', knock) }

    // lens chrome
    if (S.narrow) {
      setStyle('band', `${f(b0)}|${f(b1)}|${Math.round(sy)}`, () => {
        el.bandTop.style.transform = `translateY(${f(b0 - el.bandTop.offsetHeight)}px)`
        el.bandBottom.style.transform = `translateY(${f(b1)}px)`
        const bx = `${f(-sy * 0.6)}px 0, 0 100%`
        el.bandTop.style.backgroundPosition = bx
        el.bandBottom.style.backgroundPosition = `${f(-sy * 0.6)}px 0, 0 0`
      })
    } else {
      setStyle('ring', `${f(lx)}|${f(ly)}|${f(lr)}|${e > 0.6}`, () => {
        el.ring.style.width = el.ring.style.height = `${f(2 * lr)}px`
        el.ring.style.transform = `translate(${f(lx - lr)}px, ${f(ly - lr)}px)`
        el.ring.classList.toggle('is-full', e > 0.6)
      })
    }

    // readout: the section and the mechanism under the lens
    const probeY = (S.narrow ? S.vh / 2 : ly) + sy
    const sec = S.sections.find((s) => probeY >= s.top && probeY < s.bottom)
    const label = sec ? sec.label : probeY < (S.sections[0]?.top ?? 0) ? 'intro' : 'experience'
    const mech = sec ? machines.nearest(sec.id, lx, probeY)?.label ?? '' : ''
    const roFull = e > 0.6
    if (label !== S.label || mech !== S.mech || roFull !== S.roFull) {
      S.label = label
      S.mech = mech
      S.roFull = roFull
      roSection.textContent = label
      roMech.textContent = mech
      roMech.hidden = !mech
      el.readout.classList.toggle('is-full', roFull)
      S.roW = el.readout.offsetWidth
      S.roH = el.readout.offsetHeight
      S.written.ro = ''
    }
    let rx: number, ry: number
    if (!S.narrow || roFull) el.readout.style.visibility = ''
    // full scan: bottom right on desktop, over the gutter machines rather than the copy
    if (roFull) {
      // full scan: bottom left over the date column (empty below the dates);
      // the gutter on the right belongs to the machines. If dates are there,
      // go to the top left under the header instead.
      rx = 18
      ry = S.vh - S.roH - 18
      if (!S.narrow) {
        const hits = (y: number) => S.metas.some((m) => m.left < rx + S.roW + 8 && m.right > rx - 8 && m.top - sy < y + S.roH + 8 && m.bottom - sy > y - 8)
        if (hits(ry) && !hits(84)) ry = 84
      }
    }
    // phones: docked in the header's free left slot (the name is hidden there),
    // so it never covers copy; hidden if the header has no room for it
    else if (S.narrow) {
      rx = S.slot.left
      ry = S.slot.mid - S.roH / 2
      el.readout.style.visibility = rx + S.roW <= S.slot.room ? '' : 'hidden'
    }
    else {
      // right gutter, level with the lens, clear of the text column
      rx = S.vw - S.roW - 30
      ry = Math.min(S.vh - S.roH - 16, Math.max(76, ly - S.roH / 2))
      if (lx + lr > rx - 12) {
        ry = ly - lr - S.roH - 10
        if (ry < 76) ry = ly + lr + 10
      }
    }
    setStyle('ro', `${f(rx)}|${f(ry)}`, () => { el.readout.style.transform = `translate(${f(rx)}px, ${f(ry)}px)` })

    // draw
    machines.update(S.t, sy - 80, sy + S.vh + 80, e)
    xr!.render({
      scrollY: sy,
      lens: { x: lx, y: ly, r: lr },
      mode: S.narrow ? 'band' : 'lens',
      full: e,
      time: reduced ? 0 : now / 1000,
      box: e > 0.98 ? [0, 0, S.vw, S.vh] : region,
    })

    const springing = !reduced && (Math.abs(S.tx - S.x) > 0.2 || Math.abs(S.ty - S.y) > 0.2 || Math.abs(S.vx) + Math.abs(S.vy) > 0.5 || Math.abs(S.rv) > 0.2)
    const settling = S.full !== wantFull
    const active = !reduced && now - S.lastInput < IDLE_MS
    if (springing || settling || active) raf = requestAnimationFrame(frame)
    else if (S.hasPointer && now - S.lastMove <= REST_MS) window.setTimeout(() => { if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame) } }, REST_MS + 50)
  }

  root.classList.add('gl')
  root.classList.remove('no-gl')
  layout()
  window.dispatchEvent(new CustomEvent(SCANNER_READY))

  return () => {
    ac.abort()
    ro.disconnect()
    cancelAnimationFrame(raf)
    clearTimeout(holdTimer)
    xr.dispose()
    el.inside.innerHTML = ''
    slotRO.disconnect()
    root.classList.remove('gl', 'mode-band', 'mode-lens', 'is-holding', 'is-fullscan')
  }
}
