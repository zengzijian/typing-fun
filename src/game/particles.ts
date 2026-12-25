import type { Particle } from './types'

let nextId = 0

const SPARK_TRAIL = 0.06

export function createExplosion(x: number, y: number, color: string, count = 12, power = 1): Particle[] {
  const particles: Particle[] = []
  for (let i = 0; i < count; i++) {
    const angle = (Math.PI * 2 * i) / count + Math.random() * 0.5
    const speed = (60 + Math.random() * 120) * power
    particles.push({
      id: nextId++,
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: 1,
      color,
      size: 2 + Math.random() * 3.5,
    })
  }
  return particles
}

export function updateParticles(particles: Particle[], dt: number): Particle[] {
  return particles
    .map(p => ({
      ...p,
      x: p.x + p.vx * dt,
      y: p.y + p.vy * dt,
      vx: p.vx * 0.92,
      vy: p.vy * 0.92,
      life: p.life - dt * 1.8,
    }))
    .filter(p => p.life > 0)
}

/** 火花画成沿速度方向的短线；叠加混合代替 shadowBlur，大量粒子时更省 */
export function drawParticles(ctx: CanvasRenderingContext2D, particles: Particle[]) {
  ctx.save()
  ctx.globalCompositeOperation = 'lighter'
  ctx.lineCap = 'round'
  for (const p of particles) {
    ctx.globalAlpha = p.life
    ctx.strokeStyle = p.color
    ctx.lineWidth = p.size * p.life
    ctx.beginPath()
    ctx.moveTo(p.x, p.y)
    ctx.lineTo(p.x - p.vx * SPARK_TRAIL, p.y - p.vy * SPARK_TRAIL)
    ctx.stroke()
  }
  ctx.restore()
}
