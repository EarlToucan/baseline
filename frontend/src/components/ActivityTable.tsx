// One product's activities, grouped by workstream: a table with a Gantt column on
// tablet and desktop, cards on phones. Milestones are diamonds. Initials next to an
// activity show who else is editing it right now.

import { Fragment } from 'react'
import Avatar from '@mui/material/Avatar'
import AvatarGroup from '@mui/material/AvatarGroup'
import Box from '@mui/material/Box'
import Stack from '@mui/material/Stack'
import Table from '@mui/material/Table'
import TableBody from '@mui/material/TableBody'
import TableCell from '@mui/material/TableCell'
import TableHead from '@mui/material/TableHead'
import TableRow from '@mui/material/TableRow'
import Typography from '@mui/material/Typography'
import { useTheme } from '@mui/material/styles'
import type { Activity } from '../api'
import FlagChip from './FlagChip'
import { dayMonth, span, week, type Range } from './gantt'
import { MonthHeader, MonthLines } from './Rollup'
import { groups } from './groups'

export type Editor = { id: number; name: string; initials: string }

type Props = {
  rows: Activity[]; range: Range | null; today: string; selected: number | 'new' | null
  editors: Record<number, Editor[]>; onPick: (id: number) => void
}

export function Initials({ people, size = 20 }: { people: Editor[]; size?: number }) {
  if (!people.length) return null
  return (
    <AvatarGroup max={4} sx={{ '& .MuiAvatar-root': { width: size, height: size, fontSize: size * 0.45, fontWeight: 600, borderWidth: 1 } }}>
      {people.map((p) => <Avatar key={p.id} title={`${p.name} is editing`} sx={{ bgcolor: 'primary.main', color: 'primary.contrastText' }}>{p.initials}</Avatar>)}
    </AvatarGroup>
  )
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
  return <>{main && bar(main, colour, 'm')}{late && bar(late, s.pastBaseline, 'l')}</>
}

function TodayBand({ range, today, thin }: { range: Range; today: string; thin?: boolean }) {
  const w = today ? week(range, today) : null
  if (!w) return null
  return <Box aria-hidden sx={{ position: 'absolute', top: 0, bottom: 0, left: `${w.left * 100}%`, width: thin ? 3 : `max(3px, ${w.width * 100}%)`, bgcolor: 'primary.main', opacity: thin ? 1 : 0.85 }} />
}

export function ActivityTable({ rows, range, today, selected, editors, onPick }: Props) {
  const less = { display: { sm: 'none', xl: 'table-cell' } } // hidden on tablet and laptop
  const wide = { display: { sm: 'none', md: 'table-cell' } } // hidden on tablet
  const gantt = { p: 0, width: { sm: '45%', xl: '50%' }, minWidth: 200, position: 'relative', borderLeft: 1, borderLeftColor: 'divider' }
  return (
    <Table stickyHeader size="small" aria-label="Activities">
      <TableHead>
        <TableRow>
          <TableCell>ID</TableCell>
          <TableCell>Activity</TableCell>
          <TableCell sx={less}>Owner</TableCell>
          <TableCell sx={wide}>Start</TableCell>
          <TableCell>End</TableCell>
          <TableCell sx={less}>Status</TableCell>
          <TableCell sx={less} title="On roadmap">Map</TableCell>
          <TableCell>Flag</TableCell>
          <TableCell sx={gantt}>{range && <MonthHeader range={range} />}</TableCell>
        </TableRow>
      </TableHead>
      <TableBody>
        {groups(rows).map(([ws, items]) => (
          <Fragment key={ws}>
            <TableRow>
              <TableCell colSpan={9} sx={{ bgcolor: 'surface.base', fontWeight: 500, py: 0.75 }}>
                {ws} · {items.length} {items.length === 1 ? 'activity' : 'activities'}
              </TableCell>
            </TableRow>
            {items.map((a) => (
              <TableRow key={a.id} hover selected={selected === a.id} tabIndex={0} onClick={() => onPick(a.id)}
                onKeyDown={(e) => { if (e.key === 'Enter') onPick(a.id) }}
                sx={{ cursor: 'pointer', '&:focus-visible': { outline: '2px solid', outlineColor: 'primary.main', outlineOffset: -2 } }}>
                <TableCell sx={{ color: 'text.secondary' }}>{a.code}</TableCell>
                <TableCell>
                  <Stack direction="row" sx={{ alignItems: 'center', gap: 1 }}>
                    <Box component="span" sx={{ maxWidth: { sm: 180, lg: 240 }, overflow: 'hidden', textOverflow: 'ellipsis' }} title={a.name}>{a.name}</Box>
                    <Initials people={editors[a.id] ?? []} />
                  </Stack>
                </TableCell>
                <TableCell sx={less}>{a.owner}</TableCell>
                <TableCell sx={wide}>{dayMonth(a.start)}</TableCell>
                <TableCell>{dayMonth(a.end)}</TableCell>
                <TableCell sx={less}>{a.status}</TableCell>
                <TableCell sx={less}>{a.on_roadmap ? 'Y' : ''}</TableCell>
                <TableCell><FlagChip flag={a.flag} /></TableCell>
                <TableCell sx={gantt}>
                  {range && <Box sx={{ position: 'absolute', inset: 0 }}><MonthLines range={range} /><TodayBand range={range} today={today} /><Marks a={a} range={range} thick={12} /></Box>}
                </TableCell>
              </TableRow>
            ))}
          </Fragment>
        ))}
      </TableBody>
    </Table>
  )
}

export function ActivityCards({ rows, range, today, editors, onPick }: Props) {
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
                  <Initials people={editors[a.id] ?? []} />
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
