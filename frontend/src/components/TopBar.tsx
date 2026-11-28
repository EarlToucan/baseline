// The slim top bar: the logo with its line running to the right edge, the three
// buttons sitting on the line, and the version under it. The line takes the colour
// of the page you're on. On the home page the bar takes the wall's navy and drops
// its bottom rule, so the bar and the wall read as one surface.

import Box from '@mui/material/Box'
import IconButton from '@mui/material/IconButton'
import Typography from '@mui/material/Typography'
import { brand, sizes } from '../theme'
import Logo from './Logo'
import { FeedbackIcon, GearIcon, PersonIcon } from './icons'

const LOGO_TOP = 15, LOGO_H = 18, LINE_Y = LOGO_TOP + LOGO_H / 2

type Props = {
  lineColour: string
  onWall: boolean // home page: blend into the brilliance wall
  onHome: () => void
  onFeedback: () => void
  onSettings: () => void
  onProfile: () => void
  open: { feedback: boolean; settings: boolean; profile: boolean }
}

export default function TopBar({ lineColour, onWall, onHome, onFeedback, onSettings, onProfile, open }: Props) {
  return (
    <Box component="header" sx={{ position: 'relative', height: sizes.bar, flex: 'none', borderBottom: 1, zIndex: 25,
      borderColor: onWall ? 'transparent' : 'divider', bgcolor: onWall ? brand.wallNavy : 'background.default',
      // The wall is always navy, so on it the logo and buttons use the wall's light text.
      ...(onWall && { '& > button, & .MuiIconButton-root, & .MuiTypography-root': { color: brand.wallText }, '& .MuiIconButton-root': { borderColor: 'rgba(190,218,229,.45)' } }),
      transition: 'background-color .4s ease, border-color .4s ease' }}>
      <Box
        component="button" type="button" onClick={onHome} aria-label="Baseline home"
        sx={{ position: 'absolute', left: 32, top: LOGO_TOP, height: LOGO_H, p: 0, border: 0, bgcolor: 'transparent', color: 'text.primary', cursor: 'pointer', zIndex: 1,
          '&:focus-visible': { outline: '2px solid', outlineColor: 'primary.main', outlineOffset: 3 } }}
      >
        <Logo height={LOGO_H} />
      </Box>
      <Box aria-hidden sx={{ position: 'absolute', left: 32, right: 0, top: LINE_Y, height: '1.5px', mt: '-0.75px', bgcolor: lineColour, transition: 'background-color .4s ease' }} />
      <Box sx={{ position: 'absolute', right: 16, bottom: sizes.bar - LINE_Y + 3, display: 'flex', gap: '5px' }}>
        <IconButton aria-label="Send feedback" aria-haspopup="dialog" aria-expanded={open.feedback} onClick={onFeedback}><FeedbackIcon /></IconButton>
        <IconButton aria-label="Settings" aria-expanded={open.settings} onClick={onSettings}><GearIcon /></IconButton>
        <IconButton aria-label="Profile" aria-haspopup="menu" aria-expanded={open.profile} onClick={onProfile}><PersonIcon /></IconButton>
      </Box>
      <Typography variant="mono" sx={{ position: 'absolute', right: 16, top: LINE_Y + 3, fontSize: 9, fontWeight: 500, color: 'text.secondary' }}>
        v{__APP_VERSION__}
      </Typography>
    </Box>
  )
}
