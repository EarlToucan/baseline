// TEMPORARY: switches between the glass iterations in glassLook.ts. Dev builds only,
// and only on the home page (where the wall is).

import Box from '@mui/material/Box'
import ButtonBase from '@mui/material/ButtonBase'
import Typography from '@mui/material/Typography'
import { GLASS_LOOKS, setGlassLook, useGlassLook } from './glassLook'

export default function GlassPicker() {
  const look = useGlassLook()
  return (
    <Box sx={{ position: 'absolute', left: 12, top: 30, zIndex: 3, p: 1, maxWidth: 'calc(100% - 24px)', bgcolor: 'surface.base', color: 'text.primary',
      border: 1, borderColor: 'surface.strong', boxShadow: '0 6px 18px rgba(18, 34, 43, .16)', display: 'grid', gap: 0.75 }}
      onPointerMove={(e) => e.stopPropagation()}>
      <Typography variant="mono" sx={{ fontSize: 10, opacity: 0.7 }}>Glass (temporary) · hover the wall to see it move</Typography>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>
        {GLASS_LOOKS.map((l, i) => (
          <ButtonBase key={l.name} onClick={() => setGlassLook(i)} aria-pressed={look === i}
            sx={{ px: 1, py: 0.5, fontSize: 12, border: 1, borderColor: look === i ? 'primary.main' : 'surface.strong',
              bgcolor: look === i ? 'primary.main' : 'transparent', color: look === i ? 'primary.contrastText' : 'inherit' }}>
            {l.name}
          </ButtonBase>
        ))}
      </Box>
      <Typography sx={{ fontSize: 11, opacity: 0.8, maxWidth: 380 }}>{GLASS_LOOKS[look].note}</Typography>
    </Box>
  )
}
