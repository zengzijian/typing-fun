import type { Turret, Projectile } from './types'
import { CENTER_X, CENTER_Y, TURRET_BARREL_LENGTH, TURRET_BODY_RADIUS, COLORS } from './constants'

let nextId = 0

const TRACER_SPEED = 8
const RECOIL_DISTANCE = 9

export function createTurret(): Turret {
  return {
    x: CENTER_X,
    y: CENTER_Y,
    angle: -Math.PI / 2,
    targetAngle: -Math.PI / 2,
    flashTimer: 0,
    recoil: 0,
  }
}

export function updateTurret(turret: Turret, dt: number): Turret {
  // rotate toward target
  let diff = turret.targetAngle - turret.angle
  while (diff > Math.PI) diff -= Math.PI * 2
  while (diff < -Math.PI) diff += Math.PI * 2
  const rotSpeed = 8
  const newAngle = turret.angle + Math.sign(diff) * Math.min(Math.abs(diff), rotSpeed * dt)
  return { ...turret, angle: newAngle, flashTimer: Math.max(0, turret.flashTimer - dt), recoil: Math.max(0, turret.recoil - dt * 6) }
}

export function aimTurret(turret: Turret, tx: number, ty: number): Turret {
  const angle = Math.atan2(ty - turret.y, tx - turret.x)
  return { ...turret, targetAngle: angle }
}

export function comboColor(combo: number): string {
  return combo >= 50 ? COLORS.projectile.crit
    : combo >= 20 ? COLORS.projectile.high
    : combo >= 10 ? COLORS.projectile.mid
    : COLORS.projectile.normal
}

/** 超载状态在核心青和白热之间脉动，避开五种敌人的颜色；返回 #rrggbb 以便拼接透明度 */
export function overdriveColor(seconds: number): string {
  const heat = 0.5 + 0.5 * Math.sin(seconds * 5)
  const channel = (from: number) => Math.round(from + (255 - from) * heat * 0.75).toString(16).padStart(2, '0')
  return `#${channel(0)}${channel(229)}${channel(255)}`
}

/** 开火时炮管直接甩向目标，否则快速打字时会朝错误方向射击 */
function snapTo(turret: Turret, tx: number, ty: number, recoil: number): Turret {
  const angle = Math.atan2(ty - turret.y, tx - turret.x)
  return { ...turret, angle, targetAngle: angle, flashTimer: 0.12, recoil }
}

export function recoilTurret(turret: Turret, tx: number, ty: number): Turret {
  return snapTo(turret, tx, ty, 1)
}

/** 每打对一个字母，就把这个字母当子弹射出去 */
export function fireTracer(turret: Turret, tx: number, ty: number, combo: number, char: string): { turret: Turret; projectile: Projectile } {
  const aimed = snapTo(turret, tx, ty, Math.max(turret.recoil, 0.45))
  return {
    turret: aimed,
    projectile: {
      id: nextId++,
      x: turret.x + Math.cos(aimed.angle) * TURRET_BARREL_LENGTH,
      y: turret.y + Math.sin(aimed.angle) * TURRET_BARREL_LENGTH,
      targetX: tx,
      targetY: ty,
      speed: TRACER_SPEED,
      color: comboColor(combo),
      progress: 0,
      char,
    },
  }
}

export function updateProjectiles(projectiles: Projectile[], dt: number): Projectile[] {
  return projectiles
    .map(p => ({ ...p, progress: p.progress + dt * p.speed }))
    .filter(p => p.progress < 1)
}

export function drawTurret(ctx: CanvasRenderingContext2D, turret: Turret) {
  const { x, y, angle, flashTimer } = turret

  ctx.save()
  ctx.translate(x, y)

  // base platform
  ctx.shadowBlur = 15
  ctx.shadowColor = COLORS.center
  ctx.strokeStyle = COLORS.center
  ctx.lineWidth = 2
  ctx.fillStyle = '#0f2040'
  ctx.beginPath()
  ctx.arc(0, 0, TURRET_BODY_RADIUS + 6, 0, Math.PI * 2)
  ctx.fill()
  ctx.stroke()

  // body rings
  ctx.strokeStyle = '#1e3a5f'
  ctx.lineWidth = 1
  for (let r = 6; r <= TURRET_BODY_RADIUS; r += 6) {
    ctx.beginPath()
    ctx.arc(0, 0, r, 0, Math.PI * 2)
    ctx.stroke()
  }

  // barrel
  ctx.rotate(angle)
  ctx.translate(-turret.recoil * RECOIL_DISTANCE, 0)
  ctx.shadowBlur = flashTimer > 0 ? 30 : 10
  ctx.shadowColor = flashTimer > 0 ? '#ffffff' : COLORS.turretBarrel
  ctx.strokeStyle = flashTimer > 0 ? '#ffffff' : COLORS.turretBarrel
  ctx.lineWidth = 5
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(0, 0)
  ctx.lineTo(TURRET_BARREL_LENGTH, 0)
  ctx.stroke()

  // barrel tip accent
  ctx.fillStyle = flashTimer > 0 ? '#ffffff' : COLORS.turretBarrel
  ctx.beginPath()
  ctx.arc(TURRET_BARREL_LENGTH, 0, 3, 0, Math.PI * 2)
  ctx.fill()

  // muzzle flash
  if (flashTimer > 0) {
    const alpha = flashTimer / 0.12
    ctx.globalAlpha = alpha
    ctx.fillStyle = '#ffffff'
    ctx.shadowBlur = 20
    ctx.shadowColor = '#ffffff'
    ctx.beginPath()
    ctx.arc(TURRET_BARREL_LENGTH + 4, 0, 6 * alpha, 0, Math.PI * 2)
    ctx.fill()
  }

  ctx.restore()
}

const projectileAlpha = (t: number) => 1 - Math.max(0, t - 0.85) * 6.7

function projectilePoint(p: Projectile, t: number): { x: number; y: number } {
  return { x: p.x + (p.targetX - p.x) * t, y: p.y + (p.targetY - p.y) * t }
}

/** 字母子弹的光尾，画在泛光层 */
export function drawProjectileTrails(ctx: CanvasRenderingContext2D, projectiles: Projectile[]) {
  ctx.save()
  ctx.lineWidth = 4
  ctx.lineCap = 'round'
  for (const p of projectiles) {
    const t = Math.min(p.progress, 1)
    const from = projectilePoint(p, Math.max(0, t - 0.3))
    const to = projectilePoint(p, t)
    ctx.globalAlpha = 0.7 * projectileAlpha(t)
    ctx.strokeStyle = p.color
    ctx.beginPath()
    ctx.moveTo(from.x, from.y)
    ctx.lineTo(to.x, to.y)
    ctx.stroke()
  }
  ctx.restore()
}

/** 字母本体；不能画进泛光层，否则笔画会糊成一团光 */
export function drawProjectileLetters(ctx: CanvasRenderingContext2D, projectiles: Projectile[]) {
  ctx.save()
  ctx.font = 'bold 34px "Courier New", monospace'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.lineJoin = 'round'
  ctx.lineWidth = 7
  ctx.fillStyle = '#ffffff'
  for (const p of projectiles) {
    const t = Math.min(p.progress, 1)
    const { x, y } = projectilePoint(p, t)
    ctx.globalAlpha = projectileAlpha(t)
    ctx.strokeStyle = '#0a0d1a'
    ctx.strokeText(p.char, x, y)
    ctx.fillText(p.char, x, y)
  }
  ctx.restore()
}
