// The whole app: sign-in, then the top bar over the carousel.

import { useCallback, useEffect, useMemo, useState } from 'react'
import Box from '@mui/material/Box'
import Chip from '@mui/material/Chip'
import CssBaseline from '@mui/material/CssBaseline'
import Typography from '@mui/material/Typography'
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

const ORDER: PageKey[] = ['portfolio', 'product', 'export']
const TITLES: Record<PageKey, string> = { portfolio: 'Portfolio', product: 'Products', export: 'Export' }

// The page you're on is kept in the address (#portfolio), so a refresh or a shared link lands there.
function fromHash(): number {
  const h = location.hash.slice(1)
  return h === 'settings' ? SETTINGS : ORDER.indexOf(h as PageKey) + 1
}

function Coming({ what }: { what: string }) {
  return (
    <Box sx={{ p: 4, color: 'text.secondary' }}>
      <Typography variant="mono">{what} is built in the next pull request.</Typography>
    </Box>
  )
}

export default function App() {
  const [user, setUser] = useState<User | null | undefined>(undefined)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [rows, setRows] = useState<ProgrammeRow[]>([])
  const [at, setAt] = useState(fromHash)
  const [before, setBefore] = useState(HOME)
  const [pop, setPop] = useState<'feedback' | 'profile' | null>(null)
  const [tick, setTick] = useState(0) // goes up whenever anyone changes anything, so pages reload
  const [, setOpenProduct] = useState<number | null>(null) // the product the Products page shows (next pull request)

  const colours: Colours = withStandard(profile?.colours as Partial<Colours>)
  const colourKey = JSON.stringify(colours)
  const theme = useMemo(() => makeTheme(JSON.parse(colourKey)), [colourKey])

  // Who's signed in, and their profile (their own default one).
  useEffect(() => {
    api<{ user: User | null }>('me/').then((r) => setUser(r.user)).catch(() => setUser(null))
  }, [])
  const loadProgramme = useCallback(() => { api<ProgrammeRow[]>('programme/').then(setRows).catch(() => {}) }, [])
  useEffect(() => {
    if (!user) return
    api<Profile[]>('profiles/').then((ps) => setProfile(ps.find((p) => p.my_access === 'owner' && p.is_default) ?? null))
    loadProgramme()
  }, [user, loadProgramme])

  // Live: refresh the home page counts and the open pages whenever anyone changes anything.
  useLive({ products: [], programme: true }, (n) => { if (n.event !== 'presence') { loadProgramme(); setTick((t) => t + 1) } }, !!user)

  const go = useCallback((k: number) => {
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

  // The gear toggles: a second click closes Settings and goes back to where you were.
  const gear = () => { if (at === SETTINGS) go(before); else { setBefore(at); go(SETTINGS) } }

  const signOut = async () => {
    await api('logout/', { method: 'POST' }).catch(() => {})
    setUser(null)
    setProfile(null)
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
    key, title: TITLES[key], chip: <Chip label={chips[key]} />, body: <Coming what={`The ${TITLES[key]} page`} />,
    ...(key === 'portfolio' ? portfolio : {}),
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
          wall={<BrillianceWall glass={profile?.moving_glass ?? true} />}
          settings={<Coming what="Settings" />}
          pages={pages}
        />
        {pop === 'profile' && <ProfileMenu user={user} onClose={() => setPop(null)} onSignOut={signOut} />}
      </Box>
      <FeedbackDialog open={pop === 'feedback'} onClose={() => setPop(null)}
        page={at === SETTINGS ? 'Settings' : at === HOME ? 'Home' : TITLES[ORDER[at - 1]]} />
    </ThemeProvider>
  )
}
