// The Products page: one product sheet (P1 to P20) as a page, with editing.
// The bar holds the product name (click "Products / P1" to switch), the Gantt range, a workstream filter and Add activity. Click a row to
// edit it in the panel: on the right on desktop, under the table on tablet, full
// screen on phones.

import { useEffect, useState, type ReactNode } from 'react'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import ButtonBase from '@mui/material/ButtonBase'
import Dialog from '@mui/material/Dialog'
import Divider from '@mui/material/Divider'
import Menu from '@mui/material/Menu'
import MenuItem from '@mui/material/MenuItem'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import useMediaQuery from '@mui/material/useMediaQuery'
import { useTheme } from '@mui/material/styles'
import { api, apiAll, ApiError, type Activity, type AppSettings, type Product, type Workstream } from '../api'
import { ActivityCards, ActivityTable } from '../components/ActivityTable'
import EditPanel, { type Draft } from '../components/EditPanel'
import { monthRange } from '../components/gantt'
import RangeButton from '../components/RangeButton'
import { useMenu } from '../components/useMenu'

type Args = { on: boolean; tick: number; productId: number | null; setProductId: (id: number) => void }

const BLANK: Draft = { workstream: null, name: '', owner: '', type: 'Activity', status: 'Not started', start: null, end: null, baseline_end: null, percent_complete: null, on_roadmap: true, comments: '' }
const toDraft = (a: Activity): Draft => ({ workstream: a.workstream, name: a.name, owner: a.owner, type: a.type, status: a.status, start: a.start, end: a.end, baseline_end: a.baseline_end, percent_complete: a.percent_complete, on_roadmap: a.on_roadmap, comments: a.comments })
const same = (a: Draft, b: Draft) => JSON.stringify(a) === JSON.stringify(b)

function problem(e: unknown): string {
  if (!(e instanceof ApiError)) return 'Could not save. Check your connection and try again.'
  const d = e.data as Record<string, unknown> | null
  if (d && !d.detail) return Object.entries(d).map(([k, v]) => `${k.replace('_', ' ')}: ${([] as unknown[]).concat(v).join(' ')}`).join(' ')
  return e.message
}

export function useProducts({ on, tick, productId, setProductId }: Args): { heading: ReactNode; bar: ReactNode; body: ReactNode } {
  const phone = useMediaQuery(useTheme().breakpoints.down('sm'))
  const [settings, setSettings] = useState<AppSettings | null>(null)
  const [products, setProducts] = useState<Product[]>([])
  const [workstreams, setWorkstreams] = useState<Workstream[]>([])
  const [rows, setRows] = useState<Activity[] | null>(null)
  const [ws, setWs] = useState('')
  const [range, setRange] = useState({ from: '', to: '' })
  const [selected, setSelected] = useState<number | 'new' | null>(null)
  const [original, setOriginal] = useState<Activity | null>(null)
  const [draft, setDraft] = useState<Draft>(BLANK)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [clash, setClash] = useState<Activity | null>(null)
  const productMenu = useMenu(), wsMenu = useMenu()
  const [naming, setNaming] = useState(false) // renaming the product in the title
  const [removing, setRemoving] = useState(false)

  useEffect(() => {
    if (!on) return
    api<AppSettings>('settings/').then(setSettings).catch(() => {})
    apiAll<Product>('products/').then((ps) => setProducts(ps.filter((p) => !p.archived))).catch(() => {})
    apiAll<Workstream>('workstreams/').then(setWorkstreams).catch(() => {})
  }, [on, tick])

  // With nothing picked yet, show the first product.
  useEffect(() => { if (productId === null && products.length) setProductId(products[0].id) }, [productId, products, setProductId])

  useEffect(() => {
    if (!on || productId === null) return
    apiAll<Activity>(`activities/?product=${productId}`).then(setRows).catch(() => {})
  }, [on, productId, tick])

  const product = products.find((p) => p.id === productId)
  const latest = original && rows?.find((r) => r.id === original.id)
  const dirty = selected === 'new' ? !!draft.name.trim() : !!original && !same(draft, toDraft(original))
  const changedElsewhere = !!latest && !!original && latest.version !== original.version

  // Someone else saved the row I have open: if I haven't changed anything, just show theirs.
  if (latest && original && latest.version !== original.version && !dirty) {
    setOriginal(latest)
    setDraft(toDraft(latest))
  }

  const pick = (id: number) => {
    const a = rows?.find((r) => r.id === id)
    if (!a) return
    setSelected(id); setOriginal(a); setDraft(toDraft(a)); setClash(null); setError('')
  }
  const add = () => {
    setSelected('new'); setOriginal(null); setClash(null); setError('')
    setDraft({ ...BLANK, workstream: workstreams.find((w) => w.name === ws)?.id ?? null })
  }
  const close = () => { setSelected(null); setOriginal(null); setClash(null); setError('') }
  const switchProduct = (id: number) => { close(); setWs(''); setRange({ from: '', to: '' }); setRows(null); setProductId(id); productMenu.close() }

  const save = async (over?: Activity) => {
    if (productId === null) return
    setBusy(true); setError('')
    try {
      const body = { ...draft, product: productId }
      const a = original
        ? await api<Activity>(`activities/${original.id}/`, { method: 'PUT', body: { ...body, version: (over ?? original).version } })
        : await api<Activity>('activities/', { method: 'POST', body })
      setRows((rs) => rs && (rs.some((r) => r.id === a.id) ? rs.map((r) => (r.id === a.id ? a : r)) : [...rs, a]))
      setSelected(a.id); setOriginal(a); setDraft(toDraft(a)); setClash(null)
    } catch (e) {
      if (e instanceof ApiError && e.status === 409) setClash((e.data as { current: Activity }).current)
      else setError(problem(e))
    } finally {
      setBusy(false)
    }
  }
  const takeTheirs = () => {
    if (!clash) return
    setRows((rs) => rs && rs.map((r) => (r.id === clash.id ? clash : r)))
    setOriginal(clash); setDraft(toDraft(clash)); setClash(null)
  }
  const keepMine = () => { const c = clash; setClash(null); if (c) save(c) }

  const from = range.from || product?.gantt_from?.slice(0, 7) || settings?.default_gantt_from.slice(0, 7) || ''
  const to = range.to || product?.gantt_to?.slice(0, 7) || settings?.default_gantt_to.slice(0, 7) || ''
  const gantt = from && to && from <= to ? monthRange(from, to) : null
  const today = settings?.today ?? ''
  const names = [...new Set((rows ?? []).map((r) => r.workstream_name || 'No workstream'))]
  const shown = (rows ?? []).filter((r) => !ws || (r.workstream_name || 'No workstream') === ws)

  // Products are added, renamed and removed from the product menu (they used to live in Settings).
  const addProduct = async () => {
    productMenu.close()
    const used = new Set(products.map((p) => p.code))
    let n = products.length + 1
    while (used.has(`P${n}`)) n++
    try {
      const p = await api<Product>('products/', { method: 'POST', body: { code: `P${n}`, name: 'New product', sort_order: n } })
      setProducts((ps) => [...ps, p]); switchProduct(p.id); setNaming(true)
    } catch (e) { setError(problem(e)) }
  }
  const rename = async (name: string) => {
    setNaming(false)
    if (!product || !name.trim() || name.trim() === product.name) return
    try { const p = await api<Product>(`products/${product.id}/`, { method: 'PATCH', body: { name: name.trim() } }); setProducts((ps) => ps.map((x) => (x.id === p.id ? p : x))) } catch (e) { setError(problem(e)) }
  }
  const removeProduct = async () => {
    setRemoving(false)
    if (!product) return
    try {
      await api(`products/${product.id}/`, { method: 'DELETE' })
      const rest = products.filter((p) => p.id !== product.id)
      setProducts(rest)
      if (rest.length) switchProduct(rest[0].id)
    } catch (e) { setError(problem(e)) }
  }

  const heading = (
    <Box sx={{ flex: '0 1 auto', minWidth: 0, pb: 1.75, pr: 1.25 }}>
      <ButtonBase aria-haspopup="menu" onClick={productMenu.open} sx={{ font: 'inherit', mb: 0.75, '&:hover': { textDecoration: 'underline' } }}>
        <Typography variant="mono" sx={{ fontSize: 12 }}>Products / {product?.code ?? '…'} ▾</Typography>
      </ButtonBase>
      {naming
        ? <Box component="input" autoFocus defaultValue={product?.name} aria-label="Product name" onBlur={(e: React.FocusEvent<HTMLInputElement>) => rename(e.target.value)}
            onKeyDown={(e: React.KeyboardEvent<HTMLInputElement>) => { if (e.key === 'Enter') e.currentTarget.blur(); if (e.key === 'Escape') setNaming(false) }}
            sx={{ typography: 'h2', display: 'block', width: '100%', minWidth: 320, p: 0, border: 0, borderBottom: '2px solid', borderColor: 'currentColor', bgcolor: 'transparent', color: 'inherit', outline: 'none' }} />
        : <Typography variant="h2" component="h1" sx={{ overflowWrap: 'anywhere' }}>{product?.name ?? 'Products'}</Typography>}
      {removing && product && (
        <Stack direction="row" useFlexGap sx={{ alignItems: 'center', gap: 0.75, mt: 1, flexWrap: 'wrap' }}>
          <Typography sx={{ fontSize: 13 }}>Remove {product.name}? It's hidden everywhere, and an admin can bring it back.</Typography>
          <Button variant="contained" onClick={removeProduct}>Remove</Button>
          <Button onClick={() => setRemoving(false)}>Keep</Button>
        </Stack>
      )}
      <Menu anchorEl={productMenu.el} open={!!productMenu.el} onClose={productMenu.close}>
        {products.map((p) => (
          <MenuItem key={p.id} dense selected={p.id === productId} onClick={() => switchProduct(p.id)}>
            <Typography variant="mono" sx={{ width: 36, color: 'text.secondary' }}>{p.code}</Typography>{p.name}
          </MenuItem>
        ))}
        <Divider />
        <MenuItem dense onClick={addProduct}>New product</MenuItem>
        <MenuItem dense disabled={!product} onClick={() => { productMenu.close(); setNaming(true) }}>Rename {product?.name}</MenuItem>
        <MenuItem dense disabled={!product} onClick={() => { productMenu.close(); setRemoving(true) }}>Remove {product?.name}</MenuItem>
      </Menu>
    </Box>
  )

  const bar = (
    <Stack direction="row" useFlexGap sx={{ flex: '1 1 auto', justifyContent: { md: 'flex-end' }, alignItems: 'center', flexWrap: 'wrap', gap: 0.75, pb: 1.75 }}>
      <RangeButton prefix="Gantt: " from={from} to={to} onChange={(p) => setRange((r) => ({ from: p.from ?? (r.from || from), to: p.to ?? (r.to || to) }))} onReset={() => setRange({ from: '', to: '' })} />
      <Button aria-haspopup="menu" onClick={wsMenu.open}>Workstream: {ws || 'All'}</Button>
      <Button variant="contained" onClick={add}>Add activity</Button>
      <Menu anchorEl={wsMenu.el} open={!!wsMenu.el} onClose={wsMenu.close}>
        {['', ...names].map((w) => <MenuItem key={w} dense selected={ws === w} onClick={() => { setWs(w); wsMenu.close() }}>{w || 'All workstreams'}</MenuItem>)}
      </Menu>
    </Stack>
  )

  const panel = selected !== null && (
    <EditPanel
      title={selected === 'new' ? 'New activity' : `Edit ${original?.code} · ${original?.name}`}
      draft={draft} workstreams={workstreams} today={today} busy={busy} dirty={dirty} error={error}
      clash={clash} changedElsewhere={changedElsewhere && dirty}
      onChange={(p) => setDraft((d) => ({ ...d, ...p }))} onSave={() => save()} onCancel={close}
      onTakeTheirs={takeTheirs} onKeepMine={keepMine}
    />
  )
  const list = { rows: shown, range: gantt, today, selected, onPick: pick }

  const body = rows === null ? null : (
    <Box sx={{ display: 'flex', flexDirection: { xs: 'column', lg: 'row' }, height: { lg: '100%' } }}>
      <Box sx={{ flex: '1 1 auto', minWidth: 0, overflow: { lg: 'auto' } }}>
        {!shown.length
          ? <Typography sx={{ p: 4, color: 'text.secondary' }}>No activities yet. Use Add activity to start.</Typography>
          : phone ? <ActivityCards {...list} /> : <ActivityTable {...list} />}
      </Box>
      {!phone && (
        <Box sx={{ display: { xs: selected === null ? 'none' : 'block', lg: 'block' }, flex: { lg: '0 0 360px' }, overflow: { lg: 'auto' },
          borderLeft: { lg: 1 }, borderTop: { xs: 1, lg: 0 }, borderColor: { xs: 'divider', lg: 'divider' }, bgcolor: 'surface.base' }}>
          {panel || <Typography sx={{ p: 2, color: 'text.secondary', fontSize: 13 }}>Click an activity to edit it, or use Add activity.</Typography>}
        </Box>
      )}
      <Dialog fullScreen open={phone && selected !== null} onClose={close} slotProps={{ paper: { sx: { m: 0, width: '100%' } } }}>{panel}</Dialog>
    </Box>
  )

  return { heading, bar, body }
}
