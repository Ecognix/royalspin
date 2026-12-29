import test from 'node:test'
import assert from 'node:assert/strict'
import {
  SLOT_GAME_KEYS,
  isSlotGame,
  evaluateFortuneGems,
  makeFortuneGemsSpin,
  evaluateSuperAceStep,
  makeSuperAceSpin,
  evaluateFruitBoardSpin,
  makeFruitBoardTarget,
  evaluateStrike777,
  makeStrike777Spin,
  evaluateMoneyComing,
  makeMoneyComingSpin
} from './slot-games.mjs'

test('exposes the five market slot game keys', () => {
  assert.deepEqual(SLOT_GAME_KEYS, ['fortune_gems', 'super_ace', 'fruit_mania', 'strike_777', 'money_coming'])
  assert.equal(isSlotGame('fortune_gems'), true)
  assert.equal(isSlotGame('money_coming'), true)
  assert.equal(isSlotGame('dice'), false)
})

test('Fortune Gems multiplies matching payline by the 4th multiplier reel', () => {
  const result = evaluateFortuneGems([
    ['q_gold', 'k_gold', 'a_gold'],
    ['ruby', 'garuda', 'ruby'],
    ['emerald', 'amethyst', 'k_gold']
  ], 10, 10, false, 1)

  assert.equal(result.won, true)
  assert.equal(result.lines.length, 1)
  assert.equal(result.baseLineMultiplier, 20)
  assert.equal(result.multiplier, 200)
  assert.equal(result.payout, 2000)
})

test('Fortune Gems generator matches requested win/loss outcome', () => {
  const win = makeFortuneGemsSpin(true, true)
  assert.equal(evaluateFortuneGems(win.grid, win.reelMult, 15, true, 1).won, true)
  const loss = makeFortuneGemsSpin(false, false)
  assert.equal(evaluateFortuneGems(loss.grid, loss.reelMult, 10, false, 1).won, false)
})

test('Super Ace Deluxe evaluates 1024-ways left-to-right matches', () => {
  const grid = [
    [{ id: 'ace', gold: false }, { id: 'ace', gold: true }, { id: 'ace', gold: false }, { id: 'king', gold: false }, { id: 'club', gold: false }],
    [{ id: 'king', gold: false }, { id: 'wild', gold: false }, { id: 'heart', gold: false }, { id: 'spade', gold: false }, { id: 'diamond', gold: false }],
    [{ id: 'spade', gold: false }, { id: 'club', gold: false }, { id: 'queen', gold: false }, { id: 'heart', gold: false }, { id: 'ace', gold: false }],
    [{ id: 'diamond', gold: false }, { id: 'queen', gold: false }, { id: 'jack', gold: false }, { id: 'club', gold: false }, { id: 'spade', gold: false }]
  ]
  const step = evaluateSuperAceStep(grid)
  assert.equal(step.wins.length >= 1, true)
  assert.equal(step.baseSum > 0, true)
})

test('Super Ace Deluxe cascade generator respects win/loss contract', () => {
  const win = makeSuperAceSpin(true, 10, false, 0.98)
  assert.equal(win.won, true)
  assert.equal(win.steps.length >= 1, true)
  assert.equal(win.payout > 0, true)

  const loss = makeSuperAceSpin(false, 10, false, 0.98)
  assert.equal(loss.won, false)
  assert.equal(loss.payout, 0)
})

test('Fruit Slot 2 pays placed symbol bet with board bonus multiplier', () => {
  const bets = { apple: 10, bar: 5 }
  // Tile index 5 is apple with ×2 bonus
  const res = evaluateFruitBoardSpin(5, bets, 1)
  assert.equal(res.won, true)
  assert.equal(res.winningSymbol, 'apple')
  assert.equal(res.multiplier, 10)
  assert.equal(res.payout, 100)

  const targetWin = makeFruitBoardTarget(true, bets)
  assert.equal(evaluateFruitBoardSpin(targetWin, bets, 1).won, true)
  const targetLoss = makeFruitBoardTarget(false, bets)
  assert.equal(evaluateFruitBoardSpin(targetLoss, bets, 1).won, false)
})

test('777 Strike evaluates 5x3 left-to-right 10-line pays', () => {
  const grid = [
    ['queen', 'jack', 'ace', 'king', 'blue7'],
    ['red777', 'red777', 'red777', 'wild', 'red777'],
    ['king', 'queen', 'jack', 'ace', 'green77']
  ]
  const res = evaluateStrike777(grid, 10, 1)
  assert.equal(res.won, true)
  assert.equal(res.lines[0].symbol, 'red777')
  assert.equal(res.lines[0].count, 5)
  assert.equal(res.multiplier, 77)
  assert.equal(res.payout, 770)

  const lossGrid = makeStrike777Spin(false)
  assert.equal(evaluateStrike777(lossGrid, 10, 1).won, false)
})

test('Money Coming evaluates 5x3 20-line cash symbols and boost multiplier', () => {
  const grid = [
    ['queen', 'jack', 'ace', 'king', 'coin'],
    ['cash', 'cash', 'cash', 'vault', 'cash'],
    ['king', 'queen', 'jack', 'ace', 'bars']
  ]
  const res = evaluateMoneyComing(grid, 10, 2, 1)
  assert.equal(res.won, true)
  assert.equal(res.lines[0].symbol, 'cash')
  assert.equal(res.lines[0].count, 5)
  assert.equal(res.boostMult, 2)
  assert.equal(res.multiplier, 120)
  assert.equal(res.payout, 1200)

  const loss = makeMoneyComingSpin(false)
  assert.equal(evaluateMoneyComing(loss.grid, 10, loss.boostMult, 1).won, false)
})
