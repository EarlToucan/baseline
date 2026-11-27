// The whole app: sign-in, then the top bar over the carousel.

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import Box from '@mui/material/Box'
import Chip from '@mui/material/Chip'
import CssBaseline from '@mui/material/CssBaseline'
import { ThemeProvider } from '@mui/material/styles'
import { api, type Profile, type ProgrammeRow, type User } from './api'
import { withStandard, type Colours } from './colours'
import { useLive } from './live'
import { makeTheme } from './theme'
import BrillianceWall from './components/BrillianceWall'
import Carousel, { HOME, SETTINGS, type CarouselPage, type PageKey } from './components/Carousel'
import FeedbackDialog from './components/FeedbackDialog'
import ProfileMenu from './components/ProfileMenu'
import SignIn from './components/SignIn'
import TopBar from './components/TopBar'
import { usePortfolio } from './pages/Portfolio'
import { useProducts } from './pages/Products'
import { useExport } from './pages/Export'
import { useSettings } from './pages/Settings'
import type { Editor } from './components/ActivityTable'

const ORDER: PageKey[] = ['portfolio', 'product', 'export']
const TITLES: Record<PageKey, string> = { portfolio: 'Portfolio', product: 'Products', export: 'Export' }

// The page you're on is kept in the address (#portfolio), so a refresh or a shared link lands there.
function fromHash(): number {
  const h = location.hash.slice(1)
  return h === 'settings' ? SETTINGS : ORDER.indexOf(h as PageKey) + 1
}

export default function App() {
  const [user, setUser] = useState<User | null | undefined>(undefined)
  const [profiles, setProfiles] = useState<Profile[]>([])
  const [using, setUsing] = useState<number | null>(() => { try { return Number(localStorage.getItem('baseline.profile')) || null } catch { return null } })
  const [preview, setPreview] = useState<{ colours: Colours; glass: boolean } | null>(null) // unsaved Settings colours
  const [rows, setRows] = useState<ProgrammeRow[]>([])
  const [at, setAt] = useState(fromHash)
  const [before, setBefore] = useState(HOME)
  const [pop, setPop] = useState<'feedback' | 'profile' | null>(null)
  const [tick, setTick] = useState(0) // goes up whenever anyone changes anything, so pages reload
  const [openProduct, setOpenProduct] = useState<number | null>(null) // the product the Products page shows
  const [here, setHere] = useState<Record<number, { user: Editor; activity: number | null }>>({}) // others on that product

  // The profile in use: the one picked in Settings (remembered on this device), else my own default.
  const profile = profiles.find((p) => p.id === using) ?? profiles.find((p) => p.my_access === 'owner' && p.is_default) ?? null
  const useProfile = (id: number) => { setUsing(id); try { localStorage.setItem('baseline.profile', String(id)) } catch { /* private window */ } }
  const colours: Colours = preview?.colours ?? withStandard(profile?.colours as Partial<Colours>)
  const colourKey = JSON.stringify(colours)
  const theme = useMemo(() => makeTheme(JSON.parse(colourKey)), [colourKey])

  // Who's signed in, and their profile (their own default one).
  useEffect(() => {
    api<{ user: User | null }>('me/').then((r) => setUser(r.user)).catch(() => setUser(null))
  }, [])
  // me/ first: it makes the default profile on someone's very first visit.
  const loadProfiles = useCallback(() => { api('me/').then(() => api<Profile[]>('profiles/')).then(setProfiles).catch(() => {}) }, [])
  const loadProgramme = useCallback(() => { api<ProgrammeRow[]>('programme/').then(setRows).catch(() => {}) }, [])
  useEffect(() => {
    if (!user) return
    loadProfiles()
    loadProgramme()
  }, [user, loadProgramme, loadProfiles])

  // Live: one connection for the whole app. Any change refreshes the home page counts
  // and the open pages. While the Products page is open it also listens to that product,
  // to show who else is there and which activity they're editing.
  const onProducts = at === ORDER.indexOf('product') + 1 && openProduct !== null
  const watching = onProducts ? openProduct : null
  const mine = useRef<{ product: number | null; activity: number | null; others: Set<number> }>({ product: null, activity: null, others: new Set() })
  const live = useLive({ products: watching === null ? [] : [watching], programme: true }, (n, reply) => {
    if (n.event !== 'presence') { loadProgramme(); setTick((t) => t + 1); return }
    const u = n.user
    if (!u || u.id === user?.id || n.product !== mine.current.product) return
    // Someone new arrived: tell them we're here too (they only hear people who join after them).
    if (n.here && !mine.current.others.has(u.id)) reply.editing(n.product, mine.current.activity)
    if (n.here) mine.current.others.add(u.id); else mine.current.others.delete(u.id)
    setHere((h) => {
      const next = { ...h }
      if (n.here) next[u.id] = { user: u, activity: n.activity ?? null }; else delete next[u.id]
      return next
    })
  }, !!user)
  // A different product (or leaving the page) starts a fresh list of who's here.
  const [seen, setSeen] = useState<number | null>(null)
  if (seen !== watching) { setSeen(watching); setHere({}) }
  useEffect(() => { mine.current = { product: watching, activity: null, others: new Set() } }, [watching])

  const go = useCallback((k: number) => {
    if (k !== SETTINGS) setPreview(null) // leaving Settings drops unsaved colours
    setPop(null)
    setAt(k)
    history.replaceState(null, '', k === HOME ? location.pathname : `#${k === SETTINGS ? 'settings' : ORDER[k - 1]}`)
  }, [])
  useEffect(() => {
    const onHash = () => setAt(fromHash())
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  const portfolio = usePortfolio({ on: !!user, tick, onOpen: (id) => { setOpenProduct(id); go(ORDER.indexOf('product') + 1) } })

  const editors: Record<number, Editor[]> = {}
  for (const h of Object.values(here)) if (h.activity !== null) (editors[h.activity] ??= []).push(h.user)
  const productsPage = useProducts({
    on: !!user, tick, productId: openProduct, setProductId: setOpenProduct,
    here: Object.values(here).map((h) => h.user), editors,
    onEditing: (activity) => { mine.current.activity = activity; if (watching !== null) live.editing(watching, activity) },
  })

  const exportPage = useExport({ on: !!user, tick, profile })
  const settingsPage = useSettings({
    on: !!user, open: at === SETTINGS, tick, user: user ?? null, profiles, active: profile,
    onUse: useProfile, reloadProfiles: loadProfiles, onPreview: setPreview,
  })

  // The gear toggles: a second click closes Settings and goes back to where you were.
  const gear = () => { if (at === SETTINGS) go(before); else { setBefore(at); go(SETTINGS) } }

  const signOut = async () => {
    await api('logout/', { method: 'POST' }).catch(() => {})
    setUser(null)
    setProfiles([])
    setPop(null)
  }

  if (user === undefined) return <ThemeProvider theme={theme}><CssBaseline /></ThemeProvider>
  if (user === null) {
    return <ThemeProvider theme={theme}><CssBaseline /><SignIn onSignedIn={setUser} /></ThemeProvider>
  }

  const products = new Set(rows.map((r) => r.code)).size
  const chips: Record<PageKey, string> = {
    portfolio: `${rows.length} workstreams`,
    product: `${products} products`,
    export: 'CSV',
  }
  const pages: CarouselPage[] = ORDER.map((key) => ({
    key, title: TITLES[key], chip: <Chip label={chips[key]} />, ...{ portfolio, product: productsPage, export: exportPage }[key],
  }))
  const lineColour = at === SETTINGS ? theme.palette.primary.main : at === HOME ? theme.palette.text.primary : theme.palette.page[ORDER[at - 1]].main

  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <Box sx={{ height: '100dvh', display: 'flex', flexDirection: 'column', position: 'relative', overflow: 'clip' }}>
        <TopBar
          lineColour={lineColour}
          onHome={() => go(HOME)}
          onFeedback={() => setPop(pop === 'feedback' ? null : 'feedback')}
          onSettings={gear}
          onProfile={() => setPop(pop === 'profile' ? null : 'profile')}
          open={{ feedback: pop === 'feedback', settings: at === SETTINGS, profile: pop === 'profile' }}
        />
        <Carousel
          at={at}
          onGo={go}
          wall={<BrillianceWall glass={preview?.glass ?? profile?.moving_glass ?? true} />}
          settings={settingsPage.body}
          settingsActions={settingsPage.actions}
          pages={pages}
        />
        {pop === 'profile' && <ProfileMenu user={user} onClose={() => setPop(null)} onSignOut={signOut} />}
      </Box>
      <FeedbackDialog open={pop === 'feedback'} onClose={() => setPop(null)}
        page={at === SETTINGS ? 'Settings' : at === HOME ? 'Home' : TITLES[ORDER[at - 1]]} />
    </ThemeProvider>
  )
}
