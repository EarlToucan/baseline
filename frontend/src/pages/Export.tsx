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
import { api, apiAll, type Portfolio, type Product, type Profile, type Workstream } from '../api'
import FilterButton from '../components/FilterButton'
import { fonts } from '../theme'
import type { Words } from '../words'

// Same names and order as CSV_COLUMNS in backend/programme/services.py.
const CSV_COLUMNS = [
  'id', 'product', 'workstream', 'activity', 'owner', 'type', 'status', 'start', 'end',
  'baseline_end', 'variance_days', 'flag', 'start_quarter', 'end_quarter', 'start_week',
  'duration_weeks', 'status_colour',
]

// The formats the page can download: the Figma CSV, or the same activities as a file
// MS Project or Primavera P6 can import (to hand a draft programme to a planner).
export const FORMATS = { csv: 'CSV for Figma', msp: 'MS Project XML', p6: 'Primavera P6 XML' } as const
const SHORT: Record<Format, string> = { csv: 'CSV', msp: 'MS Project', p6: 'P6' }
export type Format = keyof typeof FORMATS

type Key = 'include' | 'portfolio' | 'product' | 'workstream' | 'status' | 'type' | 'flag'
type Filters = Record<Key, string>
const DEFAULTS: Filters = { include: 'Roadmap items only', portfolio: 'All', product: 'All', workstream: 'All', status: 'All', type: 'All', flag: 'All' }
const FIXED: Partial<Record<Key, string[]>> = {
  include: ['Roadmap items only', 'All items'],
  status: ['All', 'Not started', 'In progress', 'Completed'],
  type: ['All', 'Activity', 'Milestone'],
  flag: ['All', 'Complete', 'Overdue', 'Late start', 'Behind baseline', 'On track'],
}

type Args = { on: boolean; tick: number; profile: Profile | null; format: Format; setFormat: (f: Format) => void; W: Words }

export function useExport({ on, tick, profile, format, setFormat, W }: Args): { bar: ReactNode; body: ReactNode } {
  const LABEL: Record<Key, string> = { include: 'Include', portfolio: 'Portfolio', product: W.One, workstream: 'Workstream', status: 'Status', type: 'Type', flag: 'Flag' }
  const [products, setProducts] = useState<Product[]>([])
  const [portfolios, setPortfolios] = useState<string[]>([])
  const [workstreams, setWorkstreams] = useState<string[]>([])
  const [rows, setRows] = useState<Record<string, string | number>[] | null>(null)
  const [picked, setPicked] = useState<Partial<Filters>>({})
  const f: Filters = { ...DEFAULTS, ...(profile?.filters as Partial<Filters> | undefined), ...picked }
  const q = new URLSearchParams(Object.entries(f).filter(([k, v]) => v !== DEFAULTS[k as Key] || k === 'include')).toString()

  useEffect(() => {
    if (!on) return
    apiAll<Product>('products/').then((ps) => setProducts(ps.filter((p) => !p.archived))).catch(() => {})
    api<Portfolio[]>('portfolios/').then((ps) => setPortfolios(ps.map((p) => p.name))).catch(() => {})
    apiAll<Workstream>('workstreams/').then((ws) => setWorkstreams(ws.map((w) => w.name))).catch(() => {})
  }, [on, tick])
  useEffect(() => {
    if (on) api<Record<string, string | number>[]>(`export/?${q}`).then(setRows).catch(() => {})
  }, [on, q, tick])
  // The XML preview, for MS Project and P6.
  const [xml, setXml] = useState<{ key: string; text: string } | null>(null)
  const xmlKey = format === 'csv' ? '' : `${format}|${q}|${tick}`
  useEffect(() => {
    if (!on || !xmlKey) return
    fetch(`/api/export.xml?kind=${format}&preview=1&${q}`, { credentials: 'same-origin' }).then((r) => r.text()).then((text) => setXml({ key: xmlKey, text })).catch(() => {})
  }, [on, xmlKey, format, q])
  const href = format === 'csv' ? `/api/export.csv?${q}` : `/api/export.xml?kind=${format}&${q}`

  const pick = (k: Key, v: string) => {
    // Picking a portfolio clears a product from another one.
    const next = { ...picked, [k]: v, ...(k === 'portfolio' && v !== 'All' && !products.some((p) => p.name === f.product && p.portfolio_name === v) ? { product: 'All' } : {}) }
    setPicked(next)
    // Remember the choice in my own profile (only the owner can change it).
    if (profile?.my_access === 'owner') api(`profiles/${profile.id}/`, { method: 'PATCH', body: { filters: { ...profile.filters, ...f, ...next } } }).catch(() => {})
  }
  const inPortfolio = products.filter((p) => f.portfolio === 'All' || p.portfolio_name === f.portfolio).map((p) => p.name)
  const options = (k: Key) => FIXED[k] ?? ['All', ...(k === 'product' ? inPortfolio : k === 'portfolio' ? portfolios : workstreams)]
  const n = rows?.length ?? 0

  const bar = (
    <Box sx={{ flex: { xs: '1 1 100%', md: '1 1 auto' }, display: 'flex', flexWrap: 'wrap', alignItems: 'flex-end', columnGap: 3, rowGap: 1.5, pb: 1.75 }}>
      <Box role="radiogroup" aria-label="Format" sx={{ display: 'flex' }}>
        {(Object.keys(FORMATS) as Format[]).map((k) => (
          <Button key={k} role="radio" aria-checked={format === k} variant={format === k ? 'contained' : 'outlined'} onClick={() => setFormat(k)} sx={{ '& + &': { ml: '-1px' } }}>{SHORT[k]}</Button>
        ))}
      </Box>
      <Stack direction="row" useFlexGap sx={{ flexWrap: 'wrap', gap: 0.75 }}>
        {(Object.keys(DEFAULTS) as Key[]).map((k) => <FilterButton key={k} label={k === 'include' ? (f[k] === 'All items' ? 'All items' : 'Roadmap only') : `${LABEL[k]}: ${f[k]}`} on={k === 'include' ? f[k] !== 'All items' : f[k] !== DEFAULTS[k]} value={f[k]} options={options(k)} onPick={(v) => pick(k, v)} />)}
        {Object.keys(DEFAULTS).some((k) => f[k as Key] !== DEFAULTS[k as Key]) && (
          <Button onClick={resetAll}>Clear filters</Button>
        )}
      </Stack>
      <Stack direction="row" sx={{ ml: { md: 'auto' }, alignItems: 'center', gap: 2 }}>
        <Typography variant="mono" sx={{ fontSize: 12 }}>{n} {n === 1 ? 'activity' : 'activities'}{format === 'csv' ? ` · ${CSV_COLUMNS.length} columns` : ''}</Typography>
        <Button variant="contained" component="a" href={href} download>Download {SHORT[format]}{format === 'csv' ? '' : ' XML'}</Button>
      </Stack>
    </Box>
  )

  function resetAll() {
    setPicked({ ...DEFAULTS })
    if (profile?.my_access === 'owner') api(`profiles/${profile.id}/`, { method: 'PATCH', body: { filters: { ...profile.filters, ...DEFAULTS } } }).catch(() => {})
  }

  const mono = { fontFamily: fonts.mono, fontSize: 12 }
  const xmlBody = format !== 'csv' && (
    <Box sx={{ overflow: 'auto', height: '100%' }}>
      <Typography sx={{ px: 4, pt: 2, pb: 1, fontSize: 13, color: 'text.secondary', maxWidth: '90ch' }}>
        {format === 'msp'
          ? `Open the downloaded file in MS Project (File > Open, then pick the .xml). Each ${W.one} becomes a summary task with its activities, dates, % complete, baseline finish and links.`
          : `Import the downloaded file in Primavera P6 (File > Import > Primavera PM XML). Each ${W.one} becomes a WBS node with its activities, dates, % complete, baseline finish and links.`}
      </Typography>
      <Box component="pre" sx={{ m: 0, px: 4, pb: 3, fontFamily: fonts.mono, fontSize: 12, lineHeight: 1.6, color: 'text.secondary', borderTop: 1, borderColor: 'divider', pt: 2 }}>
        {xml?.key === xmlKey ? xml.text.split('\n').slice(0, 400).join('\n') : 'Loading…'}
      </Box>
    </Box>
  )

  const body = rows === null ? null : xmlBody || (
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
