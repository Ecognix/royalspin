import test from 'node:test'
import assert from 'node:assert/strict'
import { evaluateSlotGrid, makeSlotGrid, SLOT_GAMES } from './slot-games.mjs'

test('pays a matching middle-line fruit combination', () => {
  const result = evaluateSlotGrid('fruit_fiesta', [
    ['orange', 'banana', 'cherries'],
    ['cherries', 'cherries', 'cherries'],
    ['banana', 'grapes', 'watermelon']
  ], 10)

  assert.equal(result.lines.length, 1)
  assert.equal(result.lines[0].lineIndex, 1)
  assert.equal(result.multiplier, 2)
  assert.equal(result.payout, 20)
})

test('applies the configured house-edge factor to the displayed payout', () => {
  const result = evaluateSlotGrid('fruit_fiesta', [
    ['orange', 'banana', 'cherries'],
    ['cherries', 'cherries', 'cherries'],
    ['banana', 'grapes', 'watermelon']
  ], 10, 0.9)

  assert.equal(result.multiplier, 2)
  assert.equal(result.effectiveMultiplier, 1.8)
  assert.equal(result.payout, 18)
})

test('a wild symbol substitutes into a line match', () => {
  const result = evaluateSlotGrid('fruit_fiesta', [
    ['watermelon', 'orange', 'grapes'],
    ['cherries', 'star', 'cherries'],
    ['orange', 'grapes', 'banana']
  ], 5)

  assert.equal(result.lines.some(line => line.lineIndex === 1 && line.symbol === 'cherries'), true)
  assert.equal(result.payout, 10)
})

test('three scatter symbols award the game-specific bonus', () => {
  const result = evaluateSlotGrid('mythic_reels', [
    ['dragon', 'fox', 'panda'],
    ['tiger', 'dragon', 'unicorn'],
    ['diamond', 'crown', 'dragon']
  ], 2)

  assert.equal(result.scatterCount, 3)
  assert.equal(result.bonusMultiplier, 10)
  assert.equal(result.payout, 20)
})

test('Neon 777 middle-line jackpot pays its advertised multiplier', () => {
  const result = evaluateSlotGrid('neon_777', [
    ['eight', 'nine', 'money'],
    ['seven', 'seven', 'seven'],
    ['nine', 'money', 'trophy']
  ], 3)

  assert.equal(result.lines.length, 1)
  assert.equal(result.lines[0].multiplier, SLOT_GAMES.neon_777.jackpot.multiplier)
  assert.equal(result.payout, 90)
})

test('generated grids match the requested win/loss state', () => {
  const constantRandom = () => 0.1
  for (const game of Object.keys(SLOT_GAMES)) {
    const winGrid = makeSlotGrid(game, true, constantRandom)
    const loseGrid = makeSlotGrid(game, false, constantRandom)
    assert.equal(evaluateSlotGrid(game, winGrid, 1).won, true, `${game} win grid`)
    assert.equal(evaluateSlotGrid(game, loseGrid, 1).won, false, `${game} loss grid`)
  }
})
