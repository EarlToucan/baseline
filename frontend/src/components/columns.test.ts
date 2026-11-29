import { describe, expect, it } from 'vitest'
import type { Activity, Workstream } from '../api'
import { arrange, BLANK, COLUMNS, valuesOf } from './columns'

const ws: Workstream[] = [{ id: 1, name: 'Build', sort_order: 1 }, { id: 2, name: 'Test', sort_order: 2 }]
const act = (id: number, o: Partial<Activity>): Activity => ({
  id, product: 1, workstream: 1, workstream_name: 'Build', code: `P1-0${id}`, name: `A${id}`, owner: '', type: 'Activity', status: 'Not started',
  start: null, end: null, baseline_end: null, percent_complete: null, on_roadmap: true, comments: '', sort_order: id, version: 1, variance_days: null, flag: '',
  predecessors: [], ...o,
})
const rows = [
  act(1, { name: 'Wire', start: '2026-03-01', status: 'Completed', flag: 'Complete' }),
  act(2, { name: 'build', start: null, percent_complete: 50 }),
  act(3, { name: 'Test rig', workstream: 2, workstream_name: 'Test', start: '2026-01-01' }),
  act(4, { name: 'Assemble', start: '2026-02-01', percent_complete: 10, flag: 'Overdue' }),
]
const ids = (as: Activity[]) => as.map((a) => a.id)

describe('sorting', () => {
  it('sorts inside each workstream group, keeping the groups in saved order', () => {
    expect(ids(arrange(rows, { sort: { key: 'name', dir: 1 }, filters: {} }, ws))).toEqual([4, 2, 1, 3])
    expect(ids(arrange(rows, { sort: { key: 'name', dir: -1 }, filters: {} }, ws))).toEqual([1, 2, 4, 3])
  })
  it('sorts dates as dates and puts blanks last either way', () => {
    expect(ids(arrange(rows, { sort: { key: 'start', dir: 1 }, filters: {} }, ws))).toEqual([4, 1, 2, 3])
    expect(ids(arrange(rows, { sort: { key: 'start', dir: -1 }, filters: {} }, ws))).toEqual([1, 4, 2, 3])
  })
  it('sorts numbers as numbers', () => {
    expect(ids(arrange(rows, { sort: { key: 'percent_complete', dir: -1 }, filters: {} }, ws))).toEqual([2, 4, 1, 3])
  })
})

describe('filtering', () => {
  it('keeps rows whose value is ticked, including blanks', () => {
    expect(ids(arrange(rows, { sort: null, filters: { flag: { values: ['Overdue', BLANK] } } }, ws))).toEqual([2, 3, 4])
    expect(ids(arrange(rows, { sort: null, filters: { workstream: { values: ['Test'] } } }, ws))).toEqual([3])
  })
  it('matches text anywhere, ignoring case', () => {
    expect(ids(arrange(rows, { sort: null, filters: { name: { text: 'I' } } }, ws))).toEqual([1, 2, 3])
  })
  it('lists the values a column shows, blank last', () => {
    expect(valuesOf(COLUMNS.find((c) => c.key === 'flag')!, rows, ws)).toEqual(['Complete', 'Overdue', BLANK])
  })
})
