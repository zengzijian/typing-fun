import { CANVAS_WIDTH, CANVAS_HEIGHT, CENTER_X, CENTER_Y, CENTER_RADIUS, COLORS } from './constants'
import { prefersReducedMotion } from './effects'
import type { Enemy, GameEngineState } from './types'

function strokeArc(ctx: CanvasRenderingContext2D, radius: number, from: number, to: number) {
  ctx.beginPath()
  ctx.arc(0, 0, radius, from, to)
  ctx.stroke()
}

/** 能量核心：反向旋转的双环 + 血量弧，吸收能量球时整体脉冲 */
export function drawCenter(ctx: CanvasRenderingContext2D, hp: number, maxHp: number, accent: string, pulse: number) {
  const seconds = prefersReducedMotion() ? 0 : performance.now() / 1000
  ctx.save()
  ctx.translate(CENTER_X, CENTER_Y)
  ctx.scale(1 + pulse * 0.14, 1 + pulse * 0.14)

  const glow = ctx.createRadialGradient(0, 0, 10, 0, 0, 120)
  glow.addColorStop(0, `${accent}66`)
  glow.addColorStop(0.45, `${accent}1c`)
  glow.addColorStop(1, `${accent}00`)
  ctx.globalAlpha = 0.6 + pulse * 0.4
  ctx.fillStyle = glow
  ctx.fillRect(-120, -120, 240, 240)
  ctx.globalAlpha = 1

  ctx.strokeStyle = accent
  ctx.lineWidth = 2
  ctx.shadowBlur = 20
  ctx.shadowColor = accent
  strokeArc(ctx, CENTER_RADIUS, 0, Math.PI * 2)

  // 旋转刻度环
  ctx.save()
  ctx.rotate(seconds * 0.5)
  ctx.lineWidth = 1.5
  ctx.setLineDash([3, 9])
  strokeArc(ctx, CENTER_RADIUS + 20, 0, Math.PI * 2)
  ctx.setLineDash([])
  ctx.rotate(-seconds * 1.4)
  ctx.lineWidth = 2.5
  for (let i = 0; i < 3; i++) strokeArc(ctx, CENTER_RADIUS + 28, (i * Math.PI * 2) / 3, (i * Math.PI * 2) / 3 + 0.7)
  ctx.restore()

  const segAngle = (Math.PI * 2) / maxHp
  ctx.lineWidth = 6
  for (let i = 0; i < maxHp; i++) {
    const start = i * segAngle - Math.PI / 2
    ctx.shadowBlur = i < hp ? 20 : 0
    ctx.strokeStyle = i < hp ? COLORS.center : '#1e293b'
    strokeArc(ctx, CENTER_RADIUS + 10, start, start + segAngle - 0.08)
  }
  ctx.restore()
}

/** 词语预警：在下一个敌人出场的边缘显示箭头和要打的词 */
export function drawUpcoming(ctx: CanvasRenderingContext2D, enemy: Enemy) {
  const x = Math.max(70, Math.min(CANVAS_WIDTH - 70, enemy.x))
  const y = Math.max(80, Math.min(CANVAS_HEIGHT - 70, enemy.y))
  ctx.save()
  ctx.translate(x, y)
  ctx.globalAlpha = 0.65 + 0.35 * Math.sin(performance.now() / 120)
  ctx.fillStyle = enemy.color
  ctx.save()
  ctx.rotate(Math.atan2(CENTER_Y - y, CENTER_X - x))
  ctx.beginPath()
  ctx.moveTo(12, 0); ctx.lineTo(-6, 9); ctx.lineTo(-6, -9)
  ctx.fill()
  ctx.restore()
  ctx.globalAlpha = 0.85
  ctx.textAlign = 'center'
  ctx.font = 'bold 12px "Courier New", monospace'
  ctx.fillText(enemy.target, 0, 26)
  if (enemy.word !== enemy.target) ctx.fillText(enemy.word, 0, 42)
  ctx.restore()
}

export function drawHUD(ctx: CanvasRenderingContext2D, state: GameEngineState) {
  const { score, combo, level, wave, totalWaves, timer } = state

  ctx.save()
  ctx.font = 'bold 13px "Courier New", monospace'
  ctx.fillStyle = COLORS.hud

  // top-left: level / wave
  ctx.textAlign = 'left'
  ctx.fillText(`LEVEL ${level}`, 16, 30)
  ctx.fillText(`WAVE ${wave} / ${totalWaves}`, 16, 48)

  // wave progress bar (top-left, below wave text)
  const total = state.waveEnemyTotal || 1
  const killed = total - (state.enemies.filter(e => !e.dead).length + state.spawnQueue.length)
  const progress = Math.max(0, Math.min(1, killed / total))
  const barW = 90
  const barH = 5
  const barX = 16
  const barY = 57
  ctx.fillStyle = '#1e293b'
  ctx.fillRect(barX, barY, barW, barH)
  ctx.fillStyle = progress >= 1 ? '#22c55e' : '#00e5ff'
  ctx.shadowBlur = 4
  ctx.shadowColor = progress >= 1 ? '#22c55e' : '#00e5ff'
  ctx.fillRect(barX, barY, barW * progress, barH)
  ctx.shadowBlur = 0
  ctx.font = '10px "Courier New", monospace'
  ctx.fillStyle = '#475569'
  ctx.fillText(`${killed}/${total}`, barX + barW + 6, barY + 5)

  // area bomb cooldown (bottom-left)
  if (state.upgrades.includes('area_bomb')) {
    const cd = state.areaBombCooldown ?? 0
    const ready = cd <= 0
    ctx.font = 'bold 11px "Courier New", monospace'
    ctx.fillStyle = ready ? '#f97316' : '#475569'
    ctx.textAlign = 'left'
    if (ready) {
      ctx.shadowBlur = 8
      ctx.shadowColor = '#f97316'
      ctx.fillText('[TAB] BOMB ●', 16, CANVAS_HEIGHT - 20)
    } else {
      ctx.fillText(`[TAB] BOMB ${Math.ceil(cd)}s`, 16, CANVAS_HEIGHT - 20)
    }
    ctx.shadowBlur = 0
  }

  // score surge indicator (bottom-left area)
  if (state.upgrades.includes('score_surge') && state.scoreSurgeKills > 0) {
    ctx.font = 'bold 11px "Courier New", monospace'
    ctx.fillStyle = '#fbbf24'
    ctx.shadowBlur = 8
    ctx.shadowColor = '#fbbf24'
    ctx.textAlign = 'left'
    ctx.fillText(`SURGE ×3 ×${state.scoreSurgeKills}`, 16, CANVAS_HEIGHT - 36)
    ctx.shadowBlur = 0
  }

  // top-center: timer
  const mins = Math.floor(timer / 60)
  const secs = Math.floor(timer % 60)
  const timeStr = `${mins}:${secs.toString().padStart(2, '0')}`
  ctx.textAlign = 'center'
  ctx.font = `bold ${timer <= 10 ? 22 : 18}px "Courier New", monospace`
  ctx.fillStyle = timer <= 10 ? '#ef4444' : COLORS.hudBright
  if (timer <= 10) { ctx.shadowBlur = 12; ctx.shadowColor = '#ef4444' }
  ctx.fillText(timeStr, CANVAS_WIDTH / 2, 30)
  ctx.shadowBlur = 0

  // top-right: score
  ctx.textAlign = 'right'
  ctx.font = 'bold 13px "Courier New", monospace'
  ctx.fillStyle = COLORS.hud
  ctx.fillText('SCORE', CANVAS_WIDTH - 16, 20)
  ctx.font = 'bold 20px "Courier New", monospace'
  ctx.fillStyle = COLORS.hudBright
  ctx.fillText(score.toString().padStart(6, '0'), CANVAS_WIDTH - 16, 40)

  // combo counter (bottom-center)
  if (combo > 0) {
    const comboColor = combo >= 50 ? COLORS.comboCrit : combo >= 20 ? COLORS.comboHigh : combo >= 10 ? COLORS.comboMid : COLORS.comboLow
    ctx.textAlign = 'center'
    ctx.font = `bold ${Math.round(Math.min(18 + combo * 0.3, 30) * (1 + state.fx.comboPop * 0.45))}px "Courier New", monospace`
    ctx.fillStyle = comboColor
    ctx.shadowBlur = 10
    ctx.shadowColor = comboColor
    ctx.fillText(`× ${combo} COMBO`, CANVAS_WIDTH / 2, CANVAS_HEIGHT - 20)
    ctx.shadowBlur = 0
  }

  // input buffer
  if (state.inputBuffer.length > 0) {
    ctx.textAlign = 'center'
    ctx.font = 'bold 14px "Courier New", monospace'
    ctx.fillStyle = '#00e5ff'
    ctx.shadowBlur = 8
    ctx.shadowColor = '#00e5ff'
    ctx.fillText(`> ${state.inputBuffer}_`, CANVAS_WIDTH / 2, CANVAS_HEIGHT - 42)
    ctx.shadowBlur = 0
  }

  ctx.restore()
}
