'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { f, notify, pay, toast, user } from '../lib/supabase-db'
import { E } from '../lib/fair'
import { applySlotProfitCap } from '../lib/demo-outcomes'
import { placeDemoBet } from './Games'
import {
  FG_MULT_EXTRA,
  FG_MULT_STANDARD,
  FG_SYMBOLS,
  FRUIT_BET_BOXES,
  FRUIT_BOARD,
  MC_BOOST_MULTS,
  MC_SYMBOLS,
  SA_MULTIPLIERS_BASE,
  SA_MULTIPLIERS_FREE,
  SA_SYMBOLS,
  S777_SYMBOLS,
  SLOT_META,
  evaluateFortuneGems,
  evaluateFruitBoardSpin,
  evaluateMoneyComing,
  evaluateStrike777,
  getFruitBoardCoords,
  makeFortuneGemsSpin,
  makeFruitBoardTarget,
  makeMoneyComingSpin,
  makeStrike777Spin,
  makeSuperAceSpin
} from '../lib/slot-games.mjs'
import {
  FortuneGemSymbol,
  FruitArcadeIcon,
  MoneyComingSymbol,
  Strike777Symbol,
  SuperAceCard,
  playSlotSfx,
  preloadSlotSfx
} from './SlotArt'
import { SpinMasterLogo } from './SpinMasterLogo'

const randItem = (arr) => arr[Math.floor(Math.random() * arr.length)]

// =========================================================================
// Splash Loading Screen (SpinMaster 123 Logo + Original Game Wordmark Logo)
// =========================================================================
function SlotSplashLoader({ meta, progress }) {
  return (
    <div className={`slot-splash theme-${meta.theme}`} role="status" aria-live="polite">
      <div className="slot-splash-backdrop" />
      <div className="slot-splash-content">
        <div className="slot-splash-brand-bare">
          <SpinMasterLogo size="md" centered />
        </div>

        <div className="slot-splash-banner">
          {meta.logo && (
            <img src={meta.logo} alt={meta.title} className="slot-splash-game-logo" />
          )}
          <div className="slot-splash-sub">WIN UP TO</div>
          <div className="slot-splash-maxwin">{meta.maxWinLabel}</div>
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
  )
}

// =========================================================================
// Win Banner Overlay
// =========================================================================
function BigWinOverlay({ win, bet, onClose }) {
  const [displayWin, setDisplayWin] = useState(0)

  useEffect(() => {
    if (!win || win <= 0) return
    const start = Date.now()
    const duration = 1800
    const iv = setInterval(() => {
      const p = Math.min(1, (Date.now() - start) / duration)
      const eased = 1 - Math.pow(1 - p, 3)
      setDisplayWin(Number((win * eased).toFixed(2)))
      if (p >= 1) clearInterval(iv)
    }, 30)
    return () => clearInterval(iv)
  }, [win])

  if (!win || win <= 0) return null
  const mult = bet > 0 ? win / bet : 0
  const tier = mult >= 25 ? 'JACKPOT!' : mult >= 10 ? 'MEGA WIN' : 'BIG WIN'

  return (
    <div className="slot-bigwin-backdrop" onClick={onClose} role="dialog" aria-modal="true" aria-label={tier}>
      <div className="slot-bigwin-rays" aria-hidden="true" />
      <div className="slot-bigwin-confetti" aria-hidden="true">
        {Array.from({ length: 14 }, (_, i) => (
          <span key={i} className="slot-coin-particle" style={{ '--i': i }} />
        ))}
      </div>
      <div className={`slot-bigwin-card ${mult >= 10 ? 'is-mega' : ''}`} onClick={(e) => e.stopPropagation()}>
        <span className="slot-bigwin-crown" aria-hidden="true">♛</span>
        <span className="slot-bigwin-tier">{tier}</span>
        <strong className="slot-bigwin-amount">₹{f(displayWin)}</strong>
        <div className="slot-bigwin-mult-card">
          <span>BET MULTIPLIER</span>
          <strong>{f(mult)}×</strong>
        </div>
        <button type="button" className="slot-bigwin-skip" onClick={onClose}>Skip ×</button>
      </div>
    </div>
  )
}

// =========================================================================
// Small Win Popup (centered compact golden hit banner for wins < 5× bet)
// =========================================================================
function SmallWinPopup({ win, bet }) {
  if (!win || win <= 0) return null
  const mult = bet > 0 ? win / bet : 0
  return (
    <div className="slot-smallwin-overlay" aria-live="polite">
      <div className="slot-smallwin-pill">
        <span className="slot-smallwin-label">WIN</span>
        <strong className="slot-smallwin-amt">₹{f(win)}</strong>
        <small>{f(mult)}×</small>
      </div>
    </div>
  )
}

// =========================================================================
// Slot Settings Modal (Gear Button in Bottom Dock)
// =========================================================================
function SlotSettingsModal({ meta, sound, onToggleSound, stopOnBigWin, onToggleStopOnBigWin, onTestSound, onOpenRules, onClose }) {
  return (
    <div className="slot-modal-overlay" onClick={onClose}>
      <div className="slot-modal slot-settings-modal" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-label="Slot settings">
        <div className="slot-modal-head">
          <h3>{meta.title} — Settings</h3>
          <button type="button" onClick={onClose} aria-label="Close">×</button>
        </div>
        <div className="slot-modal-body slot-settings-list">
          <div className="slot-setting-row">
            <div><b>Sound Effects</b><small>Spin, reel stop, and win chimes</small></div>
            <button type="button" className={`slot-toggle-btn${sound ? ' is-on' : ''}`} onClick={onToggleSound}>
              {sound ? 'ON' : 'OFF'}
            </button>
          </div>
          <div className="slot-setting-row">
            <div><b>Stop Auto on Big Win</b><small>Pause auto-spin on wins ≥ 5× bet</small></div>
            <button type="button" className={`slot-toggle-btn${stopOnBigWin ? ' is-on' : ''}`} onClick={onToggleStopOnBigWin}>
              {stopOnBigWin ? 'ON' : 'OFF'}
            </button>
          </div>
          <div className="slot-setting-row">
            <div><b>Test Audio</b><small>Verify sound volume on your device</small></div>
            <button type="button" className="slot-setting-action" onClick={onTestSound}>
              ▶ Play
            </button>
          </div>
          <button type="button" className="slot-settings-rules-btn" onClick={() => { onClose(); onOpenRules() }}>
            ⓘ View Game Rules &amp; Paytable
          </button>
        </div>
      </div>
    </div>
  )
}

// =========================================================================
// Paytable / Rules Info Modal
// =========================================================================
function SlotInfoModal({ gameKey, meta, onClose }) {
  return (
    <div className="slot-modal-overlay" onClick={onClose}>
      <div className="slot-modal" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-label={`${meta.title} rules and paytable`}>
        <div className="slot-modal-head">
          <h3>{meta.title} — Rules &amp; Paytable</h3>
          <button type="button" onClick={onClose} aria-label="Close">×</button>
        </div>
        <div className="slot-modal-body">
          {gameKey === 'fortune_gems' && (
            <>
              <div className="slot-rules-box">
                <b>How to Play &amp; Rules</b>
                <ul>
                  <li>3×3 main jewel grid with <b>5 fixed paylines</b> (3 horizontal + 2 diagonals).</li>
                  <li>The <b>4th Win Multiplier Reel</b> multiplies every winning line by <b>1× to 25×</b>.</li>
                  <li><b>Garuda Wild</b> substitutes for all jewel &amp; letter symbols to complete winning lines.</li>
                  <li>Toggle <b>EX Extra Bets</b> (+50% stake) to remove <b>1×</b> and boost high multipliers.</li>
                </ul>
              </div>
              <div className="slot-modal-grid">
                {FG_SYMBOLS.map(s => (
                  <div key={s.id} className="slot-modal-item">
                    <div className="slot-modal-icon"><FortuneGemSymbol id={s.id} /></div>
                    <b>{s.label}</b>
                    <span>{s.pay}×</span>
                  </div>
                ))}
              </div>
            </>
          )}
          {gameKey === 'super_ace' && (
            <>
              <div className="slot-rules-box">
                <b>How to Play &amp; Rules</b>
                <ul>
                  <li><b>1,024 Ways to Win</b> on a 5×4 playing card grid — match 3+ cards left-to-right on adjacent reels.</li>
                  <li>Winning cards clear and trigger <b>cascading tumbles</b> with combo multipliers <b>×1 → ×2 → ×3 → ×5 → ×10</b>.</li>
                  <li><b>Gold cards</b> transform into <b>Wild Joker</b> when cleared in a winning combination!</li>
                  <li>Use <b>Buy Bonus</b> to trigger a boosted multiplier ladder (<b>×2 → ×20</b>).</li>
                </ul>
              </div>
              <div className="slot-modal-grid">
                {SA_SYMBOLS.filter(s => s.pays && Object.keys(s.pays).length).map(s => (
                  <div key={s.id} className="slot-modal-item">
                    <div className="slot-modal-card-svg"><SuperAceCard id={s.id} /></div>
                    <b>{s.label}</b>
                    <span>3: {s.pays[3]}× · 5: {s.pays[5]}×</span>
                  </div>
                ))}
              </div>
            </>
          )}
          {gameKey === 'fruit_mania' && (
            <>
              <div className="slot-rules-box">
                <b>How to Play &amp; Rules</b>
                <ul>
                  <li>Tap one of the <b>8 symbol bet boxes</b> below to bet on a single fruit. Selecting another symbol replaces your previous selection.</li>
                  <li>Press <b>START</b> to chase the <b>24-tile marquee track</b> around the board.</li>
                  <li>If the light stops on a symbol you bet on, you win <b>Chip × Multiplier</b>.</li>
                  <li>Landing on a <b>×2 bonus tile</b> doubles that symbol&apos;s payout multiplier!</li>
                </ul>
              </div>
              <div className="slot-modal-grid">
                {FRUIT_BET_BOXES.map(b => (
                  <div key={b.id} className="slot-modal-item">
                    <div className="slot-modal-icon"><FruitArcadeIcon id={b.id} size={34} /></div>
                    <b>{b.label}</b>
                    <span>{b.mult}×</span>
                  </div>
                ))}
              </div>
            </>
          )}
          {gameKey === 'strike_777' && (
            <>
              <div className="slot-rules-box">
                <b>How to Play &amp; Rules</b>
                <ul>
                  <li>5×3 brushed-chrome slot with <b>10 fixed paylines</b> paying left-to-right.</li>
                  <li>Match <b>3, 4, or 5 identical symbols</b> starting from the leftmost reel.</li>
                  <li><b>Crown Wild</b> substitutes for all symbols and pays <b>77×</b> for 5 of a kind.</li>
                  <li>Use <b>Auto Spin</b> (10–100) or <b>Turbo</b> lightning mode for faster spins.</li>
                </ul>
              </div>
              <div className="slot-modal-grid">
                {S777_SYMBOLS.map(s => (
                  <div key={s.id} className="slot-modal-item">
                    <div className="slot-modal-icon"><Strike777Symbol id={s.id} /></div>
                    <b>{s.label}</b>
                    <span>{s.pays[5]}× max</span>
                  </div>
                ))}
              </div>
            </>
          )}
          {gameKey === 'money_coming' && (
            <>
              <div className="slot-rules-box">
                <b>How to Play &amp; Rules</b>
                <ul>
                  <li>5×3 cash slot with <b>20 fixed paylines</b> paying left-to-right (3, 4, or 5 matching symbols).</li>
                  <li><b>Wild Star</b> substitutes for every symbol and pays <b>100×</b> for 5 of a kind.</li>
                  <li><b>Free Respin Fever:</b> Land 2+ <b>Wild Star</b> or <b>Cash Roll</b> symbols to trigger an instant bonus respin!</li>
                  <li>Jackpot tiers: <b>MINI 15×</b> · <b>MAJOR 40×</b> · <b>GRAND 100×</b>.</li>
                </ul>
              </div>
              <div className="slot-modal-grid">
                {MC_SYMBOLS.map(s => (
                  <div key={s.id} className="slot-modal-item">
                    <div className="slot-modal-icon"><MoneyComingSymbol id={s.id} /></div>
                    <b>{s.label}</b>
                    <span>{s.pays[5]}× max</span>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  )
}

// =========================================================================
// Shared Market Control Bar — ZERO OVERLAP: WIN cleanly left-aligned!
// =========================================================================
function MarketControlBar({
  balance,
  win,
  bet,
  displayBet,
  betOptions,
  onBetChange,
  spinning,
  onSpin,
  autoLeft,
  onStartAuto,
  onStopAuto,
  turbo,
  onToggleTurbo,
  onOpenInfo,
  variant = 'gold'
}) {
  const [betOpen, setBetOpen] = useState(false)
  const [autoOpen, setAutoOpen] = useState(false)

  return (
    <div className={`slot-dock variant-${variant}`}>
      {betOpen && (
        <div className="slot-popover" role="dialog" aria-label="Select bet">
          <div className="slot-popover-title">Select Bet (₹)</div>
          <div className="slot-popover-grid">
            {betOptions.map(v => (
              <button
                key={v}
                type="button"
                className={Number(bet) === v ? 'is-active' : ''}
                onClick={() => { onBetChange(v); setBetOpen(false) }}
              >
                ₹{v}
              </button>
            ))}
          </div>
        </div>
      )}
      {autoOpen && (
        <div className="slot-popover slot-popover-right" role="dialog" aria-label="Auto spin">
          <div className="slot-popover-title">Auto Spins</div>
          <div className="slot-popover-grid">
            {[10, 25, 50, 100].map(count => (
              <button
                key={count}
                type="button"
                onClick={() => { onStartAuto(count); setAutoOpen(false) }}
              >
                {count}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Clean single-line status bar ABOVE the controls (zero overlap with SPIN!) */}
      <div className="slot-status-line">
        <div className="slot-win-left">
          <span className="slot-win-label">WIN</span>
          <strong className={`slot-win-val${win > 0 ? ' is-lit' : ''}`}>₹{f(win || 0)}</strong>
        </div>
        <div className="slot-bal-right">
          <span className="slot-win-label">BAL</span>
          <strong>₹{f(balance || 0)}</strong>
        </div>
      </div>

      <div className="slot-dock-buttons">
        <button type="button" className="slot-dock-icon" onClick={onOpenInfo} aria-label="Slot settings" title="Settings">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2"><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.09A1.65 1.65 0 0 0 10 3.09V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51h.09a1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.09a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" /></svg>
        </button>

        <button
          type="button"
          className="slot-dock-bet"
          onClick={() => { setAutoOpen(false); setBetOpen(v => !v) }}
          disabled={spinning}
        >
          <span className="slot-coin-dot">₹</span>
          <div><small>Bet</small><b>₹{f(displayBet ?? bet)}</b></div>
        </button>

        <button
          type="button"
          className={`slot-spin-orb${spinning ? ' is-spinning' : ''}`}
          onClick={autoLeft > 0 ? onStopAuto : onSpin}
          disabled={spinning && autoLeft <= 0}
          aria-label="Spin"
        >
          <span>{autoLeft > 0 ? autoLeft : 'SPIN'}</span>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round"><path d="M21 12a9 9 0 1 1-3-6.7L21 8" /><path d="M21 3v5h-5" /></svg>
        </button>

        <button
          type="button"
          className={`slot-dock-icon${autoLeft > 0 ? ' is-active' : ''}`}
          onClick={() => {
            if (autoLeft > 0) onStopAuto()
            else { setBetOpen(false); setAutoOpen(v => !v) }
          }}
          aria-label="Auto spin"
          title="Auto Spin"
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2"><path d="M17 1l4 4-4 4" /><path d="M3 11V9a4 4 0 0 1 4-4h14" /><path d="M7 23l-4-4 4-4" /><path d="M21 13v2a4 4 0 0 1-4 4H3" /></svg>
        </button>

        <button
          type="button"
          className={`slot-dock-icon${turbo ? ' is-turbo' : ''}`}
          onClick={onToggleTurbo}
          aria-label="Turbo mode"
          title="Turbo"
        >
          <svg viewBox="0 0 24 24" fill="currentColor"><path d="M13 2L3 14h7l-1 8 10-12h-7l1-8z" /></svg>
        </button>
      </div>
    </div>
  )
}

// =========================================================================
// 1. FORTUNE GEMS 3 (Staggered Vertical Reel Strips + Multiplier Reel)
// =========================================================================
function FortuneGemsGame({ meta, sound, onOpenInfo, onWinBanner }) {
  const [bet, setBet] = useState(meta.defaultBet)
  const [extraBet, setExtraBet] = useState(false)
  const [grid, setGrid] = useState(() => [
    ['garuda', 'ruby', 'sapphire'],
    ['emerald', 'amethyst', 'ruby'],
    ['a_gold', 'k_gold', 'q_gold']
  ])
  const [multStrip, setMultStrip] = useState([10, 15, 5])
  const [multDrum, setMultDrum] = useState(() => Array.from({ length: 12 }, () => randItem(FG_MULT_STANDARD)))
  const [rollingCols, setRollingCols] = useState([false, false, false, false])
  const [landedCols, setLandedCols] = useState([false, false, false, false])
  const [spinning, setSpinning] = useState(false)
  const [turbo, setTurbo] = useState(false)
  const [autoLeft, setAutoLeft] = useState(0)
  const [winAmount, setWinAmount] = useState(0)
  const [winCells, setWinCells] = useState(new Set())
  const timersRef = useRef([])
  const ivRefs = useRef([])

  const totalStake = Number((extraBet ? bet * meta.extraBetFactor : bet).toFixed(2))
  const curUser = user()

  useEffect(() => () => {
    ivRefs.current.forEach(clearInterval)
    timersRef.current.forEach(clearTimeout)
  }, [])

  const spin = useCallback(() => {
    if (spinning) return
    if (!user()) return toast('Please login first')
    const placed = placeDemoBet('fortune_gems', totalStake)
    if (!placed) { setAutoLeft(0); return }
    const { amount, outcome } = placed
    const next = makeFortuneGemsSpin(outcome.won, extraBet)
    const rawScored = evaluateFortuneGems(next.grid, next.reelMult, amount, extraBet, E('fortune_gems'))
    const cappedPayout = applySlotProfitCap(amount, rawScored.payout, curUser?.balance)
    const scored = { ...rawScored, payout: cappedPayout, won: cappedPayout > 0 }

    setSpinning(true)
    setWinAmount(0)
    setWinCells(new Set())
    setLandedCols([false, false, false, false])
    setRollingCols([true, true, true, true])
    playSlotSfx('spin', sound, meta.key)

    const allIds = FG_SYMBOLS.map(s => s.id)
    const multPool = extraBet ? FG_MULT_EXTRA : FG_MULT_STANDARD
    ivRefs.current.forEach(clearInterval)
    timersRef.current.forEach(clearTimeout)
    timersRef.current = []

    // Left 3×3 columns settle first; right multiplier drum rolls slower & stops with dramatic delay!
    const stops = turbo ? [240, 360, 480, 1080] : [480, 720, 960, 2050]

    for (let c = 0; c < 3; c++) {
      ivRefs.current[c] = setInterval(() => {
        setGrid(prev => prev.map(row => row.map((v, colIdx) => (colIdx === c ? randItem(allIds) : v))))
      }, 65)
      timersRef.current.push(setTimeout(() => {
        clearInterval(ivRefs.current[c])
        setGrid(prev => prev.map((row, r) => row.map((v, colIdx) => (colIdx === c ? next.grid[r][c] : v))))
        setRollingCols(prev => prev.map((v, i) => (i === c ? false : v)))
        setLandedCols(prev => prev.map((v, i) => (i === c ? true : v)))
        playSlotSfx('stop', sound, meta.key)
      }, stops[c]))
    }

    // 4th Multiplier Reel: continuous Vegas-style vertical drum strip, slower dramatic stop
    setMultDrum(Array.from({ length: 12 }, () => randItem(multPool)))
    timersRef.current.push(setTimeout(() => {
      setMultStrip(next.multStrip)
      setRollingCols([false, false, false, false])
      setLandedCols([false, false, false, true])
      setSpinning(false)
      playSlotSfx('stop', sound, meta.key)
      if (scored.won) {
        setWinCells(new Set(scored.lines.flatMap(l => l.cells)))
        setWinAmount(scored.payout)
        playSlotSfx(scored.payout >= amount * 10 ? 'bigwin' : 'win', sound, meta.key)
        onWinBanner(scored.payout, amount)
      }
      setAutoLeft(prev => (prev > 0 ? prev - 1 : 0))
    }, stops[3]))

    pay('fortune_gems', amount, scored.payout, undefined, {
      slot_title: meta.title,
      slot_multiplier: scored.multiplier,
      slot_reel_mult: scored.reelMult,
      extra_bet: extraBet
    })
  }, [spinning, totalStake, extraBet, sound, turbo, meta.title, onWinBanner])

  useEffect(() => {
    if (autoLeft > 0 && !spinning) {
      const t = setTimeout(spin, turbo ? 280 : 680)
      return () => clearTimeout(t)
    }
  }, [autoLeft, spinning, spin, turbo])

  return (
    <div className="fg-stage">
      <div className="fg-temple-hero">
        <div className="fg-temple-glow" />
        <div className="fg-temple-art" aria-hidden="true" />
        <div className="fg-ex-row">
          <button
            type="button"
            className={`fg-ex-toggle${extraBet ? ' is-on' : ''}`}
            onClick={() => setExtraBet(v => !v)}
            disabled={spinning}
          >
            <span className="fg-ex-badge">EX</span>
            <span>Extra Bets</span>
            <b className="fg-ex-pill">{extraBet ? 'ON' : 'OFF'}</b>
          </button>
          <span className="fg-ex-hint">{extraBet ? '1× removed · High multipliers boosted' : 'Tap EX to boost multiplier reel'}</span>
        </div>
      </div>

      <div className="fg-machine">
        <div className="fg-machine-topbar">
          <div className="fg-logo-plate">
            <img src={meta.logo} alt={meta.title} className="slot-header-logo-img" />
          </div>
          <div className="fg-mult-header">WIN<br />MULTIPLIER</div>
        </div>

        <div className="fg-reels-wrap">
          <div className="fg-main-cols">
            {[0, 1, 2].map(c => (
              <div
                key={c}
                className={`fg-col-strip${rollingCols[c] ? ' is-rolling' : ''}${landedCols[c] ? ' is-landed' : ''}`}
              >
                {[0, 1, 2].map(r => (
                  <div key={`${r}:${c}`} className={`fg-cell${winCells.has(`${r}:${c}`) ? ' is-win' : ''}`}>
                    <FortuneGemSymbol id={grid[r][c]} />
                  </div>
                ))}
              </div>
            ))}
          </div>

          <div className={`fg-mult-viewport${landedCols[3] ? ' is-landed' : ''}`}>
            {rollingCols[3] ? (
              <div className="fg-mult-drum-track">
                {multDrum.map((m, idx) => (
                  <div key={idx} className="fg-mult-drum-tile">
                    <strong>{m}×</strong>
                  </div>
                ))}
              </div>
            ) : (
              <div className="fg-mult-reel-static">
                {multStrip.map((m, idx) => (
                  <div key={idx} className={`fg-mult-tile${idx === 1 ? ' is-center' : ''}`}>
                    {idx === 1 && extraBet && <span className="fg-mult-ex">EX</span>}
                    <strong>{m}×</strong>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      <MarketControlBar
        balance={curUser?.balance || 0}
        win={winAmount}
        bet={bet}
        displayBet={totalStake}
        betOptions={meta.betOptions}
        onBetChange={setBet}
        spinning={spinning}
        onSpin={spin}
        autoLeft={autoLeft}
        onStartAuto={setAutoLeft}
        onStopAuto={() => setAutoLeft(0)}
        turbo={turbo}
        onToggleTurbo={() => setTurbo(v => !v)}
        onOpenInfo={onOpenInfo}
        variant="gold"
      />
    </div>
  )
}

// =========================================================================
// 2. SUPER ACE DELUXE (5×4 Staggered Reel Scroll + Cascades + Wild Jokers)
// =========================================================================
function SuperAceGame({ meta, sound, onOpenInfo, onWinBanner }) {
  const [bet, setBet] = useState(meta.defaultBet)
  const [grid, setGrid] = useState(() => [
    [{ id: 'ace' }, { id: 'king' }, { id: 'queen', gold: true }, { id: 'jack' }, { id: 'spade' }],
    [{ id: 'ace' }, { id: 'king', gold: true }, { id: 'queen' }, { id: 'jack' }, { id: 'heart' }],
    [{ id: 'ace' }, { id: 'king' }, { id: 'queen' }, { id: 'jack', gold: true }, { id: 'diamond' }],
    [{ id: 'ace' }, { id: 'king' }, { id: 'queen' }, { id: 'jack' }, { id: 'club' }]
  ])
  const [rollingRows, setRollingRows] = useState([false, false, false, false])
  const [landedRows, setLandedRows] = useState([false, false, false, false])
  const [rowDirs, setRowDirs] = useState(['ltr', 'rtl', 'ltr', 'rtl'])
  const [rowStrips, setRowStrips] = useState(() => {
    const ids = SA_SYMBOLS.map(s => s.id)
    return Array.from({ length: 4 }, () => {
      const half = Array.from({ length: 6 }, () => ({ id: randItem(ids), gold: Math.random() < 0.2 }))
      return [...half, ...half]
    })
  })
  const [activeLadderIdx, setActiveLadderIdx] = useState(0)
  const [freeSpinsLeft, setFreeSpinsLeft] = useState(0)
  const [spinning, setSpinning] = useState(false)
  const [turbo, setTurbo] = useState(false)
  const [autoLeft, setAutoLeft] = useState(0)
  const [winAmount, setWinAmount] = useState(0)
  const [winCells, setWinCells] = useState(new Set())
  const [comboText, setComboText] = useState('')
  const timersRef = useRef([])
  const ivRefs = useRef([])

  const curUser = user()
  const isFree = freeSpinsLeft > 0
  const ladder = isFree ? SA_MULTIPLIERS_FREE : SA_MULTIPLIERS_BASE

  useEffect(() => () => {
    ivRefs.current.forEach(clearInterval)
    timersRef.current.forEach(clearTimeout)
  }, [])

  const runSpin = useCallback((buyBonus = false) => {
    if (spinning) return
    if (!user()) return toast('Please login first')
    const stake = buyBonus ? bet * meta.buyBonusFactor : bet
    const placed = placeDemoBet('super_ace', stake)
    if (!placed) { setAutoLeft(0); return }
    const { amount, outcome } = placed
    const rawResult = makeSuperAceSpin(outcome.won, amount, isFree || buyBonus, E('super_ace'))
    const cappedPayout = applySlotProfitCap(amount, rawResult.payout, curUser?.balance)
    const result = { ...rawResult, payout: cappedPayout, won: cappedPayout > 0 }

    const poolIds = SA_SYMBOLS.map(s => s.id)
    // Build seamless 12-card horizontal drum strips (2x6 identical halves) per row
    setRowStrips(Array.from({ length: 4 }, () => {
      const half = Array.from({ length: 6 }, () => ({ id: randItem(poolIds), gold: Math.random() < 0.2 }))
      return [...half, ...half]
    }))

    setSpinning(true)
    setWinAmount(0)
    setWinCells(new Set())
    setActiveLadderIdx(0)
    setComboText(buyBonus ? 'BONUS!' : '')
    setRowDirs(Array.from({ length: 4 }, () => (Math.random() < 0.5 ? 'ltr' : 'rtl')))
    setLandedRows([false, false, false, false])
    setRollingRows([true, true, true, true])
    playSlotSfx('spin', sound, meta.key)

    ivRefs.current.forEach(clearInterval)
    timersRef.current.forEach(clearTimeout)
    timersRef.current = []

    // Vegas-paced staggered horizontal row stops (smooth glide-in)
    const stops = turbo ? [300, 440, 580, 720] : [620, 900, 1180, 1460]
    const firstGrid = result.steps[0].grid

    for (let r = 0; r < 4; r++) {
      timersRef.current.push(setTimeout(() => {
        setGrid(prev => prev.map((row, rowIdx) => (rowIdx === r ? firstGrid[r] : row)))
        setRollingRows(prev => prev.map((v, i) => (i === r ? false : v)))
        setLandedRows(prev => prev.map((v, i) => (i === r ? true : v)))
        playSlotSfx('stop', sound, meta.key)
      }, stops[r]))
    }

    pay('super_ace', amount, result.payout, undefined, {
      slot_title: meta.title,
      slot_cascades: result.steps.length,
      slot_multiplier: result.totalMultiplier,
      buy_bonus: buyBonus
    })

    // Start cascades right after Row 4 settles
    const cascadeStart = stops[3] + (turbo ? 160 : 280)
    const stepDur = turbo ? 360 : 720
    let runningWin = 0

    result.steps.forEach((step, idx) => {
      timersRef.current.push(setTimeout(() => {
        setGrid(step.grid)
        setActiveLadderIdx(Math.min(idx, ladder.length - 1))
        if (step.winningCells.length > 0) {
          setWinCells(new Set(step.winningCells))
          runningWin += amount * step.stepWinMult * E('super_ace')
          setWinAmount(Number(runningWin.toFixed(2)))
          setComboText(`COMBO ×${step.comboMult}`)
          playSlotSfx('cascade', sound, meta.key)
        } else {
          setWinCells(new Set())
        }

        if (idx === result.steps.length - 1) {
          timersRef.current.push(setTimeout(() => {
            setSpinning(false)
            setWinAmount(result.payout)
            setWinCells(new Set())
            if (result.won) {
              playSlotSfx(result.payout >= amount * 10 ? 'bigwin' : 'win', sound, meta.key)
              onWinBanner(result.payout, amount)
            }
            if (freeSpinsLeft > 0) setFreeSpinsLeft(n => Math.max(0, n - 1))
            setAutoLeft(prev => (prev > 0 ? prev - 1 : 0))
          }, turbo ? 200 : 420))
        }
      }, cascadeStart + idx * stepDur))
    })
  }, [spinning, bet, meta.buyBonusFactor, meta.title, isFree, sound, turbo, ladder.length, freeSpinsLeft, onWinBanner])

  useEffect(() => {
    if (autoLeft > 0 && !spinning) {
      const t = setTimeout(() => runSpin(false), turbo ? 260 : 620)
      return () => clearTimeout(t)
    }
  }, [autoLeft, spinning, runSpin, turbo])

  return (
    <div className="sa-stage">
      <div className="sa-header">
        {comboText && <span className="sa-combo-badge sa-combo-left">{comboText}</span>}
        <div className="sa-title-wrap">
          <img src={meta.logo} alt={meta.title} className="slot-header-logo-img sa-logo-img" />
        </div>
        <button
          type="button"
          className="sa-buy-bonus"
          onClick={() => runSpin(true)}
          disabled={spinning}
        >
          <small>BUY</small>
          <b>BONUS</b>
          <span>₹{f(bet * meta.buyBonusFactor)}</span>
        </button>
      </div>

      <div className="sa-mult-bar">
        {ladder.map((m, idx) => (
          <span key={m} className={`sa-mult-chip${idx === activeLadderIdx ? ' is-active' : ''}`}>×{m}</span>
        ))}
        <span className="sa-scatter-note">★ 1024 WAYS</span>
      </div>

      <div className="sa-info-ribbon">
        <span>GOLD CARDS →</span>
        <b className="sa-mini-wild red">WILD</b>
        <b className="sa-mini-wild blue">WILD</b>
      </div>

      <div className="sa-reels-rows">
        {[0, 1, 2, 3].map(r => {
          const isRowRolling = rollingRows[r]
          const dir = rowDirs[r] || (r % 2 === 0 ? 'ltr' : 'rtl')
          return (
            <div key={r} className={`sa-row-viewport${landedRows[r] ? ` is-landed dir-${dir}` : ''}`}>
              {isRowRolling ? (
                <div
                  className={`sa-hdrum-track dir-${dir}`}
                  style={{ animationDuration: `${turbo ? 0.38 + r * 0.05 : 0.72 + r * 0.08}s` }}
                >
                  {rowStrips[r].map((sym, idx) => (
                    <div key={idx} className="sa-hdrum-cell">
                      <SuperAceCard id={sym.id} gold={sym.gold} />
                    </div>
                  ))}
                </div>
              ) : (
                <div className="sa-row-static">
                  {[0, 1, 2, 3, 4].map(c => {
                    const cell = grid[r][c]
                    const hit = winCells.has(`${r}:${c}`)
                    return (
                      <div key={`${r}:${c}`} className={`sa-cell${hit ? ' is-win' : ''}`}>
                        <SuperAceCard id={cell.id} gold={cell.gold} />
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
          )
        })}
      </div>

      <MarketControlBar
        balance={curUser?.balance || 0}
        win={winAmount}
        bet={bet}
        betOptions={meta.betOptions}
        onBetChange={setBet}
        spinning={spinning}
        onSpin={() => runSpin(false)}
        autoLeft={autoLeft}
        onStartAuto={setAutoLeft}
        onStopAuto={() => setAutoLeft(0)}
        turbo={turbo}
        onToggleTurbo={() => setTurbo(v => !v)}
        onOpenInfo={onOpenInfo}
        variant="gold"
      />
    </div>
  )
}

// =========================================================================
// 3. FRUIT SLOT 2 (24-Tile Perimeter Marquee Chase)
// =========================================================================
function FruitManiaGame({ meta, sound, onOpenInfo, onWinBanner }) {
  const [chip, setChip] = useState(meta.defaultBet)
  const [bets, setBets] = useState({})
  const [activeTile, setActiveTile] = useState(0)
  const [spinning, setSpinning] = useState(false)
  const [autoRunning, setAutoRunning] = useState(false)
  const [lastWin, setLastWin] = useState(0)
  const [lastHitSymbol, setLastHitSymbol] = useState(null)
  const stepRef = useRef(null)

  const curUser = user()
  const totalBet = useMemo(() => Object.values(bets).reduce((s, v) => s + Number(v || 0), 0), [bets])

  useEffect(() => () => clearTimeout(stepRef.current), [])

  const placeChip = (id) => {
    if (spinning) return
    setBets(prev => ({ [id]: Number(prev[id] || 0) + Number(chip) }))
    playSlotSfx('tick', sound, meta.key)
  }

  const clearBets = () => {
    if (spinning) return
    setBets({})
    setAutoRunning(false)
    setLastWin(0)
  }

  const spin = useCallback(() => {
    if (spinning) return
    if (!user()) return toast('Please login first')
    if (totalBet <= 0) return toast('Tap any symbol box below to place a bet!')
    const placed = placeDemoBet('fruit_mania', totalBet)
    if (!placed) { setAutoRunning(false); return }
    const { amount, outcome } = placed
    let targetIdx = makeFruitBoardTarget(outcome.won, bets)
    let rawScored = evaluateFruitBoardSpin(targetIdx, bets, E('fruit_mania'))
    const cappedPayout = applySlotProfitCap(amount, rawScored.payout, curUser?.balance)
    if (cappedPayout <= 0 && rawScored.payout > 0) {
      targetIdx = makeFruitBoardTarget(false, bets)
      rawScored = evaluateFruitBoardSpin(targetIdx, bets, E('fruit_mania'))
    } else if (cappedPayout > 0 && rawScored.payout <= 0) {
      targetIdx = makeFruitBoardTarget(true, bets)
      rawScored = evaluateFruitBoardSpin(targetIdx, bets, E('fruit_mania'))
    }
    const scored = { ...rawScored, payout: cappedPayout, won: cappedPayout > 0 }

    setSpinning(true)
    setLastWin(0)
    setLastHitSymbol(null)
    playSlotSfx('spin', sound, meta.key)

    pay('fruit_mania', amount, scored.payout, undefined, {
      slot_title: meta.title,
      slot_symbol: scored.winningSymbol,
      slot_multiplier: scored.multiplier
    })

    const laps = 2
    const totalSteps = laps * 24 + ((targetIdx - activeTile + 24) % 24)
    let step = 0
    const advance = () => {
      step++
      setActiveTile(prev => (prev + 1) % 24)
      playSlotSfx('tick', sound, meta.key)
      if (step >= totalSteps) {
        setSpinning(false)
        setLastWin(scored.payout)
        setLastHitSymbol(scored.winningSymbol)
        if (scored.won) {
          playSlotSfx(scored.payout >= amount * 10 ? 'bigwin' : 'win', sound, meta.key)
          onWinBanner(scored.payout, amount)
        }
        return
      }
      const remain = totalSteps - step
      let delay = 44
      if (step < 6) delay = 105 - step * 10
      else if (remain < 10) delay = 62 + (10 - remain) * 28
      stepRef.current = setTimeout(advance, delay)
    }
    stepRef.current = setTimeout(advance, 60)
  }, [spinning, totalBet, bets, activeTile, sound, meta.title, onWinBanner])

  useEffect(() => {
    if (autoRunning && !spinning && totalBet > 0) {
      const t = setTimeout(spin, 900)
      return () => clearTimeout(t)
    }
  }, [autoRunning, spinning, totalBet, spin])

  const placedTiles = useMemo(() => FRUIT_BOARD.map((tile, idx) => {
    const [row, col] = getFruitBoardCoords(idx)
    return { ...tile, idx, row: row + 1, col: col + 1 }
  }), [])

  return (
    <div className="fm-stage">
      <div className="fm-top-bar">
        <div className="fm-led-box">
          <small>BALANCE</small>
          <b>₹{f(curUser?.balance || 0)}</b>
        </div>
        <div className="fm-led-box is-win">
          <small>WIN</small>
          <b>₹{f(lastWin)}</b>
        </div>
        <button type="button" className="fm-info-btn" onClick={onOpenInfo} aria-label="Paytable">☰</button>
      </div>

      <div className="fm-board">
        {placedTiles.map(tile => (
          <div
            key={tile.idx}
            className={`fm-tile${activeTile === tile.idx ? ' is-lit' : ''}`}
            style={{ gridRow: tile.row, gridColumn: tile.col, background: tile.bg }}
          >
            <FruitArcadeIcon id={tile.id} size={28} />
            {tile.bonus && <span className="fm-tile-badge">{tile.bonus}</span>}
          </div>
        ))}

        <div className="fm-center">
          <img src={meta.logo} alt={meta.title} className="fm-center-logo" />
          <div className="fm-chip-row">
            <span>Bet</span>
            <button type="button" onClick={() => setChip(c => Math.max(1, c === 10 ? 5 : c === 5 ? 2 : c === 2 ? 1 : c - 10))} disabled={spinning}>−</button>
            <b>₹{chip}</b>
            <button type="button" onClick={() => setChip(c => Math.min(500, c < 5 ? c + 1 : c === 5 ? 10 : c + 10))} disabled={spinning}>+</button>
          </div>
          <div className="fm-total-bet">
            <span>Total Bet</span>
            <b>₹{f(totalBet)}</b>
          </div>
        </div>
      </div>

      <div className="fm-actions">
        <button type="button" className="fm-btn is-clear" onClick={clearBets} disabled={spinning}>CLEAR</button>
        <button type="button" className={`fm-btn is-auto${autoRunning ? ' is-on' : ''}`} onClick={() => setAutoRunning(v => !v)}>
          {autoRunning ? 'STOP AUTO' : 'AUTO START'}
        </button>
        <button type="button" className="fm-btn is-start" onClick={spin} disabled={spinning}>
          {spinning ? 'SPINNING…' : 'START'}
        </button>
      </div>

      <div className="fm-bet-grid">
        {FRUIT_BET_BOXES.map(box => {
          const staked = Number(bets[box.id] || 0)
          const isHit = lastHitSymbol === box.id
          return (
            <button
              key={box.id}
              type="button"
              className={`fm-bet-box${staked > 0 ? ' has-bet' : ''}${isHit ? ' is-hit' : ''}`}
              aria-pressed={staked > 0}
              onClick={() => placeChip(box.id)}
              disabled={spinning}
            >
              <div className="fm-bet-top">
                <span className="fm-bet-mult">{box.mult}×</span>
                <FruitArcadeIcon id={box.id} size={26} />
              </div>
              <div className="fm-bet-stake">₹{staked}</div>
            </button>
          )
        })}
      </div>
    </div>
  )
}

// =========================================================================
// 4. VEGAS VEGAS / 777 STRIKE (5×3 Emerald Chrome + Staggered Reels)
// =========================================================================
function Strike777Game({ meta, sound, onOpenInfo, onWinBanner }) {
  const [bet, setBet] = useState(meta.defaultBet)
  const [grid, setGrid] = useState(() => [
    ['queen', 'blue7', 'green77', 'jack', 'ace'],
    ['green77', 'king', 'green77', 'jack', 'blue7'],
    ['green77', 'king', 'king', 'cherry', 'blue7']
  ])
  const [rollingCols, setRollingCols] = useState([false, false, false, false, false])
  const [landedCols, setLandedCols] = useState([false, false, false, false, false])
  const [drumStrips, setDrumStrips] = useState(() => {
    const ids = S777_SYMBOLS.map(s => s.id)
    return Array.from({ length: 5 }, () => Array.from({ length: 12 }, () => randItem(ids)))
  })
  const [spinning, setSpinning] = useState(false)
  const [turbo, setTurbo] = useState(false)
  const [autoLeft, setAutoLeft] = useState(0)
  const [winAmount, setWinAmount] = useState(0)
  const [winCells, setWinCells] = useState(new Set())
  const timersRef = useRef([])

  const curUser = user()

  useEffect(() => () => {
    timersRef.current.forEach(clearTimeout)
  }, [])

  const spin = useCallback(() => {
    if (spinning) return
    if (!user()) return toast('Please login first')
    const placed = placeDemoBet('strike_777', bet)
    if (!placed) { setAutoLeft(0); return }
    const { amount, outcome } = placed
    const finalGrid = makeStrike777Spin(outcome.won)
    const rawScored = evaluateStrike777(finalGrid, amount, E('strike_777'))
    const cappedPayout = applySlotProfitCap(amount, rawScored.payout, curUser?.balance)
    const scored = { ...rawScored, payout: cappedPayout, won: cappedPayout > 0 }

    const ids = S777_SYMBOLS.map(s => s.id)
    // Pre-build a smooth 12-symbol vertical strip per column ending cleanly on finalGrid
    setDrumStrips(Array.from({ length: 5 }, () =>
      Array.from({ length: 12 }, () => randItem(ids))
    ))

    setSpinning(true)
    setWinAmount(0)
    setWinCells(new Set())
    setLandedCols([false, false, false, false, false])
    setRollingCols([true, true, true, true, true])
    playSlotSfx('spin', sound, meta.key)

    timersRef.current.forEach(clearTimeout)
    timersRef.current = []

    // Separate stop time per vertical column (left -> right)
    const stops = turbo ? [280, 420, 560, 700, 840] : [580, 840, 1100, 1360, 1640]
    for (let c = 0; c < 5; c++) {
      timersRef.current.push(setTimeout(() => {
        setGrid(prev => prev.map((row, r) => row.map((v, colIdx) => (colIdx === c ? finalGrid[r][c] : v))))
        setRollingCols(prev => prev.map((v, i) => (i === c ? false : v)))
        setLandedCols(prev => prev.map((v, i) => (i === c ? true : v)))
        playSlotSfx('stop', sound, meta.key)
        if (c === 4) {
          setSpinning(false)
          if (scored.won) {
            setWinCells(new Set(scored.lines.flatMap(l => l.cells)))
            setWinAmount(scored.payout)
            playSlotSfx(scored.payout >= amount * 10 ? 'bigwin' : 'win', sound, meta.key)
            onWinBanner(scored.payout, amount)
          }
          setAutoLeft(prev => (prev > 0 ? prev - 1 : 0))
        }
      }, stops[c]))
    }

    pay('strike_777', amount, scored.payout, undefined, {
      slot_title: meta.title,
      slot_lines: scored.lines.length,
      slot_multiplier: scored.multiplier
    })
  }, [spinning, bet, sound, turbo, meta.title, onWinBanner])

  useEffect(() => {
    if (autoLeft > 0 && !spinning) {
      const t = setTimeout(spin, turbo ? 260 : 620)
      return () => clearTimeout(t)
    }
  }, [autoLeft, spinning, spin, turbo])

  return (
    <div className="s777-stage">
      <div className="s777-top-paytable">
        <div className="s777-brand-emblem">
          <img src={meta.logo} alt={meta.title} className="slot-header-logo-img" />
        </div>
        <div className="s777-pay-grid">
          {S777_SYMBOLS.map(sym => (
            <div key={sym.id} className="s777-pay-item">
              <div className="s777-pay-icon"><Strike777Symbol id={sym.id} /></div>
              <div className="s777-pay-nums">
                {sym.pays[5] && <span>×{sym.pays[5]}</span>}
                {sym.pays[4] && <span>×{sym.pays[4]}</span>}
                {sym.pays[3] && <span>×{sym.pays[3]}</span>}
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="s777-reels">
        {Array.from({ length: 5 }, (_, c) => (
          <div className={`s777-col-viewport${landedCols[c] ? ' is-landed' : ''}`} key={c}>
            {rollingCols[c] ? (
              <div className="s777-drum-track" style={{ animationDuration: `${0.38 + c * 0.04}s` }}>
                {drumStrips[c].map((symId, idx) => (
                  <div key={idx} className="s777-drum-cell">
                    <Strike777Symbol id={symId} />
                  </div>
                ))}
              </div>
            ) : (
              <div className="s777-col-static">
                {[0, 1, 2].map(r => (
                  <div key={`${r}:${c}`} className={`s777-cell${winCells.has(`${r}:${c}`) ? ' is-win' : ''}`}>
                    <Strike777Symbol id={grid[r][c]} />
                  </div>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>

      <MarketControlBar
        balance={curUser?.balance || 0}
        win={winAmount}
        bet={bet}
        betOptions={meta.betOptions}
        onBetChange={setBet}
        spinning={spinning}
        onSpin={spin}
        autoLeft={autoLeft}
        onStartAuto={setAutoLeft}
        onStopAuto={() => setAutoLeft(0)}
        turbo={turbo}
        onToggleTurbo={() => setTurbo(v => !v)}
        onOpenInfo={onOpenInfo}
        variant="emerald"
      />
    </div>
  )
}

// =========================================================================
// 5. MONEY COMING (5×3 Vegas-Style Cash Deluxe · 20 Paylines · Boost Bar)
// =========================================================================
function MoneyComingGame({ meta, sound, onOpenInfo, onWinBanner }) {
  const [bet, setBet] = useState(meta.defaultBet)
  const [grid, setGrid] = useState(() => [
    ['queen', 'coin', 'bars', 'jack', 'ace'],
    ['cash', 'bars', 'vault', 'bag', 'coin'],
    ['crown', 'king', 'queen', 'cash', 'bars']
  ])
  const [rollingCols, setRollingCols] = useState([false, false, false, false, false])
  const [landedCols, setLandedCols] = useState([false, false, false, false, false])
  const [drumStrips, setDrumStrips] = useState(() => {
    const ids = MC_SYMBOLS.map(s => s.id)
    return Array.from({ length: 5 }, () => Array.from({ length: 12 }, () => randItem(ids)))
  })
  const [vaultPips, setVaultPips] = useState(0)
  const [vaultBurst, setVaultBurst] = useState(false)
  const [spinning, setSpinning] = useState(false)
  const [turbo, setTurbo] = useState(false)
  const [autoLeft, setAutoLeft] = useState(0)
  const [winAmount, setWinAmount] = useState(0)
  const [winCells, setWinCells] = useState(new Set())
  const timersRef = useRef([])

  const curUser = user()

  useEffect(() => () => {
    timersRef.current.forEach(clearTimeout)
  }, [])

  const spin = useCallback(() => {
    if (spinning) return
    if (!user()) return toast('Please login first')
    const placed = placeDemoBet('money_coming', bet)
    if (!placed) { setAutoLeft(0); return }
    const { amount, outcome } = placed
    const next = makeMoneyComingSpin(outcome.won)
    const rawScored = evaluateMoneyComing(next.grid, amount, next.boostMult, E('money_coming'))
    // 3-pip Golden Vault Meter: star hits charge the vault; at 3 pips trigger bonus burst
    const starHits = next.grid.flat().filter(id => id === 'coin').length
    const willBurst = starHits > 0 && vaultPips + 1 >= 3
    const bonusAdd = willBurst ? amount * 3 : 0
    const cappedPayout = applySlotProfitCap(amount, rawScored.payout + bonusAdd, curUser?.balance)
    const scored = { ...rawScored, payout: cappedPayout, won: cappedPayout > 0, willBurst, starHits }

    const ids = MC_SYMBOLS.map(s => s.id)
    setDrumStrips(Array.from({ length: 5 }, () =>
      Array.from({ length: 12 }, () => randItem(ids))
    ))

    setSpinning(true)
    setWinAmount(0)
    setWinCells(new Set())
    setVaultBurst(false)
    setLandedCols([false, false, false, false, false])
    setRollingCols([true, true, true, true, true])
    playSlotSfx('spin', sound, meta.key)

    timersRef.current.forEach(clearTimeout)
    timersRef.current = []

    const stops = turbo ? [280, 420, 560, 700, 840] : [580, 840, 1100, 1360, 1640]
    for (let c = 0; c < 5; c++) {
      timersRef.current.push(setTimeout(() => {
        setGrid(prev => prev.map((row, r) => row.map((v, colIdx) => (colIdx === c ? next.grid[r][c] : v))))
        setRollingCols(prev => prev.map((v, i) => (i === c ? false : v)))
        setLandedCols(prev => prev.map((v, i) => (i === c ? true : v)))
        playSlotSfx('stop', sound, meta.key)
        if (c === 4) {
          setSpinning(false)
          if (scored.willBurst) {
            setVaultPips(0)
            setVaultBurst(true)
          } else if (scored.starHits > 0) {
            setVaultPips(p => Math.min(2, p + 1))
          }
          if (scored.won) {
            setWinCells(new Set(scored.lines.flatMap(l => l.cells)))
            setWinAmount(scored.payout)
            playSlotSfx(scored.payout >= amount * 10 || scored.willBurst ? 'bigwin' : 'win', sound, meta.key)
            onWinBanner(scored.payout, amount)
          }
          setAutoLeft(prev => (prev > 0 ? prev - 1 : 0))
        }
      }, stops[c]))
    }

    pay('money_coming', amount, scored.payout, undefined, {
      slot_title: meta.title,
      slot_lines: scored.lines.length,
      slot_boost: next.boostMult,
      slot_multiplier: scored.multiplier
    })
  }, [spinning, bet, sound, turbo, meta.title, onWinBanner])

  useEffect(() => {
    if (autoLeft > 0 && !spinning) {
      const t = setTimeout(spin, turbo ? 260 : 620)
      return () => clearTimeout(t)
    }
  }, [autoLeft, spinning, spin, turbo])

  return (
    <div className="mc-vegas-stage">
      {/* Unique Money Coming Top: Centered bare logo + 3-tier Jackpot Ribbon (no Vegas paytable box) */}
      <div className="mc-hero-header">
        <img src={meta.logo} alt={meta.title} className="mc-hero-logo" />
        <button type="button" className="slot-mini-info" onClick={onOpenInfo} aria-label="Game rules">i</button>
      </div>

      <div className="mc-jackpot-ribbon" aria-label="Jackpot tiers">
        <div className="mc-jp-card is-mini"><small>MINI</small><b>15×</b></div>
        <div className="mc-jp-card is-major"><small>MAJOR</small><b>40×</b></div>
        <div className="mc-jp-card is-grand"><small>GRAND</small><b>100×</b></div>
      </div>

      {/* Free Respin Status Strip (replaces old Star Meter) */}
      <div className={`mc-respin-strip${vaultBurst ? ' is-burst' : ''}`}>
        <span>{vaultBurst ? 'FREE RESPIN BONUS!' : '2+ WILD / CASH = BONUS'}</span>
        <span className="mc-lines-pill">20 LINES</span>
      </div>

      {/* 5 Independent Vertical Drum Reels */}
      <div className="s777-reels mc-vegas-reels">
        {Array.from({ length: 5 }, (_, c) => (
          <div className={`s777-col-viewport${landedCols[c] ? ' is-landed' : ''}`} key={c}>
            {rollingCols[c] ? (
              <div className="s777-drum-track" style={{ animationDuration: `${0.36 + c * 0.04}s` }}>
                {drumStrips[c].map((symId, idx) => (
                  <div key={idx} className="s777-drum-cell">
                    <MoneyComingSymbol id={symId} />
                  </div>
                ))}
              </div>
            ) : (
              <div className="s777-col-static">
                {[0, 1, 2].map(r => (
                  <div key={`${r}:${c}`} className={`s777-cell${winCells.has(`${r}:${c}`) ? ' is-win' : ''}`}>
                    <MoneyComingSymbol id={grid[r][c]} />
                  </div>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>

      <MarketControlBar
        balance={curUser?.balance || 0}
        win={winAmount}
        bet={bet}
        betOptions={meta.betOptions}
        onBetChange={setBet}
        spinning={spinning}
        onSpin={spin}
        autoLeft={autoLeft}
        onStartAuto={setAutoLeft}
        onStopAuto={() => setAutoLeft(0)}
        turbo={turbo}
        onToggleTurbo={() => setTurbo(v => !v)}
        onOpenInfo={onOpenInfo}
        variant="gold"
      />
    </div>
  )
}

// =========================================================================
// MAIN FULL-PAGE SLOT EXPERIENCE
// =========================================================================
export function SlotExperience({ game, onBack }) {
  const meta = SLOT_META[game]
  const [progress, setProgress] = useState(0)
  const [ready, setReady] = useState(false)
  const [sound, setSound] = useState(true)
  const [stopOnBigWin, setStopOnBigWin] = useState(true)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [infoOpen, setInfoOpen] = useState(false)
  const [bigWin, setBigWin] = useState(null)
  const [smallWin, setSmallWin] = useState(null)
  const bigTimerRef = useRef(null)
  const smallTimerRef = useRef(null)

  useEffect(() => {
    preloadSlotSfx(game)
  }, [game])

  useEffect(() => () => {
    clearTimeout(bigTimerRef.current)
    clearTimeout(smallTimerRef.current)
  }, [])

  useEffect(() => {
    setProgress(0)
    setReady(false)
    const start = Date.now()
    const duration = 1200
    const iv = setInterval(() => {
      const pct = Math.min(100, ((Date.now() - start) / duration) * 100)
      setProgress(pct)
      if (pct >= 100) {
        clearInterval(iv)
        setTimeout(() => setReady(true), 140)
      }
    }, 30)
    return () => clearInterval(iv)
  }, [game])

  const handleWinBanner = useCallback((win, bet) => {
    if (!win || win <= 0) return
    const mult = bet > 0 ? win / bet : 0
    clearTimeout(bigTimerRef.current)
    clearTimeout(smallTimerRef.current)
    // Short dramatic delay so player sees the final landed symbols highlight before announcement
    if (mult >= 5) {
      setSmallWin(null)
      bigTimerRef.current = setTimeout(() => {
        setBigWin({ win, bet })
        bigTimerRef.current = setTimeout(() => setBigWin(null), 4600)
      }, 320)
    } else {
      smallTimerRef.current = setTimeout(() => {
        setSmallWin({ win, bet })
        smallTimerRef.current = setTimeout(() => setSmallWin(null), 1700)
      }, 280)
    }
  }, [])

  if (!meta) return null

  return (
    <div className={`slot-fullscreen theme-${meta.theme}`}>
      <div className="slot-ambient-bg" aria-hidden="true" />

      {!ready ? (
        <SlotSplashLoader meta={meta} progress={progress} />
      ) : (
        <div className="slot-shell">
          <div className="slot-topbar">
            <button type="button" className="slot-top-btn" onClick={onBack} aria-label="Back to lobby">
              ← <span>Lobby</span>
            </button>
            <div className="slot-top-brand">SPINMASTER <span className="slot-top-123">123</span></div>
            <div className="slot-top-actions">
              <button type="button" className="slot-top-icon" onClick={() => setSound(s => !s)} aria-label="Toggle sound">
                {sound ? '🔊' : '🔇'}
              </button>
              <button type="button" className="slot-top-icon" onClick={() => setInfoOpen(true)} aria-label="Info">
                i
              </button>
            </div>
          </div>

          <div className="slot-stage-frame">
            {game === 'fortune_gems' && (
              <FortuneGemsGame meta={meta} sound={sound} onOpenInfo={() => setSettingsOpen(true)} onWinBanner={handleWinBanner} />
            )}
            {game === 'super_ace' && (
              <SuperAceGame meta={meta} sound={sound} onOpenInfo={() => setSettingsOpen(true)} onWinBanner={handleWinBanner} />
            )}
            {game === 'fruit_mania' && (
              <FruitManiaGame meta={meta} sound={sound} onOpenInfo={() => setInfoOpen(true)} onWinBanner={handleWinBanner} />
            )}
            {game === 'strike_777' && (
              <Strike777Game meta={meta} sound={sound} onOpenInfo={() => setSettingsOpen(true)} onWinBanner={handleWinBanner} />
            )}
            {game === 'money_coming' && (
              <MoneyComingGame meta={meta} sound={sound} onOpenInfo={() => setSettingsOpen(true)} onWinBanner={handleWinBanner} />
            )}
          </div>
        </div>
      )}

      {smallWin && !bigWin && <SmallWinPopup win={smallWin.win} bet={smallWin.bet} />}
      {bigWin && <BigWinOverlay win={bigWin.win} bet={bigWin.bet} onClose={() => setBigWin(null)} />}
      {settingsOpen && (
        <SlotSettingsModal
          meta={meta}
          sound={sound}
          onToggleSound={() => setSound(s => !s)}
          stopOnBigWin={stopOnBigWin}
          onToggleStopOnBigWin={() => setStopOnBigWin(v => !v)}
          onTestSound={() => playSlotSfx('bigwin', true, game)}
          onOpenRules={() => setInfoOpen(true)}
          onClose={() => setSettingsOpen(false)}
        />
      )}
      {infoOpen && <SlotInfoModal gameKey={game} meta={meta} onClose={() => setInfoOpen(false)} />}
    </div>
  )
}
