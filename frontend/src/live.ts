// Live updates: one WebSocket per open page. It tells the server which products
// this page shows, and calls `onNote` whenever someone changes something.
// If the connection drops (laptop asleep, train tunnel) it reconnects on its own
// and calls `onNote({event: 'reconnected'})` so the page can reload what it missed.

import { useEffect, useLayoutEffect, useRef } from 'react'

export type Note = {
  event: string
  product?: number
  activity?: number | null
  code?: string
  version?: number
  here?: boolean
  user?: { id: number; name: string; initials: string }
}

export type Reply = { editing: (product: number, activity: number | null) => void }

export function useLive(watch: { products: number[]; programme: boolean }, onNote: (n: Note, reply: Reply) => void, enabled = true) {
  const socket = useRef<WebSocket | null>(null)
  const latest = useRef({ watch, onNote })
  useLayoutEffect(() => { latest.current = { watch, onNote } })
  const key = JSON.stringify(watch)

  useEffect(() => {
    if (!enabled) return
    let stopped = false, retry = 0, timer = 0, first = true
    const connect = () => {
      const ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws/live/`)
      socket.current = ws
      ws.onopen = () => {
        retry = 0
        ws.send(JSON.stringify({ action: 'watch', ...latest.current.watch }))
        if (!first) latest.current.onNote({ event: 'reconnected' }, { editing: () => {} })
        first = false
      }
      const reply: Reply = { editing: (product, activity) => { if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify({ action: 'editing', product, activity })) } }
      ws.onmessage = (e) => latest.current.onNote(JSON.parse(e.data), reply)
      ws.onclose = () => {
        if (stopped) return
        timer = window.setTimeout(connect, Math.min(30000, 1000 * 2 ** retry++))
      }
    }
    connect()
    return () => { stopped = true; clearTimeout(timer); socket.current?.close() }
  }, [enabled])

  // Changing what this page shows just updates the subscription.
  useEffect(() => {
    const ws = socket.current
    if (ws?.readyState === WebSocket.OPEN) ws.send(JSON.stringify({ action: 'watch', ...JSON.parse(key) }))
  }, [key])

  return {
    editing(product: number, activity: number | null) {
      const ws = socket.current
      if (ws?.readyState === WebSocket.OPEN) ws.send(JSON.stringify({ action: 'editing', product, activity }))
    },
  }
}
