// Settings: the half-height panel above the home page. Four parts:
//   Colours   your profile's colours and the moving glass. Changes show straight
//             away as a preview; Save keeps them, Done without saving puts them back.
//   Timeline  the app-wide Gantt range, data date and financial year (admins only).
//   Products  add, rename or remove products. Each change saves on its own.
//   Profile   which profile you're using, and who it's shared with.

import { useEffect, useState, type ReactNode } from 'react'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import ButtonBase from '@mui/material/ButtonBase'
import Checkbox from '@mui/material/Checkbox'
import FormControlLabel from '@mui/material/FormControlLabel'
import MenuItem from '@mui/material/MenuItem'
import Stack from '@mui/material/Stack'
import Switch from '@mui/material/Switch'
import TextField from '@mui/material/TextField'
import Typography from '@mui/material/Typography'
import { api, apiAll, ApiError, type AppSettings, type Person, type Product, type Profile, type User } from '../api'
import { PALETTE, ROLE_GROUPS, STANDARD, withStandard, type ColourKey, type Colours } from '../colours'
import { fonts } from '../theme'
import { Dot, Section } from '../components/SettingsParts'

type Args = {
  on: boolean; open: boolean; tick: number; user: User | null
  profiles: Profile[]; active: Profile | null; onUse: (id: number) => void; reloadProfiles: () => void
  onPreview: (p: { colours: Colours; glass: boolean } | null) => void
}

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
type Timeline = Pick<AppSettings, 'default_gantt_from' | 'default_gantt_to' | 'data_date' | 'fy_start_month'>

const error = (e: unknown) => (e instanceof ApiError ? (e.data && typeof e.data === 'object' && !('detail' in e.data) ? Object.values(e.data).flat().join(' ') : e.message) : 'Could not save. Try again.')

export function useSettings(a: Args): { body: ReactNode; actions: ReactNode } {
  const admin = !!a.user?.is_staff
  const canEdit = a.active?.my_access === 'owner' || a.active?.my_access === 'edit'
  const saved = { colours: withStandard(a.active?.colours as Partial<Colours>), glass: a.active?.moving_glass ?? true }

  const [look, setLook] = useState<typeof saved | null>(null) // unsaved colour changes
  const [role, setRole] = useState<ColourKey>('bg')
  const [settings, setSettings] = useState<AppSettings | null>(null)
  const [timeline, setTimeline] = useState<Timeline | null>(null) // unsaved timeline changes
  const [products, setProducts] = useState<Product[]>([])
  const [names, setNames] = useState<Record<number, string>>({})
  const [removing, setRemoving] = useState<number | null>(null)
  const [people, setPeople] = useState<Person[]>([])
  const [shareWith, setShareWith] = useState<number | ''>('')
  const [shareEdit, setShareEdit] = useState(false)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')

  useEffect(() => {
    if (!a.on) return
    api<AppSettings>('settings/').then(setSettings).catch(() => {})
    apiAll<Product>('products/').then((ps) => setProducts(ps.filter((p) => !p.archived))).catch(() => {})
    api<Person[]>('users/').then(setPeople).catch(() => {})
  }, [a.on, a.tick])

  // Closing the panel drops anything unsaved (the app drops the colour preview too).
  const [wasOpen, setWasOpen] = useState(a.open)
  if (wasOpen !== a.open) {
    setWasOpen(a.open)
    if (!a.open) { setLook(null); setTimeline(null); setRemoving(null); setMsg('') }
  }

  const cur = look ?? saved
  const change = (next: typeof saved) => { setLook(next); a.onPreview(next) }
  const setColour = (c: string) => change({ ...cur, colours: { ...cur.colours, [role]: c.toUpperCase() } })
  const tl: Timeline | null = timeline ?? settings
  const dirty = !!look || !!timeline

  const save = async () => {
    setBusy(true); setMsg('')
    try {
      if (look && a.active && canEdit) await api(`profiles/${a.active.id}/`, { method: 'PATCH', body: { colours: look.colours, moving_glass: look.glass } })
      if (timeline && admin) setSettings(await api<AppSettings>('settings/', { method: 'PATCH', body: timeline }))
      setLook(null); setTimeline(null)
      a.reloadProfiles()
      setMsg('Saved.')
    } catch (e) {
      setMsg(error(e))
    } finally {
      setBusy(false)
    }
  }

  // Products save one change at a time.
  const rename = async (p: Product) => {
    const name = (names[p.id] ?? p.name).trim()
    if (!name || name === p.name) return
    try { const n = await api<Product>(`products/${p.id}/`, { method: 'PATCH', body: { name } }); setProducts((ps) => ps.map((x) => (x.id === p.id ? n : x))) } catch (e) { setMsg(error(e)) }
  }
  const remove = async (p: Product) => {
    try { await api(`products/${p.id}/`, { method: 'DELETE' }); setProducts((ps) => ps.filter((x) => x.id !== p.id)); setRemoving(null) } catch (e) { setMsg(error(e)) }
  }
  const add = async () => {
    const used = new Set(products.map((p) => p.code))
    let n = products.length + 1
    while (used.has(`P${n}`)) n++
    try {
      const p = await api<Product>('products/', { method: 'POST', body: { code: `P${n}`, name: 'New product', sort_order: n } })
      setProducts((ps) => [...ps, p]); setNames((m) => ({ ...m, [p.id]: '' }))
    } catch (e) { setMsg(error(e)) }
  }

  const share = async () => {
    if (!a.active || shareWith === '') return
    try { await api(`profiles/${a.active.id}/share/`, { method: 'POST', body: { user: shareWith, can_edit: shareEdit } }); setShareWith(''); a.reloadProfiles() } catch (e) { setMsg(error(e)) }
  }
  const unshare = async (user: number) => {
    if (!a.active) return
    try { await api(`profiles/${a.active.id}/share/`, { method: 'DELETE', body: { user } }); a.reloadProfiles() } catch (e) { setMsg(error(e)) }
  }
  const patchProfile = async (body: Partial<Profile>) => {
    if (!a.active) return
    try { await api(`profiles/${a.active.id}/`, { method: 'PATCH', body }); a.reloadProfiles() } catch (e) { setMsg(error(e)) }
  }
  const copy = async () => {
    if (!a.active) return
    try { const p = await api<Profile>(`profiles/${a.active.id}/copy/`, { method: 'POST', body: {} }); a.reloadProfiles(); a.onUse(p.id) } catch (e) { setMsg(error(e)) }
  }

  const field = { size: 'small' as const, fullWidth: true, slotProps: { inputLabel: { shrink: true } } }
  const personName = (id: number) => people.find((p) => p.id === id)?.name ?? `Person ${id}`
  const mine = a.active?.my_access === 'owner'

  const colours = (
    <Section title="Colours" note={canEdit ? 'Pick what to change, then a colour. Text on coloured bars switches between navy and white by itself.' : 'This profile is shared with you to use. Save a copy (under Profile) to change its colours.'}>
      {ROLE_GROUPS.map((g) => (
        <Box key={g.title} sx={{ mb: 1.25 }}>
          <Typography sx={{ fontSize: 12, color: 'text.secondary', mb: 0.5 }}>{g.title}</Typography>
          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr 1fr', md: 'repeat(3, 1fr)' }, gap: 0.5 }}>
            {g.roles.map((r) => (
              <ButtonBase key={r.key} disabled={!canEdit} onClick={() => setRole(r.key)} aria-pressed={role === r.key}
                sx={{ justifyContent: 'flex-start', gap: 1, px: 1, py: 0.75, font: 'inherit', fontSize: 14, textAlign: 'left', border: 1, borderRadius: 999,
                  borderColor: role === r.key && canEdit ? 'primary.main' : 'transparent', '&:hover': { bgcolor: 'surface.raise' } }}>
                <Dot c={cur.colours[r.key]} />
                <Box component="span" sx={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{r.label}</Box>
                <Box component="span" sx={{ fontFamily: fonts.mono, fontSize: 10, color: 'text.secondary', display: { xs: 'none', sm: 'inline' } }}>{cur.colours[r.key]}</Box>
              </ButtonBase>
            ))}
          </Box>
        </Box>
      ))}
      {canEdit && <>
        <Typography sx={{ fontSize: 12, color: 'text.secondary', mt: 1.5, mb: 0.75 }}>Standard colours</Typography>
        <Stack direction="row" useFlexGap sx={{ flexWrap: 'wrap', gap: 0.75 }}>
          {PALETTE.map(([c, name]) => (
            <ButtonBase key={c} title={`${name} ${c}`} aria-label={`${name} ${c}`} onClick={() => setColour(c)}
              sx={{ borderRadius: '50%', outline: cur.colours[role] === c ? '2px solid' : 'none', outlineColor: 'primary.main', outlineOffset: 2 }}>
              <Dot c={c} size={26} />
            </ButtonBase>
          ))}
        </Stack>
        <Stack direction="row" useFlexGap sx={{ alignItems: 'center', flexWrap: 'wrap', gap: 1.5, mt: 1.5 }}>
          <Stack component="label" direction="row" sx={{ alignItems: 'center', gap: 1, fontSize: 14, cursor: 'pointer' }}>
            Custom colour
            <Box component="input" type="color" value={cur.colours[role].slice(0, 7).toLowerCase()} onChange={(e: React.ChangeEvent<HTMLInputElement>) => setColour(e.target.value)}
              sx={{ width: 34, height: 24, p: 0, border: 1, borderColor: 'surface.strong', bgcolor: 'transparent', cursor: 'pointer' }} />
          </Stack>
          <Button onClick={() => change({ ...cur, colours: { ...STANDARD } })}>Reset to standard</Button>
          <FormControlLabel control={<Switch checked={cur.glass} onChange={(e) => change({ ...cur, glass: e.target.checked })} />} label="Moving glass on the home page" />
        </Stack>
      </>}
    </Section>
  )

  const timelineSection = (
    <Section title="Timeline" note={admin ? 'For everyone. Saved with Save.' : 'For everyone. Only admins can change these.'}>
      {tl && (
        <Stack spacing={1.75}>
          <TextField {...field} disabled={!admin} type="date" label="Default Gantt from" value={tl.default_gantt_from} onChange={(e) => setTimeline({ ...tl, default_gantt_from: e.target.value })} />
          <TextField {...field} disabled={!admin} type="date" label="Default Gantt to" value={tl.default_gantt_to} onChange={(e) => setTimeline({ ...tl, default_gantt_to: e.target.value })} />
          <TextField {...field} disabled={!admin} type="date" label="Data date (blank means today)" value={tl.data_date ?? ''} onChange={(e) => setTimeline({ ...tl, data_date: e.target.value || null })} />
          <TextField {...field} disabled={!admin} select label="Financial year starts" value={tl.fy_start_month} onChange={(e) => setTimeline({ ...tl, fy_start_month: Number(e.target.value) })}>
            {MONTHS.map((m, i) => <MenuItem key={m} value={i + 1}>{m}</MenuItem>)}
          </TextField>
        </Stack>
      )}
    </Section>
  )

  const productsSection = (
    <Section title="Products" note="Each change saves straight away and shows for everyone.">
      {products.map((p) => (
        <Box key={p.id} sx={{ borderBottom: 1, borderColor: 'divider', py: 0.5 }}>
          <Stack direction="row" sx={{ alignItems: 'center', gap: 1 }}>
            <Typography variant="mono" sx={{ width: 30, color: 'text.secondary' }}>{p.code}</Typography>
            <TextField variant="standard" size="small" fullWidth value={names[p.id] ?? p.name} placeholder="Product name" aria-label={`${p.code} name`}
              onChange={(e) => setNames((m) => ({ ...m, [p.id]: e.target.value }))} onBlur={() => rename(p)}
              onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur() }}
              slotProps={{ input: { disableUnderline: true, sx: { fontSize: 14 } } }} />
            <Button variant="text" onClick={() => setRemoving(removing === p.id ? null : p.id)} sx={{ color: 'text.secondary' }}>Remove</Button>
          </Stack>
          {removing === p.id && (
            <Stack direction="row" useFlexGap sx={{ alignItems: 'center', flexWrap: 'wrap', gap: 0.75, pl: 4.75, pb: 0.75 }}>
              <Typography sx={{ fontSize: 12, flex: '1 1 160px' }}>Remove {p.name}? It's hidden everywhere, and an admin can bring it back.</Typography>
              <Button color="error" variant="contained" onClick={() => remove(p)}>Remove</Button>
              <Button onClick={() => setRemoving(null)}>Keep</Button>
            </Stack>
          )}
        </Box>
      ))}
      <Button onClick={add} sx={{ mt: 1.5 }}>Add product</Button>
    </Section>
  )

  const profileSection = a.active && (
    <Section title="Profile" note="Your colours and filters live in a profile. You can share one, or use one someone shared with you.">
      <Stack spacing={1.5}>
        <TextField {...field} select label="Using" value={a.active.id} onChange={(e) => a.onUse(Number(e.target.value))}>
          {a.profiles.map((p) => (
            <MenuItem key={p.id} value={p.id}>{p.name}{p.my_access === 'owner' ? '' : ` (${p.owner.name})`}</MenuItem>
          ))}
        </TextField>
        {mine ? <>
          <TextField {...field} label="Name" defaultValue={a.active.name} key={`n${a.active.id}`}
            onBlur={(e) => { const name = e.target.value.trim(); if (name && name !== a.active?.name) patchProfile({ name }) }} />
          <Typography sx={{ fontSize: 12, color: 'text.secondary' }}>Shared with</Typography>
          {a.active.shares.length === 0 && !a.active.shared_with_everyone && <Typography sx={{ fontSize: 13 }}>Nobody yet.</Typography>}
          {a.active.shares.map((s) => (
            <Stack key={s.id} direction="row" sx={{ alignItems: 'center', gap: 1, fontSize: 14 }}>
              <Box sx={{ flex: 1 }}>{personName(s.user)} <Box component="span" sx={{ color: 'text.secondary' }}>· {s.can_edit ? 'can edit' : 'can use'}</Box></Box>
              <Button variant="text" onClick={() => unshare(s.user)} sx={{ color: 'text.secondary' }}>Stop</Button>
            </Stack>
          ))}
          <Stack direction="row" useFlexGap sx={{ alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
            <TextField size="small" select label="Share with" value={shareWith} onChange={(e) => setShareWith(e.target.value === '' ? '' : Number(e.target.value))}
              slotProps={{ inputLabel: { shrink: true }, select: { displayEmpty: true } }} sx={{ flex: '1 1 140px' }}>
              <MenuItem value="">Pick someone</MenuItem>
              {people.filter((p) => p.id !== a.user?.id).map((p) => <MenuItem key={p.id} value={p.id}>{p.name}</MenuItem>)}
            </TextField>
            <FormControlLabel control={<Checkbox checked={shareEdit} onChange={(e) => setShareEdit(e.target.checked)} />} label="Can edit" />
            <Button disabled={shareWith === ''} onClick={share}>Share</Button>
          </Stack>
          {admin && <FormControlLabel control={<Switch checked={a.active.shared_with_everyone} onChange={(e) => patchProfile({ shared_with_everyone: e.target.checked })} />} label="Share with everyone" />}
        </> : (
          <Typography sx={{ fontSize: 13 }}>Shared by {a.active.owner.name}. You can {a.active.my_access === 'edit' ? 'use and edit' : 'use'} it.</Typography>
        )}
        <Button onClick={copy} sx={{ alignSelf: 'flex-start' }}>Save a copy</Button>
      </Stack>
    </Section>
  )

  // Colours on the left; Timeline and Products side by side; Profile underneath them.
  // Tablet: Colours across the top, then Timeline | Products, then Profile. Phone: one column.
  const body = (
    <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr', lg: '2fr 1fr 1fr' },
      '& > .colours': { gridColumn: { sm: '1 / -1', lg: '1' }, gridRow: { lg: 'span 2' } },
      '& > .profile': { gridColumn: { sm: '1 / -1', lg: '2 / 4' } } }}>
      <Box className="colours" sx={{ display: 'grid' }}>{colours}</Box>
      <Box sx={{ display: 'grid' }}>{timelineSection}</Box>
      <Box sx={{ display: 'grid' }}>{productsSection}</Box>
      {profileSection && <Box className="profile" sx={{ display: 'grid' }}>{profileSection}</Box>}
    </Box>
  )

  const actions = (
    <Stack direction="row" sx={{ alignItems: 'center', gap: 1.25 }}>
      {msg && <Typography role="status" sx={{ fontSize: 12, color: msg === 'Saved.' ? 'text.secondary' : 'error.main', maxWidth: 280 }}>{msg}</Typography>}
      <Button variant="contained" color="primary" disabled={!dirty || busy} onClick={save}>Save</Button>
    </Stack>
  )

  return { body, actions }
}
