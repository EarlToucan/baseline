// Talking to the Django backend. Every request carries the sign-in cookie, and
// every change carries the CSRF token Django asks for.

export type User = { id: number; username: string; name: string; email: string; is_staff: boolean }
export type Profile = {
  id: number; owner: User; name: string; is_default: boolean; colours: Record<string, string>
  moving_glass: boolean; custom_themes: ({ name: string; colours: Record<string, string> } | null)[]; filters: Record<string, string>; my_access: 'owner' | 'edit' | 'use'
  shared_with_everyone: boolean; shares: { id: number; user: number; can_edit: boolean }[]
}
export type Person = { id: number; username: string; name: string }
export type Access = 'owner' | 'edit' | 'view'
export type Portfolio = {
  id: number; name: string; description: string; owner: User | null; sort_order: number
  shares: { id: number; user: number; can_edit: boolean }[]; my_access: Access
}
export type Product = {
  id: number; portfolio: number | null; portfolio_name: string; my_access: Access | null; code: string; name: string; description: string; gantt_from: string | null; gantt_to: string | null
  sort_order: number; archived: boolean
}
export type Workstream = { id: number; name: string; sort_order: number }
export type Activity = {
  id: number; product: number; workstream: number | null; workstream_name: string; code: string; name: string
  owner: string; type: string; status: string; start: string | null; end: string | null; baseline_end: string | null
  percent_complete: number | null; on_roadmap: boolean; comments: string; sort_order: number; version: number; variance_days: number | null; flag: string
  predecessors: { link: number; id: number; code: string; type: LinkType; lag_days: number }[]
}
export type LinkType = 'FS' | 'SS' | 'FF' | 'SF'
export type Link = { id: number; predecessor: number; predecessor_code: string; successor: number; successor_code: string; type: LinkType; lag_days: number }
export type ProgrammeRow = {
  product_id: number; code: string; product: string; portfolio_id: number | null; portfolio: string; workstream: string; activities: number; done: number
  start: string | null; end: string | null; status: string; baseline_end: string | null
  variance_days: number | null; flag: string
}

export type AppSettings = {
  default_gantt_from: string; default_gantt_to: string; data_date: string | null; fy_start_month: number
  timeline_start: string; today: string; colours: Record<string, string>; item_word: 'Product' | 'Project'
}

export class ApiError extends Error {
  status: number
  data: unknown
  constructor(status: number, data: unknown) {
    super((data as { detail?: string })?.detail ?? `Request failed (${status})`)
    this.status = status
    this.data = data
  }
}

function csrfToken(): string {
  return document.cookie.split('; ').find((c) => c.startsWith('csrftoken='))?.split('=')[1] ?? ''
}

export async function api<T>(path: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
  const method = init.method ?? 'GET'
  const res = await fetch(`/api/${path}`, {
    method,
    credentials: 'same-origin',
    headers: {
      Accept: 'application/json',
      ...(init.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...(method !== 'GET' ? { 'X-CSRFToken': csrfToken() } : {}),
    },
    body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
  })
  if (res.status === 204) return undefined as T
  const data = await res.json().catch(() => null)
  if (!res.ok) throw new ApiError(res.status, data)
  return data as T
}

/** Lists come back in pages of 200; this follows them to the end. */
export async function apiAll<T>(path: string): Promise<T[]> {
  const out: T[] = []
  let offset = 0
  for (;;) {
    const sep = path.includes('?') ? '&' : '?'
    const page = await api<{ results: T[]; next: string | null }>(`${path}${sep}limit=200&offset=${offset}`)
    out.push(...page.results)
    if (!page.next) return out
    offset += page.results.length
  }
}
