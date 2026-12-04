import qrcode from 'qrcode-generator'

/** A real QR code, drawn as heat dots in ink. */
export function Qr({ value, label, size = 132 }: { value: string; label: string; size?: number }) {
  const qr = qrcode(0, 'M')
  qr.addData(value)
  qr.make()
  const count = qr.getModuleCount()
  const quiet = 2
  const dim = count + quiet * 2
  let d = ''
  for (let r = 0; r < count; r++) {
    for (let c = 0; c < count; c++) {
      if (qr.isDark(r, c)) d += `M${c + quiet} ${r + quiet}h1v1h-1z`
    }
  }
  return (
    <svg
      viewBox={`0 0 ${dim} ${dim}`}
      width={size}
      height={size}
      role="img"
      aria-label={label}
      shapeRendering="crispEdges"
      className="block"
    >
      <path d={d} fill="currentColor" />
    </svg>
  )
}
