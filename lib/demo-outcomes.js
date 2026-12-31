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
// - Natural medium pacing: no consecutive win streaks, normal wins keep
//   their natural multipliers (never shrunk to 0.5x-1x), with occasional
//   big wins and rare jackpots.
// - Separate Admin-toggleable Slot Bet Milestone Jackpot (e.g. 20-30 bets
//   -> 15-20x of last deposit) that sits above the normal cap when enabled.
// =========================================================================
function getProfitBounds(currentBalance) {
  const u = user()
  const cfg = typeof getConfig === 'function' ? getConfig() : {}
  const maxProfitPct = Math.max(0, Number(cfg.maxProfitPct ?? 50))
  const minLossPct = Math.min(100, Math.max(0, Number(cfg.minLossPct ?? 40)))
  const freeRun = cfg.freeRun !== false
  const milestoneJackpotEnabled = Boolean(cfg.milestoneJackpotEnabled)
  const milestoneBets = Math.max(1, Math.round(Number(cfg.milestoneBets ?? 25)))
  const milestoneMult = Math.max(1, Number(cfg.milestoneMult ?? 15))

  const bal = Math.max(0, Number(currentBalance ?? u?.balance ?? 0))
  const explicitDep = Number(u?.last_deposit || u?.total_deposited || u?.deposit_total || 0)
  const explicitAt = u?.last_deposit_at || null
  const explicitWdAt = u?.last_withdraw_at || null
  const depTs = explicitAt ? Date.parse(explicitAt) || 0 : 0
  const wdTs = explicitWdAt ? Date.parse(explicitWdAt) || 0 : 0
  const hasWithdrawnSinceDeposit = Boolean(explicitWdAt && (!explicitAt || wdTs >= depTs))

  const account = accountKey()
  const fallbackBase = explicitDep > 0 ? explicitDep : Math.max(bal, 100)

  const defaultState = {
    key: null,
    lastDeposit: fallbackBase,
    depositAt: explicitAt,
    cumProfit: 0,
    hitPeak: false,
    lastWasWin: false,
    spinsSinceBigWin: 4,
    slotBetCount: 0,
    milestoneAwarded: false,
    lastWithdrawAt: hasWithdrawnSinceDeposit ? explicitWdAt : null,
    postWithdrawCap: hasWithdrawnSinceDeposit ? bal : null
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
          spinsSinceBigWin: Number.isFinite(Number(saved.spinsSinceBigWin)) ? Number(saved.spinsSinceBigWin) : 4,
          slotBetCount: Number.isFinite(Number(saved.slotBetCount)) ? Number(saved.slotBetCount) : 0,
          milestoneAwarded: Boolean(saved.milestoneAwarded)
        }
        // If player withdrew since last deposit, lock ceiling to remaining wallet balance
        if (hasWithdrawnSinceDeposit && st.lastWithdrawAt !== explicitWdAt) {
          st.lastWithdrawAt = explicitWdAt
          st.postWithdrawCap = bal
          st.hitPeak = true
          saveProfitState(st)
        }
      } else {
        st = { ...defaultState, key }
        saveProfitState(st)
      }
    } catch {
      st = { ...defaultState, key }
    }
  }

  const base = st.lastDeposit
  const isPostWithdrawLocked = hasWithdrawnSinceDeposit && st.postWithdrawCap != null
  const targetMaxBal = isPostWithdrawLocked
    ? Math.max(0, Number(st.postWithdrawCap))
    : base * (1 + maxProfitPct / 100)
  // Post-withdrawal: strictly hover within 0..remaining balance (no overshoot above remaining balance)
  const overshootCap = isPostWithdrawLocked
    ? targetMaxBal
    : targetMaxBal + Math.max(base * 0.22, 50)
  const floorBal = isPostWithdrawLocked
    ? 0
    : (freeRun ? 0 : Math.max(0, base * (1 - minLossPct / 100)))

  return {
    st, base, targetMaxBal, overshootCap, floorBal, freeRun, bal,
    milestoneJackpotEnabled, milestoneBets, milestoneMult, isPostWithdrawLocked
  }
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
      spinsSinceBigWin: Number(st.spinsSinceBigWin || 0),
      slotBetCount: Number(st.slotBetCount || 0),
      milestoneAwarded: Boolean(st.milestoneAwarded),
      lastWithdrawAt: st.lastWithdrawAt || null,
      postWithdrawCap: st.postWithdrawCap != null ? Number(st.postWithdrawCap) : null
    }))
  } catch {}
}

export function adjustOutcomeForProfitCap(game, stake, outcome, currentBalance) {
  if (!outcome) return outcome
  const { st, targetMaxBal, floorBal, freeRun, bal } = getProfitBounds(currentBalance)
  const bet = Math.max(0, Number(stake) || 0)

  // Prevent consecutive win streaks in series
  if (st.lastWasWin && outcome.won) {
    outcome.won = false
    saveProfitState(st)
    return outcome
  }

  if (bal >= targetMaxBal) {
    st.hitPeak = true
    saveProfitState(st)
    if (outcome.won && Math.random() < 0.65) {
      outcome.won = false
    }
  } else if (!freeRun && bal - bet < floorBal && !st.lastWasWin) {
    if (!outcome.won && Math.random() < 0.5) {
      outcome.won = true
    }
  } else if (st.hitPeak && bal > targetMaxBal * 0.85 && outcome.won && Math.random() < 0.45) {
    outcome.won = false
  }
  return outcome
}

export function applySlotProfitCap(stake, rawPayout, currentBalance, isSlot = true) {
  const bet = Math.max(0, Number(stake) || 0)
  const payout = Math.max(0, Number(rawPayout) || 0)
  const {
    st, base, targetMaxBal, overshootCap, floorBal, freeRun, bal,
    milestoneJackpotEnabled, milestoneBets, milestoneMult, isPostWithdrawLocked
  } = getProfitBounds(currentBalance)

  if (isSlot) {
    st.slotBetCount = (st.slotBetCount || 0) + 1
  }

  // Separate temporary Milestone Jackpot layer (sits above normal cap when enabled in Admin)
  if (isSlot && !isPostWithdrawLocked && milestoneJackpotEnabled && !st.milestoneAwarded && st.slotBetCount >= milestoneBets) {
    st.milestoneAwarded = true
    const milestonePayout = Number((base * milestoneMult).toFixed(2))
    st.lastWasWin = true
    st.spinsSinceBigWin = 0
    st.cumProfit = Number(((bal + milestonePayout) - base).toFixed(2))
    saveProfitState(st)
    return milestonePayout
  }

  let finalPayout = payout

  // 1. Prevent back-to-back continuous wins
  if (finalPayout > 0 && st.lastWasWin) {
    finalPayout = 0
  }

  // 2. Natural medium pacing for Big Wins (>= 6x): allow naturally every ~4-6 bets,
  //    avoid back-to-back jackpots without turning 10x into tiny 1x returns when below target.
  const bigWinThreshold = bet * 6
  if (finalPayout >= bigWinThreshold) {
    const canBigWin = st.spinsSinceBigWin >= 4 && Math.random() < 0.42
    if (!canBigWin) {
      // Scale to a solid medium win (2.5x - 4.8x) instead of 0.5x-1x
      finalPayout = Number((bet * (2.5 + Math.random() * 2.3)).toFixed(2))
    }
  }

  // 3. Enforce ceiling & natural hovering around targetMaxBal without shrinking wins below 1x
  const projectedBal = bal + finalPayout
  if (finalPayout > 0) {
    if (projectedBal > overshootCap) {
      st.hitPeak = true
      if (bal >= targetMaxBal && Math.random() < 0.65) {
        finalPayout = 0
      } else {
        const hoverTarget = targetMaxBal * (0.9 + Math.random() * 0.18)
        const clampedTarget = Math.min(overshootCap, hoverTarget)
        const room = Math.max(0, clampedTarget - bal)
        // Never pay awkward < 1x scraps; either pay at least 1.1x or pull back to 0
        finalPayout = room >= bet * 1.1 ? Number(room.toFixed(2)) : 0
      }
    } else if (projectedBal > targetMaxBal) {
      st.hitPeak = true
      if (bal >= targetMaxBal && Math.random() < 0.62) {
        finalPayout = 0
      }
    } else if (st.hitPeak && bal > targetMaxBal * 0.85 && Math.random() < 0.45) {
      finalPayout = 0
    }
  } else if (!freeRun && bal < floorBal && !st.lastWasWin && Math.random() < 0.45) {
    // Non-consecutive natural recovery when Free Run is OFF
    const swing = base > 0 ? Math.min(bet * (1.8 + Math.random() * 2.2), Math.max(0, targetMaxBal - bal)) : bet * 2
    if (swing >= bet * 1.1) {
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

export const capProfitPayout = (stake, rawPayout, currentBalance) =>
  applySlotProfitCap(stake, rawPayout, currentBalance, false)
