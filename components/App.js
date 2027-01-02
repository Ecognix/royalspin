'use client'

export function GameHistory({ game }) {
  const [bets, setBets] = useState([])
  const [page, setPage] = useState(0)
  const [totalBets, setTotalBets] = useState(0)
  const [loading, setLoading] = useState(false)
  const u = user()

  const loadBets = async (targetPage = page) => {
    if (!u) return
    setLoading(true)
    try {
      if (u.id) {
        const { data, count, error } = await supabase
          .from('bets')
          .select('*', { count: 'exact' })
          .eq('user_id', u.id)
          .eq('game', game)
          .order('created_at', { ascending: false })
          .range(targetPage * 15, targetPage * 15 + 14)
        if (error) throw error
        if ((data && data.length) || count) {
          setBets(data || [])
          setTotalBets(count || 0)
          return
        }
      }
      const local = (u.bets || []).filter(b => b.g === game)
      const localRows = local.map((b, idx) => ({
        id: 'local-' + idx + '-' + b.t,
        amount: b.a,
        win_amount: b.w,
        created_at: new Date(b.t).toISOString()
      }))
      setTotalBets(localRows.length)
      setBets(localRows.slice(targetPage * 15, targetPage * 15 + 15))
    } catch (e) {
      console.error('loadBets error:', e)
      const local = (u.bets || []).filter(b => b.g === game).map((b, idx) => ({
        id: 'local-' + idx + '-' + b.t,
        amount: b.a,
        win_amount: b.w,
        created_at: new Date(b.t).toISOString()
      }))
      setTotalBets(local.length)
      setBets(local.slice(targetPage * 15, targetPage * 15 + 15))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    setPage(0)
    loadBets(0)
    const onNotif = () => setTimeout(() => { setPage(0); loadBets(0) }, 600)
    window.addEventListener('rs-notify', onNotif)
    return () => window.removeEventListener('rs-notify', onNotif)
  }, [game, u?.id])

  const totalPages = Math.max(1, Math.ceil(totalBets / 15))
  const displayed = bets
  const gameLabel = GAMES.find(([key]) => key === game)?.[1]
    || (game === 'color' ? 'WIN GO' : String(game || 'Game').replace(/[_-]/g, ' ').replace(/^\w/, letter => letter.toUpperCase()))

  return (
    <div className="card" style={{ marginTop: 14, background: 'var(--bg)', borderRadius: 12 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
          <GameWordmark gameKey={game} fallbackLabel={gameLabel} height={24} />
          <b>Bet History</b>
        </span>
        <button onClick={() => loadBets(page)} style={{ padding: '3px 8px', fontSize: 11, background: 'var(--c2)' }}>Refresh</button>
      </div>
      <table style={{ width: '100%', fontSize: 13, borderCollapse: 'collapse' }}>
        <thead>
          <tr style={{ color: 'var(--mut)', borderBottom: '1px solid var(--ln)', textAlign: 'left' }}>
            <th style={{ padding: '6px 4px' }}>Time</th>
            <th style={{ padding: '6px 4px' }}>Bet</th>
            <th style={{ padding: '6px 4px' }}>Result</th>
            <th style={{ padding: '6px 4px', textAlign: 'right' }}>Payout</th>
          </tr>
        </thead>
        <tbody>
          {displayed.map((b, i) => {
            const isWin = (b.win_amount || 0) > (b.amount || 0)
            const net = (b.win_amount || 0) - (b.amount || 0)
            const d = new Date(b.created_at || Date.now())
            const timeStr = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
            return (
              <tr key={b.id || i} style={{ borderBottom: '1px solid rgba(255,255,255,0.04)' }}>
                <td style={{ padding: '7px 4px', color: 'var(--mut)', fontSize: 11 }}>{timeStr}</td>
                <td style={{ padding: '7px 4px' }}>₹{f(b.amount)}</td>
                <td style={{ padding: '7px 4px', fontWeight: 600, color: isWin ? 'var(--ac)' : 'var(--bad)' }}>
                  {isWin ? 'Win' : 'Loss'}
                </td>
                <td style={{ padding: '7px 4px', textAlign: 'right', fontWeight: 700, color: isWin ? 'var(--ac)' : 'var(--bad)' }}>
                  {isWin ? '+' : ''}₹{f(net)}
                </td>
              </tr>
            )
          })}
          {!displayed.length && (
            <tr>
              <td colSpan="4" style={{ textAlign: 'center', padding: '16px 0', color: 'var(--mut)' }}>
                {loading ? 'Loading history...' : 'No bets yet'}
              </td>
            </tr>
          )}
        </tbody>
      </table>

      {totalPages > 1 && (
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 12, paddingTop: 8, borderTop: '1px solid var(--ln)' }}>
          <button 
            disabled={page === 0} 
            onClick={() => { const target = page - 1; setPage(target); loadBets(target) }}
            style={{ padding: '4px 10px', fontSize: 12, borderRadius: 6 }}
          >
            ← Previous
          </button>
          <span style={{ fontSize: 12, color: 'var(--mut)' }}>
            Page {page + 1} of {totalPages}
          </span>
          <button 
            disabled={page >= totalPages - 1} 
            onClick={() => { const target = page + 1; setPage(target); loadBets(target) }}
            style={{ padding: '4px 10px', fontSize: 12, borderRadius: 6 }}
          >
            Next →
          </button>
        </div>
      )}
    </div>
  )
}


import Admin from './Admin'

import { useEffect, useRef, useState } from 'react'

import { 

  db, useDB, getMe, setMe, user, toast, f, 

  signup, login, adminLogin, refreshUser, notifySubscribers,

  createRequest, getAllUsers, getAllBets, getAllRequests,

  updateRequest, updateUser, updateConfig, isAdminPhone, supabase

} from '../lib/supabase-db'

import { tick } from '../lib/tick'

import { GAMES } from './meta'

import { Dice, Limbo, Mines, Keno, Flip, Crash, Color, ColorPeriodTabs } from './Games'
import { SlotExperience } from './Slots'
import { isSlotGame } from '../lib/slot-games.mjs'
import { ArcadeGameShell, isArcadeFullGame } from './ArcadeShell'
import { SiteSplashLoader, SpinMasterLogo, GameWordmark } from './SpinMasterLogo'

import { Wallet, Support, Activity, ActivityHistory, GameStatistics, NotificationCenter, AccountHub, PromotionHub, HubIcon, Vault, Wager, Bonus, Referral, Profile, Settings } from './Pages'



const COMP = {
  dice: Dice, limbo: Limbo, mines: Mines, keno: Keno, flip: Flip, crash: Crash, color: Color,
  fortune_gems: SlotExperience, super_ace: SlotExperience, fruit_mania: SlotExperience, strike_777: SlotExperience, money_coming: SlotExperience
}

const GAME_ART = {
  crash: '/games/aviator.png',
  color: '/games/wingo.png',
  dice: '/games/dice.png',
  mines: '/games/mines.png',
  limbo: '/games/limbo.png',
  keno: '/games/keno.png',
  flip: '/games/flip.png',
  fortune_gems: '/games/fortune-gems.png',
  super_ace: '/games/super-ace.png',
  fruit_mania: '/games/fruit-mania.png',
  strike_777: '/games/strike-777.png',
  money_coming: '/games/money-coming.png'
}

const OTHER_HOME_GAMES = [
  { label: 'Chicken Road 2', image: '/games/chicken-road-2.jpg' },
  { label: 'Chicken Shoot', image: '/games/chicken-shoot.png' },
  { label: 'Vortex', image: '/games/vortex.png' },
  { label: 'Dragon Gems Clash', image: '/games/dragon-gems-clash.png' },
  { label: 'Go Rush', image: '/games/go-rush.png' },
  { label: 'Cricket', image: '/games/cricket.png' },
  { label: 'Penalty Kicks', image: '/games/penalty.png' },
  { label: 'Plinko', image: '/games/plinko.png' },
  { label: 'Rocket', image: '/games/rocket.png' },
  { label: 'Andar Bahar', image: '/games/andar-bahar.png' }
]

const LOTTERY_HOME_GAMES = [
  { gameKey: 'color', label: 'WIN GO', image: '/games/wingo.png' },
  { label: 'K3', image: '/games/k3.png' },
  { label: '5D', image: '/games/5d.png' },
  { label: 'TRX WINGO', image: '/games/trx-wingo.png' }
]

const JILI_HOME_GAMES = [
  { label: 'Super Ace', image: '/games/jili/super-ace.jpg' },
  { label: 'Fortune Gems', image: '/games/jili/fortune-gems.jpg' },
  { label: 'Fortune Gems 2', image: '/games/jili/fortune-gems-2.jpg' },
  { label: 'Golden Empire', image: '/games/jili/golden-empire.jpg' },
  { label: 'Fortune Gems 500', image: '/games/jili/fortune-gems-500.jpg' },
  { label: 'Fortune Garuda 500', image: '/games/jili/fortune-garuda-500.jpg' },
  { label: 'Fortune Gems 3', image: '/games/jili/fortune-gems-3.jpg' },
  { label: 'Super Ace Deluxe', image: '/games/jili/super-ace-deluxe.jpg' },
  { label: 'Jackpot Fishing', image: '/games/jili/jackpot-fishing.jpg' },
  { label: 'Ali Baba', image: '/games/jili/ali-baba.jpg' },
  { label: '7up 7down', image: '/games/jili/7up-7down.jpg' },
  { label: 'Mines', image: '/games/jili/mines.jpg' },
  { label: 'Go Rush', image: '/games/jili/go-rush.jpg' },
  { label: 'Royal Fishing', image: '/games/jili/royal-fishing.jpg' },
  { label: '777', image: '/games/jili/777.jpg' },
  { label: 'Mega Fishing', image: '/games/jili/mega-fishing.jpg' },
  { label: 'Happy Fishing', image: '/games/jili/happy-fishing.jpg' },
  { label: 'Dinosaur Tycoon', image: '/games/jili/dinosaur-tycoon.jpg' },
  { label: 'Golden Bank', image: '/games/jili/golden-bank.jpg' },
  { label: 'Boom Legend', image: '/games/jili/boom-legend.jpg' },
  { label: 'Bombing Fishing', image: '/games/jili/bombing-fishing.jpg' },
  { label: 'Super Rich', image: '/games/jili/super-rich.jpg' },
  { label: 'Lucky Coming', image: '/games/jili/lucky-coming.jpg' },
  { label: 'All-Star Fishing', image: '/games/jili/all-star-fishing.jpg' },
  { label: 'Dinosaur Tycoon II', image: '/games/jili/dinosaur-tycoon-2.jpg' },
  { label: 'Dragon Fortune', image: '/games/jili/dragon-fortune.jpg' },
  { label: 'Lucky Goldbricks', image: '/games/jili/lucky-goldbricks.jpg' },
  { label: 'Lucky Jaguar', image: '/games/jili/lucky-jaguar.jpg' },
  { label: 'Jungle King', image: '/games/jili/jungle-king.jpg' },
  { label: 'Candy Baby', image: '/games/jili/candy-baby.jpg' },
  { label: 'Gold Rush', image: '/games/jili/gold-rush.jpg' },
  { label: 'Twin Wins', image: '/games/jili/twin-wins.jpg' },
  { label: '3 Coin Treasures 2', image: '/games/jili/3-coin-treasures-2.jpg' },
  { label: 'Pharaoh Treasure', image: '/games/jili/pharaoh-treasure.jpg' },
  { label: 'Shōgun', image: '/games/jili/shogun.jpg' }
]

function HomeGameCard({ item, cfg, onOpen, variant = '', hideLabel = false }) {
  const active = Boolean(item.gameKey && cfg.on?.[item.gameKey])
  return (
    <button
      type="button"
      className={`home-game-card ${variant}`}
      onClick={() => active ? onOpen(item.gameKey) : toast(`${item.label} coming soon`)}
      aria-label={active ? `Open ${item.label}` : `${item.label}, coming soon`}
    >
      <img src={item.image} alt="" loading="lazy" />
      {!hideLabel && <span className="home-game-name">{item.label}</span>}
    </button>
  )
}

// Notification system - supports both simple toasts and detailed result cards

export function Notifications() {

  const [notifs, setNotifs] = useState([])

  const [toasts, setToasts] = useState([])
  const [adminTheme, setAdminTheme] = useState(false)



  useEffect(() => {

    const on = (e) => {

      const n = e.detail

      setAdminTheme(Boolean(document.querySelector('.admin-shell')))
      setNotifs((prev) => [...prev, { ...n, id: Date.now() + Math.random() }])

    }

    const onToast = (e) => {

      const id = Date.now() + Math.random()

      setAdminTheme(Boolean(document.querySelector('.admin-shell')))
      setToasts((prev) => [...prev, { id, text: e.detail }])

      setTimeout(() => {

        setToasts((prev) => prev.filter((t) => t.id !== id))

      }, 2500)

    }

    window.addEventListener('rs-notify', on)

    window.addEventListener('rs-toast', onToast)

    return () => {

      window.removeEventListener('rs-notify', on)

      window.removeEventListener('rs-toast', onToast)

    }

  }, [])



  const dismiss = (id) => setNotifs((prev) => prev.filter((n) => n.id !== id))

  return (

    <div className={`player-notification-layer${adminTheme ? ' admin-theme' : ''}`}>

      {notifs.map((n) => (

        <NotificationCard key={n.id} notif={n} onDismiss={() => dismiss(n.id)} />

      ))}

      {toasts.map((t) => (

        <div key={t.id} className={`msg${/coming soon/i.test(String(t.text || '')) ? ' msg-center' : ''}`}>

          {t.text}

        </div>

      ))}

    </div>

  )

}



function WinGoResultCard({ notif, onDismiss }) {
  const isWin = notif.type === 'win'
  const isBalancedLoss = !isWin && notif.balancedSizeBets
  const number = notif.resultNumber
  const resultColor = number === 0
    ? 'Red + Violet'
    : number === 5
      ? 'Green + Violet'
      : number % 2 === 0 ? 'Red' : 'Green'
  const resultTone = number % 2 === 0 ? 'red' : 'green'

  return (
    <div className="win-go-result-overlay">
      <section className={`win-go-result-card ${isWin ? 'win' : 'loss'}`} role="dialog" aria-modal="true" aria-label="WIN GO result">
        <button type="button" className="win-go-result-close" onClick={onDismiss} aria-label="Close result">×</button>
        <div className="win-go-result-medallion" aria-hidden="true">✦</div>
        <h2>{isWin ? 'Congratulations' : isBalancedLoss ? 'Round complete' : 'Sorry'}</h2>
        <div className="win-go-result-tags">
          <span>Lottery result</span>
          <b className={`win-go-result-chip ${resultTone}`}>{resultColor}</b>
          <b className="win-go-result-chip number">{number}</b>
          <b className="win-go-result-chip size">{number >= 5 ? 'Big' : 'Small'}</b>
        </div>
        <div className="win-go-result-payout">
          {isWin && <span>Net win</span>}
          <strong className={isWin ? 'win' : 'loss'}>{notif.message}</strong>
          <small>{notif.periodTitle} · Period #{notif.periodNumber}</small>
          <small>Bet ₹{f(notif.betAmount)} · Return ₹{f(notif.returnAmount)}</small>
        </div>
        <p className="win-go-result-autoclose"><span aria-hidden="true">×</span> Close when you&apos;re ready</p>
      </section>
    </div>
  )
}

function NotificationCard({ notif, onDismiss }) {

  const { type, title, message, details, autoClose = 2000, center = false, resultNumber } = notif

  const [progress, setProgress] = useState(100)

  const isWin = type === 'win'

  

  useEffect(() => {

    if (autoClose && !(center && Number.isInteger(resultNumber))) {

      const startTime = Date.now()

      const duration = autoClose

      const interval = setInterval(() => {

        const elapsed = Date.now() - startTime

        const p = Math.max(0, 100 - (elapsed / duration) * 100)

        setProgress(p)

        if (p <= 0) {

          clearInterval(interval)

          onDismiss()

        }

      }, 50)

      return () => clearInterval(interval)

    }

  }, [autoClose, center, resultNumber, onDismiss])

  

  if (type === 'bet') {

    // Bet placed - simple center toast

    return (

      <div className="msg">{message}</div>

    )

  }

  if (center && Number.isInteger(resultNumber)) {
    return <WinGoResultCard notif={notif} onDismiss={onDismiss} />
  }

  

  // Top card for WIN GO (net result) - overlaps main game card

  if (center) {

    return (

      <div className="winloss-card" style={{

        minWidth: 280,

        maxWidth: '90vw',

        padding: '18px 0 0', 

        textAlign: 'center',

        animation: 'slideDown .3s cubic-bezier(.3,1.6,.5,1)',

        zIndex: 100,

        position: 'fixed',

        top: 'calc(70px + env(safe-area-inset-top,0px))',

        left: '50%',

        transform: 'translateX(-50%)',

        background: 'var(--c1)',
        color: 'var(--tx)',

        borderRadius: '10px',

        boxShadow: '0 8px 24px #000a',

        bottom: 'auto',

        border: '1px solid var(--ln)',

        display: 'flex',

        flexDirection: 'column',

        alignItems: 'center',

        justifyContent: 'center',

        overflow: 'hidden'

      }}>

        <button 

          onClick={onDismiss}

          style={{

            position: 'absolute',

            top: 2,

            right: 2,

            width: 18,

            height: 18,

            border: 'none', background: 'transparent',

            color: 'var(--mut)',

            cursor: 'pointer',

            fontSize: 12,

            lineHeight: 1,

            display: 'flex',

            alignItems: 'center',

            justifyContent: 'center'

          }}

        >×</button>

        <div style={{ fontSize: 16, fontWeight: 700, color: isWin ? 'var(--win)' : 'var(--bad)', marginBottom: 4 }}>

          {isWin ? 'NET PROFIT' : 'NET LOSS'}

        </div>

        <div style={{ fontSize: 12, color: 'var(--mut)', marginBottom: 6, fontWeight: 500 }}>{title}</div>

        <div style={{ fontSize: 22, fontWeight: 800, color: isWin ? 'var(--win)' : 'var(--bad)' }}>

          {message}

        </div>

        {/* Animated timeout progress bar - joined to bottom edge */}

        <div className="winloss-progress" style={{

          height: 3, 

          width: '100%',

          background: 'var(--c2)', 

          overflow: 'hidden',

          marginTop: 14,

          borderRadius: '0 0 10px 10px',

          flexShrink: 0

        }}>

          <div 

            style={{ 

              height: '100%', 

              width: `${progress}%`, 

              background: isWin ? 'var(--win)' : 'var(--bad)',

              transition: 'width 0.05s linear'

            }} 

          />

        </div>

      </div>

    )

  }

  

  // Win/Loss - detailed card at top, overlapping game card (like WIN GO)

  return (

    <div className="winloss-card" style={{

      minWidth: 280,

      maxWidth: '90vw',

      padding: '18px 0 0', 

      textAlign: 'center',

      animation: 'slideDown .3s cubic-bezier(.3,1.6,.5,1)',

      zIndex: 100,

      position: 'fixed',

      top: 'calc(70px + env(safe-area-inset-top,0px))',

      left: '50%',

      transform: 'translateX(-50%)',

      background: 'var(--c1)',
      color: 'var(--tx)',

      borderRadius: '10px',

      boxShadow: '0 8px 24px #000a',

      bottom: 'auto',

      border: '1px solid var(--ln)',

      display: 'flex',

      flexDirection: 'column',

      alignItems: 'center',

      justifyContent: 'center',

      overflow: 'hidden'

    }}>

      <button 

        onClick={onDismiss}

        style={{

          position: 'absolute',

          top: 2,

          right: 2,

          width: 18,

          height: 18,

          border: 'none', background: 'transparent',

          color: 'var(--mut)',

          cursor: 'pointer',

          fontSize: 12,

          lineHeight: 1,

          display: 'flex',

          alignItems: 'center',

          justifyContent: 'center'

        }}

      >×</button>

      <div style={{ fontSize: 16, fontWeight: 700, color: isWin ? 'var(--win)' : 'var(--bad)', marginBottom: 4 }}>

        {isWin ? 'WIN' : 'LOSS'}

      </div>

      <div style={{ fontSize: 12, color: 'var(--mut)', marginBottom: 6, fontWeight: 500 }}>{title}</div>

      <div style={{ fontSize: 22, fontWeight: 800, color: isWin ? 'var(--win)' : 'var(--bad)' }}>

        {isWin ? '+' : ''}₹{message.replace(/[^0-9.]/g, '')}

      </div>

      {details && <div style={{ fontSize: 11, color: 'var(--mut)', lineHeight: 1.3, fontWeight: 400, marginTop: 6 }}>{details}</div>}

      {/* Animated timeout progress bar - joined to bottom edge */}

      <div style={{ 

        height: 3, 

        width: '100%',

        background: 'var(--c2)', 

        overflow: 'hidden',

        marginTop: 14,

        borderRadius: '0 0 10px 10px',

        flexShrink: 0

      }}>

        <div 

          style={{ 

            height: '100%', 

            width: `${progress}%`, 

            background: isWin ? 'var(--win)' : 'var(--bad)',

            transition: 'width 0.05s linear'

          }} 

        />

      </div>

    </div>

  )

}



// Mount gate: the data layer reads localStorage, so nothing renders on the server.

export default function App() {

  const [ok, setOk] = useState(false)
  const [bootDone, setBootDone] = useState(false)

  useEffect(() => {
    setOk(true)
    const blockGesture = (e) => e.preventDefault()
    const blockCtrlWheel = (e) => {
      if (e.ctrlKey || e.metaKey) e.preventDefault()
    }
    // Keep touch scrolling 100% native/compositor-driven (no non-passive touchmove/touchend
    // listeners that break vertical scrolling over cards on mobile browsers).
    // Pinch & double-tap zoom are blocked via viewport meta + CSS touch-action: pan-y.
    document.addEventListener('gesturestart', blockGesture, { passive: false })
    document.addEventListener('gesturechange', blockGesture, { passive: false })
    document.addEventListener('wheel', blockCtrlWheel, { passive: false })
    return () => {
      document.removeEventListener('gesturestart', blockGesture)
      document.removeEventListener('gesturechange', blockGesture)
      document.removeEventListener('wheel', blockCtrlWheel)
    }
  }, [])

  if (!ok || !bootDone) {
    return <><SiteSplashLoader onDone={() => setBootDone(true)} /><Notifications /></>
  }

  return <><Main /><Notifications /></>

}



function Auth({ onIn }) {

  const [m, setM] = useState('login')

  const [ph, setPh] = useState('')

  const [pw, setPw] = useState('')

  const [cp, setCp] = useState('')

  const [un, setUn] = useState('')

  const [referralCode, setReferralCode] = useState(() => (
    typeof window === 'undefined' ? '' : new URLSearchParams(window.location.search).get('ref') || ''
  ))

  const [loading, setLoading] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)



  async function go() {

    setLoading(true)

    try {

      if (m === 'signup') {

        if (!/^\d{10}$/.test(ph)) return toast('Enter a 10 digit number')

        if (pw.length < 6) return toast('Password min 6 characters')

        if (pw !== cp) return toast('Passwords do not match')

        if (un && un.length < 3) return toast('Username min 3 characters')

        if (isAdminPhone(ph)) return toast('Cannot register as admin')

        

        const res = await signup(ph, pw, un || undefined, referralCode.trim() || undefined)

        if (res.error) return toast(res.error)

        setMe(ph, res.user); onIn(ph)

      } else {

        const res = await login(ph, pw)

        if (res.error) return toast(res.error)

        setMe(ph, res.user); onIn(ph)

      }

    } finally {

      setLoading(false)

    }

  }



  return (
    <div className="auth-screen">
      <section className="auth-panel">
        <div className="auth-brand">
          <SpinMasterLogo size="sm" />
        </div>
        <div className="auth-intro">
          <h1>{m === 'login' ? 'Welcome back' : 'Join SpinMaster'}</h1>
          <p>{m === 'login' ? 'Sign in with your phone number to continue.' : 'Create your account with a phone number.'}</p>
        </div>

        <div className="auth-form">
          <div className="auth-switch" role="tablist" aria-label="Account access">
            <button type="button" role="tab" aria-selected={m === 'login'} className={m === 'login' ? 'selected' : ''} onClick={() => setM('login')}>Log in</button>
            <button type="button" role="tab" aria-selected={m === 'signup'} className={m === 'signup' ? 'selected' : ''} onClick={() => setM('signup')}>Register</button>
          </div>

          <form onSubmit={(event) => { event.preventDefault(); go() }}>
            <label className="auth-label" htmlFor="auth-phone">Phone number</label>
            <div className="auth-phone">
              <span>+91</span>
              <input
                id="auth-phone"
                inputMode="numeric"
                autoComplete="tel-national"
                maxLength={10}
                placeholder="Enter 10 digit number"
                value={ph}
                onChange={(event) => setPh(event.target.value.replace(/\D/g, '').slice(0, 10))}
              />
            </div>

            {m === 'signup' && (
              <>
                <label className="auth-label" htmlFor="auth-username">Username <span>(optional)</span></label>
                <input id="auth-username" className="auth-input" autoComplete="username" placeholder="Choose a username" value={un} onChange={(event) => setUn(event.target.value.trim())} />
              </>
            )}

            <label className="auth-label" htmlFor="auth-password">{m === 'login' ? 'Password' : 'Set password'}</label>
            <div className="auth-password">
              <input
                id="auth-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete={m === 'login' ? 'current-password' : 'new-password'}
                placeholder={m === 'login' ? 'Enter your password' : 'At least 6 characters'}
                value={pw}
                onChange={(event) => setPw(event.target.value)}
              />
              <button type="button" onClick={() => setShowPassword(value => !value)} aria-label={showPassword ? 'Hide password' : 'Show password'}>{showPassword ? 'Hide' : 'Show'}</button>
            </div>

            {m === 'signup' && (
              <>
                <label className="auth-label" htmlFor="auth-confirm">Confirm password</label>
                <div className="auth-password">
                  <input
                    id="auth-confirm"
                    type={showConfirmPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    placeholder="Enter your password again"
                    value={cp}
                    onChange={(event) => setCp(event.target.value)}
                  />
                  <button type="button" onClick={() => setShowConfirmPassword(value => !value)} aria-label={showConfirmPassword ? 'Hide password' : 'Show password'}>{showConfirmPassword ? 'Hide' : 'Show'}</button>
                </div>
                <label className="auth-label" htmlFor="auth-referral">Invite code <span>(optional)</span></label>
                <input id="auth-referral" className="auth-input" placeholder="Enter invite code" value={referralCode} onChange={(event) => setReferralCode(event.target.value.trim())} />
              </>
            )}

            <button className="auth-submit" type="submit" disabled={loading}>
              {loading ? 'Please wait…' : m === 'login' ? 'Log in' : 'Create account'}
            </button>
          </form>

          <p className="auth-footnote">
            {m === 'login' ? 'New to SpinMaster 123?' : 'Already have an account?'}
            <button type="button" onClick={() => setM(m === 'login' ? 'signup' : 'login')}>
              {m === 'login' ? 'Create account' : 'Log in'}
            </button>
          </p>
        </div>
      </section>
    </div>
  )

}



function Main() {
  const D = useDB()
  const cfg = D?.cfg || {}

  const [me, setM] = useState(() => getMe())
  const [view, setView] = useState(() => {
    if (typeof window !== 'undefined') {
      return sessionStorage.getItem('rs-view') || 'home'
    }
    return 'home'
  })
  const recentListRef = useRef(null)
  const bannerTouchX = useRef(0)
  const [bannerIdx, setBannerIdx] = useState(0)
  const [popupStep, setPopupStep] = useState(() => {
    if (typeof window !== 'undefined' && getMe() && !sessionStorage.getItem('rs-popups-seen')) {
      return 1
    }
    return 0
  })

  useEffect(() => {
    if (view !== 'home') return
    const timer = setInterval(() => {
      setBannerIdx((prev) => (prev + 1) % 3)
    }, 3800)
    return () => clearInterval(timer)
  }, [view])
  const [game, setGame] = useState(() => {
    if (typeof window !== 'undefined') {
      return sessionStorage.getItem('rs-game') || null
    }
    return null
  })
  const [colorPeriodKey, setColorPeriodKey] = useState('wgo_30')

  const [amt, setAmt] = useState(10)
  const [walletTab, setWalletTab] = useState('d')
  const [activityTab, setActivityTab] = useState('bets')
  const [messageTab, setMessageTab] = useState('notifications')

  useEffect(() => {
    const iv1 = setInterval(tick, 200)
    const iv2 = setInterval(refreshUser, 3000)
    const onKicked = (e) => {
      const msg = e?.detail || 'Your account was logged in from another device or browser.'
      fetch('/api/auth/session?role=player', { method: 'DELETE' }).catch(() => {})
      setMe(null)
      setM(null)
      if (typeof window !== 'undefined') {
        sessionStorage.removeItem('rs-view')
        sessionStorage.removeItem('rs-game')
      }
      setView('home')
      toast(msg)
    }
    window.addEventListener('rs-session-kicked', onKicked)
    return () => {
      clearInterval(iv1)
      clearInterval(iv2)
      window.removeEventListener('rs-session-kicked', onKicked)
    }
  }, [])

  // Instant Realtime balance sync upon admin deposit/withdrawal approval
  useEffect(() => {
    const curPhone = getMe()
    if (!curPhone) return
    const channel = supabase
      .channel('user-bal-sync-' + curPhone)
      .on('postgres_changes', {
        event: 'UPDATE',
        schema: 'public',
        table: 'users',
        filter: 'phone=eq.' + curPhone
      }, (payload) => {
        if (payload?.new) {
          const freshUser = payload.new
          if (typeof window !== 'undefined') {
            const localToken = sessionStorage.getItem('rs-session-token')
            if (localToken && freshUser.session_token && freshUser.session_token !== localToken) {
              window.dispatchEvent(new CustomEvent('rs-session-kicked', {
                detail: 'Your account was logged in from another device or browser.'
              }))
              return
            }
          }
          const cur = user()
          if (cur) {
            cur.balance = Number(freshUser.balance)
            cur.bonus_balance = Number(freshUser.bonus_balance || 0)
            cur.bonus_needed = Number(freshUser.bonus_needed || 0)
            cur.is_admin = freshUser.is_admin
            if (typeof window !== 'undefined') {
              sessionStorage.setItem('rs-user', JSON.stringify(cur))
            }
          }
          notifySubscribers()
        }
      })
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [me])

  const u = me ? user() : null

  if (me && !u) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 14, background: '#f7f8ff' }}>
        <SpinMasterLogo size="md" centered />
        <div style={{ color: '#768096', fontSize: 13 }}>Loading account...</div>
      </div>
    )
  }

  if (!u) return <Auth onIn={(val) => { setM(val); if (typeof window !== 'undefined') sessionStorage.removeItem('rs-popups-seen'); setPopupStep(1) }} />

  

  const isAdmin = u.is_admin === true

  const go = (v, g) => {
    setView(v)
    if (g !== undefined) setGame(g)
    if (typeof window !== 'undefined') {
      sessionStorage.setItem('rs-view', v)
      if (g) sessionStorage.setItem('rs-game', g)
      else if (v !== 'game') sessionStorage.removeItem('rs-game')
      window.scrollTo(0, 0)
      document.documentElement.scrollTop = 0
      document.body.scrollTop = 0
    }
  }

  const openGame = (gameKey) => {
    if (gameKey === 'color') {
      toast('Win Go — Coming Soon!')
      go('game', 'color')
      return
    }
    go('game', gameKey)
  }

  const openWallet = (tab = 'd') => {
    setWalletTab(tab)
    go('wallet')
  }

  const openActivity = (tab = 'bets') => {
    setActivityTab(tab)
    go('history')
  }

  const openMessages = (tab = 'notifications') => {
    setMessageTab(tab)
    go('messages')
  }

  const openSupport = () => {
    go('support')
  }

  const logout = async () => {
    try {
      const response = await fetch('/api/auth/session?role=player', { method: 'DELETE' })
      if (!response.ok) throw new Error(`Session logout failed (${response.status})`)
    } catch (error) {
      console.error('Player session logout error:', error)
    } finally {
      setMe(null)
      setM(null)
      if (typeof window !== 'undefined') {
        sessionStorage.removeItem('rs-view')
        sessionStorage.removeItem('rs-game')
      }
      setView('home')
    }
  }

  const Game = COMP[game]
  const inSlotFullPage = view === 'game' && isSlotGame(game)
  if (inSlotFullPage) {
    return <SlotExperience key={game} game={game} onBack={() => go('home', null)} />
  }
  if (view === 'game' && game === 'color') {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 16, padding: 24, background: '#f7f8ff', color: '#1e2637', textAlign: 'center' }}>
        <img src="/games/logos/color-logo.svg" alt="WIN GO" style={{ maxWidth: 200, maxHeight: 72, objectFit: 'contain' }} />
        <h2 style={{ margin: 0, fontSize: 22, color: '#f95959', letterSpacing: 1 }}>COMING SOON</h2>
        <p style={{ margin: 0, color: '#768096', fontSize: 13 }}>Win Go is temporarily unavailable and will be back shortly.</p>
        <button type="button" className="p" style={{ minWidth: 160, background: 'linear-gradient(90deg, #f95959, #ff7a74)', color: '#fff' }} onClick={() => go('home', null)}>← Back to Home</button>
      </div>
    )
  }
  const inArcadeFullPage = view === 'game' && isArcadeFullGame(game) && Boolean(Game)
  if (inArcadeFullPage) {
    return (
      <ArcadeGameShell
        key={game}
        game={game}
        balance={u.hide_balance ? '••••' : `₹${f(u.balance)}`}
        onBack={() => go('home', null)}
        onWallet={() => openWallet('d')}
      >
        <div className="arcade-stage-card">
          {game === 'color' && <ColorPeriodTabs value={colorPeriodKey} onChange={setColorPeriodKey} />}
          {game !== 'color' && (
          <div className="arcade-bet-panel">
            <div className="arcade-bet-head">
              <label>Bet amount</label>
              <span className="arcade-edge-pill">Edge {cfg.edge?.[game] || 0}%</span>
            </div>
            <div className="row">
              <input type="number" min="1" max="100000" value={amt} onChange={(e) => setAmt(e.target.value)} />
              <button type="button" onClick={() => setAmt(Math.max(1, Math.floor((+amt || 10) / 2)))}>½</button>
              <button type="button" onClick={() => setAmt((+amt || 10) * 2)}>2×</button>
            </div>
            <div className="row arcade-quick-bets">
              {[10, 50, 100, 500, 1000].map(v => (
                <button key={v} type="button" onClick={() => setAmt(v)}>₹{v}</button>
              ))}
              <button type="button" onClick={() => setAmt(Math.min(100000, Math.floor(u?.balance || 10)))}>Max</button>
            </div>
          </div>
          )}
          <div className="arcade-game-mount">
            <Game key={game} amt={amt} periodKey={colorPeriodKey} />
          </div>
          {game !== 'color' && <GameHistory game={game} />}
        </div>
      </ArcadeGameShell>
    )
  }
  const scrollRecentGames = direction => {
    const list = recentListRef.current
    if (list) list.scrollBy({ left: direction * Math.max(list.clientWidth * 0.8, 160), behavior: 'smooth' })
  }
  const recentGames = GAMES
    .filter(([gameKey]) => gameKey !== 'color')
    .map(([gameKey, label]) => ({
      gameKey, label, image: GAME_ART[gameKey]
    }))
  const slotGames = GAMES
    .filter(([gameKey]) => isSlotGame(gameKey))
    .map(([gameKey, label]) => ({ gameKey, label, image: GAME_ART[gameKey] }))
  const workingMainGames = GAMES
    .filter(([gameKey]) => gameKey !== 'color' && !isSlotGame(gameKey))
    .map(([gameKey, label]) => ({ gameKey, label, image: GAME_ART[gameKey] }))
  const mainGames = [...workingMainGames, ...OTHER_HOME_GAMES.slice(0, 4)]
  const allGames = [
    ...slotGames,
    ...workingMainGames,
    ...OTHER_HOME_GAMES
  ]

  

  return (

    <>

      <div className={`${view === 'admin' ? 'player-shell admin-shell' : 'player-shell'}${view === 'support' ? ' support-fullscreen' : ''}`}>

      {view !== 'admin' && view !== 'support' && <header className="player-header">

        <span className="logo" style={{ cursor: 'pointer', display: 'inline-flex', alignItems: 'center' }} onClick={() => go('home')}><SpinMasterLogo size="sm" /></span>

        <div className="player-header-actions">
          <button className="player-balance" type="button" onClick={() => openWallet('d')}>
            <span className="wallet-pill-icon" aria-hidden="true">₹</span>
            <b className="wallet-pill-amount">{u.hide_balance ? '••••' : `₹${f(u.balance)}`}</b>
            <span className="wallet-pill-plus" aria-hidden="true">+</span>
          </button>
          <button className="player-account-button" type="button" onClick={() => openMessages('notifications')} aria-label="Notifications and announcements"><HubIcon name="notifications" /></button>
        </div>

      </header>}

      <main className={view === 'admin' ? '' : 'player-main'}>

        {view === 'home' && <div className="home-page">
          <div className="home-top-hub">
            <button type="button" className="home-notice-bar" onClick={() => openMessages('announcements')}>
              <span className="home-notice-icon" aria-hidden="true">
                <svg viewBox="0 0 24 24" fill="currentColor" width="16" height="16">
                  <path d="M3 10v4h4l5 4V6L7 10H3zm13.5 2c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02zM14 3.23v2.06c2.89.86 5 3.54 5 6.71s-2.11 5.85-5 6.71v2.06c4.01-.91 7-4.49 7-8.77s-2.99-7.86-7-8.77z" />
                </svg>
              </span>
              <span className="home-notice-marquee">
                <span>
                  {cfg.announcements?.[0]?.body || 'Players registered on this platform enjoy instant UPI deposits, 24/7 customer support, and fast withdrawals.'}
                </span>
              </span>
            </button>

            <div
              className="home-banner-carousel"
              onTouchStart={(e) => { bannerTouchX.current = e.touches[0]?.clientX || 0 }}
              onTouchEnd={(e) => {
                const dx = (e.changedTouches[0]?.clientX || 0) - bannerTouchX.current
                if (Math.abs(dx) > 36) {
                  setBannerIdx((prev) => (dx < 0 ? (prev + 1) % 3 : (prev + 2) % 3))
                }
              }}
            >
              <div className="home-banner-viewport">
                <div className="home-banner-track" style={{ transform: `translateX(-${bannerIdx * 100}%)` }}>
                  <button type="button" className="home-promo-banner is-festival" onClick={() => go('bonus')}>
                    <div className="home-promo-sparkles" aria-hidden="true">✦ ❄ ✦</div>
                    <div className="home-promo-badge">SPINMASTER 123</div>
                    <div className="home-promo-title">Festival &amp; New Year Bonus</div>
                    <div className="home-promo-sub">Daily Cumulative Recharge Bonus</div>
                  </button>

                  <button type="button" className="home-promo-banner is-mission" onClick={() => go('activity')}>
                    <div className="home-promo-art" aria-hidden="true">
                      <svg viewBox="0 0 64 64" width="54" height="54">
                        <circle cx="32" cy="32" r="24" fill="#fff" opacity="0.95" />
                        <circle cx="32" cy="32" r="17" fill="#f95959" />
                        <circle cx="32" cy="32" r="10" fill="#fff" />
                        <circle cx="32" cy="32" r="4.5" fill="#f95959" />
                        <path d="M48 14 L34 28" stroke="#ffd43b" strokeWidth="3.5" strokeLinecap="round" />
                        <polygon points="48,14 55,11 52,18" fill="#ffd43b" />
                      </svg>
                    </div>
                    <div className="home-promo-copy">
                      <div className="home-promo-badge">DAILY EVENT</div>
                      <div className="home-promo-title">Mission Rewards</div>
                      <div className="home-promo-sub">Play Daily &amp; Claim Cashback</div>
                    </div>
                  </button>

                  <button type="button" className="home-promo-banner is-affiliate" onClick={() => go('referral')}>
                    <div className="home-promo-art" aria-hidden="true">
                      <svg viewBox="0 0 64 64" width="54" height="54">
                        <circle cx="32" cy="22" r="9" fill="#ffd43b" />
                        <path d="M16 48 C16 37 48 37 48 48" fill="#fff" opacity="0.92" />
                        <circle cx="15" cy="27" r="6" fill="#ffe066" opacity="0.85" />
                        <circle cx="49" cy="27" r="6" fill="#ffe066" opacity="0.85" />
                      </svg>
                    </div>
                    <div className="home-promo-copy">
                      <div className="home-promo-badge">PARTNER PROGRAM</div>
                      <div className="home-promo-title">Affiliate Program</div>
                      <div className="home-promo-sub">Invite &amp; Earn Up to 5% Bonus</div>
                    </div>
                  </button>
                </div>
              </div>
              <div className="home-banner-dots" aria-label="Banner slides">
                {[0, 1, 2].map((idx) => (
                  <button
                    key={idx}
                    type="button"
                    aria-label={`Show banner ${idx + 1}`}
                    className={bannerIdx === idx ? 'active' : ''}
                    onClick={() => setBannerIdx(idx)}
                  />
                ))}
              </div>
            </div>

            <div className="home-wallet-actions">
              <button type="button" className="home-wallet-btn is-withdraw" onClick={() => openWallet('w')}>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" width="16" height="16" aria-hidden="true">
                  <path d="M12 19V5M5 12l7-7 7 7" />
                </svg>
                <span>Withdraw</span>
              </button>
              <button type="button" className="home-wallet-btn is-deposit" onClick={() => openWallet('d')}>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" width="16" height="16" aria-hidden="true">
                  <path d="M12 5v14M5 12l7 7 7-7" />
                </svg>
                <span>Deposit</span>
              </button>
            </div>

            <div className="home-feature-cards">
              <button type="button" className="home-feature-card is-wheel" onClick={() => toast('Wheel of Fortune coming soon')}>
                <span className="home-feature-art" aria-hidden="true">
                  <svg viewBox="0 0 64 64" width="48" height="48">
                    <circle cx="32" cy="32" r="28" fill="#ffe066" stroke="#fff" strokeWidth="3" />
                    <path d="M32 32 L32 6 A26 26 0 0 1 55 19 Z" fill="#f95959" />
                    <path d="M32 32 L55 19 A26 26 0 0 1 55 45 Z" fill="#fbbf24" />
                    <path d="M32 32 L55 45 A26 26 0 0 1 32 58 Z" fill="#a855f7" />
                    <path d="M32 32 L32 58 A26 26 0 0 1 9 45 Z" fill="#f95959" />
                    <path d="M32 32 L9 45 A26 26 0 0 1 9 19 Z" fill="#fbbf24" />
                    <path d="M32 32 L9 19 A26 26 0 0 1 32 6 Z" fill="#ec4899" />
                    <circle cx="32" cy="32" r="7" fill="#fff" stroke="#f95959" strokeWidth="2.5" />
                  </svg>
                </span>
                <b>Wheel<br />of fortune</b>
              </button>

              <button type="button" className="home-feature-card is-vip" onClick={() => toast('VIP privilege coming soon')}>
                <span className="home-feature-art" aria-hidden="true">
                  <svg viewBox="0 0 64 64" width="48" height="48">
                    <path d="M10 46 L14 20 L25 32 L32 14 L39 32 L50 20 L54 46 Z" fill="#ffd43b" stroke="#fff5b8" strokeWidth="2" strokeLinejoin="round" />
                    <rect x="10" y="46" width="44" height="7" rx="3.5" fill="#f59f00" />
                    <circle cx="32" cy="13" r="3.5" fill="#fff" />
                    <circle cx="13" cy="19" r="3" fill="#fff" />
                    <circle cx="51" cy="19" r="3" fill="#fff" />
                  </svg>
                </span>
                <b>VIP<br />privilege</b>
              </button>
            </div>
          </div>

          <section className="home-section">
            <div className="home-section-heading home-section-heading-with-actions">
              <h3>Recent</h3>
              <div className="home-section-actions">
                <button type="button" className="home-scroll-button" aria-label="Scroll recent games left" onClick={() => scrollRecentGames(-1)}>‹</button>
                <button type="button" className="home-scroll-button" aria-label="Scroll recent games right" onClick={() => scrollRecentGames(1)}>›</button>
              </div>
            </div>
            <div className="recent-game-list" ref={recentListRef}>
              {recentGames.map(item => <HomeGameCard key={item.gameKey} item={item} cfg={cfg} onOpen={openGame} variant="recent-game-card" />)}
            </div>
          </section>

          <section className="home-section slots-showcase-section">
            <div className="home-section-heading home-section-heading-with-actions">
              <h3 className="slots-section-title"><span className="slots-crown-pill">777</span>Slots</h3>
              <span className="slots-section-badge">5 HOT GAMES</span>
            </div>
            <div className="slots-home-grid">
              {slotGames.map(item => (
                <HomeGameCard key={item.gameKey} item={item} cfg={cfg} onOpen={openGame} variant="slot-home-card" />
              ))}
            </div>
          </section>

          <section className="home-section jili-showcase-section">
            <div className="home-section-heading home-section-heading-with-actions">
              <h3 className="slots-section-title"><span className="slots-crown-pill">JILI</span>Games</h3>
              <span className="slots-section-badge">35 GAMES</span>
            </div>
            <div className="jili-home-grid">
              {JILI_HOME_GAMES.map((item) => (
                <HomeGameCard key={item.label} item={item} cfg={cfg} onOpen={openGame} variant="jili-home-card" hideLabel />
              ))}
            </div>
          </section>

          <section className="home-section">
            <div className="home-section-heading home-section-heading-with-actions">
              <h3>Originals</h3>
              <button type="button" className="home-view-more" onClick={() => go('all-games')}>View more <span aria-hidden="true">→</span></button>
            </div>
            <div className="home-game-grid">
              {mainGames.map((item, index) => <HomeGameCard key={item.gameKey || item.image + index} item={item} cfg={cfg} onOpen={openGame} />)}
            </div>
          </section>

          <section className="home-section">
            <div className="lottery-section-heading">
              <img src="/games/lottery-logo.svg" alt="" />
              <div><h3>Lottery</h3><p>Number draw games and prediction rounds.</p></div>
            </div>
            <div className="home-game-grid lottery-game-grid">
              {LOTTERY_HOME_GAMES.map(item => <HomeGameCard key={item.label} item={item} cfg={cfg} onOpen={openGame} variant="lottery-game-card" />)}
            </div>
          </section>
        </div>}

        {view === 'all-games' && <section className="home-section all-games-page">
          <div className="all-games-title">
            <button type="button" onClick={() => go('home')}>← Home</button>
            <h2>All Games</h2>
          </div>
          <div className="home-game-grid">
            {allGames.map((item, index) => <HomeGameCard key={item.gameKey || item.image + index} item={item} cfg={cfg} onOpen={openGame} />)}
          </div>
        </section>}

        {view === 'game' && Game && <>

          <button onClick={() => go('home', null)}>← Games</button>

          <div className="card" style={{ marginTop: 10 }}>

            <b>{GAMES.find((g) => g[0] === game)[1]}</b><p className="small">House edge {cfg.edge?.[game] || 0}%</p>
            {game === 'color' && <ColorPeriodTabs value={colorPeriodKey} onChange={setColorPeriodKey} />}

                        <label>Bet amount</label>
            <div className="row">
              <input type="number" min="1" max="100000" value={amt} onChange={(e) => setAmt(e.target.value)} />
              <button type="button" onClick={() => setAmt(Math.max(1, Math.floor((+amt || 10) / 2)))}>½</button>
              <button type="button" onClick={() => setAmt((+amt || 10) * 2)}>2×</button>
            </div>
            <div className="row" style={{ marginTop: 6, flexWrap: 'wrap', gap: 6 }}>
              {[10, 50, 100, 500, 1000].map(v => (
                <button key={v} type="button" style={{ padding: '4px 10px', fontSize: 12, flex: '1 1 auto' }} onClick={() => setAmt(v)}>
                  ₹{v}
                </button>
              ))}
              <button type="button" style={{ padding: '4px 10px', fontSize: 12, flex: '1 1 auto' }} onClick={() => setAmt(Math.min(100000, Math.floor(u?.balance || 10)))}>
                Max
              </button>
            </div>

            <div style={{ marginTop: 10 }}>
              <Game key={game} amt={amt} periodKey={colorPeriodKey} />
            </div>
            {game !== 'color' && <GameHistory game={game} />}

          </div></>}

        {view === 'wallet' && <Wallet u={u} me={me} initialTab={walletTab} onSupport={openSupport} />}

        {view === 'vault' && <Vault u={u} />}

        {view === 'wager' && <Wager u={u} me={me} />}

        {view === 'bonus' && <Bonus u={u} />}

        {view === 'messages' && <NotificationCenter u={u} announcements={cfg.announcements || []} initialTab={messageTab} />}

        {view === 'referral' && <Referral u={u} />}

        {view === 'profile' && <Profile u={u} me={me} />}

        {view === 'settings' && <Settings u={u} onLogout={logout} />}

        {view === 'admin' && <Admin u={u} />}

        {view === 'activity' && <Activity u={u} onNavigate={go} />}

        {view === 'history' && <ActivityHistory u={u} initialTab={activityTab} />}

        {view === 'gameStats' && <GameStatistics u={u} onBack={() => go('account')} />}

        {view === 'promotion' && <PromotionHub u={u} onNavigate={go} onSupport={openSupport} />}

        {view === 'support' && <Support u={u} onBack={() => go('home')} />}

        {view === 'account' && (
          <AccountHub
            u={u}
            isAdmin={isAdmin}
            onWallet={openWallet}
            onActivity={openActivity}
            onNavigate={go}
            onMessages={openMessages}
            onSupport={openSupport}
            onLogout={logout}
          />
        )}

      </main>

      {!isAdmin && view !== 'support' && (
        <button type="button" className="support-launcher" onClick={openSupport} aria-label="Open customer support">
          <HubIcon name="support" />
        </button>
      )}

      {!isAdmin && view !== 'admin' && popupStep > 0 && (
        <div
          className="welcome-popup-overlay"
          role="dialog"
          aria-modal="true"
          aria-label="Platform announcement"
          onClick={() => {
            if (popupStep < 3) setPopupStep(popupStep + 1)
            else {
              setPopupStep(0)
              if (typeof window !== 'undefined') sessionStorage.setItem('rs-popups-seen', '1')
            }
          }}
        >
          <div className="welcome-popup-card" onClick={(e) => e.stopPropagation()}>
            <div className="welcome-popup-head">
              {popupStep === 1 && 'SPECIAL RECHARGE BONUS 🎁'}
              {popupStep === 2 && 'SpinMaster 123 Official Updates'}
              {popupStep === 3 && 'SCAM ALERT'}
            </div>

            <div className="welcome-popup-body">
              {popupStep === 1 && (
                <div className="welcome-poster-recharge">
                  <div className="welcome-poster-brand">SPINMASTER 123</div>
                  <div className="welcome-poster-headline">SPECIAL<br />RECHARGE BONUS</div>
                  <div className="welcome-poster-ribbon">Celebrate &amp; Win More</div>
                  <div className="welcome-poster-medallion">
                    <strong>5%</strong>
                    <span>EXTRA</span>
                  </div>
                  <p className="welcome-poster-desc">Get 5% extra bonus on every recharge!</p>
                  <button
                    type="button"
                    className="welcome-poster-cta"
                    onClick={() => {
                      setPopupStep(0)
                      if (typeof window !== 'undefined') sessionStorage.setItem('rs-popups-seen', '1')
                      openWallet('d')
                    }}
                  >
                    DEPOSIT NOW
                  </button>
                  <div className="welcome-poster-strip">Instant UPI &amp; USDT Top-Up</div>
                </div>
              )}

              {popupStep === 2 && (
                <div className="welcome-info-sheet">
                  <span className="welcome-info-pill">OFFICIAL INFORMATION</span>
                  <h3>SpinMaster 123 Official Updates</h3>
                  <p className="welcome-info-lead">Follow official channels for the latest news, security notices, and reward events.</p>

                  <div className="welcome-info-box">
                    <b>24/7 Official Support</b>
                    <p>Contact our in-app customer support for instant help with deposits, withdrawals, and account updates.</p>
                    <button
                      type="button"
                      className="welcome-info-action"
                      onClick={() => {
                        setPopupStep(0)
                        if (typeof window !== 'undefined') sessionStorage.setItem('rs-popups-seen', '1')
                        openSupport()
                      }}
                    >
                      OPEN OFFICIAL SUPPORT
                    </button>
                  </div>

                  <div className="welcome-info-box">
                    <b>Beware of Fake Websites</b>
                    <p>Fake websites and impersonators may pretend to be SpinMaster 123. Always verify you are on the official platform.</p>
                    <span className="welcome-info-badge">VERIFIED OFFICIAL APP</span>
                  </div>
                </div>
              )}

              {popupStep === 3 && (
                <div className="welcome-info-sheet">
                  <span className="welcome-info-pill">SECURITY NOTICE</span>
                  <h3>Scam Alert</h3>
                  <p className="welcome-info-lead">Protect your account, OTP, and funds.</p>

                  <div className="welcome-info-box">
                    <b>Withdrawal Security Warning</b>
                    <div className="welcome-scam-list">
                      <div><span>1</span><p>SpinMaster 123 will <strong>never ask for your OTP</strong> to receive or process a UPI withdrawal.</p></div>
                      <div><span>2</span><p>Never share your OTP, password, PIN, or security codes with anyone claiming to be staff.</p></div>
                      <div><span>3</span><p>Ignore calls or messages asking for your OTP. Follow instructions only inside the official app.</p></div>
                    </div>
                  </div>

                  <div className="welcome-info-box">
                    <b>Beware of Calls &amp; Messages</b>
                    <p>SpinMaster 123 will never contact you privately to ask you to transfer money. <strong>Do not follow their instructions — it is a scam.</strong></p>
                  </div>
                </div>
              )}
            </div>

            <div className="welcome-popup-foot">
              <button
                type="button"
                className="welcome-popup-confirm"
                onClick={() => {
                  if (popupStep < 3) setPopupStep(popupStep + 1)
                  else {
                    setPopupStep(0)
                    if (typeof window !== 'undefined') sessionStorage.setItem('rs-popups-seen', '1')
                  }
                }}
              >
                Confirm
              </button>
            </div>
          </div>
        </div>
      )}

      {view !== 'admin' && view !== 'support' && (
        <nav className="player-nav sm-floating-nav" aria-label="Main navigation">
          {[
            ['activity', 'activity', 'Activity'],
            ['wallet', 'wallet', 'Wallet'],
            ['home', 'home', 'Home'],
            ['promotion', 'promotion', 'Bonus'],
            ['account', 'account', 'Profile']
          ].map(([destination, icon, label]) => {
            const active = destination === 'home'
              ? ['home', 'game', 'all-games'].includes(view)
              : destination === 'wallet'
                ? ['wallet', 'vault'].includes(view)
                : destination === 'activity'
                  ? ['activity', 'history'].includes(view)
                  : destination === 'promotion'
                    ? ['promotion', 'referral', 'bonus'].includes(view)
                    : ['account', 'wager', 'profile', 'settings', 'gameStats', 'messages', 'support'].includes(view)
            return (
              <button
                key={destination}
                aria-label={label}
                className={`${active ? 'active' : ''}${destination === 'home' ? ' nav-center-home' : ''}`}
                onClick={() => destination === 'wallet' ? openWallet('d') : go(destination)}
              >
                <span><HubIcon name={icon} /></span>
                {destination !== 'home' && <small>{label}</small>}
              </button>
            )
          })}
        </nav>
      )}

      </div>
    </>

  )

}
