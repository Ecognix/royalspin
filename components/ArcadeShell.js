'use client'

import { useEffect, useState } from 'react'
import { SpinMasterLogo, GameWordmark } from './SpinMasterLogo'

const ARCADE_META = {
  crash: { title: 'Aviator Crash', subtitle: 'Multiplier Flight · Cash Out Before Crash', theme: 'crash', art: '/games/aviator.png' },
  dice: { title: 'Dice', subtitle: 'Roll Over / Under · Instant Payouts', theme: 'dice', art: '/games/dice.png' },
  mines: { title: 'Mines', subtitle: 'Uncover Gems · Avoid Hidden Mines', theme: 'mines', art: '/games/mines.png' },
  limbo: { title: 'Limbo', subtitle: 'Pick Target Multiplier · Up To 1000×', theme: 'limbo', art: '/games/limbo.png' },
  keno: { title: 'Keno', subtitle: 'Pick Lucky Numbers · Classic Draw', theme: 'keno', art: '/games/keno.png' },
  flip: { title: 'Coin Flip', subtitle: 'Heads or Tails · Double Instant Win', theme: 'flip', art: '/games/flip.png' }
}

export const isArcadeFullGame = (key) => Boolean(ARCADE_META[key])

export function ArcadeGameShell({ game, balance, onBack, onWallet, children }) {
  const meta = ARCADE_META[game] || { title: game, subtitle: 'Instant Game', theme: 'crash', art: '' }
  const [progress, setProgress] = useState(0)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    setProgress(0)
    setReady(false)
    const start = Date.now()
    const duration = 950
    const iv = setInterval(() => {
      const pct = Math.min(100, ((Date.now() - start) / duration) * 100)
      setProgress(pct)
      if (pct >= 100) {
        clearInterval(iv)
        setTimeout(() => setReady(true), 120)
      }
    }, 28)
    return () => clearInterval(iv)
  }, [game])

  return (
    <div className={`arcade-fullscreen theme-${meta.theme}`}>
      <div className="arcade-ambient-bg" aria-hidden="true" />

      {!ready ? (
        <div className="arcade-splash" role="status" aria-live="polite">
          <div className="slot-splash-brand-bare">
            <SpinMasterLogo size="sm" centered />
          </div>
          <div className="arcade-splash-card">
            {meta.art && <img src={meta.art} alt={meta.title} className="arcade-splash-art" />}
            <div className="arcade-splash-wordmark">
              <GameWordmark gameKey={game} fallbackLabel={meta.title} height={28} />
            </div>
            <p className="arcade-splash-sub">{meta.subtitle}</p>
          </div>
          <div className="slot-splash-progress-wrap arcade-progress-wrap">
            <div className="slot-splash-bar">
              <div className="slot-splash-bar-fill" style={{ width: `${progress}%` }} />
            </div>
            <div className="slot-splash-pct">Loading {Math.round(progress)}%</div>
          </div>
        </div>
      ) : (
        <div className="arcade-shell">
          <header className="arcade-topbar">
            <button type="button" className="slot-top-btn" onClick={onBack} aria-label="Back to lobby">
              ← <span>Lobby</span>
            </button>
            <div className="arcade-top-center">
              <GameWordmark gameKey={game} fallbackLabel={meta.title} height={22} />
            </div>
            <button type="button" className="arcade-top-wallet" onClick={onWallet}>
              <span className="arcade-coin">₹</span>
              <b>{balance}</b>
            </button>
          </header>
          <div className="arcade-body">
            {children}
          </div>
        </div>
      )}
    </div>
  )
}
