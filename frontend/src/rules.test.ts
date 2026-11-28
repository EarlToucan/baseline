// The same cases as backend/programme/tests/test_rules.py.
import { describe, expect, it } from 'vitest'
import { flag, networkdays, varianceDays } from './rules'

describe('rules', () => {
  it('counts weekdays inclusive', () => {
    expect(networkdays('2026-11-23', '2026-11-27')).toBe(5)
    expect(networkdays('2026-11-23', '2026-11-30')).toBe(6)
    expect(networkdays('2026-11-28', '2026-11-29')).toBe(0)
    expect(networkdays('2026-11-27', '2026-11-23')).toBe(-5)
  })

  it('gives days ahead and behind, with the weekend quirk', () => {
    expect(varianceDays('2026-11-23', '2026-11-27')).toBe(4)
    expect(varianceDays('2026-11-27', '2026-11-23')).toBe(-4)
    expect(varianceDays('2026-11-27', '2026-11-27')).toBe(0)
    expect(varianceDays(null, '2026-11-27')).toBeNull()
    expect(varianceDays('2027-01-17', '2027-01-17')).toBe(-1)
  })

  it('checks flags in the spreadsheet order', () => {
    const t = '2026-11-27'
    expect(flag('', 'Completed', null, null, null, t)).toBe('')
    expect(flag('x', 'Completed', null, '2026-01-01', -9, t)).toBe('Complete')
    expect(flag('x', 'In progress', null, '2026-11-26', 0, t)).toBe('Overdue')
    expect(flag('x', 'Not started', '2026-11-27', '2026-12-01', -3, t)).toBe('Late start')
    expect(flag('x', 'In progress', '2026-11-01', '2026-12-01', -1, t)).toBe('Behind baseline')
    expect(flag('x', 'In progress', '2026-11-01', '2026-12-01', 0, t)).toBe('On track')
  })
})
