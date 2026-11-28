import type { Activity } from '../api'

/** Activities in their saved order, split into workstream groups in order of first appearance. */
export function groups(rows: Activity[]): [string, Activity[]][] {
  const m = new Map<string, Activity[]>()
  for (const a of rows) {
    const k = a.workstream_name || 'No workstream'
    m.set(k, [...(m.get(k) ?? []), a])
  }
  return [...m.entries()]
}
