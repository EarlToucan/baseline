// The brilliance wall on the home page, under glass with a "tremor": the bands are solid
// and straight on the left (near dates are certain) and wobble more and more to the right,
// like a line drawn with a shaking hand (the future is uncertain). The glass only bends
// the colours behind it: no white sheen or fog (James, 28 and 29 Nov).
//
// The bands are drawn once into a picture; a small WebGL shader on the graphics card then
// bends that picture through the glass. Following the agreed rules, it only animates while
// the mouse is over it, settles where it is when the mouse leaves (no reset), stops
// completely when idle, and doesn't move at all for people who ask for reduced motion.
// Without WebGL, or if the graphics card refuses the shader, the same glass is drawn once
// on the processor (glassFallback.ts): it looks the same but stays still. If the browser
// takes the graphics card away (a driver reset, sleep, too many tabs), the canvas is
// replaced and the glass drawn again, instead of leaving an empty wall (fixed 3 Dec).

import { useEffect, useRef, useState } from 'react'
import Box from '@mui/material/Box'
import { useTheme } from '@mui/material/styles'
import { sizes } from '../theme'
import { GLASS_RAMP, wallBands } from './wallGeometry'
import { drawGlassWithoutGpu } from './glassFallback'

const FLOW = 160 // how far, in pixels, the dents can drift after the mouse

const VERT = `attribute vec2 p; void main() { gl_Position = vec4(p, 0.0, 1.0); }`

const FRAG = `precision highp float;
uniform sampler2D bands;
uniform vec2 size;      // CSS pixels
uniform float dpr;
uniform vec2 offset;    // how far the water has drifted, CSS pixels
uniform float freq;     // dent size
uniform float scale;    // how far a dent bends the bands
uniform float ramp[${GLASS_RAMP.length * 2}];

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y) * 2.0 - 1.0;
}
float strength(float x) {
  for (int i = 1; i < ${GLASS_RAMP.length}; i++) {
    float x0 = ramp[(i - 1) * 2], v0 = ramp[(i - 1) * 2 + 1], x1 = ramp[i * 2], v1 = ramp[i * 2 + 1];
    if (x <= x1) return v0 + (v1 - v0) * (x - x0) / (x1 - x0);
  }
  return 1.0;
}

vec3 at(vec2 p) { return texture2D(bands, clamp(p / size, 0.0, 1.0)).rgb; }

// Only the colours behind are bent: no sheen, no white, no fog. The bend is zero on the
// left (s = 0: certain) and grows towards the right edge (s = 1: least certain).
void main() {
  vec2 px = vec2(gl_FragCoord.x, size.y * dpr - gl_FragCoord.y) / dpr; // CSS pixels, top left origin
  float s = strength(px.x / size.x);
  vec2 q = (px - offset) * freq;
  // Tremor (chosen 29 Nov): mostly up and down, like a line drawn with a shaking hand.
  float w = sin(px.x * freq * 0.9 + 3.0 * noise(q * 0.35)) + 0.6 * sin(px.x * freq * 2.7 + 1.3 + 2.0 * noise(q * 0.8 + 3.0));
  vec3 col = at(px + vec2(scale * s * 0.15 * noise(q * 0.5), scale * s * s * 0.75 * w));
  gl_FragColor = vec4(col, 1.0);
}`

function drawBands(canvas: HTMLCanvasElement, W: number, H: number, dpr: number, bg: string, colours: string[]) {
  canvas.width = Math.round(W * dpr)
  canvas.height = Math.round(H * dpr)
  const g = canvas.getContext('2d')!
  g.setTransform(dpr, 0, 0, dpr, 0, 0)
  g.fillStyle = bg
  g.fillRect(0, 0, W, H)
  for (const b of wallBands(W, H, colours)) {
    g.strokeStyle = b.colour
    g.lineWidth = b.width
    g.lineCap = 'butt'
    g.stroke(new Path2D(b.path))
  }
}

export default function BrillianceWall({ glass = true }: { glass?: boolean }) {
  const { palette } = useTheme()
  const bg = palette.wall.main
  const colours = [palette.page.portfolio.main, palette.page.product.main, palette.primary.main, palette.status.completed, palette.status.milestone]
  const key = colours.join()
  const box = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null) // the glass, drawn by the graphics card
  const flat = useRef<HTMLCanvasElement>(null) // the glass drawn without it, or plain bands
  // Bumped when the browser takes the graphics card away: a fresh canvas, and the glass set
  // up again. After three losses in one visit, it stops trying and draws without the card.
  const [lost, setLost] = useState(0)

  useEffect(() => {
    const el = box.current!, out = canvas.current!, plain = flat.current!
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches
    let gl = glass && lost < 3 ? out.getContext('webgl', { antialias: false, preserveDrawingBuffer: true }) : null
    const picture = document.createElement('canvas')
    const water = { x: 0, y: 0, tx: 0, ty: 0, over: false, t0: 0, raf: 0 }
    let W = 0, H = 0, dpr = 1
    let draw = () => {}
    let upload = () => {}

    if (gl) {
      const g = gl
      const shader = (type: number, src: string) => {
        const s = g.createShader(type)!
        g.shaderSource(s, src)
        g.compileShader(s)
        return s
      }
      const prog = g.createProgram()!
      g.attachShader(prog, shader(g.VERTEX_SHADER, VERT))
      g.attachShader(prog, shader(g.FRAGMENT_SHADER, FRAG))
      g.linkProgram(prog)
      if (!g.getProgramParameter(prog, g.LINK_STATUS)) {
        // This graphics card can't build the shader: draw the glass without it instead.
        gl = null
      } else {
        g.useProgram(prog)
        g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer())
        g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), g.STATIC_DRAW)
        const loc = g.getAttribLocation(prog, 'p')
        g.enableVertexAttribArray(loc)
        g.vertexAttribPointer(loc, 2, g.FLOAT, false, 0, 0)
        g.bindTexture(g.TEXTURE_2D, g.createTexture())
        for (const [k, v] of [[g.TEXTURE_MIN_FILTER, g.LINEAR], [g.TEXTURE_MAG_FILTER, g.LINEAR],
          [g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE]]) g.texParameteri(g.TEXTURE_2D, k, v)
        const u = (n: string) => g.getUniformLocation(prog, n)
        g.uniform1fv(u('ramp'), GLASS_RAMP.flat())
        draw = () => {
          g.viewport(0, 0, out.width, out.height)
          g.uniform2f(u('offset'), water.x, water.y)
          g.drawArrays(g.TRIANGLE_STRIP, 0, 4)
        }
        upload = () => {
          g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, picture)
          const k = W / 1280
          g.uniform2f(u('size'), W, H)
          g.uniform1f(u('dpr'), dpr)
          g.uniform1f(u('freq'), 0.035 / Math.max(k, 0.5))
          g.uniform1f(u('scale'), Math.max(40, 130 * k))
        }
      }
    }
    // Only one of the two canvases shows: the graphics card's, or the one drawn without it.
    out.style.visibility = gl ? 'visible' : 'hidden'
    plain.style.visibility = gl ? 'hidden' : 'visible'

    let pending = 0
    const paint = () => {
      pending = 0
      const r = el.getBoundingClientRect()
      W = r.width
      H = r.height
      dpr = Math.min(2, window.devicePixelRatio || 1)
      if (!W || !H) return
      if (gl) {
        drawBands(picture, W, H, dpr, bg, key.split(','))
        out.width = picture.width
        out.height = picture.height
        upload()
        draw()
      } else if (glass) {
        drawBands(picture, W, H, dpr, bg, key.split(','))
        drawGlassWithoutGpu(picture, plain, W, H, dpr)
      } else {
        drawBands(plain, W, H, dpr, bg, key.split(','))
      }
    }
    // Drawing without the graphics card takes a moment, so redraw once per frame at most.
    const resize = () => { if (!pending) pending = requestAnimationFrame(paint) }

    // Water: the dents trail the pointer with a slow swell, then settle where they are.
    const step = (t: number) => {
      const swell = water.over ? (t - water.t0) / 1000 : 0
      const gx = water.tx + (water.over ? Math.sin(swell * 0.9) * 10 : 0)
      const gy = water.ty + (water.over ? Math.cos(swell * 0.7) * 8 : 0)
      water.x += (gx - water.x) * 0.08
      water.y += (gy - water.y) * 0.08
      draw()
      water.raf = water.over || Math.abs(gx - water.x) + Math.abs(gy - water.y) > 0.3 ? requestAnimationFrame(step) : 0
    }
    const kick = () => { if (gl && !still && !water.raf) water.raf = requestAnimationFrame(step) }
    const move = (e: PointerEvent) => {
      const r = el.getBoundingClientRect()
      if (!water.over) water.t0 = performance.now()
      water.over = true
      water.tx = ((e.clientX - r.left) / r.width - 0.5) * FLOW * 1.4
      water.ty = ((e.clientY - r.top) / r.height - 0.5) * FLOW * 0.8
      kick()
    }
    const leave = () => { water.over = false; kick() }
    // The browser took the graphics card away: start again on a fresh canvas.
    const onLost = (e: Event) => { e.preventDefault(); setLost((n) => n + 1) }

    const ro = new ResizeObserver(resize)
    ro.observe(el)
    el.addEventListener('pointermove', move)
    el.addEventListener('pointerleave', leave)
    out.addEventListener('webglcontextlost', onLost)
    return () => {
      ro.disconnect()
      el.removeEventListener('pointermove', move)
      el.removeEventListener('pointerleave', leave)
      out.removeEventListener('webglcontextlost', onLost)
      cancelAnimationFrame(water.raf)
      cancelAnimationFrame(pending)
    }
  }, [glass, bg, key, lost])

  return (
    // The wall starts under the top bar, at its line: the bar is see-through below the line on home.
    <Box ref={box} aria-hidden sx={{ position: 'relative', flex: '1 1 auto', minHeight: 0, mt: `${sizes.line - sizes.bar}px`, overflow: 'hidden', bgcolor: 'wall.main' }}>
      <Box component="canvas" key={lost} ref={canvas} sx={{ position: 'absolute', inset: 0, width: '100%', height: '100%', display: 'block' }} />
      <Box component="canvas" ref={flat} sx={{ position: 'absolute', inset: 0, width: '100%', height: '100%', display: 'block' }} />
    </Box>
  )
}
