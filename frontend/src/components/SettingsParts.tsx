// Small pieces of the Settings panel: a ruled section with a title, and a colour dot.

import type { ReactNode } from 'react'
import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'

export function Section({ title, children, note }: { title: string; note?: string; children: ReactNode }) {
  return (
    <Box sx={{ p: 2, borderBottom: 1, borderRight: 1, borderColor: 'divider', minWidth: 0 }}>
      <Typography variant="h4" component="h3" sx={{ fontSize: 20, fontWeight: 400, mb: note ? 0.5 : 1.5 }}>{title}</Typography>
      {note && <Typography sx={{ fontSize: 12, color: 'text.secondary', mb: 1.5 }}>{note}</Typography>}
      {children}
    </Box>
  )
}

export const Dot = ({ c, size = 18 }: { c: string; size?: number }) => (
  <Box component="span" sx={{ width: size, height: size, borderRadius: '50%', bgcolor: c, border: 1, borderColor: 'surface.strong', flex: 'none' }} />
)

