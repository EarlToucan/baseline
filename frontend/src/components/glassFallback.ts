// The tremor glass drawn without the graphics card, for browsers where WebGL is missing,
// switched off, or has failed (some work laptops, remote desktops, embedded viewers, or
// after the graphics driver resets). It does the same sums as the WebGL shader in
// BrillianceWall.tsx, once per pixel on the processor, so the wall looks the same; it
// just doesn't move with the mouse. Keep the two in step if the tremor changes.

import { glassStrength } from './wallGeometry'

function hash(x: number, y: number): number {
  const v = Math.sin(x * 127.1 + y * 311.7) * 43758.5453
  return v - Math.floor(v)
}

function noise(x: number, y: number): number {
  const ix = Math.floor(x), iy = Math.floor(y)
  const fx = x - ix, fy = y - iy
  const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy)
  const a = hash(ix, iy), b = hash(ix + 1, iy), c = hash(ix, iy + 1), d = hash(ix + 1, iy + 1)
  return (a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy) * 2 - 1
}

/** Bends the straight bands in `bands` (a canvas W x H CSS pixels at `dpr`) through the
 *  glass and paints the result into `out`, at one pixel per CSS pixel to keep it quick. */
export function drawGlassWithoutGpu(bands: HTMLCanvasElement, out: HTMLCanvasElement, W: number, H: number, dpr: number) {
  const w = Math.round(W), h = Math.round(H)
  out.width = w
  out.height = h
  const ctx = out.getContext('2d')
  const src = bands.getContext('2d')
  if (!ctx || !src || !w || !h) return
  const from = src.getImageData(0, 0, bands.width, bands.height).data
  const bw = bands.width, bh = bands.height
  const img = ctx.createImageData(w, h)
  const k = W / 1280
  const freq = 0.035 / Math.max(k, 0.5), scale = Math.max(40, 130 * k)
  for (let x = 0; x < w; x++) {
    const px = x + 0.5
    const s = glassStrength(px / W)
    for (let y = 0; y < h; y++) {
      const py = y + 0.5
      let sx = px, sy = py
      if (s > 0) {
        const qx = px * freq, qy = py * freq
        const wv = Math.sin(px * freq * 0.9 + 3 * noise(qx * 0.35, qy * 0.35)) +
          0.6 * Math.sin(px * freq * 2.7 + 1.3 + 2 * noise(qx * 0.8 + 3, qy * 0.8 + 3))
        sx += scale * s * 0.15 * noise(qx * 0.5, qy * 0.5)
        sy += scale * s * s * 0.75 * wv
      }
      const bx = Math.min(bw - 1, Math.max(0, Math.floor(sx * dpr)))
      const by = Math.min(bh - 1, Math.max(0, Math.floor(sy * dpr)))
      const i = (by * bw + bx) * 4, o = (y * w + x) * 4
      img.data[o] = from[i]
      img.data[o + 1] = from[i + 1]
      img.data[o + 2] = from[i + 2]
      img.data[o + 3] = 255
    }
  }
  ctx.putImageData(img, 0, 0)
}
