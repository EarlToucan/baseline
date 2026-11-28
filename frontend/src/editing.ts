// Helpers for editing activities in the Products table: reading what people type
// or paste (dates from Excel, links like "P1-02 FS +2"), and working out what an
// activity depends on for the hover highlight.

import type { Activity, LinkType } from './api'

const MON = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec']

function iso(y: number, m: number, d: number): string | undefined {
  if (y < 100) y += 2000
  const t = new Date(Date.UTC(y, m - 1, d))
  if (t.getUTCFullYear() !== y || t.getUTCMonth() !== m - 1 || t.getUTCDate() !== d) return undefined
  return t.toISOString().slice(0, 10)
}

/** A date typed or pasted in any common UK or Excel form, as "2026-11-01".
 *  Empty text gives null (clear the date); text that isn't a date gives undefined. */
export function parseDate(text: string): string | null | undefined {
  const s = text.trim().toLowerCase()
  if (!s) return null
  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/)
  if (m) return iso(+m[1], +m[2], +m[3])
  m = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2}|\d{4})$/) // day first, as in the UK
  if (m) return iso(+m[3], +m[2], +m[1])
  m = s.match(/^(\d{1,2})[\s-]([a-z]{3})[a-z]*[\s-](\d{2}|\d{4})$/)
  if (m && MON.includes(m[2])) return iso(+m[3], MON.indexOf(m[2]) + 1, +m[1])
  m = s.match(/^(\d{5})(\.0+)?$/) // an Excel date number
  if (m) return new Date(Date.UTC(1899, 11, 30) + +m[1] * 86400000).toISOString().slice(0, 10)
  return undefined
}

export type LinkText = { code: string; type: LinkType; lag_days: number }

/** "P1-02 FS +2, P1-03" as links. Unknown pieces come back in `bad`. */
export function parseLinks(text: string): { links: LinkText[]; bad: string[] } {
  const links: LinkText[] = [], bad: string[] = []
  for (const part of text.split(/[,;]/).map((p) => p.trim()).filter(Boolean)) {
    const m = part.toUpperCase().match(/^([A-Z0-9]+-\d+)\s*(FS|SS|FF|SF)?\s*([+-−]\s*\d+)?\s*D?$/)
    if (!m) { bad.push(part); continue }
    links.push({ code: m[1], type: (m[2] ?? 'FS') as LinkType, lag_days: m[3] ? Number(m[3].replace(/\s/g, '').replace('−', '-')) : 0 })
  }
  return { links, bad }
}

/** Links as people read them: "P1-02, P1-03 SS +2" (finish-to-start with no lag is just the code). */
export function linksText(a: Pick<Activity, 'predecessors'>): string {
  return a.predecessors.map((p) => p.code + (p.type !== 'FS' || p.lag_days ? ` ${p.type}` : '') + (p.lag_days ? ` ${p.lag_days > 0 ? '+' : '−'}${Math.abs(p.lag_days)}` : '')).join(', ')
}

const DAY = 86400000
const t = (iso: string) => Date.parse(iso + 'T00:00:00Z')

/** Everything `id` waits on (directly or further back), and its critical path: the chain
 *  of predecessors that actually sets its start, found by following, at each step, the
 *  predecessor whose finish (or start, for SS and SF links) plus lag comes last. */
export function dependsOn(rows: Activity[], id: number): { all: Set<number>; critical: Set<number> } {
  const byId = new Map(rows.map((a) => [a.id, a]))
  const all = new Set<number>(), todo = [id]
  while (todo.length) {
    const a = byId.get(todo.pop()!)
    for (const p of a?.predecessors ?? []) if (!all.has(p.id) && p.id !== id) { all.add(p.id); todo.push(p.id) }
  }
  const critical = new Set<number>()
  let at = byId.get(id)
  while (at && at.predecessors.length) {
    let best: { id: number; when: number } | null = null
    for (const p of at.predecessors) {
      const pa = byId.get(p.id)
      const from = pa && (p.type === 'SS' || p.type === 'SF' ? pa.start : pa.end ?? pa.start)
      if (!from) continue
      const when = t(from) + p.lag_days * DAY
      if (!best || when > best.when) best = { id: p.id, when }
    }
    if (!best || critical.has(best.id)) break
    critical.add(best.id)
    at = byId.get(best.id)
  }
  return { all, critical }
}
