import { FighterDef } from '../data/fighters'
import { LOADOUTS, LoadoutId } from '../data/loadouts'
import FighterPortrait from './FighterPortrait'
import './LoadoutSelect.css'

interface Props {
  fighter: FighterDef
  selected: LoadoutId[]
  onToggle: (id: LoadoutId) => void
  onBack: () => void
  onConfirm: () => void
}

export default function LoadoutSelect({ fighter, selected, onToggle, onBack, onConfirm }: Props) {
  return (
    <div>
      <h2 className="screen-title">SELECT LOADOUT</h2>
      <p className="screen-subtitle">Pick 2 special moves for {fighter.name} — this shapes the AI's fight plan.</p>

      <div className="loadout-layout">
        <div className="loadout-fighter-panel panel">
          <FighterPortrait fighter={fighter} size={130} />
          <h3 style={{ color: fighter.accent }}>{fighter.name}</h3>
          <p className="loadout-fighter-title">{fighter.title}</p>
          <p className="loadout-selected-count">
            {selected.length} / 2 selected
          </p>
        </div>

        <div className="loadout-grid">
          {LOADOUTS.map((l) => {
            const active = selected.includes(l.id)
            const disabled = !active && selected.length >= 2
            return (
              <button
                key={l.id}
                className={`loadout-card ${active ? 'active' : ''}`}
                disabled={disabled}
                onClick={() => onToggle(l.id)}
                style={{ ['--accent' as string]: fighter.accent }}
              >
                <span className="loadout-archetype">{l.archetype}</span>
                <h4 className="loadout-name">{l.name}</h4>
                <p className="loadout-desc">{l.description}</p>
              </button>
            )
          })}
        </div>
      </div>

      <div className="confirm-row two">
        <button className="btn" onClick={onBack}>
          ← Back
        </button>
        <button className="btn btn-gold" disabled={selected.length !== 2} onClick={onConfirm}>
          Generate Strategy →
        </button>
      </div>
    </div>
  )
}
