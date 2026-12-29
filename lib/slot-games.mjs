export const SLOT_PAYLINES = [
  [[0, 0], [1, 0], [2, 0]],
  [[0, 1], [1, 1], [2, 1]],
  [[0, 2], [1, 2], [2, 2]],
  [[0, 0], [1, 1], [2, 2]],
  [[0, 2], [1, 1], [2, 0]]
]

const symbol = (id, label, art, weight = 3) => ({ id, label, art: `/slots/openmoji/${art}.svg`, weight })
const numberSymbol = (id, label, weight = 4) => ({ id, label, weight, number: true })

export const SLOT_GAMES = {
  fruit_fiesta: {
    title: 'Fruit Fiesta',
    subtitle: 'Juicy reels · five ways to win',
    theme: 'fruit-fiesta',
    wild: 'star',
    scatter: 'bell',
    wildMultiplier: 8,
    bonusMultiplier: 8,
    symbols: [
      symbol('cherries', 'Cherries', 'cherries', 4),
      symbol('orange', 'Orange', 'orange', 4),
      symbol('strawberry', 'Berry', 'strawberry', 3),
      symbol('grapes', 'Grapes', 'grapes', 3),
      symbol('watermelon', 'Melon', 'watermelon', 3),
      symbol('banana', 'Banana', 'banana', 4),
      symbol('star', 'Star wild', 'star', 2),
      symbol('bell', 'Bell scatter', 'bell', 1)
    ],
    pays: { cherries: 2, banana: 2.5, orange: 3, grapes: 4, watermelon: 5, strawberry: 6, star: 8 }
  },
  mythic_reels: {
    title: 'Mythic Reels',
    subtitle: 'Meet the guardians · dragon scatter bonus',
    theme: 'mythic-reels',
    wild: 'crown',
    scatter: 'dragon',
    wildMultiplier: 10,
    bonusMultiplier: 10,
    symbols: [
      symbol('fox', 'Fire fox', 'fox', 4),
      symbol('tiger', 'Sun tiger', 'tiger', 4),
      symbol('panda', 'Moon panda', 'panda', 4),
      symbol('unicorn', 'Unicorn', 'unicorn', 3),
      symbol('diamond', 'Sky gem', 'diamond', 3),
      symbol('dragon', 'Dragon scatter', 'dragon', 1),
      symbol('crown', 'Crown wild', 'crown', 2),
      symbol('trophy', 'Champion', 'trophy', 2)
    ],
    pays: { fox: 2.5, tiger: 3, panda: 3.5, unicorn: 5, diamond: 6, trophy: 7, crown: 10 }
  },
  neon_777: {
    title: 'Neon 777',
    subtitle: 'Classic lucky numbers · triple machine bonus',
    theme: 'neon-777',
    wild: 'diamond',
    scatter: 'slot',
    wildMultiplier: 12,
    bonusMultiplier: 12,
    symbols: [
      numberSymbol('seven', 'Lucky seven', 5),
      numberSymbol('eight', 'Eight', 5),
      numberSymbol('nine', 'Nine', 4),
      symbol('money', 'Money bag', 'money-bag', 3),
      symbol('trophy', 'Trophy', 'trophy', 3),
      symbol('clover', 'Lucky clover', 'clover', 3),
      symbol('diamond', 'Diamond wild', 'diamond', 2),
      symbol('slot', 'Slot scatter', 'slot-machine', 1)
    ],
    pays: { seven: 8, eight: 3, nine: 3.5, money: 4, trophy: 5, clover: 6, diamond: 12 },
    jackpot: { symbol: 'seven', lineIndex: 1, multiplier: 30 }
  }
}

export function evaluateSlotGrid(game, grid, stake, payoutFactor = 1) {
  const config = SLOT_GAMES[game]
  if (!config || !Array.isArray(grid) || grid.length !== 3 || grid.some(row => !Array.isArray(row) || row.length !== 3)) {
    throw new Error('Invalid slot game or reel grid.')
  }

  const counts = {}
  grid.flat().forEach(id => { counts[id] = (counts[id] || 0) + 1 })

  const lines = []
  SLOT_PAYLINES.forEach((positions, lineIndex) => {
    const ids = positions.map(([column, row]) => grid[row][column])
    let matched = null
    for (const id of Object.keys(config.pays)) {
      if (ids.every(value => value === id || value === config.wild)) {
        matched = id
        break
      }
    }

    if (ids.every(id => id === config.wild)) matched = config.wild
    if (matched) {
      const jackpot = config.jackpot
        && matched === config.jackpot.symbol
        && lineIndex === config.jackpot.lineIndex
        && ids.every(id => id === config.jackpot.symbol)
      lines.push({
        lineIndex,
        symbol: matched,
        multiplier: jackpot ? config.jackpot.multiplier : config.pays[matched] || config.wildMultiplier
      })
    }
  })

  const scatterCount = counts[config.scatter] || 0
  const bonusMultiplier = scatterCount >= 3 ? config.bonusMultiplier : 0
  const multiplier = lines.reduce((total, line) => total + line.multiplier, bonusMultiplier)
  const effectiveMultiplier = multiplier * Math.max(0, Math.min(1, Number(payoutFactor) || 0))
  return {
    lines,
    scatterCount,
    bonusMultiplier,
    multiplier,
    effectiveMultiplier,
    payout: Number((Math.max(0, Number(stake) || 0) * effectiveMultiplier).toFixed(2)),
    won: multiplier > 0
  }
}

export function makeSlotGrid(game, wantsWin, random = Math.random) {
  const config = SLOT_GAMES[game]
  if (!config) throw new Error('Unknown slot game.')

  const weightedSymbols = config.symbols.flatMap(item => Array(item.weight).fill(item.id))
  for (let attempt = 0; attempt < 1000; attempt++) {
    const grid = Array.from({ length: 3 }, () =>
      Array.from({ length: 3 }, () => weightedSymbols[Math.floor(random() * weightedSymbols.length)])
    )
    if (evaluateSlotGrid(game, grid, 1).won === wantsWin) return grid
  }

  if (!wantsWin) {
    const safeSymbols = config.symbols.filter(item => item.id !== config.scatter && item.id !== config.wild)
    const ids = safeSymbols.map(item => item.id)
    const fallback = [
      [ids[0], ids[1], ids[2]],
      [ids[0], ids[1], ids[2]],
      [ids[0], ids[1], ids[2]]
    ]
    if (!evaluateSlotGrid(game, fallback, 1).won) return fallback
  }

  const payingSymbol = Object.keys(config.pays).find(id => id !== config.wild && id !== config.scatter)
  return [
    [payingSymbol, payingSymbol, payingSymbol],
    [config.symbols[0].id, config.symbols[1].id, config.symbols[2].id],
    [config.symbols[2].id, config.symbols[0].id, config.symbols[1].id]
  ]
}
