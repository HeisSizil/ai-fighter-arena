import { FighterDef } from '../data/fighters'
import { LoadoutDef } from '../data/loadouts'

export interface CombatWeights {
  aggression: number // 0-1, how often to press forward / attack
  defenseBias: number // 0-1, how often to block/retreat
  evasion: number // 0-1, chance to dash/blink out of danger
  specialPriority: number // 0-1, how eagerly to use special moves
  grappleBias: number // 0-1, preference for close-range control
  comebackThreshold: number // hp fraction below which damage ramps
  comebackMultiplier: number // damage multiplier once below threshold
  counterBias: number // 0-1, chance to hold and punish instead of initiating
}

export interface CompiledStrategy {
  precompileId: string
  archetype: string
  gamePlan: string
  opener: string
  fallback: string
  weights: CombatWeights
  terminalLines: string[]
}

// deterministic string hash -> 32bit int
function hashSeed(str: string): number {
  let h = 2166136261
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

function mulberry32(seed: number) {
  let a = seed
  return function () {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const clamp = (v: number, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, v))

const ARCHETYPE_LABELS: Record<string, string> = {
  aggressive: 'AGGRO-RUSHDOWN',
  defensive: 'TURTLE-PUNISH',
  power: 'HEAVY-BREAKER',
  evasive: 'HIT-AND-FADE',
  comeback: 'DESPERATION-SCALER',
  grappler: 'CLINCH-CONTROL',
}

export function compileStrategy(
  fighter: FighterDef,
  loadouts: LoadoutDef[],
  opponent: FighterDef,
): CompiledStrategy {
  const seed = hashSeed(`${fighter.id}:${loadouts.map((l) => l.id).join(',')}:${opponent.id}`)
  const rng = mulberry32(seed)

  const speedNorm = fighter.speed / 10
  const powerNorm = fighter.power / 10
  const defNorm = fighter.defense / 10

  let aggression = clamp(0.35 + powerNorm * 0.25 + speedNorm * 0.15 + (rng() - 0.5) * 0.1)
  let defenseBias = clamp(0.3 + defNorm * 0.35 + (rng() - 0.5) * 0.1)
  let evasion = clamp(0.2 + speedNorm * 0.35 + (rng() - 0.5) * 0.1)
  let specialPriority = clamp(0.3 + (rng() - 0.5) * 0.15)
  let grappleBias = clamp(0.2 + (rng() - 0.5) * 0.1)
  let comebackThreshold = 0.3
  let comebackMultiplier = 1.15
  let counterBias = clamp(0.25 + defNorm * 0.2 + (rng() - 0.5) * 0.1)

  const archetypeCounts: Record<string, number> = {}
  for (const l of loadouts) {
    archetypeCounts[l.archetype] = (archetypeCounts[l.archetype] ?? 0) + 1
    switch (l.archetype) {
      case 'aggressive':
        aggression = clamp(aggression + 0.22)
        specialPriority = clamp(specialPriority + 0.1)
        break
      case 'defensive':
        defenseBias = clamp(defenseBias + 0.22)
        counterBias = clamp(counterBias + 0.18)
        break
      case 'power':
        specialPriority = clamp(specialPriority + 0.15)
        aggression = clamp(aggression + 0.08)
        break
      case 'evasive':
        evasion = clamp(evasion + 0.28)
        aggression = clamp(aggression - 0.05)
        break
      case 'comeback':
        comebackThreshold = 0.4
        comebackMultiplier = 1.45
        break
      case 'grappler':
        grappleBias = clamp(grappleBias + 0.3)
        aggression = clamp(aggression + 0.05)
        break
    }
  }

  const dominant = Object.entries(archetypeCounts).sort((a, b) => b[1] - a[1])[0]?.[0] ?? 'aggressive'
  const secondaryLoadout = loadouts[1] ?? loadouts[0]
  const primaryLoadout = loadouts[0]

  const archetypeLabel = `${ARCHETYPE_LABELS[dominant]} / ${fighter.name}-CLASS`

  const gamePlan = `Leverage ${fighter.name}'s ${fighter.speed >= 8 ? 'superior speed' : fighter.power >= 9 ? 'overwhelming power' : 'balanced frame'} against ${opponent.name}. Open with ${primaryLoadout.name.toLowerCase()} to establish tempo, transition into ${secondaryLoadout.name.toLowerCase()} once an opening is read, and commit to ${fighter.specialName} when the opponent's guard meter is depleted below 40%.`

  const opener = aggression > 0.55
    ? `Close distance immediately with ${primaryLoadout.name} — deny ${opponent.name} space to set up their own opener.`
    : `Hold neutral, bait ${opponent.name} into overcommitting, then answer with ${primaryLoadout.name}.`

  const fallback = comebackThreshold > 0.35
    ? `If HP drops below 40%, override caution — Overdrive Surge scaling means every exchange favors ${fighter.name} the longer it goes.`
    : `If pressured, disengage using ${evasion > 0.4 ? 'Blink Step' : 'guard resets'} and reset spacing before re-entering.`

  const terminalLines = [
    `> INIT ritual_llm.precompile(0x0802)`,
    `> model: GLM-4.7-FP8  |  runtime: TEE-secured  |  status: SIMULATED`,
    `> loading fighter profile :: ${fighter.name} (${fighter.title})`,
    `> stats — POW ${fighter.power} · SPD ${fighter.speed} · DEF ${fighter.defense}`,
    `> loadout :: [${loadouts.map((l) => l.name).join(', ')}]`,
    `> opponent scouting report :: ${opponent.name} (${opponent.title})`,
    `> reasoning over ${loadouts.length + 3} weighted combat heuristics...`,
    `> archetype resolved :: ${archetypeLabel}`,
    `> compiling fight plan...`,
    `> game_plan: "${gamePlan}"`,
    `> opener: "${opener}"`,
    `> fallback: "${fallback}"`,
    `> signature: 0x${seed.toString(16).padStart(8, '0')}...verified`,
    `> STRATEGY COMPILED — precompile call complete (simulated, 0 gas on testnet)`,
  ]

  return {
    precompileId: '0x0802',
    archetype: archetypeLabel,
    gamePlan,
    opener,
    fallback,
    weights: {
      aggression,
      defenseBias,
      evasion,
      specialPriority,
      grappleBias,
      comebackThreshold,
      comebackMultiplier,
      counterBias,
    },
    terminalLines,
  }
}
