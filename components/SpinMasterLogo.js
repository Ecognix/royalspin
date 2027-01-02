'use client'

import { useEffect, useState } from 'react'

export function SpinMasterLogo({ size = 'md', centered = false }) {
  const scale = size === 'lg' ? 1 : size === 'sm' ? 0.56 : 0.74
  return (
    <div
      className={`sm-logo${centered ? ' is-centered' : ''}`}
      style={{ '--sm-scale': scale }}
      aria-label="SpinMaster 123"
    >
      <div className="sm-logo-wordmark">
        <span className="sm-word-spin">SPIN</span>
        <span className="sm-word-master">MASTER</span>
      </div>

      {/* Miniature 91club-style red & silver slot-machine 1-2-3 graphic */}
      <svg
        className="sm-slot-svg"
        viewBox="0 0 180 48"
        width="148"
        height="40"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="smGoldFrame" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#ff8a8a" />
            <stop offset="40%" stopColor="#f95959" />
            <stop offset="82%" stopColor="#b91c1c" />
            <stop offset="100%" stopColor="#ff7b75" />
          </linearGradient>
          <linearGradient id="smDrumBg" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#cbd5e1" />
            <stop offset="22%" stopColor="#ffffff" />
            <stop offset="50%" stopColor="#ffffff" />
            <stop offset="78%" stopColor="#f1f5f9" />
            <stop offset="100%" stopColor="#94a3b8" />
          </linearGradient>
          <linearGradient id="smLever" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#cbd5e1" />
            <stop offset="50%" stopColor="#ffffff" />
            <stop offset="100%" stopColor="#94a3b8" />
          </linearGradient>
          <radialGradient id="smKnob" cx="35%" cy="30%" r="65%">
            <stop offset="0%" stopColor="#ff9aa2" />
            <stop offset="45%" stopColor="#e11d48" />
            <stop offset="100%" stopColor="#7f001d" />
          </radialGradient>
        </defs>

        {/* Slot lever on the right */}
        <path d="M150 26 L160 26 L164 13" fill="none" stroke="url(#smLever)" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="164" cy="10" r="6" fill="url(#smKnob)" stroke="#ffffff" strokeWidth="1.5" />

        {/* Outer metallic red cabinet */}
        <rect x="14" y="4" width="138" height="40" rx="11" fill="url(#smGoldFrame)" stroke="#7f1d1d" strokeWidth="2.2" />
        {/* Inner deep crimson recess */}
        <rect x="20" y="9" width="126" height="30" rx="7" fill="#2b090c" stroke="#fecaca" strokeWidth="1.2" />

        {/* Top LED indicator studs */}
        <circle cx="32" cy="6.5" r="1.4" fill="#ffffff" />
        <circle cx="58" cy="6.5" r="1.4" fill="#ffffff" />
        <circle cx="83" cy="6.5" r="1.4" fill="#ffffff" />
        <circle cx="108" cy="6.5" r="1.4" fill="#ffffff" />
        <circle cx="134" cy="6.5" r="1.4" fill="#ffffff" />

        {/* 3 cylindrical curved white reels */}
        <rect x="25" y="12" width="36" height="24" rx="4" fill="url(#smDrumBg)" stroke="#94a3b8" strokeWidth="1" />
        <rect x="65" y="12" width="36" height="24" rx="4" fill="url(#smDrumBg)" stroke="#94a3b8" strokeWidth="1" />
        <rect x="105" y="12" width="36" height="24" rx="4" fill="url(#smDrumBg)" stroke="#94a3b8" strokeWidth="1" />

        {/* Reel numbers 1 · 2 · 3 */}
        <text x="43" y="31" textAnchor="middle" fontFamily="Georgia,serif" fontSize="22" fontWeight="900" fill="#e11d48" stroke="#4c0519" strokeWidth="1" paintOrder="stroke">1</text>
        <text x="83" y="31" textAnchor="middle" fontFamily="Georgia,serif" fontSize="22" fontWeight="900" fill="#15803d" stroke="#052e16" strokeWidth="1" paintOrder="stroke">2</text>
        <text x="123" y="31" textAnchor="middle" fontFamily="Georgia,serif" fontSize="22" fontWeight="900" fill="#1d4ed8" stroke="#1e3a8a" strokeWidth="1" paintOrder="stroke">3</text>

        {/* Glass shine bar */}
        <rect x="25" y="13" width="116" height="5" rx="2.5" fill="#ffffff" opacity="0.45" />
        {/* Thin white/coral payline indicator */}
        <line x1="20" y1="24" x2="25" y2="24" stroke="#fca5a5" strokeWidth="2.5" />
        <line x1="141" y1="24" x2="146" y2="24" stroke="#fca5a5" strokeWidth="2.5" />
      </svg>
    </div>
  )
}

export function SiteSplashLoader({ onDone }) {
  const [progress, setProgress] = useState(0)

  useEffect(() => {
    const start = Date.now()
    const duration = 1150
    const iv = setInterval(() => {
      const pct = Math.min(100, ((Date.now() - start) / duration) * 100)
      setProgress(pct)
      if (pct >= 100) {
        clearInterval(iv)
        setTimeout(() => onDone?.(), 150)
      }
    }, 28)
    return () => clearInterval(iv)
  }, [onDone])

  return (
    <div className="sm-site-splash" role="status" aria-live="polite">
      <div className="sm-site-splash-glow" aria-hidden="true" />
      <div className="sm-site-splash-inner">
        <SpinMasterLogo size="lg" centered />
        <p className="sm-site-splash-tagline">Premier Slots · Live Casino · Instant Play</p>
        <div className="sm-site-splash-bar-wrap">
          <div className="sm-site-splash-bar">
            <div className="sm-site-splash-fill" style={{ width: `${progress}%` }} />
          </div>
          <span className="sm-site-splash-pct">Loading {Math.round(progress)}%</span>
        </div>
      </div>
    </div>
  )
}

export const GAME_LOGO_SRC = {
  fortune_gems: '/games/logos/fortune-gems-logo.svg',
  super_ace: '/games/logos/super-ace-logo.svg',
  fruit_mania: '/games/logos/fruit-mania-logo.svg',
  strike_777: '/games/logos/strike-777-logo.svg',
  money_coming: '/games/logos/money-coming-logo.svg',
  crash: '/games/logos/crash-logo.svg',
  dice: '/games/logos/dice-logo.svg',
  mines: '/games/logos/mines-logo.svg',
  limbo: '/games/logos/limbo-logo.svg',
  keno: '/games/logos/keno-logo.svg',
  flip: '/games/logos/flip-logo.svg',
  color: '/games/logos/color-logo.svg'
}

export function GameWordmark({ gameKey, fallbackLabel, height = 22 }) {
  const key = String(gameKey || '').toLowerCase()
  const logoSrc = GAME_LOGO_SRC[key]
  if (logoSrc) {
    return (
      <img
        src={logoSrc}
        alt={fallbackLabel || key}
        className="game-wordmark-img"
        style={{ height, width: 'auto', maxWidth: 118, display: 'block', objectFit: 'contain' }}
      />
    )
  }
  const badgeColors = {
    crash: ['#ff4d6d', '#fff'],
    color: ['#22c55e', '#fff'],
    dice: ['#38bdf8', '#082f49'],
    mines: ['#4ade80', '#052e16'],
    limbo: ['#fbbf24', '#2b1400'],
    keno: ['#c084fc', '#2e1065'],
    flip: ['#f5b727', '#1f1200']
  }
  const labels = {
    crash: 'CRASH',
    color: 'WIN GO',
    dice: 'DICE',
    mines: 'MINES',
    limbo: 'LIMBO',
    keno: 'KENO',
    flip: 'COIN FLIP'
  }
  const [bg, fg] = badgeColors[key] || ['rgba(245,183,39,.2)', '#ffe07a']
  const text = labels[key] || fallbackLabel || String(gameKey || 'GAME').toUpperCase()
  return (
    <span
      className="game-wordmark-pill"
      style={{ background: bg, color: fg }}
    >
      {text}
    </span>
  )
}
