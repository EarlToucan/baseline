// Baseline's navigation: one vertical carousel (agreed in Concepts 5 to 25), with
// Settings as a drop-down (Concept 27).
//
// Every page is a full-size panel in one stack. Choosing a page slides the whole
// stack, so the page arrives at its final size. Other pages show as thin tabs: ones
// you've passed at the top, ones to come at the bottom. A thin tab grows to a full
// bar while hovered.
//
// Settings drops down from under the top bar over whatever page you're on and pushes
// that page down under a light dim; a click on the dimmed part closes it.
//
// The home rows line up with the logo: the number sits in the margin, the page name
// starts where BASELINE starts, recent items sit in fixed columns so they line up
// from row to row, and each row ends in a selector.

import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Typography from '@mui/material/Typography'
import { useTheme } from '@mui/material/styles'
import { fonts, sizes } from '../theme'

export type PageKey = 'portfolio' | 'product' | 'export'

export type CarouselPage = {
  key: PageKey
  title: string
  chip?: ReactNode // shown on the page bar when there's no bar content
  recent?: ReactNode // the home row's recent items (or a short summary)
  selector?: ReactNode // the home row's selector on the right
  bar?: ReactNode // filters, actions and stats on the page bar (replaces the chip there)
  heading?: ReactNode // replaces the title on the page bar (the title still names the tab and home row)
  body: ReactNode
}

export const HOME = 0
export const GUTTER = 32 // where the logo starts; page names line up with it

type Props = {
  at: number // 0 home, 1.. the pages in order
  onGo: (at: number) => void
  wall: ReactNode
  settingsOpen: boolean
  onCloseSettings: () => void
  onDone: () => void
  settings: ReactNode
  settingsActions?: ReactNode
  pages: CarouselPage[]
}

const SLIDE = '.75s'

function num(i: number) {
  return String(i).padStart(2, '0')
}

// The page number, sitting in the margin left of the name.
function Num({ i, size = 15 }: { i: number; size?: number }) {
  return <Typography variant="mono" sx={{ position: 'absolute', left: 8, width: GUTTER - 10, fontSize: size, opacity: 0.75, lineHeight: 1 }}>{num(i)}</Typography>
}

export default function Carousel({ at, onGo, wall, settingsOpen, onCloseSettings, onDone, settings, settingsActions, pages }: Props) {
  const theme = useTheme()
  const view = useRef<HTMLDivElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  const firstRow = useRef<HTMLDivElement>(null)
  const [V, setV] = useState(0)
  const [P, setP] = useState(0) // the Settings drop-down's height
  const [big, setBig] = useState(60)
  const [hover, setHover] = useState<number | null>(null)
  // Slide when the page changes, but not when the window is resized.
  const [sliding, setSliding] = useState(false)
  const [prevAt, setPrevAt] = useState(at)
  if (prevAt !== at) { setPrevAt(at); setSliding(true) }
  const n = pages.length

  useLayoutEffect(() => {
    const measure = () => {
      const v = view.current?.clientHeight ?? 0
      setV(v)
      setP(Math.min(v - 96, panel.current?.scrollHeight ?? 0))
      setBig(firstRow.current?.offsetHeight ?? 60)
      setSliding(false)
    }
    measure()
    const ro = new ResizeObserver(measure)
    if (view.current) ro.observe(view.current)
    if (panel.current?.firstElementChild) ro.observe(panel.current.firstElementChild)
    return () => ro.disconnect()
  }, [])

  // Where the thin tabs sit: passed pages stack down from the top, pages to come stack up
  // from the bottom. A hovered tab is full height and the others move out of its way.
  const h = (j: number) => (j === hover ? big : sizes.strip)
  const tops: Record<number, number> = {}
  let y = 0
  for (let j = 1; j < at; j++) { tops[j] = y; y += h(j) }
  y = V
  for (let j = n; j > Math.max(at, 0); j--) { y -= h(j); tops[j] = y }

  const pageColour = (key: PageKey) => theme.palette.page[key]
  const push = settingsOpen ? P : 0
  const ease = theme.transitions.easing.easeInOut

  return (
    // The clip reaches up under the top bar so the home wall can run up to the bar's line.
    <Box ref={view} sx={{ position: 'relative', flex: '1 1 auto', minHeight: 0, overflow: 'clip', overflowClipMargin: `${sizes.bar - sizes.line}px` }}>
      {/* Everything below Settings: pushed down while it's open */}
      <Box sx={{ position: 'absolute', inset: 0, transform: `translateY(${push}px)`, transition: `transform .45s ${ease}`,
        '@media (prefers-reduced-motion: reduce)': { transition: 'none' } }}>
        <Box
          sx={{ position: 'absolute', left: 0, right: 0, top: 0, transform: `translateY(${-at * V}px)`,
            transition: sliding ? `transform ${SLIDE} ${ease}` : 'none',
            '@media (prefers-reduced-motion: reduce)': { transition: 'none' } }}
        >
          {/* Home: the wall fills whatever height the index rows leave */}
          <Box inert={at !== HOME} sx={{ height: V, display: 'flex', flexDirection: 'column' }}>
            {wall}
            <Box component="nav" aria-label="Pages">
              {pages.map((p, i) => (
                <Box key={p.key} ref={i === 0 ? firstRow : undefined} onClick={() => onGo(i + 1)}
                  sx={{ position: 'relative', display: 'grid', gridTemplateColumns: 'minmax(260px, 330px) minmax(0, 1fr) auto', alignItems: 'center', columnGap: 3,
                    pl: `${GUTTER}px`, pr: 2.5, minHeight: 92, cursor: 'pointer', borderTop: 1, borderColor: 'transparent',
                    bgcolor: pageColour(p.key).main, color: pageColour(p.key).contrastText,
                    '& + &': { borderTopColor: `color-mix(in srgb, ${pageColour(p.key).contrastText} 40%, transparent)` },
                    '&:hover .t, & .t:focus-visible': { textDecoration: 'underline', textDecorationThickness: 2, textUnderlineOffset: 6 } }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', '& > span:first-of-type': { top: '50%', mt: '-7px' } }}>
                    <Num i={i + 1} />
                    <Box component="button" type="button" className="t" onClick={(e) => { e.stopPropagation(); onGo(i + 1) }}
                      sx={{ p: 0, border: 0, bgcolor: 'transparent', color: 'inherit', font: 'inherit', cursor: 'pointer', textAlign: 'left', ml: '-2px', '&:focus-visible': { outline: 'none' } }}>
                      <Typography variant="h2" component="span" sx={{ fontSize: 'clamp(40px, 4vw, 58px)', fontWeight: 500, letterSpacing: '-0.03em', lineHeight: 1 }}>{p.title}</Typography>
                    </Box>
                  </Box>
                  <Box sx={{ minWidth: 0 }} onClick={(e) => e.stopPropagation()}>{p.recent}</Box>
                  <Box onClick={(e) => e.stopPropagation()}>{p.selector}</Box>
                </Box>
              ))}
            </Box>
          </Box>

          {/* The pages, each one screen tall, leaving room for its own thin tabs */}
          {pages.map((p, i) => (
            <Box key={p.key} component="section" aria-label={p.title} inert={at !== i + 1}
              sx={{ height: V, pt: `${i * sizes.strip}px`, pb: `${(n - 1 - i) * sizes.strip}px`, display: 'flex', flexDirection: 'column', overflow: 'clip' }}>
              <Box sx={{ position: 'relative', display: 'flex', alignItems: 'flex-end', flexWrap: { xs: 'wrap', md: 'nowrap' }, columnGap: 1.5, pl: `${GUTTER}px`, pr: 2.5, pt: 2.25, flex: 'none',
                bgcolor: pageColour(p.key).main, color: pageColour(p.key).contrastText,
                '& .MuiChip-root, & .MuiButton-outlined': { borderColor: 'currentColor', color: 'inherit' },
                '& .MuiButton-contained': { bgcolor: pageColour(p.key).contrastText, color: pageColour(p.key).main },
                '& > .num': { bottom: 22 } }}>
                <Box className="num" sx={{ position: 'absolute', left: 0, width: GUTTER, '& span': { position: 'static', display: 'block', pl: 1 } }}><Num i={i + 1} size={12} /></Box>
                {p.heading ?? <Typography variant="h2" component="h1" sx={{ flex: p.bar ? '0 0 auto' : '1 1 auto', pb: 1.75, pr: 1.25, ml: '-2px' }}>{p.title}</Typography>}
                {p.bar ?? <Box sx={{ pb: 1.75 }}>{p.chip}</Box>}
              </Box>
              <Box sx={{ flex: '1 1 auto', minHeight: 0, overflow: 'auto' }}>{p.body}</Box>
            </Box>
          ))}
        </Box>

        {/* Thin tabs */}
        {pages.map((p, i) => {
          const j = i + 1, show = at > 0 && j !== at, grown = show && j === hover
          return (
            <Box key={p.key} component="button" type="button" tabIndex={show ? 0 : -1} aria-hidden={!show} onClick={() => onGo(j)}
              onMouseEnter={() => show && setHover(j)} onMouseLeave={() => setHover(null)} onFocus={() => show && setHover(j)} onBlur={() => setHover(null)}
              sx={{ position: 'absolute', left: 0, right: 0, top: tops[j] ?? 0, height: h(j), display: 'flex', alignItems: 'center', gap: '6px', pl: `${GUTTER}px`, pr: 2,
                border: 0, borderTop: 1, borderColor: `color-mix(in srgb, ${pageColour(p.key).contrastText} 40%, transparent)`, overflow: 'hidden',
                bgcolor: pageColour(p.key).main, color: pageColour(p.key).contrastText, cursor: 'pointer', zIndex: grown ? 3 : 2, textAlign: 'left',
                opacity: show ? 1 : 0, visibility: show ? 'visible' : 'hidden',
                transition: show
                  ? 'opacity .3s ease .6s, visibility 0s, top .22s ease, height .22s ease'
                  : 'opacity .12s ease, visibility 0s linear .12s, top .22s ease, height .22s ease',
                '@media (prefers-reduced-motion: reduce)': { transition: 'none' } }}>
              <Typography variant="mono" sx={{ position: 'absolute', left: 8, fontSize: grown ? 12 : 8, opacity: 0.75 }}>{num(j)}</Typography>
              <Typography component="span" sx={grown
                ? { typography: 'h2', ml: '-2px' }
                : { fontFamily: fonts.mono, fontSize: 8, fontWeight: 500, lineHeight: 1, letterSpacing: '.06em', textTransform: 'uppercase' }}>
                {p.title}
              </Typography>
            </Box>
          )
        })}

        {/* The light dim over the pushed-down page: a click closes Settings */}
        <Box aria-label="Close settings" role="button" tabIndex={-1} onClick={onCloseSettings}
          sx={{ position: 'absolute', inset: 0, zIndex: 5, cursor: 'pointer', bgcolor: 'rgba(8, 16, 20, .22)',
            opacity: settingsOpen ? 1 : 0, visibility: settingsOpen ? 'visible' : 'hidden',
            transition: settingsOpen ? 'opacity .3s ease, visibility 0s' : 'opacity .3s ease, visibility 0s linear .3s' }} />
      </Box>

      {/* Settings: drops down from under the top bar */}
      <Box component="section" aria-label="Settings" inert={!settingsOpen} ref={panel}
        sx={{ position: 'absolute', left: 0, right: 0, top: 0, maxHeight: V - 96, overflow: 'auto', zIndex: 6,
          bgcolor: 'surface.base', borderBottom: 2, borderColor: 'primary.main',
          transform: settingsOpen ? 'none' : 'translateY(-101%)', visibility: settingsOpen ? 'visible' : 'hidden',
          transition: settingsOpen ? `transform .45s ${ease}, visibility 0s` : `transform .45s ${ease}, visibility 0s linear .45s`,
          '@media (prefers-reduced-motion: reduce)': { transition: 'none' } }}>
        <Box sx={{ pl: `${GUTTER}px`, pr: 2.5, pt: 2, pb: 2 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, mb: 1.5 }}>
            <Typography variant="h4" component="h2" sx={{ fontSize: 22, mr: 'auto' }}>Settings</Typography>
            {settingsActions}
            <Button variant="contained" color="primary" onClick={onDone}>Done</Button>
          </Box>
          {settings}
        </Box>
      </Box>
    </Box>
  )
}
