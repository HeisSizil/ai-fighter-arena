import { FighterDef } from '../data/fighters'
import { CombatWeights } from './strategy'

export type ActionKind =
  | 'idle'
  | 'walk_fwd'
  | 'walk_back'
  | 'light'
  | 'heavy'
  | 'special'
  | 'block'
  | 'evade'
  | 'hitstun'
  | 'blockstun'
  | 'knockdown'
  | 'getup'
  | 'victory'
  | 'defeat'
  | 'intro'
  | 'finisher_perform'
  | 'finisher_receive'

export interface FighterRuntime {
  def: FighterDef
  weights: CombatWeights
  x: number
  vx: number
  facing: 1 | -1
  hp: number
  maxHp: number
  chipHp: number
  action: ActionKind
  actionT: number
  actionDur: number
  cooldownSpecial: number
  cooldownBlock: number
  cooldownEvade: number
  decisionT: number
  hitConfirmed: boolean
  comboCount: number
  isP1: boolean
  hurtFlash: number
  guardBroken: boolean
}

export interface Particle {
  x: number
  y: number
  vx: number
  vy: number
  life: number
  maxLife: number
  size: number
  color: string
  kind: 'blood' | 'spark' | 'dust' | 'lightning' | 'fire' | 'shock' | 'chunk'
  gravity?: number
  rot?: number
  rotSpeed?: number
}
