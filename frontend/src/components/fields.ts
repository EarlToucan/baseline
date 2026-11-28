// The columns of the Products table: how each field is shown, edited and read back
// from what someone typed or pasted.

import type { Activity, Workstream } from '../api'
import { linksText, parseDate } from '../editing'
import { shortDate } from './gantt'

export type Change = Partial<Pick<Activity, 'name' | 'workstream' | 'owner' | 'type' | 'start' | 'end' | 'baseline_end' | 'status' | 'percent_complete' | 'on_roadmap' | 'comments'>>
export type Kind = 'text' | 'date' | 'number' | 'select' | 'check' | 'links'
export type Field = {
  key: string; label: string; width: number; kind: Kind; detail: boolean; align?: 'right'
  text: (a: Activity) => string // what you edit
  show?: (a: Activity) => string // what you see when you're not editing
  options?: (ws: Workstream[]) => [string, string][] // value, label
  read?: (text: string, ws: Workstream[]) => Change | string // a change, or a problem in words
}

const STATUSES = ['Not started', 'In progress', 'Completed']
const pick = (text: string, options: [string, string][]) => options.find(([v, l]) => [v, l].some((x) => x.toLowerCase() === text.trim().toLowerCase()))?.[0]
const date = (key: 'start' | 'end' | 'baseline_end', label: string): Field => ({
  key, label, width: 92, kind: 'date', detail: true, text: (a) => a[key] ?? '', show: (a) => shortDate(a[key]),
  read: (t) => { const d = parseDate(t); return d === undefined ? `"${t}" isn't a date. Try 01/11/2026.` : { [key]: d } },
})

export const FIELDS: Field[] = [
  { key: 'name', label: 'Activity', width: 230, kind: 'text', detail: false, text: (a) => a.name, read: (t) => (t.trim() ? { name: t.trim() } : 'An activity needs a name.') },
  { key: 'workstream', label: 'Workstream', width: 116, kind: 'select', detail: true, text: (a) => String(a.workstream ?? ''),
    options: (ws) => [['', 'None'], ...ws.map((w) => [String(w.id), w.name] as [string, string])],
    read: (t, ws) => { const v = pick(t, [['', 'None'], ...ws.map((w) => [String(w.id), w.name] as [string, string])]); return v === undefined ? `There's no workstream called "${t}".` : { workstream: v ? Number(v) : null } } },
  { key: 'owner', label: 'Owner', width: 64, kind: 'text', detail: true, text: (a) => a.owner, read: (t) => ({ owner: t.trim() }) },
  { key: 'type', label: 'Type', width: 90, kind: 'select', detail: true, text: (a) => a.type, options: () => [['Activity', 'Activity'], ['Milestone', 'Milestone']],
    read: (t) => { const v = pick(t, [['Activity', 'Activity'], ['Milestone', 'Milestone']]); return v ? { type: v } : 'Type is Activity or Milestone.' } },
  date('start', 'Start'), date('end', 'End'), date('baseline_end', 'Baseline'),
  { key: 'status', label: 'Status', width: 112, kind: 'select', detail: true, text: (a) => a.status, options: () => [['', 'None'], ...STATUSES.map((s) => [s, s] as [string, string])],
    read: (t) => { const v = pick(t, [['', 'None'], ...STATUSES.map((s) => [s, s] as [string, string])]); return v === undefined ? 'Status is Not started, In progress or Completed.' : { status: v } } },
  { key: 'percent_complete', label: '%', width: 50, kind: 'number', detail: true, align: 'right', text: (a) => (a.percent_complete ?? '') + '',
    read: (t) => { const s = t.trim().replace('%', ''); if (!s) return { percent_complete: null }; const n = Number(s) <= 1 && s.includes('.') ? Number(s) * 100 : Number(s); return Number.isFinite(n) && n >= 0 && n <= 100 ? { percent_complete: Math.round(n) } : '% complete is 0 to 100.' } },
  { key: 'on_roadmap', label: 'Map', width: 46, kind: 'check', detail: true, text: (a) => (a.on_roadmap ? 'Y' : ''), read: (t) => ({ on_roadmap: /^(y|yes|true|1|x)$/i.test(t.trim()) }) },
  { key: 'links', label: 'Depends on', width: 120, kind: 'links', detail: true, text: (a) => linksText(a) },
  { key: 'comments', label: 'Comments', width: 170, kind: 'text', detail: true, text: (a) => a.comments, read: (t) => ({ comments: t }) },
]

