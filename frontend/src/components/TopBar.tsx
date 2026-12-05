// The slim top bar: the logo with its line running to the right edge, the three
// buttons standing on the line, and the version under it. The line takes the colour
// of the page you're on.
//
// Home: the line cuts the logo through the middle, the bar above the line takes the
// wall's colour, and below the line the bar is see-through, so the wall runs up to
// meet the line (James, 28 Nov).
// Any other page (James picked "Lift", 28 Nov): BASELINE rises to stand just above the
// line, the version fades out, and the line drops a little towards the bottom of the bar.
//
// The buttons are small squares at rest. Hovering one widens it (it doesn't grow
// taller, so it never touches the top of the window) and slides its name out after
// the icon; while what it opens is showing, it stays wide and fills with the action
// colour (the icon switches colour so it always shows).

import Box from '@mui/material/Box'
import ButtonBase from '@mui/material/ButtonBase'
import Typography from '@mui/material/Typography'
import type { ReactNode } from 'react'
import { sizes } from '../theme'
import Logo from './Logo'
import { FeedbackIcon, GearIcon, PersonIcon } from './icons'

const LOGO_H = 18
const BUTTON = 24
const MOVE = '.45s cubic-bezier(.65, 0, .35, 1)'

type Props = {
  lineColour: string
  onWall: boolean // home page: blend into the brilliance wall
  onHome: () => void
  onFeedback: () => void
  onSettings: () => void
  onProfile: () => void
  open: { feedback: boolean; settings: boolean; profile: boolean }
}

function BarButton({ label, icon, open, onClick, popup }: { label: string; icon: ReactNode; open: boolean; onClick: () => void; popup?: 'dialog' | 'menu' }) {
  return (
    <ButtonBase onClick={onClick} aria-label={label} aria-expanded={open} aria-haspopup={popup} className={open ? 'open' : undefined}
      sx={{ height: BUTTON, minWidth: BUTTON, px: '4px', border: 1, borderColor: 'surface.strong', color: 'inherit', bgcolor: 'transparent', gap: 0,
        transition: 'padding .16s, gap .16s, border-color .16s, background-color .16s',
        '& svg': { width: 14, height: 14, flex: 'none' },
        '& .lbl': { maxWidth: 0, overflow: 'hidden', whiteSpace: 'nowrap', fontSize: 12.5, transition: 'max-width .2s' },
        '&:hover, &.Mui-focusVisible, &.open': { px: '10px', gap: '7px', borderColor: 'primary.main', '& .lbl': { maxWidth: 90 } },
        '&.open': { bgcolor: 'primary.main', color: 'primary.contrastText' },
        '@media (prefers-reduced-motion: reduce)': { transition: 'none', '& .lbl': { transition: 'none' } } }}>
      {icon}<span className="lbl">{label}</span>
    </ButtonBase>
  )
}

export default function TopBar({ lineColour, onWall, onHome, onFeedback, onSettings, onProfile, open }: Props) {
  const line = onWall ? sizes.line : sizes.lineLifted
  const logoTop = onWall ? line - LOGO_H / 2 : line - 6 - LOGO_H
  return (
    <Box component="header" sx={{ position: 'relative', height: sizes.bar, flex: 'none', borderBottom: 1, zIndex: 25,
      borderColor: onWall ? 'transparent' : 'divider', color: onWall ? 'wall.contrastText' : 'text.primary',
      transition: 'border-color .4s ease', '@media (prefers-reduced-motion: reduce)': { '&, & *': { transition: 'none !important' } } }}>
      {/* The bar's paint: down to the line on home (the wall shows below it), the whole bar elsewhere */}
      <Box aria-hidden sx={{ position: 'absolute', left: 0, right: 0, top: 0, height: onWall ? sizes.line : sizes.bar,
        bgcolor: onWall ? 'wall.main' : 'background.default', transition: `background-color .4s ease, height ${MOVE}` }} />
      <Box
        component="button" type="button" onClick={onHome} aria-label="Baseline home"
        sx={{ position: 'absolute', left: 32, top: logoTop, height: LOGO_H, p: 0, border: 0, bgcolor: 'transparent', color: 'inherit', cursor: 'pointer', zIndex: 1,
          transition: `top ${MOVE}`,
          '&:focus-visible': { outline: '2px solid', outlineColor: 'primary.main', outlineOffset: 3 } }}
      >
        <Logo height={LOGO_H} />
      </Box>
      <Box aria-hidden sx={{ position: 'absolute', left: 32, right: 0, top: line, height: '1.5px', mt: '-0.75px', bgcolor: lineColour, transition: `background-color .4s ease, top ${MOVE}` }} />
      {/* The buttons stand on the line */}
      <Box sx={{ position: 'absolute', right: 16, top: line - 3 - BUTTON, display: 'flex', gap: '6px', transition: `top ${MOVE}` }}>
        <BarButton label="Feedback" icon={<FeedbackIcon />} open={open.feedback} onClick={onFeedback} popup="dialog" />
        <BarButton label="Settings" icon={<GearIcon />} open={open.settings} onClick={onSettings} />
        <BarButton label="Profile" icon={<PersonIcon />} open={open.profile} onClick={onProfile} popup="menu" />
      </Box>
      <Typography variant="mono" aria-hidden={!onWall}
        sx={{ position: 'absolute', right: 16, top: line + 4, fontSize: 9, fontWeight: 500, pointerEvents: 'none',
          opacity: onWall ? 0.7 : 0, transition: `opacity .25s ease, top ${MOVE}` }}>
        v{__APP_VERSION__}
      </Typography>
    </Box>
  )
}
