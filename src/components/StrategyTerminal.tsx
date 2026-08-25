import { useEffect, useRef, useState } from 'react'
import { FighterDef } from '../data/fighters'
import { CompiledStrategy } from '../game/strategy'
import './StrategyTerminal.css'

interface Props {
  strategy: CompiledStrategy
  fighter: FighterDef
  opponent: FighterDef
  onDone: () => void
}

export default function StrategyTerminal({ strategy, fighter, opponent, onDone }: Props) {
  const [visibleLines, setVisibleLines] = useState<string[]>([])
  const [typingLine, setTypingLine] = useState('')
  const [complete, setComplete] = useState(false)
  const scrollRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    let lineIdx = 0
    let charIdx = 0
    let cancelled = false

    function typeNext() {
      if (cancelled) return
      if (lineIdx >= strategy.terminalLines.length) {
        setComplete(true)
        return
      }
      const line = strategy.terminalLines[lineIdx]
      charIdx++
      setTypingLine(line.slice(0, charIdx))
      if (charIdx >= line.length) {
        setVisibleLines((prev) => [...prev, line])
        setTypingLine('')
        lineIdx++
        charIdx = 0
        window.setTimeout(typeNext, 90)
      } else {
        window.setTimeout(typeNext, 10 + Math.random() * 14)
      }
    }
    const kickoff = window.setTimeout(typeNext, 200)
    return () => {
      cancelled = true
      window.clearTimeout(kickoff)
    }
  }, [strategy])

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight })
  }, [visibleLines, typingLine])

  return (
    <div>
      <h2 className="screen-title">LLM PRECOMPILE {strategy.precompileId}</h2>
      <p className="screen-subtitle">SIMULATED — compiling {fighter.name}'s fight plan on-device</p>

      <div className="terminal panel">
        <div className="terminal-bar">
          <span className="dot red" />
          <span className="dot yellow" />
          <span className="dot green" />
          <span className="terminal-label">ritual_llm_precompile_0x0802.sh — SIMULATED</span>
        </div>
        <div className="terminal-body" ref={scrollRef}>
          {visibleLines.map((l, i) => (
            <div key={i} className="terminal-line">
              {l}
            </div>
          ))}
          {!complete && (
            <div className="terminal-line">
              {typingLine}
              <span className="cursor">▌</span>
            </div>
          )}
        </div>
      </div>

      {complete && (
        <div className="fight-plan panel">
          <h3 className="fight-plan-title">COMPILED FIGHT PLAN</h3>
          <div className="fight-plan-grid">
            <div>
              <span className="fp-label">Archetype</span>
              <p className="fp-value">{strategy.archetype}</p>
            </div>
            <div>
              <span className="fp-label">Game Plan</span>
              <p className="fp-value">{strategy.gamePlan}</p>
            </div>
            <div>
              <span className="fp-label">Opener</span>
              <p className="fp-value">{strategy.opener}</p>
            </div>
            <div>
              <span className="fp-label">Fallback</span>
              <p className="fp-value">{strategy.fallback}</p>
            </div>
          </div>
          <p className="fp-footnote">
            On Ritual mainnet, this call routes through <strong>0x0802</strong> to GLM-4.7-FP8 running inside a TEE —
            the response above is what the real precompile would return, simulated locally for this demo.
          </p>
          <div className="confirm-row">
            <button className="btn btn-gold" onClick={onDone}>
              Lock In Strategy →
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
