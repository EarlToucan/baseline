// Open and close state for a MUI Menu anchored to the button that opened it.
import { useState } from 'react'

export function useMenu() {
  const [el, setEl] = useState<HTMLElement | null>(null)
  return { el, open: (e: { currentTarget: HTMLElement }) => setEl(e.currentTarget), close: () => setEl(null) }
}
