import { useState } from 'react'
import { FighterDef } from '../data/fighters'
import FighterPortrait from './FighterPortrait'
import { audioEngine } from '../audio/audio'
import './WagerLock.css'

interface Props {
  playerFighter: FighterDef
  opponentFighter: FighterDef
  onStart: () => void
}

export default function WagerLock({ playerFighter, opponentFighter, onStart }: Props) {
  const [locked, setLocked] = useState(false)

  return (
    <div>
      <h2 className="screen-title">WAGER LOCK</h2>
      <p className="screen-subtitle">A mock RITUAL wager — settled automatically when the match ends.</p>

      <div className="wager-vs panel">
        <div className="wager-side">
          <FighterPortrait fighter={playerFighter} size={110} />
          <strong style={{ color: playerFighter.accent }}>{playerFighter.name}</strong>
          <span className="wager-role">YOU</span>
        </div>
        <div className="wager-mid">
          <span className="vs-text">VS</span>
          <div className={`wager-amount ${locked ? 'locked' : ''}`}>
            <span className="wager-figure">0.5</span>
            <span className="wager-unit">RITUAL</span>
          </div>
          <span className="wager-status">{locked ? 'LOCKED IN ESCROW' : 'PENDING LOCK'}</span>
        </div>
        <div className="wager-side">
          <FighterPortrait fighter={opponentFighter} size={110} facing={-1} />
          <strong style={{ color: opponentFighter.accent }}>{opponentFighter.name}</strong>
          <span className="wager-role">CPU</span>
        </div>
      </div>

      <div className="wager-rules panel">
        <p>Winner takes <strong className="gold">0.95 RITUAL</strong>. Loser forfeits their <strong>0.5 RITUAL</strong> stake.</p>
        <p className="wager-fine-print">
          Settled automatically by smart contract — no admin, no disputes. On Ritual mainnet, this wager is handled by{' '}
          <strong>RitualWallet</strong>.
        </p>
      </div>

      <div className="confirm-row">
        {!locked ? (
          <button
            className="btn btn-gold"
            onClick={() => {
              setLocked(true)
              audioEngine.playCoin()
            }}
          >
            Lock 0.5 RITUAL
          </button>
        ) : (
          <button className="btn btn-blood" onClick={onStart}>
            ENTER THE ARENA →
          </button>
        )}
      </div>
    </div>
  )
}
