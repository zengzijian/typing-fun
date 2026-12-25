import { CANVAS_WIDTH, CANVAS_HEIGHT, CENTER_X, CENTER_Y } from './constants'
import type { Enemy, EnemyType, FxState, RingMode } from './types'

/** 各类敌人的打击分量：影响碎片数量、冲击波大小、顿帧和震动 */
const IMPACT: Record<EnemyType, { scale: number; hitStop: number; shake: number }> = {
  infantry: { scale: 1, hitStop: 0.045, shake: 3 },
  speeder: { scale: 0.9, hitStop: 0.04, shake: 3 },
  tank: { scale: 1.6, hitStop: 0.08, shake: 6 },
  elite: { scale: 1.5, hitStop: 0.08, shake: 6 },
  boss: { scale: 3, hitStop: 0.18, shake: 16 },
}
const MAX_SHARDS = 220
const MAX_GLYPHS = 90
const MAX_ORBS = 120
const ORB_SPEED = 1.7
const FIREWORK_COLORS = ['#00e5ff', '#fbbf24', '#f472b6', '#22c55e', '#a855f7', '#f97316']
const FEVER_COMBO = 10

export function prefersReducedMotion(): boolean {
  return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches
}

export function getImpact(type: EnemyType) {
  return prefersReducedMotion() ? { ...IMPACT[type], hitStop: 0, shake: 0 } : IMPACT[type]
}

export function createFx(): FxState {
  return { rings: [], shards: [], glyphs: [], beams: [], bolts: [], orbs: [], fireworks: [], corePulse: 0, popups: [], flash: { color: '#ffffff', alpha: 0 }, comboPop: 0, warp: 0, travel: 0 }
}

/** 冲击波当前半径：先快后慢 */
export function ringRadius(ring: FxState['rings'][number]): number {
  return ring.mode === 'inward' ? ring.radius * ring.life : ring.radius * (1 - ring.life ** 3)
}

function comboScale(combo: number): number {
  return combo >= 20 ? 1.5 : combo >= 10 ? 1.3 : combo >= 5 ? 1.15 : 1
}

function createShards(x: number, y: number, color: string, scale: number): FxState['shards'] {
  const count = Math.round(14 * scale)
  return Array.from({ length: count }, (_, i) => {
    const angle = (Math.PI * 2 * i) / count + Math.random() * 0.6
    const speed = (160 + Math.random() * 320) * Math.sqrt(scale)
    return {
      x, y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      angle: Math.random() * Math.PI * 2,
      spin: (Math.random() - 0.5) * 18,
      size: (5 + Math.random() * 9) * Math.sqrt(scale),
      life: 1,
      color: i % 4 === 0 ? '#ffffff' : color,
    }
  })
}

/** 被打掉的单词碎成字母飞出去；中文模式汉字更大、向上飞 */
function createGlyphs(enemy: Enemy): FxState['glyphs'] {
  const letters = [...enemy.target].map((char, i, all) => {
    const offset = i - (all.length - 1) / 2
    return {
      char,
      x: enemy.x + offset * 8,
      y: enemy.y - enemy.size - 18,
      vx: offset * 52 + (Math.random() - 0.5) * 120,
      vy: -130 - Math.random() * 160,
      angle: 0,
      spin: (Math.random() - 0.5) * 12,
      size: 20,
      life: 1,
      color: '#00e5ff',
    }
  })
  if (enemy.word === enemy.target) return letters
  const hanzi = [...enemy.word].map((char, i, all) => ({
    char,
    x: enemy.x + (i - (all.length - 1) / 2) * 26,
    y: enemy.y - 6,
    vx: (i - (all.length - 1) / 2) * 60,
    vy: -70,
    angle: 0,
    spin: (Math.random() - 0.5) * 2,
    size: 28,
    life: 1,
    color: '#ffffff',
  }))
  return [...letters, ...hanzi]
}

export function addRing(fx: FxState, x: number, y: number, radius: number, color: string, mode: RingMode = 'wave'): FxState {
  return { ...fx, rings: [...fx.rings, { x, y, radius, color, mode, life: 1 }] }
}

export function addBeam(fx: FxState, x: number, y: number, color: string, width: number): FxState {
  return { ...fx, beams: [...fx.beams, { x, y, color, width, life: 1 }] }
}

export function addPopup(fx: FxState, x: number, y: number, text: string, color: string, size: number): FxState {
  // 等宽粗体字宽约 0.6em，刚弹出时放大 1.6 倍；半宽按此估算，避免贴边时被切掉
  const halfWidth = (text.length * size * 0.6 * 1.6) / 2
  const safeX = Math.max(halfWidth, Math.min(CANVAS_WIDTH - halfWidth, x))
  const others = fx.popups.filter((p) => Math.abs(p.x - safeX) > halfWidth || Math.abs(p.y - y) > 40)
  return { ...fx, popups: [...others, { x: safeX, y, text, color, size, life: 1 }] }
}

export function addFlash(fx: FxState, color: string, alpha: number): FxState {
  return prefersReducedMotion() ? fx : { ...fx, flash: { color, alpha } }
}

/** 敌人被摧毁：白芯闪光 + 双层冲击波 + 机体碎片；scale 用于溅射等较弱的击杀 */
export function addDestruction(fx: FxState, enemy: Enemy, combo: number, weight = 1): FxState {
  const scale = IMPACT[enemy.type].scale * comboScale(combo) * weight
  let next = addRing(fx, enemy.x, enemy.y, 120 * Math.sqrt(scale), enemy.color, 'glow')
  next = addRing(next, enemy.x, enemy.y, 70 + 55 * scale, enemy.color)
  next = addRing(next, enemy.x, enemy.y, 40 + 34 * scale, '#ffffff')
  next = { ...next, shards: [...next.shards, ...createShards(enemy.x, enemy.y, enemy.color, scale)].slice(-MAX_SHARDS) }
  if (enemy.type === 'boss') return addAftershocks(addFlash(next, enemy.color, 0.5), enemy, 9, 130)
  if (enemy.type === 'tank' && weight >= 1) return addAftershocks(next, enemy, 3, 48)
  if (enemy.type === 'elite') return addRing(next, enemy.x, enemy.y, 150, enemy.color, 'inward')
  return next
}

/** 殉爆：主爆炸之后在周围接连炸开 */
function addAftershocks(fx: FxState, enemy: Enemy, count: number, spread: number): FxState {
  const palette = [enemy.color, '#fbbf24', '#ffffff']
  const blasts = Array.from({ length: count }, (_, i) => ({
    delay: 0.12 + i * 0.09,
    x: enemy.x + (Math.random() - 0.5) * 2 * spread,
    y: enemy.y + (Math.random() - 0.5) * 2 * spread,
    color: palette[i % palette.length],
  }))
  return { ...fx, fireworks: [...fx.fireworks, ...blasts] }
}

/** 装甲或护盾被打碎：碎片加冲击波，机体仍在 */
export function addArmorBreak(fx: FxState, enemy: Enemy, color: string): FxState {
  const next = addRing(addRing(fx, enemy.x, enemy.y, 90, color, 'glow'), enemy.x, enemy.y, 80, color)
  return { ...next, shards: [...next.shards, ...createShards(enemy.x, enemy.y, color, 0.8)].slice(-MAX_SHARDS) }
}

/** 核心被毁：先聚能，再大爆炸 */
export function addCoreCollapse(fx: FxState): FxState {
  const blasts = Array.from({ length: 10 }, (_, i) => {
    const angle = (Math.PI * 2 * i * 3) / 10
    const distance = i === 0 ? 0 : 40 + i * 14
    return { delay: 0.25 + i * 0.07, x: CENTER_X + Math.cos(angle) * distance, y: CENTER_Y + Math.sin(angle) * distance, color: i % 2 ? '#ef4444' : '#00e5ff' }
  })
  const next = addRing(addRing(fx, CENTER_X, CENTER_Y, 420, '#ef4444', 'inward'), CENTER_X, CENTER_Y, 260, '#ef4444', 'glow')
  return { ...addFlash(next, '#ef4444', 0.45), fireworks: [...next.fireworks, ...blasts] }
}

export function addBolt(fx: FxState, x1: number, y1: number, x2: number, y2: number, color: string): FxState {
  return { ...fx, bolts: [...fx.bolts, { x1, y1, x2, y2, color, life: 1 }] }
}

/** 击杀战利品：先向外散开，再弧线飞回核心 */
export function addOrbs(fx: FxState, enemy: Enemy, count: number): FxState {
  const orbs = Array.from({ length: count }, (_, i) => {
    const angle = Math.random() * Math.PI * 2
    const spread = 90 + Math.random() * 130
    return {
      x: enemy.x, y: enemy.y,
      bendX: enemy.x + Math.cos(angle) * spread,
      bendY: enemy.y + Math.sin(angle) * spread,
      t: -0.12 - i * 0.035,
      color: enemy.color,
    }
  })
  return { ...fx, orbs: [...fx.orbs, ...orbs].slice(-MAX_ORBS) }
}

/** 清场烟花：围绕核心一圈依次炸开 */
export function addFireworks(fx: FxState, count: number): FxState {
  const turn = Math.random() * Math.PI * 2
  const fireworks = Array.from({ length: count }, (_, i) => {
    const angle = turn + (Math.PI * 2 * i * 2) / count
    const distance = 190 + Math.random() * 90
    return {
      delay: 0.15 + i * 0.1,
      x: CENTER_X + Math.cos(angle) * distance * 1.25,
      y: CENTER_Y + Math.sin(angle) * distance,
      color: FIREWORK_COLORS[i % FIREWORK_COLORS.length],
    }
  })
  return { ...fx, fireworks: [...fx.fireworks, ...fireworks] }
}

function burstFirework(fx: FxState, f: FxState['fireworks'][number]): FxState {
  const next = addRing(addRing(fx, f.x, f.y, 150, f.color, 'glow'), f.x, f.y, 130, f.color)
  return { ...next, shards: [...next.shards, ...createShards(f.x, f.y, f.color, 1.6)].slice(-MAX_SHARDS) }
}

export function addWordBurst(fx: FxState, enemy: Enemy): FxState {
  return { ...fx, glyphs: [...fx.glyphs, ...createGlyphs(enemy)].slice(-MAX_GLYPHS) }
}

const WARP_EASE = 1.5
const CRUISE_SPEED = 12
const WARP_SPEED = 520

export function updateFx(previous: FxState, dt: number, combo = 0): FxState {
  const warpTarget = prefersReducedMotion() ? 0 : combo >= 20 ? 1 : combo >= 10 ? 0.4 : combo >= 5 ? 0.12 : 0
  const warp = previous.warp + (warpTarget - previous.warp) * (1 - Math.exp(-WARP_EASE * dt))
  const waiting = previous.fireworks.map((f) => ({ ...f, delay: f.delay - dt }))
  const fx = waiting.filter((f) => f.delay <= 0).reduce(burstFirework, previous)
  const orbs = fx.orbs.map((o) => ({ ...o, t: o.t + ORB_SPEED * dt }))
  const isAbsorbing = orbs.some((o) => o.t >= 1)
  const fly = <T extends { x: number; y: number; vx: number; vy: number; angle: number; spin: number; life: number }>(items: T[], drag: number, gravity: number, decay: number) =>
    items
      .map((p) => ({
        ...p,
        x: p.x + p.vx * dt,
        y: p.y + p.vy * dt,
        vx: p.vx * Math.exp(-drag * dt),
        vy: p.vy * Math.exp(-drag * dt) + gravity * dt,
        angle: p.angle + p.spin * dt,
        life: p.life - decay * dt,
      }))
      .filter((p) => p.life > 0)
  const fade = <T extends { life: number }>(items: T[], decay: number) =>
    items.map((p) => ({ ...p, life: p.life - decay * dt })).filter((p) => p.life > 0)

  return {
    rings: fade(fx.rings, 2.3),
    shards: fly(fx.shards, 3, 0, 1.25),
    glyphs: fly(fx.glyphs, 0.8, 260, 1.3),
    beams: fade(fx.beams, 4.5),
    bolts: fade(fx.bolts, 4),
    orbs: orbs.filter((o) => o.t < 1),
    fireworks: waiting.filter((f) => f.delay > 0),
    corePulse: isAbsorbing ? 1 : Math.max(0, fx.corePulse - 5 * dt),
    popups: fade(fx.popups, 1.3).map((p) => ({ ...p, y: p.y - 38 * dt })),
    flash: { ...fx.flash, alpha: Math.max(0, fx.flash.alpha - 3 * dt) },
    comboPop: Math.max(0, fx.comboPop - 5 * dt),
    warp,
    travel: previous.travel + (prefersReducedMotion() ? 0 : CRUISE_SPEED + WARP_SPEED * warp ** 2) * dt,
  }
}

function drawBeams(ctx: CanvasRenderingContext2D, beams: FxState['beams']) {
  ctx.lineCap = 'round'
  for (const b of beams) {
    const layers = [[b.width * 4, b.color, 0.22], [b.width, b.color, 0.8], [b.width * 0.4, '#ffffff', 1]] as const
    for (const [width, color, alpha] of layers) {
      ctx.globalAlpha = alpha * b.life
      ctx.strokeStyle = color
      ctx.lineWidth = Math.max(0.5, width * b.life)
      ctx.beginPath()
      ctx.moveTo(CENTER_X, CENTER_Y)
      ctx.lineTo(b.x, b.y)
      ctx.stroke()
    }
  }
}

function drawRings(ctx: CanvasRenderingContext2D, rings: FxState['rings']) {
  for (const r of rings) {
    ctx.beginPath()
    if (r.mode === 'glow') {
      // 柔光爆闪：白芯向外过渡到敌人颜色，再到透明
      const glow = ctx.createRadialGradient(r.x, r.y, 0, r.x, r.y, r.radius)
      glow.addColorStop(0, '#ffffff')
      glow.addColorStop(0.18, `${r.color}cc`)
      glow.addColorStop(0.5, `${r.color}33`)
      glow.addColorStop(1, `${r.color}00`)
      ctx.globalAlpha = r.life ** 2
      ctx.fillStyle = glow
      ctx.arc(r.x, r.y, r.radius, 0, Math.PI * 2)
      ctx.fill()
      continue
    }
    ctx.globalAlpha = r.life
    ctx.strokeStyle = r.color
    ctx.lineWidth = 1 + 13 * r.life ** 2
    ctx.arc(r.x, r.y, ringRadius(r), 0, Math.PI * 2)
    ctx.stroke()
  }
}

function drawShards(ctx: CanvasRenderingContext2D, shards: FxState['shards']) {
  for (const p of shards) {
    ctx.save()
    ctx.translate(p.x, p.y)
    ctx.rotate(p.angle)
    ctx.globalAlpha = Math.min(1, p.life * 1.5)
    ctx.fillStyle = p.color
    ctx.beginPath()
    ctx.moveTo(p.size, 0)
    ctx.lineTo(-p.size * 0.6, p.size * 0.5)
    ctx.lineTo(-p.size * 0.4, -p.size * 0.6)
    ctx.fill()
    ctx.restore()
  }
}

function strokeLightning(ctx: CanvasRenderingContext2D, x1: number, y1: number, x2: number, y2: number, jitter: number) {
  const length = Math.hypot(x2 - x1, y2 - y1) || 1
  const nx = -(y2 - y1) / length
  const ny = (x2 - x1) / length
  const steps = Math.max(3, Math.round(length / 22))
  ctx.beginPath()
  ctx.moveTo(x1, y1)
  for (let i = 1; i < steps; i++) {
    const offset = (Math.random() - 0.5) * jitter
    ctx.lineTo(x1 + ((x2 - x1) * i) / steps + nx * offset, y1 + ((y2 - y1) * i) / steps + ny * offset)
  }
  ctx.lineTo(x2, y2)
  ctx.stroke()
}

function drawLightning(ctx: CanvasRenderingContext2D, fx: FxState) {
  for (const b of fx.beams) {
    ctx.globalAlpha = b.life
    ctx.strokeStyle = b.color
    ctx.lineWidth = 1.6
    strokeLightning(ctx, CENTER_X, CENTER_Y, b.x, b.y, 34)
    strokeLightning(ctx, CENTER_X, CENTER_Y, b.x, b.y, 20)
  }
  for (const b of fx.bolts) {
    ctx.globalAlpha = b.life
    for (const [width, color] of [[7, b.color], [2.5, '#ffffff']] as const) {
      ctx.strokeStyle = color
      ctx.lineWidth = width * b.life
      strokeLightning(ctx, b.x1, b.y1, b.x2, b.y2, 30)
    }
  }
}

const ORB_TAIL_STEPS = 7

function orbPosition(o: FxState['orbs'][number], time: number): { x: number; y: number } {
  const t = Math.max(0, time) ** 1.6
  const u = 1 - t
  return {
    x: u * u * o.x + 2 * u * t * o.bendX + t * t * CENTER_X,
    y: u * u * o.y + 2 * u * t * o.bendY + t * t * CENTER_Y,
  }
}

/** 能量球沿弧线飞行，尾巴由飞过的位置画出 */
function drawOrbs(ctx: CanvasRenderingContext2D, orbs: FxState['orbs']) {
  ctx.lineCap = 'round'
  for (const o of orbs) {
    if (o.t <= 0) continue
    let head = orbPosition(o, o.t)
    ctx.fillStyle = '#ffffff'
    ctx.globalAlpha = 1
    ctx.beginPath()
    ctx.arc(head.x, head.y, 3.2, 0, Math.PI * 2)
    ctx.fill()
    ctx.strokeStyle = o.color
    for (let i = 1; i <= ORB_TAIL_STEPS; i++) {
      const next = orbPosition(o, o.t - i * 0.028)
      const fade = 1 - i / (ORB_TAIL_STEPS + 1)
      ctx.globalAlpha = fade
      ctx.lineWidth = 7 * fade
      ctx.beginPath()
      ctx.moveTo(head.x, head.y)
      ctx.lineTo(next.x, next.y)
      ctx.stroke()
      head = next
    }
  }
}

/** 光束、闪电、冲击波、碎片、能量球：画到发光图层，位于敌人下层，不挡单词 */
export function drawFxLight(ctx: CanvasRenderingContext2D, fx: FxState) {
  ctx.save()
  ctx.globalCompositeOperation = 'lighter'
  drawBeams(ctx, fx.beams)
  drawLightning(ctx, fx)
  drawRings(ctx, fx.rings)
  drawShards(ctx, fx.shards)
  drawOrbs(ctx, fx.orbs)
  ctx.restore()
}

/** 高连击时四周边框发光，中间战场保持干净 */
function drawFever(ctx: CanvasRenderingContext2D, combo: number, color: string) {
  if (combo < FEVER_COMBO) return
  const pulse = prefersReducedMotion() ? 0.5 : 0.5 + 0.5 * Math.sin(performance.now() / 180)
  const depth = combo >= 20 ? 70 : 46
  ctx.save()
  ctx.globalCompositeOperation = 'lighter'
  ctx.globalAlpha = 0.55 + pulse * 0.35
  const edges = [
    [0, 0, 0, depth, 0, 0, CANVAS_WIDTH, depth],
    [0, CANVAS_HEIGHT, 0, CANVAS_HEIGHT - depth, 0, CANVAS_HEIGHT - depth, CANVAS_WIDTH, depth],
    [0, 0, depth, 0, 0, 0, depth, CANVAS_HEIGHT],
    [CANVAS_WIDTH, 0, CANVAS_WIDTH - depth, 0, CANVAS_WIDTH - depth, 0, depth, CANVAS_HEIGHT],
  ] as const
  for (const [x1, y1, x2, y2, x, y, w, h] of edges) {
    const grad = ctx.createLinearGradient(x1, y1, x2, y2)
    grad.addColorStop(0, `${color}99`)
    grad.addColorStop(0.15, `${color}44`)
    grad.addColorStop(0.5, `${color}14`)
    grad.addColorStop(1, `${color}00`)
    ctx.fillStyle = grad
    ctx.fillRect(x, y, w, h)
  }
  ctx.restore()
}

/** 碎字、飘分、全屏闪光：画在敌人上层 */
export function drawFxAbove(ctx: CanvasRenderingContext2D, fx: FxState, combo: number, comboColor: string) {
  ctx.save()
  drawFever(ctx, combo, comboColor)
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  for (const g of fx.glyphs) {
    ctx.save()
    ctx.translate(g.x, g.y)
    ctx.rotate(g.angle)
    ctx.globalAlpha = Math.min(1, g.life * 1.6)
    ctx.fillStyle = g.color
    ctx.font = `bold ${g.size}px 'Courier New', monospace`
    ctx.fillText(g.char, 0, 0)
    ctx.restore()
  }
  for (const p of fx.popups) {
    const grow = 1 + Math.max(0, p.life - 0.8) * 3
    ctx.globalAlpha = Math.min(1, p.life * 2)
    ctx.font = `bold ${Math.round(p.size * grow)}px 'Courier New', monospace`
    ctx.lineWidth = 4
    ctx.strokeStyle = '#0a0d1a'
    ctx.strokeText(p.text, p.x, p.y)
    ctx.fillStyle = p.color
    ctx.fillText(p.text, p.x, p.y)
  }
  if (fx.flash.alpha > 0) {
    ctx.globalCompositeOperation = 'lighter'
    ctx.globalAlpha = fx.flash.alpha
    ctx.fillStyle = fx.flash.color
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT)
  }
  ctx.restore()
}
