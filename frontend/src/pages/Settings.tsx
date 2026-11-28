// Settings: the drop-down under the top bar. Three parts side by side:
//   Theme     four built-in themes and four custom slots. Picking one shows it straight
//             away as a preview; Save keeps it, Done without saving puts it back.
//             A custom slot opens the colour editor, where every colour can be changed.
//   Timeline  the app-wide Gantt range, data date, financial year, and whether the
//             app says Products or Projects (admins only).
// Done saves what changed and closes; Reset puts back what's saved.
//   Profile   which profile you're using, and who it's shared with.
//   Portfolios  who each portfolio is shared with (view, or view and edit). Sharing a
//             portfolio shares every product in it. Changes here save straight away.
// Adding, renaming and removing products moved to the product menu on the Products page.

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
import { api, ApiError, type AppSettings, type Person, type Portfolio, type Profile, type User } from '../api'
import { PALETTE, ROLE_GROUPS, sameColours, THEMES, withStandard, type ColourKey, type Colours, type CustomTheme } from '../colours'
import { fonts } from '../theme'
import { Dot, Head, Swatch } from '../components/SettingsParts'
import type { Words } from '../words'

type Args = {
  on: boolean; open: boolean; tick: number; user: User | null
  profiles: Profile[]; active: Profile | null; onUse: (id: number) => void; reloadProfiles: () => void
  onPreview: (p: { colours: Colours; glass: boolean } | null) => void
  W: Words; reloadApp: () => void
}

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
type Timeline = Pick<AppSettings, 'default_gantt_from' | 'default_gantt_to' | 'data_date' | 'fy_start_month' | 'item_word'>
type Look = { colours: Colours; glass: boolean; slots: CustomTheme[] }

const error = (e: unknown) => (e instanceof ApiError ? (e.data && typeof e.data === 'object' && !('detail' in e.data) ? Object.values(e.data).flat().join(' ') : e.message) : 'Could not save. Try again.')
const four = (s: unknown): CustomTheme[] => [0, 1, 2, 3].map((i) => {
  const t = Array.isArray(s) ? s[i] : null
  return t && typeof t === 'object' && 'colours' in t ? { name: String(t.name || `Custom ${i + 1}`), colours: withStandard(t.colours) } : null
})

export function useSettings(a: Args): { body: ReactNode; actions: ReactNode; done: () => Promise<boolean> } {
  const admin = !!a.user?.is_staff
  const canEdit = a.active?.my_access === 'owner' || a.active?.my_access === 'edit'
  const saved: Look = { colours: withStandard(a.active?.colours as Partial<Colours>), glass: a.active?.moving_glass ?? true, slots: four(a.active?.custom_themes) }

  const [look, setLook] = useState<Look | null>(null) // unsaved theme changes
  const [editing, setEditing] = useState<number | null>(null) // the custom slot open in the colour editor
  const [role, setRole] = useState<ColourKey>('bg')
  const [settings, setSettings] = useState<AppSettings | null>(null)
  const [timeline, setTimeline] = useState<Timeline | null>(null) // unsaved timeline changes
  const [people, setPeople] = useState<Person[]>([])
  const [shareWith, setShareWith] = useState<number | ''>('')
  const [shareEdit, setShareEdit] = useState(false)
  const [portfolios, setPortfolios] = useState<Portfolio[]>([])
  const [pfId, setPfId] = useState<number | null>(null)
  const [pfWith, setPfWith] = useState<number | ''>('')
  const [pfEdit, setPfEdit] = useState(false)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')

  useEffect(() => {
    if (!a.on) return
    api<AppSettings>('settings/').then(setSettings).catch(() => {})
    api<Person[]>('users/').then(setPeople).catch(() => {})
    api<Portfolio[]>('portfolios/').then(setPortfolios).catch(() => {})
  }, [a.on, a.tick])

  // Closing the drop-down drops anything unsaved (the app drops the colour preview too).
  const [wasOpen, setWasOpen] = useState(a.open)
  if (wasOpen !== a.open) {
    setWasOpen(a.open)
    if (!a.open) { setLook(null); setTimeline(null); setEditing(null); setMsg('') }
  }

  const cur = look ?? saved
  const change = (next: Look) => { setLook(next); a.onPreview({ colours: next.colours, glass: next.glass }) }
  const pickColours = (colours: Colours) => change({ ...cur, colours })
  const setColour = (c: string) => {
    if (editing === null) return
    const colours = { ...cur.colours, [role]: c.toUpperCase() }
    const slots = cur.slots.map((s, i) => (i === editing ? { name: s?.name ?? `Custom ${i + 1}`, colours } : s))
    change({ ...cur, colours, slots })
  }
  const openSlot = (i: number) => {
    const slot = cur.slots[i]
    if (slot) { pickColours(slot.colours); setEditing(editing === i ? null : i); return }
    // An empty slot starts from the colours showing now.
    const slots = cur.slots.map((s, j) => (j === i ? { name: `Custom ${i + 1}`, colours: cur.colours } : s))
    change({ ...cur, slots })
    setEditing(i)
  }
  const renameSlot = (i: number, name: string) => change({ ...cur, slots: cur.slots.map((s, j) => (j === i && s ? { ...s, name } : s)) })
  const clearSlot = (i: number) => { change({ ...cur, slots: cur.slots.map((s, j) => (j === i ? null : s)) }); setEditing(null) }

  const tl: Timeline | null = timeline ?? settings
  const dirty = !!look || !!timeline

  // Done saves anything changed, then closes. It stays open if the save fails.
  const save = async (): Promise<boolean> => {
    if (!dirty) return true
    setBusy(true); setMsg('')
    try {
      if (look && a.active && canEdit) await api(`profiles/${a.active.id}/`, { method: 'PATCH', body: { colours: look.colours, moving_glass: look.glass, custom_themes: look.slots } })
      if (timeline && admin) setSettings(await api<AppSettings>('settings/', { method: 'PATCH', body: timeline }))
      setLook(null); setTimeline(null); setEditing(null)
      a.reloadProfiles()
      if (timeline) a.reloadApp()
      return true
    } catch (e) {
      setMsg(error(e))
      return false
    } finally {
      setBusy(false)
    }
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

  // Portfolios: changes save straight away, like profile sharing.
  const pf = portfolios.find((p) => p.id === pfId) ?? portfolios[0] ?? null
  const pfCall = async (path: string, method: string, body?: unknown) => {
    try {
      const p = await api<Portfolio | undefined>(path, { method, body })
      setPortfolios(await api<Portfolio[]>('portfolios/'))
      if (p) setPfId(p.id)
      a.reloadApp()
    } catch (e) { setMsg(error(e)) }
  }

  const field = { size: 'small' as const, fullWidth: true, slotProps: { inputLabel: { shrink: true } } }
  const personName = (id: number) => people.find((p) => p.id === id)?.name ?? `Person ${id}`
  const mine = a.active?.my_access === 'owner'
  const tile = (pressed: boolean) => ({
    display: 'grid', justifyItems: 'stretch', alignContent: 'start', gap: '5px', p: '6px', border: 1, borderColor: pressed ? 'primary.main' : 'divider', boxShadow: pressed ? 'inset 0 0 0 1px' : 'none',
    color: 'inherit', textAlign: 'left', minWidth: 0, font: 'inherit', '&:hover': { borderColor: 'text.secondary' },
    '& .tn': { fontSize: 11.5, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' },
  })
  const slotLabel = { fontFamily: fonts.mono, fontSize: 10.5, color: 'text.secondary', textTransform: 'uppercase', letterSpacing: '.06em', mt: 1.25, mb: 0.6 } as const
  const slot = editing !== null ? cur.slots[editing] : null

  const themeSection = (
    <Box sx={{ minWidth: 0 }}>
      <Head title="Theme" note={canEdit ? 'Pick one. The page below changes as you click.' : 'This profile is shared with you to use. Save a copy (under Profile) to change its theme.'} />
      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '6px' }}>
        {THEMES.map((t) => (
          <ButtonBase key={t.name} disabled={!canEdit} aria-pressed={sameColours(cur.colours, t.colours)} onClick={() => { setEditing(null); pickColours(t.colours) }} sx={tile(sameColours(cur.colours, t.colours))}>
            <Swatch c={t.colours} /><span className="tn">{t.name}</span>
          </ButtonBase>
        ))}
      </Box>
      <Typography sx={slotLabel}>Custom</Typography>
      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '6px' }}>
        {cur.slots.map((s, i) => (
          <ButtonBase key={i} disabled={!canEdit} aria-pressed={editing === i || (!!s && sameColours(cur.colours, s.colours))} onClick={() => openSlot(i)}
            sx={tile(editing === i || (!!s && sameColours(cur.colours, s.colours)))}>
            <Swatch c={s?.colours} empty={!s} />
            <Box component="span" className="tn" sx={{ color: s ? 'inherit' : 'text.secondary' }}>{s ? `${s.name}${editing === i ? '' : ' · edit'}` : 'Empty slot'}</Box>
          </ButtonBase>
        ))}
      </Box>
      {slot && editing !== null && (
        <Box sx={{ mt: 1.5, pt: 1.25, borderTop: 1, borderColor: 'divider' }}>
          <Stack direction="row" sx={{ gap: 1, alignItems: 'center', mb: 1 }}>
            <TextField size="small" label="Slot name" value={slot.name} onChange={(e) => renameSlot(editing, e.target.value)} slotProps={{ inputLabel: { shrink: true } }} sx={{ flex: 1 }} />
            <Button variant="text" onClick={() => clearSlot(editing)} sx={{ color: 'text.secondary' }}>Empty this slot</Button>
          </Stack>
          {ROLE_GROUPS.map((g) => (
            <Box key={g.title} sx={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: '2px 4px', mb: 0.5 }}>
              {g.roles.map((r) => (
                <ButtonBase key={r.key} onClick={() => setRole(r.key)} aria-pressed={role === r.key}
                  sx={{ justifyContent: 'flex-start', gap: 0.75, px: 0.75, py: 0.5, font: 'inherit', fontSize: 12.5, textAlign: 'left', border: 1,
                    borderColor: role === r.key ? 'primary.main' : 'transparent', '&:hover': { bgcolor: 'surface.raise' } }}>
                  <Dot c={cur.colours[r.key]} size={14} />
                  <Box component="span" sx={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{r.key === 'product' ? a.W.Many : r.label}</Box>
                </ButtonBase>
              ))}
            </Box>
          ))}
          <Stack direction="row" useFlexGap sx={{ flexWrap: 'wrap', gap: 0.75, alignItems: 'center', mt: 1 }}>
            {PALETTE.map(([c, name]) => (
              <ButtonBase key={c} title={`${name} ${c}`} aria-label={`${name} ${c}`} onClick={() => setColour(c)}
                sx={{ outline: cur.colours[role] === c ? '2px solid' : 'none', outlineColor: 'primary.main', outlineOffset: 2 }}>
                <Dot c={c} size={22} />
              </ButtonBase>
            ))}
            <Box component="label" sx={{ display: 'flex', alignItems: 'center', gap: 0.75, fontSize: 12.5, ml: 1, cursor: 'pointer' }}>
              Custom
              <Box component="input" type="color" value={cur.colours[role].slice(0, 7).toLowerCase()} onChange={(e: React.ChangeEvent<HTMLInputElement>) => setColour(e.target.value)}
                sx={{ width: 30, height: 22, p: 0, border: 1, borderColor: 'surface.strong', bgcolor: 'transparent', cursor: 'pointer' }} />
            </Box>
          </Stack>
        </Box>
      )}
      {canEdit && <FormControlLabel sx={{ mt: 1 }} control={<Switch size="small" checked={cur.glass} onChange={(e) => change({ ...cur, glass: e.target.checked })} />}
        label={<Typography sx={{ fontSize: 13 }}>Moving glass on the home wall</Typography>} />}
    </Box>
  )

  const timelineSection = (
    <Box sx={{ minWidth: 0 }}>
      <Head title="Timeline and naming" note={`${admin ? 'For everyone. Saved with Done.' : 'For everyone. Only admins can change these.'} Exports keep the spreadsheet's column names.`} />
      {tl && (
        <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 1.5 }}>
          <TextField {...field} disabled={!admin} type="date" label="Gantt from" value={tl.default_gantt_from} onChange={(e) => setTimeline({ ...tl, default_gantt_from: e.target.value })} />
          <TextField {...field} disabled={!admin} type="date" label="Gantt to" value={tl.default_gantt_to} onChange={(e) => setTimeline({ ...tl, default_gantt_to: e.target.value })} />
          <TextField {...field} disabled={!admin} type="date" label="Data date (blank = today)" value={tl.data_date ?? ''} onChange={(e) => setTimeline({ ...tl, data_date: e.target.value || null })} />
          <TextField {...field} disabled={!admin} select label="Financial year starts" value={tl.fy_start_month} onChange={(e) => setTimeline({ ...tl, fy_start_month: Number(e.target.value) })}>
            {MONTHS.map((m, i) => <MenuItem key={m} value={i + 1}>{m}</MenuItem>)}
          </TextField>
          <TextField {...field} disabled={!admin} select label="Call them" value={tl.item_word} onChange={(e) => setTimeline({ ...tl, item_word: e.target.value as Timeline['item_word'] })}>
            <MenuItem value="Product">Products</MenuItem>
            <MenuItem value="Project">Projects</MenuItem>
          </TextField>
        </Box>
      )}
    </Box>
  )

  const profileSection = a.active && (
    <Box sx={{ minWidth: 0 }}>
      <Head title="Profile" note="Your colours and filters. Share one, or use one shared with you." />
      <Stack spacing={1.25}>
        <Stack direction="row" sx={{ gap: 1 }}>
          <TextField {...field} select label="Using" value={a.active.id} onChange={(e) => a.onUse(Number(e.target.value))}>
            {a.profiles.map((p) => (
              <MenuItem key={p.id} value={p.id}>{p.name}{p.my_access === 'owner' ? '' : ` (${p.owner.name})`}</MenuItem>
            ))}
          </TextField>
          {mine && <TextField {...field} label="Name" defaultValue={a.active.name} key={`n${a.active.id}`}
            onBlur={(e) => { const name = e.target.value.trim(); if (name && name !== a.active?.name) patchProfile({ name }) }} />}
        </Stack>
        {mine ? <>
          <Box sx={{ fontSize: 13 }}>
            <Box component="span" sx={{ color: 'text.secondary', mr: 1 }}>Shared with</Box>
            {a.active.shares.length === 0 && !a.active.shared_with_everyone && 'Nobody yet'}
            {a.active.shared_with_everyone && 'Everyone'}
          </Box>
          {a.active.shares.map((s) => (
            <Stack key={s.id} direction="row" sx={{ alignItems: 'center', gap: 1, fontSize: 13 }}>
              <Box sx={{ flex: 1 }}>{personName(s.user)} <Box component="span" sx={{ color: 'text.secondary' }}>· {s.can_edit ? 'can edit' : 'can use'}</Box></Box>
              <Button variant="text" onClick={() => unshare(s.user)} sx={{ color: 'text.secondary' }}>Stop</Button>
            </Stack>
          ))}
          <Stack direction="row" useFlexGap sx={{ alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
            <TextField size="small" select label="Share with" value={shareWith} onChange={(e) => setShareWith(e.target.value === '' ? '' : Number(e.target.value))}
              slotProps={{ inputLabel: { shrink: true }, select: { displayEmpty: true } }} sx={{ flex: '1 1 120px' }}>
              <MenuItem value="">Pick someone</MenuItem>
              {people.filter((p) => p.id !== a.user?.id).map((p) => <MenuItem key={p.id} value={p.id}>{p.name}</MenuItem>)}
            </TextField>
            <FormControlLabel control={<Checkbox checked={shareEdit} onChange={(e) => setShareEdit(e.target.checked)} />} label={<Typography sx={{ fontSize: 13 }}>Can edit</Typography>} />
            <Button disabled={shareWith === ''} onClick={share}>Share</Button>
          </Stack>
          {admin && <FormControlLabel control={<Switch size="small" checked={a.active.shared_with_everyone} onChange={(e) => patchProfile({ shared_with_everyone: e.target.checked })} />}
            label={<Typography sx={{ fontSize: 13 }}>Share with everyone</Typography>} />}
        </> : (
          <Typography sx={{ fontSize: 13 }}>Shared by {a.active.owner.name}. You can {a.active.my_access === 'edit' ? 'use and edit' : 'use'} it.</Typography>
        )}
        <Button onClick={copy} sx={{ alignSelf: 'flex-start' }}>Save a copy</Button>
      </Stack>
    </Box>
  )

  const pfOwner = pf?.my_access === 'owner'
  const portfolioSection = (
    <Box sx={{ minWidth: 0 }}>
      <Head title="Portfolios" note={`Sharing a portfolio shares every ${a.W.one} in it. Saved straight away.`} />
      <Stack spacing={1.25}>
        <Stack sx={{ gap: 1.25 }}>
          {pf && <TextField {...field} select label="Portfolio" value={pf.id} onChange={(e) => setPfId(Number(e.target.value))}>
            {portfolios.map((p) => <MenuItem key={p.id} value={p.id}>{p.name}</MenuItem>)}
          </TextField>}
          {pf && pf.my_access !== 'view' && <TextField {...field} label="Name" defaultValue={pf.name} key={`pf${pf.id}${pf.name}`}
            onBlur={(e) => { const name = e.target.value.trim(); if (name && name !== pf.name) pfCall(`portfolios/${pf.id}/`, 'PATCH', { name }) }} />}
        </Stack>
        {pf && (pfOwner ? <>
          <Box sx={{ fontSize: 13 }}>
            <Box component="span" sx={{ color: 'text.secondary', mr: 1 }}>Shared with</Box>
            {pf.shares.length === 0 && 'Nobody yet'}
          </Box>
          {pf.shares.map((s) => (
            <Stack key={s.id} direction="row" sx={{ alignItems: 'center', gap: 1, fontSize: 13 }}>
              <Box sx={{ flex: 1 }}>{personName(s.user)} <Box component="span" sx={{ color: 'text.secondary' }}>· {s.can_edit ? 'can edit' : 'can view'}</Box></Box>
              <Button variant="text" onClick={() => pfCall(`portfolios/${pf.id}/share/`, 'DELETE', { user: s.user })} sx={{ color: 'text.secondary' }}>Stop</Button>
            </Stack>
          ))}
          <Stack direction="row" useFlexGap sx={{ alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
            <TextField size="small" select label="Share with" value={pfWith} onChange={(e) => setPfWith(e.target.value === '' ? '' : Number(e.target.value))}
              slotProps={{ inputLabel: { shrink: true }, select: { displayEmpty: true } }} sx={{ flex: '1 1 120px' }}>
              <MenuItem value="">Pick someone</MenuItem>
              {people.filter((p) => p.id !== a.user?.id).map((p) => <MenuItem key={p.id} value={p.id}>{p.name}</MenuItem>)}
            </TextField>
            <FormControlLabel control={<Checkbox checked={pfEdit} onChange={(e) => setPfEdit(e.target.checked)} />} label={<Typography sx={{ fontSize: 13 }}>Can edit</Typography>} />
            <Button disabled={pfWith === ''} onClick={() => { pfCall(`portfolios/${pf.id}/share/`, 'POST', { user: pfWith, can_edit: pfEdit }); setPfWith('') }}>Share</Button>
          </Stack>
        </> : (
          <Typography sx={{ fontSize: 13 }}>Shared with you by {pf.owner?.name ?? 'an admin'}. You can {pf.my_access === 'edit' ? 'view and edit' : 'view'} it.</Typography>
        ))}
        <Button onClick={() => pfCall('portfolios/', 'POST', { name: 'New portfolio', sort_order: portfolios.length })} sx={{ alignSelf: 'flex-start' }}>New portfolio</Button>
      </Stack>
    </Box>
  )

  const body = (
    <Box sx={{ display: 'grid', gridTemplateColumns: '1.2fr .95fr .9fr .9fr', gap: '0 28px', alignItems: 'start' }}>
      {themeSection}
      {timelineSection}
      {profileSection}
      {portfolioSection}
    </Box>
  )

  const actions = (
    <Stack direction="row" sx={{ alignItems: 'center', gap: 1.25 }}>
      {msg && <Typography role="status" sx={{ fontSize: 12, color: 'error.main', maxWidth: 280 }}>{msg}</Typography>}
      {dirty && <Typography variant="mono" sx={{ color: 'text.secondary' }}>Done saves your changes</Typography>}
      <Button disabled={!dirty || busy} onClick={() => { setLook(null); setTimeline(null); setEditing(null); a.onPreview(null) }}>Reset</Button>
    </Stack>
  )

  return { body, actions, done: save }
}
