import { describe, expect, it } from 'vitest'
import { words } from './words'

describe('words', () => {
  it('says products or projects', () => {
    expect(words().Many).toBe('Products')
    const w = words('Project')
    expect([w.One, w.Many, w.one, w.count(1), w.count(3)]).toEqual(['Project', 'Projects', 'project', '1 project', '3 projects'])
  })
})
