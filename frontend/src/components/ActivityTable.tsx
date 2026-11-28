// One product's activities as cards on phones (paused; desktop uses ActivityGrid).
// Milestones are diamonds.

import Box from '@mui/material/Box'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { useTheme } from '@mui/material/styles'
import type { Activity } from '../api'
import FlagChip from './FlagChip'
import { dayMonth, span, week, type Range } from './gantt'
import { groups } from './groups'

type Props = {
  rows: Activity[]; range: Range | null; today: string; selected: number | 'new' | null
  onPick: (id: number) => void
}

function Marks({ a, range, thick }: { a: Activity; range: Range; thick: number }) {
  const s = useTheme().palette.status
  if (a.type === 'Milestone') {
    const at = a.end ?? a.start
    const b = at ? span(range, at, at) : null
    if (!b) return null
    const d = thick + 2
    return <Box title={`Milestone ${dayMonth(at)}`} sx={{ position: 'absolute', top: '50%', left: `${(b.left + b.width / 2) * 100}%`, width: d, height: d, bgcolor: s.milestone, transform: 'translate(-50%, -50%) rotate(45deg)' }} />
  }
  const colour = a.status === 'Completed' ? s.completed : a.status === 'In progress' ? s.inProgress : s.notStarted
  const over = !!(a.baseline_end && a.end && a.baseline_end < a.end)
  const main = span(range, a.start, over ? a.baseline_end : a.end)
  const late = over ? span(range, a.baseline_end, a.end) : null
  const bar = (b: { left: number; width: number }, bg: string, key: string) => (
    <Box key={key} sx={{ position: 'absolute', top: '50%', height: thick, mt: `${-thick / 2}px`, left: `${b.left * 100}%`, width: `max(2px, ${b.width * 100}%)`, bgcolor: bg }} />
  )
  // % complete: the bar (start to end) is split at the done point and the part still to do is dimmed. 0 and 100 leave it whole.
  const whole = a.percent_complete !== null ? span(range, a.start, a.end) : null
  const todo = whole && a.percent_complete !== null && a.percent_complete > 0 && a.percent_complete < 100 && (
    <Box key="t" sx={{ position: 'absolute', top: '50%', height: thick, mt: `${-thick / 2}px`, left: `${(whole.left + whole.width * a.percent_complete / 100) * 100}%`,
      width: `${whole.width * (1 - a.percent_complete / 100) * 100}%`, bgcolor: 'background.default', opacity: 0.55 }} />
  )
  return <>{main && bar(main, colour, 'm')}{late && bar(late, s.pastBaseline, 'l')}{todo}</>
}

function TodayBand({ range, today, thin }: { range: Range; today: string; thin?: boolean }) {
  const w = today ? week(range, today) : null
  if (!w) return null
  return <Box aria-hidden sx={{ position: 'absolute', top: 0, bottom: 0, left: `${w.left * 100}%`, width: thin ? 3 : `max(3px, ${w.width * 100}%)`, bgcolor: 'primary.main', opacity: thin ? 1 : 0.85 }} />
}

export function ActivityCards({ rows, range, today, onPick }: Props) {
  return (
    <>
      {groups(rows).map(([ws, items]) => (
        <Box key={ws}>
          <Typography sx={{ px: 2, py: 1, bgcolor: 'surface.base', fontWeight: 500, borderBottom: 1, borderColor: 'divider' }}>
            {ws} · {items.length} {items.length === 1 ? 'activity' : 'activities'}
          </Typography>
          {items.map((a) => (
            <Box key={a.id} component="button" type="button" onClick={() => onPick(a.id)}
              sx={{ display: 'block', width: '100%', textAlign: 'left', font: 'inherit', color: 'inherit', bgcolor: 'transparent', border: 0, borderBottom: 1, borderColor: 'divider', px: 2, py: 1.5, cursor: 'pointer' }}>
              <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'flex-start', gap: 1 }}>
                <Stack direction="row" sx={{ alignItems: 'center', gap: 1, minWidth: 0 }}>
                  <Typography variant="mono" color="text.secondary">{a.code}</Typography>
                  <Typography sx={{ fontWeight: 500 }}>{a.name}</Typography>
                </Stack>
                <FlagChip flag={a.flag} />
              </Stack>
              {range && (
                <Box sx={{ position: 'relative', height: 10, my: 1.25, bgcolor: 'surface.raise' }}>
                  <Marks a={a} range={range} thick={10} />
                  <Box sx={{ position: 'absolute', inset: '-4px 0' }}><TodayBand range={range} today={today} thin /></Box>
                </Box>
              )}
              <Stack direction="row" sx={{ justifyContent: 'space-between', color: 'text.secondary', fontSize: 13 }}>
                <span>{a.type === 'Milestone' ? `Milestone ${dayMonth(a.end ?? a.start)}` : `${dayMonth(a.start)} to ${dayMonth(a.end)}`}</span>
                <span>{[a.owner, a.status].filter(Boolean).join(' · ')}</span>
              </Stack>
            </Box>
          ))}
        </Box>
      ))}
    </>
  )
}
