// The slim top bar: the logo with its line running to the right edge, the three
// buttons sitting on top of the line, and the version under it. The line cuts the
// logo through the middle and takes the colour of the page you're on. On the home
// page the bar takes the wall's colour and drops its bottom rule, so the bar and
// the wall read as one surface.
//
// The buttons are small squares at rest. Hovering one grows it a little and slides
// its name out after the icon; while what it opens is showing, it stays grown and
// fills with the action colour (the icon switches colour so it always shows).

import Box from '@mui/material/Box'
import ButtonBase from '@mui/material/ButtonBase'
import Typography from '@mui/material/Typography'
import type { ReactNode } from 'react'
import { sizes } from '../theme'
import Logo from './Logo'
import { FeedbackIcon, GearIcon, PersonIcon } from './icons'

const LOGO_H = 18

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
      sx={{ height: 26, minWidth: 26, px: '5px', border: 1, borderColor: 'surface.strong', color: 'inherit', bgcolor: 'transparent', gap: 0,
        transition: 'height .16s, padding .16s, gap .16s, border-color .16s, background-color .16s',
        '& svg': { width: 14, height: 14, flex: 'none' },
        '& .lbl': { maxWidth: 0, overflow: 'hidden', whiteSpace: 'nowrap', fontSize: 12.5, transition: 'max-width .2s' },
        '&:hover, &.Mui-focusVisible, &.open': { height: 32, px: '10px', gap: '7px', borderColor: 'primary.main', '& .lbl': { maxWidth: 90 } },
        '&.open': { bgcolor: 'primary.main', color: 'primary.contrastText' },
        '@media (prefers-reduced-motion: reduce)': { transition: 'none', '& .lbl': { transition: 'none' } } }}>
      {icon}<span className="lbl">{label}</span>
    </ButtonBase>
  )
}

export default function TopBar({ lineColour, onWall, onHome, onFeedback, onSettings, onProfile, open }: Props) {
  return (
    <Box component="header" sx={{ position: 'relative', height: sizes.bar, flex: 'none', borderBottom: 1, zIndex: 25,
      borderColor: onWall ? 'transparent' : 'divider', bgcolor: onWall ? 'wall.main' : 'background.default', color: onWall ? 'wall.contrastText' : 'text.primary',
      transition: 'background-color .4s ease, border-color .4s ease' }}>
      <Box
        component="button" type="button" onClick={onHome} aria-label="Baseline home"
        sx={{ position: 'absolute', left: 32, top: sizes.line - LOGO_H / 2, height: LOGO_H, p: 0, border: 0, bgcolor: 'transparent', color: 'inherit', cursor: 'pointer', zIndex: 1,
          '&:focus-visible': { outline: '2px solid', outlineColor: 'primary.main', outlineOffset: 3 } }}
      >
        <Logo height={LOGO_H} />
      </Box>
      <Box aria-hidden sx={{ position: 'absolute', left: 32, right: 0, top: sizes.line, height: '1.5px', mt: '-0.75px', bgcolor: lineColour, transition: 'background-color .4s ease' }} />
      {/* The buttons stand on the line, growing upwards */}
      <Box sx={{ position: 'absolute', right: 16, bottom: sizes.bar - sizes.line + 3, display: 'flex', alignItems: 'flex-end', gap: '6px', bgcolor: onWall ? 'wall.main' : 'background.default', pl: '6px' }}>
        <BarButton label="Feedback" icon={<FeedbackIcon />} open={open.feedback} onClick={onFeedback} popup="dialog" />
        <BarButton label="Settings" icon={<GearIcon />} open={open.settings} onClick={onSettings} />
        <BarButton label="Profile" icon={<PersonIcon />} open={open.profile} onClick={onProfile} popup="menu" />
      </Box>
      <Typography variant="mono" sx={{ position: 'absolute', right: 16, top: sizes.line + 4, fontSize: 9, fontWeight: 500, opacity: 0.7 }}>
        v{__APP_VERSION__}
      </Typography>
    </Box>
  )
}
