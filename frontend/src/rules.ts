// Two spreadsheet formulas copied from backend/programme/rules.py, so the edit panel
// can show days ahead/behind and the flag while you type. The server still works
// them out itself on every save; these only preview. Keep the two in step.

const DAY = 86400000

function utc(iso: string): number {
  const [y, m, d] = iso.split('-').map(Number)
  return Date.UTC(y, m - 1, d)
}

/** Excel NETWORKDAYS: weekdays from a to b, both included (negative if b < a). */
export function networkdays(a: string, b: string): number {
  if (b < a) return -networkdays(b, a)
  const days = Math.round((utc(b) - utc(a)) / DAY) + 1
  const weeks = Math.floor(days / 7), extra = days % 7
  const dow = (new Date(utc(a)).getUTCDay() + 6) % 7 // Monday is 0
  let n = weeks * 5
  for (let i = 0; i < extra; i++) if ((dow + i) % 7 < 5) n++
  return n
}

/** Days ahead (+) or behind (−). Keeps Excel's quirk: the same weekend day gives −1. */
export function varianceDays(end: string | null, baselineEnd: string | null): number | null {
  if (!end || !baselineEnd) return null
  return end <= baselineEnd ? networkdays(end, baselineEnd) - 1 : -(networkdays(baselineEnd, end) - 1)
}

/** The five flags, checked in the spreadsheet's order. */
export function flag(name: string, status: string, start: string | null, end: string | null, variance: number | null, today: string): string {
  if (!name) return ''
  if (status === 'Completed') return 'Complete'
  if (end && end < today) return 'Overdue'
  if (status === 'Not started' && start && start <= today) return 'Late start'
  if ((variance ?? 0) < 0) return 'Behind baseline'
  return 'On track'
}
