import type { Enemy, GameEngineState, Language, SoundEvent } from './types'
import { CENTER_X, CENTER_Y, CENTER_RADIUS, CANVAS_WIDTH, CANVAS_HEIGHT } from './constants'
import { createTurret, updateTurret, aimTurret, updateProjectiles, drawTurret, drawProjectileLetters, drawProjectileTrails, comboColor, overdriveColor } from './turret'
import { createEnemy, updateEnemies, drawEnemy, drawEnemyLight } from './enemies'
import { createExplosion, updateParticles, drawParticles } from './particles'
import { drawBackground } from './background'
import { paintGlow } from './glowLayer'
import { drawCenter, drawHUD, drawUpcoming } from './renderer'
import { addBeam, addCoreCollapse, addDestruction, addFireworks, addFlash, addPopup, addRing, createFx, drawFxAbove, drawFxLight, updateFx } from './effects'
import { livingEnemies, nearestToCenter } from './combat'
import { resetWordSystem } from './wordSystem'
import { getLevelConfig, buildSpawnSchedule } from './waves'
import { pickUpgradeOptions } from './upgrades'

export { handleKeyInput } from './combat'

type StateChangeCallback = (state: GameEngineState) => void

const EMPTY_EVENTS: SoundEvent[] = []
const OVERDRIVE_COMBO = 20
const MAX_ACTIVE_ENEMIES = 20
const EMPTY_FIELD_SPAWN_DELAY = 0.6
const AUTO_TURRET_INTERVAL = 10
const DYING_SECONDS = 1.5
const DYING_RATE = 0.15
const CLEAR_DELAY = 1.5
const CLEAR_FIREWORKS = 8
const CLEAR_BONUS_PER_SECOND = 5
const SLOW_MO_RATE = 0.25
const HIT_STOP_FX_RATE = 0.3

/** 每波开始时都要重置的战场状态 */
function freshWave() {
  return {
    enemies: [], projectiles: [], upcomingEnemy: null, clearDelay: null,
    nextSpawnTime: 0, inputBuffer: '', activeEnemyId: null, hitStop: 0, slowMo: 0,
  } satisfies Partial<GameEngineState>
}

function baseState(canvas: HTMLCanvasElement, lang: Language): Omit<GameEngineState, 'gameState' | 'level' | 'wave' | 'totalWaves' | 'timer' | 'enemies' | 'spawnQueue' | 'waveEnemyTotal'> {
  const ctx = canvas.getContext('2d')!
  return {
    canvas, ctx,
    language: lang,
    score: 0,
    combo: 0,
    maxCombo: 0,
    centerHp: 3,
    maxCenterHp: 3,
    projectiles: [],
    particles: [],
    turret: createTurret(),
    inputBuffer: '',
    activeEnemyId: null,
    lastTime: 0,
    rafId: null,
    nextSpawnTime: 0,
    upgrades: [],
    upgradeOptions: [],
    upgradeInput: '',
    speedMultiplier: 1,
    autoTurretCooldown: AUTO_TURRET_INTERVAL,
    chainExplosion: false,
    piercing: false,
    rapidFire: false,
    upcomingEnemy: null,
    clearDelay: null,
    hitStop: 0,
    slowMo: 0,
    dying: null,
    fx: createFx(),
    wordReveal: false,
    critStreak: 0,
    critStreakCount: 0,
    timeBonusSeconds: 0,
    areaBombCooldown: 0,
    scoreSurgeStreak: 0,
    scoreSurgeKills: 0,
    pendingEvents: EMPTY_EVENTS,
    pendingShake: 0,
  }
}

export function createInitialState(canvas: HTMLCanvasElement, lang: Language): GameEngineState {
  return {
    ...baseState(canvas, lang),
    gameState: 'MENU',
    level: 1,
    wave: 1,
    totalWaves: 2,
    timer: 60,
    enemies: [],
    spawnQueue: [],
    waveEnemyTotal: 0,
  }
}

export function startGame(state: GameEngineState): GameEngineState {
  resetWordSystem()
  const config = getLevelConfig(1)
  const schedule = buildSpawnSchedule(config, 1)
  return {
    ...state,
    ...baseState(state.canvas, state.language),
    language: state.language,
    gameState: 'PLAYING',
    level: 1,
    wave: 1,
    totalWaves: config.waves,
    timer: config.duration,
    enemies: [],
    spawnQueue: schedule,
    waveEnemyTotal: schedule.length,
  }
}

function tickSpawns(s: GameEngineState, dt: number): GameEngineState {
  if (s.spawnQueue.length === 0) return s
  const config = getLevelConfig(s.level)
  const upcomingEnemy = s.upcomingEnemy ?? createEnemy(s.spawnQueue[0].type, s.language, config.speedMultiplier * s.speedMultiplier)
  const active = livingEnemies(s).length
  // 场上已清空就提前刷下一只，不让玩家干等
  const wait = (active === 0 ? Math.min(s.nextSpawnTime, EMPTY_FIELD_SPAWN_DELAY) : s.nextSpawnTime) - dt
  if (wait > 0 || active >= MAX_ACTIVE_ENEMIES) return { ...s, upcomingEnemy, nextSpawnTime: wait }
  return {
    ...s,
    enemies: [...s.enemies, upcomingEnemy],
    upcomingEnemy: null,
    spawnQueue: s.spawnQueue.slice(1),
    nextSpawnTime: config.spawnInterval * (0.8 + Math.random() * 0.4),
  }
}

function tickAutoTurret(s: GameEngineState, dt: number): GameEngineState {
  if (!s.upgrades.includes('auto_turret')) return s
  const cooldown = s.autoTurretCooldown - dt
  if (cooldown > 0) return { ...s, autoTurretCooldown: cooldown }
  const target = nearestToCenter(livingEnemies(s).filter((e) => e.shield === 0))
  if (!target) return { ...s, autoTurretCooldown: AUTO_TURRET_INTERVAL }
  return {
    ...s,
    autoTurretCooldown: AUTO_TURRET_INTERVAL,
    enemies: s.enemies.map(e => e.id === target.id ? { ...e, dead: true } : e),
    particles: [...s.particles, ...createExplosion(target.x, target.y, target.color, 16)],
    fx: addDestruction(addBeam(s.fx, target.x, target.y, '#3b82f6', 6), target, 0),
    pendingEvents: [...s.pendingEvents, 'kill'],
  }
}

function damageCenter(s: GameEngineState, enemy: Enemy): GameEngineState {
  return {
    ...s,
    enemies: s.enemies.map(e => e.id === enemy.id ? { ...e, dead: true } : e),
    centerHp: s.centerHp - 1,
    combo: 0,
    scoreSurgeStreak: 0,
    particles: [...s.particles, ...createExplosion(CENTER_X, CENTER_Y, '#ef4444', 20, 1.8)],
    fx: addFlash(addRing(s.fx, CENTER_X, CENTER_Y, 130, '#ef4444'), '#ef4444', 0.28),
    pendingEvents: [...s.pendingEvents, 'center_hit'],
    pendingShake: Math.max(s.pendingShake, enemy.type === 'boss' ? 14 : 8),
  }
}

function tickEntities(state: GameEngineState, dt: number): GameEngineState {
  let s: GameEngineState = {
    ...state,
    enemies: updateEnemies(state.enemies, dt).filter(e => !e.dead),
    projectiles: updateProjectiles(state.projectiles, dt),
    particles: updateParticles(state.particles, dt),
  }
  for (const e of s.dying === null ? s.enemies : []) {
    if (Math.hypot(e.x - CENTER_X, e.y - CENTER_Y) <= CENTER_RADIUS + e.size) s = damageCenter(s, e)
  }
  const living = livingEnemies(s)
  // 正在打的敌人被别的手段消灭后，已输入的前缀作废
  const hasTarget = living.some(e => e.id === s.activeEnemyId)
  if (!hasTarget && s.activeEnemyId !== null) s = { ...s, activeEnemyId: null, inputBuffer: '' }
  const aim = living.find(e => e.id === s.activeEnemyId) ?? nearestToCenter(living)
  return { ...s, turret: updateTurret(aim ? aimTurret(s.turret, aim.x, aim.y) : s.turret, dt) }
}

/** 清场或倒计时：清场后停止计时，按剩余秒数加分，等爆炸播完再结算 */
function tickWaveClock(s: GameEngineState, dt: number, realDt: number): GameEngineState {
  if (s.clearDelay !== null) return { ...s, clearDelay: s.clearDelay - realDt }
  if (s.spawnQueue.length > 0 || livingEnemies(s).length > 0) return { ...s, timer: s.timer - dt }
  const bonus = Math.floor(s.timer) * CLEAR_BONUS_PER_SECOND
  return {
    ...s,
    clearDelay: CLEAR_DELAY,
    score: s.score + bonus,
    fx: addFireworks(addPopup(s.fx, CENTER_X, CENTER_Y + 150, `CLEAR +${bonus}`, '#22c55e', 40), CLEAR_FIREWORKS),
  }
}

function finishWave(s: GameEngineState): GameEngineState {
  const config = getLevelConfig(s.level)
  if (s.wave >= config.waves) {
    return { ...s, gameState: 'UPGRADE', upgradeOptions: pickUpgradeOptions(s.upgrades), upgradeInput: '', pendingEvents: [...s.pendingEvents, 'upgrade'] }
  }
  const spawnQueue = buildSpawnSchedule(config, s.wave + 1)
  return {
    ...s,
    ...freshWave(),
    gameState: 'WAVE_CLEAR',
    wave: s.wave + 1,
    timer: config.duration + s.timeBonusSeconds,
    spawnQueue,
    waveEnemyTotal: spawnQueue.length,
  }
}

export function gameLoop(
  state: GameEngineState,
  timestamp: number,
  onStateChange: StateChangeCallback,
): GameEngineState {
  if (state.gameState !== 'PLAYING') return state

  const realDt = Math.min((timestamp - state.lastTime) / 1000, 0.05)
  const isStopped = state.hitStop > 0
  // 顿帧时世界静止、特效慢放；Boss 死亡后短暂慢动作。按键不受影响
  const dt = isStopped ? 0 : state.dying !== null ? realDt * DYING_RATE : state.slowMo > 0 ? realDt * SLOW_MO_RATE : realDt
  let s: GameEngineState = {
    ...state,
    lastTime: timestamp,
    pendingEvents: EMPTY_EVENTS,
    pendingShake: 0,
    hitStop: Math.max(0, state.hitStop - realDt),
    slowMo: isStopped ? state.slowMo : Math.max(0, state.slowMo - realDt),
    areaBombCooldown: Math.max(0, state.areaBombCooldown - dt),
    fx: updateFx(state.fx, isStopped ? realDt * HIT_STOP_FX_RATE : realDt, state.combo),
  }

  // corePulse 只有在能量球抵达时才会回升
  if (s.fx.corePulse > state.fx.corePulse) s = { ...s, pendingEvents: ['absorb'] }
  if (state.fx.fireworks.length > s.fx.fireworks.length) s = { ...s, pendingEvents: [...s.pendingEvents, 'firework'] }

  s = tickEntities(tickAutoTurret(tickSpawns(s, dt), dt), dt)
  render(s)

  if (s.dying !== null) {
    s = { ...s, dying: s.dying - realDt }
    if (s.dying !== null && s.dying <= 0) s = { ...s, gameState: 'GAME_OVER', pendingEvents: [...s.pendingEvents, 'game_over'] }
  } else if (s.centerHp <= 0) {
    s = { ...s, dying: DYING_SECONDS, fx: addCoreCollapse(s.fx), pendingEvents: [...s.pendingEvents, 'core_break'], pendingShake: 22 }
  } else {
    s = tickWaveClock(s, dt, realDt)
    const isWaveOver = s.clearDelay !== null ? s.clearDelay <= 0 : s.timer <= 0
    if (isWaveOver) s = finishWave(s)
  }
  if (s.gameState !== 'PLAYING') onStateChange(s)
  return s
}

function render(s: GameEngineState) {
  const { ctx } = s
  ctx.clearRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT)
  const accent = s.combo >= OVERDRIVE_COMBO ? overdriveColor(performance.now() / 1000) : comboColor(s.combo)
  drawBackground(ctx, s.fx, accent)
  paintGlow(ctx, (light) => {
    for (const e of s.enemies) if (!e.dead) drawEnemyLight(light, e)
    drawParticles(light, s.particles)
    drawProjectileTrails(light, s.projectiles)
    drawFxLight(light, s.fx)
  })
  if (s.dying === null) drawCenter(ctx, s.centerHp, s.maxCenterHp, accent, s.fx.corePulse)
  if (s.wordReveal && s.upcomingEnemy) drawUpcoming(ctx, s.upcomingEnemy)
  // 画在敌人之前，飞过的字母不会盖住要读的单词
  drawProjectileLetters(ctx, s.projectiles)
  for (const e of s.enemies) {
    if (!e.dead) drawEnemy(ctx, e, e.id === s.activeEnemyId)
  }
  if (s.dying === null) drawTurret(ctx, s.turret)
  drawFxAbove(ctx, s.fx, s.combo, accent)
  drawHUD(ctx, s)
}

export function renderStatic(s: GameEngineState) {
  render(s)
}

export function handleUpgradeKey(state: GameEngineState, key: string): GameEngineState {
  if (state.gameState !== 'UPGRADE') return state

  if (key === 'a' || key === 'A') return applyUpgrade(state, 0)
  if (key === 'b' || key === 'B') return applyUpgrade(state, 1)
  if (key === 'c' || key === 'C') return applyUpgrade(state, 2)

  let newInput = state.upgradeInput
  if (key === 'Backspace') newInput = newInput.slice(0, -1)
  else if (key.length === 1) newInput = (newInput + key).toLowerCase()

  if (newInput === 'a') return applyUpgrade(state, 0)
  if (newInput === 'b') return applyUpgrade(state, 1)
  if (newInput === 'c') return applyUpgrade(state, 2)

  return { ...state, upgradeInput: newInput }
}

function applyUpgrade(state: GameEngineState, idx: number): GameEngineState {
  const option = state.upgradeOptions[idx]
  if (!option) return state

  const s = { ...state }
  option.apply(s)

  const newUpgrades = [...s.upgrades]
  if (!newUpgrades.includes(option.id)) newUpgrades.push(option.id)

  const nextLevel = s.level + 1
  const config = getLevelConfig(nextLevel)

  if (nextLevel > 10) {
    return { ...s, upgrades: newUpgrades, gameState: 'VICTORY', pendingEvents: ['victory'] }
  }

  resetWordSystem()

  const schedule = buildSpawnSchedule(config, 1)
  const nextS: GameEngineState = {
    ...s,
    upgrades: newUpgrades,
    level: nextLevel,
    wave: 1,
    totalWaves: config.waves,
    timer: config.duration + s.timeBonusSeconds,
    ...freshWave(),
    particles: [],
    fx: createFx(),
    autoTurretCooldown: AUTO_TURRET_INTERVAL,
    areaBombCooldown: 0,
    spawnQueue: schedule,
    turret: createTurret(),
    upgradeInput: '',
    upgradeOptions: [],
    gameState: 'PLAYING',
    waveEnemyTotal: schedule.length,
    pendingEvents: EMPTY_EVENTS,
    pendingShake: 0,
  }
  return nextS
}
