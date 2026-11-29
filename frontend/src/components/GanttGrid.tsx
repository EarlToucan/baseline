// The table-plus-Gantt used by Portfolio and Products (Concept 27).
//
// Two panes side by side, like frozen panes in Excel (James, 28 Nov): the table on the
// left stays put while only the Gantt scrolls sideways. The two scroll up and down
// together, and the headers stick to the top. If the table is wider than the window
// leaves room for (every column showing, on a laptop), the table pane is capped so at
// least MIN_GANTT of the chart always shows, and the table gets its own sideways scroll.
//
// Every month is the same width. The Gantt header has three rows: year, quarter
// (following the financial year) and month, with every other quarter in a slightly
// lighter tone, carried down the chart so your eye can follow a column. Today is the
// lime line. The chart opens with today in view.

import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import Box from '@mui/material/Box'
import { useTheme } from '@mui/material/styles'
import { fonts } from '../theme'
import { monthBands, monthCount, MONTH_PX, quarters, xOf, years, type Range } from './gantt'

export type Col = { key: string; label: ReactNode; width: number; align?: 'right' }
export type GridRow = {
  key: string | number
  group?: ReactNode // a workstream heading row instead of cells
  cells?: ReactNode[] // one per column
  timeline?: ReactNode // bars, positioned in pixels from the start of the range
  onClick?: () => void
  onContextMenu?: (e: React.MouseEvent) => void // right-click (Products: the row menu)
  dim?: boolean // faded (used while hovering a bar to show what it depends on)
  seam?: ReactNode // drawn on the line under the row, across the table part (Products: add a row here)
  ghost?: boolean // a blank row that will be added when you let go (Products: dragging the plus down)
  className?: string
}

export const ROW_H = 38
const HEAD_H = 52
const MIN_GANTT = 320 // the least of the chart that always shows beside the table

export default function GanttGrid({ cols, rows, range, fy, today, label }: { cols: Col[]; rows: GridRow[]; range: Range | null; fy: number; today: string; label: string }) {
  const theme = useTheme()
  const wrap = useRef<HTMLDivElement>(null)
  const left = useRef<HTMLDivElement>(null)
  const right = useRef<HTMLDivElement>(null)
  const L = cols.reduce((n, c) => n + c.width, 0)
  const TW = range ? monthCount(range) * MONTH_PX : 0
  const text = theme.palette.text.primary
  const faint = `color-mix(in srgb, ${text} 7%, transparent)`
  const rule = theme.palette.divider
  const bg = theme.palette.background.default
  const qs = range ? quarters(range, fy) : []
  const nowX = range && today ? xOf(range, today) : null
  const hasChart = range !== null // the chart pane comes and goes with the range

  const [W, setW] = useState(1920)
  // A horizontal scrollbar under one pane but not the other would let the two drift
  // apart at the very bottom; pad the other pane by the difference.
  const [pad, setPad] = useState({ l: 0, r: 0 })
  useLayoutEffect(() => {
    const measure = () => {
      setW(wrap.current?.clientWidth ?? 1920)
      const hl = left.current ? left.current.offsetHeight - left.current.clientHeight : 0
      const hr = right.current ? right.current.offsetHeight - right.current.clientHeight : 0
      setPad((p) => (p.l === Math.max(0, hr - hl) && p.r === Math.max(0, hl - hr) ? p : { l: Math.max(0, hr - hl), r: Math.max(0, hl - hr) }))
    }
    const ro = new ResizeObserver(measure)
    for (const el of [wrap.current, left.current, right.current, left.current?.firstElementChild, right.current?.firstElementChild]) if (el) ro.observe(el)
    measure()
    return () => ro.disconnect()
  }, [hasChart])
  const LW = range ? Math.min(L, Math.max(240, W - MIN_GANTT)) : W

  // Keep the two panes level: whichever one scrolls, the other follows.
  useEffect(() => {
    const a = left.current, b = right.current
    if (!a || !b) return
    const follow = (from: HTMLElement, to: HTMLElement) => () => { if (to.scrollTop !== from.scrollTop) to.scrollTop = from.scrollTop }
    const fromA = follow(a, b), fromB = follow(b, a)
    // The table pane has no scrollbar of its own going down: its wheel moves the chart pane.
    const wheel = (e: WheelEvent) => {
      if (e.shiftKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return
      e.preventDefault()
      b.scrollTop += e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? b.clientHeight : 1)
    }
    a.addEventListener('scroll', fromA)
    b.addEventListener('scroll', fromB)
    a.addEventListener('wheel', wheel, { passive: false })
    return () => { a.removeEventListener('scroll', fromA); b.removeEventListener('scroll', fromB); a.removeEventListener('wheel', wheel) }
  }, [hasChart])

  // Open with today in view, a couple of months in from the left.
  const rangeKey = range ? range.from + range.to : ''
  useLayoutEffect(() => {
    if (right.current && nowX !== null) right.current.scrollLeft = Math.max(0, nowX - 2 * MONTH_PX)
    // Only when the range changes, not on every refresh.
  }, [rangeKey]) // eslint-disable-line react-hooks/exhaustive-deps

  const band = (b: { label: string; left: number; width: number; alt: boolean }, top: number, h: number, sx: object, key: string) => (
    <Box key={key} sx={{ position: 'absolute', left: b.left, width: b.width, top, height: h, display: 'flex', alignItems: 'center', pl: '6px', whiteSpace: 'nowrap', overflow: 'hidden',
      borderLeft: 1, borderColor: rule, fontFamily: fonts.mono, fontSize: 10, ...sx }}>{b.label}</Box>
  )
  const scrollbars = { scrollbarColor: `${theme.palette.text.secondary} transparent` }
  const headerRow = { display: 'flex', height: HEAD_H, position: 'sticky', top: 0, zIndex: 4, bgcolor: bg, borderBottom: 1, borderColor: rule } as const

  return (
    <Box ref={wrap} role="table" aria-label={label} sx={{ height: '100%', display: 'flex', position: 'relative' }}>
      {/* The table: frozen while the chart scrolls sideways */}
      <Box ref={left} data-scroll-y sx={{ width: LW, flex: range ? 'none' : '1 1 auto', overflowX: 'auto', overflowY: range ? 'hidden' : 'auto', position: 'relative',
        borderRight: range ? 1 : 0, borderColor: rule, ...scrollbars }}>
        <Box sx={{ width: L, minWidth: '100%', pb: `${pad.l}px` }}>
          <Box role="row" sx={headerRow}>
            {cols.map((c) => (
              <Box key={c.key} role="columnheader" sx={{ width: c.width, flex: 'none', px: '10px', pb: 1, display: 'flex', alignItems: 'flex-end', justifyContent: c.align === 'right' ? 'flex-end' : 'flex-start',
                color: 'text.secondary', fontSize: 12.5, whiteSpace: 'nowrap', overflow: 'hidden' }}>{c.label}</Box>
            ))}
          </Box>
          {rows.map((r) => r.group ? (
            <Box key={r.key} role="row" sx={{ height: ROW_H, bgcolor: 'surface.base', boxShadow: `inset 0 -1px ${faint}`, display: 'flex', alignItems: 'center', px: '10px', fontWeight: 500, fontSize: 13, whiteSpace: 'nowrap' }}>{r.group}</Box>
          ) : r.ghost ? (
            <Box key={r.key} role="row" aria-hidden sx={{ display: 'flex', height: ROW_H, color: 'text.secondary', fontStyle: 'italic',
              bgcolor: `color-mix(in srgb, ${theme.palette.primary.main} 10%, ${bg})`,
              outline: `1px dashed color-mix(in srgb, ${theme.palette.primary.main} 70%, transparent)`, outlineOffset: -3 }}>
              {cols.map((c, i) => (
                <Box key={c.key} sx={{ width: c.width, flex: 'none', display: 'flex', alignItems: 'center', px: '10px', fontSize: 13, whiteSpace: 'nowrap', overflow: 'hidden' }}>{r.cells?.[i]}</Box>
              ))}
            </Box>
          ) : (
            <Box key={r.key} role="row" className={r.className} onClick={r.onClick} onContextMenu={r.onContextMenu}
              sx={{ display: 'flex', height: ROW_H, position: 'relative', cursor: r.onClick ? 'pointer' : 'default', bgcolor: bg, boxShadow: `inset 0 -1px ${faint}`,
                '&:hover': { bgcolor: 'surface.base', zIndex: 3 }, '&:focus-within': { zIndex: 3 } }}>
              {cols.map((c, i) => (
                <Box key={c.key} role="cell" sx={{ width: c.width, flex: 'none', display: 'flex', alignItems: 'center', justifyContent: c.align === 'right' ? 'flex-end' : 'flex-start',
                  px: '10px', fontSize: 13, whiteSpace: 'nowrap', overflow: 'hidden', fontVariantNumeric: c.align === 'right' ? 'tabular-nums' : undefined,
                  '&:has(> .fill)': { p: 0 } }}>{r.cells?.[i]}</Box>
              ))}
              {r.seam}
            </Box>
          ))}
        </Box>
      </Box>

      {/* The chart: scrolls sideways on its own, and up and down for both panes */}
      {range && (
        <Box ref={right} sx={{ flex: '1 1 auto', minWidth: 0, overflow: 'auto', position: 'relative', ...scrollbars }}>
          <Box sx={{ width: TW, position: 'relative', pb: `${pad.r}px` }}>
            <Box role="row" aria-hidden sx={headerRow}>
              <Box sx={{ position: 'relative', width: TW, flex: 'none' }}>
                {years(range).map((b) => band(b, 0, 17, { fontWeight: 500, fontSize: 10.5, bgcolor: b.alt ? `color-mix(in srgb, ${text} 4%, transparent)` : 'transparent' }, 'y' + b.label))}
                {qs.map((b) => band(b, 17, 17, { bgcolor: b.alt ? faint : 'transparent' }, 'q' + b.label))}
                {monthBands(range).map((b) => band(b, 34, 18, { color: 'text.secondary', borderColor: faint }, 'm' + b.left))}
              </Box>
            </Box>
            <Box sx={{ position: 'relative' }}>
              {/* zIndex 0 keeps the grid lines and today line underneath every row */}
              <Box aria-hidden sx={{ position: 'absolute', inset: 0, pointerEvents: 'none', zIndex: 0 }}>
                {qs.filter((q) => q.alt).map((q) => <Box key={q.label} sx={{ position: 'absolute', top: 0, bottom: 0, left: q.left, width: q.width, bgcolor: `color-mix(in srgb, ${text} 3%, transparent)` }} />)}
                {monthBands(range).slice(1).map((m) => <Box key={m.left} sx={{ position: 'absolute', top: 0, bottom: 0, left: m.left, borderLeft: 1, borderColor: faint }} />)}
                {nowX !== null && nowX >= 0 && nowX <= TW && <Box sx={{ position: 'absolute', top: 0, bottom: 0, left: nowX - 1, width: 3, bgcolor: 'primary.main', zIndex: 2 }} />}
              </Box>
              {rows.map((r) => r.group ? (
                // A heading row's chart part is a light tint, so today and the grid lines show through it.
                <Box key={r.key} aria-hidden sx={{ height: ROW_H, background: `color-mix(in srgb, ${text} 6%, transparent)`, boxShadow: `inset 0 -1px ${faint}`, position: 'relative', zIndex: 1 }} />
              ) : r.ghost ? (
                <Box key={r.key} aria-hidden sx={{ height: ROW_H, boxShadow: `inset 0 -1px ${faint}` }} />
              ) : (
                <Box key={r.key} className={r.className} onClick={r.onClick}
                  sx={{ position: 'relative', height: ROW_H, zIndex: 1, cursor: r.onClick ? 'pointer' : 'default', boxShadow: `inset 0 -1px ${faint}`, opacity: r.dim ? 0.22 : 1, transition: 'opacity .15s' }}>
                  {r.timeline}
                </Box>
              ))}
            </Box>
          </Box>
        </Box>
      )}
    </Box>
  )
}
