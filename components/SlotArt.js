'use client'

// =========================================================================
// Local sound effects with synthesized fallbacks for restricted browsers.
// Properly awaits resume() on mobile/desktop so audio is ALWAYS audible!
// =========================================================================
let audioCtx = null
let masterGain = null

export function unlockGameAudio() {
  if (typeof window === 'undefined') return null
  try {
    if (!audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext
      if (!AC) return null
      audioCtx = new AC()
      masterGain = audioCtx.createGain()
      masterGain.gain.value = 0.55
      masterGain.connect(audioCtx.destination)
    }
    if (audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {})
    }
    return audioCtx
  } catch {
    return null
  }
}

if (typeof window !== 'undefined') {
  const unlock = () => { unlockGameAudio() }
  window.addEventListener('pointerdown', unlock, { passive: true, capture: true })
  window.addEventListener('touchstart', unlock, { passive: true, capture: true })
  window.addEventListener('keydown', unlock, { passive: true, capture: true })
}

function scheduleSfx(ctx, type) {
  if (!masterGain) return
  const now = ctx.currentTime + 0.01
  const playTone = (freq, dur, vol = 0.28, wave = 'triangle', delay = 0, slide = null) => {
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = wave
    osc.frequency.setValueAtTime(freq, now + delay)
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(50, slide), now + delay + dur)
    gain.gain.setValueAtTime(0.001, now + delay)
    gain.gain.linearRampToValueAtTime(vol, now + delay + 0.012)
    gain.gain.exponentialRampToValueAtTime(0.001, now + delay + dur)
    osc.connect(gain)
    gain.connect(masterGain)
    osc.start(now + delay)
    osc.stop(now + delay + dur + 0.03)
  }

  if (type === 'spin') {
    playTone(220, 0.16, 0.28, 'sine', 0, 560)
    playTone(330, 0.14, 0.2, 'triangle', 0.05, 740)
  } else if (type === 'stop') {
    playTone(185, 0.1, 0.34, 'triangle', 0, 72)
  } else if (type === 'tick') {
    playTone(820, 0.045, 0.18, 'triangle', 0, 520)
  } else if (type === 'cascade') {
    playTone(523, 0.16, 0.28, 'triangle', 0)
    playTone(659, 0.18, 0.28, 'triangle', 0.08)
    playTone(784, 0.22, 0.3, 'triangle', 0.16)
  } else if (type === 'win') {
    [523, 659, 784, 1046].forEach((n, i) => playTone(n, 0.34, 0.32, 'triangle', i * 0.09))
    playTone(1046, 0.5, 0.22, 'sine', 0.36)
  } else if (type === 'bigwin' || type === 'bonus') {
    const melody = [
      [392, 0.0, 0.42, 0.3, 'triangle'],
      [523, 0.16, 0.42, 0.32, 'triangle'],
      [659, 0.32, 0.45, 0.32, 'triangle'],
      [784, 0.48, 0.55, 0.34, 'triangle'],
      [1046, 0.68, 0.72, 0.36, 'triangle'],
      [784, 0.92, 0.36, 0.28, 'sine'],
      [988, 1.08, 0.36, 0.28, 'sine'],
      [1046, 1.26, 0.95, 0.36, 'triangle'],
      [1318, 1.26, 0.9, 0.26, 'sine'],
      [1568, 1.4, 0.85, 0.24, 'sine']
    ]
    melody.forEach(([f, d, dur, v, w]) => playTone(f, dur, v, w, d))
    ;[1760, 2093, 2349, 2637, 2093].forEach((f, i) => playTone(f, 0.28, 0.18, 'sine', 0.85 + i * 0.18))
  }
}

const SOUND_ASSETS = {
  slotWheel: '/audio/slot-wheel.wav',
  randomWheel: '/audio/slot-wheel-random.wav',
  payoutDing: '/audio/payout-ding.wav',
  magicalCoin: '/audio/magical-coin.wav',
  slotWinAlert: '/audio/slot-win-alert.wav',
  coinsHandling: '/audio/coins-handling.wav',
  cardFlick: '/audio/card-flick.wav',
  rouletteBall: '/audio/roulette-ball.wav',
  arcadeClick: '/audio/arcade-click.wav',
  positiveBeep: '/audio/positive-beep.wav',
  gameOver: '/audio/game-over.wav',
  coinFlutter: '/audio/coin-flutter.wav'
}

const audioPools = new Map()
const audioStopTimers = new WeakMap()
const lastArcadeWinAt = new Map()

const SOUND_DURATIONS = {
  spin: 1800,
  stop: 450,
  tick: 300,
  cascade: 900,
  win: 1800,
  bigwin: 3000,
  bonus: 1800,
  bet: 700,
  loss: 1200
}

const ARCADE_SOUND_DURATIONS = {
  tick: 250,
  bet: 500,
  win: 550,
  loss: 700
}

const SLOT_SOUND_PROFILES = {
  fortune_gems: {
    spin: 'slotWheel', stop: 'payoutDing', tick: 'arcadeClick',
    cascade: 'coinsHandling', win: 'magicalCoin', bigwin: 'slotWinAlert'
  },
  super_ace: {
    spin: 'cardFlick', stop: 'arcadeClick', tick: 'payoutDing',
    cascade: 'magicalCoin', win: 'payoutDing', bigwin: 'slotWinAlert'
  },
  fruit_mania: {
    spin: 'randomWheel', stop: 'coinsHandling', tick: 'coinFlutter',
    cascade: 'magicalCoin', win: 'magicalCoin', bigwin: 'slotWinAlert'
  },
  strike_777: {
    spin: 'slotWheel', stop: 'payoutDing', tick: 'positiveBeep',
    cascade: 'coinsHandling', win: 'payoutDing', bigwin: 'slotWinAlert'
  },
  money_coming: {
    spin: 'randomWheel', stop: 'coinFlutter', tick: 'arcadeClick',
    cascade: 'coinsHandling', win: 'magicalCoin', bigwin: 'slotWinAlert'
  }
}

const ARCADE_SOUND_PROFILES = {
  crash: { tick: 'randomWheel', bet: 'randomWheel', win: 'slotWinAlert', loss: 'gameOver' },
  dice: { tick: 'rouletteBall', bet: 'rouletteBall', win: 'payoutDing', loss: 'coinsHandling' },
  mines: { tick: 'arcadeClick', bet: 'arcadeClick', win: 'magicalCoin', loss: 'gameOver' },
  limbo: { tick: 'slotWheel', bet: 'slotWheel', win: 'slotWinAlert', loss: 'positiveBeep' },
  keno: { tick: 'cardFlick', bet: 'cardFlick', win: 'payoutDing', loss: 'coinsHandling' },
  flip: { tick: 'coinFlutter', bet: 'coinFlutter', win: 'magicalCoin', loss: 'gameOver' },
  color: { tick: 'positiveBeep', bet: 'positiveBeep', win: 'payoutDing', loss: 'arcadeClick' }
}

function preloadSoundAssets(assetKeys) {
  if (typeof window === 'undefined' || !window.Audio) return
  for (const assetKey of new Set(assetKeys)) {
    const src = SOUND_ASSETS[assetKey]
    if (!src) continue
    let pool = audioPools.get(assetKey)
    if (!pool) {
      pool = [new window.Audio(src)]
      audioPools.set(assetKey, pool)
    }
    const audio = pool[0]
    if (audio.preload !== 'auto') {
      audio.preload = 'auto'
      audio.load()
    }
  }
}

export function preloadSlotSfx(gameKey) {
  const profile = SLOT_SOUND_PROFILES[gameKey] || SLOT_SOUND_PROFILES.fortune_gems
  preloadSoundAssets(Object.values(profile))
}

export function preloadArcadeSfx(gameKey) {
  const profile = ARCADE_SOUND_PROFILES[gameKey] || ARCADE_SOUND_PROFILES.crash
  preloadSoundAssets(Object.values(profile))
}

function playSynthesizedSfx(type) {
  try {
    const ctx = unlockGameAudio()
    if (!ctx) return
    if (ctx.state === 'suspended') {
      ctx.resume().then(() => scheduleSfx(ctx, type)).catch(() => {})
    } else {
      scheduleSfx(ctx, type)
    }
  } catch {
    // Audio is optional on browsers that restrict playback.
  }
}

function playSoundAsset(assetKey, fallbackType, maxDuration) {
  const src = SOUND_ASSETS[assetKey]
  if (typeof window === 'undefined' || !src || !window.Audio) {
    playSynthesizedSfx(fallbackType)
    return
  }

  try {
    let pool = audioPools.get(assetKey)
    if (!pool) {
      pool = []
      audioPools.set(assetKey, pool)
    }
    let audio = pool.find(item => item.paused || item.ended)
    if (!audio) {
      if (pool.length < 3) {
        audio = new window.Audio(src)
        audio.preload = 'auto'
        pool.push(audio)
      } else {
        audio = pool[0]
      }
    }
    const previousTimer = audioStopTimers.get(audio)
    if (previousTimer) window.clearTimeout(previousTimer)
    audio.volume = 0.7
    if (audio.ended || audio.currentTime > 0) audio.currentTime = 0
    const playback = audio.play()
    const limitPlayback = () => {
      const timer = window.setTimeout(() => {
        audio.pause()
        audioStopTimers.delete(audio)
      }, maxDuration)
      audioStopTimers.set(audio, timer)
    }
    if (playback && typeof playback.catch === 'function') {
      const request = maxDuration ? playback.then(limitPlayback) : playback
      request.catch(() => playSynthesizedSfx(fallbackType))
    } else if (maxDuration) {
      limitPlayback()
    }
  } catch {
    playSynthesizedSfx(fallbackType)
  }
}

export function playSlotSfx(type, enabled = true, gameKey = 'fortune_gems') {
  if (!enabled) return
  if (type === 'tick' && gameKey === 'fruit_mania') {
    playSynthesizedSfx('tick')
    return
  }
  const profile = SLOT_SOUND_PROFILES[gameKey] || SLOT_SOUND_PROFILES.fortune_gems
  playSoundAsset(profile[type], type, SOUND_DURATIONS[type])
}

export function playArcadeSfx(gameKey, type, enabled = true) {
  if (!enabled) return
  if (type === 'win') {
    const now = Date.now()
    const lastWinAt = lastArcadeWinAt.get(gameKey) || 0
    if (now - lastWinAt < 1500) return
    lastArcadeWinAt.set(gameKey, now)
  }
  const profile = ARCADE_SOUND_PROFILES[gameKey] || ARCADE_SOUND_PROFILES.crash
  const sound = profile[type] || profile.tick
  const fallbackType = type === 'win' ? 'win' : type === 'loss' ? 'stop' : 'tick'
  playSoundAsset(sound, fallbackType, ARCADE_SOUND_DURATIONS[type])
}

// =========================================================================
// 1. Fortune Gems Symbol Renderer (Jewels, Gold Mask Wild, Royal Letters)
// =========================================================================
export function FortuneGemSymbol({ id }) {
  switch (id) {
    case 'garuda':
      return (
        <svg viewBox="0 0 100 100" className="fg-sym-svg" aria-label="Garuda Wild">
          <defs>
            <linearGradient id="fgGoldM" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#fff7be" />
              <stop offset="40%" stopColor="#f8b51b" />
              <stop offset="80%" stopColor="#b06500" />
              <stop offset="100%" stopColor="#ffe580" />
            </linearGradient>
          </defs>
          <path d="M16 32 L30 12 L50 24 L70 12 L84 32 L78 46 L22 46 Z" fill="url(#fgGoldM)" stroke="#5c2d00" strokeWidth="3" />
          <ellipse cx="50" cy="54" rx="34" ry="30" fill="url(#fgGoldM)" stroke="#5c2d00" strokeWidth="3" />
          <path d="M22 46 Q10 56 22 72 Q30 62 30 50 Z" fill="#f5a623" stroke="#5c2d00" strokeWidth="2.5" />
          <path d="M78 46 Q90 56 78 72 Q70 62 70 50 Z" fill="#f5a623" stroke="#5c2d00" strokeWidth="2.5" />
          <circle cx="37" cy="48" r="6.5" fill="#ff1e42" stroke="#5c2d00" strokeWidth="2" />
          <circle cx="63" cy="48" r="6.5" fill="#ff1e42" stroke="#5c2d00" strokeWidth="2" />
          <circle cx="35.5" cy="46" r="2" fill="#fff" />
          <circle cx="61.5" cy="46" r="2" fill="#fff" />
          <path d="M44 56 L50 66 L56 56 Z" fill="#fff0a6" stroke="#5c2d00" strokeWidth="2" />
          <path d="M34 71 Q50 80 66 71" fill="none" stroke="#5c2d00" strokeWidth="4" strokeLinecap="round" />
          <rect x="26" y="79" width="48" height="16" rx="8" fill="#8c1208" stroke="#ffe07a" strokeWidth="2" />
          <text x="50" y="90.5" textAnchor="middle" fontSize="10.5" fontWeight="900" fill="#fff4b0" letterSpacing="1">WILD</text>
        </svg>
      )
    case 'ruby':
      return (
        <svg viewBox="0 0 100 100" className="fg-sym-svg" aria-label="Ruby Crown">
          <defs>
            <radialGradient id="fgRubyG" cx="38%" cy="32%" r="65%">
              <stop offset="0%" stopColor="#ffc2ce" />
              <stop offset="35%" stopColor="#ff1e4e" />
              <stop offset="100%" stopColor="#6e0019" />
            </radialGradient>
          </defs>
          <circle cx="50" cy="50" r="38" fill="url(#fgRubyG)" stroke="#ffd66b" strokeWidth="5" />
          <polygon points="50,19 73,36 65,69 35,69 27,36" fill="#ff2e55" stroke="#ffe3eb" strokeWidth="2.5" opacity="0.9" />
          <polygon points="50,30 62,40 57,57 43,57 38,40" fill="#ff8fa3" opacity="0.7" />
          <circle cx="38" cy="34" r="5" fill="#fff" opacity="0.75" />
        </svg>
      )
    case 'sapphire':
      return (
        <svg viewBox="0 0 100 100" className="fg-sym-svg" aria-label="Sapphire Gem">
          <defs>
            <radialGradient id="fgSapG" cx="38%" cy="30%" r="68%">
              <stop offset="0%" stopColor="#c4f1ff" />
              <stop offset="40%" stopColor="#0080ff" />
              <stop offset="100%" stopColor="#002366" />
            </radialGradient>
          </defs>
          <polygon points="50,10 84,30 84,70 50,90 16,70 16,30" fill="url(#fgSapG)" stroke="#ffd66b" strokeWidth="4.5" />
          <polygon points="50,24 70,36 70,64 50,76 30,64 30,36" fill="#33b5ff" stroke="#d8f8ff" strokeWidth="2" opacity="0.8" />
          <polygon points="50,24 70,36 50,48 30,36" fill="#fff" opacity="0.45" />
        </svg>
      )
    case 'emerald':
      return (
        <svg viewBox="0 0 100 100" className="fg-sym-svg" aria-label="Emerald Gem">
          <defs>
            <linearGradient id="fgEmG" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#b5ffca" />
              <stop offset="45%" stopColor="#00c853" />
              <stop offset="100%" stopColor="#004d26" />
            </linearGradient>
          </defs>
          <polygon points="30,14 70,14 86,32 86,68 70,86 30,86 14,68 14,32" fill="url(#fgEmG)" stroke="#ffd66b" strokeWidth="4.5" />
          <polygon points="36,28 64,28 72,38 72,62 64,72 36,72 28,62 28,38" fill="#44f08a" stroke="#e4ffec" strokeWidth="2" opacity="0.7" />
          <polygon points="28,38 50,28 64,38 50,50" fill="#fff" opacity="0.45" />
        </svg>
      )
    case 'amethyst':
      return (
        <svg viewBox="0 0 100 100" className="fg-sym-svg" aria-label="Amethyst">
          <defs>
            <radialGradient id="fgAmG" cx="35%" cy="30%" r="70%">
              <stop offset="0%" stopColor="#f4c7ff" />
              <stop offset="45%" stopColor="#9c27b0" />
              <stop offset="100%" stopColor="#3c0052" />
            </radialGradient>
          </defs>
          <polygon points="50,10 86,50 50,90 14,50" fill="url(#fgAmG)" stroke="#ffd66b" strokeWidth="4.5" />
          <polygon points="50,26 69,50 50,74 31,50" fill="#e066ff" stroke="#fcebff" strokeWidth="2" opacity="0.75" />
          <polygon points="50,26 69,50 50,48" fill="#fff" opacity="0.5" />
        </svg>
      )
    default: {
      const map = { a_gold: ['A', '#e63946', '#ff8fa3'], k_gold: ['K', '#1d4ed8', '#60a5fa'], q_gold: ['Q', '#7e22ce', '#c084fc'] }
      const [letter, c1, c2] = map[id] || ['J', '#047857', '#34d399']
      return (
        <svg viewBox="0 0 100 100" className="fg-sym-svg" aria-label={letter}>
          <defs>
            <linearGradient id={`fgL_${id}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={c2} />
              <stop offset="100%" stopColor={c1} />
            </linearGradient>
          </defs>
          <text x="50" y="74" textAnchor="middle" fontFamily="Georgia,serif" fontSize="72" fontWeight="900" fill={`url(#fgL_${id})`} stroke="#ffe580" strokeWidth="5" paintOrder="stroke">{letter}</text>
        </svg>
      )
    }
  }
}

// =========================================================================
// 2. Super Ace Deluxe Card Renderer
// =========================================================================
export function SuperAceCard({ id, gold = false }) {
  if (id === 'wild') {
    return (
      <div className="sa-card is-wild">
        <div className="sa-wild-crown">♛</div>
        <div className="sa-wild-label">WILD</div>
        <div className="sa-wild-sub">JOKER</div>
      </div>
    )
  }
  if (id === 'scatter') {
    return (
      <div className="sa-card is-scatter">
        <div className="sa-scatter-star">★</div>
        <div className="sa-scatter-label">SCATTER</div>
      </div>
    )
  }

  const defs = {
    ace: { rank: 'A', suit: '♠', color: '#111827', label: 'ACE', royal: false },
    king: { rank: 'K', suit: '♥', color: '#b91c1c', label: 'KING', royal: true, royalBg: '#7f1d1d', crown: '#facc15' },
    queen: { rank: 'Q', suit: '♦', color: '#be123c', label: 'QUEEN', royal: true, royalBg: '#881337', crown: '#fbbf24' },
    jack: { rank: 'J', suit: '♣', color: '#1e3a8a', label: 'JACK', royal: true, royalBg: '#1e3a8a', crown: '#fde047' },
    spade: { rank: '♠', suit: '♠', color: '#111827', onlySuit: true },
    heart: { rank: '♥', suit: '♥', color: '#dc2626', onlySuit: true },
    diamond: { rank: '♦', suit: '♦', color: '#e11d48', onlySuit: true },
    club: { rank: '♣', suit: '♣', color: '#1e293b', onlySuit: true }
  }
  const d = defs[id] || defs.ace

  return (
    <div className={`sa-card${gold ? ' is-gold' : ''}`} style={{ color: d.color }}>
      {d.onlySuit ? (
        <div className="sa-suit-only">{d.suit}</div>
      ) : (
        <>
          <span className="sa-corner-rank">{d.rank}</span>
          {d.royal ? (
            <div className="sa-royal-art" style={{ background: d.royalBg }}>
              <span className="sa-royal-crown" style={{ color: d.crown }}>♛</span>
              <span className="sa-royal-letter">{d.rank}</span>
              <span className="sa-royal-suit">{d.suit}</span>
            </div>
          ) : (
            <div className="sa-ace-center">
              <span className="sa-ace-spade">{d.suit}</span>
              <span className="sa-ace-word">ACE</span>
            </div>
          )}
        </>
      )}
    </div>
  )
}

// =========================================================================
// 3. Fruit Slot 2 Arcade Icon Renderer
// =========================================================================
export function FruitArcadeIcon({ id, size = 34 }) {
  const s = { width: size, height: size, display: 'block' }
  switch (id) {
    case 'bar':
      return (
        <svg viewBox="0 0 64 64" style={s} aria-label="BAR">
          <rect x="4" y="10" width="56" height="44" rx="8" fill="#111827" stroke="#facc15" strokeWidth="3.5" />
          <text x="32" y="26" textAnchor="middle" fontSize="11.5" fontWeight="900" fill="#fff">BAR</text>
          <text x="32" y="38" textAnchor="middle" fontSize="11.5" fontWeight="900" fill="#facc15">BAR</text>
          <text x="32" y="50" textAnchor="middle" fontSize="11.5" fontWeight="900" fill="#fff">BAR</text>
        </svg>
      )
    case 'seven':
      return (
        <svg viewBox="0 0 64 64" style={s} aria-label="77">
          <text x="23" y="49" textAnchor="middle" fontFamily="Georgia,serif" fontSize="42" fontWeight="900" fill="#ff1e3a" stroke="#fff3a0" strokeWidth="3" paintOrder="stroke">7</text>
          <text x="42" y="49" textAnchor="middle" fontFamily="Georgia,serif" fontSize="42" fontWeight="900" fill="#ff1e3a" stroke="#fff3a0" strokeWidth="3" paintOrder="stroke">7</text>
        </svg>
      )
    case 'star':
      return (
        <svg viewBox="0 0 64 64" style={s} aria-label="Star">
          <polygon points="32,6 39,23 58,24 44,37 48,56 32,46 16,56 20,37 6,24 25,23" fill="#ffd60a" stroke="#7c2d12" strokeWidth="3" strokeLinejoin="round" />
          <polygon points="32,14 36,26 49,27 39,35 42,48 32,41" fill="#fff7b2" opacity="0.55" />
        </svg>
      )
    case 'watermelon':
      return (
        <svg viewBox="0 0 64 64" style={s} aria-label="Watermelon">
          <path d="M8 22 A24 24 0 0 0 56 22 Z" fill="#15803d" stroke="#052e16" strokeWidth="3" />
          <path d="M13 22 A19 19 0 0 0 51 22 Z" fill="#ef4444" stroke="#dcfce7" strokeWidth="3" />
          <circle cx="24" cy="29" r="2" fill="#111" /><circle cx="32" cy="34" r="2" fill="#111" /><circle cx="40" cy="29" r="2" fill="#111" />
        </svg>
      )
    case 'bell':
      return (
        <svg viewBox="0 0 64 64" style={s} aria-label="Bell">
          <path d="M32 8 C19 8 15 20 15 32 L10 44 L54 44 L49 32 C49 20 45 8 32 8 Z" fill="#facc15" stroke="#713f12" strokeWidth="3" />
          <circle cx="32" cy="49" r="6" fill="#ca8a04" stroke="#713f12" strokeWidth="2.5" />
          <path d="M22 20 C22 15 26 13 30 13" stroke="#fff" strokeWidth="3" fill="none" strokeLinecap="round" opacity="0.8" />
        </svg>
      )
    case 'lemon':
      return (
        <svg viewBox="0 0 64 64" style={s} aria-label="Lemon">
          <ellipse cx="32" cy="34" rx="22" ry="16" transform="rotate(-18 32 34)" fill="#fde047" stroke="#854d0e" strokeWidth="3" />
          <path d="M40 16 Q48 10 52 18 Q44 22 40 16 Z" fill="#22c55e" stroke="#14532d" strokeWidth="2" />
          <ellipse cx="26" cy="28" rx="7" ry="3.5" transform="rotate(-18 26 28)" fill="#fff" opacity="0.6" />
        </svg>
      )
    case 'orange':
      return (
        <svg viewBox="0 0 64 64" style={s} aria-label="Orange">
          <circle cx="32" cy="36" r="20" fill="#fb923c" stroke="#9a3412" strokeWidth="3" />
          <path d="M32 16 Q42 8 46 15 Q38 20 32 16 Z" fill="#22c55e" stroke="#14532d" strokeWidth="2" />
          <circle cx="24" cy="28" r="5" fill="#fff" opacity="0.45" />
        </svg>
      )
    default:
      return (
        <svg viewBox="0 0 64 64" style={s} aria-label="Apple">
          <path d="M32 18 C20 12 10 22 13 38 C15 51 25 56 32 52 C39 56 49 51 51 38 C54 22 44 12 32 18 Z" fill="#ef4444" stroke="#7f1d1d" strokeWidth="3" />
          <path d="M32 18 Q36 8 44 10" stroke="#78350f" strokeWidth="3.5" fill="none" strokeLinecap="round" />
          <path d="M36 12 Q45 10 47 18 Q39 19 36 12 Z" fill="#22c55e" stroke="#14532d" strokeWidth="1.5" />
          <ellipse cx="22" cy="29" rx="4" ry="7" transform="rotate(12 22 29)" fill="#fff" opacity="0.45" />
        </svg>
      )
  }
}

// =========================================================================
// 4. 777 Strike Chrome Symbol Renderer
// =========================================================================
export function Strike777Symbol({ id }) {
  switch (id) {
    case 'wild':
      return (
        <svg viewBox="0 0 100 100" className="s777-sym-svg" aria-label="Wild">
          <rect x="8" y="20" width="84" height="60" rx="12" fill="#182026" stroke="#facc15" strokeWidth="4" />
          <path d="M26 30 L34 18 L50 28 L66 18 L74 30 Z" fill="#ffd60a" stroke="#713f12" strokeWidth="2" />
          <text x="50" y="61" textAnchor="middle" fontFamily="Georgia,serif" fontSize="27" fontWeight="900" fontStyle="italic" fill="#ffe066" stroke="#000" strokeWidth="2" paintOrder="stroke">Wild</text>
        </svg>
      )
    case 'red777':
      return (
        <svg viewBox="0 0 100 100" className="s777-sym-svg" aria-label="777">
          <text x="24" y="74" textAnchor="middle" fontFamily="Georgia,serif" fontSize="56" fontWeight="900" fill="#e5192e" stroke="#1f0004" strokeWidth="4" paintOrder="stroke">7</text>
          <text x="74" y="74" textAnchor="middle" fontFamily="Georgia,serif" fontSize="56" fontWeight="900" fill="#e5192e" stroke="#1f0004" strokeWidth="4" paintOrder="stroke">7</text>
          <text x="50" y="79" textAnchor="middle" fontFamily="Georgia,serif" fontSize="66" fontWeight="900" fill="#ff2d43" stroke="#fff3a0" strokeWidth="4" paintOrder="stroke">7</text>
          <path d="M40 20 L45 11 L50 18 L55 11 L60 20 Z" fill="#ffd60a" stroke="#5c2d00" strokeWidth="1.5" />
        </svg>
      )
    case 'green77':
      return (
        <svg viewBox="0 0 100 100" className="s777-sym-svg" aria-label="77">
          <text x="34" y="78" textAnchor="middle" fontFamily="Georgia,serif" fontSize="72" fontWeight="900" fill="#1aa34a" stroke="#ffe580" strokeWidth="4" paintOrder="stroke">7</text>
          <text x="64" y="74" textAnchor="middle" fontFamily="Georgia,serif" fontSize="66" fontWeight="900" fill="#22c55e" stroke="#052e16" strokeWidth="4" paintOrder="stroke">7</text>
        </svg>
      )
    case 'blue7':
      return (
        <svg viewBox="0 0 100 100" className="s777-sym-svg" aria-label="7">
          <text x="50" y="80" textAnchor="middle" fontFamily="Georgia,serif" fontSize="82" fontWeight="900" fill="#1d85ff" stroke="#ffe580" strokeWidth="4" paintOrder="stroke">7</text>
          <path d="M36 22 L42 12 L50 20 L58 12 L64 22 Z" fill="#ffd60a" stroke="#001f4d" strokeWidth="1.5" />
        </svg>
      )
    case 'lemon':
      return (
        <svg viewBox="0 0 100 100" className="s777-sym-svg" aria-label="Lemon">
          <ellipse cx="48" cy="56" rx="30" ry="22" transform="rotate(-15 48 56)" fill="#fde047" stroke="#854d0e" strokeWidth="4" />
          <path d="M60 32 Q74 20 80 34 Q68 42 60 32 Z" fill="#22c55e" stroke="#14532d" strokeWidth="3" />
          <ellipse cx="38" cy="48" rx="9" ry="4" transform="rotate(-15 38 48)" fill="#fff" opacity="0.65" />
        </svg>
      )
    case 'cherry':
      return (
        <svg viewBox="0 0 100 100" className="s777-sym-svg" aria-label="Cherry">
          <path d="M32 54 Q46 18 68 18" stroke="#15803d" strokeWidth="4.5" fill="none" strokeLinecap="round" />
          <path d="M64 56 Q62 28 68 18" stroke="#15803d" strokeWidth="4.5" fill="none" strokeLinecap="round" />
          <path d="M48 22 Q60 12 72 22 Q58 30 48 22 Z" fill="#22c55e" stroke="#14532d" strokeWidth="2.5" />
          <circle cx="34" cy="66" r="19" fill="#e11d48" stroke="#4c0519" strokeWidth="3.5" />
          <circle cx="64" cy="68" r="19" fill="#dc2626" stroke="#4c0519" strokeWidth="3.5" />
          <circle cx="27" cy="59" r="5" fill="#fff" opacity="0.6" />
          <circle cx="57" cy="61" r="5" fill="#fff" opacity="0.6" />
        </svg>
      )
    default: {
      const letters = {
        ace: ['A', '#e11d48'],
        king: ['K', '#15803d'],
        queen: ['Q', '#7e22ce'],
        jack: ['J', '#0284c7']
      }
      const [char, col] = letters[id] || ['A', '#e11d48']
      return (
        <svg viewBox="0 0 100 100" className="s777-sym-svg" aria-label={char}>
          <path d="M38 22 L43 13 L50 20 L57 13 L62 22 Z" fill="#ffd60a" stroke="#422006" strokeWidth="1.8" />
          <text x="50" y="79" textAnchor="middle" fontFamily="Georgia,serif" fontSize="72" fontWeight="900" fill={col} stroke="#ffe066" strokeWidth="5" paintOrder="stroke">{char}</text>
        </svg>
      )
    }
  }
}

// =========================================================================
// 5. Money Coming (Bright Glossy Casino Symbols — Zero Black Boxes!)
// =========================================================================
export function MoneyComingSymbol({ id }) {
  switch (id) {
    case 'vault':
      return (
        <svg viewBox="0 0 100 100" className="s777-sym-svg" aria-label="Wild Star">
          <defs>
            <linearGradient id="mcWildStarG" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#fff7b2" />
              <stop offset="48%" stopColor="#fbbf24" />
              <stop offset="100%" stopColor="#d97706" />
            </linearGradient>
          </defs>
          <polygon points="50,6 62,32 91,36 70,56 75,85 50,71 25,85 30,56 9,36 38,32" fill="url(#mcWildStarG)" stroke="#92400e" strokeWidth="4" strokeLinejoin="round" />
          <circle cx="50" cy="48" r="17" fill="#e11d48" stroke="#fef08a" strokeWidth="3" />
          <rect x="16" y="64" width="68" height="22" rx="11" fill="#b91c1c" stroke="#fff3a0" strokeWidth="3" />
          <text x="50" y="79.5" textAnchor="middle" fontFamily="'Arial Black',sans-serif" fontSize="13.5" fontWeight="900" fill="#fff9c4" letterSpacing="1.4">WILD</text>
        </svg>
      )
    case 'cash':
      return (
        <svg viewBox="0 0 100 100" className="s777-sym-svg" aria-label="Cash Roll">
          <defs>
            <linearGradient id="mcRollG" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#86efac" />
              <stop offset="50%" stopColor="#16a34a" />
              <stop offset="100%" stopColor="#14532d" />
            </linearGradient>
          </defs>
          <g transform="rotate(-18 50 50)">
            <rect x="12" y="28" width="76" height="44" rx="12" fill="url(#mcRollG)" stroke="#052e16" strokeWidth="4" />
            <ellipse cx="22" cy="50" rx="8" ry="20" fill="#dcfce7" stroke="#166534" strokeWidth="3" />
            <rect x="42" y="26" width="16" height="48" rx="3" fill="#ef4444" stroke="#7f1d1d" strokeWidth="2.5" />
            <text x="50" y="57" textAnchor="middle" fontFamily="Georgia,serif" fontSize="21" fontWeight="900" fill="#fef08a">$</text>
          </g>
        </svg>
      )
    case 'bars':
      return (
        <svg viewBox="0 0 100 100" className="s777-sym-svg" aria-label="Blue Diamond">
          <defs>
            <linearGradient id="mcDiaG" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#e0f2fe" />
              <stop offset="40%" stopColor="#38bdf8" />
              <stop offset="100%" stopColor="#0369a1" />
            </linearGradient>
          </defs>
          <polygon points="28,16 72,16 90,40 50,88 10,40" fill="url(#mcDiaG)" stroke="#0c4a6e" strokeWidth="4" strokeLinejoin="round" />
          <polygon points="28,16 50,40 10,40" fill="#bae6fd" opacity="0.85" />
          <polygon points="72,16 90,40 50,40" fill="#0ea5e9" opacity="0.8" />
          <polygon points="50,40 90,40 50,88" fill="#0284c7" opacity="0.6" />
          <line x1="28" y1="16" x2="50" y2="88" stroke="#e0f2fe" strokeWidth="2" opacity="0.7" />
          <line x1="72" y1="16" x2="50" y2="88" stroke="#e0f2fe" strokeWidth="2" opacity="0.7" />
          <line x1="10" y1="40" x2="90" y2="40" stroke="#fff" strokeWidth="2.5" opacity="0.8" />
        </svg>
      )
    case 'bag':
      return (
        <svg viewBox="0 0 100 100" className="s777-sym-svg" aria-label="Golden Horseshoe">
          <defs>
            <linearGradient id="mcShoeG" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#fff3a8" />
              <stop offset="50%" stopColor="#f59e0b" />
              <stop offset="100%" stopColor="#b45309" />
            </linearGradient>
          </defs>
          <path d="M22 22 C14 58 22 86 50 86 C78 86 86 58 78 22 L62 22 C66 48 64 68 50 68 C36 68 34 48 38 22 Z" fill="url(#mcShoeG)" stroke="#78350f" strokeWidth="4" strokeLinejoin="round" />
          <circle cx="28" cy="36" r="3.5" fill="#e11d48" />
          <circle cx="72" cy="36" r="3.5" fill="#e11d48" />
          <circle cx="29" cy="56" r="3.5" fill="#e11d48" />
          <circle cx="71" cy="56" r="3.5" fill="#e11d48" />
          <circle cx="50" cy="77" r="3.5" fill="#e11d48" />
        </svg>
      )
    case 'coin':
      return (
        <svg viewBox="0 0 100 100" className="s777-sym-svg" aria-label="Golden Bell">
          <defs>
            <linearGradient id="mcBellG" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#d97706" />
              <stop offset="35%" stopColor="#fef08a" />
              <stop offset="70%" stopColor="#f59e0b" />
              <stop offset="100%" stopColor="#b45309" />
            </linearGradient>
          </defs>
          <circle cx="50" cy="18" r="6" fill="#f59e0b" stroke="#78350f" strokeWidth="3" />
          <path d="M50 20 C28 20 24 38 22 56 L12 72 L88 72 L78 56 C76 38 72 20 50 20 Z" fill="url(#mcBellG)" stroke="#78350f" strokeWidth="4" strokeLinejoin="round" />
          <circle cx="50" cy="78" r="9" fill="#eab308" stroke="#78350f" strokeWidth="3.5" />
          <path d="M35 34 Q36 28 42 27" stroke="#fff" strokeWidth="4" fill="none" strokeLinecap="round" opacity="0.8" />
        </svg>
      )
    case 'crown':
      return (
        <svg viewBox="0 0 100 100" className="s777-sym-svg" aria-label="VIP Poker Chip">
          <circle cx="50" cy="50" r="38" fill="#e11d48" stroke="#4c0519" strokeWidth="4" />
          <circle cx="50" cy="50" r="38" fill="none" stroke="#fff" strokeWidth="7" strokeDasharray="11 18.8" />
          <circle cx="50" cy="50" r="24" fill="#fff1f2" stroke="#f5b727" strokeWidth="4" />
          <text x="50" y="57" textAnchor="middle" fontFamily="'Arial Black',sans-serif" fontSize="20" fontWeight="900" fill="#be123c">VIP</text>
        </svg>
      )
    default: {
      const map = {
        ace: ['A', '#e11d48', '#ff8fa3', '#4c0519'],
        king: ['K', '#16a34a', '#86efac', '#052e16'],
        queen: ['Q', '#9333ea', '#e9d5ff', '#3b0764'],
        jack: ['J', '#0284c7', '#bae6fd', '#0c4a6e']
      }
      const [ch, c1, c2, strokeCol] = map[id] || ['A', '#e11d48', '#ff8fa3', '#4c0519']
      return (
        <svg viewBox="0 0 100 100" className="s777-sym-svg" aria-label={ch}>
          <defs>
            <linearGradient id={`mcR_${id}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={c2} />
              <stop offset="52%" stopColor={c1} />
              <stop offset="100%" stopColor={strokeCol} />
            </linearGradient>
          </defs>
          <text x="50" y="80" textAnchor="middle" fontFamily="Georgia,serif" fontSize="82" fontWeight="900" fill={`url(#mcR_${id})`} stroke="#fff7c2" strokeWidth="8" paintOrder="stroke">{ch}</text>
          <text x="50" y="80" textAnchor="middle" fontFamily="Georgia,serif" fontSize="82" fontWeight="900" fill="none" stroke={strokeCol} strokeWidth="2.5">{ch}</text>
        </svg>
      )
    }
  }
}
