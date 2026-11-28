// What the app calls the things in a portfolio: "Product" or "Project". It's set
// for everyone in Settings > Timeline and naming, and every screen reads it from here.
// (The Figma CSV and the MS Project / P6 files keep the spreadsheet's own column
// names, because the CSV must match the Figma Export sheet exactly.)

import { createContext, useContext } from 'react'

export type ItemWord = 'Product' | 'Project'
export type Words = { One: string; Many: string; one: string; many: string; count: (n: number) => string }

export function words(w: ItemWord = 'Product'): Words {
  const one = w.toLowerCase()
  return { One: w, Many: `${w}s`, one, many: `${one}s`, count: (n) => `${n} ${n === 1 ? one : `${one}s`}` }
}

export const WordsContext = createContext<Words>(words())
export const useWords = () => useContext(WordsContext)
