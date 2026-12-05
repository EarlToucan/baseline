// The brilliance wall on the home page, under wavy glass that moves like water. The glass
// only bends the colours behind it: no white sheen or fog (James, 28 Nov).
//
// The bands are drawn once into a picture; a small WebGL shader on the graphics card then
// bends that picture through the glass. Following the agreed rules, it only animates while
// the mouse is over it, settles where it is when the mouse leaves (no reset), stops
// completely when idle, and doesn't move at all for people who ask for reduced motion.
// Without WebGL it shows the bands with no glass.

import { useEffect, useRef } from 'react'
import Box from '@mui/material/Box'
import { useTheme } from '@mui/material/styles'
import { sizes } from '../theme'
import { GLASS_RAMP, wallBands } from './wallGeometry'
import GlassPicker from './GlassPicker'
import { useGlassLook } from './glassLook'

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
uniform int look;       // TEMPORARY: which glass iteration (glassLook.ts)
uniform vec3 bg;        // the wall colour, for the faint copies in Echo

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y) * 2.0 - 1.0;
}
// Waves: long, smooth swells (sines, bent a little by soft noise), not hammered dents.
// Each part runs from -1 to 1, so on average the bands stay where they are.
vec2 waves(vec2 q) {
  float a = sin(q.x * 0.55 + 1.6 * sin(q.y * 0.45) + 0.9 * noise(q * 0.25));
  float b = sin(q.y * 0.65 + 1.4 * sin(q.x * 0.35 + 2.0) + 0.9 * noise(q * 0.25 + 9.1));
  return vec2(a, b);
}

float strength(float x) {
  for (int i = 1; i < ${GLASS_RAMP.length}; i++) {
    float x0 = ramp[(i - 1) * 2], v0 = ramp[(i - 1) * 2 + 1], x1 = ramp[i * 2], v1 = ramp[i * 2 + 1];
    if (x <= x1) return v0 + (v1 - v0) * (x - x0) / (x1 - x0);
  }
  return 1.0;
}

// Soft layered noise, about -1 to 1.
float fbm(vec2 p) {
  float v = 0.0, a = 0.5;
  for (int i = 0; i < 2; i++) { v += a * noise(p); p = p * 2.03 + vec2(13.7, 4.1); a *= 0.5; }
  return v * 2.0;
}

vec3 at(vec2 p) { return texture2D(bands, clamp(p / size, 0.0, 1.0)).rgb; }

// Only the colours behind are bent: no sheen, no white, no fog. Every look is zero on the
// left (s = 0: certain) and grows towards the right edge (s = 1: least certain).
void main() {
  vec2 px = vec2(gl_FragCoord.x, size.y * dpr - gl_FragCoord.y) / dpr; // CSS pixels, top left origin
  float s = strength(px.x / size.x);
  vec2 q = (px - offset) * freq;
  vec3 col;
  if (look == 1) {
    // Swell: the same waves, longer and much bigger, growing faster towards the edge.
    col = at(px + scale * s * s * 1.1 * waves(q * 0.6));
  } else if (look == 2) {
    // Chop: the waves get smaller and faster as certainty drops, two sets crossing.
    // Smaller waves move less, so the bands stay in one piece instead of shredding.
    float f = 0.6 + 1.6 * s;
    vec2 q2 = q * f;
    col = at(px + scale * s * (0.4 / f) * (waves(q2) + 0.35 * waves(q2 * 1.9 + 5.0)));
  } else if (look == 3) {
    // Tremor: mostly up and down, like a shaky hand drawing the line.
    float w = sin(px.x * freq * 0.9 + 3.0 * noise(q * 0.35)) + 0.6 * sin(px.x * freq * 2.7 + 1.3 + 2.0 * noise(q * 0.8 + 3.0));
    col = at(px + vec2(scale * s * 0.15 * noise(q * 0.5), scale * s * s * 0.75 * w));
  } else if (look == 4) {
    // Echo: each band splits into faint copies that drift apart: several possible paths.
    vec2 base = px + scale * s * 0.3 * waves(q);
    float spread = scale * s * s * 0.55;
    vec3 c = at(base);
    vec3 up = at(base + vec2(0.0, spread) + scale * s * 0.25 * waves(q * 1.3 + 7.0));
    vec3 dn = at(base - vec2(0.0, spread) + scale * s * 0.25 * waves(q * 1.3 - 4.0));
    col = max(c, max(mix(bg, up, 0.45), mix(bg, dn, 0.45)));
  } else if (look == 5) {
    // Marble: domain warping, folding the picture through itself (after Inigo Quilez).
    // Large, slow swirls: fine detail here shreds the bands, so keep it broad.
    vec2 p = q * 0.14;
    vec2 a = vec2(fbm(p), fbm(p + vec2(5.2, 1.3)));
    vec2 b = vec2(fbm(p + 1.5 * a + vec2(1.7, 9.2)), fbm(p + 1.5 * a + vec2(8.3, 2.8)));
    col = at(px + scale * s * s * 0.95 * b);
  } else {
    col = at(px + scale * s * 0.35 * waves(q));
  }
  gl_FragColor = vec4(col, 1.0);
}`

// Any CSS colour as 0 to 1 red, green, blue (the canvas turns it into #rrggbb for us).
function rgb(css: string): [number, number, number] {
  const g = document.createElement('canvas').getContext('2d')!
  g.fillStyle = css
  const h = String(g.fillStyle)
  return h.startsWith('#') ? [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255) as [number, number, number] : [0, 0, 0]
}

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
  const canvas = useRef<HTMLCanvasElement>(null)
  const look = useGlassLook()

  useEffect(() => {
    const el = box.current!, out = canvas.current!
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches
    const gl = glass ? out.getContext('webgl', { antialias: false, preserveDrawingBuffer: true }) : null
    const picture = document.createElement('canvas')
    const water = { x: 0, y: 0, tx: 0, ty: 0, over: false, t0: 0, raf: 0 }
    let W = 0, H = 0, dpr = 1
    let draw = () => {}
    let upload = () => {}

    if (gl) {
      const shader = (type: number, src: string) => {
        const s = gl.createShader(type)!
        gl.shaderSource(s, src)
        gl.compileShader(s)
        return s
      }
      const prog = gl.createProgram()!
      gl.attachShader(prog, shader(gl.VERTEX_SHADER, VERT))
      gl.attachShader(prog, shader(gl.FRAGMENT_SHADER, FRAG))
      gl.linkProgram(prog)
      gl.useProgram(prog)
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW)
      const loc = gl.getAttribLocation(prog, 'p')
      gl.enableVertexAttribArray(loc)
      gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0)
      const tex = gl.createTexture()
      gl.bindTexture(gl.TEXTURE_2D, tex)
      for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
        [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v)
      const u = (n: string) => gl.getUniformLocation(prog, n)
      gl.uniform1fv(u('ramp'), GLASS_RAMP.flat())
      gl.uniform1i(u('look'), look)
      gl.uniform3fv(u('bg'), rgb(bg))
      draw = () => {
        gl.viewport(0, 0, out.width, out.height)
        gl.uniform2f(u('offset'), water.x, water.y)
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
      }
      upload = () => {
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, picture)
        const k = W / 1280
        gl.uniform2f(u('size'), W, H)
        gl.uniform1f(u('dpr'), dpr)
        gl.uniform1f(u('freq'), 0.035 / Math.max(k, 0.5))
        gl.uniform1f(u('scale'), Math.max(40, 130 * k))
      }
    }

    const resize = () => {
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
      } else {
        drawBands(out, W, H, dpr, bg, key.split(','))
      }
    }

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

    const ro = new ResizeObserver(resize)
    ro.observe(el)
    el.addEventListener('pointermove', move)
    el.addEventListener('pointerleave', leave)
    return () => {
      ro.disconnect()
      el.removeEventListener('pointermove', move)
      el.removeEventListener('pointerleave', leave)
      cancelAnimationFrame(water.raf)
    }
  }, [glass, bg, key, look])

  return (
    // The wall starts under the top bar, at its line: the bar is see-through below the line on home.
    <Box ref={box} aria-hidden sx={{ position: 'relative', flex: '1 1 auto', minHeight: 0, mt: `${sizes.line - sizes.bar}px`, overflow: 'hidden', bgcolor: 'wall.main' }}>
      <Box component="canvas" ref={canvas} sx={{ position: 'absolute', inset: 0, width: '100%', height: '100%', display: 'block' }} />
      {import.meta.env.DEV && glass && <GlassPicker />}
    </Box>
  )
}
