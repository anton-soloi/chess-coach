// Colecție opțională de diagrame Lichess. Stă în memorie, nu în localStorage.
// Dacă web/curriculum/lichess-curated.json lipsește, metodele rămân goale.

import { Chess } from './vendor/chess.js'
import { playTypedMove } from './notation.js'

const POOL_URL = new URL('./curriculum/lichess-curated.json', import.meta.url)
const PAGE = 4

let catalog
let loading = null
let enabled = false
let page = 0
let themeKey = ''

export function puzzlePoolEnabled() {
  return enabled
}

export function setPuzzlePoolEnabled(value) {
  enabled = Boolean(value)
  if (!enabled) page = 0
}

export function preparePuzzlePage(themeIds) {
  const key = (themeIds || []).join('|')
  if (key === themeKey) return
  themeKey = key
  page = 0
}

export function nextPuzzlePage(total, limit = PAGE) {
  if (!total || total <= limit) return
  page += 1
  if (page * limit >= total) page = 0
}

export async function ensurePuzzlePool() {
  if (catalog !== undefined) return catalog
  if (!loading) {
    loading = fetch(POOL_URL, { cache: 'no-store' })
      .then((response) => (response.ok ? response.json() : null))
      .then((data) => {
        catalog = data?.kind === 'chesscoach-lichess-curated' && Array.isArray(data.puzzles) ? data : null
        return catalog
      })
      .catch(() => {
        catalog = null
        return null
      })
  }
  return loading
}

function themeOrder(themes) {
  const ids = []
  for (const row of themes || []) {
    const id = String(row?.theme || row || '').trim()
    if (id && !ids.includes(id)) ids.push(id)
  }
  return ids
}

function interleave(groups) {
  const flat = []
  const longest = groups.reduce((count, group) => Math.max(count, group.length), 0)
  for (let index = 0; index < longest; index += 1) {
    for (const group of groups) {
      if (group[index]) flat.push(group[index])
    }
  }
  return flat
}

export function puzzlePoolPuzzles() {
  return catalog?.puzzles ? catalog.puzzles.slice() : []
}

export function selectPuzzles(themes, limit = PAGE, allow = null) {
  const puzzles = catalog?.puzzles || []
  let hidden = 0
  const groups = themeOrder(themes).map((theme) => puzzles
    .filter((puzzle) => puzzle.theme === theme)
    .filter((puzzle) => {
      if (typeof allow !== 'function' || allow(puzzle)) return true
      hidden += 1
      return false
    })
    .sort((a, b) => Number(a.rating) - Number(b.rating) || String(a.id).localeCompare(String(b.id))))
  const flat = interleave(groups)
  const total = flat.length
  if (!total) return { puzzles: [], total: 0, hidden }
  let start = page * limit
  if (start >= total) {
    page = 0
    start = 0
  }
  return { puzzles: flat.slice(start, start + limit), total, hidden }
}

export function drillFromPuzzle(puzzle, prompt) {
  const moves = String(puzzle?.moves || '').trim().split(/\s+/).filter(Boolean)
  let fen = String(puzzle?.fen || '')
  let line = moves
  if (moves.length > 1) {
    try {
      const chess = new Chess(fen)
      playTypedMove(chess, moves[0])
      fen = chess.fen()
      line = moves.slice(1)
    } catch {
      fen = String(puzzle?.fen || '')
      line = moves
    }
  }
  const label = puzzle?.label || puzzle?.theme || ''
  const mate = (puzzle?.allThemes || []).some((tag) => /mate/i.test(tag)) || /mate|mat/i.test(puzzle?.theme || '')
  const rawId = String(puzzle?.id || '')
  const id = rawId.startsWith('lichess-') ? rawId : `lichess-${rawId}`
  return {
    id,
    code: id,
    title: `${label} · ${puzzle.rating}`,
    fen,
    prompt: prompt || label,
    pieceClick: false,
    correctMove: line.join(' '),
    solutie: line,
    themeId: puzzle.theme,
    themeLabel: label,
    band: puzzle.band || '',
    diagramFen: String(puzzle.fen || ''),
    source: 'lichess',
    external: true,
    authored: false,
    goal: mate ? 'mate' : '',
  }
}
