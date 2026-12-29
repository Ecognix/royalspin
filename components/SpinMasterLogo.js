'use client'

import { useEffect, useState } from 'react'

export function SpinMasterLogo({ size = 'md', centered = false }) {
  const scale = size === 'lg' ? 1 : size === 'sm' ? 0.56 : 0.72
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
      <div className="sm-reel-badge" aria-hidden="true">
        <span className="sm-reel-box r1">1</span>
        <span className="sm-reel-box r2">2</span>
        <span className="sm-reel-box r3">3</span>
      </div>
    </div>
  )
}

export function SiteSplashLoader({ onDone }) {
  const [progress, setProgress] = useState(0)

  useEffect(() => {
    const start = Date.now()
    const duration = 1200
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
