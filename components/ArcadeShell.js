'use client'

import { useEffect, useState } from 'react'
import { SpinMasterLogo, GameWordmark, GAME_LOGO_SRC } from './SpinMasterLogo'

const ARCADE_META = {
  crash: { title: 'Aviator', maxWin: '300×', subtitle: 'Live Multiplier Flight · Cash Out Anytime', theme: 'crash' },
  dice: { title: 'Dice', maxWin: '49.5×', subtitle: 'Roll Over / Under · Instant Payouts', theme: 'dice' },
  mines: { title: 'Mines', maxWin: '24×', subtitle: 'Uncover Diamonds · Dodge Hidden Mines', theme: 'mines' },
  limbo: { title: 'Limbo', maxWin: '1000×', subtitle: 'Set Target Multiplier · Sky-High Wins', theme: 'limbo' },
  keno: { title: 'Keno', maxWin: '200×', subtitle: 'Pick Lucky Numbers · Classic Draw', theme: 'keno' },
  flip: { title: 'Coin Flip', maxWin: '2×', subtitle: 'Heads or Tails · Double Instant Win', theme: 'flip' }
}

export const isArcadeFullGame = (key) => Boolean(ARCADE_META[key])

export function ArcadeGameShell({ game, balance, onBack, onWallet, children }) {
  const meta = ARCADE_META[game] || { title: game, maxWin: '100×', subtitle: 'Instant Game', theme: 'crash' }
  const logoSrc = GAME_LOGO_SRC[game]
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
        <div className="slot-splash arcade-slot-splash" role="status" aria-live="polite">
          <div className="slot-splash-backdrop" />
          <div className="slot-splash-content">
            <div className="slot-splash-brand-bare">
              <SpinMasterLogo size="md" centered />
            </div>

            <div className="slot-splash-banner">
              {logoSrc && (
                <img src={logoSrc} alt={meta.title} className="slot-splash-game-logo arcade-splash-big-logo" />
              )}
              <div className="slot-splash-sub">WIN UP TO</div>
              <div className="slot-splash-maxwin">{meta.maxWin}</div>
              <div className="slot-splash-sub">YOUR BET!</div>
              <div className="slot-splash-feature">{meta.subtitle}</div>
            </div>

            <div className="slot-splash-progress-wrap">
              <div className="slot-splash-bar">
                <div className="slot-splash-bar-fill" style={{ width: `${progress}%` }} />
              </div>
              <div className="slot-splash-pct">Loading {Math.round(progress)}%</div>
            </div>
          </div>
        </div>
      ) : (
        <div className="arcade-shell">
          <header className="arcade-topbar">
            <button type="button" className="slot-top-btn" onClick={onBack} aria-label="Back to lobby">
              ← <span>Lobby</span>
            </button>
            <div className="arcade-top-center">
              <GameWordmark gameKey={game} fallbackLabel={meta.title} height={24} />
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
