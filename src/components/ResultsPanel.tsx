import { FighterDef } from '../data/fighters'
import FighterPortrait from './FighterPortrait'
import './ResultsPanel.css'

interface Props {
  playerWon: boolean
  playerFighter: FighterDef
  opponentFighter: FighterDef
  onPlayAgain: () => void
}

export default function ResultsPanel({ playerWon, playerFighter, opponentFighter, onPlayAgain }: Props) {
  const winner = playerWon ? playerFighter : opponentFighter
  return (
    <div>
      <h2 className="screen-title" style={{ color: playerWon ? 'var(--green)' : 'var(--blood)' }}>
        {playerWon ? 'VICTORY' : 'DEFEAT'}
      </h2>
      <p className="screen-subtitle">
        {winner.name} wins with {winner.finisherName}
      </p>

      <div className="results-panel panel">
        <FighterPortrait fighter={winner} size={130} />
        <div className="payout-grid">
          <div className={`payout-card ${playerWon ? 'win' : 'lose'}`}>
            <span className="payout-label">YOUR PAYOUT</span>
            <span className="payout-figure">{playerWon ? '+0.95' : '-0.5'} RITUAL</span>
          </div>
        </div>
        <p className="settle-note">Settled automatically by smart contract — no admin, no disputes.</p>
        <p className="settle-note dim">On Ritual mainnet, this wager is handled by <strong>RitualWallet</strong>.</p>
        <div className="confirm-row">
          <button className="btn" onClick={onPlayAgain}>
            Play Again ↻
          </button>
        </div>
      </div>
    </div>
  )
}
