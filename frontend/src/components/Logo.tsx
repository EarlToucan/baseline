// The chosen logo (L11): BASELINE with open spacing, cut through the middle.
// BASE stays whole; the top half of LINE sits 15% of a letter ahead.
// Only the letters are drawn here; the top bar draws the line so it can run to the edge.

import { useEffect, useId, useState } from 'react'
import { fonts } from '../theme'

type Size = { W: number; cap: number; wBase: number; shift: number; tr: number }
const FS = 100

function measure(): Size {
  const c = document.createElement('canvas').getContext('2d')!
  c.font = `500 ${FS}px ${fonts.sans}`
  const tr = 0.08 * FS
  const cap = c.measureText('B').actualBoundingBoxAscent || FS * 0.72
  const wBase = c.measureText('BASE').width + tr * 4
  const wLine = c.measureText('LINE').width + tr * 3
  const shift = 0.15 * ((c.measureText('BASELINE').width + tr * 7) / 8)
  return { W: wBase + wLine + shift, cap, wBase, shift, tr }
}

export default function Logo({ height = 18 }: { height?: number }) {
  const id = useId().replace(/:/g, '')
  const [s, setS] = useState<Size>(measure)
  useEffect(() => { document.fonts?.ready.then(() => setS(measure())) }, [])
  const mid = s.cap / 2, gap = 0.03 * s.cap
  const text = (clip: string, x: number, str: string) => (
    <g clipPath={`url(#${id}${clip})`}>
      <text x={x} y={s.cap} fontFamily={fonts.sans} fontWeight={500} fontSize={FS} letterSpacing={s.tr} fill="currentColor">{str}</text>
    </g>
  )
  return (
    <svg viewBox={`0 0 ${s.W} ${s.cap}`} height={height} role="img" aria-label="Baseline" style={{ display: 'block', overflow: 'visible' }}>
      <defs>
        <clipPath id={`${id}t`}><rect x={-10} y={-20} width={s.W + 20} height={mid - gap / 2 + 20} /></clipPath>
        <clipPath id={`${id}b`}><rect x={-10} y={mid + gap / 2} width={s.W + 20} height={s.cap} /></clipPath>
      </defs>
      {text('t', 0, 'BASE')}{text('b', 0, 'BASE')}
      {text('t', s.wBase + s.shift, 'LINE')}{text('b', s.wBase, 'LINE')}
    </svg>
  )
}
