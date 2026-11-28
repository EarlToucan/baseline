// The table-plus-Gantt used by Portfolio and Products (Concept 27).
//
// One scrolling box holds both. The table on the left sticks in place while the
// Gantt scrolls sideways; the header sticks to the top while the rows scroll down
// (only when there are more rows than fit). Every month is the same width. The
// header has three rows: year, quarter (following the financial year) and month,
// with every other quarter in a slightly lighter tone, carried down the chart so
// your eye can follow a column. Today is the lime line. The chart opens with today
// in view.

import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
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
  dim?: boolean // faded (used while hovering a bar to show what it depends on)
  seam?: ReactNode // drawn on the line under the row, across the table part (Products: add a row here)
  ghost?: boolean // a blank row that will be added when you let go (Products: dragging the plus down)
  className?: string
}

export const ROW_H = 38
const HEAD_H = 52

export default function GanttGrid({ cols, rows, range, fy, today, label }: { cols: Col[]; rows: GridRow[]; range: Range | null; fy: number; today: string; label: string }) {
  const theme = useTheme()
  const box = useRef<HTMLDivElement>(null)
  const L = cols.reduce((n, c) => n + c.width, 0)
  const TW = range ? monthCount(range) * MONTH_PX : 0
  const text = theme.palette.text.primary
  const faint = `color-mix(in srgb, ${text} 7%, transparent)`
  const rule = theme.palette.divider
  const bg = theme.palette.background.default
  const qs = range ? quarters(range, fy) : []
  const nowX = range && today ? xOf(range, today) : null
  // The table only stays put while it leaves room for the chart; wider than that and
  // everything scrolls together (Products with all its details showing, on a laptop).
  const [W, setW] = useState(1920)
  useLayoutEffect(() => {
    const ro = new ResizeObserver(() => setW(box.current?.clientWidth ?? 1920))
    if (box.current) ro.observe(box.current)
    return () => ro.disconnect()
  }, [])
  const stick = L <= W * 0.62

  // Open with today in view, a couple of months in from the left.
  const rangeKey = range ? range.from + range.to : ''
  useLayoutEffect(() => {
    const el = box.current
    if (el && nowX !== null && L <= el.clientWidth * 0.62) el.scrollLeft = Math.max(0, nowX - 2 * MONTH_PX)
    // Only when the range changes, not on every refresh.
  }, [rangeKey]) // eslint-disable-line react-hooks/exhaustive-deps

  const band = (b: { label: string; left: number; width: number; alt: boolean }, top: number, h: number, sx: object, key: string) => (
    <Box key={key} sx={{ position: 'absolute', left: b.left, width: b.width, top, height: h, display: 'flex', alignItems: 'center', pl: '6px', whiteSpace: 'nowrap', overflow: 'hidden',
      borderLeft: 1, borderColor: rule, fontFamily: fonts.mono, fontSize: 10, ...sx }}>{b.label}</Box>
  )

  return (
    <Box ref={box} role="table" aria-label={label} sx={{ height: '100%', overflow: 'auto', position: 'relative', scrollbarColor: `${theme.palette.text.secondary} transparent` }}>
      <Box sx={{ width: L + TW, minWidth: '100%', position: 'relative' }}>
        {/* Header */}
        <Box role="row" sx={{ display: 'flex', height: HEAD_H, position: 'sticky', top: 0, zIndex: 4, bgcolor: bg, borderBottom: 1, borderColor: rule }}>
          <Box sx={{ display: 'flex', position: stick ? 'sticky' : 'relative', left: 0, zIndex: 5, bgcolor: bg, borderRight: 1, borderColor: rule, flex: 'none' }}>
            {cols.map((c) => (
              <Box key={c.key} role="columnheader" sx={{ width: c.width, flex: 'none', px: '10px', pb: 1, display: 'flex', alignItems: 'flex-end', justifyContent: c.align === 'right' ? 'flex-end' : 'flex-start',
                color: 'text.secondary', fontSize: 12.5, whiteSpace: 'nowrap', overflow: 'hidden' }}>{c.label}</Box>
            ))}
          </Box>
          {range && (
            <Box aria-hidden sx={{ position: 'relative', width: TW, flex: 'none' }}>
              {years(range).map((b) => band(b, 0, 17, { fontWeight: 500, fontSize: 10.5, bgcolor: b.alt ? `color-mix(in srgb, ${text} 4%, transparent)` : 'transparent' }, 'y' + b.label))}
              {qs.map((b) => band(b, 17, 17, { bgcolor: b.alt ? faint : 'transparent' }, 'q' + b.label))}
              {monthBands(range).map((b) => band(b, 34, 18, { color: 'text.secondary', borderColor: faint }, 'm' + b.left))}
            </Box>
          )}
        </Box>

        {/* Body */}
        <Box sx={{ position: 'relative' }}>
          {range && (
            // zIndex 0 keeps the grid lines and today line underneath every row, so they
            // slide behind the table when the chart scrolls sideways.
            <Box aria-hidden sx={{ position: 'absolute', left: L, top: 0, bottom: 0, width: TW, pointerEvents: 'none', zIndex: 0 }}>
              {qs.filter((q) => q.alt).map((q) => <Box key={q.label} sx={{ position: 'absolute', top: 0, bottom: 0, left: q.left, width: q.width, bgcolor: `color-mix(in srgb, ${text} 3%, transparent)` }} />)}
              {monthBands(range).slice(1).map((m) => <Box key={m.left} sx={{ position: 'absolute', top: 0, bottom: 0, left: m.left, borderLeft: 1, borderColor: faint }} />)}
              {nowX !== null && nowX >= 0 && nowX <= TW && <Box sx={{ position: 'absolute', top: 0, bottom: 0, left: nowX - 1, width: 3, bgcolor: 'primary.main', zIndex: 2 }} />}
            </Box>
          )}
          {rows.map((r) => r.group ? (
            // The chart part of a heading row is a light tint, so today and the grid lines show through it.
            <Box key={r.key} role="row" sx={{ display: 'flex', height: ROW_H, background: `color-mix(in srgb, ${text} 6%, transparent)`, boxShadow: `inset 0 -1px ${faint}`, position: 'relative', zIndex: 1 }}>
              <Box sx={{ width: L, flex: 'none', position: stick ? 'sticky' : 'relative', left: 0, zIndex: 2, bgcolor: 'surface.base', borderRight: 1, borderColor: rule, boxShadow: `inset 0 -1px ${faint}`, display: 'flex', alignItems: 'center', px: '10px', fontWeight: 500, fontSize: 13, whiteSpace: 'nowrap' }}>{r.group}</Box>
            </Box>
          ) : r.ghost ? (
            <Box key={r.key} role="row" aria-hidden sx={{ display: 'flex', height: ROW_H, position: 'relative', zIndex: 1 }}>
              <Box sx={{ display: 'flex', position: stick ? 'sticky' : 'relative', left: 0, zIndex: 2, flex: 'none', color: 'text.secondary', fontStyle: 'italic',
                bgcolor: `color-mix(in srgb, ${theme.palette.primary.main} 10%, ${bg})`, borderRight: 1, borderColor: rule,
                outline: `1px dashed color-mix(in srgb, ${theme.palette.primary.main} 70%, transparent)`, outlineOffset: -3 }}>
                {cols.map((c, i) => (
                  <Box key={c.key} sx={{ width: c.width, flex: 'none', display: 'flex', alignItems: 'center', px: '10px', fontSize: 13, whiteSpace: 'nowrap', overflow: 'hidden' }}>{r.cells?.[i]}</Box>
                ))}
              </Box>
              <Box sx={{ width: TW, flex: 'none', boxShadow: `inset 0 -1px ${faint}` }} />
            </Box>
          ) : (
            <Box key={r.key} role="row" className={r.className} onClick={r.onClick}
              sx={{ display: 'flex', height: ROW_H, position: 'relative', cursor: r.onClick ? 'pointer' : 'default',
                '&:hover > .left': { bgcolor: 'surface.base' }, '&:focus-within': { zIndex: 3 }, '&:hover': { zIndex: 3 } }}>
              <Box className="left" sx={{ display: 'flex', position: stick ? 'sticky' : 'relative', left: 0, zIndex: 2, bgcolor: bg, borderRight: 1, borderColor: rule, boxShadow: `inset 0 -1px ${faint}`, flex: 'none' }}>
                {cols.map((c, i) => (
                  <Box key={c.key} role="cell" sx={{ width: c.width, flex: 'none', display: 'flex', alignItems: 'center', justifyContent: c.align === 'right' ? 'flex-end' : 'flex-start',
                    px: '10px', fontSize: 13, whiteSpace: 'nowrap', overflow: 'hidden', fontVariantNumeric: c.align === 'right' ? 'tabular-nums' : undefined,
                    '&:has(> .fill)': { p: 0 } }}>{r.cells?.[i]}</Box>
                ))}
                {r.seam}
              </Box>
              <Box sx={{ position: 'relative', width: TW, flex: 'none', zIndex: 1, boxShadow: `inset 0 -1px ${faint}`, opacity: r.dim ? 0.22 : 1, transition: 'opacity .15s' }}>{r.timeline}</Box>
            </Box>
          ))}
        </Box>
      </Box>
    </Box>
  )
}
