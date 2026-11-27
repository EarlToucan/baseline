import { describe, expect, it } from 'vitest'
import { mix, onColour, STANDARD, withStandard } from './colours'

describe('colours', () => {
  it('picks readable text for each standard page colour', () => {
    expect(onColour(STANDARD.portfolio)).toBe('#12222B') // Sky: navy text
    expect(onColour(STANDARD.product)).toBe('#FFFFFF') // Blue: white text
    expect(onColour(STANDARD.export)).toBe('#12222B') // Lime: navy text
  })
  it('mixes like CSS color-mix', () => {
    expect(mix('#000000', '#FFFFFF', 0.5)).toBe('#808080')
    expect(mix('#12222B', '#BEDAE5', 1)).toBe('#12222B')
  })
  it('fills in standard colours for anything not chosen', () => {
    expect(withStandard({ bg: '#000000' })).toEqual({ ...STANDARD, bg: '#000000' })
    expect(withStandard(null)).toEqual(STANDARD)
  })
})
