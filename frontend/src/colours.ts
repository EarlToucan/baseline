// Every colour people can change in Settings > Colours, with its standard value.
// The standard values are the AtkinsRéalis palette. Status colours are the
// spreadsheet's Settings sheet hex codes, which also feed the Figma CSV.

export type ColourKey =
  | 'bg' | 'text' | 'action'
  | 'portfolio' | 'product' | 'export'
  | 'ns' | 'ip' | 'done' | 'late' | 'ms'

export type Colours = Record<ColourKey, string>

export const ROLE_GROUPS: { title: string; roles: { key: ColourKey; label: string }[] }[] = [
  { title: 'App', roles: [
    { key: 'bg', label: 'Background' }, { key: 'text', label: 'Text' }, { key: 'action', label: 'Buttons and today' },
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
  bg: '#12222B', text: '#BEDAE5', action: '#B9FF00',
  portfolio: '#BEDAE5', product: '#3F32F1', export: '#B9FF00',
  ns: '#BEDAE5', ip: '#3F32F1', done: '#05E560', late: '#FF2929', ms: '#BE02F8',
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

/** White or deep navy text, whichever reads better on the colour. */
export function onColour(c: string): string {
  const L = luminance(c)
  return 1.05 / (L + 0.05) >= (L + 0.05) / (luminance('#12222B') + 0.05) ? '#FFFFFF' : '#12222B'
}
