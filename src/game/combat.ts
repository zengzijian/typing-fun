import type { Enemy, EnemyType, GameEngineState, SoundEvent } from './types'
import { CENTER_X, CENTER_Y, CANVAS_WIDTH, CANVAS_HEIGHT } from './constants'
import { fireTracer, recoilTurret, comboColor } from './turret'
import { createExplosion } from './particles'
import { pickWord } from './wordSystem'
import { addArmorBreak, addBeam, addBolt, addDestruction, addFlash, addOrbs, addPopup, addRing, addWordBurst, getImpact, prefersReducedMotion } from './effects'

const NO_EVENTS: SoundEvent[] = []
const AREA_BOMB_COOLDOWN = 30
const AREA_BOMB_RADIUS = 220
const CHAIN_RADIUS = 50
const FREEZE_RADIUS = 100
const PIERCE_WIDTH = 22
const BOSS_SLOW_MO = 0.6
const HIT_FLASH = 0.14
const ORBS: Record<EnemyType, number> = { infantry: 5, speeder: 5, tank: 9, elite: 9, boss: 30 }
const BOSS_SHIELD_HP = 3
const BOSS_SHIELD_LAYERS = 2
const SHIELD_STAGGER = 1.2
const POINTS: Record<EnemyType, number> = { infantry: 10, speeder: 15, tank: 25, elite: 40, boss: 100 }
const COMBO_MILESTONES: Partial<Record<number, SoundEvent>> = { 5: 'combo5', 10: 'combo10', 20: 'combo20' }

const distance = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y)
const CENTER = { x: CENTER_X, y: CENTER_Y }

export function livingEnemies(state: GameEngineState): Enemy[] {
  return state.enemies.filter((e) => !e.dead)
}

export function nearestToCenter(enemies: Enemy[]): Enemy | null {
  return enemies.reduce<Enemy | null>((best, e) => (!best || distance(e, CENTER) < distance(best, CENTER) ? e : best), null)
}

function patchEnemy(enemies: Enemy[], id: number, patch: Partial<Enemy>): Enemy[] {
  return enemies.map((e) => (e.id === id ? { ...e, ...patch } : e))
}

/** 溅射类伤害（轰炸、连锁、穿透）：对命中范围内的敌人扣血并播放较弱的爆炸 */
export function splashDamage(state: GameEngineState, isHit: (e: Enemy) => boolean): GameEngineState {
  let { fx, particles } = state
  const enemies = state.enemies.map((e) => {
    if (e.dead || e.shield > 0 || !isHit(e)) return e
    if (e.hp > 1) return { ...e, hp: e.hp - 1, hitTimer: HIT_FLASH }
    fx = addDestruction(fx, e, 0, 0.7)
    particles = [...particles, ...createExplosion(e.x, e.y, e.color, 12)]
    return { ...e, dead: true }
  })
  return { ...state, enemies, fx, particles }
}

function dropAreaBomb(state: GameEngineState): GameEngineState {
  const fx = addRing(addRing(state.fx, CENTER_X, CENTER_Y, AREA_BOMB_RADIUS, '#f97316'), CENTER_X, CENTER_Y, AREA_BOMB_RADIUS * 0.7, '#ffffff')
  return splashDamage({
    ...state,
    fx: addFlash(fx, '#f97316', 0.25),
    areaBombCooldown: AREA_BOMB_COOLDOWN,
    pendingEvents: ['area_bomb'],
    pendingShake: 10,
    particles: [...state.particles, ...createExplosion(CENTER_X, CENTER_Y, '#f97316', 32, 2.4)],
  }, (e) => distance(e, CENTER) <= AREA_BOMB_RADIUS)
}

function breakCombo(state: GameEngineState): GameEngineState {
  return {
    ...state,
    pendingEvents: ['error'],
    combo: 0,
    scoreSurgeStreak: 0,
    critStreakCount: 0,
    enemies: state.activeEnemyId === null ? state.enemies : patchEnemy(state.enemies, state.activeEnemyId, { typed: '' }),
    inputBuffer: '',
    activeEnemyId: null,
  }
}

function eraseLetter(state: GameEngineState, active: Enemy | undefined): GameEngineState {
  if (!active) return state
  const typed = active.typed.slice(0, -1)
  return {
    ...state,
    enemies: patchEnemy(state.enemies, active.id, { typed }),
    inputBuffer: typed,
    activeEnemyId: typed === '' ? null : active.id,
  }
}

export function handleKeyInput(state: GameEngineState, key: string): GameEngineState {
  if (state.gameState !== 'PLAYING') return state
  // 先清掉上一帧已播放的音效和震动，否则下面任何一条提前返回都会让它们重播
  const s: GameEngineState = { ...state, pendingEvents: NO_EVENTS, pendingShake: 0 }
  if (s.dying !== null) return s
  if (key === 'Escape') return { ...s, gameState: 'PAUSED' }

  if (key === 'Tab') {
    return s.upgrades.includes('area_bomb') && s.areaBombCooldown <= 0 ? dropAreaBomb(s) : s
  }

  const living = livingEnemies(s)
  const active = living.find((e) => e.id === s.activeEnemyId)
  if (key === 'Backspace') return eraseLetter(s, active)
  if (!/^[a-zA-Z0-9]$/.test(key)) return s
  // 场上没有目标时的多余按键不算失误
  if (living.length === 0) return s

  const typed = (active?.typed ?? '') + key.toLowerCase()
  // 当前目标对不上时，用完整前缀改锁其他敌人，而不是直接判错
  const target = active?.target.startsWith(typed)
    ? active
    : nearestToCenter(living.filter((e) => e.target.startsWith(typed)))
  if (!target) return breakCombo(s)

  const released = active && active.id !== target.id ? patchEnemy(s.enemies, active.id, { typed: '' }) : s.enemies
  const next: GameEngineState = {
    ...s,
    enemies: patchEnemy(released, target.id, { typed, hitTimer: HIT_FLASH }),
    inputBuffer: typed,
    activeEnemyId: target.id,
    pendingEvents: ['keystroke'],
  }
  if (typed === target.target) return strikeEnemy(next, target.id)

  const shot = fireTracer(next.turret, target.x, target.y, next.combo, key.toLowerCase())
  return { ...next, turret: shot.turret, projectiles: [...next.projectiles, shot.projectile] }
}

/** 光束终点：普通子弹停在敌人身上，穿透弹沿同方向延伸到画布外 */
function beamEnd(state: GameEngineState, enemy: Enemy): { x: number; y: number } {
  if (!state.piercing) return enemy
  const length = distance(enemy, CENTER) || 1
  const reach = Math.hypot(CANVAS_WIDTH, CANVAS_HEIGHT)
  return {
    x: CENTER_X + ((enemy.x - CENTER_X) / length) * reach,
    y: CENTER_Y + ((enemy.y - CENTER_Y) / length) * reach,
  }
}

function isOnRay(e: Enemy, through: Enemy): boolean {
  const length = distance(through, CENTER) || 1
  const nx = (through.x - CENTER_X) / length
  const ny = (through.y - CENTER_Y) / length
  const along = (e.x - CENTER_X) * nx + (e.y - CENTER_Y) * ny
  const across = Math.abs((e.x - CENTER_X) * ny - (e.y - CENTER_Y) * nx)
  return along > 0 && across <= PIERCE_WIDTH + e.size
}

/** 没打死：换一个新词，避免重复打同一个 */
function nextWord(state: GameEngineState, difficulty: EnemyType): Partial<Enemy> {
  const word = pickWord(difficulty, state.language)
  return { word: word.display, target: word.target, typed: '', hitTimer: HIT_FLASH * 2 }
}

/** 打在护盾上：每个词碎一层，全碎后敌人僵直 */
function breakShield(state: GameEngineState, enemy: Enemy, isCrit: boolean): GameEngineState {
  const shield = isCrit ? 0 : enemy.shield - 1
  const isBroken = shield === 0
  const impact = getImpact('tank')
  return {
    ...state,
    enemies: patchEnemy(state.enemies, enemy.id, {
      ...nextWord(state, isBroken ? enemy.type : 'speeder'),
      shield,
      frozen: isBroken || enemy.frozen,
      frozenTimer: isBroken ? SHIELD_STAGGER : enemy.frozenTimer,
    }),
    fx: addPopup(addArmorBreak(state.fx, enemy, '#7dd3fc'), enemy.x, enemy.y + enemy.size + 44, isBroken ? 'SHIELD BREAK!' : 'CRACK', '#7dd3fc', isBroken ? 26 : 18),
    hitStop: impact.hitStop,
    pendingShake: isBroken ? impact.shake * 1.6 : impact.shake,
    pendingEvents: ['shield_break'],
  }
}

/** 扣血但没死：装甲碎裂；Boss 首次降到阈值时展开护盾 */
function woundEnemy(state: GameEngineState, enemy: Enemy, hp: number): GameEngineState {
  const impact = getImpact(enemy.type)
  const raisesShield = enemy.type === 'boss' && !enemy.hasUsedShield && hp <= BOSS_SHIELD_HP
  const fx = addPopup(addArmorBreak(state.fx, enemy, enemy.color), enemy.x, enemy.y + enemy.size + 44, raisesShield ? 'SHIELD UP' : 'HIT', raisesShield ? '#7dd3fc' : '#ffffff', 18)
  return {
    ...state,
    enemies: patchEnemy(state.enemies, enemy.id, {
      ...nextWord(state, raisesShield ? 'speeder' : enemy.type),
      hp,
      ...(raisesShield ? { shield: BOSS_SHIELD_LAYERS, hasUsedShield: true } : {}),
    }),
    fx: raisesShield ? addRing(fx, enemy.x, enemy.y, 170, '#7dd3fc', 'inward') : fx,
    particles: [...state.particles, ...createExplosion(enemy.x, enemy.y, enemy.color, 14, 1.8)],
    hitStop: impact.hitStop * 0.5,
    pendingShake: impact.shake * 0.6,
    pendingEvents: ['hit'],
  }
}

/** 打完一个词：开主炮，扣血或击杀 */
function strikeEnemy(state: GameEngineState, enemyId: number): GameEngineState {
  const enemy = state.enemies.find((e) => e.id === enemyId)
  if (!enemy) return state

  const streak = state.critStreak > 0 ? state.critStreakCount + 1 : 0
  const isCrit = state.critStreak > 0 && streak >= state.critStreak
  const end = beamEnd(state, enemy)
  let s: GameEngineState = {
    ...state,
    critStreakCount: isCrit ? 0 : streak,
    inputBuffer: '',
    turret: recoilTurret(state.turret, enemy.x, enemy.y),
    fx: addBeam(state.fx, end.x, end.y, isCrit ? '#fbbf24' : comboColor(state.combo), isCrit ? 14 : 8),
  }
  if (s.piercing) s = splashDamage(s, (e) => e.id !== enemyId && isOnRay(e, enemy))

  if (enemy.shield > 0) return breakShield(s, enemy, isCrit)
  const hp = enemy.hp - (s.rapidFire ? 2 : 1)
  if (hp > 0 && !isCrit) return woundEnemy(s, enemy, hp)
  return killEnemy(s, enemy, isCrit)
}

function applyKillUpgrades(state: GameEngineState, enemy: Enemy): GameEngineState {
  let s = state
  if (s.chainExplosion) {
    const isChained = (e: Enemy) => e.id !== enemy.id && distance(e, enemy) <= CHAIN_RADIUS
    const fx = livingEnemies(s).filter(isChained).reduce((acc, e) => addBolt(acc, enemy.x, enemy.y, e.x, e.y, '#7dd3fc'), s.fx)
    s = splashDamage({ ...s, fx }, isChained)
  }
  if (s.upgrades.includes('word_freeze') && Math.random() < 0.3) {
    s = {
      ...s,
      enemies: s.enemies.map((e) => (e.dead || distance(e, enemy) > FREEZE_RADIUS ? e : { ...e, frozen: true, frozenTimer: 1.5 })),
      fx: addRing(s.fx, enemy.x, enemy.y, FREEZE_RADIUS, '#7dd3fc'),
      pendingEvents: [...s.pendingEvents, 'freeze'],
    }
  }
  return s
}

function scoreKill(state: GameEngineState, enemy: Enemy, isCrit: boolean): GameEngineState {
  const combo = state.combo + 1
  let { scoreSurgeStreak, scoreSurgeKills } = state
  let surgeMult = 1
  if (state.upgrades.includes('score_surge')) {
    scoreSurgeStreak += 1
    if (scoreSurgeKills === 0 && scoreSurgeStreak >= 8) {
      scoreSurgeKills = 5
      scoreSurgeStreak = 0
    }
    if (scoreSurgeKills > 0) {
      surgeMult = 3
      scoreSurgeKills -= 1
    }
  }
  const comboMult = combo >= 20 ? 3 : combo >= 10 ? 2 : combo >= 5 ? 1.5 : 1
  const points = Math.floor(POINTS[enemy.type] * comboMult * surgeMult * (isCrit ? 3 : 1))

  let fx = addPopup(state.fx, enemy.x, enemy.y + enemy.size + 34, isCrit ? `CRIT +${points}` : `+${points}`, isCrit ? '#fbbf24' : comboColor(combo), isCrit ? 24 : 18)
  const milestone = COMBO_MILESTONES[combo]
  if (milestone) {
    fx = addPopup(fx, CENTER_X, CENTER_Y - 110, combo >= 20 ? 'OVERDRIVE!' : `${combo} COMBO!`, comboColor(combo), 34)
    fx = addRing(fx, CENTER_X, CENTER_Y, 420, comboColor(combo))
  }
  return {
    ...state,
    combo,
    maxCombo: Math.max(state.maxCombo, combo),
    score: state.score + points,
    scoreSurgeStreak,
    scoreSurgeKills,
    fx: { ...fx, comboPop: 1 },
    pendingEvents: milestone ? [...state.pendingEvents, milestone] : state.pendingEvents,
  }
}

function killEnemy(state: GameEngineState, enemy: Enemy, isCrit: boolean): GameEngineState {
  const impact = getImpact(enemy.type)
  const isBoss = enemy.type === 'boss'
  const destroyed: GameEngineState = {
    ...state,
    enemies: patchEnemy(state.enemies, enemy.id, { dead: true }),
    activeEnemyId: null,
    fx: addOrbs(addWordBurst(addDestruction(state.fx, enemy, state.combo, isCrit ? 1.5 : 1), enemy), enemy, ORBS[enemy.type]),
    particles: [...state.particles, ...createExplosion(enemy.x, enemy.y, enemy.color, isBoss ? 90 : isCrit ? 44 : 28, isBoss ? 4 : 2.6)],
    hitStop: impact.hitStop * (isCrit ? 1.6 : 1),
    slowMo: isBoss && !prefersReducedMotion() ? BOSS_SLOW_MO : state.slowMo,
    pendingShake: impact.shake * (isCrit ? 1.5 : 1),
    pendingEvents: [isBoss ? 'kill_boss' : 'kill'],
  }
  return scoreKill(applyKillUpgrades(destroyed, enemy), enemy, isCrit)
}
