// The Export page: the spreadsheet's Export Filters and Figma Export sheets together.
// The filters, the row count and Download CSV share the page bar; the rest of the
// screen is a preview of exactly what the CSV will hold (17 columns, same names and
// order). Your filters are kept in your profile, so they're there next time.

import { useEffect, useState, type ReactNode } from 'react'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Stack from '@mui/material/Stack'
import Table from '@mui/material/Table'
import TableBody from '@mui/material/TableBody'
import TableCell from '@mui/material/TableCell'
import TableHead from '@mui/material/TableHead'
import TableRow from '@mui/material/TableRow'
import Typography from '@mui/material/Typography'
import { api, apiAll, type Product, type Profile, type Workstream } from '../api'
import FilterButton from '../components/FilterButton'
import { fonts } from '../theme'

// Same names and order as CSV_COLUMNS in backend/programme/services.py.
const CSV_COLUMNS = [
  'id', 'product', 'workstream', 'activity', 'owner', 'type', 'status', 'start', 'end',
  'baseline_end', 'variance_days', 'flag', 'start_quarter', 'end_quarter', 'start_week',
  'duration_weeks', 'status_colour',
]

// The formats the page can download. MS Project and P6 arrive with the XML export.
export const FORMATS = { csv: 'CSV for Figma' } as const
export type Format = keyof typeof FORMATS

type Key = 'include' | 'product' | 'workstream' | 'status' | 'type' | 'flag'
type Filters = Record<Key, string>
const DEFAULTS: Filters = { include: 'Roadmap items only', product: 'All', workstream: 'All', status: 'All', type: 'All', flag: 'All' }
const LABEL: Record<Key, string> = { include: 'Include', product: 'Product', workstream: 'Workstream', status: 'Status', type: 'Type', flag: 'Flag' }
const FIXED: Partial<Record<Key, string[]>> = {
  include: ['Roadmap items only', 'All items'],
  status: ['All', 'Not started', 'In progress', 'Completed'],
  type: ['All', 'Activity', 'Milestone'],
  flag: ['All', 'Complete', 'Overdue', 'Late start', 'Behind baseline', 'On track'],
}

type Args = { on: boolean; tick: number; profile: Profile | null; format: Format; setFormat: (f: Format) => void }

export function useExport({ on, tick, profile }: Args): { bar: ReactNode; body: ReactNode } {
  const [products, setProducts] = useState<string[]>([])
  const [workstreams, setWorkstreams] = useState<string[]>([])
  const [rows, setRows] = useState<Record<string, string | number>[] | null>(null)
  const [picked, setPicked] = useState<Partial<Filters>>({})
  const f: Filters = { ...DEFAULTS, ...(profile?.filters as Partial<Filters> | undefined), ...picked }
  const q = new URLSearchParams(Object.entries(f).filter(([k, v]) => v !== DEFAULTS[k as Key] || k === 'include')).toString()

  useEffect(() => {
    if (!on) return
    apiAll<Product>('products/').then((ps) => setProducts(ps.filter((p) => !p.archived).map((p) => p.name))).catch(() => {})
    apiAll<Workstream>('workstreams/').then((ws) => setWorkstreams(ws.map((w) => w.name))).catch(() => {})
  }, [on, tick])
  useEffect(() => {
    if (on) api<Record<string, string | number>[]>(`export/?${q}`).then(setRows).catch(() => {})
  }, [on, q, tick])

  const pick = (k: Key, v: string) => {
    const next = { ...picked, [k]: v }
    setPicked(next)
    // Remember the choice in my own profile (only the owner can change it).
    if (profile?.my_access === 'owner') api(`profiles/${profile.id}/`, { method: 'PATCH', body: { filters: { ...profile.filters, ...f, ...next } } }).catch(() => {})
  }
  const options = (k: Key) => FIXED[k] ?? ['All', ...(k === 'product' ? products : workstreams)]
  const n = rows?.length ?? 0

  const bar = (
    <Box sx={{ flex: { xs: '1 1 100%', md: '1 1 auto' }, display: 'flex', flexWrap: 'wrap', alignItems: 'flex-end', columnGap: 3, rowGap: 1.5, pb: 1.75 }}>
      <Stack direction="row" useFlexGap sx={{ flexWrap: 'wrap', gap: 0.75 }}>
        {(Object.keys(DEFAULTS) as Key[]).map((k) => <FilterButton key={k} label={k === 'include' ? (f[k] === 'All items' ? 'All items' : 'Roadmap only') : `${LABEL[k]}: ${f[k]}`} on={k === 'include' ? f[k] !== 'All items' : f[k] !== DEFAULTS[k]} value={f[k]} options={options(k)} onPick={(v) => pick(k, v)} />)}
        {Object.keys(DEFAULTS).some((k) => f[k as Key] !== DEFAULTS[k as Key]) && (
          <Button onClick={resetAll}>Clear filters</Button>
        )}
      </Stack>
      <Stack direction="row" sx={{ ml: { md: 'auto' }, alignItems: 'center', gap: 2 }}>
        <Typography variant="mono" sx={{ fontSize: 12 }}>{n} {n === 1 ? 'row' : 'rows'} · {CSV_COLUMNS.length} columns</Typography>
        <Button variant="contained" component="a" href={`/api/export.csv?${q}`} download>Download CSV</Button>
      </Stack>
    </Box>
  )

  function resetAll() {
    setPicked({ ...DEFAULTS })
    if (profile?.my_access === 'owner') api(`profiles/${profile.id}/`, { method: 'PATCH', body: { filters: { ...profile.filters, ...DEFAULTS } } }).catch(() => {})
  }

  const mono = { fontFamily: fonts.mono, fontSize: 12 }
  const body = rows === null ? null : (
    <Box sx={{ overflow: 'auto', height: '100%' }}>
      <Table stickyHeader size="small" aria-label="CSV preview" sx={{ '& td, & th': mono }}>
        <TableHead>
          <TableRow>{CSV_COLUMNS.map((c) => <TableCell key={c}>{c}</TableCell>)}</TableRow>
        </TableHead>
        <TableBody>
          {rows.map((r, i) => (
            <TableRow key={i}>
              {CSV_COLUMNS.map((c) => (
                <TableCell key={c}>
                  {c === 'status_colour' && r[c]
                    ? <Stack direction="row" sx={{ alignItems: 'center', gap: 0.75 }}><Box sx={{ width: 10, height: 10, bgcolor: String(r[c]) }} />{r[c]}</Stack>
                    : r[c]}
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
      {!rows.length && <Typography sx={{ p: 4, color: 'text.secondary' }}>No activities match these filters, so the CSV would only have its header row.</Typography>}
    </Box>
  )

  return { bar, body }
}
