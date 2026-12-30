'use client'
import { useEffect, useRef, useState } from 'react'
import {
  useDB, place, pay, cancelCrashBet, toast, notify, notifySubscribers, f, user, supabase,
} from '../lib/supabase-db'
import { resolveColorPeriod } from '../lib/tick'
import {
  E, rnd, BETW, G, BLK, sched, cstate, cpOf, crashMult, COLOR_PERIODS,
  colorPeriodDetails, colorPeriodId, colorPeriodInfo, colorResult, colorResultCache, ballClass
} from '../lib/fair'
import { adjustOutcomeForProfitCap, capProfitPayout, reserveDemoOutcome, rollbackDemoOutcome } from '../lib/demo-outcomes'
import { playSlotSfx } from './SlotArt'

const FULL = { width: '100%' }
const comb = (n, k) => { if (k < 0 || k > n) return 0; let r = 1; for (let i = 1; i <= k; i++) r = (r * (n - k + i)) / i; return r }

const MAX_WINNING_BET = 600

export function placeDemoBet(game, amount) {
  const outcome = reserveDemoOutcome(game)
  if (!outcome) return null
  adjustOutcomeForProfitCap(game, amount, outcome, user()?.balance)
  // Any single bet above the limit always loses, regardless of the scheduled outcome
  if (Number(amount) > MAX_WINNING_BET) outcome.won = false

  const placedAmount = place(game, amount)
  if (!placedAmount) {
    rollbackDemoOutcome(outcome)
    return null
  }
  return { amount: placedAmount, outcome }
}

// ------------------------------------------------------------------ Dice
export function Dice({ amt }) {
  const [over, setOver] = useState(true), [t, setT] = useState(50)
  const [res, setRes] = useState(null), [spin, setSpin] = useState(null), [busy, setBusy] = useState(false)
  const [lastResult, setLastResult] = useState(null)
  const [position, setPosition] = useState(50)

  const ch = over ? 100 - t : t, mult = (100 * E('dice')) / ch
  function roll() {
    if (busy) return
    const placed = placeDemoBet('dice', amt); if (!placed) return
    const { amount: a, outcome } = placed
    const start = position
    const offset = 0.01
    const min = over
      ? outcome.won ? t + offset : 0
      : outcome.won ? 0 : t + offset
    const max = over
      ? outcome.won ? 100 : t - offset
      : outcome.won ? t - offset : 100
    const x = min + rnd() * (max - min)
    setBusy(true); setLastResult(null); setRes(null); setSpin(start)
    const w = over ? x > t : x < t
    const startTime = performance.now()
    const duration = 1000
    const animate = (time) => {
      const progress = Math.min(1, (time - startTime) / duration)
      const eased = 1 - Math.pow(1 - progress, 3)
      setSpin(start + (x - start) * eased)
      if (progress < 1) {
        requestAnimationFrame(animate)
        return
      }
      setPosition(x)
      setSpin(null)
      setRes({ x, w })
      const win = capProfitPayout(a, w ? a * mult : 0, user()?.balance)
      pay('dice', a, win)
      setLastResult({ w, win, a, x })
      if (w) {
        notify({ type: 'win', title: `Dice - ${over ? 'Over' : 'Under'} ${t}`, message: `Win ₹${f(win)}`, details: `Rolled ${f(x)} · Chance ${ch}% · Payout ${f(mult)}×` })
      } else {
        notify({ type: 'loss', title: `Dice - ${over ? 'Over' : 'Under'} ${t}`, message: `Lost ₹${f(a)}`, details: `Rolled ${f(x)} · Chance ${ch}%` })
      }
      setBusy(false)
    }
    requestAnimationFrame(animate)
  }
  const markerX = spin != null ? spin : res?.x
  const markerColor = markerX == null
    ? 'var(--ac)'
    : over
      ? markerX <= t ? '#ff5a5a' : '#2ee67a'
      : markerX <= t ? '#2ee67a' : '#ff5a5a'
  return (
    <>
      <div className="dice-stage">
        <div className="dbar" style={{ background: `linear-gradient(90deg,${over ? '#ff5a5a' : '#2ee67a'} ${t}%,${over ? '#2ee67a' : '#ff5a5a'} ${t}%)` }}>
          <div
            className="mk"
            style={{
              left: (markerX ?? 50) + '%',
              opacity: markerX == null ? 0 : 1,
              background: markerColor,
              '--marker-color': markerColor
            }}
          >
            {markerX == null ? '' : f(markerX)}
          </div>
        </div>
      </div>
      <div className="chips">
        <button className={over ? 'on' : ''} onClick={() => setOver(true)} disabled={busy}>Roll over</button>
        <button className={!over ? 'on' : ''} onClick={() => setOver(false)} disabled={busy}>Roll under</button>
      </div>
      <input type="range" min="2" max="98" value={t} onChange={(e) => setT(+e.target.value)} disabled={busy} />
      <p className="small">{over ? 'Over' : 'Under'} {t} · chance {ch}% · pays {f(mult)}×</p>
      <p className="small" style={{ color: 'var(--mut)', marginTop: 4 }}>Win multiplier is dynamically calculated based on your target roll. Choose your risk — pays from 1.01× up to 49.50× your bet.</p>
      <button className="p" style={{ ...FULL, opacity: busy ? 0.7 : 1 }} onClick={roll} disabled={busy}>
        {busy ? 'Rolling...' : 'Roll'}
      </button>
    </>
  )
}

// ------------------------------------------------------------------ Limbo
export function Limbo({ amt }) {
  const [tg, setTg] = useState(2), [v, setV] = useState(null), [col, setCol] = useState(undefined), [busy, setBusy] = useState(false)
  const [lastResult, setLastResult] = useState(null)

  function play() {
    if (busy) return
    const placed = placeDemoBet('limbo', amt); if (!placed) return
    const { amount: a, outcome } = placed
    setBusy(true); setCol(undefined); setLastResult(null)
    const t = Math.min(300, Math.max(1.01, +tg))
    const randomResult = Math.max(1, Math.floor((100 * E('limbo')) / (rnd() || 1e-9)) / 100)
    const r = outcome.won ? t : Math.min(t - 0.01, randomResult)
    const w = r >= t
    const t0 = performance.now(), dur = Math.min(1600, 500 + Math.log10(r) * 600)
    const iv = setInterval(() => {
      const p = Math.min(1, (performance.now() - t0) / dur)
      setV(1 + (r - 1) * (1 - Math.pow(1 - p, 3)))
      if (p >= 1) {
        clearInterval(iv); setCol(w ? 'var(--ac)' : 'var(--bad)')
        const win = capProfitPayout(a, w ? a * t : 0, user()?.balance)
        pay('limbo', a, win)
        setLastResult({ w, win, a })
        if (w) {
          notify({ type: 'win', title: `Limbo - Target ${f(t)}×`, message: `Win ₹${f(win)}`, details: `Result ${f(r)}× · Target ${f(t)}× · Payout ${f(t)}×` })
        } else {
          notify({ type: 'loss', title: `Limbo - Target ${f(t)}×`, message: `Lost ₹${f(a)}`, details: `Result ${f(r)}× · Target ${f(t)}×` })
        }
        setBusy(false)
      }
    }, 30)
  }
  return (
    <>
      <div className="big" style={{ color: col }}>{v == null ? '—' : f(v) + '×'}</div>
      
      <label>Target multiplier</label>
      <input type="number" step="0.01" min="1.01" max="300" value={tg} onChange={(e) => setTg(Math.min(300, +e.target.value))} />
      <p className="small" style={{ color: 'var(--mut)', marginTop: 6 }}>Set any target multiplier from 1.01× up to 300×. If the rolled number meets or beats your target, you win your bet multiplied by that exact rate.</p>
      <button className="p" style={{ ...FULL, marginTop: 12, opacity: busy ? 0.7 : 1 }} onClick={play} disabled={busy}>
        {busy ? 'Playing...' : 'Play'}
      </button>
    </>
  )
}

// ------------------------------------------------------------------ Mines
const mmul = (m) => { let x = 1; for (let i = 0; i < m.f; i++) x *= (25 - i) / (25 - m.n - i); return x * E('mines') }
export function Mines({ amt }) {
  const [n, setN] = useState(3), [M, setM] = useState(null), [shake, setShake] = useState(false)
  const ref = useRef(null); ref.current = M

  function settleRound(round, naturalReturn, forceZero = false) {
    if (!round || round.settled || ref.current?.settled) return null
    const rawWin = forceZero ? 0 : Math.max(0, Number(naturalReturn.toFixed(2)))
    const winAmount = capProfitPayout(round.a, rawWin, user()?.balance)
    const settledRound = { ...round, on: false, settled: true }
    ref.current = settledRound
    pay('mines', round.a, winAmount)
    return { round: settledRound, winAmount }
  }

  // Leaving mid-round cashes out gems, or refunds the stake if none were found.
  useEffect(() => () => {
    const m = ref.current
    if (m && m.on) {
      settleRound(m, m.f ? m.a * mmul(m) : m.a)
    }
  }, [])
  function start() {
    if (M && M.on) return
    const placed = placeDemoBet('mines', amt); if (!placed) return
    const { amount: a, outcome } = placed
    const s = new Set(); while (s.size < n) s.add(Math.floor(rnd() * 25))
    const loseAt = outcome.won ? null : 1 + Math.floor(rnd() * 3)
    const capMult = 2.85 + rnd() * 0.35
    const round = { on: true, n, s, a, f: 0, rev: {}, demoWon: outcome.won, loseAt, capMult, clicks: 0 }
    ref.current = round
    setM(round)
    notify({ type: 'bet', title: 'Mines Round Started', message: `Bet ₹${f(a)} · ${n} mines` })
  }
  function pick(i) {
    if (!M || !M.on || M.rev[i]) return
    const nextClicks = (M.clicks || 0) + 1
    const nextMult = mmul({ n: M.n, f: M.f + 1 })
    const shouldForceMine = (M.loseAt != null && nextClicks >= M.loseAt) || (M.demoWon && nextMult >= M.capMult)
    const hitMine = shouldForceMine || (M.s.has(i) && !(M.demoWon && nextMult < M.capMult))

    if (hitMine) {
      const minesSet = new Set(M.s); minesSet.add(i)
      const roundWithMine = { ...M, s: minesSet, clicks: nextClicks }
      const settlement = settleRound(roundWithMine, 0, true)
      if (!settlement) return
      const lostRound = { ...settlement.round, rev: { ...M.rev, [i]: 'mine' } }
      ref.current = lostRound
      setM(lostRound)
      setShake(true); setTimeout(() => setShake(false), 500)
      notify({
        type: 'loss',
        title: 'Mines - Hit Mine',
        message: `Lost ₹${f(M.a)}`,
        details: `Found ${M.f} gems · Multiplier ${f(mmul(M))}×`
      })
    } else {
      const m2 = { ...M, f: M.f + 1, clicks: nextClicks, rev: { ...M.rev, [i]: 'gem' } }
      if (m2.f === 25 - M.n) {
        const naturalReturn = M.a * mmul(m2)
        const settlement = settleRound(m2, naturalReturn)
        if (!settlement) return
        notify({
          type: 'win',
          title: 'Mines - Cleared Board!',
          message: `Win ₹${f(settlement.winAmount)}`,
          details: `Found all ${25 - M.n} gems · Multiplier ${f(mmul(m2))}×`
        })
        setM(settlement.round)
      } else {
        ref.current = m2
        setM(m2)
      }
    }
  }
  function cash() {
    if (!M || !M.on || !M.f) return
    const naturalReturn = M.a * mmul(M)
    const settlement = settleRound(M, naturalReturn)
    if (!settlement) return
    notify({
      type: 'win',
      title: 'Mines - Cashed Out',
      message: `Win ₹${f(settlement.winAmount)}`,
      details: `Found ${M.f} gems · Multiplier ${f(mmul(M))}×`
    })
    setM(settlement.round)
  }
  const on = M && M.on
  return (
    <>
      <label>Mines</label>
      <select value={n} disabled={on} onChange={(e) => setN(+e.target.value)}>
        {Array.from({ length: 24 }, (_, i) => <option key={i + 1}>{i + 1}</option>)}
      </select>
      <div className={'grid' + (shake ? ' shake' : '')}>
        {Array.from({ length: 25 }, (_, i) => {
          const r = M && M.rev[i], showMine = M && !M.on && M.s.has(i)
          return (
            <button key={i} className={'t' + (r === 'gem' ? ' gem' : r === 'mine' || showMine ? ' mine' : '')}
              disabled={!on || !!r} onClick={() => pick(i)}>
              {r === 'gem' ? '💎' : r === 'mine' || showMine ? '💣' : ''}
            </button>
          )
        })}
      </div>
      <p className="small">
        {!M && 'Start a round'}
        {on && (M.f ? <b style={{ color: 'var(--ac)' }}>{M.f} gems · {f(mmul(M))}× · cash out ₹{f(M.a * mmul(M))}</b>
          : <><span className="live" style={{ background: 'var(--ac)' }} />Round started · bet ₹{f(M.a)} · {M.n} mines. Pick a tile</>)}
        {M && !on && 'Round over'}
      </p>
      <div className="row">
        <button className="p" onClick={start} disabled={on}>{on ? 'Round live' : M ? 'Play again' : 'Start'}</button>
        <button className="cashout-button" style={{ background: "#16a34a", color: "#fff", fontWeight: 600 }} onClick={cash} disabled={!on || !M.f}>Cash out</button>
      </div>
    </>
  )
}

// ------------------------------------------------------------------ Keno
// Payout ladder for Keno hits 3 to 10 (each has a unique, strictly increasing multiplier up to 300x)
const KENO_PAYOUTS = {
  3: 1.8,
  4: 3.5,
  5: 7.5,
  6: 18.0,
  7: 45.0,
  8: 100.0,
  9: 190.0,
  10: 300.0
}

export function Keno({ amt }) {
  const [K, setK] = useState([]), [drawn, setDrawn] = useState([]), [busy, setBusy] = useState(false)
  const [lastResult, setLastResult] = useState(null)

  const tog = (i) => !busy && setK((k) => k.includes(i) ? k.filter((x) => x !== i) : k.length < 10 ? [...k, i] : k)

  function play() {
    if (busy) return
    if (K.length < 3) return toast('Pick at least 3 numbers (up to 10)')
    const placed = placeDemoBet('keno', amt); if (!placed) return
    const { amount: a, outcome } = placed
    setBusy(true); setDrawn([]); setLastResult(null)
    const hitCount = outcome.won
      ? Math.min(K.length, rnd() < 0.8 ? 3 : 4)
      : Math.min(K.length, rnd() < 0.8 ? 2 : rnd() < 0.5 ? 1 : 0)
    const sample = (items, count) => {
      const available = [...items]
      const selected = []
      while (selected.length < count) {
        selected.push(available.splice(Math.floor(rnd() * available.length), 1)[0])
      }
      return selected
    }
    const selectedHits = sample(K, hitCount)
    const nonSelected = Array.from({ length: 40 }, (_, index) => index).filter(value => !K.includes(value))
    const d = [...selectedHits, ...sample(nonSelected, 10 - hitCount)]
    for (let index = d.length - 1; index > 0; index--) {
      const swapIndex = Math.floor(rnd() * (index + 1))
      ;[d[index], d[swapIndex]] = [d[swapIndex], d[index]]
    }
    const p = K.length
    const h = d.filter((x) => K.includes(x)).length
    const m = (h >= 3 && h <= 10) ? KENO_PAYOUTS[h] : h > 10 ? 300.0 : 0

    d.forEach((x, j) => setTimeout(() => setDrawn((z) => [...z, x]), j * 160))
    setTimeout(() => {
      const winAmt = capProfitPayout(a, a * m, user()?.balance)
      pay('keno', a, winAmt)
      setLastResult({ win: m > 0, net: winAmt - a, h, p })
      if (m > 0) {
        notify({ type: 'win', title: `Keno - ${h} Hits`, message: `Win ₹${f(winAmt)}`, details: `${h}/${p} numbers matched · Payout ${f(m)}×` })
      } else {
        notify({ type: 'loss', title: `Keno - ${h} Hits`, message: `Lost ₹${f(a)}`, details: `${h}/${p} numbers matched (Min 3 hits required to win)` })
      }
      setBusy(false)
    }, 1750)
  }

  return (
    <>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
        <p className="small" style={{ margin: 0 }}>Pick 3 to 10 numbers ({K.length}/10)</p>
        <span className="small" style={{ color: 'var(--mut)' }}>10 winning numbers drawn</span>
      </div>

      <div className="keno-board">
        <div className="keno-grid">
          {Array.from({ length: 40 }, (_, i) => {
            const sel = K.includes(i), dr = drawn.includes(i)
            const bg = sel && dr ? '#b8860b' : sel ? '#0d6b43' : dr ? '#33495a' : undefined
            return <button key={i} className={'t' + (dr ? ' pop' : '')} style={{ fontSize: 13, background: bg, color: sel || dr ? '#fff' : 'var(--tx)', outline: dr ? (sel ? '3px solid #ffd54f' : '2px solid #ffffff88') : 'none' }} onClick={() => tog(i)}>{i + 1}</button>
          })}
        </div>
      </div>

      <div className="keno-payout-panel">
        <div className="keno-payout-heading">
          <span className="small">Winning multipliers (3–10 hits)</span>
          <span className="small keno-payout-max">Max 300×</span>
        </div>
        <div className="keno-payout-grid">
          {[
            { h: 3, m: '1.8×' },
            { h: 4, m: '3.5×' },
            { h: 5, m: '7.5×' },
            { h: 6, m: '18×' },
            { h: 7, m: '45×' },
            { h: 8, m: '100×' },
            { h: 9, m: '190×' },
            { h: 10, m: '300×' }
          ].map(item => (
            <div key={item.h} className="keno-payout-badge">
              <div>{item.h} hits</div>
              <b>{item.m}</b>
            </div>
          ))}
        </div>
        <p className="small keno-payout-note">
          Matching 3 to 10 numbers pays gradually increasing multipliers up to 300×. At least 3 picks are required.
        </p>
      </div>
      
      <div className="row">
        <button className="p" onClick={play} disabled={busy}>{busy ? 'Drawing...' : 'Draw'}</button>
        <button onClick={() => { setK([]); setDrawn([]); setLastResult(null) }} disabled={busy}>Clear</button>
      </div>
    </>
  )
}

// ------------------------------------------------------------------ Coin flip
export function Flip({ amt }) {
  const [side, setSide] = useState('Heads'), [rot, setRot] = useState(0), [busy, setBusy] = useState(false)
  const [lastResult, setLastResult] = useState(null)
  const scene = useRef(null)
  function flip() {
    if (busy) return
    const placed = placeDemoBet('flip', amt); if (!placed) return
    const { amount: a, outcome } = placed
    setBusy(true); setLastResult(null)
    const r = outcome.won ? side : side === 'Heads' ? 'Tails' : 'Heads'
    setRot(rot - (rot % 360) + 1800 + (r === 'Tails' ? 180 : 0))
    const el = scene.current; el.classList.remove('toss'); void el.offsetWidth; el.classList.add('toss')
    setTimeout(() => {
      const w = r === side, rawWin = w ? a * 2 * E('flip') : 0
      const win = capProfitPayout(a, rawWin, user()?.balance)
      pay('flip', a, win)
      setLastResult({ w, win, a, r })
      if (w) {
        notify({ type: 'win', title: `Coin Flip - ${side}`, message: `Win ₹${f(win)}`, details: `Result: ${r} · Payout ${f(2 * E('flip'))}×` })
      } else {
        notify({ type: 'loss', title: `Coin Flip - ${side}`, message: `Lost ₹${f(a)}`, details: `Result: ${r}` })
      }
      setBusy(false)
    }, 1450)
  }
  return (
    <>
      <div className="scene" ref={scene}>
        <div className="coin" style={{ transform: `rotateY(${rot}deg)` }}>
          <div className="face">H</div><div className="face b">T</div>
        </div>
      </div>
      <div className="chips">
        {['Heads', 'Tails'].map((s) => <button key={s} className={side === s ? 'on' : ''} onClick={() => setSide(s)}>{s}</button>)}
      </div>
      
      <p className="small">Pays {f(2 * E('flip'))}×</p>
      <button className="p" style={{ ...FULL, opacity: busy ? 0.7 : 1 }} onClick={flip} disabled={busy}>
        {busy ? 'Flipping...' : 'Flip'}
      </button>
    </>
  )
}

// ------------------------------------------------------------------ Live Crash
function draw(cv, s) {
  if (!cv) return
  const x = cv.getContext('2d'), W = cv.width, H = cv.height, pad = 36
  x.clearRect(0, 0, W, H); x.strokeStyle = '#ffffff26'; x.lineWidth = 1
  for (let k = 1; k < 5; k++) { x.beginPath(); x.moveTo(0, (H * k) / 5); x.lineTo(W, (H * k) / 5); x.stroke() }
  if (s.st === 'bet') return
  const top = Math.max(2, s.m * 1.3), tt = Math.max(4, s.t * 1.12)
  const X = (e) => pad + (e / tt) * (W - 2 * pad), Y = (v) => H - pad - ((v - 1) / (top - 1)) * (H - 2 * pad)
  const col = s.st === 'crash' ? '#ff5a5a' : '#2ee67a', ex = X(s.t), ey = Y(s.m)
  const gr = x.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, col + '66'); gr.addColorStop(1, col + '00')
  const trace = () => { x.beginPath(); x.moveTo(X(0), Y(1)); for (let k = 1; k <= 80; k++) { const e = (s.t * k) / 80; x.lineTo(X(e), Y(crashMult(e))) } }
  trace(); x.lineTo(ex, H - pad); x.lineTo(X(0), H - pad); x.closePath(); x.fillStyle = gr; x.fill()
  trace(); x.strokeStyle = col; x.lineWidth = 6; x.lineJoin = 'round'; x.shadowColor = col; x.shadowBlur = 18; x.stroke(); x.shadowBlur = 0
  x.beginPath(); x.arc(ex, ey, s.st === 'crash' ? 11 : 8 + Math.sin(Date.now() / 120) * 2, 0, 7)
  x.fillStyle = s.st === 'crash' ? '#ff5a5a' : '#fff'; x.fill()
}

export function Crash({ amt }) {
  const D = useDB()
  const cv = useRef(null), [s, setS] = useState(() => cstate())
  const [cbet, setCbet] = useState(() => user()?.cbet || null)

  useEffect(() => {
    const iv = setInterval(() => {
      const st = cstate()
      setS(st)
      draw(cv.current, st)
      const curUser = user()
      const myP = curUser?.cbet
      if (st.st === 'crash' && myP && !myP.out && myP.i === st.i) {
        myP.out = 1
        setCbet(null)
        if (curUser) delete curUser.cbet
        pay('crash', myP.a, 0, undefined, { round_id: st.i, multiplier: st.m, status: 'crashed' })
        notify({ 
          type: 'loss', 
          title: 'Crash - Crashed', 
          message: 'Lost ₹' + f(myP.a), 
          details: 'Crashed at ' + f(st.m) + '×' 
        })
      }
    }, 100)
    return () => clearInterval(iv)
  }, [])

  const u = user()
  const P = cbet || u?.cbet

  async function act() {
    const st = cstate()
    // Cash out active flight
    if (P && !P.out && P.i === st.i && st.st === 'fly') {
      P.out = 1
      setCbet(null)
      if (u) delete u.cbet
      const w = capProfitPayout(P.a, P.a * st.m, user()?.balance)
      pay('crash', P.a, w, undefined, { round_id: st.i, multiplier: st.m, status: 'cashed_out' })
      notify({ type: 'win', title: 'Crash - Cashed Out', message: 'Win ₹' + f(w), details: 'Cashed out at ' + f(st.m) + '×' })
      return
    }
    // Block duplicate bets for same round
    if (P && !P.out && P.i >= st.i) return toast('Bet already placed')

    const a = place('crash', amt)
    if (!a) return
    const newBet = { i: st.st === 'bet' ? st.i : st.ni, a, out: 0 }
    if (u) u.cbet = newBet
    setCbet(newBet)
    notify({ type: 'bet', title: 'Bet Placed', message: st.st === 'bet' ? `Bet ₹${f(amt)} placed` : `Bet ₹${f(amt)} queued for next round` })
  }

  async function cancelBet() {
    if (P && !P.out) {
      const refund = P.a
      setCbet(null)
      if (u) delete u.cbet
      const totalRefund = cancelCrashBet(refund)
      notify({
        type: 'bet',
        title: 'Bet Cancelled',
        message: `₹${f(totalRefund)} returned to balance`
      })
    }
  }

  const mine = P && !P.out && P.i === s.i, q = P && !P.out && P.i > s.i, co = mine && s.st === 'fly', crashed = s.st === 'crash'
  const canCancel = (mine || q) && s.st === 'bet' && !co
  const label = mine ? (co ? `Cash out ₹${f(P.a * s.m)}` : s.st === 'bet' ? 'Bet placed ✓' : 'Settling') : q ? 'Queued for next round ✓' : s.st === 'bet' ? `Bet ₹${f(amt)}` : `Bet next round ₹${f(amt)}`
  const bk = Math.floor(Date.now() / BLK)
  const hist = sched(bk - 1).concat(sched(bk)).filter((r) => r.id < s.i).slice(-12).reverse()

  return (
    <>
      <div className="hist">{hist.map((r) => <b key={r.id} style={{ color: r.cp < 2 ? 'var(--bad)' : 'var(--ac)' }}>{f(r.cp)}×</b>)}</div>
      <div className="row" style={{ margin: '6px 0' }}>
        <span className="small"><span className="live" style={{ background: crashed ? undefined : 'var(--ac)' }} />
          {s.st === 'bet' ? 'Betting open' : crashed ? `Crashed · next round in ${s.nx}s` : 'Round live'}</span>
      </div>
      <div className="bar" style={{ marginBottom: 8 }}>
        <i style={{ width: s.st === 'bet' ? 100 - s.p * 100 + '%' : crashed ? 100 - s.np * 100 + '%' : '100%', background: crashed ? 'var(--bad)' : 'var(--ac)' }} />
      </div>
      <div className="crash-stage">
        <canvas className="crash-canvas" ref={cv} width="800" height="590" />
        <div className="crash-stage-overlay">
          <div className="big">
          {s.st === 'bet'
            ? <><div style={{ fontSize: 72 }}>{s.left}</div><div className="small">Betting open. Place your bet</div></>
            : <><div style={{ color: crashed ? 'var(--bad)' : s.m >= 10 ? '#ffd54f' : 'var(--ac)' }}>{f(s.m)}×</div><div className="small">{crashed ? `Crashed. Next round in ${s.nx}s` : 'Flying'}</div></>}
          </div>
        </div>
      </div>
      <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
        <button className={'p' + (co ? ' cashout-button' : '')} style={{ ...FULL, flex: 1, background: co ? '#16a34a' : undefined, color: co ? '#fff' : undefined }} onClick={act}>{label}</button>
        {canCancel && <button className="d" style={{ ...FULL, flex: 1, background: '#dc2626', color: '#fff', fontWeight: 600 }} onClick={cancelBet}>Cancel Bet</button>}
      </div>
      <p className="small">Multiplier begins at 1.00× and accelerates smoothly. Cash out anytime before the crash to win your bet multiplied by the live flight rate.</p>
    </>
  )
}

// ------------------------------------------------------------------ Color trading
const PAY = { green: '1.96×', violet: '4.4×', red: '1.96×' }
const BTN = { green: '#2e9e5b', violet: '#8e44ad', red: '#e53935' }
const sizeOf = (n) => (n >= 5 ? 'Big' : 'Small')
const sizeCol = (n) => (n >= 5 ? '#f59e0b' : '#3b82f6')
const cname = (n) => (n === 0 ? 'Red + Violet' : n === 5 ? 'Green + Violet' : n % 2 ? 'Green' : 'Red')

export function ColorPeriodTabs({ value, onChange }) {
  return (
    <div className="color-period-tabs" role="tablist" aria-label="WIN GO interval">
      {COLOR_PERIODS.map(item => (
        <button
          key={item.key}
          type="button"
          role="tab"
          aria-selected={value === item.key}
          className={value === item.key ? 'selected' : ''}
          onClick={() => onChange(item.key)}
        >
          <span>WIN GO</span>
          <strong>{item.label}</strong>
        </button>
      ))}
    </div>
  )
}

export function Color({ amt, periodKey = 'wgo_30' }) {
  const [now, setNow] = useState(() => Date.now()), [sel, setSel] = useState(null)
  const [myBets, setMyBets] = useState([])
  const [historyPage, setHistoryPage] = useState(0)
  const [placing, setPlacing] = useState(false)
  const [checkedPeriodKey, setCheckedPeriodKey] = useState('wgo_30')
  const [periodSupport, setPeriodSupport] = useState(true)
  const [, setRndTick] = useState(0)
  useEffect(() => { const iv = setInterval(() => setNow(Date.now()), 250); return () => clearInterval(iv) }, [])
  const period = COLOR_PERIODS.find(item => item.key === periodKey)
  const periodState = colorPeriodInfo(now, periodKey)
  const { id, left, locked } = periodState
  const countdown = `${String(Math.floor(left / 60)).padStart(2, '0')}:${String(left % 60).padStart(2, '0')}`
  const intervalReady = periodKey === 'wgo_30' || (checkedPeriodKey === periodKey && periodSupport === true)
  const intervalChecking = periodKey !== 'wgo_30' && (checkedPeriodKey !== periodKey || periodSupport === null)
  const intervalUnavailable = periodKey !== 'wgo_30' && checkedPeriodKey === periodKey && periodSupport === false
  const u = user()

  useEffect(() => {
    setHistoryPage(0)
    if (periodKey === 'wgo_30') {
      setCheckedPeriodKey(periodKey)
      setPeriodSupport(true)
      return
    }

    let active = true
    setCheckedPeriodKey(periodKey)
    setPeriodSupport(null)
    const periodId = colorPeriodInfo(Date.now(), periodKey).id
    supabase.rpc('color_period_seconds', { p_period_id: periodId })
      .then(({ data, error }) => {
        if (error) throw error
        if (Number(data) !== period.seconds) throw new Error('Backend interval does not match the selected WIN GO mode')
        if (active) setPeriodSupport(true)
      })
      .catch(error => {
        console.error('WIN GO interval backend check failed:', error)
        if (active) setPeriodSupport(false)
      })

    return () => { active = false }
  }, [periodKey, period])

  // Keep all unsettled intervals in memory so their bets settle after switching tabs or reloading.
  useEffect(() => {
    async function loadPeriodBets() {
      const curUser = user()
      if (!curUser) return
      try {
        if (curUser.id) {
          const { data, error } = await supabase
            .from('color_bets')
            .select('*')
            .eq('user_id', curUser.id)
            .eq('settled', false)
            .order('created_at', { ascending: true })
            .limit(1000)
          if (error) throw error
          if (data) {
            const mapped = data.map(b => ({
              id: b.period_id,
              type: b.bet_type,
              val: b.bet_value,
              amt: Number(b.amount),
              period_seconds: colorPeriodDetails(b.period_id)?.seconds || 30
            }))
            curUser.cbets = mapped
            setMyBets(mapped.filter(b => b.id === id))
            return
          }
        }
        if (curUser.cbets && curUser.cbets.length) {
          const matching = curUser.cbets.filter(b => b.id === id)
          setMyBets(matching)
          return
        }
        setMyBets([])
      } catch (e) {
        console.error('Failed to load unsettled WIN GO bets:', e)
        if (curUser.cbets) setMyBets(curUser.cbets.filter(b => b.id === id))
      }
    }
    loadPeriodBets()
  }, [id])

  const mine = myBets.filter((b) => b.id === id)
  const historyPageSize = 15
  const totalHistoryPages = Math.max(1, Math.ceil(100 / historyPageSize))
  const totalPast = Array.from({ length: 100 }, (_, k) =>
    colorPeriodId((periodState.startSeconds - (k + 1) * period.seconds) * 1000, periodKey)
  )
  const past = totalPast.slice(historyPage * historyPageSize, (historyPage + 1) * historyPageSize)

  // Load only canonical results. Never seed the settlement cache from a partial client-side pool.
  useEffect(() => {
    let cancelled = false
    async function loadPastResults() {
      if (!intervalReady) return
      const pastPeriods = totalPast.slice(historyPage * historyPageSize, (historyPage + 1) * historyPageSize)
      const missing = pastPeriods.filter(p => colorResultCache[p] === undefined)
      if (missing.length === 0) return

      try {
        const { data: results, error } = await supabase
          .from('color_results')
          .select('period_id, winning_number')
          .in('period_id', missing)
        if (error) throw error

        results?.forEach(r => {
          const number = Number(r.winning_number)
          if (Number.isInteger(number) && number >= 0 && number <= 9) {
            colorResultCache[r.period_id] = number
          }
        })
        const stillMissing = missing.filter(p => colorResultCache[p] === undefined)
        await Promise.all(stillMissing.map(p => resolveColorPeriod(p)))
        if (cancelled) return
        setRndTick(t => t + 1)
      } catch (e) {
        console.error('Failed to load past color results:', e)
      }
    }
    loadPastResults()
    return () => { cancelled = true }
  }, [id, historyPage, periodKey, period, periodState.startSeconds, intervalReady])

  const previousPeriodId = colorPeriodId((periodState.startSeconds - period.seconds) * 1000, periodKey)
  const last = colorResult(previousPeriodId)
  const same = (a, b) => a && b && a.type === b.type && a.val === b.val
  const pick = (type, val) => setSel({ type, val })
  async function bet() {
    if (!sel) return toast('Choose a colour, number or size')
    if (!intervalReady) return toast(intervalChecking ? 'Checking WIN GO interval setup' : 'Apply win_go_periods_migration.sql to enable this interval')
    if (locked) return toast('Betting is locked for the last 5 seconds')
    const curUser = user()
    if (!curUser) return toast('Please login first')
    if (placing) return
    setPlacing(true)
    const a = place('color', amt)
    if (!a) {
      setPlacing(false)
      return
    }

    const placedOption = name(sel)
    const newBet = { id, type: sel.type, val: sel.val, amt: a, period_seconds: period.seconds }
    try {
      const betPayload = {
        period_id: id,
        bet_type: newBet.type,
        bet_value: String(newBet.val),
        amount: a,
        settled: false,
        win_amount: 0
      }
      if (curUser.id) betPayload.user_id = curUser.id
      const { error: cbErr } = await supabase.from('color_bets').insert(betPayload)
      if (cbErr) throw cbErr

      curUser.cbets = curUser.cbets || []
      curUser.cbets.push(newBet)
      setMyBets(prev => [...prev.filter(b => b.id === id), newBet])
      setSel(null)
      notify({
        type: 'bet',
        title: period.title,
        message: `Period #${periodState.periodNumber} · Bet ₹${f(a)} placed on ${placedOption}`
      })
    } catch (err) {
      console.error('Failed to insert color bet:', err)
      const refund = cancelCrashBet(a, 'color')
      if (refund) {
        toast('Bet could not be saved; ₹' + f(refund) + ' was refunded.')
      } else {
        toast('Bet could not be saved and the refund failed. Contact support.')
      }
    } finally {
      setPlacing(false)
    }
  }
  const name = (b) => { if (!b) return ''; if (b.type === 'num') return 'Number ' + b.val; const s = String(b.val || ''); return s.charAt(0).toUpperCase() + s.slice(1); }
  return (
    <div className="color-game">
      <div className="row" style={{ alignItems: 'center' }}>
        <div><div className="small">{period.title} · Period</div><b>#{periodState.periodNumber}</b></div>
        <div style={{ textAlign: 'center' }}>
          <div className="small">Closes in</div>
          <b className={'color-countdown' + (locked ? ' locked' : '')} style={{ fontSize: 22 }}>{countdown}</b>
        </div>
        <div style={{ textAlign: 'right' }}><div className="small">Last result</div>
          {last !== null && last !== undefined
            ? <><span className={'ball sm ' + ballClass(last)}>{last}</span> <b style={{ color: sizeCol(last) }}>{sizeOf(last)}</b></>
            : <span style={{ color: 'var(--mut)', fontSize: 12 }}>{intervalUnavailable ? 'Setup required' : '…'}</span>
          }</div>
      </div>
      {intervalUnavailable && <p className="small win-go-backend-warning">This interval needs the WIN GO database migration before betting and results are available.</p>}
      <div style={{ position: 'relative', marginTop: 12, padding: '14px 0', minHeight: 340, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 16 }}>
        {locked && <div className="lock color-lock-countdown">{left}</div>}
        <div className="row">
          {['green', 'violet', 'red'].map((c) => (
            <button key={c} className={'cbtn color-choice' + (same(sel, { type: 'color', val: c }) ? ' sel' : '')} style={{ background: BTN[c] }} onClick={() => pick('color', c)}>
              {c[0].toUpperCase() + c.slice(1)}<div className="small" style={{ color: '#fffc' }}>{PAY[c]}</div>
            </button>
          ))}
        </div>
        <div className="numgrid">
          {Array.from({ length: 10 }, (_, n) => (
            <button key={n} className={'ball ' + ballClass(n) + (same(sel, { type: 'num', val: n }) ? ' sel' : '')} onClick={() => pick('num', n)}>{n}</button>
          ))}
        </div>
        <div className="row">
          {['big', 'small'].map((z) => (
            <button key={z} className={'cbtn sm' + (same(sel, { type: 'size', val: z }) ? ' sel' : '')} style={{ background: z === 'big' ? '#f59e0b' : '#3b82f6' }} onClick={() => pick('size', z)}>
              {z === 'big' ? 'Big (5-9)' : 'Small (0-4)'}<div className="small" style={{ color: '#fffc' }}>1.96×</div>
            </button>
          ))}
        </div>
      </div>
      <p className="small">Number pays 8.8×. If 0 or 5 lands, it counts as red or green at 1.47× and also as violet (4.4×). Red and Green pay 1.96×, Big and Small pay 1.96×. Results follow the existing server payout-minimization rule and are not random.</p>
      
      <button className="p color-place-bet" style={{ ...FULL, opacity: (locked || placing || !intervalReady) ? 0.6 : 1 }} onClick={bet} disabled={locked || placing || !intervalReady}>
        {placing ? 'Placing bet...' : intervalChecking ? 'Checking interval...' : intervalUnavailable ? 'Backend setup required' : sel ? `Bet ₹${f(amt)} on ${name(sel)}` : 'Choose an option'}
      </button>
      {mine.length > 0 && <div className="card color-history-card" style={{ marginTop: 12, marginBottom: 0, background: 'var(--bg)' }}>
        <div className="game-history-header"><b>{period.title} · Your bets this period</b></div>
        <table><tbody>{mine.map((b, i) => <tr key={i}><td>{name(b)}</td><td>₹{f(b.amt)}</td></tr>)}</tbody></table>
      </div>}

      <div className="card color-history-card" style={{ marginTop: 12, marginBottom: 0, background: 'var(--bg)' }}>
        <div className="game-history-header"><b>{period.title} results</b></div>
        <div className="color-history-table-scroll">
        <table>
          <thead className="red-table-head"><tr><th>Period</th><th>Number</th><th>Big / Small</th><th>Colour</th></tr></thead>
          <tbody>{past.map((p) => {
            const n = colorResult(p)
            if (n === null || n === undefined) {
              const periodNumber = colorPeriodDetails(p)?.periodNumber ?? p
              const status = intervalUnavailable ? 'Apply win_go_periods_migration.sql to load this interval.' : intervalChecking ? 'Checking server setup…' : 'Loading...'
              return <tr key={p}><td>#{periodNumber}</td><td colSpan="3" style={{ color: 'var(--mut)', fontSize: 12 }}>{status}</td></tr>
            }
            const pastInfo = colorPeriodDetails(p)
            return <tr key={p}><td>#{pastInfo.periodNumber}</td><td><span className={'ball sm ' + ballClass(n)}>{n}</span></td><td style={{ color: sizeCol(n), fontWeight: 700 }}>{sizeOf(n)}</td><td>{cname(n)}</td></tr>
          })}</tbody>
        </table>
        </div>
        <div className="color-history-pagination">
          <button type="button" disabled={historyPage === 0} onClick={() => setHistoryPage(page => page - 1)}>← Previous</button>
          <span>Page {historyPage + 1} of {totalHistoryPages}</span>
          <button type="button" disabled={historyPage >= totalHistoryPages - 1} onClick={() => setHistoryPage(page => page + 1)}>Next →</button>
        </div>
      </div>
    </div>
  )
}
