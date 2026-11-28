// The five spreadsheet flags as pills. Red is kept for warnings: Overdue is filled,
// Behind is outlined, Late start is dashed, Complete and On track use their status colours.

import Chip from '@mui/material/Chip'
import { lighten, useTheme } from '@mui/material/styles'

const SHORT: Record<string, string> = { 'Behind baseline': 'Behind' }

export default function FlagChip({ flag }: { flag: string }) {
  const { palette } = useTheme()
  const s = palette.status
  const look: Record<string, object> = {
    Complete: { borderColor: s.completed, color: s.completed },
    Overdue: { borderColor: s.pastBaseline, bgcolor: s.pastBaseline, color: palette.error.contrastText },
    'Behind baseline': { borderColor: s.pastBaseline, color: lighten(s.pastBaseline, 0.25) },
    'Late start': { borderStyle: 'dashed', borderColor: palette.text.primary, color: palette.text.primary },
    'On track': { borderColor: lighten(s.inProgress, 0.35), color: lighten(s.inProgress, 0.45) },
  }
  if (!flag) return null
  return <Chip label={SHORT[flag] ?? flag} title={flag} sx={{ ...look[flag], '.MuiChip-label': { px: 1.25 } }} />
}
