export type LoadoutId =
  | 'phantom_rush'
  | 'mirror_counter'
  | 'seismic_slam'
  | 'blink_step'
  | 'overdrive_surge'
  | 'joint_lock'

export type LoadoutArchetype = 'aggressive' | 'defensive' | 'power' | 'evasive' | 'comeback' | 'grappler'

export interface LoadoutDef {
  id: LoadoutId
  name: string
  archetype: LoadoutArchetype
  description: string
}

export const LOADOUTS: LoadoutDef[] = [
  {
    id: 'phantom_rush',
    name: 'Phantom Rush',
    archetype: 'aggressive',
    description: 'A relentless flurry that closes distance and punishes hesitation.',
  },
  {
    id: 'mirror_counter',
    name: 'Mirror Counter',
    archetype: 'defensive',
    description: 'Reads the opponent’s rhythm and turns their aggression against them.',
  },
  {
    id: 'seismic_slam',
    name: 'Seismic Slam',
    archetype: 'power',
    description: 'A ground-shattering blow built to end exchanges in one strike.',
  },
  {
    id: 'blink_step',
    name: 'Blink Step',
    archetype: 'evasive',
    description: 'Short-range displacement that slips punishment and resets angles.',
  },
  {
    id: 'overdrive_surge',
    name: 'Overdrive Surge',
    archetype: 'comeback',
    description: 'Damage output ramps sharply as the fighter’s health drops.',
  },
  {
    id: 'joint_lock',
    name: 'Joint Lock',
    archetype: 'grappler',
    description: 'Close-quarters control that traps and drains the opponent.',
  },
]

export const getLoadout = (id: LoadoutId) => LOADOUTS.find((l) => l.id === id)!
