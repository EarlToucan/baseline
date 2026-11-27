// The Portfolio roll-up: a table with a Gantt column for tablet and desktop, and
// cards with a mini timeline on phones. Bars use the status colours; any part
// past the baseline end is red. This week is the lime band.

import Box from '@mui/material/Box'
import Stack from '@mui/material/Stack'
import Table from '@mui/material/Table'
import TableBody from '@mui/material/TableBody'
import TableCell from '@mui/material/TableCell'
import TableHead from '@mui/material/TableHead'
import TableRow from '@mui/material/TableRow'
import Typography from '@mui/material/Typography'
import { useTheme } from '@mui/material/styles'
import type { ProgrammeRow } from '../api'
import FlagChip from './FlagChip'
import { dayMonth, months, span, week, type Range } from './gantt'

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

export function RollupTable({ rows, range, today, onOpen }: { rows: ProgrammeRow[]; range: Range | null; today: string; onOpen: (id: number) => void }) {
  const wide = { display: { sm: 'none', md: 'table-cell' } } // hidden on tablet
  const gantt = { p: 0, width: { sm: '52%', lg: '58%' }, position: 'relative', borderLeft: 1, borderLeftColor: 'divider' }
  return (
    <Table stickyHeader size="small" aria-label="Portfolio roll-up">
      <TableHead>
        <TableRow>
          <TableCell>Product</TableCell>
          <TableCell>Workstream</TableCell>
          <TableCell sx={wide}>Done</TableCell>
          <TableCell sx={wide}>Start</TableCell>
          <TableCell>End</TableCell>
          <TableCell sx={wide}>± days</TableCell>
          <TableCell>Flag</TableCell>
          <TableCell sx={gantt}>
            {range && <MonthHeader range={range} />}
          </TableCell>
        </TableRow>
      </TableHead>
      <TableBody>
        {rows.map((r) => (
          <TableRow key={r.code + r.workstream} hover tabIndex={0} onClick={() => onOpen(r.product_id)}
            onKeyDown={(e) => { if (e.key === 'Enter') onOpen(r.product_id) }}
            sx={{ cursor: 'pointer', '&:focus-visible': { outline: '2px solid', outlineColor: 'primary.main', outlineOffset: -2 } }}>
            <TableCell>{r.product}</TableCell>
            <TableCell>{r.workstream}</TableCell>
            <TableCell sx={wide}>{r.done}/{r.activities}</TableCell>
            <TableCell sx={wide}>{dayMonth(r.start)}</TableCell>
            <TableCell>{dayMonth(r.end)}</TableCell>
            <TableCell sx={wide}>{r.variance_days === null ? '' : String(r.variance_days).replace('-', '−')}</TableCell>
            <TableCell><FlagChip flag={r.flag} /></TableCell>
            <TableCell sx={gantt}>
              {range && <Box sx={{ position: 'absolute', inset: 0 }}><MonthLines range={range} /><Today range={range} today={today} full /><Bars r={r} range={range} thick={14} /></Box>}
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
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
