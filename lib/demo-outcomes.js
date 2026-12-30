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
// Uses admin-configured:
//   - maxProfitPct (default 50% of last deposit, e.g. 1000 -> 1500)
//   - minLossPct   (default 40% below last deposit, e.g. 1000 -> 600)
//   - freeRun      (true = can lose down to 0, false = bounded by -minLossPct%)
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

  let st = { key: null, lastDeposit: fallbackBase, depositAt: explicitAt, cumProfit: 0, hitPeak: false }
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
        st = { key, ...saved }
      } else {
        st = { key, lastDeposit: fallbackBase, depositAt: explicitAt, cumProfit: 0, hitPeak: false }
        localStorage.setItem(key, JSON.stringify({
          lastDeposit: st.lastDeposit,
          depositAt: st.depositAt,
          cumProfit: st.cumProfit,
          hitPeak: st.hitPeak
        }))
      }
    } catch {
      st = { key, lastDeposit: fallbackBase, depositAt: explicitAt, cumProfit: 0, hitPeak: false }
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
      hitPeak: Boolean(st.hitPeak)
    }))
  } catch {}
}

export function adjustOutcomeForProfitCap(game, stake, outcome, currentBalance) {
  if (!outcome) return outcome
  const { st, targetMaxBal, floorBal, freeRun, bal } = getProfitBounds(currentBalance)
  const bet = Math.max(0, Number(stake) || 0)

  if (bal >= targetMaxBal) {
    st.hitPeak = true
    saveProfitState(st)
    if (outcome.won && Math.random() < 0.72) {
      outcome.won = false
    }
  } else if (!freeRun && bal - bet < floorBal) {
    if (!outcome.won && Math.random() < 0.85) {
      outcome.won = true
    }
  } else if (st.hitPeak && bal > targetMaxBal * 0.84 && outcome.won && Math.random() < 0.45) {
    outcome.won = false
  }
  return outcome
}

export function applySlotProfitCap(stake, rawPayout, currentBalance) {
  const bet = Math.max(0, Number(stake) || 0)
  const payout = Math.max(0, Number(rawPayout) || 0)
  const { st, base, targetMaxBal, overshootCap, floorBal, freeRun, bal } = getProfitBounds(currentBalance)

  let finalPayout = payout
  const projectedBal = bal + payout

  if (payout > 0) {
    if (projectedBal > overshootCap) {
      st.hitPeak = true
      if (bal >= targetMaxBal && Math.random() < 0.6) {
        finalPayout = 0
      } else {
        // Hover around targetMaxBal (sometimes small dip below, sometimes slight touch above)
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
      // Natural pullback while hovering near the max profit band
      finalPayout = 0
    }
  } else if (!freeRun && bal < floorBal) {
    // Free Run is OFF: recover with small or medium/large margin wins, never exceeding max limit
    const swing = base > 0 ? Math.min(bet * (1.5 + Math.random() * 2.5), Math.max(0, targetMaxBal - bal)) : bet * 1.8
    if (swing > bet * 0.4) {
      finalPayout = Number(swing.toFixed(2))
    }
  }

  st.cumProfit = Number(((bal + finalPayout) - base).toFixed(2))
  saveProfitState(st)
  return finalPayout
}

export const capProfitPayout = applySlotProfitCap
