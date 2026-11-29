// One product's activities as an editable table with a sideways-scrolling Gantt
// (Concept 27). There's no side panel any more: every field is a cell.
//
// - Click a cell and type; it saves when you leave the cell or press Enter (Escape
//   puts it back). Status, type and workstream are drop-downs; Map is a tick box.
// - Paste a column (or a block) copied from Excel into a cell and it fills that cell
//   and the ones below it (and to the right, for a block).
// - "Depends on" takes links such as "P1-02, P1-03 SS +2".
// - Hover the line between two rows: it opens around a plus. Click to add a row there,
//   or press and drag down to add several; the codes below move down.
// - Right-click a row to delete it (a second click confirms; there's no undo).
// - Click a column heading to sort, filter or hide it; Columns on the page bar brings
//   hidden ones back.
// - Hover a bar: everything it depends on stays lit, the rest fades, and the chain
//   that sets its date (its critical path) is outlined in lime.
// - readOnly (a portfolio shared with you to view): cells show but can't be changed.

import { useRef, useState, type ClipboardEvent, type ReactNode } from 'react'
import Box from '@mui/material/Box'
import ButtonBase from '@mui/material/ButtonBase'
import Checkbox from '@mui/material/Checkbox'
import Divider from '@mui/material/Divider'
import ListSubheader from '@mui/material/ListSubheader'
import Menu from '@mui/material/Menu'
import MenuItem from '@mui/material/MenuItem'
import TextField from '@mui/material/TextField'
import Typography from '@mui/material/Typography'
import { useTheme, type Theme } from '@mui/material/styles'
import type { Activity, Workstream } from '../api'
import { dependsOn, linksText } from '../editing'
import { type Field } from './fields'
import { fonts } from '../theme'
import { Bar, FlagCell } from './Bars'
import { COLUMNS, isFiltered, sortWords, valuesOf, type Column, type Filters, type View } from './columns'
import GanttGrid, { ROW_H, type Col, type GridRow } from './GanttGrid'
import { shortDate, type Range } from './gantt'
export type { Change } from './fields'
import type { Change } from './fields'
import { groups } from './groups'
import { useMenu } from './useMenu'

type Props = {
  rows: Activity[] // the rows to show, already filtered and sorted
  allRows: Activity[] // every row, for the filters' lists of values
  workstreams: Workstream[]; range: Range | null; today: string; fy: number
  view: View; onView: (v: View) => void // hidden columns, sort and filters
  fresh: number | null // the row just added: its name gets the cursor
  readOnly?: boolean
  onChange: (a: Activity, change: Change) => void
  onLinks: (a: Activity, text: string) => void
  onPaste: (a: Activity, field: string, text: string) => void
  onInsert: (after: Activity, count: number) => void
  onDelete: (a: Activity) => void
  problem: (message: string) => void
}

// One editable cell. It looks like plain text until you hover (a hairline) or click (an outline).
function Cell({ f, a, ws, autoFocus, readOnly, onCommit, onPaste }: { f: Field; a: Activity; ws: Workstream[]; autoFocus?: boolean; readOnly?: boolean; onCommit: (text: string) => void; onPaste: (text: string) => void }) {
  const [text, setText] = useState<string | null>(null)
  const raw = f.text(a)
  if (readOnly) {
    const shown = f.kind === 'check' ? (a.on_roadmap ? 'Y' : '') : f.kind === 'select' ? (f.options!(ws).find(([v]) => v === raw)?.[1] ?? raw) : (f.show?.(a) ?? raw)
    return <Box component="span" title={shown} sx={{ width: '100%', px: '10px', fontSize: 13, alignSelf: 'center', textAlign: f.kind === 'check' ? 'center' : (f.align ?? 'left'), overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{shown}</Box>
  }
  const sx = {
    width: '100%', height: '100%', px: '10px', border: 0, bgcolor: 'transparent', color: 'inherit', font: 'inherit', fontSize: 13, outline: 'none',
    textAlign: f.align ?? 'left', textOverflow: 'ellipsis', cursor: 'text',
    '&:hover': { boxShadow: (t: Theme) => `inset 0 0 0 1px ${t.palette.divider}` },
    '&:focus': { boxShadow: (t: Theme) => `inset 0 0 0 1.5px ${t.palette.primary.main}`, bgcolor: 'surface.raise' },
  }
  const paste = (e: ClipboardEvent) => {
    const t = e.clipboardData.getData('text/plain')
    if (/[\t\n]/.test(t.replace(/\r?\n$/, ''))) { e.preventDefault(); setText(null); onPaste(t) }
  }
  if (f.kind === 'select') {
    return (
      <Box component="select" aria-label={`${f.label} for ${a.code}`} value={raw} onChange={(e: React.ChangeEvent<HTMLSelectElement>) => onCommit(e.target.value)} onPaste={paste}
        sx={{ ...sx, cursor: 'pointer', appearance: 'none', '& option': { bgcolor: 'background.paper' } }}>
        {f.options!(ws).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </Box>
    )
  }
  if (f.kind === 'check') {
    return <Box component="input" type="checkbox" aria-label={`On roadmap: ${a.code}`} checked={a.on_roadmap} onChange={(e: React.ChangeEvent<HTMLInputElement>) => onCommit(e.target.checked ? 'y' : '')}
      onPaste={paste} sx={{ m: 'auto', accentColor: (t: Theme) => t.palette.primary.main, cursor: 'pointer' }} />
  }
  return (
    <Box component="input" aria-label={`${f.label} for ${a.code}`} spellCheck={false} autoFocus={autoFocus}
      value={text ?? (f.show?.(a) ?? raw)}
      onFocus={(e: React.FocusEvent<HTMLInputElement>) => { setText(f.kind === 'date' ? (raw ? shortDate(raw) : '') : raw); requestAnimationFrame(() => e.target.select()) }}
      onChange={(e: React.ChangeEvent<HTMLInputElement>) => setText(e.target.value)}
      onBlur={() => { const before = f.kind === 'date' ? (raw ? shortDate(raw) : '') : raw; if (text !== null && text !== before) onCommit(text); setText(null) }}
      onKeyDown={(e: React.KeyboardEvent<HTMLInputElement>) => {
        if (e.key === 'Enter') e.currentTarget.blur()
        if (e.key === 'Escape') { setText(null); requestAnimationFrame(() => e.currentTarget?.blur()) }
      }}
      onPaste={paste} sx={sx} />
  )
}

// The line between two rows, which opens around a plus when you hover it. The opening
// is filled with a light colour and the plus is cut out of it in the background
// colour, so it reads clearly as "add" (James, 28 Nov).
//
// Click: adds one row. Press and drag down: blank rows open up under the line as you
// go, one per row height; nothing is created until you let go. Drag back above the
// line (or press Escape) to cancel.
const MAX_ADD = 50

function Seam({ width, after, count, onDrag, onAdd }: { width: number; after: Activity; count: number | null; onDrag: (n: number | null) => void; onAdd: (n: number) => void }) {
  const { palette } = useTheme()
  const cx = 35, mid = 14, r = 9, wide = 34
  const edge = (y: number) => `C${cx - 14} ${mid} ${cx - r - 2} ${y} ${cx} ${y}C${cx + r + 2} ${y} ${cx + 14} ${mid} ${cx + wide} ${mid}`
  const lid = (y: number) => `M0 ${mid}H${cx - wide}${edge(y)}H${width}`
  // The opening between the two lids, as one closed shape (top lid out, bottom lid back).
  const eye = `M${cx - wide} ${mid}${edge(mid - r)}C${cx + 14} ${mid} ${cx + r + 2} ${mid + r} ${cx} ${mid + r}C${cx - r - 2} ${mid + r} ${cx - 14} ${mid} ${cx - wide} ${mid}Z`
  const drag = useRef<{ y: number; scroll: number; box: HTMLElement | null; moved: boolean; n: number; timer: number } | null>(null)

  const stop = (add: boolean) => {
    const d = drag.current
    if (!d) return
    window.clearInterval(d.timer)
    drag.current = null
    onDrag(null)
    if (add && d.n > 0) onAdd(d.n)
  }
  const measure = (clientY: number) => {
    const d = drag.current!
    const dy = clientY - d.y + (d.box ? d.box.scrollTop - d.scroll : 0)
    if (Math.abs(dy) > 5) d.moved = true
    d.n = !d.moved ? 1 : dy < -ROW_H / 2 ? 0 : Math.min(MAX_ADD, Math.max(1, Math.ceil(dy / ROW_H)))
    onDrag(d.moved ? d.n : null)
  }
  const tip = count === null ? `Add after ${after.code} · drag down for more`
    : count === 0 ? 'Let go to cancel' : `Let go to add ${count} ${count === 1 ? 'row' : 'rows'}`

  return (
    <Box component="button" type="button" aria-label={`Add a row after ${after.code}`} className={count !== null ? 'dragging' : undefined}
      onClick={(e: React.MouseEvent) => { e.stopPropagation(); if (e.detail === 0) onAdd(1) /* keyboard; the mouse is handled below */ }}
      onPointerDown={(e: React.PointerEvent<HTMLButtonElement>) => {
        if (e.button !== 0) return
        e.preventDefault()
        try { e.currentTarget.setPointerCapture(e.pointerId) } catch { /* no live pointer to follow: the moves still reach the button */ }
        const box = e.currentTarget.closest<HTMLElement>('[data-scroll-y]') // the table pane: it scrolls in step with the chart
        let lastY = e.clientY
        // Near the bottom of the table, keep scrolling so you can drag past what fits.
        const timer = window.setInterval(() => {
          const b = drag.current?.box
          if (!b || !drag.current?.moved) return
          const r = b.getBoundingClientRect()
          if (lastY > r.bottom - 30) { b.scrollTop += 12; measure(lastY) }
        }, 30)
        drag.current = { y: e.clientY, scroll: box?.scrollTop ?? 0, box, moved: false, n: 1, timer }
        e.currentTarget.onpointermove = (ev) => { lastY = ev.clientY; measure(ev.clientY) }
      }}
      onPointerUp={(e: React.PointerEvent<HTMLButtonElement>) => { e.currentTarget.onpointermove = null; stop(true) }}
      onPointerCancel={(e: React.PointerEvent<HTMLButtonElement>) => { e.currentTarget.onpointermove = null; stop(false) }}
      onKeyDown={(e: React.KeyboardEvent) => { if (e.key === 'Escape') stop(false) }}
      sx={{ position: 'absolute', left: 0, bottom: -7, width, height: 14, p: 0, border: 0, bgcolor: 'transparent', cursor: count !== null ? 'ns-resize' : 'pointer', zIndex: 6, touchAction: 'none',
        '& svg': { position: 'absolute', left: 0, top: -7, overflow: 'visible', opacity: 0, transition: 'opacity .15s' },
        '& .lid': { transformOrigin: `${cx}px ${mid}px`, transform: 'scaleY(.2)', transition: 'transform .18s ease-out' },
        '& .tip': { position: 'absolute', left: cx + wide + 8, top: -1, fontFamily: fonts.mono, fontSize: 11, color: 'text.secondary', bgcolor: 'background.default', px: 0.75, whiteSpace: 'nowrap', opacity: 0, transition: 'opacity .15s' },
        '&:hover svg, &:focus-visible svg, &.dragging svg, &:hover .tip, &:focus-visible .tip, &.dragging .tip': { opacity: 1 },
        '&:hover .lid, &:focus-visible .lid, &.dragging .lid': { transform: 'none' },
        '&.dragging .tip': { color: 'text.primary' },
        '&:focus-visible': { outline: 'none' },
        '@media (prefers-reduced-motion: reduce)': { '& svg, & .lid, & .tip': { transition: 'none' } } }}>
      <svg width={width} height={28} aria-hidden>
        <g className="lid">
          <path d={eye} fill={palette.text.primary} />
          <g fill="none" stroke={palette.text.secondary} strokeWidth={1.5}><path d={lid(mid - r)} /><path d={lid(mid + r)} /></g>
        </g>
        <path d={`M${cx - 4} ${mid}H${cx + 4}M${cx} ${mid - 4}V${mid + 4}`} stroke={palette.background.default} strokeWidth={2} />
      </svg>
      <span className="tip">{tip}</span>
    </Box>
  )
}

// A column heading: click it for sort, filter and hide.
function ColumnHead({ c, rows, ws, view, onView }: { c: Column; rows: Activity[]; ws: Workstream[]; view: View; onView: (v: View) => void }) {
  const menu = useMenu()
  const f = view.filters[c.key]
  const sorted = view.sort?.key === c.key ? view.sort.dir : 0
  const words = sortWords(c)
  const values = c.filter === 'values' ? valuesOf(c, rows, ws) : []
  const setFilter = (next: Filters[string] | undefined) => {
    const filters = { ...view.filters }
    if (next && isFiltered(next)) filters[c.key] = next
    else delete filters[c.key]
    onView({ ...view, filters })
  }
  const ticked = (v: string) => !f?.values || f.values.includes(v)
  const toggle = (v: string) => {
    const now = f?.values ?? values
    const next = now.includes(v) ? now.filter((x) => x !== v) : [...now, v]
    setFilter(next.length === values.length ? undefined : { values: next })
  }
  return (
    <>
      <ButtonBase onClick={menu.open} aria-haspopup="menu" title={`Sort, filter or hide ${c.label}`}
        sx={{ font: 'inherit', color: isFiltered(f) || sorted ? 'text.primary' : 'inherit', gap: '3px', maxWidth: '100%', '&:hover': { color: 'text.primary', textDecoration: 'underline' } }}>
        <Box component="span" sx={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{c.label}</Box>
        {sorted !== 0 && <Box component="span" aria-label={sorted > 0 ? words[0] : words[1]}>{sorted > 0 ? '↑' : '↓'}</Box>}
        {isFiltered(f) && <Box component="span" aria-label="filtered" sx={{ width: 6, height: 6, bgcolor: 'primary.main', flex: 'none' }} />}
      </ButtonBase>
      <Menu anchorEl={menu.el} open={!!menu.el} onClose={menu.close} slotProps={{ list: { dense: true, sx: { minWidth: 220 } } }}>
        <ListSubheader sx={{ lineHeight: '28px', fontSize: 11, textTransform: 'uppercase', letterSpacing: '.06em', bgcolor: 'background.paper' }}>{c.label}</ListSubheader>
        {([1, -1] as const).map((dir, i) => (
          <MenuItem key={dir} selected={sorted === dir} onClick={() => { onView({ ...view, sort: sorted === dir ? null : { key: c.key, dir } }); menu.close() }}>
            Sort: {words[i]}
          </MenuItem>
        ))}
        {view.sort && <MenuItem onClick={() => { onView({ ...view, sort: null }); menu.close() }}>Back to saved order</MenuItem>}
        <Divider />
        {c.filter === 'text' ? (
          <Box sx={{ px: 2, py: 1 }} onKeyDown={(e) => e.stopPropagation()}>
            <TextField size="small" fullWidth autoFocus placeholder="Show rows containing…" value={f?.text ?? ''} onChange={(e) => setFilter({ text: e.target.value })}
              slotProps={{ htmlInput: { 'aria-label': `Show rows whose ${c.label} contains` } }} />
          </Box>
        ) : values.map((v) => (
          <MenuItem key={v} onClick={() => toggle(v)} sx={{ py: 0 }}>
            <Checkbox size="small" checked={ticked(v)} sx={{ p: 0.5, ml: -0.75, mr: 0.5 }} />{v}
          </MenuItem>
        ))}
        {isFiltered(f) && <MenuItem onClick={() => setFilter(undefined)}>Clear filter</MenuItem>}
        <Divider />
        <MenuItem onClick={() => { onView({ ...view, hidden: [...view.hidden, c.key] }); menu.close() }}>Hide column</MenuItem>
      </Menu>
    </>
  )
}

export function ActivityGrid(p: Props) {
  const [hover, setHover] = useState<number | null>(null)
  const [adding, setAdding] = useState<{ after: number; n: number } | null>(null) // rows being dragged open
  const [rowMenu, setRowMenu] = useState<{ a: Activity; x: number; y: number; sure: boolean } | null>(null) // right-click
  const shown = COLUMNS.filter((c) => !p.view.hidden.includes(c.key))
  const cols: Col[] = shown.map((c) => ({ key: c.key, width: c.width, align: c.align,
    label: <ColumnHead c={c} rows={p.allRows} ws={p.workstreams} view={p.view} onView={p.onView} /> }))
  const L = Math.max(cols.reduce((n, c) => n + c.width, 0), 120)
  const lit = hover !== null ? dependsOn(p.rows, hover) : null

  const commit = (a: Activity, f: Field, text: string) => {
    if (f.kind === 'links') return p.onLinks(a, text)
    const change = f.read!(text, p.workstreams)
    if (typeof change === 'string') p.problem(`${a.code}: ${change}`)
    else p.onChange(a, change)
  }

  const out: GridRow[] = []
  for (const [ws, items] of groups(p.rows)) {
    out.push({ key: `g${ws}`, group: `${ws} · ${items.length} ${items.length === 1 ? 'activity' : 'activities'}` })
    for (const a of items) {
      const cells: ReactNode[] = shown.map((c) => {
        if (c.key === 'code') return <Box key="code" component="span" sx={{ fontFamily: fonts.mono, fontSize: 12, color: 'text.secondary' }}>{a.code}</Box>
        if (c.key === 'flag') return <FlagCell key="flag" flag={a.flag} />
        const f = c.field!
        return (
          <Box key={f.key} className="fill" sx={{ width: '100%', height: '100%', display: 'flex' }}>
            <Cell key={a.id + f.key + a.version} f={f} a={a} ws={p.workstreams} autoFocus={f.key === 'name' && p.fresh === a.id} readOnly={p.readOnly}
              onCommit={(t) => commit(a, f, t)} onPaste={(t) => p.onPaste(a, f.key, t)} />
          </Box>
        )
      })
      const onPath = lit?.critical.has(a.id)
      out.push({
        key: a.id, cells,
        dim: !!lit && hover !== a.id && !lit.all.has(a.id),
        // Right-click: the row menu. Inside a cell you're typing in, the browser's own menu (copy, paste) stays.
        onContextMenu: p.readOnly ? undefined : (e) => {
          if ((e.target as HTMLElement).closest('input, textarea')) return
          e.preventDefault()
          setRowMenu({ a, x: e.clientX, y: e.clientY, sure: false })
        },
        className: onPath ? 'critical' : undefined,
        seam: p.readOnly ? undefined : <Seam width={L} after={a} count={adding?.after === a.id ? adding.n : null}
          onDrag={(n) => setAdding(n === null ? null : { after: a.id, n })} onAdd={(n) => p.onInsert(a, n)} />,
        timeline: p.range && (
          <Box sx={{ position: 'absolute', inset: 0, ...(onPath && { '& > div:first-of-type': { outline: '2px solid', outlineColor: 'primary.main', outlineOffset: 2 } }) }}>
            <Bar range={p.range} start={a.start} end={a.end} baseline={a.baseline_end} status={a.status} percent={a.percent_complete} milestone={a.type === 'Milestone'}
              label={`${a.code} ${a.name}${a.predecessors.length ? ` · depends on ${linksText(a)}` : ''}`}
              onEnter={() => setHover(a.id)} onLeave={() => setHover(null)} />
          </Box>
        ),
      })
      // The blank rows being dragged open under this one: shown, not created yet.
      if (adding?.after === a.id) {
        for (let i = 0; i < adding.n; i++) {
          out.push({ key: `new${i}`, ghost: true, cells: shown.map((c) => (
            c.key === 'code' ? <Box key="code" component="span" sx={{ fontFamily: fonts.mono, fontSize: 12 }}>+{i + 1}</Box>
              : c.key === 'name' ? <Box key="name" component="span">New activity</Box> : null
          )) })
        }
      }
    }
  }
  if (!shown.length) return <Typography sx={{ p: 4, color: 'text.secondary' }}>Every column is hidden. Use Columns to show some again.</Typography>
  return (
    <>
      <GanttGrid label="Activities" cols={cols} rows={out} range={p.range} fy={p.fy} today={p.today} />
      <Menu open={!!rowMenu} onClose={() => setRowMenu(null)} anchorReference="anchorPosition"
        anchorPosition={rowMenu ? { top: rowMenu.y, left: rowMenu.x } : undefined}>
        <ListSubheader sx={{ fontFamily: fonts.mono, fontSize: 11, lineHeight: '28px' }}>{rowMenu?.a.code} {rowMenu?.a.name}</ListSubheader>
        {/* Deleting can't be undone, so the first click only asks. */}
        <MenuItem onClick={() => {
          if (!rowMenu) return
          if (!rowMenu.sure) return setRowMenu({ ...rowMenu, sure: true })
          p.onDelete(rowMenu.a)
          setRowMenu(null)
        }} sx={rowMenu?.sure ? { color: 'error.main', fontWeight: 500 } : undefined}>
          {rowMenu?.sure ? 'Click again to delete. This can’t be undone' : 'Delete row'}
        </MenuItem>
      </Menu>
    </>
  )
}
