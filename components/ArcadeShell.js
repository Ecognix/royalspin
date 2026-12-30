'use client'

import { useEffect, useState } from 'react'
import { SpinMasterLogo, GameWordmark, GAME_LOGO_SRC } from './SpinMasterLogo'
import { DemoModeDisclosure } from './DemoModeDisclosure'
import { playArcadeSfx, preloadArcadeSfx } from './SlotArt'

const ARCADE_META = {
  crash: {
    title: 'Aviator',
    maxWin: '300×',
    subtitle: 'Live Multiplier Flight · Cash Out Anytime',
    theme: 'crash',
    rules: [
      'Place your bet during the countdown before the plane takes off.',
      'Watch the multiplier climb from 1.00× upward in real time.',
      'Tap Cash Out before the plane flies away to lock in Bet × Multiplier.',
      'If the plane crashes before you cash out, the bet is lost.'
    ]
  },
  dice: {
    title: 'Dice',
    maxWin: '49.5×',
    subtitle: 'Roll Over / Under · Instant Payouts',
    theme: 'dice',
    rules: [
      'Choose Roll Over or Roll Under and slide the target number (2–98).',
      'Lower win chance gives a higher payout multiplier (up to 49.5×).',
      'Tap Roll to generate a random result between 0.00 and 100.00.',
      'Land in the green zone to win instantly!'
    ]
  },
  mines: {
    title: 'Mines',
    maxWin: '24×',
    subtitle: 'Uncover Diamonds · Dodge Hidden Mines',
    theme: 'mines',
    rules: [
      'Select how many hidden mines to place on the 5×5 grid.',
      'Tap tiles to uncover diamonds — each safe gem boosts your multiplier.',
      'Cash out anytime to collect your accumulated winnings.',
      'Hitting a mine ends the round and loses the stake.'
    ]
  },
  limbo: {
    title: 'Limbo',
    maxWin: '1000×',
    subtitle: 'Set Target Multiplier · Sky-High Wins',
    theme: 'limbo',
    rules: [
      'Enter your target multiplier (for example 2.00× or 10.00×).',
      'Tap Bet to launch — if the rolled multiplier is equal or higher, you win!',
      'Payout equals your Bet × Target Multiplier.',
      'Higher targets pay more with lower hit frequency.'
    ]
  },
  keno: {
    title: 'Keno',
    maxWin: '200×',
    subtitle: 'Pick Lucky Numbers · Classic Draw',
    theme: 'keno',
    rules: [
      'Select your lucky numbers from the Keno board (or use Quick Pick).',
      'Tap Bet to draw winning balls randomly.',
      'More matched numbers increase your payout multiplier.',
      'Clear your selection anytime to pick a new combination.'
    ]
  },
  flip: {
    title: 'Coin Flip',
    maxWin: '2×',
    subtitle: 'Heads or Tails · Double Instant Win',
    theme: 'flip',
    rules: [
      'Pick Heads or Tails before tossing the golden coin.',
      'Tap Flip to watch the coin spin in mid-air.',
      'Match the winning side to receive an instant ~2× payout.'
    ]
  },
  color: {
    title: 'WIN GO',
    maxWin: '8.8×',
    subtitle: '30s · 1m · 3m Color & Number Draw',
    theme: 'mines',
    rules: [
      'Select a round timer: 30 sec, 1 min, or 3 min.',
      'Bet on Color (Green/Red 1.96×, Violet 4.4×), Size (Big/Small 1.96×), or Exact Number (8.8×).',
      'Betting locks during the final 5 seconds of each period.',
      'Results settle automatically when the timer reaches 00:00.'
    ]
  }
}

export const isArcadeFullGame = (key) => Boolean(ARCADE_META[key])

export function ArcadeGameShell({ game, balance, onBack, onWallet, children }) {
  const meta = ARCADE_META[game] || { title: game, maxWin: '100×', subtitle: 'Instant Game', theme: 'crash' }
  const logoSrc = GAME_LOGO_SRC[game]
  const [progress, setProgress] = useState(0)
  const [ready, setReady] = useState(false)
  const [soundOn, setSoundOn] = useState(true)
  const [infoOpen, setInfoOpen] = useState(false)

  useEffect(() => {
    preloadArcadeSfx(game)
  }, [game])

  useEffect(() => {
    const onNotif = (e) => {
      if (!soundOn) return
      const type = e?.detail?.type
      if (type === 'win' || type === 'loss') playArcadeSfx(game, type, true)
    }
    const onClick = (e) => {
      if (!soundOn) return
      const btn = e.target?.closest?.('button')
      if (btn && !btn.disabled) playArcadeSfx(game, 'tick', true)
    }
    window.addEventListener('rs-notify', onNotif)
    document.addEventListener('pointerdown', onClick, { passive: true })
    return () => {
      window.removeEventListener('rs-notify', onNotif)
      document.removeEventListener('pointerdown', onClick)
    }
  }, [game, soundOn])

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
            <div className="arcade-top-right">
              <button type="button" className="slot-top-icon" onClick={() => setSoundOn(s => !s)} aria-label="Toggle sound">
                {soundOn ? '🔊' : '🔇'}
              </button>
              <button type="button" className="slot-top-icon" onClick={() => setInfoOpen(true)} aria-label="Game rules">
                i
              </button>
              <button type="button" className="arcade-top-wallet" onClick={onWallet}>
                <span className="arcade-coin">₹</span>
                <b>{balance}</b>
              </button>
            </div>
          </header>
          <div className="arcade-body">
            {children}
          </div>
          {infoOpen && (
            <div className="slot-modal-overlay" onClick={() => setInfoOpen(false)}>
              <div className="slot-modal" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-label={`${meta.title} rules`}>
                <div className="slot-modal-head">
                  <h3>{meta.title} — How to Play</h3>
                  <button type="button" onClick={() => setInfoOpen(false)} aria-label="Close">×</button>
                </div>
                <div className="slot-modal-body">
                  <DemoModeDisclosure />
                  <div className="slot-rules-box">
                    <b>Game Instructions &amp; Rules</b>
                    <ul>
                      {(meta.rules || []).map((line, i) => <li key={i}>{line}</li>)}
                    </ul>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
