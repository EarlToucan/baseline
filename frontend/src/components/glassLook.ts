// TEMPORARY: glass iterations to compare on the home wall (James, 28 Nov). The idea
// they all serve: the programme is certain on the left (solid bands) and grows less
// certain to the right, so the glass gets wilder the further right you look.
// A small picker on the home page (dev builds only) switches between them; the choice
// is remembered in this browser. Once one is picked, it becomes the only one.

import { useEffect, useState } from 'react'

export const GLASS_LOOKS = [
  { name: 'Now', note: 'What is in the app today: gentle swells' },
  { name: '1 · Swell', note: 'The same waves, much bigger and longer: the bands roll like a heavy sea towards the right' },
  { name: '2 · Chop', note: 'Calm on the left, the waves get smaller, faster and more tangled to the right, like choppy water' },
  { name: '3 · Tremor', note: 'The bands wobble up and down more and more, like a line drawn with a shaking hand' },
  { name: '4 · Echo', note: 'Each band splits into faint copies that drift apart: several possible paths, not one' },
  { name: '5 · Marble', note: 'Swirling, folded flow (domain warping): the bands melt into each other at the far right' },
] as const

const KEY = 'baseline.glassLook'
const EVENT = 'baseline-glasslook'

function read(): number {
  try {
    const n = Number(localStorage.getItem(KEY))
    return Number.isInteger(n) && n >= 0 && n < GLASS_LOOKS.length ? n : 1
  } catch { return 1 }
}

export function setGlassLook(n: number) {
  try { localStorage.setItem(KEY, String(n)) } catch { /* still switches, just not remembered */ }
  window.dispatchEvent(new CustomEvent(EVENT, { detail: n }))
}

export function useGlassLook(): number {
  const [n, set] = useState(read)
  useEffect(() => {
    const on = (e: Event) => set((e as CustomEvent<number>).detail)
    window.addEventListener(EVENT, on)
    return () => window.removeEventListener(EVENT, on)
  }, [])
  return n
}
