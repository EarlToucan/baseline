// The Gantt range button on a page bar: shows "Oct 26 to Mar 28" and opens two
// month pickers. It only changes what this page shows, not anyone else's view.

import { useState } from 'react'
import Button from '@mui/material/Button'
import Menu from '@mui/material/Menu'
import Stack from '@mui/material/Stack'
import TextField from '@mui/material/TextField'
import Typography from '@mui/material/Typography'
import { monthYear } from './gantt'

type Props = { from: string; to: string; prefix?: string; onChange: (p: { from?: string; to?: string }) => void; onReset: () => void }

export default function RangeButton({ from, to, prefix = '', onChange, onReset }: Props) {
  const [el, setEl] = useState<HTMLElement | null>(null)
  return (
    <>
      <Button aria-haspopup="dialog" onClick={(e) => setEl(e.currentTarget)} sx={{ display: { xs: 'none', sm: 'inline-flex' } }}>
        {prefix}{from && to ? `${monthYear(from)} to ${monthYear(to)}` : 'Gantt range'}
      </Button>
      <Menu anchorEl={el} open={!!el} onClose={() => setEl(null)}>
        <Stack spacing={1.5} sx={{ p: 2, width: 220 }}>
          <Typography variant="mono" color="text.secondary">Gantt range</Typography>
          <TextField size="small" type="month" label="From" value={from} onChange={(e) => onChange({ from: e.target.value })} slotProps={{ inputLabel: { shrink: true } }} />
          <TextField size="small" type="month" label="To" value={to} onChange={(e) => onChange({ to: e.target.value })} slotProps={{ inputLabel: { shrink: true } }} />
          <Button onClick={() => { onReset(); setEl(null) }}>Back to the default</Button>
        </Stack>
      </Menu>
    </>
  )
}
