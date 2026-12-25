import type { SoundEvent } from './audio'

export type GameState = 'MENU' | 'PLAYING' | 'PAUSED' | 'WAVE_CLEAR' | 'UPGRADE' | 'GAME_OVER' | 'VICTORY'

export type EnemyType = 'infantry' | 'tank' | 'speeder' | 'elite' | 'boss'

export type Language = 'zh' | 'en'

export interface Enemy {
  id: number
  x: number
  y: number
  type: EnemyType
  word: string        // display text (chinese or english)
  target: string      // what user must type (pinyin or english)
  typed: string       // what user has typed so far
  hp: number
  maxHp: number
  speed: number
  angle: number       // angle toward center
  size: number
  color: string
  glowColor: string
  dead: boolean
  exploding: boolean
  explosionTimer: number
  // path system
  waypoints?: { x: number; y: number }[]
  waypointIndex?: number
  // freeze system
  frozen?: boolean
  frozenTimer?: number
  /** 护盾层数；大于 0 时每个词只打掉一层，不扣血 */
  shield: number
  hasUsedShield: boolean
  /** 受击闪白剩余秒数 */
  hitTimer: number
}

export interface Projectile {
  id: number
  x: number
  y: number
  targetX: number
  targetY: number
  speed: number       // progress per second
  color: string
  progress: number    // 0..1
  char: string
}

export interface Particle {
  id: number
  x: number
  y: number
  vx: number
  vy: number
  life: number        // 0..1 remaining
  color: string
  size: number
}

export interface Turret {
  x: number
  y: number
  angle: number       // current rotation angle
  targetAngle: number
  flashTimer: number  // muzzle flash duration
  recoil: number      // 0..1, barrel kick-back
}

interface Flying {
  x: number
  y: number
  vx: number
  vy: number
  angle: number
  spin: number
  size: number
  life: number        // 0..1 remaining
  color: string
}

/** glow 柔光爆闪；wave 向外扩散的冲击波；inward 向内收缩的聚能环 */
export type RingMode = 'glow' | 'wave' | 'inward'

/** 纯视觉特效，不参与碰撞和计分 */
export interface FxState {
  rings: { x: number; y: number; radius: number; color: string; mode: RingMode; life: number }[]
  shards: Flying[]
  glyphs: (Flying & { char: string })[]
  beams: { x: number; y: number; color: string; width: number; life: number }[]
  bolts: { x1: number; y1: number; x2: number; y2: number; color: string; life: number }[]
  /** 击杀后飞回核心的能量球；t 从 0 走到 1，负值表示还没出发 */
  orbs: { x: number; y: number; bendX: number; bendY: number; t: number; color: string }[]
  /** 排队燃放的烟花 */
  fireworks: { delay: number; x: number; y: number; color: string }[]
  /** 核心吸收能量时的脉冲，1 → 0 */
  corePulse: number
  popups: { x: number; y: number; text: string; color: string; size: number; life: number }[]
  flash: { color: string; alpha: number }
  comboPop: number
  /** 星空跃迁程度 0..1 和累计行进距离 */
  warp: number
  travel: number
}

export interface UpgradeOption {
  id: string
  nameKey: string
  descKey: string
  category: 'weapon' | 'defense' | 'utility'
  apply: (state: GameEngineState) => void
}

export interface GameEngineState {
  canvas: HTMLCanvasElement
  ctx: CanvasRenderingContext2D
  gameState: GameState
  language: Language
  level: number
  wave: number
  totalWaves: number
  timer: number           // seconds remaining
  score: number
  combo: number
  maxCombo: number
  centerHp: number
  maxCenterHp: number
  enemies: Enemy[]
  projectiles: Projectile[]
  particles: Particle[]
  turret: Turret
  inputBuffer: string
  activeEnemyId: number | null
  lastTime: number
  rafId: number | null
  spawnQueue: SpawnEntry[]
  nextSpawnTime: number
  upgrades: string[]      // collected upgrade ids
  upgradeOptions: UpgradeOption[]
  upgradeInput: string
  // upgrade modifiers
  speedMultiplier: number
  autoTurretCooldown: number
  chainExplosion: boolean
  piercing: boolean
  rapidFire: boolean
  wordReveal: boolean
  critStreak: number      // consecutive kills without mistake for crit
  critStreakCount: number
  timeBonusSeconds: number
  // wave progress tracking
  waveEnemyTotal: number
  /** 下一个要出场的敌人，提前生成供「词语预警」显示 */
  upcomingEnemy: Enemy | null
  /** 清场后到结算的剩余秒数，留时间播完最后的爆炸；null 表示还没清场 */
  clearDelay: number | null
  // time control for impact
  hitStop: number
  slowMo: number
  /** 核心被毁后的演出剩余秒数；null 表示存活 */
  dying: number | null
  fx: FxState
  // area bomb
  areaBombCooldown: number
  // score surge upgrade (8 kill streak → next 5 kills ×3)
  scoreSurgeStreak: number
  scoreSurgeKills: number
  // feedback events (consumed each frame by MechGame)
  pendingEvents: SoundEvent[]
  pendingShake: number    // screen shake intensity (0 = none)
}

export interface SpawnEntry {
  time: number   // seconds from wave start when this enemy spawns
  type: EnemyType
}

export interface LevelConfig {
  level: number
  waves: number
  duration: number      // seconds per wave
  speedMultiplier: number
  enemyTypes: EnemyType[]
  spawnInterval: number // seconds between spawns
  maxEnemies: number
  hasBoss: boolean
}

export type { SoundEvent }
