// The Products page: one product sheet (P1 to P20) as a page, edited right in the
// table (Concept 27; the side panel is gone). The bar holds the product name (click
// "Products / Portfolio / P1" to switch, add, rename, move or remove products), the
// Gantt range, a workstream filter, Columns (show or hide each column), Clear filters
// and sort (when any are set) and Add activity. Column headings sort and filter.
// Products in a portfolio shared with you to view only show without editing.
// The page says "Projects" instead when Settings is set to call them that.
//
// Every change saves through the API with the version the page loaded, so nobody
// overwrites someone else's edit: if someone saved first, their version shows and
// the page says so.

import { useEffect, useState, type ReactNode } from 'react'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import ButtonBase from '@mui/material/ButtonBase'
import Divider from '@mui/material/Divider'
import ListSubheader from '@mui/material/ListSubheader'
import Menu from '@mui/material/Menu'
import MenuItem from '@mui/material/MenuItem'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import useMediaQuery from '@mui/material/useMediaQuery'
import { useTheme } from '@mui/material/styles'
import { api, apiAll, ApiError, type Activity, type AppSettings, type Portfolio, type Product, type Workstream } from '../api'
import { ActivityGrid } from '../components/ActivityGrid'
import { type Change } from '../components/fields'
import Checkbox from '@mui/material/Checkbox'
import { arrange, COLUMNS, DETAIL_KEYS, type View } from '../components/columns'
import { ActivityCards } from '../components/ActivityTable'
import { monthRange } from '../components/gantt'
import RangeButton from '../components/RangeButton'
import { useMenu } from '../components/useMenu'
import { parseLinks } from '../editing'
import type { Words } from '../words'

type Args = { on: boolean; tick: number; productId: number | null; setProductId: (id: number) => void; W: Words }

function problem(e: unknown): string {
  if (!(e instanceof ApiError)) return 'Could not save. Check your connection and try again.'
  const d = e.data as Record<string, unknown> | null
  if (d && !d.detail) return Object.entries(d).map(([k, v]) => `${k.replace('_', ' ')}: ${([] as unknown[]).concat(v).join(' ')}`).join(' ')
  return e.message
}

const DETAILS_KEY = 'baseline.details' // the old Details fold: 'off' meant only ID, Activity and Flag
const HIDDEN_KEY = 'baseline.hiddenColumns'

function savedHidden(): string[] {
  try {
    const s = localStorage.getItem(HIDDEN_KEY)
    if (s) return JSON.parse(s) as string[]
    return localStorage.getItem(DETAILS_KEY) === 'off' ? DETAIL_KEYS : []
  } catch { return [] }
}

export function useProducts({ on, tick, productId, setProductId, W }: Args): { heading: ReactNode; bar: ReactNode; body: ReactNode } {
  const phone = useMediaQuery(useTheme().breakpoints.down('sm'))
  const [settings, setSettings] = useState<AppSettings | null>(null)
  const [products, setProducts] = useState<Product[]>([])
  const [portfolios, setPortfolios] = useState<Portfolio[]>([])
  const [workstreams, setWorkstreams] = useState<Workstream[]>([])
  const [rows, setRows] = useState<Activity[] | null>(null)
  const [ws, setWs] = useState('')
  const [range, setRange] = useState({ from: '', to: '' })
  const [view, setViewState] = useState<View>(() => ({ hidden: savedHidden(), sort: null, filters: {} }))
  const setView = (v: View) => { setViewState(v); try { localStorage.setItem(HIDDEN_KEY, JSON.stringify(v.hidden)) } catch { /* private window */ } }
  const colMenu = useMenu()
  const [fresh, setFresh] = useState<number | null>(null)
  const [note, setNote] = useState('')
  const [reload, setReload] = useState(0)
  const productMenu = useMenu(), wsMenu = useMenu()
  const [naming, setNaming] = useState(false) // renaming the product in the title
  const [removing, setRemoving] = useState(false)

  useEffect(() => {
    if (!on) return
    api<AppSettings>('settings/').then(setSettings).catch(() => {})
    apiAll<Product>('products/').then((ps) => setProducts(ps.filter((p) => !p.archived))).catch(() => {})
    api<Portfolio[]>('portfolios/').then(setPortfolios).catch(() => {})
    apiAll<Workstream>('workstreams/').then(setWorkstreams).catch(() => {})
  }, [on, tick])

  // With nothing picked yet, show the first product.
  useEffect(() => { if (productId === null && products.length) setProductId(products[0].id) }, [productId, products, setProductId])

  useEffect(() => {
    if (!on || productId === null) return
    apiAll<Activity>(`activities/?product=${productId}`).then(setRows).catch(() => {})
  }, [on, productId, tick, reload])

  const product = products.find((p) => p.id === productId)
  const canEdit = product?.my_access === 'owner' || product?.my_access === 'edit'
  const editable = portfolios.filter((p) => p.my_access !== 'view')
  const home = portfolios.find((p) => p.id === product?.portfolio) ?? editable[0]
  const put = (a: Activity) => setRows((rs) => rs && (rs.some((r) => r.id === a.id) ? rs.map((r) => (r.id === a.id ? a : r)) : [...rs, a]))
  const switchProduct = (id: number) => { setWs(''); setRange({ from: '', to: '' }); setRows(null); setNote(''); setProductId(id); productMenu.close() }

  // Save one change to one activity. Returns false if it didn't save.
  const change = async (a: Activity, c: Change): Promise<boolean> => {
    try {
      put(await api<Activity>(`activities/${a.id}/`, { method: 'PATCH', body: { ...c, version: a.version } }))
      return true
    } catch (e) {
      if (e instanceof ApiError && e.status === 409) {
        put((e.data as { current: Activity }).current)
        setNote(`Someone else saved ${a.code} just before you, so it now shows their version. Make your change again if you still need it.`)
      } else setNote(`${a.code}: ${problem(e)}`)
      return false
    }
  }

  // "P1-02, P1-03 SS +2": add, change and remove links to match.
  const setLinks = async (a: Activity, text: string) => {
    const { links, bad } = parseLinks(text)
    const byCode = new Map((rows ?? []).map((r) => [r.code.toUpperCase(), r]))
    const unknown = links.filter((l) => !byCode.has(l.code)).map((l) => l.code)
    if (bad.length || unknown.length) { setNote(`${a.code}: couldn't read ${[...bad, ...unknown].map((x) => `"${x}"`).join(', ')}. Use codes like P1-02, with FS, SS, FF or SF and a lag like +2 if needed.`); return }
    try {
      const want = new Map(links.map((l) => [byCode.get(l.code)!.id, l]))
      for (const p of a.predecessors) {
        const w = want.get(p.id)
        if (!w) await api(`links/${p.link}/`, { method: 'DELETE' })
        else if (w.type !== p.type || w.lag_days !== p.lag_days) await api(`links/${p.link}/`, { method: 'PATCH', body: { type: w.type, lag_days: w.lag_days } })
        want.delete(p.id)
      }
      for (const [id, l] of want) await api('links/', { method: 'POST', body: { predecessor: id, successor: a.id, type: l.type, lag_days: l.lag_days } })
      setNote('')
    } catch (e) {
      setNote(`${a.code}: ${problem(e)}`)
    }
    setReload((n) => n + 1)
  }

  // A block copied from Excel: fills down (and across) from the cell it was pasted into.
  const paste = async (a: Activity, key: string, text: string) => {
    const shown = COLUMNS.filter((c) => c.field && !view.hidden.includes(c.key)).map((c) => c.field!)
    const lines = text.replace(/\r/g, '').replace(/\n$/, '').split('\n').map((l) => l.split('\t'))
    const order = visible
    const start = order.findIndex((r) => r.id === a.id), col = shown.findIndex((f) => f.key === key)
    const problems: string[] = []
    let saved = 0
    for (let i = 0; i < lines.length; i++) {
      const row = order[start + i]
      if (!row) { problems.push(`${lines.length - i} more rows than the table has`); break }
      let c: Change = {}, linkText: string | null = null
      lines[i].forEach((cell, j) => {
        const f = shown[col + j]
        if (!f) return
        if (f.kind === 'links') { linkText = cell; return }
        const r = f.read!(cell, workstreams)
        if (typeof r === 'string') problems.push(`${row.code}: ${r}`)
        else c = { ...c, ...r }
      })
      if (Object.keys(c).length && await change(row, c)) saved++
      if (linkText !== null) await setLinks(row, linkText)
    }
    setNote(problems.length ? `Pasted into ${saved} ${saved === 1 ? 'row' : 'rows'}. ${problems.slice(0, 3).join(' ')}` : '')
  }

  // Add a row at the end, or `count` rows straight after `after` (each after the one before).
  // Right-click > Delete row. Links to and from it go too; the other codes stay as they are.
  const remove = async (a: Activity) => {
    try {
      await api(`activities/${a.id}/`, { method: 'DELETE' })
      setNote(`Deleted ${a.code} ${a.name}.`)
    } catch (e) { setNote(`${a.code}: ${problem(e)}`) }
    setReload((n) => n + 1)
  }

  const add = async (after?: Activity, count = 1) => {
    if (productId === null) return
    const w = after ? undefined : workstreams.find((x) => x.name === ws)?.id
    let prev = after, first: Activity | null = null, made = 0
    try {
      for (let i = 0; i < count; i++) {
        const a: Activity = await api<Activity>('activities/', { method: 'POST', body: { product: productId, name: 'New activity', type: 'Activity', status: 'Not started', on_roadmap: true, ...(prev ? { insert_after: prev.id } : { workstream: w ?? null }) } })
        first ??= a; prev = a; made++
        if (!after) put(a)
      }
      setNote('')
    } catch (e) { setNote(`${made ? `Added ${made} of ${count} rows. ` : ''}${problem(e)}`) }
    if (first) setFresh(first.id)
    if (after) setReload((n) => n + 1) // codes below moved down
  }

  // Products are added, renamed and removed from the product menu.
  const addProduct = async () => {
    productMenu.close()
    const used = new Set(products.map((p) => p.code))
    let n = products.length + 1
    while (used.has(`P${n}`)) n++
    try {
      const p = await api<Product>('products/', { method: 'POST', body: { code: `P${n}`, name: `New ${W.one}`, sort_order: n, portfolio: (home?.my_access !== 'view' ? home : editable[0])?.id ?? null } })
      setProducts((ps) => [...ps, p]); switchProduct(p.id); setNaming(true)
    } catch (e) { setNote(problem(e)) }
  }
  const rename = async (name: string) => {
    setNaming(false)
    if (!product || !name.trim() || name.trim() === product.name) return
    try { const p = await api<Product>(`products/${product.id}/`, { method: 'PATCH', body: { name: name.trim() } }); setProducts((ps) => ps.map((x) => (x.id === p.id ? p : x))) } catch (e) { setNote(problem(e)) }
  }
  const move = async (to: Portfolio) => {
    productMenu.close()
    if (!product) return
    try { const p = await api<Product>(`products/${product.id}/`, { method: 'PATCH', body: { portfolio: to.id } }); setProducts((ps) => ps.map((x) => (x.id === p.id ? p : x))) } catch (e) { setNote(problem(e)) }
  }
  const removeProduct = async () => {
    setRemoving(false)
    if (!product) return
    try {
      await api(`products/${product.id}/`, { method: 'DELETE' })
      const rest = products.filter((p) => p.id !== product.id)
      setProducts(rest)
      if (rest.length) switchProduct(rest[0].id)
    } catch (e) { setNote(problem(e)) }
  }

  const from = range.from || product?.gantt_from?.slice(0, 7) || settings?.default_gantt_from.slice(0, 7) || ''
  const to = range.to || product?.gantt_to?.slice(0, 7) || settings?.default_gantt_to.slice(0, 7) || ''
  const gantt = from && to && from <= to ? monthRange(from, to) : null
  const today = settings?.today ?? ''
  const names = [...new Set((rows ?? []).map((r) => r.workstream_name || 'No workstream'))]
  const inWs = (rows ?? []).filter((r) => !ws || (r.workstream_name || 'No workstream') === ws)
  const visible = arrange(inWs, view, workstreams)
  const nFilters = Object.keys(view.filters).length
  const toggleColumn = (key: string) => setView({ ...view, hidden: view.hidden.includes(key) ? view.hidden.filter((k) => k !== key) : [...view.hidden, key] })

  const byPortfolio = [...products.reduce((m, p) => m.set(p.portfolio_name, [...(m.get(p.portfolio_name) ?? []), p]), new Map<string, Product[]>())]

  const heading = (
    <Box sx={{ flex: '0 1 auto', minWidth: 0, pb: 1.75, pr: 1.25 }}>
      <ButtonBase aria-haspopup="menu" onClick={productMenu.open} sx={{ font: 'inherit', mb: 0.75, '&:hover': { textDecoration: 'underline' } }}>
        <Typography variant="mono" sx={{ fontSize: 12 }}>{W.Many}{product?.portfolio_name ? ` / ${product.portfolio_name}` : ''} / {product?.code ?? '…'} ▾</Typography>
      </ButtonBase>
      {naming
        ? <Box component="input" autoFocus defaultValue={product?.name} aria-label={`${W.One} name`} onBlur={(e: React.FocusEvent<HTMLInputElement>) => rename(e.target.value)}
            onKeyDown={(e: React.KeyboardEvent<HTMLInputElement>) => { if (e.key === 'Enter') e.currentTarget.blur(); if (e.key === 'Escape') setNaming(false) }}
            sx={{ typography: 'h2', display: 'block', width: '100%', minWidth: 320, p: 0, border: 0, borderBottom: '2px solid', borderColor: 'currentColor', bgcolor: 'transparent', color: 'inherit', outline: 'none' }} />
        : <Typography variant="h2" component="h1" sx={{ overflowWrap: 'anywhere' }}>{product?.name ?? W.Many}</Typography>}
      {removing && product && (
        <Stack direction="row" useFlexGap sx={{ alignItems: 'center', gap: 0.75, mt: 1, flexWrap: 'wrap' }}>
          <Typography sx={{ fontSize: 13 }}>Remove {product.name}? It's hidden everywhere, and an admin can bring it back.</Typography>
          <Button variant="contained" onClick={removeProduct}>Remove</Button>
          <Button onClick={() => setRemoving(false)}>Keep</Button>
        </Stack>
      )}
      <Menu anchorEl={productMenu.el} open={!!productMenu.el} onClose={productMenu.close}>
        {byPortfolio.flatMap(([name, ps]) => [
          ...(byPortfolio.length > 1 ? [<ListSubheader key={`h${name}`} sx={{ lineHeight: '30px', fontSize: 11, textTransform: 'uppercase', letterSpacing: '.06em', bgcolor: 'background.paper' }}>{name || 'No portfolio'}</ListSubheader>] : []),
          ...ps.map((p) => (
            <MenuItem key={p.id} dense selected={p.id === productId} onClick={() => switchProduct(p.id)}>
              <Typography variant="mono" sx={{ width: 40, color: 'text.secondary' }}>{p.code}</Typography>{p.name}
              {p.my_access === 'view' && <Typography variant="mono" sx={{ ml: 'auto', pl: 2, fontSize: 10.5, color: 'text.secondary' }}>VIEW</Typography>}
            </MenuItem>
          )),
        ])}
        <Divider />
        <MenuItem dense disabled={!editable.length} onClick={addProduct}>New {W.one}{home && home.my_access !== 'view' ? ` in ${home.name}` : ''}</MenuItem>
        <MenuItem dense disabled={!product || !canEdit} onClick={() => { productMenu.close(); setNaming(true) }}>Rename {product?.name}</MenuItem>
        {canEdit && editable.filter((p) => p.id !== product?.portfolio).map((p) => (
          <MenuItem key={`m${p.id}`} dense onClick={() => move(p)}>Move to {p.name}</MenuItem>
        ))}
        <MenuItem dense disabled={!product || !canEdit} onClick={() => { productMenu.close(); setRemoving(true) }}>Remove {product?.name}</MenuItem>
      </Menu>
    </Box>
  )

  const bar = (
    <Stack direction="row" useFlexGap sx={{ flex: '1 1 auto', justifyContent: { md: 'flex-end' }, alignItems: 'center', flexWrap: 'wrap', gap: 0.75, pb: 1.75 }}>
      <RangeButton prefix="Gantt: " from={from} to={to} onChange={(p) => setRange((r) => ({ from: p.from ?? (r.from || from), to: p.to ?? (r.to || to) }))} onReset={() => setRange({ from: '', to: '' })} />
      <Button aria-haspopup="menu" onClick={wsMenu.open}>Workstream: {ws || 'All'}</Button>
      {(nFilters > 0 || view.sort) && (
        <Button onClick={() => setView({ ...view, filters: {}, sort: null })} title="Show every row in saved order">
          Clear {[nFilters && `${nFilters} ${nFilters === 1 ? 'filter' : 'filters'}`, view.sort && 'sort'].filter(Boolean).join(' and ')}
        </Button>
      )}
      <Button aria-haspopup="menu" onClick={colMenu.open}>Columns{view.hidden.length ? `: ${COLUMNS.length - view.hidden.length} of ${COLUMNS.length}` : ''}</Button>
      <Menu anchorEl={colMenu.el} open={!!colMenu.el} onClose={colMenu.close} slotProps={{ list: { dense: true } }}>
        <MenuItem onClick={() => setView({ ...view, hidden: [] })}>Show all</MenuItem>
        <MenuItem onClick={() => setView({ ...view, hidden: DETAIL_KEYS })}>Just ID, Activity and Flag</MenuItem>
        <Divider />
        {COLUMNS.map((c) => (
          <MenuItem key={c.key} onClick={() => toggleColumn(c.key)} sx={{ py: 0 }}>
            <Checkbox size="small" checked={!view.hidden.includes(c.key)} sx={{ p: 0.5, ml: -0.75, mr: 0.5 }} />{c.label}
          </MenuItem>
        ))}
      </Menu>
      {product && !canEdit
        ? <Typography variant="mono" title={`${product.portfolio_name} is shared with you to view, not to change.`} sx={{ fontSize: 12, px: 1 }}>View only</Typography>
        : <Button variant="contained" onClick={() => add()}>Add activity</Button>}
      <Menu anchorEl={wsMenu.el} open={!!wsMenu.el} onClose={wsMenu.close}>
        {['', ...names].map((w) => <MenuItem key={w} dense selected={ws === w} onClick={() => { setWs(w); wsMenu.close() }}>{w || 'All workstreams'}</MenuItem>)}
      </Menu>
    </Stack>
  )

  const body = rows === null ? null : (
    <Box sx={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
      {note && (
        <Box role="status" sx={{ display: 'flex', alignItems: 'center', gap: 1.5, px: 4, py: 0.75, fontSize: 13, borderBottom: 1, borderColor: 'divider', bgcolor: 'surface.base', flex: 'none' }}>
          <Box sx={{ width: 8, height: 8, bgcolor: 'error.main', flex: 'none' }} />
          <Box sx={{ flex: 1 }}>{note}</Box>
          <Button variant="text" onClick={() => setNote('')}>OK</Button>
        </Box>
      )}
      <Box sx={{ flex: '1 1 auto', minHeight: 0 }}>
        {!visible.length
          ? <Typography sx={{ p: 4, color: 'text.secondary' }}>{inWs.length ? 'No rows match the filters.' : canEdit ? 'No activities yet. Use Add activity to start.' : 'No activities yet.'}</Typography>
          : phone ? <ActivityCards rows={visible} range={gantt} today={today} selected={null} onPick={() => {}} />
          : <ActivityGrid rows={visible} allRows={inWs} workstreams={workstreams} range={gantt} today={today} fy={settings?.fy_start_month ?? 4}
              view={view} onView={setView} fresh={fresh} readOnly={!canEdit} onChange={change} onLinks={setLinks} onPaste={paste} onInsert={add} onDelete={remove} problem={setNote} />}
      </Box>
    </Box>
  )

  return { heading, bar, body }
}
