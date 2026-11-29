// The Products table's columns (ID, the fields, Flag) and what you can do with each one
// from its header: sort it, filter it and hide it (James, 28 Nov). Sorting keeps the
// workstream groups in their saved order and sorts the rows inside each group.

import type { Activity, Workstream } from '../api'
import { FIELDS, type Field } from './fields'

export type Column = { key: string; label: string; width: number; align?: 'right'; field?: Field; filter: 'values' | 'text' }
export type Sort = { key: string; dir: 1 | -1 } | null
export type Filters = Record<string, { values?: string[]; text?: string }>
export type View = { hidden: string[]; sort: Sort; filters: Filters }

export const COLUMNS: Column[] = [
  { key: 'code', label: 'ID', width: 70, filter: 'text' },
  ...FIELDS.map((f): Column => ({ key: f.key, label: f.label, width: f.width, align: f.align, field: f, filter: f.kind === 'select' || f.kind === 'check' ? 'values' : 'text' })),
  { key: 'flag', label: 'Flag', width: 112, filter: 'values' },
]

/** The columns "Details ◂" used to leave: ID, Activity and Flag. */
export const BASICS = COLUMNS.filter((c) => !c.field?.detail).map((c) => c.key)
export const DETAIL_KEYS = COLUMNS.filter((c) => c.field?.detail).map((c) => c.key)

export const BLANK = '(Blank)'

/** What a cell shows, as text: used for filtering and for the filter's list of values. */
export function display(c: Column, a: Activity, ws: Workstream[]): string {
  if (c.key === 'code') return a.code
  if (c.key === 'flag') return a.flag
  const f = c.field!
  if (f.kind === 'check') return a.on_roadmap ? 'Yes' : 'No'
  if (f.kind === 'select') { const raw = f.text(a); return f.options!(ws).find(([v]) => v === raw)?.[1] ?? raw }
  return f.show?.(a) ?? f.text(a)
}

// What a column sorts by: dates by date, numbers by number, ID by the saved order.
function sortValue(c: Column, a: Activity, ws: Workstream[]): string | number | null {
  if (c.key === 'code') return a.sort_order
  const f = c.field
  if (f?.kind === 'date') return f.text(a) || null
  if (f?.kind === 'number') return a.percent_complete
  if (f?.kind === 'check') return a.on_roadmap ? 1 : 0
  const s = display(c, a, ws).trim().toLowerCase()
  return s === 'none' || !s ? null : s
}

export function matches(c: Column, a: Activity, ws: Workstream[], f: Filters[string] | undefined): boolean {
  if (!f) return true
  const shown = display(c, a, ws)
  if (f.values) return f.values.includes(shown || BLANK)
  if (f.text) return shown.toLowerCase().includes(f.text.trim().toLowerCase())
  return true
}

export function isFiltered(f: Filters[string] | undefined): boolean {
  return !!f && (f.values !== undefined || !!f.text?.trim())
}

/** Filter, then sort inside each workstream group (blanks always last). */
export function arrange(rows: Activity[], view: Pick<View, 'sort' | 'filters'>, ws: Workstream[]): Activity[] {
  const kept = rows.filter((a) => COLUMNS.every((c) => matches(c, a, ws, view.filters[c.key])))
  const s = view.sort, col = s && COLUMNS.find((c) => c.key === s.key)
  if (!s || !col) return kept
  const group = new Map<string, number>()
  for (const a of rows) { const k = a.workstream_name || ''; if (!group.has(k)) group.set(k, group.size) }
  return kept
    .map((a, i) => ({ a, i, g: group.get(a.workstream_name || '')!, v: sortValue(col, a, ws) }))
    .sort((x, y) => {
      if (x.g !== y.g) return x.g - y.g
      if (x.v === null || y.v === null) return x.v === y.v ? x.i - y.i : x.v === null ? 1 : -1
      const d = typeof x.v === 'number' && typeof y.v === 'number' ? x.v - y.v : String(x.v).localeCompare(String(y.v), undefined, { numeric: true })
      return d ? d * s.dir : x.i - y.i
    })
    .map((x) => x.a)
}

/** The values a "values" filter offers: everything the column shows across the rows. */
export function valuesOf(c: Column, rows: Activity[], ws: Workstream[]): string[] {
  const seen = new Set(rows.map((a) => display(c, a, ws) || BLANK))
  return [...seen].sort((x, y) => (x === BLANK ? 1 : y === BLANK ? -1 : x.localeCompare(y)))
}

/** How the sort choices read for a column. */
export function sortWords(c: Column): [string, string] {
  if (c.field?.kind === 'date') return ['Earliest first', 'Latest first']
  if (c.field?.kind === 'number') return ['Lowest first', 'Highest first']
  if (c.key === 'code') return ['Saved order', 'Reverse order']
  return ['A to Z', 'Z to A']
}
