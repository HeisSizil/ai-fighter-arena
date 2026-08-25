import { useMemo, useState } from 'react'
import { FIGHTERS, FighterId, getFighter } from './data/fighters'
import { LoadoutId, LOADOUTS, getLoadout } from './data/loadouts'
import { compileStrategy, CompiledStrategy } from './game/strategy'
import CharacterSelect from './components/CharacterSelect'
import LoadoutSelect from './components/LoadoutSelect'
import StrategyTerminal from './components/StrategyTerminal'
import WagerLock from './components/WagerLock'
import FightScreen from './components/FightScreen'
import ResultsPanel from './components/ResultsPanel'
import RitualSection from './components/RitualSection'
import Footer from './components/Footer'
import Header from './components/Header'
import './App.css'

type Phase = 'select' | 'loadout' | 'terminal' | 'wager' | 'fight' | 'results'

function pickOpponent(excludeId: FighterId): { fighterId: FighterId; loadouts: LoadoutId[] } {
  const pool = FIGHTERS.filter((f) => f.id !== excludeId)
  const fighter = pool[Math.floor(Math.random() * pool.length)]
  const shuffled = [...LOADOUTS].sort(() => Math.random() - 0.5)
  return { fighterId: fighter.id, loadouts: [shuffled[0].id, shuffled[1].id] }
}

export default function App() {
  const [phase, setPhase] = useState<Phase>('select')
  const [playerFighterId, setPlayerFighterId] = useState<FighterId | null>(null)
  const [playerLoadouts, setPlayerLoadouts] = useState<LoadoutId[]>([])
  const [opponentFighterId, setOpponentFighterId] = useState<FighterId | null>(null)
  const [opponentLoadouts, setOpponentLoadouts] = useState<LoadoutId[]>([])
  const [playerStrategy, setPlayerStrategy] = useState<CompiledStrategy | null>(null)
  const [opponentStrategy, setOpponentStrategy] = useState<CompiledStrategy | null>(null)
  const [matchWinnerIsPlayer, setMatchWinnerIsPlayer] = useState<boolean | null>(null)

  const playerFighter = playerFighterId ? getFighter(playerFighterId) : null
  const opponentFighter = opponentFighterId ? getFighter(opponentFighterId) : null

  const restart = () => {
    setPhase('select')
    setPlayerFighterId(null)
    setPlayerLoadouts([])
    setOpponentFighterId(null)
    setOpponentLoadouts([])
    setPlayerStrategy(null)
    setOpponentStrategy(null)
    setMatchWinnerIsPlayer(null)
  }

  const content = useMemo(() => {
    switch (phase) {
      case 'select':
        return (
          <CharacterSelect
            selectedId={playerFighterId}
            onSelect={(id) => setPlayerFighterId(id)}
            onConfirm={() => setPhase('loadout')}
          />
        )
      case 'loadout':
        if (!playerFighter) return null
        return (
          <LoadoutSelect
            fighter={playerFighter}
            selected={playerLoadouts}
            onToggle={(id) =>
              setPlayerLoadouts((prev) =>
                prev.includes(id) ? prev.filter((x) => x !== id) : prev.length < 2 ? [...prev, id] : prev,
              )
            }
            onBack={() => setPhase('select')}
            onConfirm={() => {
              const opp = pickOpponent(playerFighter.id)
              setOpponentFighterId(opp.fighterId)
              setOpponentLoadouts(opp.loadouts)
              const oppFighter = getFighter(opp.fighterId)
              const pStrat = compileStrategy(
                playerFighter,
                playerLoadouts.map((id) => getLoadout(id)),
                oppFighter,
              )
              const oStrat = compileStrategy(
                oppFighter,
                opp.loadouts.map((id) => getLoadout(id)),
                playerFighter,
              )
              setPlayerStrategy(pStrat)
              setOpponentStrategy(oStrat)
              setPhase('terminal')
            }}
          />
        )
      case 'terminal':
        if (!playerStrategy || !playerFighter || !opponentFighter) return null
        return (
          <StrategyTerminal
            strategy={playerStrategy}
            fighter={playerFighter}
            opponent={opponentFighter}
            onDone={() => setPhase('wager')}
          />
        )
      case 'wager':
        if (!playerFighter || !opponentFighter) return null
        return (
          <WagerLock
            playerFighter={playerFighter}
            opponentFighter={opponentFighter}
            onStart={() => setPhase('fight')}
          />
        )
      case 'fight':
        if (!playerFighter || !opponentFighter || !playerStrategy || !opponentStrategy) return null
        return (
          <FightScreen
            p1Fighter={playerFighter}
            p1Strategy={playerStrategy}
            p2Fighter={opponentFighter}
            p2Strategy={opponentStrategy}
            onMatchDone={(winnerIdx) => {
              setMatchWinnerIsPlayer(winnerIdx === 0)
              setPhase('results')
            }}
          />
        )
      case 'results':
        if (!playerFighter || !opponentFighter || matchWinnerIsPlayer === null) return null
        return (
          <ResultsPanel
            playerWon={matchWinnerIsPlayer}
            playerFighter={playerFighter}
            opponentFighter={opponentFighter}
            onPlayAgain={restart}
          />
        )
    }
  }, [
    phase,
    playerFighterId,
    playerFighter,
    playerLoadouts,
    opponentFighter,
    playerStrategy,
    opponentStrategy,
    matchWinnerIsPlayer,
  ])

  return (
    <div className="app-root">
      <Header />
      <main className="game-shell">
        <div className="phase-indicator">
          {(['select', 'loadout', 'terminal', 'wager', 'fight', 'results'] as Phase[]).map((p, i) => (
            <span key={p} className={`phase-dot ${phase === p ? 'active' : ''} ${
              (['select', 'loadout', 'terminal', 'wager', 'fight', 'results'] as Phase[]).indexOf(phase) > i
                ? 'done'
                : ''
            }`} />
          ))}
        </div>
        {content}
      </main>
      <RitualSection />
      <Footer />
    </div>
  )
}
