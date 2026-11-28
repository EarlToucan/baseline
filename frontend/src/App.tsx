// The whole app: sign-in, then the top bar over the carousel.

import { useCallback, useEffect, useMemo, useState } from 'react'
import Box from '@mui/material/Box'
import Chip from '@mui/material/Chip'
import CssBaseline from '@mui/material/CssBaseline'
import { ThemeProvider } from '@mui/material/styles'
import { api, apiAll, type AppSettings, type Product, type Profile, type ProgrammeRow, type User } from './api'
import { withStandard, type Colours } from './colours'
import { useLive } from './live'
import { makeTheme } from './theme'
import BrillianceWall from './components/BrillianceWall'
import Carousel, { HOME, type CarouselPage, type PageKey } from './components/Carousel'
import FeedbackDialog from './components/FeedbackDialog'
import { HomeRecent, HomeSelector } from './components/HomeRow'
import ProfileMenu from './components/ProfileMenu'
import SignIn from './components/SignIn'
import TopBar from './components/TopBar'
import { useRecent } from './recent'
import { usePortfolio } from './pages/Portfolio'
import { useProducts } from './pages/Products'
import { FORMATS, useExport, type Format } from './pages/Export'
import { useSettings } from './pages/Settings'
import { words, WordsContext } from './words'

const ORDER: PageKey[] = ['portfolio', 'product', 'export']

// The page you're on is kept in the address (#portfolio), so a refresh or a shared link lands there.
function fromHash(): number {
  return ORDER.indexOf(location.hash.slice(1) as PageKey) + 1
}

export default function App() {
  const [user, setUser] = useState<User | null | undefined>(undefined)
  const [profiles, setProfiles] = useState<Profile[]>([])
  const [using, setUsing] = useState<number | null>(() => { try { return Number(localStorage.getItem('baseline.profile')) || null } catch { return null } })
  const [preview, setPreview] = useState<{ colours: Colours; glass: boolean } | null>(null) // unsaved Settings colours
  const [rows, setRows] = useState<ProgrammeRow[]>([])
  const [products, setProducts] = useState<Product[]>([])
  const [at, setAt] = useState(fromHash)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [pop, setPop] = useState<'feedback' | 'profile' | null>(null)
  const [tick, setTick] = useState(0) // goes up whenever anyone changes anything, so pages reload
  const [openProduct, setOpenProduct] = useState<number | null>(null) // the product the Products page shows
  const [format, setFormat] = useState<Format>('csv') // the Export page's format
  const [itemWord, setItemWord] = useState<AppSettings['item_word']>('Product') // Products or Projects, set in Settings
  const W = useMemo(() => words(itemWord), [itemWord])
  const TITLES: Record<PageKey, string> = { portfolio: 'Portfolio', product: W.Many, export: 'Export' }
  const recent = useRecent(user?.id ?? null)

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
  const loadProgramme = useCallback(() => {
    api<ProgrammeRow[]>('programme/').then(setRows).catch(() => {})
    api<AppSettings>('settings/').then((s) => setItemWord(s.item_word)).catch(() => {})
    apiAll<Product>('products/').then((ps) => setProducts(ps.filter((p) => !p.archived))).catch(() => {})
  }, [])
  useEffect(() => {
    if (!user) return
    loadProfiles()
    loadProgramme()
  }, [user, loadProgramme, loadProfiles])

  // Live: one connection for the whole app. Any change anyone saves refreshes the
  // home page and the open pages.
  useLive({ products: [], programme: true }, () => { loadProgramme(); setTick((t) => t + 1) }, !!user)

  const closeSettings = useCallback(() => { setSettingsOpen(false); setPreview(null) }, [])
  const go = useCallback((k: number) => {
    closeSettings()
    setPop(null)
    setAt(k)
    history.replaceState(null, '', k === HOME ? location.pathname : `#${ORDER[k - 1]}`)
  }, [closeSettings])
  useEffect(() => {
    const onHash = () => setAt(fromHash())
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  const openProductPage = (id: number) => { setOpenProduct(id); go(ORDER.indexOf('product') + 1) }
  // Remember each product someone opens, for the home page's recent list.
  const { mark } = recent
  const onProductPage = at === ORDER.indexOf('product') + 1
  useEffect(() => { if (onProductPage && openProduct !== null) mark(openProduct) }, [onProductPage, openProduct, mark])

  // The pages are built here, outside WordsContext, so they're handed the words directly.
  const portfolio = usePortfolio({ on: !!user, tick, onOpen: openProductPage, W })
  const productsPage = useProducts({ on: !!user, tick, productId: openProduct, setProductId: setOpenProduct, W })
  const exportPage = useExport({ on: !!user, tick, profile, format, setFormat, W })
  const settingsPage = useSettings({
    on: !!user, open: settingsOpen, tick, user: user ?? null, profiles, active: profile, W,
    onUse: useProfile, reloadProfiles: loadProfiles, onPreview: setPreview, reloadApp: () => { loadProgramme(); setTick((t) => t + 1) },
  })

  // The gear toggles: a second click closes Settings (without saving).
  const gear = () => { setPop(null); if (settingsOpen) closeSettings(); else setSettingsOpen(true) }
  const done = async () => { if (await settingsPage.done()) closeSettings() }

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

  const nProducts = new Set(rows.map((r) => r.code)).size
  const nPortfolios = new Set(products.map((p) => p.portfolio)).size
  const behind = rows.filter((r) => ['Behind baseline', 'Overdue'].includes(r.flag)).length
  const byId = new Map(products.map((p) => [p.id, p]))
  const recentProducts = recent.items.filter((r) => byId.has(r.id)).slice(0, 6).map((r) => ({ key: r.id, label: byId.get(r.id)!.name, at: r.at, onClick: () => openProductPage(r.id) }))
  const shownProduct = byId.get(openProduct ?? recent.items.find((r) => byId.has(r.id))?.id ?? -1) ?? products[0]

  const home: Record<PageKey, Pick<CarouselPage, 'recent' | 'selector'>> = {
    portfolio: { recent: <HomeRecent summary={`${nPortfolios} ${nPortfolios === 1 ? 'portfolio' : 'portfolios'} · ${W.count(nProducts)} · ${rows.length} workstreams${behind ? ` · ${behind} behind` : ''}`} /> },
    product: {
      recent: <HomeRecent items={recentProducts} summary={recentProducts.length ? undefined : W.count(products.length)} />,
      selector: <HomeSelector label="Open" value={shownProduct?.name ?? `Pick a ${W.one}`} options={products.map((p) => ({ value: String(p.id), label: p.name }))}
        onPick={(v) => openProductPage(Number(v))} />,
    },
    export: {
      selector: <HomeSelector label="Format" value={FORMATS[format]} options={Object.entries(FORMATS).map(([value, label]) => ({ value, label }))}
        onPick={(v) => { setFormat(v as Format); go(ORDER.indexOf('export') + 1) }} />,
    },
  }
  const chips: Record<PageKey, string> = { portfolio: `${rows.length} workstreams`, product: W.count(nProducts), export: FORMATS[format] }
  const pages: CarouselPage[] = ORDER.map((key) => ({
    key, title: TITLES[key], chip: <Chip label={chips[key]} />, ...home[key], ...{ portfolio, product: productsPage, export: exportPage }[key],
  }))
  const lineColour = settingsOpen ? theme.palette.primary.main : at === HOME ? theme.palette.text.primary : theme.palette.page[ORDER[at - 1]].main

  return (
    <ThemeProvider theme={theme}>
      <WordsContext.Provider value={W}>
      <CssBaseline />
      <Box sx={{ height: '100dvh', display: 'flex', flexDirection: 'column', position: 'relative', overflow: 'clip' }}>
        <TopBar
          lineColour={lineColour}
          onWall={at === HOME && !settingsOpen}
          onHome={() => go(HOME)}
          onFeedback={() => setPop(pop === 'feedback' ? null : 'feedback')}
          onSettings={gear}
          onProfile={() => setPop(pop === 'profile' ? null : 'profile')}
          open={{ feedback: pop === 'feedback', settings: settingsOpen, profile: pop === 'profile' }}
        />
        <Carousel
          at={at}
          onGo={go}
          wall={<BrillianceWall glass={preview?.glass ?? profile?.moving_glass ?? true} />}
          settingsOpen={settingsOpen}
          onCloseSettings={closeSettings}
          onDone={done}
          settings={settingsPage.body}
          settingsActions={settingsPage.actions}
          pages={pages}
        />
        {pop === 'profile' && <ProfileMenu user={user} onClose={() => setPop(null)} onSignOut={signOut} />}
      </Box>
      <FeedbackDialog open={pop === 'feedback'} onClose={() => setPop(null)}
        page={settingsOpen ? 'Settings' : at === HOME ? 'Home' : TITLES[ORDER[at - 1]]} />
      </WordsContext.Provider>
    </ThemeProvider>
  )
}
