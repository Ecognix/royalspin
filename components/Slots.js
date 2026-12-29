'use client'

import { useEffect, useRef, useState } from 'react'
import { notify, pay, toast, user, f } from '../lib/supabase-db'
import { SLOT_GAMES, SLOT_PAYLINES, evaluateSlotGrid, makeSlotGrid } from '../lib/slot-games.mjs'
import { E } from '../lib/fair'
import { placeDemoBet } from './Games'

function randomGrid(game) {
  const symbols = SLOT_GAMES[game].symbols
  return Array.from({ length: 3 }, () =>
    Array.from({ length: 3 }, () => symbols[Math.floor(Math.random() * symbols.length)].id)
  )
}

export function SlotGame({ game, amt }) {
  const config = SLOT_GAMES[game]
  const [grid, setGrid] = useState(() => randomGrid(game))
  const [spinning, setSpinning] = useState(false)
  const [result, setResult] = useState(null)
  const intervalRef = useRef(null)

  useEffect(() => () => clearInterval(intervalRef.current), [])

  function spin() {
    if (spinning) return
    const currentUser = user()
    if (!currentUser) return toast('Please login first')

    const placed = placeDemoBet(game, amt)
    if (!placed) return
    const { amount, outcome } = placed
    const finalGrid = makeSlotGrid(game, outcome.won)
    const scored = evaluateSlotGrid(game, finalGrid, amount, E(game))
    const winAmount = scored.payout

    setSpinning(true)
    setResult(null)
    clearInterval(intervalRef.current)
    intervalRef.current = setInterval(() => setGrid(randomGrid(game)), 75)

    pay(game, amount, winAmount, undefined, {
      slot_title: config.title,
      slot_lines: scored.lines.length,
      slot_bonus: scored.bonusMultiplier > 0 ? scored.bonusMultiplier : 0,
      slot_multiplier: scored.effectiveMultiplier
    })

    window.setTimeout(() => {
      clearInterval(intervalRef.current)
      setGrid(finalGrid)
      setResult({ ...scored, amount })
      setSpinning(false)
      if (scored.won) {
        const detail = scored.bonusMultiplier
          ? `${scored.lines.length} line win${scored.lines.length === 1 ? '' : 's'} · scatter bonus ${f(scored.bonusMultiplier * E(game))}×`
          : `${scored.lines.length} winning payline${scored.lines.length === 1 ? '' : 's'} · ${f(scored.effectiveMultiplier)}×`
        notify({ type: 'win', title: config.title, message: `Win ₹${f(winAmount)}`, details: detail })
      } else {
        notify({ type: 'loss', title: config.title, message: `Lost ₹${f(amount)}`, details: 'No matching payline this spin.' })
      }
    }, 1050)
  }

  const lineCells = new Set((result?.lines || []).flatMap(line => PAYLINES[line.lineIndex].map(([column, row]) => `${row}:${column}`)))

  return (
    <section className={`slot-game ${config.theme}`}>
      <header className="slot-game-heading">
        <div>
          <h2>{config.title}</h2>
          <p>{config.subtitle}</p>
        </div>
        <span className="slot-game-badge">3 × 3</span>
      </header>

      <div className={`slot-reels${spinning ? ' is-spinning' : ''}`} aria-label={`${config.title} slot reels`}>
        {grid.map((row, rowIndex) => row.map((id, columnIndex) => {
          const item = config.symbols.find(symbolItem => symbolItem.id === id)
          return (
            <div
              className={`slot-cell${lineCells.has(`${rowIndex}:${columnIndex}`) ? ' is-winning' : ''}`}
              key={`${rowIndex}:${columnIndex}`}
              aria-label={item?.label || id}
            >
              {item?.number
                ? <span className={`slot-number slot-number-${id}`}>{item.label}</span>
                : <img src={item?.art} alt={item?.label || id} />}
            </div>
          )
        }))}
      </div>

      <div className="slot-paytable">
        <b>Line pays</b>
        <div>{Object.entries(config.pays).filter(([id]) => id !== config.wild).map(([id, multiplier]) => {
          const item = config.symbols.find(symbolItem => symbolItem.id === id)
          return <span className={item?.number ? 'slot-paytable-number' : ''} key={id}>{item?.number ? item.label : <img src={item?.art} alt={item?.label} />} <small>{f(multiplier * E(game))}×</small></span>
        })}</div>
      </div>

      <div className="slot-feature-notes">
        <span><b>WILD</b> {config.symbols.find(item => item.id === config.wild)?.label} fills a line.</span>
        <span><b>BONUS</b> 3+ {config.symbols.find(item => item.id === config.scatter)?.label} anywhere = {f(config.bonusMultiplier * E(game))}×.</span>
        {config.jackpot && <span><b>JACKPOT</b> 777 on the middle line = {f(config.jackpot.multiplier * E(game))}×.</span>}
      </div>

      {result && !spinning && (
        <div className={`slot-result${result.won ? ' is-win' : ''}`} role="status">
          <b>{result.won ? `WIN · ₹${f(result.payout)}` : `No win · −₹${f(result.amount)}`}</b>
          {result.bonusMultiplier > 0 && <span>Scatter bonus {result.bonusMultiplier}× included</span>}
        </div>
      )}

      <button type="button" className="slot-spin-button" onClick={spin} disabled={spinning}>
        {spinning ? 'Spinning…' : `SPIN · ₹${f(Number(amt) || 0)}`}
      </button>
      <small className="slot-disclaimer">Five fixed paylines. Match three symbols on a line; scatters award the listed bonus. Each spin uses your selected bet.</small>
    </section>
  )
}
