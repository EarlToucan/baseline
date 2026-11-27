import { describe, expect, it } from 'vitest'
import { at, dayMonth, monthRange, monthYear, months, span, week } from './gantt'

const r = monthRange('2026-06', '2027-05')

describe('gantt', () => {
  it('covers whole months', () => {
    expect(r).toEqual({ from: '2026-06-01', to: '2027-05-31' })
    expect(monthRange('2028-02', '2028-02').to).toBe('2028-02-29')
  })

  it('places dates across the range', () => {
    expect(at(r, '2026-06-01')).toBe(0)
    expect(at(r, '2027-06-01')).toBeCloseTo(1)
  })

  it('draws a bar to the end of its last day, clipped to the range', () => {
    const b = span(r, '2026-06-01', '2026-06-01')!
    expect(b.left).toBe(0)
    expect(b.width).toBeCloseTo(1 / 365)
    expect(span(r, '2026-01-01', '2026-06-01')!.left).toBe(0)
    expect(span(r, '2025-01-01', '2025-02-01')).toBeNull()
    expect(span(r, null, '2026-07-01')).toBeNull()
  })

  it('labels twelve months and gives the first month and January the year', () => {
    const m = months(r)
    expect(m).toHaveLength(12)
    expect(m[0]).toMatchObject({ label: 'Jun', year: '2026' })
    expect(m[7]).toMatchObject({ label: 'Jan', year: '2027' })
    expect(m[1].year).toBeUndefined()
    expect(m.reduce((s, x) => s + x.width, 0)).toBeCloseTo(1)
  })

  it('finds the Monday to Sunday week', () => {
    const w = week(r, '2026-11-27')! // a Friday
    expect(w.width).toBeCloseTo(7 / 365)
    expect(w.left).toBeCloseTo(at(r, '2026-11-23'))
  })

  it('formats dates the way the spreadsheet shows them', () => {
    expect(dayMonth('2027-02-28')).toBe('28/02')
    expect(monthYear('2026-06')).toBe('Jun 26')
  })
})
