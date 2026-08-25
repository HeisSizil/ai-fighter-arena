import { useEffect, useRef, useState } from 'react'
import { FighterDef } from '../data/fighters'
import { CompiledStrategy } from '../game/strategy'
import { FightEngine, EnginePhase } from '../game/engine'
import { audioEngine } from '../audio/audio'
import './FightScreen.css'

interface Props {
  p1Fighter: FighterDef
  p1Strategy: CompiledStrategy
  p2Fighter: FighterDef
  p2Strategy: CompiledStrategy
  onMatchDone: (winnerIdx: 0 | 1) => void
}

export default function FightScreen({ p1Fighter, p1Strategy, p2Fighter, p2Strategy, onMatchDone }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const engineRef = useRef<FightEngine | null>(null)
  const [commentary, setCommentary] = useState('')
  const [commentaryKey, setCommentaryKey] = useState(0)
  const [phase, setPhase] = useState<EnginePhase>('countdown')
  const [winnerIdx, setWinnerIdx] = useState<0 | 1 | null>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return

    const engine = new FightEngine(canvas, p1Fighter, p1Strategy, p2Fighter, p2Strategy, {
      onCommentary: (line) => {
        setCommentary(line)
        setCommentaryKey((k) => k + 1)
      },
      onPhase: (p, info) => {
        setPhase(p)
        if (info && typeof info.winnerIdx === 'number') setWinnerIdx(info.winnerIdx as 0 | 1)
        if (p === 'fighting') audioEngine.startMusic('battle')
        if (p === 'matchend_wait') audioEngine.startMusic('ominous')
        if (p === 'fatality_done') {
          audioEngine.stopMusic()
          window.setTimeout(() => {
            const w = engine.matchWinnerIdx
            if (w !== null) onMatchDone(w)
          }, 1400)
        }
      },
      onRoundWins: () => {},
    })
    engineRef.current = engine
    engine.start()

    return () => {
      engine.destroy()
      audioEngine.stopMusic()
      engineRef.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const winnerFighter = winnerIdx === 0 ? p1Fighter : winnerIdx === 1 ? p2Fighter : null
  const loserFighter = winnerIdx === 0 ? p2Fighter : winnerIdx === 1 ? p1Fighter : null
  const playerWon = winnerIdx === 0

  return (
    <div className="fight-screen">
      <div className="canvas-wrap">
        <canvas ref={canvasRef} className="fight-canvas" />

        {commentary && (
          <div key={commentaryKey} className="commentary-banner">
            {commentary}
          </div>
        )}

        {phase === 'matchend_wait' && winnerFighter && (
          <div className="finish-him-overlay">
            <p className="fh-winner" style={{ color: winnerFighter.accent }}>
              {winnerFighter.name} STANDS VICTORIOUS
            </p>
            <h2 className="finish-him-text">FINISH HIM</h2>
            <button
              className="btn btn-blood execute-btn"
              onClick={() => engineRef.current?.playFinisher()}
            >
              EXECUTE FINISHER
            </button>
          </div>
        )}

        {phase === 'fatality_done' && winnerFighter && loserFighter && (
          <div className="finish-him-overlay">
            <p className="fh-winner" style={{ color: winnerFighter.accent }}>
              {winnerFighter.name} — {winnerFighter.finisherName}
            </p>
            <p className="fh-sub">{loserFighter.name} has fallen{playerWon ? '' : ' — you were defeated'}.</p>
          </div>
        )}
      </div>
    </div>
  )
}
