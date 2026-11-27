// The Portfolio page: the spreadsheet's Programme tab, one row per product and
// workstream, with a Gantt. Filters, Export CSV and the headline numbers all share
// the page bar, so the table and chart get the rest of the screen.
//
// usePortfolio returns the bar and the body separately because the carousel draws
// them in different places; they share one set of filters.

import { useEffect, useState, type ReactNode } from 'react'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Checkbox from '@mui/material/Checkbox'
import Divider from '@mui/material/Divider'
import ListItemText from '@mui/material/ListItemText'
import Menu from '@mui/material/Menu'
import MenuItem from '@mui/material/MenuItem'
import Stack from '@mui/material/Stack'
import TextField from '@mui/material/TextField'
import Typography from '@mui/material/Typography'
import { api, type AppSettings, type ProgrammeRow } from '../api'
import { monthRange, monthYear } from '../components/gantt'
import { RollupCard, RollupTable } from '../components/Rollup'

const ROADMAP = 'Roadmap items only', ALL_ITEMS = 'All items'
const WARN = ['Behind baseline', 'Overdue']

type Filters = { roadmap: boolean; products: string[]; workstream: string; from: string; to: string }

function useMenu() {
  const [el, setEl] = useState<HTMLElement | null>(null)
  return { el, open: (e: { currentTarget: HTMLElement }) => setEl(e.currentTarget), close: () => setEl(null) }
}

export function usePortfolio({ on, tick, onOpen }: { on: boolean; tick: number; onOpen: (productId: number) => void }): { bar: ReactNode; body: ReactNode } {
  const [settings, setSettings] = useState<AppSettings | null>(null)
  const [rows, setRows] = useState<ProgrammeRow[] | null>(null)
  const [f, setF] = useState<Filters>({ roadmap: true, products: [], workstream: '', from: '', to: '' })
  const set = (p: Partial<Filters>) => setF((old) => ({ ...old, ...p }))

  useEffect(() => { if (on) api<AppSettings>('settings/').then(setSettings).catch(() => {}) }, [on, tick])
  useEffect(() => {
    if (on) api<ProgrammeRow[]>(`programme/?include=${encodeURIComponent(f.roadmap ? ROADMAP : ALL_ITEMS)}`).then(setRows).catch(() => {})
  }, [on, f.roadmap, tick])

  // The Gantt range: the one picked here, else the Settings default.
  const from = f.from || settings?.default_gantt_from.slice(0, 7) || ''
  const to = f.to || settings?.default_gantt_to.slice(0, 7) || ''
  const range = from && to && from <= to ? monthRange(from, to) : null
  const today = settings?.today ?? ''

  const all = rows ?? []
  const products = [...new Map(all.map((r) => [r.code, r.product])).entries()]
  const workstreams = [...new Set(all.map((r) => r.workstream))].sort()
  const shown = all.filter((r) => (!f.products.length || f.products.includes(r.code)) && (!f.workstream || r.workstream === f.workstream))

  const productMenu = useMenu(), wsMenu = useMenu(), rangeMenu = useMenu()
  const productLabel = !f.products.length ? `All ${products.length}`
    : f.products.length === 1 ? products.find(([c]) => c === f.products[0])?.[1] ?? '1' : `${f.products.length} of ${products.length}`

  // Export CSV takes one product and one workstream, so a multi-product pick exports them all.
  const q = new URLSearchParams({ include: f.roadmap ? ROADMAP : ALL_ITEMS })
  if (f.products.length === 1) q.set('product', products.find(([c]) => c === f.products[0])?.[1] ?? '')
  if (f.workstream) q.set('workstream', f.workstream)

  const nProducts = new Set(shown.map((r) => r.code)).size
  const stats: [number, string][] = [
    [nProducts, nProducts === 1 ? 'product' : 'products'],
    [shown.length, shown.length === 1 ? 'workstream' : 'workstreams'],
    [shown.filter((r) => WARN.includes(r.flag)).length, 'behind or overdue'],
    [shown.filter((r) => r.flag === 'Late start').length, 'late start'],
  ]

  const bar = (
    <Box sx={{ flex: { xs: '1 1 100%', md: '1 1 auto' }, display: 'flex', flexWrap: 'wrap', alignItems: 'flex-end', columnGap: 3, rowGap: 1.5, pb: 1.75 }}>
      <Stack direction="row" useFlexGap sx={{ flexWrap: 'wrap', gap: 0.75 }}>
        <Button variant={f.roadmap ? 'contained' : 'outlined'} aria-pressed={f.roadmap} onClick={() => set({ roadmap: !f.roadmap })}>Roadmap only</Button>
        <Button aria-haspopup="menu" onClick={productMenu.open}>Product: {productLabel}</Button>
        <Button aria-haspopup="menu" onClick={wsMenu.open}>Workstream: {f.workstream || 'All'}</Button>
        <Button aria-haspopup="dialog" onClick={rangeMenu.open} sx={{ display: { xs: 'none', sm: 'inline-flex' } }}>
          {from && to ? `${monthYear(from)} to ${monthYear(to)}` : 'Gantt range'}
        </Button>
        <Button component="a" href={`/api/export.csv?${q}`} download>Export CSV</Button>
      </Stack>
      <Stack direction="row" useFlexGap sx={{ ml: { md: 'auto' }, flexWrap: 'wrap', columnGap: 2.5, rowGap: 0.5 }}>
        {stats.map(([n, label]) => (
          <Typography key={label} component="span" sx={{ whiteSpace: 'nowrap', fontSize: 14 }}>
            <Box component="span" sx={{ fontSize: 30, lineHeight: 1, letterSpacing: '-0.03em', mr: 0.75 }}>{n}</Box>{label}
          </Typography>
        ))}
      </Stack>

      <Menu anchorEl={productMenu.el} open={!!productMenu.el} onClose={productMenu.close}>
        <MenuItem dense selected={!f.products.length} onClick={() => set({ products: [] })}>All products</MenuItem>
        <Divider />
        {products.map(([code, name]) => {
          const on = f.products.includes(code)
          return (
            <MenuItem key={code} dense onClick={() => set({ products: on ? f.products.filter((c) => c !== code) : [...f.products, code] })}>
              <Checkbox checked={on} sx={{ p: 0, mr: 1 }} />
              <ListItemText>{name}</ListItemText>
            </MenuItem>
          )
        })}
      </Menu>
      <Menu anchorEl={wsMenu.el} open={!!wsMenu.el} onClose={wsMenu.close}>
        {['', ...workstreams].map((w) => (
          <MenuItem key={w} dense selected={f.workstream === w} onClick={() => { set({ workstream: w }); wsMenu.close() }}>{w || 'All workstreams'}</MenuItem>
        ))}
      </Menu>
      <Menu anchorEl={rangeMenu.el} open={!!rangeMenu.el} onClose={rangeMenu.close}>
        <Stack spacing={1.5} sx={{ p: 2, width: 220 }}>
          <Typography variant="mono" color="text.secondary">Gantt range</Typography>
          <TextField size="small" type="month" label="From" value={from} onChange={(e) => set({ from: e.target.value })} slotProps={{ inputLabel: { shrink: true } }} />
          <TextField size="small" type="month" label="To" value={to} onChange={(e) => set({ to: e.target.value })} slotProps={{ inputLabel: { shrink: true } }} />
          <Button onClick={() => { set({ from: '', to: '' }); rangeMenu.close() }}>Back to the default</Button>
        </Stack>
      </Menu>
    </Box>
  )

  const body = rows === null ? null
    : !shown.length ? <Typography sx={{ p: 4, color: 'text.secondary' }}>Nothing matches these filters.</Typography>
    : (
      <>
        <Box sx={{ display: { xs: 'none', sm: 'block' } }}>
          <RollupTable rows={shown} range={range} today={today} onOpen={onOpen} />
        </Box>
        <Box sx={{ display: { xs: 'block', sm: 'none' } }}>
          {shown.map((r) => <RollupCard key={r.code + r.workstream} r={r} range={range} today={today} onOpen={onOpen} />)}
        </Box>
      </>
    )

  return { bar, body }
}
