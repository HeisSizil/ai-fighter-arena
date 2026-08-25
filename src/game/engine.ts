import { FighterDef } from '../data/fighters'
import { CompiledStrategy } from './strategy'
import { ActionKind, FighterRuntime, Particle } from './types'
import { drawFighterSprite, getSpriteState } from './sprites'
import {
  spawnBlood,
  spawnGore,
  spawnSpark,
  spawnDust,
  spawnFire,
  spawnLightning,
  spawnShockwave,
  updateParticles,
  drawParticles,
} from './particles'
import { COMMENTARY, randomOf } from '../data/commentary'
import { audioEngine } from '../audio/audio'

export const WORLD_W = 960
export const WORLD_H = 540
export const HUD_H = 84
export const GROUND_Y = WORLD_H - 46

export type EnginePhase =
  | 'countdown'
  | 'fighting'
  | 'roundend'
  | 'matchend_wait'
  | 'finisher_playing'
  | 'fatality_done'

interface ActionCfg {
  dur: number
  range: number
  dmgMin: number
  dmgMax: number
  impact: number
  chip: number
  shake: number
  slowmo?: boolean
}

const ACTIONS: Record<'light' | 'heavy' | 'special', ActionCfg> = {
  light: { dur: 420, range: 118, dmgMin: 4, dmgMax: 8, impact: 0.52, chip: 1, shake: 2 },
  heavy: { dur: 680, range: 128, dmgMin: 11, dmgMax: 17, impact: 0.6, chip: 3, shake: 7 },
  special: { dur: 1050, range: 165, dmgMin: 17, dmgMax: 26, impact: 0.62, chip: 5, shake: 13, slowmo: true },
}

const RANGE_CLOSE = 150
const SPECIAL_COOLDOWN = 5200
const BLOCK_DUR = 550
const EVADE_DUR = 360
const MIN_SEPARATION = 58

function rand(min: number, max: number) {
  return min + Math.random() * (max - min)
}

function weightedPick<T extends string>(buckets: [T, number][]): T {
  const total = buckets.reduce((s, [, w]) => s + Math.max(0, w), 0)
  if (total <= 0) return buckets[0][0]
  let r = Math.random() * total
  for (const [k, w] of buckets) {
    r -= Math.max(0, w)
    if (r <= 0) return k
  }
  return buckets[buckets.length - 1][0]
}

export interface EngineCallbacks {
  onCommentary: (line: string) => void
  onPhase: (phase: EnginePhase, info?: Record<string, unknown>) => void
  onRoundWins: (p1: number, p2: number) => void
}

export interface FinisherVisual {
  flashColor: string
  particleFn: (list: Particle[], x: number, y: number) => void
  extraShake: number
}

interface FloorStain {
  x: number
  y: number
  r: number
  rot: number
  alpha: number
  color: string
}

interface ScreenGore {
  x: number
  y: number
  r: number
  rot: number
  alpha: number
  color: string
}

const FINISHER_VISUALS: Record<string, FinisherVisual> = {
  kael: {
    flashColor: 'rgba(139,92,246,0.55)',
    particleFn: (list, x, y) => {
      spawnBlood(list, x, y, 26, '#8b0f2c')
      spawnSpark(list, x, y, 20, '#c8a4ff')
    },
    extraShake: 10,
  },
  brutus: {
    flashColor: 'rgba(249,115,22,0.5)',
    particleFn: (list, x, y) => {
      spawnShockwave(list, x, y, '#f97316')
      spawnDust(list, x, y, 24, '#a8895e')
      spawnBlood(list, x, y, 16, '#8b0f2c')
    },
    extraShake: 22,
  },
  nova: {
    flashColor: 'rgba(56,189,248,0.55)',
    particleFn: (list, x, y) => {
      spawnLightning(list, x, y, 26, '#9fe8ff')
      spawnSpark(list, x, y, 18, '#e0f7ff')
    },
    extraShake: 12,
  },
  oni: {
    flashColor: 'rgba(239,68,68,0.55)',
    particleFn: (list, x, y) => {
      spawnFire(list, x, y, 26, '#ff5a1a')
      spawnBlood(list, x, y, 24, '#8b0f2c')
    },
    extraShake: 16,
  },
}

export class FightEngine {
  private ctx: CanvasRenderingContext2D
  private raf = 0
  private lastTs = 0
  private cb: EngineCallbacks

  fighters: [FighterRuntime, FighterRuntime]
  round = 1
  roundWins: [number, number] = [0, 0]
  roundTime = 60
  phase: EnginePhase = 'countdown'
  countdownT = 0
  countdownStage = 0
  roundEndT = 0
  matchWinnerIdx: 0 | 1 | null = null
  particles: Particle[] = []
  shake = 0
  slowMoT = 0
  timeScale = 1
  flash: { color: string; t: number; dur: number } | null = null
  edgeFlash: { color: string; t: number; dur: number } | null = null
  floorStains: FloorStain[] = []
  screenGore: ScreenGore[] = []
  finisherT = 0
  finisherStage = 0
  fatalityTextT = -1
  fatalitySlowT = 0
  running = false
  destroyed = false

  constructor(canvas: HTMLCanvasElement, p1: FighterDef, s1: CompiledStrategy, p2: FighterDef, s2: CompiledStrategy, cb: EngineCallbacks) {
    const dpr = Math.min(2, window.devicePixelRatio || 1)
    canvas.width = WORLD_W * dpr
    canvas.height = WORLD_H * dpr
    const ctx = canvas.getContext('2d')!
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    this.ctx = ctx
    this.cb = cb

    const mk = (def: FighterDef, strat: CompiledStrategy, isP1: boolean): FighterRuntime => ({
      def,
      weights: strat.weights,
      x: isP1 ? WORLD_W * 0.28 : WORLD_W * 0.72,
      vx: 0,
      facing: isP1 ? 1 : -1,
      hp: 100,
      maxHp: 100,
      chipHp: 100,
      action: 'idle',
      actionT: 0,
      actionDur: rand(200, 340),
      cooldownSpecial: 1200,
      cooldownBlock: 0,
      cooldownEvade: 0,
      decisionT: 0,
      hitConfirmed: false,
      comboCount: 0,
      isP1,
      hurtFlash: 0,
      guardBroken: false,
    })

    this.fighters = [mk(p1, s1, true), mk(p2, s2, false)]
    this.beginCountdown()
  }

  start() {
    if (this.running) return
    this.running = true
    this.lastTs = performance.now()
    const loop = (ts: number) => {
      if (this.destroyed) return
      const rawDt = Math.min(0.05, (ts - this.lastTs) / 1000)
      this.lastTs = ts
      this.update(rawDt)
      this.render()
      this.raf = requestAnimationFrame(loop)
    }
    this.raf = requestAnimationFrame(loop)
  }

  stop() {
    this.running = false
    if (this.raf) cancelAnimationFrame(this.raf)
  }

  destroy() {
    this.destroyed = true
    this.stop()
  }

  private setPhase(p: EnginePhase, info?: Record<string, unknown>) {
    this.phase = p
    this.cb.onPhase(p, info)
  }

  private say(line: string) {
    this.cb.onCommentary(line)
  }

  private beginCountdown() {
    this.countdownT = 0
    this.countdownStage = 0
    this.setPhase('countdown', { round: this.round })
    this.say(`ROUND ${this.round}`)
    for (const f of this.fighters) {
      f.hp = 100
      f.chipHp = 100
      f.action = 'idle'
      f.actionT = 0
      f.actionDur = 300
      f.cooldownSpecial = 1000
    }
    this.fighters[0].x = WORLD_W * 0.28
    this.fighters[1].x = WORLD_W * 0.72
    this.roundTime = 60
  }

  // ---------------- UPDATE ----------------

  private update(rawDt: number) {
    if (this.slowMoT > 0) {
      this.slowMoT -= rawDt * 1000
      this.timeScale = 0.28
    } else {
      this.timeScale = 1
    }
    const dt = rawDt * this.timeScale

    updateParticles(this.particles, rawDt, GROUND_Y, (p) => this.addFloorStain(p.x, p.y, p.size, p.color))
    if (this.shake > 0) this.shake = Math.max(0, this.shake - rawDt * 26)
    if (this.flash) {
      this.flash.t += rawDt * 1000
      if (this.flash.t >= this.flash.dur) this.flash = null
    }
    if (this.edgeFlash) {
      this.edgeFlash.t += rawDt * 1000
      if (this.edgeFlash.t >= this.edgeFlash.dur) this.edgeFlash = null
    }
    for (const f of this.fighters) {
      if (f.hurtFlash > 0) f.hurtFlash = Math.max(0, f.hurtFlash - rawDt * 3)
      if (f.cooldownSpecial > 0) f.cooldownSpecial -= rawDt * 1000
      if (f.chipHp > f.hp) {
        f.chipHp = Math.max(f.hp, f.chipHp - rawDt * 34)
      }
    }

    if (this.phase === 'countdown') {
      this.countdownT += rawDt * 1000
      if (this.countdownT > 1400) {
        this.setPhase('fighting')
        this.say(COMMENTARY.roundStart(this.round))
        audioEngine.playBell()
      }
      return
    }

    if (this.phase === 'fighting') {
      this.roundTime -= rawDt
      if (this.roundTime <= 0) {
        this.roundTime = 0
        const [a, b] = this.fighters
        const winnerIdx: 0 | 1 = a.hp === b.hp ? (Math.random() < 0.5 ? 0 : 1) : a.hp > b.hp ? 0 : 1
        this.endRound(winnerIdx)
        return
      }
      this.updateFighters(dt)
      return
    }

    if (this.phase === 'roundend') {
      this.roundEndT += rawDt * 1000
      if (this.roundEndT > 2200) {
        if (this.matchWinnerIdx !== null) {
          this.setPhase('matchend_wait', { winnerIdx: this.matchWinnerIdx })
        } else {
          this.round++
          this.beginCountdown()
        }
      }
      return
    }

    if (this.phase === 'finisher_playing') {
      this.updateFinisher(rawDt)
      return
    }
  }

  private updateFighters(dt: number) {
    const [f1, f2] = this.fighters
    const dist = Math.abs(f1.x - f2.x)

    for (const f of this.fighters) {
      const opp = f === f1 ? f2 : f1
      if (!['light', 'heavy', 'special', 'hitstun', 'knockdown'].includes(f.action)) {
        f.facing = f.x < opp.x ? 1 : -1
      }
    }

    for (const f of this.fighters) {
      const opp = f === f1 ? f2 : f1
      this.tickFighter(f, opp, dist, dt)
    }

    // resolve movement + separation
    for (const f of this.fighters) {
      f.x += f.vx * dt
      f.x = Math.max(50, Math.min(WORLD_W - 50, f.x))
    }
    const newDist = Math.abs(f1.x - f2.x)
    if (newDist < MIN_SEPARATION) {
      const push = (MIN_SEPARATION - newDist) / 2
      const dir = f1.x < f2.x ? -1 : 1
      f1.x += dir * push
      f2.x -= dir * push
    }
  }

  private tickFighter(self: FighterRuntime, opp: FighterRuntime, dist: number, dt: number) {
    self.actionT += dt * 1000

    switch (self.action) {
      case 'idle':
      case 'walk_fwd':
      case 'walk_back': {
        const baseSpeed = 90 + self.def.speed * 20
        if (self.action === 'walk_fwd') self.vx = self.facing * baseSpeed
        else if (self.action === 'walk_back') self.vx = -self.facing * baseSpeed * 0.85
        else self.vx *= 0.8

        if (self.actionT >= self.actionDur) {
          this.decide(self, opp, dist)
        }
        break
      }
      case 'block': {
        self.vx *= 0.85
        if (self.actionT >= self.actionDur) {
          self.action = 'idle'
          self.actionT = 0
          self.actionDur = rand(160, 260)
        }
        break
      }
      case 'blockstun': {
        self.vx = -self.facing * 40
        if (self.actionT >= self.actionDur) {
          self.action = 'idle'
          self.actionT = 0
          self.actionDur = rand(160, 260)
        }
        break
      }
      case 'evade': {
        const t = self.actionT / EVADE_DUR
        self.vx = -self.facing * (t < 0.6 ? 460 : 160)
        if (self.actionT >= self.actionDur) {
          self.action = 'idle'
          self.actionT = 0
          self.actionDur = rand(160, 260)
        }
        break
      }
      case 'light':
      case 'heavy':
      case 'special': {
        const cfg = ACTIONS[self.action]
        self.vx = self.actionT < cfg.dur * cfg.impact ? self.facing * 60 : 0
        if (!self.hitConfirmed && self.actionT >= cfg.dur * cfg.impact) {
          self.hitConfirmed = true
          this.resolveAttack(self, opp, cfg, self.action)
        }
        if (self.actionT >= cfg.dur) {
          self.action = 'idle'
          self.actionT = 0
          self.actionDur = rand(200, 320)
          self.hitConfirmed = false
        }
        break
      }
      case 'hitstun': {
        self.vx *= 0.9
        if (self.actionT >= self.actionDur) {
          self.action = 'idle'
          self.actionT = 0
          self.actionDur = rand(160, 260)
        }
        break
      }
      case 'knockdown':
      case 'victory':
      case 'defeat':
        self.vx = 0
        break
    }
  }

  private decide(self: FighterRuntime, opp: FighterRuntime, dist: number) {
    const w = self.weights
    const hpFrac = self.hp / self.maxHp
    const comeback = hpFrac < w.comebackThreshold

    const oppTelegraph = (opp.action === 'heavy' || opp.action === 'special') && opp.actionT < opp.actionDur * 0.42
    if (oppTelegraph && dist < RANGE_CLOSE * 1.3 && self.cooldownEvade <= 0) {
      const defendChance = Math.min(0.92, w.defenseBias + w.evasion * 0.5)
      if (Math.random() < defendChance) {
        if (Math.random() < w.evasion / (w.evasion + w.defenseBias + 0.001)) {
          this.startAction(self, 'evade', EVADE_DUR)
        } else {
          this.startAction(self, 'block', BLOCK_DUR)
        }
        return
      }
    }

    if (dist > RANGE_CLOSE) {
      if (self.cooldownSpecial <= 0 && dist < RANGE_CLOSE * 1.8 && Math.random() < w.specialPriority * 0.35) {
        this.startAction(self, 'special', ACTIONS.special.dur)
        self.cooldownSpecial = SPECIAL_COOLDOWN
        return
      }
      const approachChance = 0.55 + w.aggression * 0.35 - w.evasion * 0.1
      self.action = Math.random() < approachChance ? 'walk_fwd' : 'walk_back'
      self.actionT = 0
      self.actionDur = rand(220, 380)
      return
    }

    const buckets: [ActionKind, number][] = [
      ['light', 0.32],
      ['heavy', 0.16 + w.aggression * 0.14 + w.grappleBias * 0.08],
      ['special', self.cooldownSpecial <= 0 ? 0.1 + w.specialPriority * 0.3 + (comeback ? 0.15 : 0) : 0],
      ['block', w.defenseBias * 0.22 + w.counterBias * 0.12],
      ['evade', w.evasion * 0.22],
      ['walk_back', 0.06],
    ]
    const pick = weightedPick(buckets)
    if (pick === 'special') {
      this.startAction(self, 'special', ACTIONS.special.dur)
      self.cooldownSpecial = SPECIAL_COOLDOWN
    } else if (pick === 'light' || pick === 'heavy') {
      this.startAction(self, pick, ACTIONS[pick].dur)
    } else if (pick === 'block') {
      this.startAction(self, 'block', BLOCK_DUR)
    } else if (pick === 'evade') {
      this.startAction(self, 'evade', EVADE_DUR)
    } else {
      self.action = 'walk_back'
      self.actionT = 0
      self.actionDur = rand(200, 320)
    }
  }

  private startAction(self: FighterRuntime, action: ActionKind, dur: number) {
    self.action = action
    self.actionT = 0
    self.actionDur = dur
    self.hitConfirmed = false
  }

  private addFloorStain(x: number, y: number, size: number, color: string) {
    this.floorStains.push({
      x,
      y: GROUND_Y + Math.random() * 3,
      r: size * (1.6 + Math.random() * 1.4),
      rot: Math.random() * Math.PI,
      alpha: 0.3 + Math.random() * 0.35,
      color,
    })
    if (this.floorStains.length > 260) this.floorStains.shift()
  }

  private generateScreenGore() {
    this.screenGore = []
    const n = 22
    for (let i = 0; i < n; i++) {
      const edgeBias = Math.random() < 0.65
      const x = edgeBias
        ? Math.random() < 0.5
          ? rand(0, WORLD_W * 0.22)
          : rand(WORLD_W * 0.78, WORLD_W)
        : rand(0, WORLD_W)
      const y = edgeBias
        ? rand(0, WORLD_H)
        : Math.random() < 0.5
          ? rand(0, WORLD_H * 0.25)
          : rand(WORLD_H * 0.75, WORLD_H)
      this.screenGore.push({
        x,
        y,
        r: 14 + Math.random() * 46,
        rot: Math.random() * Math.PI * 2,
        alpha: 0.45 + Math.random() * 0.4,
        color: Math.random() < 0.5 ? '#8b0f2c' : '#5c0a16',
      })
    }
  }

  private resolveAttack(attacker: FighterRuntime, defender: FighterRuntime, cfg: ActionCfg, kind: 'light' | 'heavy' | 'special') {
    const dist = Math.abs(attacker.x - defender.x)
    const inRange = dist <= cfg.range

    if (!inRange) {
      audioEngine.playWhiff()
      this.say(randomOf(COMMENTARY.whiff))
      return
    }

    if (defender.action === 'evade' && defender.actionT < EVADE_DUR * 0.75) {
      audioEngine.playWhiff()
      this.say(randomOf(COMMENTARY.whiff))
      return
    }

    let dmg = rand(cfg.dmgMin, cfg.dmgMax)
    const atkHpFrac = attacker.hp / attacker.maxHp
    if (atkHpFrac < attacker.weights.comebackThreshold) dmg *= attacker.weights.comebackMultiplier
    dmg *= 1 - defender.def.defense * 0.018

    const cx = (attacker.x + defender.x) / 2
    const cy = GROUND_Y - 140

    if (kind === 'special') {
      this.shake = Math.max(this.shake, cfg.shake)
      this.slowMoT = 380
      this.flash = { color: 'rgba(255,255,255,0.25)', t: 0, dur: 120 }
    }

    if (defender.action === 'block') {
      const blocked = dmg * 0.82
      dmg -= blocked
      defender.hp = Math.max(0, defender.hp - dmg)
      defender.action = 'blockstun'
      defender.actionT = 0
      defender.actionDur = 240
      defender.hurtFlash = 0.4
      audioEngine.playBlock()
      spawnSpark(this.particles, cx, cy, 6, '#e8e8e8')
      this.say(randomOf(COMMENTARY.blocked))
      return
    }

    defender.hp = Math.max(0, defender.hp - dmg)
    defender.action = 'hitstun'
    defender.actionT = 0
    defender.actionDur = kind === 'light' ? 260 : kind === 'heavy' ? 420 : 520
    defender.hurtFlash = 1
    defender.vx = attacker.facing * (kind === 'heavy' ? 220 : kind === 'special' ? 260 : 120)

    if (kind === 'light') {
      audioEngine.playHitLight()
      spawnSpark(this.particles, cx, cy, 5, '#ffd27a')
      spawnBlood(this.particles, cx, cy, 6, '#a8112c')
      this.shake = Math.max(this.shake, cfg.shake)
      this.say(randomOf(COMMENTARY.lightHit))
    } else if (kind === 'heavy') {
      audioEngine.playHitHeavy()
      spawnBlood(this.particles, cx, cy, 20, '#a8112c', 1.35)
      spawnDust(this.particles, cx, GROUND_Y, 5)
      this.shake = Math.max(this.shake, cfg.shake)
      this.edgeFlash = { color: 'rgba(200,20,40,0.55)', t: 0, dur: 240 }
      this.say(randomOf(COMMENTARY.heavyHit))
    } else {
      audioEngine.playSpecial(attacker.def.id === 'nova' ? 520 : attacker.def.id === 'kael' ? 400 : 260)
      spawnBlood(this.particles, cx, cy, 26, '#a8112c', 1.5)
      spawnGore(this.particles, cx, cy, 10, '#6d0d1a')
      const fx = FINISHER_VISUALS[attacker.def.id]
      fx.particleFn(this.particles, cx, cy)
      this.edgeFlash = { color: 'rgba(220,10,30,0.6)', t: 0, dur: 320 }
      this.say(randomOf(COMMENTARY.specialHit))
    }

    if (atkHpFrac < attacker.weights.comebackThreshold) {
      this.say(`${attacker.def.name} ${randomOf(COMMENTARY.comeback)}`)
    }

    if (defender.hp <= 0) {
      this.endRound(attacker.isP1 ? 0 : 1, defender)
    }
  }

  private endRound(winnerIdx: 0 | 1, koLoser?: FighterRuntime) {
    if (this.phase !== 'fighting') return
    audioEngine.playKO()
    this.roundWins[winnerIdx]++
    this.cb.onRoundWins(this.roundWins[0], this.roundWins[1])
    const winner = this.fighters[winnerIdx]
    const loser = this.fighters[winnerIdx === 0 ? 1 : 0]
    winner.action = 'victory'
    winner.actionT = 0
    winner.actionDur = 99999
    loser.action = koLoser ? 'knockdown' : 'defeat'
    loser.actionT = 0
    loser.actionDur = 99999
    this.shake = Math.max(this.shake, 14)
    this.say(COMMENTARY.ko)
    this.roundEndT = 0
    if (this.roundWins[winnerIdx] >= 2) {
      this.matchWinnerIdx = winnerIdx as 0 | 1
      this.say(COMMENTARY.matchWin(winner.def.name))
    } else {
      this.matchWinnerIdx = null
      this.say(COMMENTARY.roundWin(winner.def.name))
    }
    this.setPhase('roundend', { winnerIdx })
  }

  // ---------------- FINISHER ----------------

  playFinisher() {
    if (this.phase !== 'matchend_wait' || this.matchWinnerIdx === null) return
    this.finisherT = 0
    this.finisherStage = 0
    this.fatalityTextT = -1
    const winner = this.fighters[this.matchWinnerIdx]
    const loser = this.fighters[this.matchWinnerIdx === 0 ? 1 : 0]
    winner.action = 'finisher_perform'
    winner.actionT = 0
    winner.actionDur = 99999
    loser.action = 'finisher_receive'
    loser.actionT = 0
    loser.actionDur = 99999
    audioEngine.stopMusic()
    this.setPhase('finisher_playing')
  }

  private updateFinisher(rawDt: number) {
    let dtMs = rawDt * 1000
    if (this.fatalitySlowT > 0) {
      this.fatalitySlowT -= dtMs
      dtMs *= 0.18
    }
    this.finisherT += dtMs
    const winner = this.fighters[this.matchWinnerIdx!]
    const loser = this.fighters[this.matchWinnerIdx === 0 ? 1 : 0]
    const totalDur = 2600
    const progress = Math.min(1, this.finisherT / totalDur)
    winner.actionT = progress

    if (this.finisherStage === 0 && progress >= 0.6) {
      this.finisherStage = 1
      const cx = (winner.x + loser.x) / 2
      const cy = GROUND_Y - 140
      const fx = FINISHER_VISUALS[winner.def.id]
      this.flash = { color: fx.flashColor, t: 0, dur: 220 }
      this.edgeFlash = { color: 'rgba(180,4,20,0.75)', t: 0, dur: 520 }
      this.shake = Math.max(this.shake, ACTIONS.special.shake + fx.extraShake)
      fx.particleFn(this.particles, cx, cy)
      spawnBlood(this.particles, cx, cy, 48, '#8b0f2c', 1.7)
      spawnGore(this.particles, cx, cy, 20, '#5c0a16')
      this.generateScreenGore()
      this.fatalitySlowT = 750
      audioEngine.playFatality()
      this.fatalityTextT = 0
    }

    if (this.fatalityTextT >= 0) this.fatalityTextT += rawDt * 1000

    if (progress >= 1 && this.finisherT > totalDur + 1500) {
      this.setPhase('fatality_done', { winnerIdx: this.matchWinnerIdx })
    }
  }

  // ---------------- RENDER ----------------

  private render() {
    const ctx = this.ctx
    ctx.save()
    const shakeX = this.shake ? (Math.random() - 0.5) * this.shake : 0
    const shakeY = this.shake ? (Math.random() - 0.5) * this.shake : 0

    ctx.clearRect(0, 0, WORLD_W, WORLD_H)
    this.drawArenaBg()

    ctx.save()
    ctx.translate(shakeX, shakeY)

    this.drawFloorStains()

    const dark = this.phase === 'matchend_wait' || this.phase === 'finisher_playing' || this.phase === 'fatality_done'
    if (dark) this.drawDimOverlay()

    for (const f of [...this.fighters].sort((a, b) => a.x - b.x)) {
      this.drawFighterRuntime(f)
    }

    drawParticles(ctx, this.particles)

    if (this.flash) {
      const a = 1 - this.flash.t / this.flash.dur
      ctx.fillStyle = this.flash.color.replace(/[\d.]+\)$/, `${Math.max(0, a)})`)
      ctx.fillRect(0, 0, WORLD_W, WORLD_H)
    }

    ctx.restore()

    this.drawHud()
    this.drawEdgeFlash()

    if (this.phase === 'countdown') this.drawCountdownText()
    if (this.phase === 'finisher_playing' && this.fatalityTextT >= 0) this.drawFatalityText()
    if (this.phase === 'finisher_playing' || this.phase === 'fatality_done') this.drawScreenGore()

    ctx.restore()
  }

  private drawFloorStains() {
    const ctx = this.ctx
    for (const s of this.floorStains) {
      ctx.save()
      ctx.translate(s.x, s.y)
      ctx.rotate(s.rot)
      ctx.globalAlpha = s.alpha
      ctx.fillStyle = s.color
      ctx.beginPath()
      ctx.ellipse(0, 0, s.r, s.r * 0.36, 0, 0, Math.PI * 2)
      ctx.fill()
      ctx.restore()
    }
  }

  private drawEdgeFlash() {
    if (!this.edgeFlash) return
    const ctx = this.ctx
    const a = Math.max(0, 1 - this.edgeFlash.t / this.edgeFlash.dur)
    const vg = ctx.createRadialGradient(WORLD_W / 2, WORLD_H / 2, WORLD_H * 0.25, WORLD_W / 2, WORLD_H / 2, WORLD_W * 0.62)
    vg.addColorStop(0, 'rgba(0,0,0,0)')
    vg.addColorStop(1, this.edgeFlash.color.replace(/[\d.]+\)$/, `${a * 0.85})`))
    ctx.save()
    ctx.fillStyle = vg
    ctx.fillRect(0, 0, WORLD_W, WORLD_H)
    ctx.restore()
  }

  private drawScreenGore() {
    if (!this.screenGore.length) return
    const ctx = this.ctx
    for (const g of this.screenGore) {
      ctx.save()
      ctx.translate(g.x, g.y)
      ctx.rotate(g.rot)
      ctx.globalAlpha = g.alpha
      ctx.fillStyle = g.color
      ctx.beginPath()
      ctx.moveTo(0, -g.r)
      ctx.bezierCurveTo(g.r * 0.8, -g.r * 0.6, g.r * 0.9, g.r * 0.5, 0, g.r)
      ctx.bezierCurveTo(-g.r * 0.9, g.r * 0.5, -g.r * 0.8, -g.r * 0.6, 0, -g.r)
      ctx.fill()
      ctx.fillRect(-g.r * 0.08, 0, g.r * 0.16, g.r * 0.9)
      ctx.restore()
    }
  }

  private drawArenaBg() {
    const ctx = this.ctx
    const g = ctx.createLinearGradient(0, HUD_H, 0, WORLD_H)
    g.addColorStop(0, '#0c0d10')
    g.addColorStop(0.55, '#141518')
    g.addColorStop(1, '#050506')
    ctx.fillStyle = g
    ctx.fillRect(0, HUD_H, WORLD_W, WORLD_H - HUD_H)

    // fog haze
    const fog = ctx.createRadialGradient(WORLD_W / 2, GROUND_Y - 120, 40, WORLD_W / 2, GROUND_Y - 120, 520)
    fog.addColorStop(0, 'rgba(25,209,132,0.06)')
    fog.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.fillStyle = fog
    ctx.fillRect(0, HUD_H, WORLD_W, WORLD_H - HUD_H)

    // pillars
    ctx.fillStyle = '#101114'
    const pillarW = 46
    for (const px of [40, 150, WORLD_W - 150, WORLD_W - 40]) {
      ctx.fillRect(px - pillarW / 2, HUD_H + 10, pillarW, GROUND_Y - HUD_H - 10)
      const grad = ctx.createLinearGradient(px - pillarW / 2, 0, px + pillarW / 2, 0)
      grad.addColorStop(0, 'rgba(0,0,0,0.6)')
      grad.addColorStop(0.5, 'rgba(60,60,66,0.4)')
      grad.addColorStop(1, 'rgba(0,0,0,0.6)')
      ctx.fillStyle = grad
      ctx.fillRect(px - pillarW / 2, HUD_H + 10, pillarW, GROUND_Y - HUD_H - 10)
      ctx.fillStyle = '#101114'
    }

    // torch glow
    for (const px of [95, WORLD_W - 95]) {
      const torchY = HUD_H + 70
      const glow = ctx.createRadialGradient(px, torchY, 2, px, torchY, 90)
      glow.addColorStop(0, 'rgba(255,140,40,0.55)')
      glow.addColorStop(1, 'rgba(255,140,40,0)')
      ctx.fillStyle = glow
      ctx.fillRect(px - 90, torchY - 90, 180, 180)
      ctx.fillStyle = '#ff8c28'
      ctx.beginPath()
      ctx.arc(px, torchY, 4 + Math.sin(this.finisherT / 60 + px) * 1.2, 0, Math.PI * 2)
      ctx.fill()
    }

    // back wall carvings (simple green accent lines)
    ctx.strokeStyle = 'rgba(25,209,132,0.18)'
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.moveTo(0, HUD_H + 130)
    ctx.lineTo(WORLD_W, HUD_H + 130)
    ctx.stroke()

    // ground
    const floorGrad = ctx.createLinearGradient(0, GROUND_Y, 0, WORLD_H)
    floorGrad.addColorStop(0, '#1c1c1f')
    floorGrad.addColorStop(1, '#050506')
    ctx.fillStyle = floorGrad
    ctx.fillRect(0, GROUND_Y, WORLD_W, WORLD_H - GROUND_Y)
    ctx.strokeStyle = 'rgba(25,209,132,0.25)'
    ctx.lineWidth = 1.5
    ctx.beginPath()
    ctx.moveTo(0, GROUND_Y)
    ctx.lineTo(WORLD_W, GROUND_Y)
    ctx.stroke()

    // vignette
    const vg = ctx.createRadialGradient(WORLD_W / 2, WORLD_H / 2, WORLD_H * 0.3, WORLD_W / 2, WORLD_H / 2, WORLD_W * 0.7)
    vg.addColorStop(0, 'rgba(0,0,0,0)')
    vg.addColorStop(1, 'rgba(0,0,0,0.55)')
    ctx.fillStyle = vg
    ctx.fillRect(0, 0, WORLD_W, WORLD_H)
  }

  private drawDimOverlay() {
    const ctx = this.ctx
    ctx.fillStyle = 'rgba(0,0,0,0.72)'
    ctx.fillRect(0, HUD_H, WORLD_W, WORLD_H - HUD_H)
    for (const f of this.fighters) {
      const spot = ctx.createRadialGradient(f.x, GROUND_Y - 110, 10, f.x, GROUND_Y - 110, 130)
      spot.addColorStop(0, 'rgba(255,255,255,0.18)')
      spot.addColorStop(1, 'rgba(255,255,255,0)')
      ctx.fillStyle = spot
      ctx.fillRect(f.x - 130, GROUND_Y - 240, 260, 260)
    }
  }

  private drawFighterRuntime(f: FighterRuntime) {
    const state = getSpriteState(f.action)
    const isPowering = f.action === 'special' || f.action === 'finisher_perform'
    const opts = {
      hitFlash: f.hurtFlash,
      glow: isPowering ? f.def.accentDim : undefined,
    }
    if (isPowering && f.def.id === 'kael') {
      for (let i = 1; i <= 2; i++) {
        drawFighterSprite(this.ctx, f.x - f.facing * i * 14, GROUND_Y, f.facing, f.def, state, {
          alpha: 0.12 / i,
        })
      }
    }
    drawFighterSprite(this.ctx, f.x, GROUND_Y, f.facing, f.def, state, opts)
  }

  private drawCountdownText() {
    const ctx = this.ctx
    const p = this.countdownT / 1400
    ctx.save()
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    if (p < 0.65) {
      const scale = 1 + Math.max(0, 0.3 - p) * 1.5
      ctx.font = `900 46px 'Bebas Neue', Impact, sans-serif`
      ctx.fillStyle = '#f5c542'
      ctx.globalAlpha = Math.min(1, p * 6)
      ctx.save()
      ctx.translate(WORLD_W / 2, WORLD_H / 2 - 20)
      ctx.scale(scale, scale)
      ctx.shadowColor = '#f5c542'
      ctx.shadowBlur = 20
      ctx.fillText(`ROUND ${this.round}`, 0, 0)
      ctx.restore()
    } else {
      const fp = (p - 0.65) / 0.35
      ctx.font = `900 64px 'Bebas Neue', Impact, sans-serif`
      ctx.fillStyle = '#19D184'
      ctx.globalAlpha = 1
      ctx.save()
      ctx.translate(WORLD_W / 2, WORLD_H / 2 - 20)
      ctx.scale(1 + fp * 0.4, 1 + fp * 0.4)
      ctx.globalAlpha = Math.max(0, 1 - fp)
      ctx.shadowColor = '#19D184'
      ctx.shadowBlur = 26
      ctx.fillText('FIGHT!', 0, 0)
      ctx.restore()
    }
    ctx.restore()
  }

  private drawFatalityText() {
    const ctx = this.ctx
    const t = this.fatalityTextT
    const inDur = 380
    let scale = 1
    let alpha = 1
    if (t < inDur) {
      const p = t / inDur
      scale = 2.4 - p * 1.4
      alpha = p
    } else {
      scale = 1
    }
    ctx.save()
    ctx.globalAlpha = Math.min(1, alpha)
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.translate(WORLD_W / 2, WORLD_H / 2 + 10)
    ctx.scale(scale, scale)
    ctx.font = `900 72px 'Bebas Neue', Impact, sans-serif`
    ctx.shadowColor = '#c81f3d'
    ctx.shadowBlur = 30
    ctx.fillStyle = '#e11d3f'
    ctx.fillText('FATALITY', 0, 0)
    ctx.lineWidth = 2
    ctx.strokeStyle = '#3a0008'
    ctx.strokeText('FATALITY', 0, 0)
    ctx.restore()
  }

  private drawHealthBar(f: FighterRuntime, isP1: boolean) {
    const ctx = this.ctx
    const barW = 360
    const barH = 20
    const y = 34
    const x = isP1 ? 16 : WORLD_W - 16 - barW
    ctx.save()
    ctx.fillStyle = 'rgba(0,0,0,0.6)'
    ctx.fillRect(x - 3, y - 3, barW + 6, barH + 6)
    ctx.strokeStyle = f.def.accent
    ctx.lineWidth = 2
    ctx.strokeRect(x - 3, y - 3, barW + 6, barH + 6)

    const hpFrac = f.hp / f.maxHp
    const chipFrac = f.chipHp / f.maxHp

    if (!isP1) {
      ctx.translate(x * 2 + barW, 0)
      ctx.scale(-1, 1)
    }
    ctx.fillStyle = '#1c1c1c'
    ctx.fillRect(x, y, barW, barH)
    ctx.fillStyle = '#f5c542'
    ctx.fillRect(x, y, barW * chipFrac, barH)
    ctx.fillStyle = hpFrac > 0.4 ? '#19D184' : '#e11d3f'
    ctx.fillRect(x, y, barW * hpFrac, barH)
    ctx.restore()

    ctx.save()
    ctx.font = `700 15px system-ui, sans-serif`
    ctx.fillStyle = '#e8e8e8'
    ctx.textAlign = isP1 ? 'left' : 'right'
    ctx.fillText(f.def.name, isP1 ? x : x + barW, y - 8)
    ctx.restore()
  }

  private drawHud() {
    const ctx = this.ctx
    ctx.save()
    ctx.fillStyle = 'rgba(5,5,6,0.85)'
    ctx.fillRect(0, 0, WORLD_W, HUD_H)
    ctx.strokeStyle = 'rgba(25,209,132,0.3)'
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.moveTo(0, HUD_H)
    ctx.lineTo(WORLD_W, HUD_H)
    ctx.stroke()

    this.drawHealthBar(this.fighters[0], true)
    this.drawHealthBar(this.fighters[1], false)

    // round pips
    for (let side = 0; side < 2; side++) {
      const wins = this.roundWins[side]
      for (let i = 0; i < 2; i++) {
        const cx = side === 0 ? 20 + i * 16 : WORLD_W - 20 - i * 16
        ctx.beginPath()
        ctx.arc(cx, 62, 5, 0, Math.PI * 2)
        ctx.fillStyle = i < wins ? '#19D184' : 'rgba(255,255,255,0.15)'
        ctx.fill()
      }
    }

    // timer
    ctx.font = `900 30px 'Bebas Neue', Impact, sans-serif`
    ctx.fillStyle = this.roundTime <= 10 ? '#e11d3f' : '#f5c542'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(String(Math.ceil(this.roundTime)), WORLD_W / 2, 46)
    ctx.restore()
  }
}
