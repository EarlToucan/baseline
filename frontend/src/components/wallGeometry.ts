// The brilliance wall's shape (agreed in Concepts 7 to 22): five equal bands start as a
// wall on the left and peel away in turn, top up, bottom down, then the next pair in,
// until only the lime middle band runs on to the right edge. Sky and Green step away
// like staircases; Blue and Purple turn once.

export type Band = { colour: string; path: string; width: number }

// The bands take their colours from the theme: Portfolio, Products, the action colour
// (the middle band, the baseline itself), Completed and Milestone.
const WALL = [
  { colour: '#BEDAE5', turn: 1, steps: true, run: 0.07 }, // Portfolio (Sky)
  { colour: '#3F32F1', turn: 1, steps: false, run: 0 }, // Products (Blue)
  { colour: '#B9FF00', turn: 0, steps: false, run: 0 }, // Action (Lime): the baseline, runs to the edge
  { colour: '#05E560', turn: -1, steps: true, run: 0.17 }, // Completed (Green)
  { colour: '#BE02F8', turn: -1, steps: false, run: 0 }, // Milestone (Purple)
]
export const WALL_COLOURS = WALL.map((b) => b.colour)
const PEEL = [0, 4, 1, 3] // the order the bands leave
const PEEL_AT = {
  wide: [0.12, 0.25, 0.43, 0.57], desktop: [0.12, 0.25, 0.43, 0.57],
  tablet: [0.1, 0.25, 0.44, 0.6], phone: [0.08, 0.26, 0.44, 0.62],
}

export function sizeName(width: number): keyof typeof PEEL_AT {
  return width >= 1600 ? 'wide' : width >= 900 ? 'desktop' : width >= 500 ? 'tablet' : 'phone'
}

/** Band thickness: grows with the screen width (34 at 1280, about 46 at 1920), never under 16,
 *  and capped so the five bands and their turns always fit the height available. */
export function bandHeight(W: number, H: number): number {
  const h = Math.max(16, Math.round(34 * Math.pow(W / 1280, 0.75)))
  return Math.max(14, Math.min(h, Math.floor(H / 11)))
}

// A staircase: turn, climb, turn back along, run, then turn and leave. s = +1 up, -1 down.
function staircase(yc: number, x: number, rc: number, climb: number, run: number, s: number): string {
  const y1 = yc - s * rc, y2 = y1 - s * climb, y3 = y2 - s * rc, y4 = y3 - s * rc
  const up = s > 0 ? 0 : 1, back = s > 0 ? 1 : 0
  return `M0 ${yc}H${x}A${rc} ${rc} 0 0 ${up} ${x + rc} ${y1}V${y2}A${rc} ${rc} 0 0 ${back} ${x + 2 * rc} ${y3}` +
    `H${x + 2 * rc + run}A${rc} ${rc} 0 0 ${up} ${x + 3 * rc + run} ${y4}V${s > 0 ? -9999 : 9999}`
}

function corner(yc: number, x: number, rc: number, s: number): string {
  return `M0 ${yc}H${x}A${rc} ${rc} 0 0 ${s > 0 ? 0 : 1} ${x + rc} ${yc - s * rc}V${s > 0 ? -9999 : 9999}`
}

/** The five bands as SVG path data, for a wall W wide and H tall (CSS pixels). The lime
 *  middle band always sits exactly halfway down, whatever the size. */
export function wallBands(W: number, H: number, colours: string[] = WALL_COLOURS): Band[] {
  const h = bandHeight(W, H), rc = h * 0.9, climb = h * 0.7, y0 = (H - 5 * h) / 2
  const at = PEEL_AT[sizeName(W)], turnX: Record<number, number> = {}
  PEEL.forEach((b, n) => { turnX[b] = W * at[n] })
  return WALL.map((b, i) => {
    const yc = y0 + i * h + h / 2
    const path = !b.turn ? `M0 ${yc}H${W}` : b.steps ? staircase(yc, turnX[i], rc, climb, W * b.run, b.turn) : corner(yc, turnX[i], rc, b.turn)
    return { colour: colours[i] ?? b.colour, path, width: h }
  })
}

// Hammered glass strength across the wall: clear for the first quarter, then growing to full at the edge.
export const GLASS_RAMP: [number, number][] = [[0, 0], [0.25, 0], [0.5, 0.3], [0.78, 0.65], [1, 1]]

export function glassStrength(x: number): number {
  for (let i = 1; i < GLASS_RAMP.length; i++) {
    const [x1, v1] = GLASS_RAMP[i]
    const [x0, v0] = GLASS_RAMP[i - 1]
    if (x <= x1) return v0 + ((v1 - v0) * (x - x0)) / (x1 - x0)
  }
  return 1
}
