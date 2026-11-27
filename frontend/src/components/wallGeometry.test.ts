import { describe, expect, it } from 'vitest'
import { bandHeight, glassStrength, sizeName, wallBands } from './wallGeometry'

describe('brilliance wall', () => {
  it('scales the bands with the screen width', () => {
    expect(bandHeight(1280, 2000)).toBe(34)
    expect(bandHeight(1920, 2000)).toBe(46)
    expect(bandHeight(390, 2000)).toBe(16)
  })
  it('never makes the bands too thick for the height', () => {
    expect(bandHeight(1920, 220)).toBe(20)
  })
  it('has five bands, with only lime running straight to the edge', () => {
    const b = wallBands(1280, 500)
    expect(b.map((x) => x.colour)).toEqual(['#BEDAE5', '#3F32F1', '#B9FF00', '#05E560', '#BE02F8'])
    expect(b[2].path).toBe('M0 250H1280')
  })
  it('keeps the glass clear for the first quarter', () => {
    expect(glassStrength(0.1)).toBe(0)
    expect(glassStrength(0.25)).toBe(0)
    expect(glassStrength(0.5)).toBeCloseTo(0.3)
    expect(glassStrength(1)).toBe(1)
  })
  it('names screen sizes as the wireframes do', () => {
    expect([1920, 1280, 820, 390].map(sizeName)).toEqual(['wide', 'desktop', 'tablet', 'phone'])
  })
})
