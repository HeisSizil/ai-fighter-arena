import { Particle } from './types'

export function spawnBlood(list: Particle[], x: number, y: number, n = 10, color = '#c81f3d', scale = 1) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2
    const spd = (60 + Math.random() * 180) * scale
    list.push({
      x,
      y,
      vx: Math.cos(a) * spd,
      vy: Math.sin(a) * spd - 60 * scale,
      life: 0,
      maxLife: 0.4 + Math.random() * 0.5,
      size: (2 + Math.random() * 4) * scale,
      color,
      kind: 'blood',
      gravity: 480,
    })
  }
}

// Bigger, chunkier gore pieces for heavy/special/fatality hits
export function spawnGore(list: Particle[], x: number, y: number, n = 10, color = '#6d0d1a') {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2
    const spd = 90 + Math.random() * 220
    list.push({
      x,
      y,
      vx: Math.cos(a) * spd,
      vy: Math.sin(a) * spd - 120,
      life: 0,
      maxLife: 0.6 + Math.random() * 0.6,
      size: 5 + Math.random() * 9,
      color,
      kind: 'chunk',
      gravity: 520,
      rot: Math.random() * Math.PI * 2,
      rotSpeed: (Math.random() - 0.5) * 14,
    })
  }
}

export function spawnSpark(list: Particle[], x: number, y: number, n = 8, color = '#ffe08a') {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2
    const spd = 100 + Math.random() * 220
    list.push({
      x,
      y,
      vx: Math.cos(a) * spd,
      vy: Math.sin(a) * spd,
      life: 0,
      maxLife: 0.15 + Math.random() * 0.2,
      size: 1.5 + Math.random() * 2.5,
      color,
      kind: 'spark',
      gravity: 0,
    })
  }
}

export function spawnDust(list: Particle[], x: number, y: number, n = 6, color = '#8a7a5c') {
  for (let i = 0; i < n; i++) {
    const a = Math.PI + Math.random() * Math.PI
    const spd = 20 + Math.random() * 60
    list.push({
      x,
      y,
      vx: Math.cos(a) * spd,
      vy: Math.sin(a) * spd * 0.3 - 10,
      life: 0,
      maxLife: 0.5 + Math.random() * 0.4,
      size: 6 + Math.random() * 10,
      color,
      kind: 'dust',
      gravity: 40,
    })
  }
}

export function spawnFire(list: Particle[], x: number, y: number, n = 10, color = '#ff7a1a') {
  for (let i = 0; i < n; i++) {
    const a = -Math.PI / 2 + (Math.random() - 0.5) * 1.6
    const spd = 60 + Math.random() * 160
    list.push({
      x,
      y,
      vx: Math.cos(a) * spd,
      vy: Math.sin(a) * spd,
      life: 0,
      maxLife: 0.25 + Math.random() * 0.35,
      size: 3 + Math.random() * 6,
      color,
      kind: 'fire',
      gravity: -40,
    })
  }
}

export function spawnLightning(list: Particle[], x: number, y: number, n = 6, color = '#7fe0ff') {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2
    const spd = 80 + Math.random() * 200
    list.push({
      x,
      y,
      vx: Math.cos(a) * spd,
      vy: Math.sin(a) * spd,
      life: 0,
      maxLife: 0.12 + Math.random() * 0.18,
      size: 1 + Math.random() * 2,
      color,
      kind: 'lightning',
      gravity: 0,
      rot: Math.random() * Math.PI * 2,
    })
  }
}

export function spawnShockwave(list: Particle[], x: number, y: number, color = '#ff9a3c') {
  list.push({ x, y, vx: 0, vy: 0, life: 0, maxLife: 0.5, size: 4, color, kind: 'shock', gravity: 0 })
}

export function updateParticles(
  list: Particle[],
  dt: number,
  groundY?: number,
  onLand?: (p: Particle) => void,
) {
  for (let i = list.length - 1; i >= 0; i--) {
    const p = list[i]
    p.life += dt
    if (p.life >= p.maxLife) {
      list.splice(i, 1)
      continue
    }
    p.x += p.vx * dt
    p.y += p.vy * dt
    if (p.gravity) p.vy += p.gravity * dt
    p.vx *= 0.98
    if (p.rotSpeed) p.rot = (p.rot ?? 0) + p.rotSpeed * dt

    // blood/gore sticks to the floor once it lands, leaving a permanent stain
    if (groundY !== undefined && (p.kind === 'blood' || p.kind === 'chunk') && p.y >= groundY) {
      p.y = groundY
      onLand?.(p)
      list.splice(i, 1)
    }
  }
}

export function drawParticles(ctx: CanvasRenderingContext2D, list: Particle[]) {
  for (const p of list) {
    const tNorm = p.life / p.maxLife
    const alpha = 1 - tNorm
    ctx.save()
    ctx.globalAlpha = Math.max(0, alpha)
    if (p.kind === 'shock') {
      const r = tNorm * 90
      ctx.strokeStyle = p.color
      ctx.lineWidth = Math.max(1, 6 * (1 - tNorm))
      ctx.beginPath()
      ctx.ellipse(p.x, p.y, r, r * 0.35, 0, 0, Math.PI * 2)
      ctx.stroke()
    } else if (p.kind === 'lightning') {
      ctx.strokeStyle = p.color
      ctx.lineWidth = 1.6
      ctx.beginPath()
      const rot = p.rot ?? 0
      ctx.moveTo(p.x, p.y)
      ctx.lineTo(p.x + Math.cos(rot) * p.size * 4, p.y + Math.sin(rot) * p.size * 4)
      ctx.stroke()
    } else if (p.kind === 'dust') {
      ctx.fillStyle = p.color
      ctx.beginPath()
      ctx.ellipse(p.x, p.y, p.size * (0.6 + tNorm), p.size * 0.5 * (0.6 + tNorm), 0, 0, Math.PI * 2)
      ctx.fill()
    } else if (p.kind === 'chunk') {
      ctx.translate(p.x, p.y)
      ctx.rotate(p.rot ?? 0)
      ctx.fillStyle = p.color
      const s = p.size
      ctx.beginPath()
      ctx.moveTo(-s, -s * 0.6)
      ctx.lineTo(s * 0.8, -s)
      ctx.lineTo(s, s * 0.5)
      ctx.lineTo(-s * 0.4, s)
      ctx.closePath()
      ctx.fill()
    } else {
      ctx.fillStyle = p.color
      ctx.beginPath()
      ctx.arc(p.x, p.y, p.size * (1 - tNorm * 0.4), 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.restore()
  }
}
