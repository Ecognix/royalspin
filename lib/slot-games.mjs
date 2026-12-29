export const SLOT_GAME_KEYS = ['fortune_gems', 'super_ace', 'fruit_mania', 'strike_777', 'money_coming']

export const isSlotGame = (key) => SLOT_GAME_KEYS.includes(key)

export const SLOT_META = {
  fortune_gems: {
    key: 'fortune_gems',
    title: 'Fortune Gems 3',
    subtitle: '3×3 Jewel Grid + Win Multiplier Reel',
    maxWinLabel: '1500×',
    theme: 'fortune-gems',
    accent: '#ffd04d',
    cover: '/games/fortune-gems.png',
    logo: '/games/logos/fortune-gems-logo.svg',
    defaultBet: 10,
    betOptions: [1, 2, 5, 10, 20, 50, 100, 200, 500],
    paylinesCount: 5,
    extraBetFactor: 1.5
  },
  super_ace: {
    key: 'super_ace',
    title: 'Super Ace Deluxe',
    subtitle: '5×4 Cards · 1024 Ways · Cascading Reels',
    maxWinLabel: '1500×',
    theme: 'super-ace',
    accent: '#f6b93b',
    cover: '/games/super-ace.png',
    logo: '/games/logos/super-ace-logo.svg',
    defaultBet: 10,
    betOptions: [1, 2, 5, 10, 20, 50, 100, 200, 500],
    paylinesCount: 1024,
    buyBonusFactor: 10
  },
  fruit_mania: {
    key: 'fruit_mania',
    title: 'Fruit Slot 2',
    subtitle: '24-Tile Light-Chase Arcade Slot',
    maxWinLabel: '200×',
    theme: 'fruit-mania',
    accent: '#ffae24',
    cover: '/games/fruit-mania.png',
    logo: '/games/logos/fruit-mania-logo.svg',
    defaultBet: 10,
    betOptions: [1, 2, 5, 10, 20, 50, 100]
  },
  strike_777: {
    key: 'strike_777',
    title: 'Vegas Vegas',
    subtitle: '5×3 Classic Chrome · 10 Paylines',
    maxWinLabel: '1500×',
    theme: 'strike-777',
    accent: '#ffe066',
    cover: '/games/strike-777.png',
    logo: '/games/logos/strike-777-logo.svg',
    defaultBet: 10,
    betOptions: [1, 2, 5, 10, 20, 50, 100, 200, 500],
    paylinesCount: 10
  },
  money_coming: {
    key: 'money_coming',
    title: 'Money Coming',
    subtitle: 'Lucky Wheel · Expanded Bets · 4th Special Reel',
    maxWinLabel: '1000×',
    theme: 'money-coming',
    accent: '#ffd04d',
    cover: '/games/money-coming.png',
    logo: '/games/logos/money-coming-logo.svg',
    defaultBet: 10,
    betOptions: [1, 2, 5, 10, 20, 50, 100, 200, 500]
  }
}

// =========================================================================
// 1. FORTUNE GEMS (3×3 Main Grid + 4th Multiplier Reel + Extra Bet Toggle)
// =========================================================================
export const FG_PAYLINES = [
  [[0, 1], [1, 1], [2, 1]], // Middle
  [[0, 0], [1, 0], [2, 0]], // Top
  [[0, 2], [1, 2], [2, 2]], // Bottom
  [[0, 0], [1, 1], [2, 2]], // Diag down
  [[0, 2], [1, 1], [2, 0]]  // Diag up
]

export const FG_SYMBOLS = [
  { id: 'garuda', label: 'Garuda Wild', pay: 25, weight: 2, wild: true },
  { id: 'ruby', label: 'Ruby Crown', pay: 20, weight: 3 },
  { id: 'sapphire', label: 'Sapphire Gem', pay: 15, weight: 4 },
  { id: 'emerald', label: 'Emerald Gem', pay: 12, weight: 4 },
  { id: 'amethyst', label: 'Amethyst', pay: 10, weight: 5 },
  { id: 'a_gold', label: 'Gold A', pay: 6, weight: 6 },
  { id: 'k_gold', label: 'Gold K', pay: 4, weight: 6 },
  { id: 'q_gold', label: 'Gold Q', pay: 2.5, weight: 7 }
]

export const FG_MULT_STANDARD = [1, 1, 1, 2, 2, 3, 5, 10, 15]
export const FG_MULT_EXTRA = [2, 3, 3, 5, 5, 10, 15, 25]

const pick = (arr, random = Math.random) => arr[Math.floor(random() * arr.length)]
const weightedPool = (symbols) => symbols.flatMap(s => Array(s.weight).fill(s.id))

export function evaluateFortuneGems(grid, reelMult, stake, extraBet = false, payoutFactor = 1) {
  if (!Array.isArray(grid) || grid.length !== 3 || grid.some(r => !Array.isArray(r) || r.length !== 3)) {
    throw new Error('Invalid Fortune Gems grid.')
  }
  const byId = Object.fromEntries(FG_SYMBOLS.map(s => [s.id, s]))
  const lines = []

  FG_PAYLINES.forEach((positions, lineIndex) => {
    const ids = positions.map(([col, row]) => grid[row][col])
    const nonWild = ids.filter(id => id !== 'garuda')
    let matched = null
    if (nonWild.length === 0) {
      matched = 'garuda'
    } else if (nonWild.every(id => id === nonWild[0])) {
      matched = nonWild[0]
    }
    if (matched) {
      lines.push({
        lineIndex,
        symbol: matched,
        basePay: byId[matched].pay,
        cells: positions.map(([col, row]) => `${row}:${col}`)
      })
    }
  })

  const lineSum = lines.reduce((sum, l) => sum + l.basePay, 0)
  const rawMultiplier = Number((lineSum * reelMult).toFixed(2))
  // Base bet drives paytable; extra bet already increases stake by 1.5x at spin time
  const baseUnit = extraBet ? stake / SLOT_META.fortune_gems.extraBetFactor : stake
  const factor = Math.max(0, Math.min(1, Number(payoutFactor) || 0))
  const effectiveMultiplier = Number(((rawMultiplier * baseUnit) / Math.max(0.01, stake) * factor).toFixed(4))
  const payout = Number((Math.max(0, Number(baseUnit) || 0) * rawMultiplier * factor).toFixed(2))

  return {
    lines,
    reelMult,
    baseLineMultiplier: lineSum,
    multiplier: rawMultiplier,
    effectiveMultiplier,
    payout,
    won: lines.length > 0 && payout > 0
  }
}

export function makeFortuneGemsSpin(wantsWin, extraBet = false, random = Math.random) {
  const pool = weightedPool(FG_SYMBOLS)
  const multPool = extraBet ? FG_MULT_EXTRA : FG_MULT_STANDARD
  const multReel = pick(multPool, random)

  for (let i = 0; i < 600; i++) {
    const grid = Array.from({ length: 3 }, () =>
      Array.from({ length: 3 }, () => pick(pool, random))
    )
    const evalRes = evaluateFortuneGems(grid, multReel, 10, extraBet, 1)
    if (evalRes.won === wantsWin) {
      const topMult = pick(multPool, random)
      const bottomMult = pick(multPool, random)
      return { grid, multStrip: [topMult, multReel, bottomMult], reelMult: multReel }
    }
  }

  if (wantsWin) {
    const sym = pick(['ruby', 'sapphire', 'emerald', 'amethyst', 'a_gold', 'k_gold', 'q_gold'], random)
    const grid = [
      ['q_gold', 'k_gold', 'a_gold'],
      [sym, 'garuda', sym],
      ['emerald', 'amethyst', 'k_gold']
    ]
    return { grid, multStrip: [pick(multPool, random), multReel, pick(multPool, random)], reelMult: multReel }
  }

  const grid = [
    ['ruby', 'sapphire', 'emerald'],
    ['k_gold', 'a_gold', 'q_gold'],
    ['amethyst', 'emerald', 'ruby']
  ]
  return { grid, multStrip: [pick(multPool, random), multReel, pick(multPool, random)], reelMult: multReel }
}

// =========================================================================
// 2. SUPER ACE DELUXE (5×4 Playing Cards · 1024 Ways · Cascading Reels)
// =========================================================================
export const SA_MULTIPLIERS_BASE = [1, 2, 3, 5, 10]
export const SA_MULTIPLIERS_FREE = [2, 4, 6, 10, 20]

export const SA_SYMBOLS = [
  { id: 'ace', label: 'Ace', rank: 'A', suit: 'spade', pays: { 3: 1.5, 4: 4, 5: 10 }, weight: 4 },
  { id: 'king', label: 'King', rank: 'K', suit: 'heart', pays: { 3: 1.2, 4: 3, 5: 7.5 }, weight: 4 },
  { id: 'queen', label: 'Queen', rank: 'Q', suit: 'diamond', pays: { 3: 1, 4: 2.5, 5: 6 }, weight: 5 },
  { id: 'jack', label: 'Jack', rank: 'J', suit: 'club', pays: { 3: 0.8, 4: 2, 5: 4.5 }, weight: 5 },
  { id: 'spade', label: 'Spade', rank: '♠', suit: 'spade', pays: { 3: 0.5, 4: 1.2, 5: 3 }, weight: 6 },
  { id: 'heart', label: 'Heart', rank: '♥', suit: 'heart', pays: { 3: 0.5, 4: 1.2, 5: 3 }, weight: 6 },
  { id: 'diamond', label: 'Diamond', rank: '♦', suit: 'diamond', pays: { 3: 0.4, 4: 1, 5: 2.5 }, weight: 7 },
  { id: 'club', label: 'Club', rank: '♣', suit: 'club', pays: { 3: 0.4, 4: 1, 5: 2.5 }, weight: 7 },
  { id: 'wild', label: 'Wild Joker', wild: true, pays: {}, weight: 1 },
  { id: 'scatter', label: 'Golden Star', scatter: true, pays: {}, weight: 1 }
]

const SA_BASE_MAP = Object.fromEntries(SA_SYMBOLS.map(s => [s.id, s]))

export function makeSaCell(id, gold = false) {
  return { id, gold }
}

// Evaluates 1024-ways left-to-right wins on a 4-row × 5-col grid of { id, gold }
export function evaluateSuperAceStep(grid) {
  const rows = 4
  const cols = 5
  const wins = []
  const winningCells = new Set()

  // Candidate symbols appearing in reel 0 (excluding wild/scatter)
  const firstColIds = [...new Set(
    Array.from({ length: rows }, (_, r) => grid[r][0].id).filter(id => id !== 'scatter' && id !== 'wild')
  )]

  firstColIds.forEach(symId => {
    const def = SA_BASE_MAP[symId]
    if (!def || !def.pays) return
    let streak = 0
    let ways = 1
    const positions = []

    for (let c = 0; c < cols; c++) {
      const matches = []
      for (let r = 0; r < rows; r++) {
        const cellId = grid[r][c].id
        if (cellId === symId || cellId === 'wild') matches.push(`${r}:${c}`)
      }
      if (matches.length === 0) break
      streak++
      ways *= matches.length
      positions.push(...matches)
    }

    if (streak >= 3 && def.pays[streak]) {
      const mult = Number((def.pays[streak] * Math.min(ways, 8)).toFixed(2))
      wins.push({ symbol: symId, streak, ways, baseMultiplier: mult, cells: positions })
      positions.forEach(p => winningCells.add(p))
    }
  })

  const scatterCount = grid.flat().filter(c => c.id === 'scatter').length
  const baseSum = Number(wins.reduce((s, w) => s + w.baseMultiplier, 0).toFixed(2))
  return { wins, winningCells: [...winningCells], baseSum, scatterCount }
}

function randomSaCard(col, pool, random = Math.random) {
  const id = pick(pool, random)
  const canGold = col >= 1 && col <= 3 && !['wild', 'scatter'].includes(id)
  const gold = canGold && random() < 0.24
  return makeSaCell(id, gold)
}

function cascadeGrid(grid, winningCells, pool, random = Math.random) {
  const winSet = new Set(winningCells)
  const next = Array.from({ length: 4 }, () => Array(5).fill(null))

  for (let c = 0; c < 5; c++) {
    const survivors = []
    for (let r = 3; r >= 0; r--) {
      const key = `${r}:${c}`
      if (winSet.has(key)) {
        // Gold cards transform into Wild Joker instead of disappearing!
        if (grid[r][c].gold) {
          survivors.push(makeSaCell('wild', false))
        }
      } else {
        survivors.push(grid[r][c])
      }
    }
    let writeRow = 3
    for (const s of survivors) {
      next[writeRow--][c] = s
    }
    while (writeRow >= 0) {
      next[writeRow--][c] = randomSaCard(c, pool, random)
    }
  }
  return next
}

export function makeSuperAceSpin(wantsWin, stake, freeMode = false, payoutFactor = 1, random = Math.random) {
  const multLadder = freeMode ? SA_MULTIPLIERS_FREE : SA_MULTIPLIERS_BASE
  const pool = weightedPool(SA_SYMBOLS.filter(s => s.id !== 'wild'))
  const factor = Math.max(0, Math.min(1, Number(payoutFactor) || 0))

  let initialGrid = null
  for (let attempt = 0; attempt < 300; attempt++) {
    const g = Array.from({ length: 4 }, (_, r) =>
      Array.from({ length: 5 }, (_, c) => randomSaCard(c, pool, random))
    )
    const first = evaluateSuperAceStep(g)
    if (wantsWin ? first.wins.length > 0 : first.wins.length === 0) {
      initialGrid = g
      break
    }
  }

  if (!initialGrid) {
    initialGrid = Array.from({ length: 4 }, (_, r) =>
      Array.from({ length: 5 }, (_, c) => {
        if (wantsWin && r === 1 && c < 3) return makeSaCell('ace', c === 1)
        const safe = ['ace', 'king', 'queen', 'jack', 'spade', 'heart', 'diamond', 'club']
        return makeSaCell(safe[(r * 3 + c * 2) % safe.length], false)
      })
    )
  }

  const steps = []
  let current = initialGrid
  let totalMultiplier = 0
  let maxCascades = wantsWin ? 5 : 1

  for (let stepIdx = 0; stepIdx < maxCascades; stepIdx++) {
    const res = evaluateSuperAceStep(current)
    const comboMult = multLadder[Math.min(stepIdx, multLadder.length - 1)]
    const stepWinMult = Number((res.baseSum * comboMult).toFixed(2))
    steps.push({
      grid: current.map(row => row.map(c => ({ ...c }))),
      wins: res.wins,
      winningCells: res.winningCells,
      comboMult,
      stepWinMult,
      scatterCount: res.scatterCount
    })
    if (res.wins.length === 0) break
    totalMultiplier = Number((totalMultiplier + stepWinMult).toFixed(2))
    current = cascadeGrid(current, res.winningCells, pool, random)
  }

  const effectiveMultiplier = Number((totalMultiplier * factor).toFixed(4))
  const payout = Number((Math.max(0, Number(stake) || 0) * effectiveMultiplier).toFixed(2))

  return {
    steps,
    totalMultiplier,
    effectiveMultiplier,
    payout,
    won: totalMultiplier > 0 && payout > 0,
    scatterTriggered: (steps[0]?.scatterCount || 0) >= 3
  }
}

// =========================================================================
// 3. FRUIT SLOT 2 (24-Tile Perimeter Light-Chase Arcade Board)
// =========================================================================
export const FRUIT_BET_BOXES = [
  { id: 'bar', label: 'BAR', mult: 100, color: '#2b2d42' },
  { id: 'seven', label: '77', mult: 40, color: '#d90429' },
  { id: 'star', label: 'Star', mult: 30, color: '#f59e0b' },
  { id: 'watermelon', label: 'Melon', mult: 20, color: '#16a34a' },
  { id: 'bell', label: 'Bell', mult: 20, color: '#eab308' },
  { id: 'lemon', label: 'Lemon', mult: 15, color: '#facc15' },
  { id: 'orange', label: 'Orange', mult: 10, color: '#fb923c' },
  { id: 'apple', label: 'Apple', mult: 5, color: '#ef4444' }
]

// 24 perimeter tiles ordered clockwise starting top-left (index 0..23)
// Grid is 7×7 outer ring: top(0..6), right(7..11), bottom(12..18 reversed), left(19..23 reversed)
export const FRUIT_BOARD = [
  { id: 'orange', mult: 10, bg: '#0891b2' },
  { id: 'bell', mult: 20, bg: '#0891b2' },
  { id: 'bar', mult: 50, bonus: '×50', bg: '#1e293b' },
  { id: 'bar', mult: 100, bg: '#0f172a' },
  { id: 'apple', mult: 5, bg: '#0284c7' },
  { id: 'apple', mult: 5, bonus: '×2', boost: 2, bg: '#0284c7' },
  { id: 'lemon', mult: 15, bg: '#16a34a' },

  { id: 'watermelon', mult: 20, bg: '#0891b2' },
  { id: 'watermelon', mult: 20, bonus: '×2', boost: 2, bg: '#15803d' },
  { id: 'apple', mult: 5, bg: '#dc2626' },
  { id: 'orange', mult: 10, bonus: '×2', boost: 2, bg: '#ea580c' },
  { id: 'orange', mult: 10, bg: '#16a34a' },

  { id: 'bell', mult: 20, bg: '#16a34a' },
  { id: 'seven', mult: 40, bonus: '×2', boost: 2, bg: '#ca8a04' },
  { id: 'seven', mult: 40, bg: '#b91c1c' },
  { id: 'apple', mult: 5, bg: '#0891b2' },
  { id: 'lemon', mult: 15, bonus: '×2', boost: 2, bg: '#eab308' },
  { id: 'lemon', mult: 15, bg: '#facc15' },
  { id: 'star', mult: 30, bg: '#f59e0b' },

  { id: 'star', mult: 30, bonus: '×2', boost: 2, bg: '#d97706' },
  { id: 'apple', mult: 5, bg: '#0284c7' },
  { id: 'bell', mult: 20, bonus: '×2', boost: 2, bg: '#0d9488' },
  { id: 'orange', mult: 10, bg: '#0284c7' },
  { id: 'star', mult: 30, bg: '#ea580c' }
]

export function getFruitBoardCoords(index) {
  // Returns [row, col] on a 7×7 grid (0-indexed)
  if (index < 7) return [0, index]               // top row left→right
  if (index < 12) return [index - 6, 6]          // right col top→bottom (rows 1..5)
  if (index < 19) return [6, 6 - (index - 12)]   // bottom row right→left
  return [6 - (index - 18), 0]                   // left col bottom→top (rows 5..1)
}

export function evaluateFruitBoardSpin(tileIndex, bets, payoutFactor = 1) {
  const tile = FRUIT_BOARD[tileIndex]
  if (!tile) throw new Error('Invalid fruit board tile index.')
  const boxStake = Number(bets?.[tile.id] || 0)
  const totalBet = Object.values(bets || {}).reduce((sum, v) => sum + Number(v || 0), 0)
  const box = FRUIT_BET_BOXES.find(b => b.id === tile.id)
  const boost = tile.boost || 1
  const mult = tile.id === 'bar' && tile.bonus === '×50' ? 50 : (box?.mult || tile.mult) * boost
  const factor = Math.max(0, Math.min(1, Number(payoutFactor) || 0))
  const payout = boxStake > 0 ? Number((boxStake * mult * factor).toFixed(2)) : 0
  return {
    tileIndex,
    tile,
    winningSymbol: tile.id,
    boxStake,
    totalBet,
    multiplier: boxStake > 0 ? mult : 0,
    payout,
    won: payout > 0
  }
}

export function makeFruitBoardTarget(wantsWin, bets, random = Math.random) {
  const betKeys = Object.keys(bets || {}).filter(k => Number(bets[k]) > 0)
  const winningIndices = []
  const losingIndices = []

  FRUIT_BOARD.forEach((tile, idx) => {
    if (betKeys.includes(tile.id)) winningIndices.push(idx)
    else losingIndices.push(idx)
  })

  if (wantsWin && winningIndices.length) return pick(winningIndices, random)
  if (!wantsWin && losingIndices.length) return pick(losingIndices, random)
  return Math.floor(random() * FRUIT_BOARD.length)
}

// =========================================================================
// 4. 777 STRIKE (5×3 Classic Chrome Emerald Slot · 10 Paylines)
// =========================================================================
export const S777_PAYLINES = [
  [[0, 1], [1, 1], [2, 1], [3, 1], [4, 1]], // 1. Middle
  [[0, 0], [1, 0], [2, 0], [3, 0], [4, 0]], // 2. Top
  [[0, 2], [1, 2], [2, 2], [3, 2], [4, 2]], // 3. Bottom
  [[0, 0], [1, 1], [2, 2], [3, 1], [4, 0]], // 4. V
  [[0, 2], [1, 1], [2, 0], [3, 1], [4, 2]], // 5. Inverted V
  [[0, 0], [1, 0], [2, 1], [3, 2], [4, 2]], // 6. Slope down
  [[0, 2], [1, 2], [2, 1], [3, 0], [4, 0]], // 7. Slope up
  [[0, 1], [1, 0], [2, 0], [3, 0], [4, 1]], // 8. Top arch
  [[0, 1], [1, 2], [2, 2], [3, 2], [4, 1]], // 9. Bottom arch
  [[0, 0], [1, 1], [2, 1], [3, 1], [4, 0]]  // 10. Shallow V
]

export const S777_SYMBOLS = [
  { id: 'wild', label: 'Wild', pays: { 5: 77 }, weight: 2, wild: true },
  { id: 'red777', label: '777', pays: { 3: 10, 4: 21, 5: 77 }, weight: 2 },
  { id: 'green77', label: '77', pays: { 3: 7, 4: 15, 5: 47 }, weight: 3 },
  { id: 'blue7', label: '7', pays: { 3: 5, 4: 11, 5: 35 }, weight: 4 },
  { id: 'lemon', label: 'Lemon', pays: { 3: 3, 4: 7, 5: 23 }, weight: 5 },
  { id: 'cherry', label: 'Cherry', pays: { 3: 2.3, 4: 4.6, 5: 9.2 }, weight: 6 },
  { id: 'ace', label: 'A', pays: { 3: 1.3, 4: 2.6, 5: 5.2 }, weight: 7 },
  { id: 'king', label: 'K', pays: { 3: 0.9, 4: 1.8, 5: 3.6 }, weight: 7 },
  { id: 'queen', label: 'Q', pays: { 3: 0.7, 4: 1.4, 5: 2.8 }, weight: 8 },
  { id: 'jack', label: 'J', pays: { 3: 0.6, 4: 1.2, 5: 2.4 }, weight: 8 }
]

const S777_MAP = Object.fromEntries(S777_SYMBOLS.map(s => [s.id, s]))

export function evaluateStrike777(grid, stake, payoutFactor = 1) {
  if (!Array.isArray(grid) || grid.length !== 3 || grid.some(r => !Array.isArray(r) || r.length !== 5)) {
    throw new Error('Invalid 777 Strike grid.')
  }
  const lines = []
  S777_PAYLINES.forEach((positions, lineIndex) => {
    const ids = positions.map(([c, r]) => grid[r][c])
    const firstNonWild = ids.find(id => id !== 'wild')
    if (!firstNonWild) {
      lines.push({
        lineIndex,
        symbol: 'wild',
        count: 5,
        multiplier: S777_MAP.wild.pays[5],
        cells: positions.map(([c, r]) => `${r}:${c}`)
      })
      return
    }
    let count = 0
    for (const id of ids) {
      if (id === firstNonWild || id === 'wild') count++
      else break
    }
    const def = S777_MAP[firstNonWild]
    if (count >= 3 && def?.pays?.[count]) {
      lines.push({
        lineIndex,
        symbol: firstNonWild,
        count,
        multiplier: def.pays[count],
        cells: positions.slice(0, count).map(([c, r]) => `${r}:${c}`)
      })
    }
  })

  const rawMult = Number(lines.reduce((s, l) => s + l.multiplier, 0).toFixed(2))
  const factor = Math.max(0, Math.min(1, Number(payoutFactor) || 0))
  const effectiveMultiplier = Number((rawMult * factor).toFixed(4))
  const payout = Number((Math.max(0, Number(stake) || 0) * effectiveMultiplier).toFixed(2))
  return {
    lines,
    multiplier: rawMult,
    effectiveMultiplier,
    payout,
    won: lines.length > 0 && payout > 0
  }
}

export function makeStrike777Spin(wantsWin, random = Math.random) {
  const pool = weightedPool(S777_SYMBOLS)
  for (let i = 0; i < 600; i++) {
    const grid = Array.from({ length: 3 }, () =>
      Array.from({ length: 5 }, () => pick(pool, random))
    )
    if (evaluateStrike777(grid, 10, 1).won === wantsWin) return grid
  }

  if (wantsWin) {
    const sym = pick(['red777', 'green77', 'blue7', 'lemon', 'cherry', 'ace', 'king'], random)
    return [
      ['queen', 'jack', 'ace', 'king', 'blue7'],
      [sym, sym, sym, 'lemon', 'cherry'],
      ['king', 'queen', 'jack', 'ace', 'green77']
    ]
  }
  return [
    ['queen', 'blue7', 'green77', 'jack', 'ace'],
    ['green77', 'king', 'green77', 'jack', 'blue7'],
    ['green77', 'king', 'king', 'cherry', 'blue7']
  ]
}

// =========================================================================
// 5. MONEY COMING (5×3 Vegas-Style Cash Deluxe Slot · 20 Paylines · Boost Bar)
// =========================================================================
export const MC_BOOST_MULTS = [1, 2, 3, 5]

export const MC_PAYLINES = [
  [[0, 1], [1, 1], [2, 1], [3, 1], [4, 1]],
  [[0, 0], [1, 0], [2, 0], [3, 0], [4, 0]],
  [[0, 2], [1, 2], [2, 2], [3, 2], [4, 2]],
  [[0, 0], [1, 1], [2, 2], [3, 1], [4, 0]],
  [[0, 2], [1, 1], [2, 0], [3, 1], [4, 2]],
  [[0, 0], [1, 0], [2, 1], [3, 2], [4, 2]],
  [[0, 2], [1, 2], [2, 1], [3, 0], [4, 0]],
  [[0, 1], [1, 0], [2, 0], [3, 0], [4, 1]],
  [[0, 1], [1, 2], [2, 2], [3, 2], [4, 1]],
  [[0, 0], [1, 1], [2, 1], [3, 1], [4, 0]],
  [[0, 2], [1, 1], [2, 1], [3, 1], [4, 2]],
  [[0, 1], [1, 0], [2, 1], [3, 2], [4, 1]],
  [[0, 1], [1, 2], [2, 1], [3, 0], [4, 1]],
  [[0, 0], [1, 1], [2, 0], [3, 1], [4, 0]],
  [[0, 2], [1, 1], [2, 2], [3, 1], [4, 2]],
  [[0, 1], [1, 1], [2, 0], [3, 1], [4, 1]],
  [[0, 1], [1, 1], [2, 2], [3, 1], [4, 1]],
  [[0, 0], [1, 0], [2, 2], [3, 0], [4, 0]],
  [[0, 2], [1, 2], [2, 0], [3, 2], [4, 2]],
  [[0, 0], [1, 2], [2, 2], [3, 2], [4, 0]]
]

export const MC_SYMBOLS = [
  { id: 'vault', label: 'Wild Star', pays: { 5: 100 }, weight: 2, wild: true },
  { id: 'cash', label: 'Cash Roll', pays: { 3: 10, 4: 24, 5: 60 }, weight: 2 },
  { id: 'bars', label: 'Diamond', pays: { 3: 7, 4: 16, 5: 40 }, weight: 3 },
  { id: 'bag', label: 'Horseshoe', pays: { 3: 5, 4: 12, 5: 30 }, weight: 4 },
  { id: 'coin', label: 'Gold Bell', pays: { 3: 3, 4: 8, 5: 20 }, weight: 5 },
  { id: 'crown', label: 'VIP Chip', pays: { 3: 2.5, 4: 5, 5: 15 }, weight: 5 },
  { id: 'ace', label: 'A', pays: { 3: 1.5, 4: 3, 5: 7 }, weight: 6 },
  { id: 'king', label: 'K', pays: { 3: 1.2, 4: 2.4, 5: 5 }, weight: 7 },
  { id: 'queen', label: 'Q', pays: { 3: 0.9, 4: 1.8, 5: 3.5 }, weight: 8 },
  { id: 'jack', label: 'J', pays: { 3: 0.6, 4: 1.2, 5: 2.5 }, weight: 8 }
]

const MC_MAP = Object.fromEntries(MC_SYMBOLS.map(s => [s.id, s]))

export function evaluateMoneyComing(grid, stake, boostMult = 1, payoutFactor = 1) {
  if (!Array.isArray(grid) || grid.length !== 3 || grid.some(r => !Array.isArray(r) || r.length !== 5)) {
    throw new Error('Invalid Money Coming grid.')
  }
  const lines = []
  MC_PAYLINES.forEach((positions, lineIndex) => {
    const ids = positions.map(([c, r]) => grid[r][c])
    const firstNonWild = ids.find(id => id !== 'vault')
    if (!firstNonWild) {
      lines.push({
        lineIndex,
        symbol: 'vault',
        count: 5,
        multiplier: MC_MAP.vault.pays[5],
        cells: positions.map(([c, r]) => `${r}:${c}`)
      })
      return
    }
    let count = 0
    for (const id of ids) {
      if (id === firstNonWild || id === 'vault') count++
      else break
    }
    const def = MC_MAP[firstNonWild]
    if (count >= 3 && def?.pays?.[count]) {
      lines.push({
        lineIndex,
        symbol: firstNonWild,
        count,
        multiplier: def.pays[count],
        cells: positions.slice(0, count).map(([c, r]) => `${r}:${c}`)
      })
    }
  })

  const baseMult = Number(lines.reduce((s, l) => s + l.multiplier, 0).toFixed(2))
  const totalMult = Number((baseMult * boostMult).toFixed(2))
  const factor = Math.max(0, Math.min(1, Number(payoutFactor) || 0))
  const effectiveMultiplier = Number((totalMult * factor).toFixed(4))
  const payout = Number((Math.max(0, Number(stake) || 0) * effectiveMultiplier).toFixed(2))
  return {
    lines,
    boostMult,
    baseMult,
    multiplier: totalMult,
    effectiveMultiplier,
    payout,
    won: lines.length > 0 && payout > 0
  }
}

export function makeMoneyComingSpin(wantsWin, random = Math.random) {
  const pool = weightedPool(MC_SYMBOLS)
  const boostMult = wantsWin ? pick([1, 1, 2, 2, 3, 5], random) : 1
  for (let i = 0; i < 600; i++) {
    const grid = Array.from({ length: 3 }, () =>
      Array.from({ length: 5 }, () => pick(pool, random))
    )
    if (evaluateMoneyComing(grid, 10, boostMult, 1).won === wantsWin) {
      return { grid, boostMult }
    }
  }
  if (wantsWin) {
    const sym = pick(['cash', 'bars', 'bag', 'coin', 'crown', 'ace'], random)
    return {
      boostMult,
      grid: [
        ['queen', 'jack', 'ace', 'king', 'coin'],
        [sym, sym, sym, 'bars', 'bag'],
        ['king', 'queen', 'jack', 'ace', 'crown']
      ]
    }
  }
  return {
    boostMult: 1,
    grid: [
      ['queen', 'coin', 'bars', 'jack', 'ace'],
      ['bars', 'king', 'bag', 'jack', 'coin'],
      ['crown', 'king', 'queen', 'cash', 'bars']
    ]
  }
}
