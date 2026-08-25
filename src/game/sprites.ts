import { FighterDef, FighterId } from '../data/fighters'
import { ActionKind } from './types'

const SPRITE_SRC: Record<FighterId, string> = {
  kael: '/kael.jpg',
  brutus: '/brutus.jpg',
  oni: '/oni.jpg',
  nova: '/nova.jpg',
}

interface SpriteEntry {
  img: HTMLImageElement
  loaded: boolean
}

const cache = {} as Record<FighterId, SpriteEntry>
const listeners: Partial<Record<FighterId, Array<() => void>>> = {}

function load(id: FighterId) {
  const img = new Image()
  const entry: SpriteEntry = { img, loaded: false }
  img.onload = () => {
    entry.loaded = true
    listeners[id]?.forEach((cb) => cb())
    listeners[id] = []
  }
  img.src = SPRITE_SRC[id]
  cache[id] = entry
}

;(Object.keys(SPRITE_SRC) as FighterId[]).forEach(load)

export function onSpriteLoad(id: FighterId, cb: () => void) {
  if (cache[id]?.loaded) {
    cb()
    return
  }
  ;(listeners[id] ??= []).push(cb)
}

// Each sheet is a 2x2 grid: idle | attack  /  hurt | special
export type SpriteState = 'idle' | 'attack' | 'hurt' | 'special'

export function getSpriteState(action: ActionKind): SpriteState {
  switch (action) {
    case 'light':
    case 'heavy':
      return 'attack'
    case 'special':
    case 'finisher_perform':
      return 'special'
    case 'hitstun':
    case 'blockstun':
    case 'knockdown':
    case 'defeat':
    case 'finisher_receive':
      return 'hurt'
    default:
      return 'idle'
  }
}

const TARGET_W = 160
const TARGET_H = 200

export interface SpriteDrawOptions {
  hitFlash?: number
  glow?: string
  alpha?: number
  width?: number
  height?: number
}

export function drawFighterSprite(
  ctx: CanvasRenderingContext2D,
  centerX: number,
  groundY: number,
  facing: 1 | -1,
  fighter: FighterDef,
  state: SpriteState,
  opts: SpriteDrawOptions = {},
) {
  const targetW = opts.width ?? TARGET_W
  const targetH = opts.height ?? TARGET_H
  const entry = cache[fighter.id]

  ctx.save()
  ctx.globalAlpha = opts.alpha ?? 1
  ctx.translate(centerX, groundY)
  ctx.scale(facing, 1)

  if (!entry || !entry.loaded || entry.img.naturalWidth === 0) {
    // fallback placeholder while the sheet is still loading
    ctx.fillStyle = fighter.accentDim
    ctx.fillRect(-targetW / 2, -targetH, targetW, targetH)
    ctx.restore()
    return
  }

  const img = entry.img
  const quadW = img.naturalWidth / 2
  const quadH = img.naturalHeight / 2
  let sx = 0
  let sy = 0
  if (state === 'attack') sx = quadW
  else if (state === 'hurt') sy = quadH
  else if (state === 'special') {
    sx = quadW
    sy = quadH
  }

  const scale = Math.min(targetW / quadW, targetH / quadH)
  const dw = quadW * scale
  const dh = quadH * scale

  let filter = ''
  if (opts.hitFlash && opts.hitFlash > 0) {
    const f = Math.min(1, opts.hitFlash)
    filter += `brightness(${1 + f * 1.4}) saturate(${Math.max(0, 1 - f * 0.7)}) `
  }
  if (opts.glow) {
    filter += `drop-shadow(0 0 10px ${opts.glow}) drop-shadow(0 0 22px ${opts.glow}) `
  }
  if (filter) ctx.filter = filter.trim()

  ctx.drawImage(img, sx, sy, quadW, quadH, -dw / 2, -dh, dw, dh)

  if (filter) ctx.filter = 'none'
  ctx.restore()
}
