import { useEffect, useRef } from 'react'
import { FighterDef } from '../data/fighters'
import { drawFighterSprite, onSpriteLoad } from '../game/sprites'
import './FighterPortrait.css'

interface Props {
  fighter: FighterDef
  size?: number
  facing?: 1 | -1
}

export default function FighterPortrait({ fighter, size = 160, facing = 1 }: Props) {
  const ref = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = ref.current
    if (!canvas) return
    const dpr = Math.min(2, window.devicePixelRatio || 1)
    canvas.width = size * dpr
    canvas.height = size * dpr
    const ctx = canvas.getContext('2d')!
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)

    const draw = () => {
      ctx.clearRect(0, 0, size, size)
      const grad = ctx.createRadialGradient(size / 2, size * 0.6, 4, size / 2, size * 0.6, size * 0.7)
      grad.addColorStop(0, `${fighter.accentDim}33`)
      grad.addColorStop(1, 'rgba(0,0,0,0)')
      ctx.fillStyle = grad
      ctx.fillRect(0, 0, size, size)
      drawFighterSprite(ctx, size / 2, size * 0.94, facing, fighter, 'idle', {
        width: size * 0.92,
        height: size * 1.5,
      })
    }
    draw()
    onSpriteLoad(fighter.id, draw)
  }, [fighter, size, facing])

  return <canvas ref={ref} className="fighter-portrait" style={{ width: size, height: size }} />
}
