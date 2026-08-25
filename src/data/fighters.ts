export type FighterId = 'kael' | 'brutus' | 'nova' | 'oni'

export interface FighterDef {
  id: FighterId
  name: string
  title: string
  power: number
  speed: number
  defense: number
  specialName: string
  finisherName: string
  accent: string
  accentDim: string
  skin: string
  outfit: string
  outfitDark: string
  hair: string
  build: 'lean' | 'massive' | 'athletic' | 'brutal'
  bio: string
}

export const FIGHTERS: FighterDef[] = [
  {
    id: 'kael',
    name: 'KAEL',
    title: 'Shadow Assassin',
    power: 6,
    speed: 9,
    defense: 5,
    specialName: 'Phantom Blade Rush',
    finisherName: 'SOUL SEVER',
    accent: '#8b5cf6',
    accentDim: '#4c2f8f',
    skin: '#c99a6f',
    outfit: '#2a1f3d',
    outfitDark: '#150f22',
    hair: '#0d0d10',
    build: 'lean',
    bio: 'A wraith of the northern dark temples. Strikes fast, vanishes faster.',
  },
  {
    id: 'brutus',
    name: 'BRUTUS',
    title: 'Iron Colossus',
    power: 10,
    speed: 3,
    defense: 8,
    specialName: 'Seismic Gorilla Slam',
    finisherName: 'SPINE COLLAPSE',
    accent: '#f97316',
    accentDim: '#7c3a0e',
    skin: '#8a6f5c',
    outfit: '#3a3028',
    outfitDark: '#1c1712',
    hair: '#3d3128',
    build: 'massive',
    bio: 'A siege-breaker forged in the iron pits. Every hit ends a fight.',
  },
  {
    id: 'nova',
    name: 'NOVA',
    title: 'Storm Empress',
    power: 7,
    speed: 8,
    defense: 5,
    specialName: 'Tempest Lightning Coil',
    finisherName: "THUNDER GOD'S VERDICT",
    accent: '#38bdf8',
    accentDim: '#1a5a80',
    skin: '#e0b28a',
    outfit: '#0f2a3d',
    outfitDark: '#081722',
    hair: '#e8e8f0',
    build: 'athletic',
    bio: 'Sovereign of the sky temples. The storm answers when she calls.',
  },
  {
    id: 'oni',
    name: 'ONI',
    title: 'Crimson Berserker',
    power: 9,
    speed: 6,
    defense: 4,
    specialName: 'Hellfire Demon Uppercut',
    finisherName: 'DEMON HARVEST',
    accent: '#ef4444',
    accentDim: '#7a1f1f',
    skin: '#b23b3b',
    outfit: '#241010',
    outfitDark: '#120808',
    hair: '#0a0a0a',
    build: 'brutal',
    bio: 'A cursed mask fused to flesh. Rage given a body and a blade.',
  },
]

export const getFighter = (id: FighterId) => FIGHTERS.find((f) => f.id === id)!
