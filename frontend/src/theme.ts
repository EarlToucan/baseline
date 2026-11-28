// Baseline's Material UI v9 theme: the single source of truth for colour, type and shape.
// The same token names are mirrored as Figma variables, so design and code stay in step.
//
// Everyone can change the colours in Settings, so the theme is built from a set of
// colours (see colours.ts). Surfaces, lines and quiet text are mixed from the
// background and text colours, and text on a coloured bar is picked for contrast.

import { createTheme, type Theme } from '@mui/material/styles'
import { mix, onColour, type Colours } from './colours'

export const fonts = {
  // Stand-in for the brand font (Bienvenue), which is added after the POC.
  sans: '"Inter Tight", "Helvetica Neue", Helvetica, Arial, sans-serif',
  mono: '"IBM Plex Mono", ui-monospace, Menlo, monospace',
}

// Fixed brand pieces: the landing wall is always drawn on navy in the brand colours.
export const brand = {
  wallNavy: '#192D38',
  wallText: '#BEDAE5', // Sky: text sitting on the wall
  brilliance: ['#B9FF00', '#94CE0D', '#7BAE16', '#537924', '#39572D'],
}

// Sizes the layout depends on.
export const sizes = {
  bar: 44, // top bar height
  strip: 11, // a thin carousel tab: a quarter of the bar
}

type Swatch = { main: string; contrastText: string }

declare module '@mui/material/styles' {
  interface Palette {
    page: { portfolio: Swatch; product: Swatch; export: Swatch }
    status: { notStarted: string; inProgress: string; completed: string; pastBaseline: string; milestone: string }
    surface: { base: string; raise: string; soft: string; strong: string; muted: string; line: string; field: string }
  }
  interface PaletteOptions {
    page?: Palette['page']
    status?: Palette['status']
    surface?: Palette['surface']
  }
  interface TypographyVariants { mono: React.CSSProperties }
  interface TypographyVariantsOptions { mono?: React.CSSProperties }
}
declare module '@mui/material/Typography' {
  interface TypographyPropsVariantOverrides { mono: true }
}

const sw = (c: string): Swatch => ({ main: c, contrastText: onColour(c) })

export function makeTheme(c: Colours): Theme {
  const surface = {
    base: mix(c.bg, c.text, 0.9),
    raise: mix(c.bg, c.text, 0.84),
    soft: mix(c.bg, c.text, 0.86),
    strong: mix(c.bg, c.text, 0.62),
    muted: mix(c.bg, c.text, 0.38),
    line: mix(c.bg, c.text, 0.78),
    field: mix(c.bg, '#000000', 0.8),
  }
  return createTheme({
    palette: {
      mode: 'dark',
      background: { default: c.bg, paper: surface.base },
      text: { primary: c.text, secondary: surface.muted },
      divider: surface.line,
      primary: sw(c.action),
      secondary: sw(c.text),
      error: sw(c.late),
      success: sw(c.done),
      page: { portfolio: sw(c.portfolio), product: sw(c.product), export: sw(c.export) },
      status: { notStarted: c.ns, inProgress: c.ip, completed: c.done, pastBaseline: c.late, milestone: c.ms },
      surface,
    },
    typography: {
      fontFamily: fonts.sans,
      h1: { fontWeight: 500, fontSize: 'clamp(30px, 7vw, 84px)', lineHeight: 0.9, letterSpacing: '-0.04em' },
      h2: { fontWeight: 400, fontSize: 'clamp(22px, 5vw, 58px)', lineHeight: 0.95, letterSpacing: '-0.035em' },
      h4: { fontWeight: 500, fontSize: 15, letterSpacing: '-0.02em' },
      mono: { fontFamily: fonts.mono, fontSize: 10, letterSpacing: '0.02em' },
      button: { textTransform: 'none', fontWeight: 500 },
    },
    shape: { borderRadius: 0 },
    transitions: { easing: { easeInOut: 'cubic-bezier(.65, 0, .35, 1)' } },
    components: {
      MuiCssBaseline: {
        styleOverrides: { body: { fontSize: 14, lineHeight: 1.45 } },
      },
      // Pill buttons with hairline borders; the filled one uses the action colour.
      MuiButton: {
        defaultProps: { disableElevation: true, size: 'small', color: 'secondary', variant: 'outlined' },
        styleOverrides: {
          root: { borderRadius: 999, paddingInline: 14, minWidth: 0, whiteSpace: 'nowrap' },
          outlined: { borderColor: surface.strong },
        },
      },
      MuiChip: {
        defaultProps: { variant: 'outlined', size: 'small' },
        styleOverrides: { root: { borderRadius: 999, borderColor: surface.strong } },
      },
      MuiIconButton: {
        styleOverrides: {
          root: {
            width: 19, height: 19, padding: 0, border: `1px solid ${surface.strong}`, color: c.text,
            '& svg': { width: 11, height: 11 },
            '&:hover': { backgroundColor: surface.raise },
          },
        },
      },
      // Rules, not shadows.
      MuiPaper: {
        defaultProps: { elevation: 0, square: true },
        styleOverrides: { root: { backgroundImage: 'none', border: `1px solid ${surface.strong}` } },
      },
      MuiDialog: {
        styleOverrides: { paper: { backgroundColor: surface.base, width: 'min(420px, 100%)', margin: 16 } },
      },
      MuiBackdrop: {
        styleOverrides: { root: { backgroundColor: mix(c.bg, '#000000', 0.55) + '88' } },
      },
      MuiOutlinedInput: {
        styleOverrides: {
          root: { backgroundColor: surface.field, '& fieldset': { borderColor: surface.strong } },
        },
      },
      // Tables: hairline rules, quiet headers, a soft highlight on hover.
      MuiTableCell: {
        styleOverrides: {
          root: { borderBottom: `1px solid ${surface.line}`, paddingBlock: 9, paddingInline: 14, fontSize: 14, whiteSpace: 'nowrap' },
          head: { color: surface.muted, fontWeight: 400, backgroundColor: c.bg },
        },
      },
      MuiTableRow: {
        styleOverrides: { root: { '&.MuiTableRow-hover:hover': { backgroundColor: surface.base } } },
      },
      MuiMenu: {
        styleOverrides: { paper: { backgroundColor: surface.base, minWidth: 200 } },
      },
      MuiCheckbox: { defaultProps: { color: 'primary', size: 'small' } },
    },
  })
}
