// Small pieces of Settings: a colour sample, a theme's colour strip and a section heading.

import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import type { ColourKey, Colours } from '../colours'

export const Dot = ({ c, size = 18 }: { c: string; size?: number }) => (
  <Box component="span" sx={{ width: size, height: size, bgcolor: c, border: 1, borderColor: 'surface.strong', flex: 'none' }} />
)

// A strip of a theme's main colours.
export function Swatch({ c, empty }: { c?: Colours; empty?: boolean }) {
  const keys: ColourKey[] = ['bg', 'text', 'action', 'product', 'done']
  return (
    <Box sx={{ display: 'flex', width: '100%', height: 18, border: empty ? '1px dashed' : 0, borderColor: 'text.secondary' }}>
      {c && keys.map((k) => <Box key={k} sx={{ flex: 1, bgcolor: c[k] }} />)}
    </Box>
  )
}

export function Head({ title, note }: { title: string; note: string }) {
  return <>
    <Typography variant="h4" component="h3" sx={{ mb: 0.25 }}>{title}</Typography>
    <Typography sx={{ fontSize: 12, color: 'text.secondary', mb: 1.25 }}>{note}</Typography>
  </>
}

