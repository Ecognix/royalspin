'use client'

import { toast, user } from './supabase-db'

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
// Cumulative Slot Profit Hover Algorithm (~50% of last deposit)
// Oscillates naturally with wins & losses; after hitting +50% cumulative
// profit it pulls back (can even dip into loss) and occasionally recovers
// back toward the +50% band so sessions feel completely natural & random.
// =========================================================================
function getSlotProfitState(currentBalance) {
  const u = user()
  const bal = Math.max(0, Number(currentBalance ?? u?.balance ?? 0))
  const explicitDep = Number(u?.last_deposit || u?.total_deposited || u?.deposit_total || 0)
  const account = accountKey()
  if (!account || typeof window === 'undefined') {
    return { key: null, lastDeposit: explicitDep || Math.max(bal, 100), cumProfit: 0, hitPeak: false }
  }
  const key = `rs-slot-profit-state:${account}`
  try {
    const saved = JSON.parse(localStorage.getItem(key) || 'null')
    if (saved && saved.lastDeposit > 0) {
      if (explicitDep > 0 && Math.abs(explicitDep - saved.lastDeposit) > 0.5) {
        const reset = { lastDeposit: explicitDep, cumProfit: 0, hitPeak: false }
        localStorage.setItem(key, JSON.stringify(reset))
        return { key, ...reset }
      }
      return { key, ...saved }
    }
    const init = { lastDeposit: explicitDep > 0 ? explicitDep : Math.max(bal, 100), cumProfit: 0, hitPeak: false }
    localStorage.setItem(key, JSON.stringify(init))
    return { key, ...init }
  } catch {
    return { key, lastDeposit: explicitDep || Math.max(bal, 100), cumProfit: 0, hitPeak: false }
  }
}

export function applySlotProfitCap(stake, rawPayout, currentBalance) {
  const bet = Math.max(0, Number(stake) || 0)
  const payout = Math.max(0, Number(rawPayout) || 0)
  const st = getSlotProfitState(currentBalance)
  const maxProfit = st.lastDeposit * 0.5
  const jitterBand = st.lastDeposit * (0.44 + Math.random() * 0.14) // ~44%–58% of last deposit

  let finalPayout = payout
  if (payout > 0) {
    const projected = st.cumProfit + (payout - bet)
    if (projected >= jitterBand) {
      // Hit the ~50% cumulative profit zone: mark peak and force natural pullback or tight cap
      st.hitPeak = true
      if (Math.random() < 0.62) {
        // Pullback loss so player hovers/dips below +50% (and can even drop negative)
        finalPayout = 0
      } else {
        const room = Math.max(0, jitterBand - st.cumProfit + bet)
        finalPayout = room > bet * 0.35 ? Number(room.toFixed(2)) : 0
      }
    } else if (st.hitPeak && st.cumProfit > maxProfit * 0.72 && Math.random() < 0.5) {
      // While hovering near the peak, alternate natural losses with recoveries
      finalPayout = 0
    }
  }

  // Persist updated cumulative net profit across all slot bets
  st.cumProfit = Number((st.cumProfit + (finalPayout - bet)).toFixed(2))
  if (st.cumProfit < -maxProfit * 0.35) st.hitPeak = false
  if (st.key && typeof window !== 'undefined') {
    try {
      localStorage.setItem(st.key, JSON.stringify({
        lastDeposit: st.lastDeposit,
        cumProfit: st.cumProfit,
        hitPeak: st.hitPeak
      }))
    } catch { /* ignore storage errors */ }
  }
  return finalPayout
}
