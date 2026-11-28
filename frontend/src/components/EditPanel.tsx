// Editing one activity. Days ahead/behind and the flag update as you type, using
// the same formulas as the spreadsheet. If someone else saved the activity while
// you were editing, the save stops and asks whose version to keep.

import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Checkbox from '@mui/material/Checkbox'
import FormControlLabel from '@mui/material/FormControlLabel'
import MenuItem from '@mui/material/MenuItem'
import Slider from '@mui/material/Slider'
import Stack from '@mui/material/Stack'
import TextField from '@mui/material/TextField'
import Typography from '@mui/material/Typography'
import type { Activity, Workstream } from '../api'
import { flag, varianceDays } from '../rules'
import FlagChip from './FlagChip'

export type Draft = Pick<Activity, 'workstream' | 'name' | 'owner' | 'type' | 'status' | 'start' | 'end' | 'baseline_end' | 'percent_complete' | 'on_roadmap' | 'comments'>

type Props = {
  title: string; draft: Draft; workstreams: Workstream[]; today: string; busy: boolean; dirty: boolean
  error: string; clash: Activity | null; changedElsewhere: boolean
  onChange: (p: Partial<Draft>) => void; onSave: () => void; onCancel: () => void
  onTakeTheirs: () => void; onKeepMine: () => void
}

const date = (v: string) => v || null

export default function EditPanel(p: Props) {
  const d = p.draft
  const variance = varianceDays(d.end, d.baseline_end)
  const f = flag(d.name, d.status, d.start, d.end, variance, p.today)
  const field = { size: 'small' as const, fullWidth: true, slotProps: { inputLabel: { shrink: true }, select: { displayEmpty: true } } }
  return (
    <Box component="form" onSubmit={(e) => { e.preventDefault(); p.onSave() }} sx={{ p: 2, display: 'flex', flexDirection: 'column', gap: 1.75 }}>
      <Typography variant="h4" component="h2">{p.title}</Typography>

      {p.clash && (
        <Box role="alert" sx={{ border: 1, borderColor: 'error.main', p: 1.5 }}>
          <Typography sx={{ fontSize: 13, mb: 1 }}>Someone else saved this activity while you were editing it. Which version should stay?</Typography>
          <Stack direction="row" sx={{ gap: 0.75, flexWrap: 'wrap' }}>
            <Button onClick={p.onTakeTheirs}>Use theirs</Button>
            <Button onClick={p.onKeepMine}>Save mine over theirs</Button>
          </Stack>
        </Box>
      )}
      {!p.clash && p.changedElsewhere && (
        <Typography role="status" sx={{ fontSize: 13, color: 'text.secondary' }}>Someone else just changed this activity. If you save, you'll be asked which version to keep.</Typography>
      )}

      <TextField {...field} label="Activity" required value={d.name} onChange={(e) => p.onChange({ name: e.target.value })} />
      <TextField {...field} select label="Workstream" value={d.workstream ?? ''} onChange={(e) => p.onChange({ workstream: e.target.value === '' ? null : Number(e.target.value) })}>
        <MenuItem value="">No workstream</MenuItem>
        {p.workstreams.map((w) => <MenuItem key={w.id} value={w.id}>{w.name}</MenuItem>)}
      </TextField>
      <TextField {...field} label="Owner" value={d.owner} onChange={(e) => p.onChange({ owner: e.target.value })} />
      <Stack direction="row" sx={{ gap: 1.5 }}>
        <TextField {...field} select label="Type" value={d.type} onChange={(e) => p.onChange({ type: e.target.value })}>
          <MenuItem value="Activity">Activity</MenuItem>
          <MenuItem value="Milestone">Milestone</MenuItem>
        </TextField>
        <TextField {...field} select label="Status" value={d.status} onChange={(e) => p.onChange({ status: e.target.value })}>
          <MenuItem value="">None</MenuItem>
          {['Not started', 'In progress', 'Completed'].map((s) => <MenuItem key={s} value={s}>{s}</MenuItem>)}
        </TextField>
      </Stack>
      <Stack direction="row" sx={{ gap: 1.5 }}>
        <TextField {...field} type="date" label="Start" value={d.start ?? ''} onChange={(e) => p.onChange({ start: date(e.target.value) })} />
        <TextField {...field} type="date" label="End" value={d.end ?? ''} onChange={(e) => p.onChange({ end: date(e.target.value) })} />
      </Stack>
      <TextField {...field} type="date" label="Baseline end" value={d.baseline_end ?? ''} onChange={(e) => p.onChange({ baseline_end: date(e.target.value) })} />
      {d.type !== 'Milestone' && (
        <Box>
          <Stack direction="row" sx={{ alignItems: 'center', gap: 2 }}>
            <Slider aria-label="Percent complete" value={d.percent_complete ?? 0} step={5} min={0} max={100}
              onChange={(_, v) => p.onChange({ percent_complete: v as number })} sx={{ flex: 1 }} />
            <TextField {...field} fullWidth={false} type="number" label="% complete" value={d.percent_complete ?? ''}
              onChange={(e) => p.onChange({ percent_complete: e.target.value === '' ? null : Math.max(0, Math.min(100, Math.round(Number(e.target.value)))) })}
              slotProps={{ ...field.slotProps, htmlInput: { min: 0, max: 100, step: 1 } }} sx={{ width: 104 }} />
          </Stack>
        </Box>
      )}
      <FormControlLabel control={<Checkbox checked={d.on_roadmap} onChange={(e) => p.onChange({ on_roadmap: e.target.checked })} />} label="On roadmap" />
      <TextField {...field} multiline minRows={3} label="Comments" value={d.comments} onChange={(e) => p.onChange({ comments: e.target.value })} />

      <Stack direction="row" sx={{ alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
        <Typography variant="mono" color="text.secondary">
          {variance === null ? 'No baseline yet' : `${variance > 0 ? '+' : variance < 0 ? '−' : '±'}${Math.abs(variance)} working days`}
        </Typography>
        <FlagChip flag={f} />
      </Stack>
      {p.error && <Typography role="alert" sx={{ color: 'error.main', fontSize: 13 }}>{p.error}</Typography>}

      <Stack direction="row" sx={{ gap: 0.75 }}>
        <Button type="submit" variant="contained" color="primary" disabled={p.busy || !p.dirty || !d.name.trim() || !!p.clash}>Save</Button>
        <Button onClick={p.onCancel}>{p.dirty ? 'Cancel' : 'Close'}</Button>
      </Stack>
    </Box>
  )
}
