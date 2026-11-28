// What each person opened last, newest first, for the home page's recent list.
// It's per person (kept under their user id) and lives in this browser.

import { useCallback, useState } from 'react'

export type RecentItem = { id: number; at: number }

const key = (user: number) => `baseline.recent.${user}`

function load(user: number | null): RecentItem[] {
  if (user === null) return []
  try { return JSON.parse(localStorage.getItem(key(user)) ?? '[]') } catch { return [] }
}

export function useRecent(user: number | null) {
  const [state, setState] = useState<{ user: number | null; items: RecentItem[] }>(() => ({ user, items: load(user) }))
  if (state.user !== user) setState({ user, items: load(user) })
  const mark = useCallback((id: number) => {
    if (user === null) return
    setState((s) => {
      const items = [{ id, at: Date.now() }, ...s.items.filter((r) => r.id !== id)].slice(0, 12)
      try { localStorage.setItem(key(user), JSON.stringify(items)) } catch { /* private window */ }
      return { user, items }
    })
  }, [user])
  return { items: state.items, mark }
}

/** "now", "5m ago", "2h ago", "3d ago" */
export function ago(t: number, now = Date.now()): string {
  const m = Math.floor((now - t) / 60000)
  if (m < 1) return 'now'
  if (m < 60) return `${m}m ago`
  const h = Math.floor(m / 60)
  return h < 24 ? `${h}h ago` : `${Math.floor(h / 24)}d ago`
}
