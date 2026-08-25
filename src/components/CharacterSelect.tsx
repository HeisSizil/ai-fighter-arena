import { FIGHTERS, FighterId } from '../data/fighters'
import FighterPortrait from './FighterPortrait'
import './CharacterSelect.css'

interface Props {
  selectedId: FighterId | null
  onSelect: (id: FighterId) => void
  onConfirm: () => void
}

function StatBar({ label, value }: { label: string; value: number }) {
  return (
    <div className="stat-row">
      <span className="stat-label">{label}</span>
      <div className="stat-track">
        <div className="stat-fill" style={{ width: `${value * 10}%` }} />
      </div>
      <span className="stat-value">{value}</span>
    </div>
  )
}

export default function CharacterSelect({ selectedId, onSelect, onConfirm }: Props) {
  return (
    <div>
      <h2 className="screen-title">CHOOSE YOUR FIGHTER</h2>
      <p className="screen-subtitle">Four warriors. One arena. Pick who fights for you.</p>
      <div className="fighter-grid">
        {FIGHTERS.map((f) => {
          const active = selectedId === f.id
          return (
            <button
              key={f.id}
              className={`fighter-card ${active ? 'active' : ''}`}
              style={{ ['--accent' as string]: f.accent }}
              onClick={() => onSelect(f.id)}
            >
              <FighterPortrait fighter={f} size={140} />
              <h3 className="fighter-name">{f.name}</h3>
              <p className="fighter-title">{f.title}</p>
              <div className="stat-block">
                <StatBar label="POW" value={f.power} />
                <StatBar label="SPD" value={f.speed} />
                <StatBar label="DEF" value={f.defense} />
              </div>
              <p className="fighter-special">
                Special: <strong>{f.specialName}</strong>
              </p>
              <p className="fighter-bio">{f.bio}</p>
            </button>
          )
        })}
      </div>
      <div className="confirm-row">
        <button className="btn" disabled={!selectedId} onClick={onConfirm}>
          Confirm Fighter →
        </button>
      </div>
    </div>
  )
}
