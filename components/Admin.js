'use client'

import { useEffect, useState } from 'react'
import {
  useDB, adminLogin, toast, f, addtx, supabase, updateConfig,
  DEPOSIT_APPROVAL_BONUS_PERCENT, DEPOSIT_WAGER_MULTIPLIER, REFERRAL_REWARD_PERCENT,
  calculateWithdrawalFee
} from '../lib/supabase-db'
import { GAMES } from './meta'
import { Notifications } from './App'
import {
  colorResult, ballClass, cpOf, COLOR_PERIODS, colorPeriodDetails,
  colorPeriodId, colorPeriodInfo, cstate, hs
} from '../lib/fair'

// Admin console (route: /console). Separate login, separate session key,
// not linked from the player app. Default login: admin / admin123 (change it in Security).

// ------------------------------------------------------------------ Color Rounds Admin
function ColorRoundsAdmin() {
  const [colorBets, setColorBets] = useState([])
  const [loading, setLoading] = useState(true)
  const [page, setPage] = useState(0)
  const [openPeriods, setOpenPeriods] = useState({})
  const [now, setNow] = useState(Date.now())
  const [colorResults, setColorResults] = useState({})
  const [periodKey, setPeriodKey] = useState('wgo_30')

  useEffect(() => {
    const iv = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(iv)
  }, [])

  const selectedPeriod = COLOR_PERIODS.find(period => period.key === periodKey)
  const periodState = colorPeriodInfo(now, periodKey)
  const currentPeriod = periodState.id
  const left = periodState.left

  const fetchColorBets = async () => {
    setLoading(true)
    try {
      const [{ data }, { data: resultRows }] = await Promise.all([
        supabase
          .from('color_bets')
          .select('period_id, bet_type, bet_value, amount, win_amount, created_at')
          .order('created_at', { ascending: false })
          .limit(2000),
        supabase
          .from('color_results')
          .select('period_id, winning_number')
          .order('period_id', { ascending: false })
          .limit(500)
      ])
      if (data) setColorBets(data)
      if (resultRows) {
        const map = {}
        resultRows.forEach(r => { map[r.period_id] = Number(r.winning_number) })
        setColorResults(map)
      }
    } catch (e) {
      console.error('fetchColorBets error:', e)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchColorBets()
    const iv = setInterval(fetchColorBets, 4000)
    return () => clearInterval(iv)
  }, [])

  // Group bets by period_id
  const periodMap = {}
  colorBets.forEach(b => {
    const pid = b.period_id
    if (!periodMap[pid]) {
      periodMap[pid] = {
        period_id: pid,
        totalBet: 0,
        totalWin: 0,
        betsCount: 0,
        options: {
          green: 0, violet: 0, red: 0,
          big: 0, small: 0,
          nums: { 0:0, 1:0, 2:0, 3:0, 4:0, 5:0, 6:0, 7:0, 8:0, 9:0 }
        }
      }
    }
    const amt = Number(b.amount || 0)
    const win = Number(b.win_amount || 0)
    periodMap[pid].totalBet += amt
    periodMap[pid].totalWin += win
    periodMap[pid].betsCount++

    const val = String(b.bet_value || '').toLowerCase()
    if (val === 'green' || val === 'violet' || val === 'red') {
      periodMap[pid].options[val] = (periodMap[pid].options[val] || 0) + amt
    } else if (val === 'big' || val === 'small') {
      periodMap[pid].options[val] = (periodMap[pid].options[val] || 0) + amt
    } else if (!isNaN(val) && periodMap[pid].options.nums[val] !== undefined) {
      periodMap[pid].options.nums[val] = (periodMap[pid].options.nums[val] || 0) + amt
    }
  })

  // Ensure current and recent periods are in the list even if 0 bets
  for (let i = 0; i < 40; i++) {
    const pid = colorPeriodId((periodState.startSeconds - i * selectedPeriod.seconds) * 1000, periodKey)
    if (!periodMap[pid]) {
      periodMap[pid] = {
        period_id: pid,
        totalBet: 0,
        totalWin: 0,
        betsCount: 0,
        options: {
          green: 0, violet: 0, red: 0,
          big: 0, small: 0,
          nums: { 0:0, 1:0, 2:0, 3:0, 4:0, 5:0, 6:0, 7:0, 8:0, 9:0 }
        }
      }
    }
  }

  const allPeriods = Object.values(periodMap)
    .filter(period => colorPeriodDetails(period.period_id)?.key === periodKey)
    .sort((a, b) => b.period_id - a.period_id)
  const PAGE_SIZE = 10
  const totalPages = Math.max(1, Math.ceil(allPeriods.length / PAGE_SIZE))
  const displayed = allPeriods.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE)

  const togglePeriod = (pid) => {
    setOpenPeriods(prev => ({ ...prev, [pid]: !prev[pid] }))
  }

  const sizeOf = (n) => (n >= 5 ? 'Big' : 'Small')
  const sizeCol = (n) => (n >= 5 ? '#f59e0b' : '#3b82f6')
  const cname = (n) => (n === 0 ? 'Red+Violet' : n === 5 ? 'Green+Violet' : n % 2 ? 'Green' : 'Red')

  return (
    <>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 14 }}>
        <div>
          <b>WIN GO Rounds</b>
          <div className="small" style={{ color: 'var(--mut)' }}>Select an interval and click a round to view its bets and result</div>
        </div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <span className="live" style={{ background: 'var(--ac)' }} />
          <span style={{ fontSize: 12, color: 'var(--ac)', fontWeight: 700 }}>{selectedPeriod.title} · Period #{periodState.periodNumber} ({left}s)</span>
          <button onClick={fetchColorBets} style={{ padding: '3px 8px', fontSize: 11, background: 'var(--c2)' }}>Refresh</button>
        </div>
      </div>

      <div className="color-period-tabs" role="tablist" aria-label="WIN GO admin interval">
        {COLOR_PERIODS.map(interval => (
          <button
            key={interval.key}
            type="button"
            role="tab"
            aria-selected={periodKey === interval.key}
            className={periodKey === interval.key ? 'selected' : ''}
            onClick={() => { setPeriodKey(interval.key); setPage(0) }}
          >
            WIN GO {interval.label}
          </button>
        ))}
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {displayed.map((p) => {
          const isLive = p.period_id === currentPeriod
          const n = isLive ? null : (colorResults[p.period_id] ?? colorResult(p.period_id))
          const roundInfo = colorPeriodDetails(p.period_id)
          const housePnl = p.totalBet - p.totalWin
          const isOpen = !!openPeriods[p.period_id]
          const opt = p.options

          return (
            <div 
              key={p.period_id}
              style={{ 
                background: 'var(--c2)', 
                borderRadius: 10, 
                border: '1px solid ' + (isOpen ? 'var(--ac)' : isLive ? '#2ee67a44' : '#ffffff14'),
                overflow: 'hidden',
                transition: 'border 0.2s'
              }}
            >
              {/* Header Dropdown Summary Row */}
              <div 
                onClick={() => togglePeriod(p.period_id)}
                style={{ 
                  padding: '12px 14px', 
                  display: 'flex', 
                  alignItems: 'center', 
                  justifyContent: 'space-between', 
                  cursor: 'pointer',
                  userSelect: 'none',
                  gap: 10,
                  flexWrap: 'wrap'
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <b style={{ fontSize: 14 }}>#{roundInfo?.periodNumber ?? p.period_id}</b>
                  {isLive ? (
                    <span style={{ fontSize: 10, background: 'var(--ac)', color: '#000', padding: '2px 7px', borderRadius: 8, fontWeight: 900 }}>
                      LIVE ({left}s)
                    </span>
                  ) : n !== null && n !== undefined ? (
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <span className={'ball sm ' + ballClass(n)}>{n}</span>
                      <span style={{ color: sizeCol(n), fontWeight: 700, fontSize: 12 }}>{sizeOf(n)}</span>
                      <span style={{ fontSize: 11, color: 'var(--mut)' }}>{cname(n)}</span>
                    </div>
                  ) : (
                    <span style={{ fontSize: 11, color: 'var(--mut)' }}>Result pending</span>
                  )}
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                  <div style={{ textAlign: 'right' }}>
                    <div style={{ fontSize: 13, fontWeight: 700, color: p.totalBet > 0 ? 'var(--ac)' : 'inherit' }}>
                      Pool: ₹{f(p.totalBet)}
                    </div>
                    <div style={{ fontSize: 11, color: isLive ? '#ffd54f' : housePnl >= 0 ? 'var(--ac)' : 'var(--bad)', fontWeight: 600 }}>
                      {isLive ? `${p.betsCount} bets placed` : `House: ${housePnl >= 0 ? '+' : ''}₹${f(housePnl)}`}
                    </div>
                  </div>
                  <span style={{ 
                    fontSize: 12, 
                    color: 'var(--mut)', 
                    display: 'inline-block',
                    transform: isOpen ? 'rotate(180deg)' : 'none', 
                    transition: 'transform 0.2s' 
                  }}>
                    ▼
                  </span>
                </div>
              </div>

              {/* Collapsible Dropdown Details */}
              {isOpen && (
                <div style={{ padding: '14px', borderTop: '1px solid rgba(255,255,255,0.06)', background: 'rgba(0,0,0,0.22)' }}>
                  {/* Round Overview Cards */}
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: 8, marginBottom: 14 }}>
                    <div style={{ background: 'rgba(255,255,255,0.04)', padding: '8px 10px', borderRadius: 8 }}>
                      <div style={{ fontSize: 11, color: 'var(--mut)' }}>Total Bet Pool</div>
                      <div style={{ fontSize: 15, fontWeight: 800, color: 'var(--ac)', marginTop: 2 }}>₹{f(p.totalBet)}</div>
                      <div style={{ fontSize: 10, color: 'var(--mut)' }}>{p.betsCount} bets placed</div>
                    </div>

                    <div style={{ background: 'rgba(255,255,255,0.04)', padding: '8px 10px', borderRadius: 8 }}>
                      <div style={{ fontSize: 11, color: 'var(--mut)' }}>Total Payout</div>
                      <div style={{ fontSize: 15, fontWeight: 800, marginTop: 2 }}>{isLive ? '—' : '₹' + f(p.totalWin)}</div>
                      <div style={{ fontSize: 10, color: 'var(--mut)' }}>{isLive ? 'In progress' : 'Won by players'}</div>
                    </div>

                    <div style={{ background: 'rgba(255,255,255,0.04)', padding: '8px 10px', borderRadius: 8 }}>
                      <div style={{ fontSize: 11, color: 'var(--mut)' }}>House Net PnL</div>
                      <div style={{ fontSize: 15, fontWeight: 800, color: housePnl >= 0 ? 'var(--ac)' : 'var(--bad)', marginTop: 2 }}>
                        {isLive ? '—' : (housePnl >= 0 ? '+' : '') + '₹' + f(housePnl)}
                      </div>
                      <div style={{ fontSize: 10, color: 'var(--mut)' }}>{housePnl >= 0 ? 'House Profit' : 'House Loss'}</div>
                    </div>

                    <div style={{ background: 'rgba(255,255,255,0.04)', padding: '8px 10px', borderRadius: 8 }}>
                      <div style={{ fontSize: 11, color: 'var(--mut)' }}>Round Outcome</div>
                      <div style={{ marginTop: 2 }}>
                        {isLive ? (
                          <span style={{ color: '#ffd54f', fontSize: 12, fontWeight: 700 }}>In progress ({left}s)</span>
                        ) : n !== null && n !== undefined ? (
                          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                            <span className={'ball sm ' + ballClass(n)}>{n}</span>
                            <span style={{ color: sizeCol(n), fontWeight: 700, fontSize: 12 }}>{sizeOf(n)}</span>
                          </div>
                        ) : (
                          <span style={{ fontSize: 11, color: 'var(--mut)' }}>Result pending</span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Cumulative Amounts By Option Section */}
                  <b style={{ fontSize: 11, color: 'var(--mut)', textTransform: 'uppercase', letterSpacing: 0.5, display: 'block', marginBottom: 8 }}>
                    Cumulative Amount Bet Per Option
                  </b>

                  {/* Main Colors & Sizes */}
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(110px, 1fr))', gap: 8, marginBottom: 12 }}>
                    <div style={{ background: '#2e9e5b15', border: '1px solid #2e9e5b33', borderRadius: 8, padding: '8px 10px' }}>
                      <div style={{ color: '#2e9e5b', fontWeight: 800, fontSize: 12 }}>Green (1.96×)</div>
                      <div style={{ fontSize: 15, fontWeight: 800, marginTop: 3 }}>₹{f(opt.green)}</div>
                    </div>
                    <div style={{ background: '#8e44ad15', border: '1px solid #8e44ad33', borderRadius: 8, padding: '8px 10px' }}>
                      <div style={{ color: '#b975e6', fontWeight: 800, fontSize: 12 }}>Violet (4.4×)</div>
                      <div style={{ fontSize: 15, fontWeight: 800, marginTop: 3 }}>₹{f(opt.violet)}</div>
                    </div>
                    <div style={{ background: '#e5393515', border: '1px solid #e5393533', borderRadius: 8, padding: '8px 10px' }}>
                      <div style={{ color: '#ff6b6b', fontWeight: 800, fontSize: 12 }}>Red (1.96×)</div>
                      <div style={{ fontSize: 15, fontWeight: 800, marginTop: 3 }}>₹{f(opt.red)}</div>
                    </div>
                    <div style={{ background: '#f59e0b15', border: '1px solid #f59e0b33', borderRadius: 8, padding: '8px 10px' }}>
                      <div style={{ color: '#f59e0b', fontWeight: 800, fontSize: 12 }}>Big (5-9)</div>
                      <div style={{ fontSize: 15, fontWeight: 800, marginTop: 3 }}>₹{f(opt.big)}</div>
                    </div>
                    <div style={{ background: '#3b82f615', border: '1px solid #3b82f633', borderRadius: 8, padding: '8px 10px' }}>
                      <div style={{ color: '#60a5fa', fontWeight: 800, fontSize: 12 }}>Small (0-4)</div>
                      <div style={{ fontSize: 15, fontWeight: 800, marginTop: 3 }}>₹{f(opt.small)}</div>
                    </div>
                  </div>

                  {/* Numbers 0 - 9 Grid */}
                  <div style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.06)', borderRadius: 8, padding: '10px 12px' }}>
                    <div style={{ fontSize: 11, color: 'var(--mut)', marginBottom: 8, fontWeight: 600 }}>Numbers Bet Pool (8.8× payout):</div>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(90px, 1fr))', gap: 6 }}>
                      {Array.from({ length: 10 }, (_, num) => {
                        const numAmt = opt.nums[num] || 0
                        return (
                          <div 
                            key={num} 
                            style={{ 
                              display: 'flex', 
                              alignItems: 'center', 
                              justifyContent: 'space-between', 
                              background: numAmt > 0 ? 'rgba(46,230,122,0.08)' : 'rgba(255,255,255,0.03)', 
                              border: '1px solid ' + (numAmt > 0 ? 'rgba(46,230,122,0.3)' : 'rgba(255,255,255,0.05)'),
                              padding: '5px 8px', 
                              borderRadius: 6 
                            }}
                          >
                            <span className={'ball sm ' + ballClass(num)} style={{ transform: 'scale(0.85)' }}>{num}</span>
                            <span style={{ fontSize: 12, fontWeight: numAmt > 0 ? 800 : 500, color: numAmt > 0 ? 'var(--ac)' : 'var(--mut)' }}>
                              ₹{f(numAmt)}
                            </span>
                          </div>
                        )
                      })}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )
        })}
      </div>

      {totalPages > 1 && (
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 14, fontSize: 12 }}>
          <button 
            type="button"
            disabled={page === 0} 
            onClick={() => setPage(p => Math.max(0, p - 1))}
            style={{ padding: '5px 12px', background: 'var(--c2)', opacity: page === 0 ? 0.4 : 1, cursor: page === 0 ? 'default' : 'pointer' }}
          >
            ← Previous
          </button>
          <span style={{ color: 'var(--mut)' }}>Page {page + 1} of {totalPages}</span>
          <button 
            type="button"
            disabled={(page + 1) * PAGE_SIZE >= allPeriods.length} 
            onClick={() => setPage(p => p + 1)}
            style={{ padding: '5px 12px', background: 'var(--c2)', opacity: (page + 1) * PAGE_SIZE >= allPeriods.length ? 0.4 : 1, cursor: (page + 1) * PAGE_SIZE >= allPeriods.length ? 'default' : 'pointer' }}
          >
            Next →
          </button>
        </div>
      )}
    </>
  )
}

function CrashRoundsAdmin() {
  const [crashBets, setCrashBets] = useState([])
  const [loading, setLoading] = useState(true)
  const [page, setPage] = useState(0)
  const [openRounds, setOpenRounds] = useState({})
  const [st, setSt] = useState(() => cstate())

  useEffect(() => {
    const iv = setInterval(() => setSt(cstate()), 1000)
    return () => clearInterval(iv)
  }, [])

  const fetchCrashBets = async () => {
    setLoading(true)
    try {
      const { data, error } = await supabase
        .from('bets')
        .select('details, amount, win_amount, created_at')
        .eq('game', 'crash')
        .order('created_at', { ascending: false })
        .limit(2000)
      if (data) setCrashBets(data)
    } catch (e) {
      console.error('fetchCrashBets error:', e)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchCrashBets()
    const iv = setInterval(fetchCrashBets, 4000)
    return () => clearInterval(iv)
  }, [])

  // Group bets by round_id
  const roundMap = {}
  crashBets.forEach(b => {
    const rid = b.details?.round_id || Math.floor(new Date(b.created_at).getTime() / 15000)
    if (!roundMap[rid]) {
      roundMap[rid] = {
        round_id: rid,
        totalBet: 0,
        totalWin: 0,
        betsCount: 0
      }
    }
    const amt = Number(b.amount || 0)
    const win = Number(b.win_amount || 0)
    roundMap[rid].totalBet += amt
    roundMap[rid].totalWin += win
    roundMap[rid].betsCount++
  })

  // Ensure current round and past 30 rounds exist in the list
  const curRound = st?.i || Math.floor(Date.now() / 15000)
  for (let i = 0; i < 30; i++) {
    const rid = curRound - i
    if (!roundMap[rid]) {
      roundMap[rid] = {
        round_id: rid,
        totalBet: 0,
        totalWin: 0,
        betsCount: 0
      }
    }
  }

  const allRounds = Object.values(roundMap).sort((a, b) => b.round_id - a.round_id)
  const PAGE_SIZE = 10
  const totalPages = Math.max(1, Math.ceil(allRounds.length / PAGE_SIZE))
  const displayed = allRounds.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE)

  const toggleRound = (rid) => {
    setOpenRounds(prev => ({ ...prev, [rid]: !prev[rid] }))
  }

  return (
    <>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 14 }}>
        <div>
          <b>Crash Game Rounds</b>
          <div className="small" style={{ color: 'var(--mut)' }}>Click any round to view pool amounts, multiplier and payout details</div>
        </div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <span className="live" style={{ background: st.st === 'crash' ? 'var(--bad)' : 'var(--ac)' }} />
          <span style={{ fontSize: 12, color: 'var(--ac)', fontWeight: 700 }}>
            Round #{st.i} ({st.st === 'bet' ? 'Betting ' + st.left + 's' : st.st === 'crash' ? 'Crashed' : f(st.m) + '× Flying'})
          </span>
          <button onClick={fetchCrashBets} style={{ padding: '3px 8px', fontSize: 11, background: 'var(--c2)' }}>Refresh</button>
        </div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {displayed.map((r) => {
          const isLive = r.round_id === curRound
          let crashPoint = null
          try { crashPoint = cpOf(r.round_id) } catch (e) { crashPoint = 1.95 }
          const housePnl = r.totalBet - r.totalWin
          const isOpen = !!openRounds[r.round_id]

          return (
            <div 
              key={r.round_id}
              style={{ 
                background: 'var(--c2)', 
                borderRadius: 10, 
                border: '1px solid ' + (isOpen ? 'var(--ac)' : isLive ? '#2ee67a44' : '#ffffff14'),
                overflow: 'hidden',
                transition: 'border 0.2s'
              }}
            >
              {/* Header Dropdown Summary Row */}
              <div 
                onClick={() => toggleRound(r.round_id)}
                style={{ 
                  padding: '12px 14px', 
                  display: 'flex', 
                  alignItems: 'center', 
                  justifyContent: 'space-between', 
                  cursor: 'pointer',
                  userSelect: 'none',
                  gap: 10,
                  flexWrap: 'wrap'
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <b style={{ fontSize: 14 }}>Round #{r.round_id}</b>
                  {isLive ? (
                    <span style={{ fontSize: 10, background: 'var(--ac)', color: '#000', padding: '2px 7px', borderRadius: 8, fontWeight: 900 }}>
                      LIVE {st.st === 'bet' ? `(Betting ${st.left}s)` : st.st === 'crash' ? 'CRASHED' : `${f(st.m)}× FLYING`}
                    </span>
                  ) : (
                    <b style={{ fontSize: 13, color: crashPoint < 2 ? 'var(--bad)' : 'var(--ac)' }}>
                      {f(crashPoint)}×
                    </b>
                  )}
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                  <div style={{ textAlign: 'right' }}>
                    <div style={{ fontSize: 13, fontWeight: 700, color: r.totalBet > 0 ? 'var(--ac)' : 'inherit' }}>
                      Pool: ₹{f(r.totalBet)}
                    </div>
                    <div style={{ fontSize: 11, color: isLive ? '#ffd54f' : housePnl >= 0 ? 'var(--ac)' : 'var(--bad)', fontWeight: 600 }}>
                      {isLive ? `${r.betsCount} bets placed` : `House: ${housePnl >= 0 ? '+' : ''}₹${f(housePnl)}`}
                    </div>
                  </div>
                  <span style={{ 
                    fontSize: 12, 
                    color: 'var(--mut)', 
                    display: 'inline-block',
                    transform: isOpen ? 'rotate(180deg)' : 'none', 
                    transition: 'transform 0.2s' 
                  }}>
                    ▼
                  </span>
                </div>
              </div>

              {/* Collapsible Dropdown Details */}
              {isOpen && (
                <div style={{ padding: '14px', borderTop: '1px solid rgba(255,255,255,0.06)', background: 'rgba(0,0,0,0.22)' }}>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: 8 }}>
                    <div style={{ background: 'rgba(255,255,255,0.04)', padding: '8px 10px', borderRadius: 8 }}>
                      <div style={{ fontSize: 11, color: 'var(--mut)' }}>Total Bet Pool</div>
                      <div style={{ fontSize: 15, fontWeight: 800, color: 'var(--ac)', marginTop: 2 }}>₹{f(r.totalBet)}</div>
                      <div style={{ fontSize: 10, color: 'var(--mut)' }}>{r.betsCount} bets in this round</div>
                    </div>

                    <div style={{ background: 'rgba(255,255,255,0.04)', padding: '8px 10px', borderRadius: 8 }}>
                      <div style={{ fontSize: 11, color: 'var(--mut)' }}>Crash Multiplier</div>
                      <div style={{ fontSize: 15, fontWeight: 800, color: crashPoint < 2 ? 'var(--bad)' : 'var(--ac)', marginTop: 2 }}>
                        {isLive ? (st.st === 'crash' ? `Crashed at ${f(st.m)}×` : st.st === 'bet' ? 'Pending flight' : `Flying at ${f(st.m)}×`) : `${f(crashPoint)}×`}
                      </div>
                      <div style={{ fontSize: 10, color: 'var(--mut)' }}>{isLive ? 'Active live round' : 'Final settled crash multiplier'}</div>
                    </div>

                    <div style={{ background: 'rgba(255,255,255,0.04)', padding: '8px 10px', borderRadius: 8 }}>
                      <div style={{ fontSize: 11, color: 'var(--mut)' }}>Total Player Payout</div>
                      <div style={{ fontSize: 15, fontWeight: 800, color: r.totalWin > 0 ? 'var(--ac)' : 'inherit', marginTop: 2 }}>
                        ₹{f(r.totalWin)}
                      </div>
                      <div style={{ fontSize: 10, color: 'var(--mut)' }}>Total paid out to players</div>
                    </div>

                    <div style={{ background: 'rgba(255,255,255,0.04)', padding: '8px 10px', borderRadius: 8 }}>
                      <div style={{ fontSize: 11, color: 'var(--mut)' }}>House Net PnL</div>
                      <div style={{ fontSize: 15, fontWeight: 800, color: housePnl >= 0 ? 'var(--ac)' : 'var(--bad)', marginTop: 2 }}>
                        {isLive ? '—' : (housePnl >= 0 ? '+' : '') + '₹' + f(housePnl)}
                      </div>
                      <div style={{ fontSize: 10, color: 'var(--mut)' }}>{housePnl >= 0 ? 'House Profit' : 'House Loss'}</div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )
        })}
      </div>

      {totalPages > 1 && (
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 14, fontSize: 12 }}>
          <button 
            type="button"
            disabled={page === 0} 
            onClick={() => setPage(p => Math.max(0, p - 1))}
            style={{ padding: '5px 12px', background: 'var(--c2)', opacity: page === 0 ? 0.4 : 1, cursor: page === 0 ? 'default' : 'pointer' }}
          >
            ← Previous
          </button>
          <span style={{ color: 'var(--mut)' }}>Page {page + 1} of {totalPages}</span>
          <button 
            type="button"
            disabled={(page + 1) * PAGE_SIZE >= allRounds.length} 
            onClick={() => setPage(p => p + 1)}
            style={{ padding: '5px 12px', background: 'var(--c2)', opacity: (page + 1) * PAGE_SIZE >= allRounds.length ? 0.4 : 1, cursor: (page + 1) * PAGE_SIZE >= allRounds.length ? 'default' : 'pointer' }}
          >
            Next →
          </button>
        </div>
      )}
    </>
  )
}

export default function Admin() {
  const [ok, setOk] = useState(false), [authed, setAuthed] = useState(false)
  useEffect(() => { setOk(true); setAuthed(sessionStorage.getItem('rs-admin') === '1') }, [])
  const logout = async (reason = null) => {
    try {
      const response = await fetch('/api/auth/session?role=admin', { method: 'DELETE' })
      if (!response.ok) throw new Error(`Session logout failed (${response.status})`)
    } catch (error) {
      console.error('Admin session logout error:', error)
    } finally {
      sessionStorage.removeItem('rs-admin')
      setAuthed(false)
      if (reason) toast(reason)
    }
  }
  useEffect(() => {
    if (!authed) return
    let active = true
    const check = async () => {
      try {
        const res = await fetch('/api/auth/session?role=admin', { cache: 'no-store' })
        if (!active) return
        if (res.status === 401 || res.status === 403) {
          const data = await res.json().catch(() => ({}))
          const msg = data.reason === 'session_replaced'
            ? 'This admin ID was logged in from another device or browser.'
            : 'Session expired. Please sign in again.'
          logout(msg)
        }
      } catch {}
    }
    const iv = setInterval(check, 4000)
    return () => { active = false; clearInterval(iv) }
  }, [authed])
  return <>{ok && (authed ? <Panel onOut={() => logout()} /> : <Login onIn={() => { sessionStorage.setItem('rs-admin', '1'); setAuthed(true) }} />)}<Notifications /></>
}

function Login({ onIn }) {
  const [id, setId] = useState(''), [pw, setPw] = useState('')
  const [loading, setLoading] = useState(false)

  const go = async () => {
    setLoading(true)
    try {
      const rawId = id.trim().toLowerCase()
      const idMap = {
        '1': '9999999999', 'admin1': '9999999999', 'aseesh': '9999999999', '9999999999': '9999999999',
        '2': '8888888888', 'admin2': '8888888888', 'aditya': '8888888888', '8888888888': '8888888888',
        '3': '7777777777', 'admin3': '7777777777', 'arnab': '7777777777', '7777777777': '7777777777',
        '4': '6666666666', 'admin4': '6666666666', '6666666666': '6666666666'
      }
      const phone = idMap[rawId] || id.trim()
      const res = await adminLogin(phone, pw.trim())
      if (res.error) return toast(res.error)
      onIn()
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="auth"><div className="card">
      <div className="logo" style={{ fontSize: 20 }}>Admin Console</div><p className="small">Authorized access only.</p>
      <label>Admin ID (1–3, username, or phone)</label><input autoComplete="off" value={id} onChange={(e) => setId(e.target.value)} />
      <label>Password</label><input type="password" value={pw} onChange={(e) => setPw(e.target.value)} />
      <button className="p" style={{ width: '100%', marginTop: 14 }} onClick={go} disabled={loading}>
        {loading ? '...' : 'Sign in'}
      </button>
    </div></div>
  )
}

const TABS = [
  { id: 'over', label: 'Overview' },
  { id: 'color_rounds', label: 'Color Rounds' },
  { id: 'crash_rounds', label: 'Crash Rounds' },
  { id: 'games', label: 'Games' },
  { id: 'deposits', label: 'Deposits' },
  { id: 'withdrawals', label: 'Withdrawals' },
  { id: 'support', label: 'Support' },
  { id: 'announcements', label: 'Announcements' },
  { id: 'wallet', label: 'UPI / QR' },
  { id: 'users', label: 'Users' },
  { id: 'bonus', label: 'Bonus' },
  { id: 'logs', label: 'Logs' },
  { id: 'security', label: 'Security' }
]

function Panel({ onOut }) {
  const D = useDB()
  const [at, setAt] = useState('over')
  const [ap, setAp] = useState('')
  const [saving, setSaving] = useState(false)
  const [announcementHeading, setAnnouncementHeading] = useState('')
  const [announcementBody, setAnnouncementBody] = useState('')
  const [savingAnnouncement, setSavingAnnouncement] = useState(false)
  const [userPage, setUserPage] = useState(0)
  const [depFilter, setDepFilter] = useState('all')
  const [withFilter, setWithFilter] = useState('all')
  const [openReqs, setOpenReqs] = useState({})
  const [processingRequests, setProcessingRequests] = useState({})
  const [editingPayout, setEditingPayout] = useState(null)
  const [savingPayout, setSavingPayout] = useState(false)

  // Local config state
  const [c, setC] = useState(() => D.cfg || {
    edge: { dice: 1, limbo: 1, mines: 1, keno: 10, flip: 2, crash: 1, color: 5 },
    on: { dice: 1, limbo: 1, mines: 1, keno: 1, flip: 1, crash: 1, color: 1 },
    min: 1, max: 100000, upi: '8812862976@ybl', welcome: 0, dep: 50, wr: 2
  })

  useEffect(() => {
    if (D.cfg) {
      setC(JSON.parse(JSON.stringify(D.cfg)))
    }
  }, [D.cfg])

  const [usersList, setUsersList] = useState([])
  const [usersData, setUsersData] = useState({})
  const [betsData, setBetsData] = useState([])
  const [reqsData, setReqsData] = useState([])
  const [supportMessages, setSupportMessages] = useState([])
  const [supportLoadError, setSupportLoadError] = useState('')
  const [supportConversationId, setSupportConversationId] = useState(null)
  const [supportReply, setSupportReply] = useState('')
  const [sendingSupportReply, setSendingSupportReply] = useState(false)
  const [statBets, setStatBets] = useState([])
  const [dayPage, setDayPage] = useState(0)
  const [dayPageSize, setDayPageSize] = useState(10)
  const [openDays, setOpenDays] = useState({})

  // Overview statistics are shown from this date onward; older data stays in the backend
  const STATS_START = '2026-11-02T00:00:00+05:30'

  const fetchStatBets = async () => {
    const rows = []
    for (let from = 0; ; from += 1000) {
      const { data, error } = await supabase.from('bets').select('game, amount, win_amount, created_at')
        .gte('created_at', STATS_START).order('created_at', { ascending: true }).range(from, from + 999)
      if (error) { console.error('fetchStatBets error:', error); break }
      rows.push(...(data || []))
      if (!data || data.length < 1000) break
    }
    setStatBets(rows)
  }

  const fetchSupportMessages = async () => {
    try {
      const response = await fetch('/api/admin/support', { cache: 'no-store', credentials: 'same-origin' })
      let result = {}
      try {
        result = await response.json()
      } catch {}
      if (!response.ok) throw new Error(result.error || 'Could not load support inbox.')
      setSupportMessages(result.messages || [])
      setSupportLoadError('')
    } catch (error) {
      console.error('fetchSupportMessages error:', error)
      setSupportLoadError(error.message || 'Could not load support inbox.')
    }
  }

  const fetchAdminData = async () => {
    try {
      const { data: users } = await supabase.from('users').select('*').eq('is_admin', false).order('created_at', { ascending: false })
      const { data: bets } = await supabase.from('bets').select('*, users:user_id(phone)').order('created_at', { ascending: false }).limit(500)
      const { data: reqs } = await supabase.from('requests').select('*, users:user_id(phone,name,balance,total_wagered,total_bets,total_wins)').order('created_at', { ascending: false })

      const usersMap = {}
      users?.forEach(u => { usersMap[u.phone] = u })
      setUsersList(users || [])
      setUsersData(usersMap)
      setBetsData(bets || [])
      setReqsData(reqs || [])
      await fetchStatBets()
      await fetchSupportMessages()
    } catch (err) {
      console.error('fetchAdminData error:', err)
    }
  }

  useEffect(() => {
    fetchAdminData()
    const refreshTimer = setInterval(fetchAdminData, 30000)
    return () => clearInterval(refreshTimer)
  }, [])

  const refreshData = async () => {
    await fetchAdminData()
  }

  // Save config explicitly to Supabase
  const saveConfig = async () => {
    setSaving(true)
    try {
      const ok = await updateConfig(c)
      if (ok) {
        toast('Configuration saved successfully!')
      } else {
        toast('Failed to save configuration')
      }
    } catch (err) {
      console.error('saveConfig error:', err)
      toast('Error saving configuration')
    } finally {
      setSaving(false)
    }
  }

  const publishAnnouncement = async () => {
    const heading = announcementHeading.trim()
    const body = announcementBody.trim()
    if (!heading || !body) return toast('Enter both an announcement heading and message')
    if (heading.length > 120 || body.length > 3000) return toast('Announcement is too long')

    setSavingAnnouncement(true)
    try {
      const current = Array.isArray(c.announcements) ? c.announcements : []
      const announcement = {
        id: typeof crypto !== 'undefined' && crypto.randomUUID
          ? crypto.randomUUID()
          : `${Date.now()}-${Math.random().toString(36).slice(2)}`,
        heading,
        body,
        active: true,
        created_at: new Date().toISOString()
      }
      const nextConfig = { ...c, announcements: [announcement, ...current].slice(0, 100) }
      const saved = await updateConfig(nextConfig)
      if (!saved) {
        toast('Could not publish announcement')
        return
      }
      setC(nextConfig)
      setAnnouncementHeading('')
      setAnnouncementBody('')
      toast('Announcement published')
    } catch (error) {
      console.error('Announcement publish error:', error)
      toast('Could not publish announcement')
    } finally {
      setSavingAnnouncement(false)
    }
  }

  const removeAnnouncement = async (id) => {
    const current = Array.isArray(c.announcements) ? c.announcements : []
    const nextConfig = { ...c, announcements: current.filter(item => item.id !== id) }
    const saved = await updateConfig(nextConfig)
    if (!saved) {
      toast('Could not remove announcement')
      return
    }
    setC(nextConfig)
    toast('Announcement removed')
  }

  // Update handlers
  const updateEdge = (game, val) => {
    setC(prev => ({
      ...prev,
      edge: { ...(prev?.edge || {}), [game]: +val }
    }))
  }

  const updateOn = (game, enabled) => {
    setC(prev => ({
      ...prev,
      on: { ...(prev?.on || {}), [game]: enabled ? 1 : 0 }
    }))
  }

  const updateField = (field, val) => {
    setC(prev => ({
      ...prev,
      [field]: val
    }))
  }

  // Approve / Reject requests
  async function rq(id, ok) {
    if (processingRequests[id]) return
    setProcessingRequests(prev => ({ ...prev, [id]: true }))

    try {
      const r = reqsData.find((x) => x.id === id)
      if (!r) return
      if (String(r.status || '').toLowerCase() !== 'pending') {
        toast('This request has already been processed')
        return
      }

      const userObj = r.users || usersList.find(x => x.id === r.user_id) || usersData[r.users?.phone]
      const userId = r.user_id || userObj?.id
      if (!userId) {
        toast('User not found for this request')
        return
      }

      const isDeposit = String(r.type || '').toLowerCase() === 'deposit'
      const isWithdraw = String(r.type || '').toLowerCase() === 'withdraw'
      const reqAmount = Number(r.amount || 0)
      if ((!isDeposit && !isWithdraw) || !Number.isFinite(reqAmount) || reqAmount <= 0) {
        toast('Invalid request details')
        return
      }

      const { data: freshUser, error: userError } = await supabase
        .from('users')
        .select('id,balance,bonus_balance,bonus_needed')
        .eq('id', userId)
        .maybeSingle()
      if (userError || !freshUser) {
        toast('Could not load the player account')
        return
      }

      const { data: claimedRequest, error: claimError } = await supabase
        .from('requests')
        .update({ status: 'processing', updated_at: new Date().toISOString() })
        .eq('id', id)
        .eq('status', 'pending')
        .select('id')
        .maybeSingle()
      if (claimError) {
        console.error('Request claim error:', claimError)
        toast('Failed to claim this request')
        return
      }
      if (!claimedRequest) {
        toast('This request is already being processed')
        return
      }

      const restorePending = async () => {
        const { error } = await supabase
          .from('requests')
          .update({ status: 'pending', updated_at: new Date().toISOString() })
          .eq('id', id)
          .eq('status', 'processing')
        if (error) console.error('Request status rollback error:', error)
      }

      let updatedBalance = Number(freshUser.balance || 0)
      if ((isDeposit && ok) || (isWithdraw && !ok)) {
        let updated = false
        for (let attempt = 0; attempt < 3 && !updated; attempt++) {
          const { data: latestUser, error: latestError } = await supabase
            .from('users')
            .select('balance,bonus_balance,bonus_needed')
            .eq('id', userId)
            .maybeSingle()
          if (latestError || !latestUser) {
            await restorePending()
            toast('Could not load the latest player balance')
            return
          }

          const balance = Number(latestUser.balance || 0)
          const bonusBalance = Number(latestUser.bonus_balance || 0)
          const wagerRemaining = Number(latestUser.bonus_needed || 0)
          const depositBonus = Number((reqAmount * DEPOSIT_APPROVAL_BONUS_PERCENT / 100).toFixed(2))
          const credit = reqAmount
          const nextBalance = balance + credit
          const updates = {
            balance: nextBalance,
            updated_at: new Date().toISOString()
          }
          if (isDeposit) {
            updates.bonus_balance = bonusBalance + depositBonus
            updates.bonus_needed = wagerRemaining + reqAmount * DEPOSIT_WAGER_MULTIPLIER
          }

          let balanceQuery = supabase
            .from('users')
            .update(updates)
            .eq('id', userId)
          balanceQuery = latestUser.balance == null
            ? balanceQuery.is('balance', null)
            : balanceQuery.eq('balance', latestUser.balance)
          balanceQuery = latestUser.bonus_needed == null
            ? balanceQuery.is('bonus_needed', null)
            : balanceQuery.eq('bonus_needed', latestUser.bonus_needed)
          if (isDeposit) {
            balanceQuery = latestUser.bonus_balance == null
              ? balanceQuery.is('bonus_balance', null)
              : balanceQuery.eq('bonus_balance', latestUser.bonus_balance)
          }
          const { data: changedUser, error: balanceError } = await balanceQuery
            .select('id')
            .maybeSingle()
          if (balanceError) {
            console.error('Request balance update error:', balanceError)
            toast('Could not confirm the balance update; request left processing. Verify the wallet before retrying.')
            return
          }
          if (changedUser) {
            updated = true
            updatedBalance = nextBalance
          }
        }

        if (!updated) {
          await restorePending()
          toast('Player balance changed repeatedly; please try again')
          return
        }
      }

      let followUpWarning = ''
      if (isDeposit && ok) {
        const { error: transactionError } = await supabase.from('transactions').insert({
          user_id: userId,
          type: 'Deposit',
          amount: reqAmount,
          balance_after: updatedBalance,
          details: { utr: r.upi_id || r.utr, request_id: id }
        })
        if (transactionError) {
          console.error('Deposit transaction log error:', transactionError)
          followUpWarning = 'Deposit credited, but its transaction log could not be saved.'
        }

        const { data: referralData, error: referralLookupError } = await supabase
          .from('users')
          .select('referred_by')
          .eq('id', userId)
          .maybeSingle()
        if (referralLookupError) {
          console.error('Referral attribution lookup error:', referralLookupError)
          followUpWarning = 'Deposit credited, but referral attribution could not be checked. Apply the database migration and review this deposit.'
        }

        const referrerId = referralData?.referred_by
        if (referrerId && referrerId !== userId) {
          const reward = Number((reqAmount * REFERRAL_REWARD_PERCENT / 100).toFixed(2))
          let referralPaid = false
          for (let attempt = 0; attempt < 3 && !referralPaid; attempt++) {
            const { data: referrer, error: referrerError } = await supabase
              .from('users')
              .select('balance')
              .eq('id', referrerId)
              .maybeSingle()
            if (referrerError || !referrer) {
              console.error('Referral account lookup error:', referrerError)
              break
            }

            const referralBalance = Number(referrer.balance || 0)
            const nextReferralBalance = referralBalance + reward
            let referralUpdateQuery = supabase
              .from('users')
              .update({ balance: nextReferralBalance, updated_at: new Date().toISOString() })
              .eq('id', referrerId)
            referralUpdateQuery = referrer.balance == null
              ? referralUpdateQuery.is('balance', null)
              : referralUpdateQuery.eq('balance', referrer.balance)
            const { data: updatedReferrer, error: referralUpdateError } = await referralUpdateQuery
              .select('id')
              .maybeSingle()
            if (referralUpdateError) {
              console.error('Referral balance update error:', referralUpdateError)
              break
            }
            if (!updatedReferrer) continue

            const { error: referralTransactionError } = await supabase.from('transactions').insert({
              user_id: referrerId,
              type: 'Referral reward',
              amount: reward,
              balance_after: nextReferralBalance,
              details: { referred_user_id: userId, deposit_request_id: id }
            })
            if (referralTransactionError) {
              console.error('Referral transaction log error:', referralTransactionError)
              followUpWarning = 'Deposit credited, but the referral reward transaction log failed.'
            }
            referralPaid = true
          }
          if (!referralPaid) {
            followUpWarning = 'Deposit credited, but the 5% referral reward could not be paid. Please review it.'
          }
        }
      } else if (isWithdraw && !ok) {
        const { error: refundLogError } = await supabase.from('transactions').insert({
          user_id: userId,
          type: 'Withdraw refunded',
          amount: reqAmount,
          balance_after: updatedBalance,
          details: { reason: 'Rejected by admin', request_id: id }
        })
        if (refundLogError) {
          console.error('Withdrawal refund log error:', refundLogError)
          followUpWarning = 'Withdrawal refunded, but its transaction log could not be saved.'
        }
      }

      const newStatus = ok ? 'approved' : 'rejected'
      const finalRequestUpdate = {
        status: newStatus,
        updated_at: new Date().toISOString()
      }
      if (isWithdraw && !ok) {
        finalRequestUpdate.withdrawal_fee = 0
        finalRequestUpdate.payout_amount = 0
      }
      const { data: finalizedRequest, error: statusError } = await supabase
        .from('requests')
        .update(finalRequestUpdate)
        .eq('id', id)
        .eq('status', 'processing')
        .select('id')
        .maybeSingle()
      if (statusError || !finalizedRequest) {
        console.error('Request final status error:', statusError)
        toast('Request balance processed, but its final status could not be saved. Please review it.')
        return
      }

      if (isDeposit && ok) {
        const depositBonus = Number((reqAmount * DEPOSIT_APPROVAL_BONUS_PERCENT / 100).toFixed(2))
        toast(followUpWarning || ('Deposit of ₹' + f(reqAmount) + ' approved; ₹' + f(depositBonus) + ' bonus is ready to claim.'))
      } else if (isWithdraw && !ok) {
        toast(followUpWarning || ('Withdrawal rejected & ₹' + f(reqAmount) + ' refunded'))
      } else if (isWithdraw && ok) {
        const withdrawalFee = Number(r.withdrawal_fee ?? calculateWithdrawalFee(reqAmount))
        const payoutAmount = Number(r.payout_amount ?? (reqAmount - withdrawalFee))
        toast(`Withdrawal approved · pay ₹${f(payoutAmount)} after ₹${f(withdrawalFee)} platform fee`)
      } else {
        toast('Deposit rejected')
      }
    } catch (error) {
      console.error('Request approval error:', error)
      toast('Request processing failed; check the request status before retrying')
    } finally {
      setProcessingRequests(prev => ({ ...prev, [id]: false }))
      await refreshData()
    }
  }

  async function adj(phone) {
    const a = parseFloat(prompt('Add (+) or remove (-) coins'))
    if (!a) return
    const u = usersData[phone]
    if (!u) return

    const newBal = Number(u.balance || 0) + a
    const { error } = await supabase.from('users').update({ balance: newBal, updated_at: new Date().toISOString() }).eq('id', u.id)
    if (error) return toast('Failed to adjust balance')

    await supabase.from('transactions').insert({ 
      user_id: u.id, 
      type: 'Admin adjustment', 
      amount: a, 
      balance_after: newBal, 
      details: {} 
    })
    toast('Balance updated to ₹' + f(newBal))
    await refreshData()
  }

  async function toggleBan(phone) {
    const u = usersData[phone]
    if (!u) return

    const newStatus = !u.is_banned
    const { error } = await supabase.from('users').update({ is_banned: newStatus, updated_at: new Date().toISOString() }).eq('id', u.id)
    if (error) return toast('Failed to update ban status')

    toast(newStatus ? 'User blocked' : 'User unblocked')
    await refreshData()
  }

  const toggleReqDropdown = (id) => {
    setOpenReqs(prev => ({ ...prev, [id]: !prev[id] }))
  }

  const savePayoutDetails = async (requestId) => {
    const details = String(editingPayout?.details || '').trim()
    if (!details) return toast('Enter the player payout details')

    setSavingPayout(true)
    try {
      const { error } = await supabase
        .from('requests')
        .update({ upi_id: details, updated_at: new Date().toISOString() })
        .eq('id', requestId)
        .eq('type', 'withdraw')
      if (error) {
        console.error('Payout details update error:', error)
        toast('Could not update payout details')
        return
      }

      setReqsData(prev => prev.map(request => request.id === requestId
        ? { ...request, upi_id: details, updated_at: new Date().toISOString() }
        : request
      ))
      setEditingPayout(null)
      toast('Player payout details updated')
    } finally {
      setSavingPayout(false)
    }
  }

  const sendSupportReply = async () => {
    const conversationMessage = supportMessages.find(item => item.conversation_id === supportConversationId)
    const message = supportReply.trim()
    if (!conversationMessage || !message || sendingSupportReply) return
    setSendingSupportReply(true)
    try {
      const response = await fetch('/api/admin/support', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ conversationId: supportConversationId, message })
      })
      let result = {}
      try {
        result = await response.json()
      } catch {}
      if (!response.ok) throw new Error(result.error || 'Could not send support reply.')
      setSupportReply('')
      await fetchSupportMessages()
    } catch (error) {
      console.error('Support reply error:', error)
      setSupportLoadError(error.message || 'Could not send support reply.')
    } finally {
      setSendingSupportReply(false)
    }
  }

  const players = Object.keys(usersData)
  const supportConversations = Object.values(supportMessages.reduce((groups, message) => {
    const id = message.conversation_id || `legacy:${message.user_id}`
    const current = groups[id] || { id, userId: message.user_id, messages: [] }
    current.messages.push(message)
    groups[id] = current
    return groups
  }, {})).sort((a, b) => {
    const aLast = a.messages[a.messages.length - 1]?.created_at || ''
    const bLast = b.messages[b.messages.length - 1]?.created_at || ''
    return aLast < bLast ? 1 : -1
  })
  const selectedSupport = supportConversations.find(conversation => conversation.id === supportConversationId) || null
  const vol = statBets.reduce((s, x) => s + (Number(x.amount) || 0), 0)
  const profit = statBets.reduce((s, x) => s + (Number(x.amount) || 0) - (Number(x.win_amount) || 0), 0)

  const dayMap = {}
  statBets.forEach(x => {
    const day = new Date(x.created_at).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' })
    const d = dayMap[day] || (dayMap[day] = { day, bets: 0, volume: 0, payout: 0, games: {} })
    const amt = Number(x.amount) || 0, win = Number(x.win_amount) || 0
    d.bets++; d.volume += amt; d.payout += win
    const g = d.games[x.game] || (d.games[x.game] = { bets: 0, volume: 0, payout: 0 })
    g.bets++; g.volume += amt; g.payout += win
  })
  const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' })
  if (!dayMap[today]) dayMap[today] = { day: today, bets: 0, volume: 0, payout: 0, games: {} }
  const dayRows = Object.values(dayMap).sort((a, b) => (a.day < b.day ? 1 : -1))
  const dayTotalPages = Math.max(1, Math.ceil(dayRows.length / dayPageSize))
  const dayDisplayed = dayRows.slice(dayPage * dayPageSize, (dayPage + 1) * dayPageSize)

  const deposits = reqsData.filter(r => String(r.type || '').toLowerCase() === 'deposit')
  const withdrawals = reqsData.filter(r => String(r.type || '').toLowerCase() === 'withdraw')

  const pendingDeposits = deposits.filter(r => String(r.status || '').toLowerCase() === 'pending')
  const pendingWithdrawals = withdrawals.filter(r => String(r.status || '').toLowerCase() === 'pending')

  // Filtered deposits
  const filteredDeposits = deposits.filter(r => {
    if (depFilter === 'all') return true
    return String(r.status || '').toLowerCase() === depFilter
  })

  // Filtered withdrawals
  const filteredWithdrawals = withdrawals.filter(r => {
    if (withFilter === 'all') return true
    return String(r.status || '').toLowerCase() === withFilter
  })

  // Render a request card with minimum details & expandable dropdown
  const renderRequestCard = (r, isDep = true) => {
    const isOpen = !!openReqs[r.id]
    const status = String(r.status || 'pending').toLowerCase()
    const isPending = status === 'pending'
    const isProcessing = status === 'processing' || !!processingRequests[r.id]
    const isApproved = status === 'approved'
    const userPhone = r.users?.phone || usersList.find(x => x.id === r.user_id)?.phone || 'Unknown'
    const userBal = r.users?.balance ?? usersList.find(x => x.id === r.user_id)?.balance ?? 0
    const userName = r.users?.name || usersList.find(x => x.id === r.user_id)?.name
    const withdrawalFee = Number(r.withdrawal_fee || 0)
    const payoutAmount = status === 'rejected'
      ? null
      : Number(r.payout_amount || (Number(r.amount || 0) - withdrawalFee))

    const badgeColor = isApproved ? 'var(--ac)' : isPending || isProcessing ? '#f59e0b' : 'var(--bad)'
    const badgeBg = isApproved ? '#2ee67a22' : isPending || isProcessing ? '#f59e0b22' : '#ff5a5a22'

    return (
      <div key={r.id} style={{ 
        background: 'var(--c2)', 
        borderRadius: 12, 
        border: '1px solid ' + (isOpen ? 'var(--ac)' : '#ffffff14'), 
        marginBottom: 10,
        overflow: 'hidden',
        transition: 'border .2s'
      }}>
        {/* Main Header Row - Minimum Details */}
        <div style={{ 
          padding: '12px 14px', 
          display: 'flex', 
          alignItems: 'center', 
          justifyContent: 'space-between', 
          flexWrap: 'wrap', 
          gap: 10 
        }}>
          {/* User info & amount */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 150 }}>
            <div style={{ 
              width: 36, 
              height: 36, 
              borderRadius: '50%', 
              background: isDep ? '#2ee67a22' : '#f59e0b22', 
              color: isDep ? 'var(--ac)' : '#f59e0b',
              display: 'flex', 
              alignItems: 'center', 
              justifyContent: 'center',
              fontWeight: 800,
              fontSize: 16
            }}>
              {isDep ? '↓' : '↑'}
            </div>
            <div>
              <div style={{ fontWeight: 700, fontSize: 14 }}>{userPhone}</div>
              <div className="small" style={{ color: 'var(--mut)', fontSize: 11 }}>
                {new Date(r.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} · {new Date(r.created_at).toLocaleDateString()}
              </div>
            </div>
          </div>

          {/* Amount & Status Badge */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div style={{ textAlign: 'right' }}>
              <div style={{ fontWeight: 800, fontSize: 15, color: isDep ? 'var(--ac)' : '#fff' }}>
                ₹{f(r.amount)}
              </div>
              {!isDep && (
                <div className="small" style={{ color: 'var(--mut)', fontSize: 10 }}>
                  Fee ₹{f(withdrawalFee)} · Pay {payoutAmount == null ? '—' : `₹${f(payoutAmount)}`}
                </div>
              )}
              <span style={{ 
                fontSize: 10, 
                fontWeight: 700, 
                padding: '2px 6px', 
                borderRadius: 4, 
                background: badgeBg, 
                color: badgeColor, 
                textTransform: 'uppercase',
                display: 'inline-block'
              }}>
                {status}
              </span>
            </div>
          </div>

          {/* Action buttons (Tick / Cross) & Dropdown Button */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'nowrap' }}>
            {isPending && (
              <>
                <button 
                  className="p" 
                  title="Approve"
                  style={{ padding: '6px 12px', fontSize: 13, background: 'var(--ac)', color: '#000', fontWeight: 800 }} 
                  onClick={(e) => { e.stopPropagation(); rq(r.id, 1) }}
                  disabled={isProcessing}
                >
                  ✓
                </button>
                <button 
                  className="d" 
                  title="Reject"
                  style={{ padding: '6px 12px', fontSize: 13, background: 'var(--bad)', fontWeight: 800 }} 
                  onClick={(e) => { e.stopPropagation(); rq(r.id, 0) }}
                  disabled={isProcessing}
                >
                  ✕
                </button>
              </>
            )}
            <button 
              onClick={() => toggleReqDropdown(r.id)} 
              style={{ 
                padding: '6px 10px', 
                fontSize: 12, 
                background: '#ffffff14', 
                border: 'none', 
                color: '#fff',
                cursor: 'pointer',
                borderRadius: 8
              }}
            >
              {isOpen ? '▲ Details' : '▼ Details'}
            </button>
          </div>
        </div>

        {/* Collapsible Dropdown Area - All Crucial Details */}
        {isOpen && (
          <div style={{ 
            padding: '12px 14px', 
            borderTop: '1px solid #ffffff14', 
            background: 'var(--c1)',
            fontSize: 13
          }}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 10, marginBottom: 10 }}>
              <div>
                <span className="small" style={{ color: 'var(--mut)' }}>Request ID</span>
                <div style={{ fontSize: 11, wordBreak: 'break-all', fontFamily: 'monospace' }}>{r.id}</div>
              </div>
              <div>
                <span className="small" style={{ color: 'var(--mut)' }}>Player Balance</span>
                <div style={{ fontWeight: 700 }}>₹{f(userBal)}</div>
              </div>
              {!isDep && (
                <>
                  <div>
                    <span className="small" style={{ color: 'var(--mut)' }}>Platform Fee</span>
                    <div style={{ fontWeight: 700 }}>₹{f(withdrawalFee)}</div>
                  </div>
                  <div>
                    <span className="small" style={{ color: 'var(--mut)' }}>Net Payout</span>
                    <div style={{ fontWeight: 700 }}>{payoutAmount == null ? '—' : `₹${f(payoutAmount)}`}</div>
                  </div>
                </>
              )}
              <div>
                <span className="small" style={{ color: 'var(--mut)' }}>{isDep ? 'UTR / Txn Ref' : 'Withdrawal UPI / Details'}</span>
                {isDep ? (
                  <div style={{ fontWeight: 700, color: '#f59e0b', wordBreak: 'break-all' }}>
                    {r.upi_id || r.utr || 'None provided'}
                  </div>
                ) : editingPayout?.id === r.id ? (
                  <div style={{ display: 'flex', gap: 6, marginTop: 4, flexWrap: 'wrap' }}>
                    <input
                      value={editingPayout.details}
                      onChange={(e) => setEditingPayout(prev => ({ ...prev, details: e.target.value }))}
                      placeholder="UPI ID or bank details"
                      style={{ flex: '1 1 220px', minWidth: 0 }}
                    />
                    <button
                      className="p"
                      onClick={() => savePayoutDetails(r.id)}
                      disabled={savingPayout}
                      style={{ padding: '6px 10px' }}
                    >
                      {savingPayout ? 'Saving...' : 'Save'}
                    </button>
                    <button
                      onClick={() => setEditingPayout(null)}
                      disabled={savingPayout}
                      style={{ padding: '6px 10px' }}
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <div style={{ fontWeight: 700, color: '#f59e0b', wordBreak: 'break-all' }}>
                    {r.upi_id || r.utr || 'None provided'}
                  </div>
                )}
              </div>
              <div>
                <span className="small" style={{ color: 'var(--mut)' }}>Submitted At</span>
                <div>{new Date(r.created_at).toLocaleString()}</div>
              </div>
            </div>

            {!isDep && editingPayout?.id !== r.id && (
              <button
                onClick={() => setEditingPayout({ id: r.id, details: r.upi_id || r.utr || '' })}
                style={{ padding: '7px 10px', marginTop: 4 }}
              >
                Edit payout details
              </button>
            )}

            {isPending && (
              <div style={{ display: 'flex', gap: 8, marginTop: 10, paddingTop: 10, borderTop: '1px solid #ffffff0a' }}>
                <button 
                  className="p" 
                  style={{ flex: 1, padding: '8px', background: 'var(--ac)', color: '#000', fontWeight: 700 }}
                  onClick={() => rq(r.id, 1)}
                  disabled={isProcessing}
                >
                  ✓ Approve {isDep ? 'Deposit' : 'Withdrawal'}
                </button>
                <button 
                  className="d" 
                  style={{ flex: 1, padding: '8px', background: 'var(--bad)', fontWeight: 700 }}
                  onClick={() => rq(r.id, 0)}
                  disabled={isProcessing}
                >
                  ✕ Reject {isDep ? 'Deposit' : 'Withdrawal'}
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    )
  }

  return (
    <>
      <header>
        <span className="logo">♠ Admin Console</span>
        <button className="d" onClick={onOut}>Log out</button>
      </header>
      <main>
        {/* Navigation Tabs */}
        <div className="chips" style={{ marginBottom: 12, overflowX: 'auto', WebkitOverflowScrolling: 'touch', whiteSpace: 'nowrap', paddingBottom: 4 }}>
          {TABS.map((t) => {
            let badge = null
            if (t.id === 'deposits' && pendingDeposits.length > 0) badge = pendingDeposits.length
            if (t.id === 'withdrawals' && pendingWithdrawals.length > 0) badge = pendingWithdrawals.length

            return (
              <button 
                key={t.id} 
                className={t.id === at ? 'on' : ''} 
                onClick={() => setAt(t.id)}
                style={{ position: 'relative' }}
              >
                {t.label}
                {badge && (
                  <span style={{ 
                    marginLeft: 6, 
                    background: 'var(--bad)', 
                    color: '#fff', 
                    fontSize: 10, 
                    padding: '1px 5px', 
                    borderRadius: 10,
                    fontWeight: 800
                  }}>
                    {badge}
                  </span>
                )}
              </button>
            )
          })}
        </div>

        <div className="card">
          {/* TAB 1: OVERVIEW */}
                    {/* TAB: COLOR ROUNDS */}
          {at === 'color_rounds' && <ColorRoundsAdmin />}

          {/* TAB: CRASH ROUNDS */}
          {at === 'crash_rounds' && <CrashRoundsAdmin />}

          {/* TAB 1: OVERVIEW */}
          {at === 'over' && (
            <div style={{ overflowX: 'auto', WebkitOverflowScrolling: 'touch' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 10 }}>
                <b>Net Profit Overview</b>
                <button onClick={refreshData} style={{ padding: '5px 10px', fontSize: 12, background: 'var(--c2)' }}>Refresh</button>
              </div>
              <table style={{ width: '100%', minWidth: 300 }}>
                <tbody>
                  <tr><td>Players Registered</td><td><b>{players.length}</b></td></tr>
                  <tr><td>Total Bets Logged</td><td><b>{statBets.length}</b></td></tr>
                  <tr><td>Total Volume</td><td><b style={{ color: 'var(--ac)' }}>₹{f(vol)}</b></td></tr>
                  <tr><td>House Net Profit</td><td style={{ color: profit >= 0 ? 'var(--ac)' : 'var(--bad)', fontWeight: 700 }}>₹{f(profit)}</td></tr>
                  <tr><td>Pending Deposits</td><td><b style={{ color: pendingDeposits.length ? '#f59e0b' : 'inherit' }}>{pendingDeposits.length}</b></td></tr>
                  <tr><td>Pending Withdrawals</td><td><b style={{ color: pendingWithdrawals.length ? 'var(--bad)' : 'inherit' }}>{pendingWithdrawals.length}</b></td></tr>
                </tbody>
              </table>
              <h3 style={{ margin: '18px 0 8px' }}>Daily Analysis</h3>
              {dayDisplayed.map(d => {
                const open = !!openDays[d.day], p = d.volume - d.payout
                return (
                  <div key={d.day} style={{ background: 'var(--c2)', borderRadius: 12, border: '1px solid ' + (open ? 'var(--ac)' : '#ffffff14'), marginBottom: 8, overflow: 'hidden' }}>
                    <div onClick={() => setOpenDays(prev => ({ ...prev, [d.day]: !prev[d.day] }))} style={{ padding: '12px 14px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap', cursor: 'pointer' }}>
                      <div>
                        <div style={{ fontWeight: 700 }}>{new Date(d.day + 'T00:00:00').toLocaleDateString()}</div>
                        <div className="small" style={{ color: 'var(--mut)', fontSize: 11 }}>{d.bets} bets · Volume ₹{f(d.volume)}</div>
                      </div>
                      <div style={{ fontWeight: 800, color: p >= 0 ? 'var(--ac)' : 'var(--bad)' }}>₹{f(p)} {open ? '▲' : '▼'}</div>
                    </div>
                    {open && (
                      <div style={{ padding: '0 14px 12px', overflowX: 'auto' }}>
                        <table style={{ width: '100%', minWidth: 300 }}>
                          <thead><tr><th>Game</th><th>Bets</th><th>Volume</th><th>Payout</th><th>Profit</th></tr></thead>
                          <tbody>
                            {Object.entries(d.games).map(([g, v]) => (
                              <tr key={g}>
                                <td style={{ textTransform: 'capitalize' }}>{g}</td><td>{v.bets}</td><td>₹{f(v.volume)}</td><td>₹{f(v.payout)}</td>
                                <td style={{ color: v.volume - v.payout >= 0 ? 'var(--ac)' : 'var(--bad)' }}>₹{f(v.volume - v.payout)}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                )
              })}
              {!dayRows.length && <p className="small">No bets logged yet</p>}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginTop: 8 }}>
                <label className="small" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>Per page
                  <select value={dayPageSize} onChange={(e) => { setDayPageSize(+e.target.value); setDayPage(0) }}>
                    {[10, 25, 50].map(n => <option key={n} value={n}>{n}</option>)}
                  </select>
                </label>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <button disabled={dayPage === 0} onClick={() => setDayPage(p => p - 1)} style={{ padding: '5px 12px', background: 'var(--c2)', opacity: dayPage === 0 ? 0.4 : 1 }}>Prev</button>
                  <span className="small">Page {dayPage + 1} / {dayTotalPages}</span>
                  <button disabled={dayPage + 1 >= dayTotalPages} onClick={() => setDayPage(p => p + 1)} style={{ padding: '5px 12px', background: 'var(--c2)', opacity: dayPage + 1 >= dayTotalPages ? 0.4 : 1 }}>Next</button>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: GAMES CONFIG */}
          {at === 'games' && (
            <>
              <p className="small">Set house edge (%) and toggle games on/off. Click Save Changes to persist.</p>
              <div style={{ width: '100%', overflowX: 'auto', WebkitOverflowScrolling: 'touch', margin: '8px 0' }}>
                <table style={{ minWidth: 320, width: '100%' }}>
                  <thead>
                    <tr><th>Game</th><th>House Edge (%)</th><th>Status</th></tr>
                  </thead>
                  <tbody>
                    {GAMES.map(([k, n]) => (
                      <tr key={k}>
                        <td style={{ fontWeight: 600 }}>{n}</td>
                        <td style={{ width: 120 }}>
                          <input 
                            type="number" 
                            step="0.5" 
                            min="0" 
                            max="20" 
                            value={c.edge?.[k] ?? 1} 
                            onChange={(e) => updateEdge(k, e.target.value)} 
                            style={{ width: 90 }}
                          />
                        </td>
                        <td>
                          <label style={{ margin: 0, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 6 }}>
                            <input 
                              type="checkbox" 
                              checked={!!c.on?.[k]} 
                              onChange={(e) => updateOn(k, e.target.checked)} 
                            />
                            <span>{c.on?.[k] ? 'Active' : 'Off'}</span>
                          </label>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="row" style={{ marginTop: 12 }}>
                <div>
                  <label>Min Bet (₹)</label>
                  <input type="number" value={c.min ?? 1} onChange={(e) => updateField('min', +e.target.value)} />
                </div>
                <div>
                  <label>Max Bet (₹)</label>
                  <input type="number" value={c.max ?? 100000} onChange={(e) => updateField('max', +e.target.value)} />
                </div>
              </div>

              <div className="card" style={{ marginTop: 14, padding: 14, background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.1)' }}>
                <b style={{ display: 'block', marginBottom: 4 }}>Profit &amp; Risk Limits (All Games)</b>
                <p className="small" style={{ margin: '0 0 10px' }}>
                  Controls cumulative profit/loss relative to each player&apos;s last approved deposit across all games.
                </p>
                <div className="row">
                  <div>
                    <label>Max Profit Limit (%)</label>
                    <input
                      type="number"
                      min="0"
                      max="500"
                      step="5"
                      value={c.maxProfitPct ?? 50}
                      onChange={(e) => updateField('maxProfitPct', Math.max(0, +e.target.value))}
                    />
                  </div>
                  <div>
                    <label>Minus / Loss Limit (%)</label>
                    <input
                      type="number"
                      min="0"
                      max="100"
                      step="5"
                      value={c.minLossPct ?? 40}
                      onChange={(e) => updateField('minLossPct', Math.min(100, Math.max(0, +e.target.value)))}
                    />
                  </div>
                </div>
                <label style={{ marginTop: 12, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 8 }}>
                  <input
                    type="checkbox"
                    checked={c.freeRun !== false}
                    onChange={(e) => updateField('freeRun', e.target.checked)}
                  />
                  <span>Allow game to run freely (can drop to ₹0 balance; max still capped at Max Profit %)</span>
                </label>

                <div style={{ marginTop: 14, paddingTop: 12, borderTop: '1px solid rgba(255,255,255,0.1)' }}>
                  <label style={{ margin: '0 0 8px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 8 }}>
                    <input
                      type="checkbox"
                      checked={Boolean(c.milestoneJackpotEnabled)}
                      onChange={(e) => updateField('milestoneJackpotEnabled', e.target.checked)}
                    />
                    <span><b>Slot Bet Milestone Jackpot</b> (separate temporary bonus above normal cap)</span>
                  </label>
                  <div className="row">
                    <div>
                      <label>Trigger After Slot Bets</label>
                      <input
                        type="number"
                        min="1"
                        max="500"
                        step="1"
                        value={c.milestoneBets ?? 25}
                        onChange={(e) => updateField('milestoneBets', Math.max(1, Math.round(+e.target.value || 25)))}
                      />
                    </div>
                    <div>
                      <label>Jackpot Multiplier (× Last Deposit)</label>
                      <input
                        type="number"
                        min="1"
                        max="100"
                        step="1"
                        value={c.milestoneMult ?? 15}
                        onChange={(e) => updateField('milestoneMult', Math.max(1, +e.target.value || 15))}
                      />
                    </div>
                  </div>
                </div>
              </div>

              <button 
                className="p" 
                style={{ width: '100%', marginTop: 14, padding: 12 }} 
                onClick={saveConfig} 
                disabled={saving}
              >
                {saving ? 'Saving...' : '💾 Save Changes'}
              </button>
            </>
          )}

          {/* TAB 3: DEPOSITS */}
          {at === 'deposits' && (
            <>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
                <b>Deposits ({deposits.length})</b>
                <div className="chips" style={{ margin: 0 }}>
                  {['all', 'pending', 'processing', 'approved', 'rejected'].map((st) => (
                    <button 
                      key={st} 
                      className={depFilter === st ? 'on' : ''} 
                      onClick={() => setDepFilter(st)}
                      style={{ padding: '4px 10px', fontSize: 12 }}
                    >
                      {st[0].toUpperCase() + st.slice(1)}
                    </button>
                  ))}
                </div>
              </div>

              {filteredDeposits.length === 0 ? (
                <p className="small" style={{ textAlign: 'center', padding: '20px 0' }}>No {depFilter !== 'all' ? depFilter : ''} deposits found</p>
              ) : (
                filteredDeposits.map(r => renderRequestCard(r, true))
              )}
            </>
          )}

          {/* TAB 4: WITHDRAWALS */}
          {at === 'withdrawals' && (
            <>
              <div className="card" style={{ marginBottom: 12, padding: 12, background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.1)' }}>
                <label style={{ margin: 0, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 10 }}>
                  <input
                    type="checkbox"
                    checked={c.lockWithdrawUpi !== false}
                    onChange={async (e) => {
                      const nextVal = e.target.checked
                      const nextConfig = { ...c, lockWithdrawUpi: nextVal }
                      setC(nextConfig)
                      const saved = await updateConfig(nextConfig)
                      toast(saved
                        ? (nextVal ? 'Locked players to 1 withdrawal UPI/Bank account' : 'Unlocked: players can use multiple withdrawal accounts')
                        : 'Could not save rule')
                    }}
                  />
                  <div>
                    <b style={{ display: 'block', fontSize: 13 }}>Single Withdrawal Account Lock</b>
                    <small style={{ color: 'var(--mut)' }}>
                      When enabled, each player ID can only withdraw to their first registered UPI / Bank account.
                    </small>
                  </div>
                </label>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
                <b>Withdrawals ({withdrawals.length})</b>
                <div className="chips" style={{ margin: 0 }}>
                  {['all', 'pending', 'processing', 'approved', 'rejected'].map((st) => (
                    <button 
                      key={st} 
                      className={withFilter === st ? 'on' : ''} 
                      onClick={() => setWithFilter(st)}
                      style={{ padding: '4px 10px', fontSize: 12 }}
                    >
                      {st[0].toUpperCase() + st.slice(1)}
                    </button>
                  ))}
                </div>
              </div>

              {filteredWithdrawals.length === 0 ? (
                <p className="small" style={{ textAlign: 'center', padding: '20px 0' }}>No {withFilter !== 'all' ? withFilter : ''} withdrawals found</p>
              ) : (
                filteredWithdrawals.map(r => renderRequestCard(r, false))
              )}
            </>
          )}

          {/* TAB 5: SUPPORT */}
          {at === 'support' && (
            <div className="admin-support-layout">
              <aside className="admin-support-inbox">
                <div className="admin-support-inbox-heading">
                  <div><b>Customer care inbox</b><small>{supportConversations.length} conversations</small></div>
                  <button type="button" onClick={fetchSupportMessages} aria-label="Refresh support inbox">↻</button>
                </div>
                {supportLoadError && <p className="admin-support-load-error" role="alert">{supportLoadError}</p>}
                <div className="admin-support-conversation-list">
                  {!supportConversations.length && <p className="small admin-support-empty-list">No support messages yet.</p>}
                  {supportConversations.map(conversation => {
                    const latest = conversation.messages[conversation.messages.length - 1]
                    const phone = latest.users?.phone || 'Unknown user'
                    const name = latest.users?.name
                    return (
                      <button
                        type="button"
                        key={conversation.id}
                        onClick={() => setSupportConversationId(conversation.id)}
                        className={`admin-support-conversation ${conversation.id === supportConversationId ? 'selected' : ''}`}
                        aria-pressed={conversation.id === supportConversationId}
                      >
                        <b>{name ? `${name} · ${phone}` : phone}</b>
                        <span>{latest.message}</span>
                        <time>{new Date(latest.created_at).toLocaleString()}</time>
                      </button>
                    )
                  })}
                </div>
              </aside>
              <section className="admin-support-thread">
                {!selectedSupport ? (
                  <div className="admin-support-empty-thread">
                    <b>Select a conversation</b>
                    <span>Choose a player chat from the inbox to read and reply.</span>
                  </div>
                ) : (
                  <>
                    <div className="admin-support-thread-heading">
                      <div>
                        <b>{selectedSupport.messages[0]?.users?.name || 'User'}</b>
                        <small>{selectedSupport.messages[0]?.users?.phone || 'Unknown number'} · {selectedSupport.messages.length} messages</small>
                      </div>
                    </div>
                    <div className="admin-support-messages" aria-live="polite">
                      {selectedSupport.messages.map(message => (
                        <div key={message.id} className={`admin-support-message ${message.sender_role === 'user' ? 'from-player' : 'from-team'}`}>
                          <div>{message.message}</div>
                          <small>{message.sender_role} · {new Date(message.created_at).toLocaleString()}</small>
                        </div>
                      ))}
                    </div>
                    <form className="admin-support-reply" onSubmit={event => { event.preventDefault(); sendSupportReply() }}>
                      <textarea value={supportReply} onChange={(e) => setSupportReply(e.target.value)} placeholder="Write a helpful reply…" rows={3} maxLength={2000} aria-label="Write a support reply" />
                      <button className="p" type="submit" disabled={sendingSupportReply || !supportReply.trim()}>
                        {sendingSupportReply ? 'Sending…' : 'Send reply'}
                      </button>
                    </form>
                  </>
                )}
              </section>
            </div>
          )}

          {at === 'announcements' && (
            <section className="admin-announcement-form">
              <b>Publish announcement</b>
              <p className="small">Published messages appear in every player’s Announcements tab.</p>
              <label>Heading</label>
              <input
                className="admin-announcement-heading"
                value={announcementHeading}
                onChange={event => setAnnouncementHeading(event.target.value)}
                maxLength={120}
                placeholder="Announcement heading"
              />
              <label>Message</label>
              <textarea
                className="admin-announcement-body"
                value={announcementBody}
                onChange={event => setAnnouncementBody(event.target.value)}
                rows={5}
                maxLength={3000}
                placeholder="Write the message players will see"
              />
              <button
                className="p"
                style={{ width: '100%', marginTop: 10 }}
                onClick={publishAnnouncement}
                disabled={savingAnnouncement || !announcementHeading.trim() || !announcementBody.trim()}
              >
                {savingAnnouncement ? 'Publishing…' : 'Publish announcement'}
              </button>

              <h3 style={{ marginTop: 20 }}>Published announcements</h3>
              {(Array.isArray(c.announcements) ? c.announcements : []).map(announcement => (
                <article key={announcement.id} style={{ marginTop: 8, padding: 12, borderRadius: 10, background: 'var(--c2)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 }}>
                    <b>{announcement.heading}</b>
                    <button className="d" onClick={() => removeAnnouncement(announcement.id)} style={{ padding: '5px 9px' }}>Delete</button>
                  </div>
                  <p className="small" style={{ whiteSpace: 'pre-wrap' }}>{announcement.body}</p>
                  <small className="small">{new Date(announcement.created_at).toLocaleString()}</small>
                </article>
              ))}
              {!c.announcements?.length && <p className="small">No announcements have been published.</p>}
            </section>
          )}

          {/* TAB 5: WALLET / UPI SETTINGS (Multiple Rotating UPI IDs) */}
          {at === 'wallet' && (() => {
            const upiList = String(c.upi || '')
              .split(/[\n,]+/)
              .map(v => v.trim())
              .filter(Boolean)
            return (
              <>
                <b>House UPI Settings (Rotating Pool)</b>
                <p className="small">Add multiple UPI IDs (one per line or comma-separated). Every player deposit randomly rotates to one of these UPI IDs.</p>
                <label>Deposit Receiving UPI IDs ({upiList.length} active)</label>
                <textarea
                  rows={5}
                  value={c.upi || ''}
                  onChange={(e) => updateField('upi', e.target.value)}
                  placeholder={'8812862976@ybl\nmerchant2@okaxis\nmerchant3@paytm'}
                  style={{ width: '100%', padding: 10, borderRadius: 10, background: 'var(--bg)', color: 'var(--tx)', border: '1px solid var(--ln)', fontFamily: 'ui-monospace,monospace', fontSize: 13 }}
                />
                {upiList.length > 0 && (
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 8 }}>
                    {upiList.map((id, idx) => (
                      <span
                        key={`${id}-${idx}`}
                        style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '4px 9px', borderRadius: 999, background: 'rgba(245,183,39,.14)', border: '1px solid rgba(245,183,39,.35)', color: '#ffe07a', fontSize: 12 }}
                      >
                        {id}
                        <button
                          type="button"
                          onClick={() => {
                            const next = upiList.filter((_, i) => i !== idx).join('\n')
                            updateField('upi', next)
                          }}
                          style={{ padding: 0, width: 16, height: 16, borderRadius: '50%', background: 'rgba(255,255,255,.16)', color: '#fff', fontSize: 12, lineHeight: 1 }}
                          aria-label={`Remove ${id}`}
                        >×</button>
                      </span>
                    ))}
                  </div>
                )}
                <h3 style={{ marginTop: 18 }}>Brand-specific UPI QR destinations</h3>
                <p className="small">Each destination uses the same timed QR and UTR verification flow. If blank, the shared rotating UPI pool is used.</p>
                {[
                  ['phonepe', 'PhonePe UPI ID'],
                  ['gpay', 'Google Pay UPI ID'],
                  ['paytm', 'Paytm UPI ID']
                ].map(([key, label]) => (
                  <div key={key}>
                    <label>{label}</label>
                    <input
                      type="text"
                      value={c.upiChannels?.[key] || ''}
                      onChange={(e) => updateField('upiChannels', { ...(c.upiChannels || {}), [key]: e.target.value })}
                      placeholder="merchant@bank"
                    />
                  </div>
                ))}
                <button
                  className="p"
                  style={{ width: '100%', marginTop: 14, padding: 12 }}
                  onClick={saveConfig}
                  disabled={saving}
                >
                  {saving ? 'Saving...' : '💾 Save payment settings'}
                </button>
              </>
            )
          })()}

          {/* TAB 6: USERS (10 Per Page + Numbered Pagination Top & Bottom) */}
          {at === 'users' && (() => {
            const pageSize = 10
            const totalPages = Math.ceil(usersList.length / pageSize) || 1
            const currentPage = Math.min(userPage, totalPages - 1)
            const paginated = usersList.slice(currentPage * pageSize, (currentPage + 1) * pageSize)

            // Pagination Controls Component
            const renderPagination = () => (
              <div style={{ 
                display: 'flex', 
                alignItems: 'center', 
                justifyContent: 'center', 
                flexWrap: 'wrap', 
                gap: 6, 
                margin: '10px 0' 
              }}>
                <button 
                  disabled={currentPage === 0} 
                  onClick={() => setUserPage(p => Math.max(0, p - 1))}
                  style={{ padding: '6px 12px', fontSize: 12 }}
                >
                  ← Prev
                </button>
                {Array.from({ length: totalPages }, (_, idx) => (
                  <button 
                    key={idx} 
                    className={idx === currentPage ? 'p' : ''} 
                    onClick={() => setUserPage(idx)}
                    style={{ 
                      minWidth: 32, 
                      padding: '6px 8px', 
                      fontSize: 12,
                      fontWeight: idx === currentPage ? 800 : 400
                    }}
                  >
                    {idx + 1}
                  </button>
                ))}
                <button 
                  disabled={currentPage >= totalPages - 1} 
                  onClick={() => setUserPage(p => Math.min(totalPages - 1, p + 1))}
                  style={{ padding: '6px 12px', fontSize: 12 }}
                >
                  Next →
                </button>
              </div>
            )

            return (
              <>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6, marginBottom: 8 }}>
                  <b>Registered Players ({usersList.length})</b>
                  <span className="small">Page {currentPage + 1} of {totalPages} (10 users / page)</span>
                </div>

                {/* Top Numbered Pagination */}
                {totalPages > 1 && renderPagination()}

                {/* Mobile Responsive Horizontal Scroll Table */}
                <div style={{ width: '100%', overflowX: 'auto', WebkitOverflowScrolling: 'touch', margin: '8px 0' }}>
                  <table style={{ minWidth: 550, width: '100%', borderCollapse: 'collapse', whiteSpace: 'nowrap' }}>
                    <thead>
                      <tr>
                        <th style={{ textAlign: 'left' }}>#</th>
                        <th style={{ textAlign: 'left' }}>Phone</th>
                        <th style={{ textAlign: 'left' }}>Balance</th>
                        <th style={{ textAlign: 'left' }}>Wagered</th>
                        <th style={{ textAlign: 'left' }}>Status</th>
                        <th style={{ textAlign: 'left' }}>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {paginated.map((u, i) => (
                        <tr key={u.id || u.phone}>
                          <td style={{ color: 'var(--mut)', fontSize: 12 }}>{currentPage * pageSize + i + 1}</td>
                          <td>
                            <b>{u.phone}</b>
                            {u.username && <div className="small" style={{ color: 'var(--mut)' }}>@{u.username}</div>}
                          </td>
                          <td style={{ fontWeight: 700 }}>₹{f(u.balance)}</td>
                          <td className="small">₹{f(u.total_wagered || 0)}</td>
                          <td>
                            <span style={{ 
                              fontSize: 10, 
                              fontWeight: 800, 
                              padding: '2px 8px', 
                              borderRadius: 4, 
                              background: u.is_banned ? 'var(--bad)' : 'var(--ac)',
                              color: '#000'
                            }}>
                              {u.is_banned ? 'BLOCKED' : 'ACTIVE'}
                            </span>
                          </td>
                          <td>
                            <div style={{ display: 'inline-flex', gap: 6, alignItems: 'center', flexWrap: 'nowrap' }}>
                              <button 
                                onClick={() => adj(u.phone)} 
                                title="Adjust Balance"
                                style={{ padding: '4px 8px', fontSize: 13 }}
                              >
                                ±
                              </button>
                              <button 
                                className={u.is_banned ? 'p' : 'd'} 
                                onClick={() => toggleBan(u.phone)}
                                style={{ padding: '4px 10px', fontSize: 12, whiteSpace: 'nowrap' }}
                              >
                                {u.is_banned ? 'Unblock' : 'Ban User'}
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                      {!usersList.length && <tr><td colSpan="6" className="small">No players registered yet</td></tr>}
                    </tbody>
                  </table>
                </div>

                {/* Bottom Numbered Pagination */}
                {totalPages > 1 && renderPagination()}
              </>
            )
          })()}

          {/* TAB 7: BONUS CONFIG */}
          {at === 'bonus' && (
            <>
              <b>Player Rewards</b>
              <p className="small">Bonus balance stays at ₹0. An extra {DEPOSIT_APPROVAL_BONUS_PERCENT}% of each deposit is credited to the wallet on approval.</p>
              <p className="small">Players must wager {DEPOSIT_WAGER_MULTIPLIER}× their deposit amount before withdrawals are available.</p>
              <p className="small">Referrers earn {REFERRAL_REWARD_PERCENT}% of each referred player's approved deposit.</p>
            </>
          )}

          {/* TAB 8: BETS LOGS */}
          {at === 'logs' && (
            <div style={{ width: '100%', overflowX: 'auto', WebkitOverflowScrolling: 'touch' }}>
              <table style={{ minWidth: 400, width: '100%', whiteSpace: 'nowrap' }}>
                <thead>
                  <tr><th>User</th><th>Game</th><th>Bet</th><th>Win</th><th>Result</th></tr>
                </thead>
                <tbody>
                  {betsData.slice(0, 50).map((x, i) => (
                    <tr key={i}>
                      <td>{x.users?.phone ? '···' + x.users.phone.slice(-4) : 'Player'}</td>
                      <td style={{ textTransform: 'capitalize' }}>{x.game}</td>
                      <td>₹{f(x.amount)}</td>
                      <td style={{ color: Number(x.win_amount) > Number(x.amount) ? 'var(--ac)' : 'inherit' }}>₹{f(x.win_amount)}</td>
                      <td>
                        <span style={{ 
                          fontSize: 10, 
                          fontWeight: 700, 
                          color: Number(x.win_amount) > Number(x.amount) ? 'var(--ac)' : 'var(--bad)' 
                        }}>
                          {Number(x.win_amount) > Number(x.amount) ? 'WIN' : 'LOSS'}
                        </span>
                      </td>
                    </tr>
                  ))}
                  {!betsData.length && <tr><td colSpan="5" className="small">No bets logged yet</td></tr>}
                </tbody>
              </table>
            </div>
          )}

          {/* TAB 9: SECURITY */}
          {at === 'security' && (
            <>
              <b>Admin Security</b>
              <p className="small">Change admin access password.</p>
              <label>New Admin Password</label>
              <input type="password" value={ap} onChange={(e) => setAp(e.target.value)} placeholder="Minimum 8 characters" />
              <button 
                className="p" 
                style={{ marginTop: 12, padding: 10 }} 
                onClick={() => { 
                  if (ap.length < 8) return toast('Min 8 characters required'); 
                  toast('Password change requires database admin update') 
                }}
              >
                Change Password
              </button>
            </>
          )}
        </div>
      </main>
    </>
  )
}
