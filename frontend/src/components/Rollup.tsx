// The Portfolio roll-up: a table with a Gantt column for tablet and desktop, and
// cards with a mini timeline on phones. Bars use the status colours; any part
// past the baseline end is red. This week is the lime band.

import Box from '@mui/material/Box'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { useTheme } from '@mui/material/styles'
import type { ProgrammeRow } from '../api'
import FlagChip from './FlagChip'
import { Bar, FlagCell } from './Bars'
import GanttGrid, { type Col, type GridRow } from './GanttGrid'
import { dayMonth, months, shortDate, span, week, type Range } from './gantt'
import { useWords } from '../words'

// One bar in the status colour; anything after the baseline end is red.
function Bars({ r, range, thick }: { r: ProgrammeRow; range: Range; thick: number }) {
  const s = useTheme().palette.status
  const colour = r.status === 'Completed' ? s.completed : r.status === 'In progress' ? s.inProgress : s.notStarted
  const main = span(range, r.start, r.baseline_end && r.end && r.baseline_end < r.end ? r.baseline_end : r.end)
  const late = r.baseline_end && r.end && r.baseline_end < r.end ? span(range, r.baseline_end, r.end) : null
  const box = (b: { left: number; width: number }, bg: string, key: string) => (
    <Box key={key} sx={{ position: 'absolute', top: '50%', height: thick, mt: `${-thick / 2}px`, left: `${b.left * 100}%`, width: `max(2px, ${b.width * 100}%)`, bgcolor: bg }} />
  )
  return <>{main && box(main, colour, 'm')}{late && box(late, s.pastBaseline, 'l')}</>
}

function Today({ range, today, full }: { range: Range; today: string; full?: boolean }) {
  const w = today ? week(range, today) : null
  if (!w) return null
  return <Box aria-hidden sx={{ position: 'absolute', top: 0, bottom: 0, left: `${w.left * 100}%`, width: full ? `max(3px, ${w.width * 100}%)` : 3, bgcolor: 'primary.main', opacity: full ? 0.85 : 1 }} />
}

export function MonthLines({ range }: { range: Range }) {
  return <>{months(range).slice(1).map((m) => <Box key={m.left} aria-hidden sx={{ position: 'absolute', top: 0, bottom: 0, left: `${m.left * 100}%`, borderLeft: 1, borderColor: 'divider' }} />)}</>
}

// Month names across the top, with the year over the first month and each January.
// A container query swaps to initials (J F M) when the months get too narrow to read.
export function MonthHeader({ range }: { range: Range }) {
  const ms = months(range)
  const tight = `@container (max-width: ${ms.length * 34}px)`
  return (
    <Box sx={{ position: 'relative', height: 40, containerType: 'inline-size', [tight]: { '.long': { display: 'none' }, '.short': { display: 'inline' } } }}>
      {ms.map((m) => (
        <Box key={m.left} sx={{ position: 'absolute', left: `${m.left * 100}%`, width: `${m.width * 100}%`, top: 0, bottom: 0, pl: 0.75, whiteSpace: 'nowrap' }}>
          {m.year && <Typography variant="mono" component="div" sx={{ position: 'absolute', top: 5, color: 'text.primary' }}>
            <span className="long">{m.year}</span><Box component="span" className="short" sx={{ display: 'none' }}>’{m.year.slice(2)}</Box>
          </Typography>}
          <Typography variant="mono" component="div" sx={{ position: 'absolute', top: 21 }}>
            <span className="long">{m.label}</span><Box component="span" className="short" sx={{ display: 'none' }}>{m.label[0]}</Box>
          </Typography>
        </Box>
      ))}
    </Box>
  )
}

// Desktop: the table stays put on the left while the Gantt scrolls sideways.
// With more than one portfolio showing, each gets a heading row.
export function RollupTable({ rows, range, today, fy, onOpen }: { rows: ProgrammeRow[]; range: Range | null; today: string; fy: number; onOpen: (id: number) => void }) {
  const W = useWords()
  const cols: Col[] = [
    { key: 'p', label: W.One, width: 190 }, { key: 'w', label: 'Workstream', width: 120 }, { key: 'd', label: 'Done', width: 64, align: 'right' },
    { key: 's', label: 'Start', width: 88 }, { key: 'e', label: 'End', width: 88 }, { key: 'f', label: 'Flag', width: 112 },
  ]
  const several = new Set(rows.map((r) => r.portfolio)).size > 1
  const grid: GridRow[] = rows.flatMap((r, i) => [
    ...(several && r.portfolio !== rows[i - 1]?.portfolio
      ? [{ key: `pf${r.portfolio_id}`, group: `${r.portfolio || 'No portfolio'} · ${W.count(new Set(rows.filter((x) => x.portfolio === r.portfolio).map((x) => x.code)).size)}` }]
      : []), {
    key: r.code + r.workstream,
    onClick: () => onOpen(r.product_id),
    cells: [
      <Box key="p" component="span" sx={{ overflow: 'hidden', textOverflow: 'ellipsis' }} title={r.product}>{r.product}</Box>,
      r.workstream, `${r.done}/${r.activities}`, shortDate(r.start), shortDate(r.end), <FlagCell key="f" flag={r.flag} />,
    ],
    timeline: range && <Bar range={range} start={r.start} end={r.end} baseline={r.baseline_end} status={r.status} label={`${r.product} · ${r.workstream}`} />,
  }])
  return <GanttGrid label="Portfolio roll-up" cols={cols} rows={grid} range={range} fy={fy} today={today} />
}

export function RollupCard({ r, range, today, onOpen }: { r: ProgrammeRow; range: Range | null; today: string; onOpen: (id: number) => void }) {
  return (
    <Box component="button" type="button" onClick={() => onOpen(r.product_id)}
      sx={{ display: 'block', width: '100%', textAlign: 'left', font: 'inherit', color: 'inherit', bgcolor: 'transparent', border: 0, borderBottom: 1, borderColor: 'divider', px: 2, py: 1.75, cursor: 'pointer' }}>
      <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'flex-start', gap: 1 }}>
        <Typography sx={{ fontWeight: 500 }}>{r.product} · {r.workstream}</Typography>
        <FlagChip flag={r.flag} />
      </Stack>
      {range && (
        <Box sx={{ position: 'relative', height: 10, my: 1.25, bgcolor: 'surface.raise' }}>
          <Bars r={r} range={range} thick={10} />
          <Box sx={{ position: 'absolute', inset: '-4px 0' }}><Today range={range} today={today} /></Box>
        </Box>
      )}
      <Stack direction="row" sx={{ justifyContent: 'space-between', color: 'text.secondary', fontSize: 13 }}>
        <span>{dayMonth(r.start)} to {dayMonth(r.end)}</span>
        <span>{r.done}/{r.activities} done</span>
      </Stack>
    </Box>
  )
}
