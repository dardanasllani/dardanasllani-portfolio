// The scanner: lens, X-ray renderer and machines. Loaded lazily (dynamic import)
// and only after a WebGL2 check, so three.js never ships in the initial bundle.
//
// Layering: the real page (#surface) is never masked or moved. Above it sits a
// lens layer holding the X-ray canvas and an aria-hidden copy of the page; only
// that layer is masked to the lens shape. Pointer events pass straight through
// to the real page.
//
// Desktop: the layer is fixed and viewport-sized, the copy is translated by
// -scrollY, and the lens follows the pointer.
// Phones (tap mode): the scanner gantry. The page is the conveyor belt and
// travels through a scanner fixed across the screen; nothing follows the finger.
// iOS scrolls on its own thread and tells the page 1-3 frames late, so anything
// that must stay aligned with the text and is placed by script per scroll lags.
// So the layers are inverted: the X-ray (copy and canvas) lies under the real
// page, in page coordinates, and scrolls natively; a fixed paper cover between
// them leaves a window open at the gantry, which never moves. While the page
// scrolls, no element is placed by script. The canvas is redrawn in page
// coordinates with a margin either side of the window that grows with the
// scroll speed, so a late frame still has machinery behind it; with no machine
// in reach it is left blank and nothing is drawn at all.
import type { StackGroup } from '@/lib/types'
import { createXray } from './xray'
import { buildMachines } from './machines'
import { lineScanner } from './lines'
import { mirrorSelection } from './selection'
import { SCANNER_READY, SCANNER_STATE, SCANNER_TOGGLE, type ScannerStateDetail } from './events'

type ScannerElements = {
  surface: HTMLElement
  layer: HTMLElement
  canvas: HTMLCanvasElement
  inside: HTMLElement
  ring: HTMLElement
  readout: HTMLElement
  cover: HTMLElement
  gantry: HTMLElement
}

const IDLE_MS = 1200       // stop drawing this long after the last input
const REST_MS = 650        // the lens grows once the pointer has rested this long
const FEATHER = 14         // soft edge of the lens, px

export function startScanner(el: ScannerElements, stack: StackGroup[]): (() => void) | null {
  const xr = createXray(el.canvas)
  if (!xr) return null

  const root = document.documentElement
  const ac = new AbortController()
  const on = <K extends keyof WindowEventMap>(type: K, fn: (e: WindowEventMap[K]) => void, opts: AddEventListenerOptions = {}) =>
    window.addEventListener(type, fn, { ...opts, signal: ac.signal })

  const machines = buildMachines(xr.materials, stack, () => wake())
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
  const textRuns = (root: HTMLElement) => {
    const tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode: (n) => (n.nodeValue?.trim() && !n.parentElement?.closest('svg') ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT),
    })
    const out: Text[] = []
    while (tw.nextNode()) out.push(tw.currentNode as Text)
    return out
  }
  textRuns(el.inside).forEach((t) => {
    const ln = document.createElement('span')
    const lt = document.createElement('span')
    ln.className = 'ln'
    lt.className = 'lt'
    t.replaceWith(ln)
    lt.appendChild(t)
    ln.appendChild(lt)
  })
  // desktop: a text selection shows in the lens too
  const stopSel = mirrorSelection(el.surface, el.inside)

  const roSection = el.readout.querySelector<HTMLElement>('[data-ro="section"]')!
  const roMech = el.readout.querySelector<HTMLElement>('[data-ro="mechanism"]')!

  const reducedMQ = matchMedia('(prefers-reduced-motion: reduce)')
  const coarseMQ = matchMedia('(hover: none) and (pointer: coarse)')
  let reduced = reducedMQ.matches
  let tap = false    // phones: the scanner gantry (see the top of this file)
  let allocH = 0     // tap mode: the tallest viewport seen, so the toolbar never forces a canvas resize
  let margin = 0     // tap mode: the most the drawn box reaches past the window (or screen), px
  let svPeak = 0     // tap mode: recent scroll speed, px/s, decaying
  let blank = false  // tap mode: the canvas is clear (no machine in reach)
  let cvH = 0        // tap mode: canvas height
  let dpr = 1

  const S = {
    vw: innerWidth, vh: innerHeight, narrow: false,
    // lens centre, viewport coordinates
    tx: 0, ty: 0, x: 0, y: 0, vx: 0, vy: 0,
    hasPointer: false, lastMove: 0, lastInput: performance.now(),
    r: 150, rv: 0, base: 150,
    hold: false, lock: false, full: 0,
    vis: 0, cvTop: NaN,
    speed: 1, t: 2.4, lastSy: scrollY,
    sections: [] as { top: number; bottom: number; label: string; id: string }[],
    metas: [] as { top: number; bottom: number; left: number; right: number }[],
    surfTop: 0,
    label: '', mech: '', roFull: false, roW: 0, roH: 0, knock: false,
    gantry: { top: 0, h: 0 },
    slot: { left: 14, mid: 30, room: 0 },
    written: { mask: '', tf: '', ring: '', ro: '', cv: '', covop: '' },
  }
  const unwritten = () => { S.written = { mask: '', tf: '', ring: '', ro: '', cv: '', covop: '' } }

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
    // how high the gantry may ride at the top of the page (globals.css)
    root.style.setProperty('--bar-b', `${Math.round(br.bottom)}px`)
  }
  const slotRO = new ResizeObserver(() => { measureSlot(); wake() })
  const barActs = bar?.querySelector<HTMLElement>('.bar-actions')
  if (barActs) slotRO.observe(barActs)

  // phones: the gantry's window, on screen (fixed, sized in lvh, so it holds
  // still while the toolbar shows and hides)
  // (it rides up under the header at the top of the page and down to the bottom
  // at the end: a CSS scroll-driven animation, so it is read every frame)
  function measureGantry() {
    const r = el.gantry.getBoundingClientRect()
    if (r.top === S.gantry.top && r.height === S.gantry.h) return
    S.gantry = { top: r.top, h: r.height }
    S.written.ro = ''
  }
  // phones: the real page's lines in the window take the X-ray colours (lines.ts)
  const lines = lineScanner(el.surface)

  function layout() {
    S.vw = innerWidth
    S.vh = innerHeight
    const sy = scrollY
    const was = tap
    S.narrow = S.vw <= 760 || coarseMQ.matches
    tap = S.narrow
    root.classList.toggle('mode-tap', tap)
    root.classList.toggle('mode-lens', !tap)
    if (tap !== was) S.cvTop = NaN
    // the X-ray is grain and soft density: 1.5x is plenty on phones
    dpr = Math.min(devicePixelRatio || 1, tap ? 1.5 : 2)
    sizeCanvas(true)
    S.base = Math.round(Math.min(178, Math.max(112, S.vw * 0.105)))
    S.surfTop = el.surface.getBoundingClientRect().top + sy
    measureSlot()
    if (tap) {
      measureGantry()
      lines.update()
    } else lines.clear()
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
      if (id === 'portrait-slot') return portraitSlot(sy)
      if (id.startsWith('logo-slot:')) return logoSlot(id.slice(10), sy)
      const n = document.getElementById(id)
      if (!n) return null
      const r = n.getBoundingClientRect()
      return { left: r.left, top: r.top + sy, width: r.width, height: r.height }
    }, S.narrow, S.narrow ? null : (() => { const p = restPoint(); return p && { x: p.x, y: p.y + sy } })())
    if (!tap && !S.hasPointer) parkLens()
    unwritten()
    S.label = ''
    wake()
  }

  // the free space right of the name's text (both lines of it on phones), down
  // to the intro copy on desktop: the portrait fits in it
  function portraitSlot(sy: number) {
    const h = document.getElementById('name')
    if (!h) return null
    let right = -Infinity, top = Infinity, bottom = -Infinity
    for (const s of h.children) {
      const rg = document.createRange()
      rg.selectNodeContents(s)
      const r = rg.getBoundingClientRect()
      right = Math.max(right, r.right); top = Math.min(top, r.top); bottom = Math.max(bottom, r.bottom)
    }
    if (!Number.isFinite(right)) return null
    const left = right + (S.narrow ? 10 : Math.min(48, Math.max(16, S.vw * 0.03)))
    const edge = S.narrow ? S.vw - 14 : h.getBoundingClientRect().right
    if (!S.narrow) {
      const grid = el.surface.querySelector('.intro-grid')
      if (grid) bottom = Math.max(bottom, grid.getBoundingClientRect().top - 12)
    }
    if (edge - left < 56) return null
    return { left, top: top + sy, width: edge - left, height: bottom - top }
  }

  // right of a company name's text, as tall as its letters: the mark sits
  // there, at the left of this box (up to twice as wide as it is tall)
  function logoSlot(id: string, sy: number) {
    const h = document.getElementById(`${id}-h`)
    if (!h) return null
    const rg = document.createRange()
    rg.selectNodeContents(h)
    const rects = rg.getClientRects()
    const r = rects[rects.length - 1]
    if (!r || !r.width) return null
    const size = r.height * 0.78
    const left = r.right + r.height * 0.32
    const width = Math.min(size * 2, (S.narrow ? S.vw - 14 : h.getBoundingClientRect().right) - left)
    if (width < size * 0.9) return null
    return { left, top: r.top + sy + (r.height - size) / 2, width, height: size }
  }

  function sizeCanvas(force: boolean) {
    if (!tap) {
      allocH = 0
      el.canvas.style.width = el.canvas.style.height = el.canvas.style.transform = ''
      xr!.setSize(S.vw, S.vh, dpr)
      return
    }
    const want = Math.max(S.vh, coarseMQ.matches ? screen.height || 0 : 0)
    if (!force && want <= allocH) return
    allocH = Math.max(want, force ? 0 : allocH)
    margin = Math.round(allocH * 0.35)
    cvH = allocH + 2 * margin
    S.cvTop = NaN
    el.canvas.style.width = `${S.vw}px`
    el.canvas.style.height = `${cvH}px`
    xr!.setSize(S.vw, cvH, dpr)
  }

  // a height-only resize on a phone is the browser toolbar showing or hiding
  // mid-scroll: keep the scene, just note the new height
  let lastW = innerWidth
  function onResize() {
    if (tap && innerWidth === lastW && coarseMQ.matches) {
      S.vh = innerHeight
      sizeCanvas(false)
      measureGantry()
      unwritten()
      wake()
      return
    }
    lastW = innerWidth
    layout()
  }

  // desktop: before the pointer arrives, the lens rests over the name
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
    S.vx = S.vy = 0
  }

  /* input */
  let holdTimer = 0, downX = 0, downY = 0
  const setLock = (v: boolean) => {
    S.lock = v
    window.dispatchEvent(new CustomEvent<ScannerStateDetail>(SCANNER_STATE, { detail: { full: v } }))
    wake()
  }
  on('pointermove', (e) => {
    if (e.pointerType === 'touch' || tap) return
    S.tx = e.clientX
    S.ty = e.clientY
    if (!S.hasPointer) { S.hasPointer = true; if (reduced) { S.x = S.tx; S.y = S.ty } }
    S.lastMove = performance.now()
    if (holdTimer && Math.hypot(e.clientX - downX, e.clientY - downY) > 6) { clearTimeout(holdTimer); holdTimer = 0 }
    wake()
  }, { passive: true })
  on('pointerdown', (e) => {
    if (e.pointerType === 'touch' || e.button !== 0 || tap) return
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
    if (tap) return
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
  on('resize', onResize)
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
  const setMask = (v: string) => { el.layer.style.maskImage = v; el.layer.style.webkitMaskImage = v }

  function frame(now: number) {
    raf = 0
    const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000))
    last = now
    const sy = scrollY

    // machinery: slow turn, faster while the page moves
    const sv = Math.abs(sy - S.lastSy) / Math.max(dt, 1 / 120)
    S.lastSy = sy
    svPeak = Math.max(sv, svPeak * Math.exp(-3 * dt))
    if (!reduced) {
      const target = 1 + Math.min(sv / 260, 6)
      S.speed += (target - S.speed) * Math.min(1, dt * (target > S.speed ? 6 : 1.6))
      S.t += dt * 0.42 * S.speed
    }

    // lens position: a spring, or direct when motion is reduced (or touched)
    if (reduced) { S.x = S.tx; S.y = S.ty }
    else {
      const k = 120, c = 2 * Math.sqrt(k) * 0.82
      S.vx += (k * (S.tx - S.x) - c * S.vx) * dt
      S.vy += (k * (S.ty - S.y) - c * S.vy) * dt
      S.x += S.vx * dt
      S.y += S.vy * dt
    }

    // radius: grows a little at rest (always, in tap mode); held or locked, it
    // widens to the whole screen
    const resting = tap || (S.hasPointer && now - S.lastMove > REST_MS)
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
    // the lens opens on load
    S.vis = reduced ? 1 : S.vis + (1 - S.vis) * Math.min(1, dt * 11)
    if (S.vis > 0.997) S.vis = 1
    const ve = S.vis * S.vis * (3 - 2 * S.vis)
    const diag = Math.hypot(S.vw, S.vh) + 60
    const lr = (S.r + (diag - S.r) * e) * ve
    const lx = S.x, ly = S.y

    const f = (n: number) => n.toFixed(1)
    const lens = `#000 ${f(Math.max(0, lr - FEATHER))}px, transparent ${f(lr)}px`
    let region: [number, number, number, number]
    let lens3 = { x: lx, y: ly, r: lr }
    let viewTop = sy - 80, viewBottom = sy + S.vh + 80
    if (tap) {
      // the gantry: the window is fixed mid-screen (it rides to the header and the
      // bottom only at the ends of the page); a full scan fades the cover out
      measureGantry()
      lines.mark(sy + S.gantry.top, sy + S.gantry.top + S.gantry.h)
      setStyle('covop', e > 0.98 ? 'off' : e > 0 ? (1 - e).toFixed(3) : '', (v) => {
        for (const n of [el.cover, el.gantry]) {
          n.style.visibility = v === 'off' ? 'hidden' : ''
          n.style.opacity = v === 'off' ? '' : v
        }
      })
      setStyle('mask', 'none', setMask)
      // what the canvas draws, in page coordinates: the window, or the screen in
      // a full scan, plus a margin either side. The page may already have
      // scrolled on past the scrollY seen here (1-3 frames on iOS); the margin
      // covers that much travel at the current speed, so a slow scroll draws little.
      const pad = Math.min(margin, 48 + svPeak * 0.08)
      let top: number, bot: number
      if (e > 0) { top = sy - pad; bot = sy + S.vh + pad }
      else { top = sy + S.gantry.top - pad; bot = sy + S.gantry.top + S.gantry.h + pad }
      top = Math.floor(top)
      bot = Math.max(top, Math.ceil(bot))
      // the canvas sits on the page around that box, and moves only when the box leaves it
      if (Number.isNaN(S.cvTop) || top < S.cvTop || bot > S.cvTop + cvH) S.cvTop = Math.round((top + bot) / 2 - cvH / 2)
      setStyle('cv', `${S.cvTop}`, (v) => { el.canvas.style.transform = `translate3d(0, ${v}px, 0)` })
      region = [0, top - S.cvTop, S.vw, bot - top]
      lens3 = { x: S.vw / 2, y: sy + S.gantry.top + S.gantry.h / 2 - S.cvTop, r: 0 }
      viewTop = top - 80
      viewBottom = bot + 80
      // the copy sits at its page position: no magnification on phones
      setStyle('tf', `translate3d(0, ${f(S.surfTop)}px, 0)`, (v) => { el.inside.style.transform = v })
    } else {
      // mask the fixed lens layer (viewport-sized), never the document
      setStyle('mask', `radial-gradient(circle ${f(lr)}px at ${f(lx)}px ${f(ly)}px, ${lens})`, setMask)
      region = e > 0.98 ? [0, 0, S.vw, S.vh] : [lx - lr - 4, ly - lr - 4, 2 * lr + 8, 2 * lr + 8]
      // the inside copy follows the page, slightly magnified about the lens centre
      const m = 1 + 0.035 * (1 - e)
      const oy = -(sy - S.surfTop)
      setStyle('tf', `translate3d(${f(lx * (1 - m))}px, ${f(ly * (1 - m))}px, 0) scale(${m.toFixed(4)}) translate3d(0, ${f(oy)}px, 0)`, (v) => { el.inside.style.transform = v })
    }

    // full scan: the copy sits on paper so the X-ray never runs under a line
    const knock = e > 0.12
    if (knock !== S.knock) { S.knock = knock; root.classList.toggle('is-fullscan', knock) }

    // the ring: fixed, around the lens
    if (!tap) setStyle('ring', `${f(lx)}|${f(ly)}|${f(lr)}|${e > 0.6}`, () => {
      el.ring.style.width = el.ring.style.height = `${f(2 * lr)}px`
      el.ring.style.transform = `translate(${f(lx - lr)}px, ${f(ly - lr)}px)`
      el.ring.classList.toggle('is-full', e > 0.6)
    })

    // readout: the section and the mechanism under the lens
    const probeY = tap ? sy + S.gantry.top + S.gantry.h / 2 : ly + sy
    const sec = S.sections.find((s) => probeY >= s.top && probeY < s.bottom)
    const label = sec ? sec.label : probeY < (S.sections[0]?.top ?? 0) ? 'intro' : 'experience'
    const mech = sec ? machines.nearest(sec.id, tap ? S.vw / 2 : lx, probeY)?.label ?? '' : ''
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
    if (!tap || roFull) el.readout.style.visibility = ''
    if (roFull) {
      // full scan: bottom left over the date column (empty below the dates);
      // the gutter on the right belongs to the machines. If dates are there,
      // go to the top left under the header instead.
      rx = 18
      ry = S.vh - S.roH - 18
      if (!tap) {
        const hits = (y: number) => S.metas.some((m) => m.left < rx + S.roW + 8 && m.right > rx - 8 && m.top - sy < y + S.roH + 8 && m.bottom - sy > y - 8)
        if (hits(ry) && !hits(84)) ry = 84
      }
    }
    else if (tap) {
      // phones: docked in the header's free left slot (the name is hidden
      // there), so it never covers copy; hidden if the header has no room for it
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
    const inReach = machines.update(S.t, viewTop, viewBottom, e)
    if (tap && inReach === 0) {
      // phones: nothing to X-ray near the window; the layer's own scanner white
      // shows through, the same colour the renderer's empty background has
      if (!blank) { xr!.clear(); blank = true }
    } else {
      blank = false
      xr!.render({
        scrollY: tap ? S.cvTop : sy,
        lens: lens3,
        // phones: no loupe; its centre would come from the late scrollY and the machinery would swim
        rim: tap ? 0 : 1 - e,
        time: reduced ? 0 : now / 1000,
        box: region,
      })
    }

    const springing = !reduced && (Math.abs(S.tx - S.x) > 0.2 || Math.abs(S.ty - S.y) > 0.2 || Math.abs(S.vx) + Math.abs(S.vy) > 0.5 || Math.abs(S.rv) > 0.2)
    const settling = S.full !== wantFull || S.vis !== 1
    const active = !reduced && now - S.lastInput < IDLE_MS
    if (springing || settling || active) raf = requestAnimationFrame(frame)
    else if (!tap && S.hasPointer && now - S.lastMove <= REST_MS) window.setTimeout(() => { if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame) } }, REST_MS + 50)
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
    lines.clear()
    stopSel()
    root.classList.remove('gl', 'mode-tap', 'mode-lens', 'is-holding', 'is-fullscan')
  }
}
