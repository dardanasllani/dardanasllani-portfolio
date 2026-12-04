// Phones: the real page's text, split into its visual lines, so the lines that
// sit in the scanner gantry's window can take the X-ray colours (class .is-xr,
// styled in globals.css). The engine passes the window (in page coordinates)
// each frame while the page moves; a line (or a button) more than half inside it
// is lit. Only a class flips; nothing moves and nothing is drawn by script, so
// the page keeps scrolling natively. A line changes colour as a whole, a frame
// or two after it crosses the window edge. No blend, filter or mask: iOS Safari
// does not composite those against the fixed layers under the page.
//
// The spans are plain inline spans in place of the text nodes: same text, same
// order, no roles or labels, so the page reads the same to assistive tech.

// buttons light as a whole (below); the job's visually hidden labels (Dates,
// ...) have no line to light
const SKIP = 'svg, .btn, script, style, noscript, .job-meta dt'

type Item = { el: HTMLElement; top: number; bottom: number }

export function lineScanner(surface: HTMLElement) {
  let lines: HTMLElement[] = []
  let items: Item[] = []      // lines and buttons, page coordinates, by top
  let tallest = 0
  let lit = new Set<HTMLElement>()
  let key = ''

  function clear() {
    lit.forEach((el) => el.classList.remove('is-xr'))
    lit = new Set()
    const parents = new Set<Node>()
    for (const l of lines) {
      const p = l.parentNode
      if (!p) continue
      parents.add(p)
      l.replaceWith(...l.childNodes)
    }
    parents.forEach((p) => p.normalize())
    lines = []
    items = []
    key = ''
  }

  function split() {
    const tw = document.createTreeWalker(surface, NodeFilter.SHOW_TEXT, {
      acceptNode: (n) => (n.nodeValue?.trim() && !n.parentElement?.closest(SKIP) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT),
    })
    const texts: Text[] = []
    while (tw.nextNode()) texts.push(tw.currentNode as Text)
    // 1. every word (with its trailing space) in a measuring span; a hyphen is
    // a break point too (e-commerce can wrap after e-)
    const runs = texts.map((t) => {
      const words = (t.nodeValue!.match(/[^\s-]*-+|[^\s-]+\s*|\s+/g) ?? []).map((w) => {
        const s = document.createElement('span')
        s.textContent = w
        return s
      })
      t.replaceWith(...words)
      return words
    })
    // 2. one layout: the line each word sits on (its top). A bare space takes
    // the line of the word before it; text that takes no space gets none.
    const tops = runs.map((words) => {
      const out: number[] = []
      words.forEach((w, j) => {
        const r = w.getClientRects()[0]
        out.push(!w.textContent!.trim() && j > 0 ? out[j - 1] : r && r.width > 0 ? r.top : NaN)
      })
      if (out.length > 1 && !words[0].textContent!.trim()) out[0] = out[1]
      return out
    })
    // 3. the words of a run that share a line become one line span
    const same = (a: number, b: number) => (Number.isNaN(a) ? Number.isNaN(b) : Math.abs(a - b) < 2)
    runs.forEach((words, i) => {
      let j = 0
      while (j < words.length) {
        const top = tops[i][j]
        let k = j + 1
        while (k < words.length && same(top, tops[i][k])) k++
        const group = words.slice(j, k)
        const text = group.map((w) => w.textContent).join('')
        let node: Node = document.createTextNode(text)
        if (!Number.isNaN(top) && text.trim()) {
          const line = document.createElement('span')
          line.className = 'xl'
          line.appendChild(node)
          lines.push(line)
          node = line
        }
        group[0].replaceWith(node)
        group.slice(1).forEach((w) => w.remove())
        j = k
      }
    })
    // 4. where every line and button sits on the page
    const sy = scrollY
    const els = [...lines, ...surface.querySelectorAll<HTMLElement>('.btn')]
    items = els.map((el) => {
      const r = el.getBoundingClientRect()
      return { el, top: r.top + sy, bottom: r.bottom + sy }
    }).filter((it) => it.bottom > it.top).sort((a, b) => a.top - b.top)
    tallest = items.reduce((m, it) => Math.max(m, it.bottom - it.top), 0)
  }

  return {
    // after a layout: re-split when the text may have re-wrapped (width, or
    // the height once the fonts load)
    update() {
      const k = `${surface.clientWidth}x${surface.offsetHeight}`
      if (k === key) return
      clear()
      split()
      key = k
    },
    // the gantry's window, page coordinates: light what is more than half in it
    mark(top: number, bottom: number) {
      let lo = 0
      let hi = items.length
      while (lo < hi) {
        const mid = (lo + hi) >> 1
        if (items[mid].top < top - tallest) lo = mid + 1
        else hi = mid
      }
      const next = new Set<HTMLElement>()
      for (let i = lo; i < items.length && items[i].top < bottom; i++) {
        const it = items[i]
        if (Math.min(it.bottom, bottom) - Math.max(it.top, top) >= (it.bottom - it.top) / 2) next.add(it.el)
      }
      lit.forEach((el) => { if (!next.has(el)) el.classList.remove('is-xr') })
      next.forEach((el) => { if (!lit.has(el)) el.classList.add('is-xr') })
      lit = next
    },
    clear,
  }
}
