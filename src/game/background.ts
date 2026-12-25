import { CANVAS_WIDTH, CANVAS_HEIGHT, CENTER_X, CENTER_Y, COLORS } from './constants'
import { prefersReducedMotion, ringRadius } from './effects'
import type { FxState } from './types'

const GRID = 36
const COLS = Math.ceil(CANVAS_WIDTH / GRID) + 1
const ROWS = Math.ceil(CANVAS_HEIGHT / GRID) + 1
const WAVE_WIDTH = 46
const MAX_WAVES = 10
/** 按顶点位移分档提亮，避免高亮区边缘出现硬边 */
const GLOW_LEVELS = [0.4, 1.2, 2.5, 5, 9]

const STAR_FIELD = 620
const MAX_STREAK = 90

const STARS = Array.from({ length: 150 }, () => ({
  angle: Math.random() * Math.PI * 2,
  start: Math.random() * STAR_FIELD,
  depth: 0.35 + Math.random() * 0.65,
  size: 0.8 + Math.random() * 1.8,
  phase: Math.random() * Math.PI * 2,
}))

/** 星星从核心向外飞；跃迁时拉成光线 */
function drawStars(ctx: CanvasRenderingContext2D, fx: FxState, seconds: number) {
  ctx.strokeStyle = '#a5d8ff'
  ctx.lineCap = 'round'
  for (const s of STARS) {
    const distance = (s.start + fx.travel * s.depth) % STAR_FIELD
    const tail = Math.max(0.5, fx.warp * MAX_STREAK * s.depth * (distance / STAR_FIELD))
    const cos = Math.cos(s.angle)
    const sin = Math.sin(s.angle)
    ctx.globalAlpha = Math.min(1, distance / 120) * (0.45 + 0.35 * Math.sin(seconds * 1.4 + s.phase) + fx.warp * 0.2)
    ctx.lineWidth = s.size
    ctx.beginPath()
    ctx.moveTo(CENTER_X + cos * distance, CENTER_Y + sin * distance)
    ctx.lineTo(CENTER_X + cos * (distance - tail), CENTER_Y + sin * (distance - tail))
    ctx.stroke()
  }
}

/** 网格顶点被经过的冲击波沿径向推开 */
function warp(x: number, y: number, waves: FxState['rings']): { x: number; y: number; shift: number } {
  let dx = 0
  let dy = 0
  for (const w of waves) {
    const ox = x - w.x
    const oy = y - w.y
    const d = Math.hypot(ox, oy) || 1
    const offset = (d - ringRadius(w)) / WAVE_WIDTH
    if (Math.abs(offset) > 2.5) continue
    const push = Math.min(30, w.radius * 0.16) * w.life * Math.exp(-offset * offset)
    dx += (ox / d) * push
    dy += (oy / d) * push
  }
  return { x: x + dx, y: y + dy, shift: Math.hypot(dx, dy) }
}

function drawGrid(ctx: CanvasRenderingContext2D, rings: FxState['rings'], glowColor: string) {
  const waves = prefersReducedMotion() ? [] : rings.filter((r) => r.mode !== 'glow').slice(-MAX_WAVES)
  const points = Array.from({ length: ROWS * COLS }, (_, i) => warp((i % COLS) * GRID, Math.floor(i / COLS) * GRID, waves))
  const calm = new Path2D()
  const excited = GLOW_LEVELS.map(() => new Path2D())
  const link = (a: (typeof points)[number], b: (typeof points)[number]) => {
    const level = GLOW_LEVELS.filter((min) => (a.shift + b.shift) / 2 > min).length - 1
    for (const path of level < 0 ? [calm] : [calm, excited[level]]) {
      path.moveTo(a.x, a.y)
      path.lineTo(b.x, b.y)
    }
  }
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const p = points[r * COLS + c]
      if (c + 1 < COLS) link(p, points[r * COLS + c + 1])
      if (r + 1 < ROWS) link(p, points[(r + 1) * COLS + c])
    }
  }
  ctx.lineWidth = 0.8
  ctx.globalAlpha = 0.8
  ctx.strokeStyle = COLORS.gridLine
  ctx.stroke(calm)
  ctx.strokeStyle = glowColor
  excited.forEach((path, level) => {
    ctx.lineWidth = 0.8 + level * 0.25
    ctx.globalAlpha = 0.08 + level * 0.15
    ctx.stroke(path)
  })
}

export function drawBackground(ctx: CanvasRenderingContext2D, fx: FxState, glowColor: string) {
  ctx.save()
  ctx.fillStyle = COLORS.bg
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT)
  const halo = ctx.createRadialGradient(CENTER_X, CENTER_Y, 0, CENTER_X, CENTER_Y, 420)
  halo.addColorStop(0, `${COLORS.center}20`)
  halo.addColorStop(0.5, `${COLORS.center}0a`)
  halo.addColorStop(1, `${COLORS.center}00`)
  ctx.fillStyle = halo
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT)
  drawStars(ctx, fx, performance.now() / 1000)
  drawGrid(ctx, fx.rings, glowColor)
  ctx.restore()
}
