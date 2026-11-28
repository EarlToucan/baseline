// What sits in a Gantt row (Concept 27):
//   - the bar, in its status colour. With a % complete, the done part is solid and the
//     part still to do is a lighter shade of the same colour;
//   - a milestone is a diamond;
//   - the baseline: a thin bracket ] at the baseline end. Late: the bracket is red and a
//     red line runs on from it to the real end. Early: the bracket is green and a green
//     line runs back from it to the real end, showing the time saved.
// Flags fill their whole table cell (option A).

import Box from '@mui/material/Box'
import { useTheme } from '@mui/material/styles'
import { xEnd, xOf, type Range } from './gantt'

export const TODO_SHADE = 0.6 // how solid the part still to do is (James: a little brighter than before)

type Props = {
  range: Range; start: string | null; end: string | null; baseline: string | null
  status: string; percent?: number | null; milestone?: boolean
  onEnter?: () => void; onLeave?: () => void; label?: string
}

export function Bar({ range, start, end, baseline, status, percent, milestone, onEnter, onLeave, label }: Props) {
  const s = useTheme().palette.status
  const colour = status === 'Completed' ? s.completed : status === 'In progress' ? s.inProgress : s.notStarted
  const hover = { onMouseEnter: onEnter, onMouseLeave: onLeave }
  const parts = []

  if (milestone) {
    const at = end ?? start
    if (at) parts.push(<Box key="m" {...hover} title={label} sx={{ position: 'absolute', top: 12, left: (xOf(range, at) + xEnd(range, at)) / 2, width: 14, height: 14, bgcolor: s.milestone, transform: 'translateX(-50%) rotate(45deg)', zIndex: 3 }} />)
  } else if (start && end && end >= start) {
    const l = xOf(range, start), w = Math.max(2, xEnd(range, end) - l)
    const done = percent != null && percent > 0 && percent < 100 ? w * percent / 100 : null
    parts.push(
      <Box key="b" {...hover} title={label} sx={{ position: 'absolute', top: 12, height: 14, left: l, width: w, zIndex: 3, bgcolor: done === null ? colour : 'transparent' }}>
        {done !== null && <>
          <Box sx={{ position: 'absolute', inset: 0, bgcolor: colour, opacity: TODO_SHADE }} />
          <Box sx={{ position: 'absolute', top: 0, bottom: 0, left: 0, width: done, bgcolor: colour }} />
        </>}
      </Box>,
    )
  }

  const finish = end ?? start
  if (baseline && finish) {
    const b = xEnd(range, baseline), f = milestone ? (xOf(range, finish) + xEnd(range, finish)) / 2 : xEnd(range, finish)
    const tone = finish > baseline ? s.pastBaseline : finish < baseline ? s.completed : 'text.secondary'
    parts.push(<Box key="k" aria-hidden sx={{ position: 'absolute', top: 8, height: 22, left: b - 7, width: 7, border: '1.5px solid', borderLeft: 0, borderColor: tone, zIndex: 4 }} />)
    if (finish !== baseline) {
      const [from, to] = finish > baseline ? [b, f] : [f, b]
      parts.push(<Box key="s" aria-hidden sx={{ position: 'absolute', top: 18, height: 2, left: from, width: Math.max(0, to - from), bgcolor: tone, zIndex: 4 }} />)
    }
  }
  return <>{parts}</>
}

const FLAG_LOOK: Record<string, 'late' | 'ok' | 'done' | 'ls'> = {
  'Behind baseline': 'late', Overdue: 'late', 'On track': 'ok', Complete: 'done', 'Late start': 'ls',
}
const SHORT: Record<string, string> = { 'Behind baseline': 'Behind' }

/** A flag that fills its whole cell. */
export function FlagCell({ flag }: { flag: string }) {
  const { palette } = useTheme()
  const s = palette.status
  if (!flag) return null
  const look = FLAG_LOOK[flag]
  const sx = {
    late: { bgcolor: s.pastBaseline, color: '#FFFFFF' },
    ok: { bgcolor: s.inProgress, color: palette.getContrastText(s.inProgress) },
    done: { bgcolor: s.completed, color: palette.getContrastText(s.completed) },
    ls: { background: `repeating-linear-gradient(135deg, color-mix(in srgb, ${palette.text.primary} 28%, transparent) 0 6px, color-mix(in srgb, ${palette.text.primary} 14%, transparent) 6px 12px)`, color: 'text.primary' },
  }[look]
  return <Box className="fill" title={flag} sx={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', px: '10px', fontSize: 12.5, fontWeight: 500, ...sx }}>{SHORT[flag] ?? flag}</Box>
}
