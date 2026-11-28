// Date maths for the Gantt charts: where a date sits across a range, and the
// month labels along the top. Dates are ISO strings ("2026-11-27") as the API sends them.

const DAY = 86400000
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

function utc(iso: string): number {
  const [y, m, d] = iso.split('-').map(Number)
  return Date.UTC(y, m - 1, d)
}

export type Range = { from: string; to: string } // first day of the first month, last day of the last month

/** A range covering whole months, from "2026-06" to "2027-05". */
export function monthRange(fromMonth: string, toMonth: string): Range {
  const [y, m] = toMonth.split('-').map(Number)
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate()
  return { from: `${fromMonth}-01`, to: `${toMonth}-${String(last).padStart(2, '0')}` }
}

/** Where a date sits across the range, from 0 (start of the first day) to 1 (end of the last day). */
export function at(r: Range, iso: string): number {
  const a = utc(r.from), b = utc(r.to) + DAY
  return (utc(iso) - a) / (b - a)
}

/** A bar from the start of `start` to the end of `end`, clipped to the range, as left and width shares. Null if it's outside. */
export function span(r: Range, start: string | null, end: string | null): { left: number; width: number } | null {
  if (!start || !end) return null
  const l = Math.max(0, at(r, start)), e = Math.min(1, at(r, end) + DAY / (utc(r.to) + DAY - utc(r.from)))
  return e <= l ? null : { left: l, width: e - l }
}

/** The months across the top: label and share of the width. The first month and each January also carry the year. */
export function months(r: Range): { label: string; year?: string; left: number; width: number }[] {
  const out = []
  let [y, m] = r.from.split('-').map(Number)
  for (;;) {
    const first = `${y}-${String(m).padStart(2, '0')}-01`
    if (first > r.to) return out
    const next = m === 12 ? `${y + 1}-01-01` : `${y}-${String(m + 1).padStart(2, '0')}-01`
    const left = at(r, first)
    out.push({ label: MONTHS[m - 1], ...(m === 1 || !out.length ? { year: String(y) } : {}), left, width: Math.min(1, at(r, next)) - left })
    if (m === 12) { y++; m = 1 } else m++
  }
}

/** The Monday-to-Sunday week holding `iso`, as a bar. */
export function week(r: Range, iso: string): { left: number; width: number } | null {
  const t = utc(iso), dow = (new Date(t).getUTCDay() + 6) % 7
  const mon = new Date(t - dow * DAY).toISOString().slice(0, 10), sun = new Date(t + (6 - dow) * DAY).toISOString().slice(0, 10)
  return span(r, mon, sun)
}

/** "28/02" */
export function dayMonth(iso: string | null): string {
  return iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}` : ''
}

/** "Jun 26" */
export function monthYear(ym: string): string {
  return `${MONTHS[Number(ym.slice(5, 7)) - 1]} ${ym.slice(2, 4)}`
}
