// Desktop: the lens shows the X-ray copy over the real page, so a text selection
// on the page would vanish under the lens. The copy holds the same text in the
// same order, so the selection is mapped onto it by character offset and shown
// there with the CSS Custom Highlight API (styled in globals.css as xr-sel).
// (Phones need none of this: the real page's lit lines stay on top.)

export function mirrorSelection(surface: HTMLElement, copy: HTMLElement) {
  const reg = (globalThis as { CSS?: { highlights?: Map<string, unknown> } }).CSS?.highlights
  const HL = (globalThis as { Highlight?: new (...r: Range[]) => unknown }).Highlight
  if (!reg || !HL) return () => {}

  let raf = 0
  const offset = (node: Node, off: number) => {
    const r = document.createRange()
    r.setStart(surface, 0)
    r.setEnd(node, off)
    return r.toString().length
  }
  // the text node and offset in the copy at a character offset
  const at = (n: number): [Node, number] => {
    const tw = document.createTreeWalker(copy, NodeFilter.SHOW_TEXT)
    let last: Text | null = null
    while (tw.nextNode()) {
      const t = tw.currentNode as Text
      if (n <= t.length) return [t, n]
      n -= t.length
      last = t
    }
    return last ? [last, last.length] : [copy, 0]
  }

  const sync = () => {
    raf = 0
    const sel = getSelection()
    const r = sel && sel.rangeCount ? sel.getRangeAt(0) : null
    if (!r || r.collapsed || !r.intersectsNode(surface)) { reg.delete('xr-sel'); return }
    const total = surface.textContent?.length ?? 0
    const a = surface.contains(r.startContainer) ? offset(r.startContainer, r.startOffset) : 0
    const b = surface.contains(r.endContainer) ? offset(r.endContainer, r.endOffset) : total
    if (b <= a) { reg.delete('xr-sel'); return }
    const m = document.createRange()
    m.setStart(...at(a))
    m.setEnd(...at(b))
    reg.set('xr-sel', new HL(m))
  }
  const onChange = () => { if (!raf) raf = requestAnimationFrame(sync) }
  document.addEventListener('selectionchange', onChange)
  return () => {
    document.removeEventListener('selectionchange', onChange)
    cancelAnimationFrame(raf)
    reg.delete('xr-sel')
  }
}
