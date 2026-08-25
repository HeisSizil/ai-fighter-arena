import { useState } from 'react'
import { audioEngine } from '../audio/audio'
import './Header.css'

export default function Header() {
  const [muted, setMuted] = useState(false)

  return (
    <header className="app-header">
      <div className="app-header-inner">
        <div className="brand">
          <span className="brand-mark">⛊</span>
          <div>
            <h1 className="brand-title">AI FIGHTER ARENA</h1>
            <p className="brand-tagline">Autonomous combat, provably fair — built for Ritual</p>
          </div>
        </div>
        <button
          className="mute-btn"
          aria-label={muted ? 'Unmute' : 'Mute'}
          onClick={() => {
            const next = !muted
            setMuted(next)
            audioEngine.setMuted(next)
          }}
        >
          {muted ? '🔇' : '🔊'}
        </button>
      </div>
    </header>
  )
}
