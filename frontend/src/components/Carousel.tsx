// Baseline's navigation: one vertical carousel (agreed in Concepts 5 to 25).
//
// Every page is a full-size panel in one stack, with Settings as a shorter panel above
// home. Choosing a page slides the whole stack, so the page arrives at its final size.
// Other pages show as thin tabs: ones you've passed at the top, ones to come at the
// bottom. A thin tab grows to a full bar while hovered. Settings dims the rest of the
// screen; a click on the dimmed part closes it.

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
  chip?: ReactNode // shown on the landing row and the page bar
  bar?: ReactNode // filters, actions and stats on the page bar (replaces the chip there)
  heading?: ReactNode // replaces the title on the page bar (the title still names the tab and home row)
  body: ReactNode
}

export const SETTINGS = -1, HOME = 0

type Props = {
  at: number // -1 settings, 0 home, 1.. the pages in order
  onGo: (at: number) => void
  wall: ReactNode
  settings: ReactNode
  settingsActions?: ReactNode
  pages: CarouselPage[]
}

const SLIDE = '.75s'

function num(i: number) {
  return String(i).padStart(2, '0')
}

export default function Carousel({ at, onGo, wall, settings, settingsActions, pages }: Props) {
  const theme = useTheme()
  const view = useRef<HTMLDivElement>(null)
  const optHead = useRef<HTMLDivElement>(null)
  const optInner = useRef<HTMLDivElement>(null)
  const firstRow = useRef<HTMLButtonElement>(null)
  const [V, setV] = useState(0)
  const [O, setO] = useState(0)
  const [big, setBig] = useState(60)
  const [hover, setHover] = useState<number | null>(null)
  // Slide when the page changes, but not when the window is resized.
  const [sliding, setSliding] = useState(false)
  const [prevAt, setPrevAt] = useState(at)
  if (prevAt !== at) { setPrevAt(at); setSliding(true) }
  const n = pages.length

  // Measure the screen, and make Settings as tall as its content (at least half the screen,
  // always leaving 96px of home in view).
  useLayoutEffect(() => {
    const measure = () => {
      const v = view.current?.clientHeight ?? 0
      const need = (optHead.current?.offsetHeight ?? 0) + (optInner.current?.scrollHeight ?? 0) + 2
      setV(v)
      setO(Math.round(Math.min(v - 96, Math.max(v / 2, need))))
      setBig(firstRow.current?.offsetHeight ?? 60)
      setSliding(false)
    }
    measure()
    const ro = new ResizeObserver(measure)
    if (view.current) ro.observe(view.current)
    if (optInner.current?.firstElementChild) ro.observe(optInner.current.firstElementChild)
    return () => ro.disconnect()
  }, [])

  const stop = (k: number) => (k < 0 ? 0 : O + k * V)

  // Where the thin tabs sit: passed pages stack down from the top, pages to come stack up
  // from the bottom. A hovered tab is full height and the others move out of its way.
  const h = (j: number) => (j === hover ? big : sizes.strip)
  const tops: Record<number, number> = {}
  let y = 0
  for (let j = 1; j < at; j++) { tops[j] = y; y += h(j) }
  y = V
  for (let j = n; j > Math.max(at, 0); j--) { y -= h(j); tops[j] = y }

  const pageColour = (key: PageKey) => theme.palette.page[key]

  return (
    <Box ref={view} sx={{ position: 'relative', flex: '1 1 auto', minHeight: 0, overflow: 'clip' }}>
      <Box
        sx={{ position: 'absolute', left: 0, right: 0, top: 0, transform: `translateY(${-stop(at)}px)`,
          transition: sliding ? `transform ${SLIDE} ${theme.transitions.easing.easeInOut}` : 'none',
          '@media (prefers-reduced-motion: reduce)': { transition: 'none' } }}
      >
        {/* Settings, above home */}
        <Box component="section" aria-label="Settings" inert={at !== SETTINGS}
          sx={{ height: O, display: 'flex', flexDirection: 'column', bgcolor: 'surface.base', borderBottom: 1, borderColor: 'divider', position: 'relative', zIndex: 4 }}>
          <Box ref={optHead} sx={{ display: 'flex', alignItems: 'flex-end', gap: 1.5, px: 2, pt: 1.75, borderBottom: 1, borderColor: 'divider', flex: 'none' }}>
            <Typography variant="mono" sx={{ flex: { xs: '0 0 28px', sm: '0 0 60px' }, pb: 1.5, color: 'text.secondary' }}>00</Typography>
            <Typography variant="h2" component="h2" sx={{ flex: '1 1 auto', fontSize: 'clamp(20px, 3.4vw, 40px)', pb: 1.25 }}>Settings</Typography>
            <Box sx={{ display: 'flex', gap: 0.75, pb: 1.25 }}>
              {settingsActions}
              <Button onClick={() => onGo(HOME)}>Done</Button>
            </Box>
          </Box>
          <Box ref={optInner} sx={{ flex: '1 1 auto', minHeight: 0, overflow: 'auto' }}>{settings}</Box>
        </Box>

        {/* Home: the wall fills whatever height the index rows leave */}
        <Box inert={at !== HOME} sx={{ height: V, display: 'flex', flexDirection: 'column' }}>
          {wall}
          <Box component="nav" aria-label="Pages">
            {pages.map((p, i) => (
              <Box key={p.key} component="button" type="button" ref={i === 0 ? firstRow : undefined} onClick={() => onGo(i + 1)}
                sx={{ width: '100%', display: 'grid', gridTemplateColumns: { xs: '28px 1fr', sm: '60px 1fr auto' }, alignItems: 'end', columnGap: 1.5,
                  px: 2, py: 1.75, border: 0, borderTop: 1, borderColor: 'transparent', textAlign: 'left', cursor: 'pointer', font: 'inherit',
                  bgcolor: pageColour(p.key).main, color: pageColour(p.key).contrastText,
                  '& + &': { borderTopColor: `color-mix(in srgb, ${pageColour(p.key).contrastText} 40%, transparent)` },
                  '&:hover .t, &:focus-visible .t': { textDecoration: 'underline', textDecorationThickness: 2, textUnderlineOffset: 6 },
                  '&:focus-visible': { outline: 'none' } }}>
                <Typography variant="mono" sx={{ opacity: 0.75 }}>{num(i + 1)}</Typography>
                <Typography className="t" variant="h2" component="span">{p.title}</Typography>
                <Box sx={{ display: { xs: 'none', sm: 'block' }, '& .MuiChip-root': { borderColor: 'currentColor', color: 'inherit' } }}>{p.chip}</Box>
              </Box>
            ))}
          </Box>
        </Box>

        {/* The pages, each one screen tall, leaving room for its own thin tabs */}
        {pages.map((p, i) => (
          <Box key={p.key} component="section" aria-label={p.title} inert={at !== i + 1}
            sx={{ height: V, pt: `${i * sizes.strip}px`, pb: `${(n - 1 - i) * sizes.strip}px`, display: 'flex', flexDirection: 'column', overflow: 'clip' }}>
            <Box sx={{ display: 'flex', alignItems: 'flex-end', flexWrap: { xs: 'wrap', md: 'nowrap' }, columnGap: 1.5, px: 2, pt: 2.75, flex: 'none',
              bgcolor: pageColour(p.key).main, color: pageColour(p.key).contrastText,
              '& .MuiChip-root, & .MuiButton-outlined': { borderColor: 'currentColor', color: 'inherit' },
              '& .MuiButton-contained': { bgcolor: pageColour(p.key).contrastText, color: pageColour(p.key).main } }}>
              <Typography variant="mono" sx={{ flex: { xs: '0 0 28px', sm: '0 0 60px' }, pb: 1.75, opacity: 0.75 }}>{num(i + 1)}</Typography>
              {p.heading ?? <Typography variant="h2" component="h1" sx={{ flex: p.bar ? '0 0 auto' : '1 1 auto', pb: 1.75, pr: 1.25 }}>{p.title}</Typography>}
              {p.bar ?? <Box sx={{ pb: 1.75, display: { xs: 'none', sm: 'block' } }}>{p.chip}</Box>}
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
            sx={{ position: 'absolute', left: 0, right: 0, top: tops[j] ?? 0, height: h(j), display: 'flex', alignItems: 'center', gap: '6px', px: 2,
              border: 0, borderTop: 1, borderColor: `color-mix(in srgb, ${pageColour(p.key).contrastText} 40%, transparent)`, overflow: 'hidden',
              bgcolor: pageColour(p.key).main, color: pageColour(p.key).contrastText, cursor: 'pointer', zIndex: grown ? 3 : 2, textAlign: 'left',
              opacity: show ? 1 : 0, visibility: show ? 'visible' : 'hidden',
              transition: show
                ? 'opacity .3s ease .6s, visibility 0s, top .22s ease, height .22s ease'
                : 'opacity .12s ease, visibility 0s linear .12s, top .22s ease, height .22s ease',
              '@media (prefers-reduced-motion: reduce)': { transition: 'none' } }}>
            <Typography variant="mono" sx={{ fontSize: grown ? 10 : 8, flex: grown ? { xs: '0 0 28px', sm: '0 0 60px' } : 'none', opacity: 0.75, textTransform: 'uppercase' }}>{num(j)}</Typography>
            <Typography component="span" sx={grown
              ? { typography: 'h2' }
              : { fontFamily: fonts.mono, fontSize: 8, fontWeight: 500, lineHeight: 1, letterSpacing: '.06em', textTransform: 'uppercase' }}>
              {p.title}
            </Typography>
          </Box>
        )
      })}

      {/* The dimmed home page under Settings: a click closes Settings */}
      <Box aria-label="Close settings" role="button" tabIndex={-1} onClick={() => onGo(HOME)}
        sx={{ position: 'absolute', left: 0, right: 0, bottom: 0, top: O, zIndex: 3, cursor: 'pointer',
          bgcolor: `color-mix(in srgb, ${theme.palette.background.default} 55%, transparent)`,
          opacity: at === SETTINGS ? 1 : 0, visibility: at === SETTINGS ? 'visible' : 'hidden',
          transition: at === SETTINGS ? 'opacity .45s ease .25s, visibility 0s' : 'opacity .3s ease, visibility 0s linear .3s' }} />
    </Box>
  )
}
