'use client'

import { getConfig, toast, user } from './supabase-db'

const BATCH_SIZE = 10

function randomIndex(length) {
  const values = new Uint32Array(1)
  crypto.getRandomValues(values)
  return values[0] % length
}

function makeBatch() {
  // Keep wins sparse and separated: each ten-bet batch has at most three wins,
  // and no two winning bets are adjacent.
  const wins = 1 + randomIndex(3)
  const layouts = []

  for (let mask = 0; mask < (1 << BATCH_SIZE); mask++) {
    const positions = Array.from({ length: BATCH_SIZE }, (_, index) => index)
      .filter(index => mask & (1 << index))
    if (
      positions.length === wins &&
      positions.every((position, index) => index === 0 || position > positions[index - 1] + 1)
    ) {
      layouts.push(positions)
    }
  }

  const selected = layouts[randomIndex(layouts.length)]
  return Array.from({ length: BATCH_SIZE }, (_, index) => selected.includes(index))
}

function accountKey() {
  const account = user()?.id || user()?.phone
  if (!account) return null

  let hash = 2166136261
  for (let index = 0; index < account.length; index++) {
    hash = Math.imul(hash ^ account.charCodeAt(index), 16777619)
  }
  return (hash >>> 0).toString(36)
}

function validState(state) {
  return state &&
    Array.isArray(state.slots) &&
    state.slots.length === BATCH_SIZE &&
    state.slots.every(value => typeof value === 'boolean') &&
    Number.isInteger(state.cursor) &&
    state.cursor >= 0 &&
    state.cursor <= BATCH_SIZE
}

export function reserveDemoOutcome(game) {
  const account = accountKey()
  if (!account || typeof window === 'undefined') {
    toast('Demo outcome tracking is unavailable. Please sign in again.')
    return null
  }

  const key = `rs-demo-outcomes:${account}:${game}`
  try {
    let state = JSON.parse(localStorage.getItem(key) || 'null')
    if (!validState(state) || state.cursor === BATCH_SIZE) {
      state = { cursor: 0, slots: makeBatch() }
    }

    const cursor = state.cursor
    const won = state.slots[cursor]
    state.cursor++
    localStorage.setItem(key, JSON.stringify(state))
    return { key, cursor, slots: state.slots, won }
  } catch (error) {
    console.error('Could not persist demo game outcome:', error)
    toast('Demo outcome tracking failed; no bet was placed.')
    return null
  }
}

export function rollbackDemoOutcome(reservation) {
  if (!reservation || typeof window === 'undefined') return

  try {
    const state = JSON.parse(localStorage.getItem(reservation.key) || 'null')
    if (
      validState(state) &&
      state.cursor === reservation.cursor + 1 &&
      state.slots.every((value, index) => value === reservation.slots[index])
    ) {
      state.cursor = reservation.cursor
      localStorage.setItem(reservation.key, JSON.stringify(state))
    }
  } catch (error) {
    console.error('Could not roll back unused demo outcome:', error)
    toast('The unused demo outcome could not be restored. Your wallet bet was not placed.')
  }
}

// =========================================================================
// Cumulative Profit & Risk Hover Algorithm (Across ALL Games)
// - Enforces natural pacing: NO consecutive win streaks, gradual progression,
//   mostly normal/small wins + losses, and rare/random big wins & jackpots.
// - Respects Admin-configured maxProfitPct, minLossPct, and freeRun.
// =========================================================================
function getProfitBounds(currentBalance) {
  const u = user()
  const cfg = typeof getConfig === 'function' ? getConfig() : {}
  const maxProfitPct = Math.max(0, Number(cfg.maxProfitPct ?? 50))
  const minLossPct = Math.min(100, Math.max(0, Number(cfg.minLossPct ?? 40)))
  const freeRun = cfg.freeRun !== false

  const bal = Math.max(0, Number(currentBalance ?? u?.balance ?? 0))
  const explicitDep = Number(u?.last_deposit || u?.total_deposited || u?.deposit_total || 0)
  const explicitAt = u?.last_deposit_at || null
  const account = accountKey()
  const fallbackBase = explicitDep > 0 ? explicitDep : Math.max(bal, 100)

  const defaultState = {
    key: null,
    lastDeposit: fallbackBase,
    depositAt: explicitAt,
    cumProfit: 0,
    hitPeak: false,
    lastWasWin: false,
    spinsSinceBigWin: 4
  }

  let st = { ...defaultState }
  if (account && typeof window !== 'undefined') {
    const key = `rs-slot-profit-state:${account}`
    try {
      const saved = JSON.parse(localStorage.getItem(key) || 'null')
      const depChanged = explicitDep > 0 && (
        !saved ||
        Math.abs(explicitDep - Number(saved.lastDeposit || 0)) > 0.5 ||
        (explicitAt && saved.depositAt !== explicitAt)
      )
      if (saved && saved.lastDeposit > 0 && !depChanged) {
        st = {
          ...defaultState,
          ...saved,
          key,
          lastWasWin: Boolean(saved.lastWasWin),
          spinsSinceBigWin: Number.isFinite(Number(saved.spinsSinceBigWin)) ? Number(saved.spinsSinceBigWin) : 4
        }
      } else {
        st = { ...defaultState, key }
        localStorage.setItem(key, JSON.stringify({
          lastDeposit: st.lastDeposit,
          depositAt: st.depositAt,
          cumProfit: st.cumProfit,
          hitPeak: st.hitPeak,
          lastWasWin: st.lastWasWin,
          spinsSinceBigWin: st.spinsSinceBigWin
        }))
      }
    } catch {
      st = { ...defaultState, key }
    }
  }

  const base = st.lastDeposit
  const targetMaxBal = base * (1 + maxProfitPct / 100)
  // Allow occasional natural small overshoot (e.g., +200-300 on 1000) before pulling back
  const overshootCap = targetMaxBal + Math.max(base * 0.22, 50)
  const floorBal = freeRun ? 0 : Math.max(0, base * (1 - minLossPct / 100))

  return { st, base, targetMaxBal, overshootCap, floorBal, freeRun, bal }
}

function saveProfitState(st) {
  if (!st?.key || typeof window === 'undefined') return
  try {
    localStorage.setItem(st.key, JSON.stringify({
      lastDeposit: st.lastDeposit,
      depositAt: st.depositAt || null,
      cumProfit: st.cumProfit,
      hitPeak: Boolean(st.hitPeak),
      lastWasWin: Boolean(st.lastWasWin),
      spinsSinceBigWin: Number(st.spinsSinceBigWin || 0)
    }))
  } catch {}
}

export function adjustOutcomeForProfitCap(game, stake, outcome, currentBalance) {
  if (!outcome) return outcome
  const { st, targetMaxBal, floorBal, freeRun, bal } = getProfitBounds(currentBalance)
  const bet = Math.max(0, Number(stake) || 0)

  // Never allow consecutive wins in series across bets
  if (st.lastWasWin && outcome.won) {
    outcome.won = false
    saveProfitState(st)
    return outcome
  }

  if (bal >= targetMaxBal) {
    st.hitPeak = true
    saveProfitState(st)
    if (outcome.won && Math.random() < 0.72) {
      outcome.won = false
    }
  } else if (!freeRun && bal - bet < floorBal && !st.lastWasWin) {
    // Gentle non-consecutive recovery when Free Run is OFF and below minus % floor
    if (!outcome.won && Math.random() < 0.45) {
      outcome.won = true
    }
  } else if (st.hitPeak && bal > targetMaxBal * 0.84 && outcome.won && Math.random() < 0.5) {
    outcome.won = false
  }
  return outcome
}

export function applySlotProfitCap(stake, rawPayout, currentBalance) {
  const bet = Math.max(0, Number(stake) || 0)
  const payout = Math.max(0, Number(rawPayout) || 0)
  const { st, base, targetMaxBal, overshootCap, floorBal, freeRun, bal } = getProfitBounds(currentBalance)

  let finalPayout = payout

  // 1. Prevent back-to-back continuous wins even when below target
  if (finalPayout > 0 && st.lastWasWin) {
    finalPayout = 0
  }

  // 2. Pace big wins / jackpots so target isn't reached in 1–2 bets
  const bigWinThreshold = bet * 6
  if (finalPayout >= bigWinThreshold) {
    const canJackpot = st.spinsSinceBigWin >= 8 && Math.random() < 0.24
    if (!canJackpot) {
      // Convert into a natural normal/small win (1.2x – 3.4x)
      finalPayout = Number((bet * (1.2 + Math.random() * 2.2)).toFixed(2))
    } else {
      // Rare jackpot allowed: still keep gradual if far from target
      const headroom = Math.max(0, targetMaxBal - bal)
      if (headroom > bet * 8 && finalPayout > headroom * 0.65) {
        const paced = Math.max(bet * (5.5 + Math.random() * 3.5), headroom * (0.45 + Math.random() * 0.2))
        finalPayout = Number(Math.min(finalPayout, paced).toFixed(2))
      }
    }
  }

  // 3. Enforce ceiling & natural hovering around targetMaxBal
  const projectedBal = bal + finalPayout
  if (finalPayout > 0) {
    if (projectedBal > overshootCap) {
      st.hitPeak = true
      if (bal >= targetMaxBal && Math.random() < 0.62) {
        finalPayout = 0
      } else {
        const hoverTarget = targetMaxBal * (0.86 + Math.random() * 0.22)
        const clampedTarget = Math.min(overshootCap, hoverTarget)
        const room = Math.max(0, clampedTarget - bal)
        finalPayout = room > bet * 0.35 ? Number(room.toFixed(2)) : 0
      }
    } else if (projectedBal > targetMaxBal) {
      st.hitPeak = true
      if (bal >= targetMaxBal) {
        finalPayout = Math.random() < 0.65 ? 0 : Number(Math.max(0, overshootCap - bal).toFixed(2))
      } else if (Math.random() < 0.55) {
        const room = Math.max(0, targetMaxBal * (0.93 + Math.random() * 0.08) - bal)
        finalPayout = room > bet * 0.35 ? Number(room.toFixed(2)) : 0
      }
    } else if (st.hitPeak && bal > targetMaxBal * 0.82 && Math.random() < 0.48) {
      finalPayout = 0
    }
  } else if (!freeRun && bal < floorBal && !st.lastWasWin && Math.random() < 0.42) {
    // Non-consecutive gentle recovery toward floor when Free Run is OFF
    const swing = base > 0 ? Math.min(bet * (1.3 + Math.random() * 1.7), Math.max(0, targetMaxBal - bal)) : bet * 1.5
    if (swing > bet * 0.4) {
      finalPayout = Number(swing.toFixed(2))
    }
  }

  const isWin = finalPayout > 0
  st.lastWasWin = isWin
  st.spinsSinceBigWin = isWin && finalPayout >= bigWinThreshold ? 0 : (st.spinsSinceBigWin || 0) + 1
  st.cumProfit = Number(((bal + finalPayout) - base).toFixed(2))
  saveProfitState(st)
  return finalPayout
}

export const capProfitPayout = applySlotProfitCap
