// The pieces of a home row after the page name: the recent items, in fixed-width
// columns so they line up from row to row (the newest one bold, the next ones
// faded), and the selector on the right ("OPEN | Desk Booking App ▾").

import Box from '@mui/material/Box'
import ButtonBase from '@mui/material/ButtonBase'
import Menu from '@mui/material/Menu'
import MenuItem from '@mui/material/MenuItem'
import Typography from '@mui/material/Typography'
import { ago } from '../recent'
import { fonts } from '../theme'
import { useMenu } from './useMenu'

export const RECENT_COLUMNS = 'repeat(6, minmax(0, 168px))'

type Item = { key: number; label: string; at: number; onClick: () => void }

export function HomeRecent({ items = [], summary }: { items?: Item[]; summary?: string }) {
  if (!items.length) return summary ? <Typography sx={{ fontSize: 14, opacity: 0.75 }}>{summary}</Typography> : null
  return (
    <Box sx={{ display: 'grid', gridTemplateColumns: RECENT_COLUMNS, columnGap: 2, alignItems: 'baseline' }}>
      {items.map((it, i) => (
        <ButtonBase key={it.key} onClick={it.onClick} title={it.label}
          sx={{ justifyContent: 'flex-start', minWidth: 0, font: 'inherit', fontSize: i ? 14 : 16, fontWeight: i ? 400 : 500, opacity: i ? 0.55 : 1, gap: 0.5,
            '&:hover, &.Mui-focusVisible': { opacity: 1, textDecoration: 'underline' } }}>
          <Box component="span" sx={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{it.label}</Box>
          {i === 0 && <Box component="span" sx={{ fontFamily: fonts.mono, fontSize: 10, opacity: 0.7, flex: 'none' }}>{ago(it.at)}</Box>}
        </ButtonBase>
      ))}
    </Box>
  )
}

export function HomeSelector({ label, value, options, onPick }: { label: string; value: string; options: { value: string; label: string }[]; onPick: (v: string) => void }) {
  const menu = useMenu()
  return (
    <>
      <ButtonBase aria-haspopup="menu" onClick={menu.open}
        sx={{ display: 'flex', alignItems: 'stretch', height: 34, border: 1, borderColor: 'currentColor', font: 'inherit', fontSize: 13 }}>
        <Box component="span" sx={{ px: 1.25, display: 'flex', alignItems: 'center', fontFamily: fonts.mono, fontSize: 10.5, textTransform: 'uppercase', letterSpacing: '.06em', borderRight: 1, borderColor: 'currentColor', opacity: 0.8 }}>{label}</Box>
        <Box component="span" sx={{ px: 1.25, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1.25, minWidth: 170 }}>
          <span>{value}</span><span aria-hidden>▾</span>
        </Box>
      </ButtonBase>
      <Menu anchorEl={menu.el} open={!!menu.el} onClose={menu.close}>
        {options.map((o) => <MenuItem key={o.value} dense onClick={() => { menu.close(); onPick(o.value) }}>{o.label}</MenuItem>)}
      </Menu>
    </>
  )
}
