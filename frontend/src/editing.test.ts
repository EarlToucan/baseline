import { describe, expect, it } from 'vitest'
import type { Activity } from './api'
import { dependsOn, linksText, parseDate, parseLinks } from './editing'

describe('reading pasted dates', () => {
  it.each([
    ['2026-11-01', '2026-11-01'], ['01/11/2026', '2026-11-01'], ['1/11/26', '2026-11-01'], ['01 Nov 26', '2026-11-01'],
    ['1-Nov-2026', '2026-11-01'], ['46327', '2026-11-01'], ['', null], ['soon', undefined], ['31/02/2026', undefined],
  ])('%s', (text, want) => expect(parseDate(text)).toBe(want))
})

describe('links as text', () => {
  it('reads codes, types and lags', () => {
    expect(parseLinks('P1-02, p1-03 ss +2; P1-04 FF -1').links).toEqual([
      { code: 'P1-02', type: 'FS', lag_days: 0 }, { code: 'P1-03', type: 'SS', lag_days: 2 }, { code: 'P1-04', type: 'FF', lag_days: -1 },
    ])
    expect(parseLinks('P1-02, after lunch').bad).toEqual(['after lunch'])
  })
  it('writes them back', () => {
    expect(linksText({ predecessors: [{ link: 1, id: 2, code: 'P1-02', type: 'FS', lag_days: 0 }, { link: 2, id: 3, code: 'P1-03', type: 'SS', lag_days: 2 }] })).toBe('P1-02, P1-03 SS +2')
  })
})

describe('what an activity depends on', () => {
  const a = (id: number, end: string, preds: number[] = []) => ({ id, start: '2026-01-01', end, predecessors: preds.map((p) => ({ link: p, id: p, code: `P1-0${p}`, type: 'FS', lag_days: 0 })) }) as unknown as Activity
  it('finds everything upstream and the chain that drives it', () => {
    const rows = [a(1, '2026-02-01'), a(2, '2026-03-01'), a(3, '2026-02-15', [1]), a(4, '2026-04-01', [2, 3]), a(5, '2026-05-01')]
    const d = dependsOn(rows, 4)
    expect([...d.all].sort()).toEqual([1, 2, 3])
    expect([...d.critical]).toEqual([2])
  })
})
