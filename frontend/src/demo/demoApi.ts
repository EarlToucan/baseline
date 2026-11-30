// Demo mode: the whole app runs in the browser with no Django server behind it.
//
// Why: the Figma copy of Baseline (a "code layer") and quick hand-outs can't run
// Python or a database. When the app is built with VITE_DEMO=1, `install()` swaps
// the browser's fetch for one that answers /api/... from demo-data.json, the made-up
// demo programme (3 portfolios, 12 products). Edits are kept in memory, so they
// stick while the tab is open and reset on reload.
//
// To refresh the data: run the real app with `load_demo`, then record its API
// answers into demo-data.json (the recorder lives with the Figma notes).

import { flag, varianceDays } from '../rules'
import type { Activity, AppSettings, Product } from '../api'
import data from './demo-data.json'

type Json = Record<string, unknown>
const db = structuredClone(data) as unknown as {
  get: Record<string, unknown>; text: Record<string, string>
  products: Product[]; workstreams: Json[]; activities: Activity[]
}

const json = (body: unknown, status = 200) =>
  new Response(status === 204 ? null : JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
const page = (rows: unknown[]) => json({ count: rows.length, next: null, previous: null, results: rows })
const nextId = (rows: { id: number }[]) => rows.reduce((m, r) => Math.max(m, r.id), 0) + 1
const settings = () => db.get['settings/'] as AppSettings

// Re-work the two calculated fields the server would normally fill in, using the
// same rules the browser already has (rules.ts mirrors the Excel formulas).
function recalc(a: Activity) {
  a.variance_days = varianceDays(a.end, a.baseline_end)
  a.flag = flag(a.name, a.status, a.start, a.end, a.variance_days, settings().today)
  // Keep the Export table in step with the edit.
  for (const k of Object.keys(db.get).filter((k) => k.startsWith('export/'))) {
    const row = (db.get[k] as Json[]).find((r) => r.id === a.code)
    if (row) Object.assign(row, { activity: a.name, owner: a.owner, type: a.type, status: a.status, start: a.start, end: a.end, baseline_end: a.baseline_end, variance_days: a.variance_days, flag: a.flag })
  }
}

// Export filters, applied here because only the unfiltered lists were recorded.
function exportRows(q: URLSearchParams): Json[] {
  const include = q.get('include') ?? 'Roadmap items only'
  const rows = (db.get[`export/?${new URLSearchParams({ include })}`] ?? []) as Json[]
  const portfolioOf = (name: unknown) => db.products.find((p) => p.name === name)?.portfolio_name
  return rows.filter((r) =>
    (['product', 'workstream', 'status', 'type', 'flag'] as const).every((k) => !q.get(k) || q.get(k) === 'All' || r[k] === q.get(k)) &&
    (!q.get('portfolio') || q.get('portfolio') === 'All' || portfolioOf(r.product) === q.get('portfolio')))
}

function handle(method: string, path: string, q: URLSearchParams, body: Json): Response {
  const parts = path.split('/').filter(Boolean)
  const [res, id, extra] = [parts[0], Number(parts[1]), parts[2]]

  if (method === 'GET') {
    if (res === 'products' && id) return json(db.products.find((p) => p.id === id))
    if (res === 'products') return page(db.products)
    if (res === 'workstreams') return page(db.workstreams)
    if (res === 'activities') {
      const product = Number(q.get('product'))
      return page(db.activities.filter((a) => !product || a.product === product).sort((a, b) => a.sort_order - b.sort_order))
    }
    if (res === 'programme') return json(db.get[q.get('include') ? `programme/?include=${encodeURIComponent(q.get('include')!)}` : 'programme/'] ?? [])
    if (res === 'export') return json(exportRows(q))
    const hit = db.get[path]
    return hit === undefined ? json({ detail: 'Not in the demo data' }, 404) : json(hit)
  }

  if (res === 'activities') {
    if (method === 'POST') {
      const after = db.activities.find((a) => a.id === body.insert_after)
      const ws = after?.workstream ?? (body.workstream as number | null) ?? null
      const product = db.products.find((p) => p.id === body.product)!
      const siblings = db.activities.filter((a) => a.product === product.id)
      const a: Activity = {
        id: nextId(db.activities), product: product.id, workstream: ws, workstream_name: String(db.workstreams.find((w) => w.id === ws)?.name ?? ''),
        code: `${product.code}-${String(siblings.length + 1).padStart(2, '0')}`, name: String(body.name ?? 'New activity'), owner: '', type: String(body.type ?? 'Activity'),
        status: String(body.status ?? 'Not started'), start: null, end: null, baseline_end: null, percent_complete: null, on_roadmap: body.on_roadmap !== false,
        comments: '', sort_order: after ? after.sort_order + 0.5 : siblings.length, version: 1, variance_days: null, flag: '', predecessors: [],
      }
      db.activities.push(a); recalc(a)
      return json(a, 201)
    }
    const a = db.activities.find((x) => x.id === id)
    if (!a) return json({ detail: 'Not found' }, 404)
    if (method === 'DELETE') { db.activities = db.activities.filter((x) => x !== a); return json(null, 204) }
    const { version: _v, ...changes } = body
    if ('workstream' in changes) changes.workstream_name = db.workstreams.find((w) => w.id === changes.workstream)?.name ?? ''
    Object.assign(a, changes); a.version += 1; recalc(a)
    return json(a)
  }

  if (res === 'links') {
    const all = db.activities.flatMap((a) => a.predecessors.map((p) => ({ a, p })))
    if (method === 'POST') {
      const succ = db.activities.find((a) => a.id === body.successor)!, pred = db.activities.find((a) => a.id === body.predecessor)!
      const link = nextId(all.map(({ p }) => ({ id: p.link })))
      succ.predecessors.push({ link, id: pred.id, code: pred.code, type: body.type as Activity['predecessors'][0]['type'], lag_days: Number(body.lag_days ?? 0) })
      return json({ id: link, predecessor: pred.id, predecessor_code: pred.code, successor: succ.id, successor_code: succ.code, type: body.type, lag_days: body.lag_days }, 201)
    }
    const hit = all.find(({ p }) => p.link === id)
    if (hit && method === 'DELETE') hit.a.predecessors = hit.a.predecessors.filter((p) => p !== hit.p)
    if (hit && method === 'PATCH') Object.assign(hit.p, body)
    return json(method === 'DELETE' ? null : hit?.p ?? {}, method === 'DELETE' ? 204 : 200)
  }

  if (res === 'products' && method === 'POST') {
    const portfolio = (db.get['portfolios/'] as Json[]).find((p) => p.id === body.portfolio)
    const p = { id: nextId(db.products), description: '', gantt_from: null, gantt_to: null, archived: false, my_access: 'owner', portfolio_name: String(portfolio?.name ?? ''), ...body } as Product
    db.products.push(p)
    return json(p, 201)
  }
  if (res === 'products' && method === 'DELETE') { db.products = db.products.filter((p) => p.id !== id); return json(null, 204) }
  if (res === 'products' && method === 'PATCH') return json(Object.assign(db.products.find((p) => p.id === id)!, body))

  // Settings, profiles and portfolios: keep simple edits in memory.
  if (res === 'settings' && method === 'PATCH') return json(Object.assign(settings(), body))
  if ((res === 'profiles' || res === 'portfolios') && !extra) {
    const list = db.get[`${res}/`] as Json[]
    if (method === 'POST') { const row = { id: nextId(list as { id: number }[]), shares: [], my_access: 'owner', ...body }; list.push(row); return json(row, 201) }
    const row = list.find((r) => r.id === id)
    if (method === 'DELETE') { db.get[`${res}/`] = list.filter((r) => r !== row); return json(null, 204) }
    if (row && method === 'PATCH') return json(Object.assign(row, body))
  }
  if (res === 'profiles' && extra === 'copy') {
    const list = db.get['profiles/'] as Json[]
    const copy = { ...structuredClone(list.find((r) => r.id === id)), id: nextId(list as { id: number }[]), name: 'Copy', is_default: false, my_access: 'owner', shares: [] }
    list.push(copy)
    return json(copy, 201)
  }
  // Sign in/out, feedback and sharing just say "done" in the demo.
  return json(res === 'login' ? db.get['me/'] : {}, 200)
}

export function install() {
  const real = window.fetch.bind(window)
  window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(typeof input === 'string' ? input : input instanceof URL ? input.href : input.url, location.href)
    if (!url.pathname.startsWith('/api/')) return real(input, init)
    const path = url.pathname.slice(5)
    // The CSV and XML files: recorded once per "Include" choice (other filters aren't applied).
    const include = new URLSearchParams({ include: url.searchParams.get('include') ?? 'Roadmap items only' })
    const text = path === 'export.csv' ? db.text[`export.csv?${include}`]
      : path === 'export.xml' ? db.text[`export.xml?kind=${url.searchParams.get('kind')}&preview=1&${include}`] : undefined
    if (text !== undefined) return new Response(text, { headers: { 'Content-Type': 'text/plain' } })
    const body = init?.body ? JSON.parse(String(init.body)) : {}
    return handle((init?.method ?? 'GET').toUpperCase(), path, url.searchParams, body)
  }

  // The Download button is a plain link to /api/export..., which fetch never sees.
  // Catch the click and hand over the recorded file instead.
  document.addEventListener('click', async (e) => {
    const link = (e.target as HTMLElement).closest?.('a[href^="/api/export"]') as HTMLAnchorElement | null
    if (!link) return
    e.preventDefault()
    const res = await window.fetch(link.getAttribute('href')!)
    const blob = new Blob([await res.text()], { type: link.href.includes('.csv') ? 'text/csv' : 'application/xml' })
    const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: link.getAttribute('download') || (link.href.includes('.csv') ? 'baseline-export.csv' : 'baseline-export.xml') })
    a.click()
  }, true)
}
