// Every colour people can change in Settings > Colours, with its standard value.
// The standard values are the AtkinsRéalis palette. Status colours are the
// spreadsheet's Settings sheet hex codes, which also feed the Figma CSV.

export type ColourKey =
  | 'bg' | 'text' | 'action' | 'wall'
  | 'portfolio' | 'product' | 'export'
  | 'ns' | 'ip' | 'done' | 'late' | 'ms'

export type Colours = Record<ColourKey, string>

export const ROLE_GROUPS: { title: string; roles: { key: ColourKey; label: string }[] }[] = [
  { title: 'App', roles: [
    { key: 'bg', label: 'Background' }, { key: 'text', label: 'Text' }, { key: 'action', label: 'Buttons and today' },
    { key: 'wall', label: 'Home wall' },
  ] },
  { title: 'Pages', roles: [
    { key: 'portfolio', label: 'Portfolio' }, { key: 'product', label: 'Products' }, { key: 'export', label: 'Export' },
  ] },
  { title: 'Status (also used in the CSV)', roles: [
    { key: 'ns', label: 'Not started' }, { key: 'ip', label: 'In progress' }, { key: 'done', label: 'Completed' },
    { key: 'late', label: 'Past baseline' }, { key: 'ms', label: 'Milestone' },
  ] },
]

export const STANDARD: Colours = {
  bg: '#12222B', text: '#BEDAE5', action: '#B9FF00', wall: '#192D38',
  portfolio: '#BEDAE5', product: '#3F32F1', export: '#B9FF00',
  ns: '#BEDAE5', ip: '#3F32F1', done: '#05E560', late: '#FF2929', ms: '#BE02F8',
}

// The four built-in themes in Settings. Baseline is the standard look.
export const THEMES: { name: string; colours: Colours }[] = [
  { name: 'Baseline', colours: STANDARD },
  { name: 'Daylight', colours: {
    bg: '#F2F8FA', text: '#192D38', action: '#3F32F1', wall: '#E3EEF2',
    portfolio: '#192D38', product: '#3F32F1', export: '#05E560',
    ns: '#9FB8C4', ip: '#3F32F1', done: '#05A84A', late: '#FF2929', ms: '#BE02F8',
  } },
  { name: 'Ultraviolet', colours: {
    bg: '#15112B', text: '#E4DCFF', action: '#D77BFF', wall: '#1F1940',
    portfolio: '#E4DCFF', product: '#7D74FF', export: '#D77BFF',
    ns: '#E4DCFF', ip: '#7D74FF', done: '#05E560', late: '#FF2929', ms: '#BE02F8',
  } },
  { name: 'Graphite', colours: {
    bg: '#161819', text: '#E6E8E9', action: '#05E560', wall: '#202325',
    portfolio: '#E6E8E9', product: '#2C2F31', export: '#05E560',
    ns: '#E6E8E9', ip: '#8FA3FF', done: '#05E560', late: '#FF2929', ms: '#D77BFF',
  } },
]

/** A saved custom theme, or null for an empty slot. Profiles hold four. */
export type CustomTheme = { name: string; colours: Colours } | null

export function sameColours(a: Colours, b: Colours): boolean {
  return (Object.keys(STANDARD) as ColourKey[]).every((k) => a[k].toUpperCase() === b[k].toUpperCase())
}

// The standard colours offered in Settings.
export const PALETTE: [string, string][] = [
  ['#12222B', 'Deep navy'], ['#192D38', 'Navy'], ['#3D6878', 'Slate blue'], ['#5A6D7A', 'Slate'],
  ['#BEDAE5', 'Sky'], ['#F2F8FA', 'Ice'], ['#FFFFFF', 'White'], ['#3F32F1', 'Blue'], ['#7D74FF', 'Light blue'],
  ['#BE02F8', 'Purple'], ['#D77BFF', 'Light purple'], ['#05E560', 'Green'], ['#B9FF00', 'Lime'],
  ['#94CE0D', 'Leaf'], ['#537924', 'Olive'], ['#FF2929', 'Red'],
]

export function withStandard(saved: Partial<Colours> | undefined | null): Colours {
  return { ...STANDARD, ...(saved ?? {}) }
}

function rgb(hex: string): [number, number, number] {
  const n = parseInt(hex.replace('#', '').slice(0, 6), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

function hex([r, g, b]: number[]): string {
  return '#' + [r, g, b].map((v) => Math.round(v).toString(16).padStart(2, '0')).join('').toUpperCase()
}

/** `share` of `a` mixed with the rest of `b`, like CSS color-mix(in srgb, a share%, b). */
export function mix(a: string, b: string, share: number): string {
  const x = rgb(a), y = rgb(b)
  return hex(x.map((v, i) => v * share + y[i] * (1 - share)))
}

function luminance(c: string): number {
  const [r, g, b] = rgb(c).map((v) => {
    const s = v / 255
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4)
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

/** True for light backgrounds, so the theme can switch MUI into light mode. */
export function isLight(c: string): boolean {
  return luminance(c) > 0.4
}

/** White or deep navy text, whichever reads better on the colour. */
export function onColour(c: string): string {
  const L = luminance(c)
  return 1.05 / (L + 0.05) >= (L + 0.05) / (luminance('#12222B') + 0.05) ? '#FFFFFF' : '#12222B'
}
