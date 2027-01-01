// Colecție opțională de diagrame Lichess. Stă în memorie, nu în localStorage.
// Pool-ul curat rămâne în web/curriculum/lichess-curated.json.
// Pool-ul de staging vine din /api/lichess-pool și rămâne separat de lecțiile autorate.

import { Chess } from './vendor/chess.js'
import { playTypedMove } from './notation.js'

const POOL_URL = new URL('./curriculum/lichess-curated.json', import.meta.url)
const STAGING_URL = '/api/lichess-pool'
const THEMES_URL = '/api/lichess-themes'
const PAGE = 4
const PIECES = {
  k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟',
  K: '♔', Q: '♕', R: '♖', B: '♗', N: '♘', P: '♙',
}

let catalog
let loading = null
let enabled = false
let page = 0
let themeKey = ''
let stagingPool = null
let themeCatalog = null
let stagingLoading = null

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

async function readJson(url) {
  const response = await fetch(url, { cache: 'no-store' })
  if (!response.ok) return null
  return response.json()
}

function themeLabel(key, lang = 'ro') {
  const row = (themeCatalog?.themes || []).find((item) => item?.key === key)
  if (!row) return key
  return String(row[lang] || row.en || row.key || key)
}

function normalizeStagingItem(item) {
  const themes = Array.isArray(item?.themes) ? item.themes.map((theme) => String(theme || '').trim()).filter(Boolean) : []
  const diagramFen = String(item?.diagramFen || item?.diagram_fen || item?.fen || '').trim()
  const moves = Array.isArray(item?.moves_uci) ? item.moves_uci : String(item?.moves || '').trim().split(/\s+/).filter(Boolean)
  const theme = themes.find((tag) => tag !== 'mate' && !/^mateIn[1-5]$/.test(tag) && tag !== 'short' && tag !== 'long' && tag !== 'veryLong' && tag !== 'oneMove') || themes[0] || ''
  const puzzleId = String(item?.id || item?.puzzleId || '')
  const moveKey = moves.join('-')
  return {
    id: moveKey ? `${puzzleId}:${moveKey}` : puzzleId,
    puzzleId,
    fen: diagramFen,
    diagramFen,
    rating: Number(item?.rating) || 0,
    themes,
    allThemes: themes,
    theme,
    label: themeLabel(theme),
    moves: moves.join(' '),
    source: 'lichess-pool',
    external: true,
    authored: false,
  }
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

export async function ensureLichessStaging() {
  if (stagingPool !== null || themeCatalog !== null) {
    return { pool: stagingPool, themes: themeCatalog }
  }
  if (!stagingLoading) {
    stagingLoading = Promise.all([
      readJson(STAGING_URL).catch(() => null),
      readJson(THEMES_URL).catch(() => null),
    ]).then(([pool, themes]) => {
      themeCatalog = Array.isArray(themes?.themes) ? themes : null
      const items = Array.isArray(pool?.items) ? pool.items.map(normalizeStagingItem).filter((item) => item.id && item.diagramFen) : []
      stagingPool = items.length ? { source: pool.source || 'lichess-pool', items } : null
      return { pool: stagingPool, themes: themeCatalog }
    }).catch(() => {
      stagingPool = null
      themeCatalog = null
      stagingLoading = null
      return { pool: null, themes: null }
    })
  }
  return stagingLoading
}

export function lichessStagingItems() {
  return stagingPool?.items ? stagingPool.items.slice() : []
}

export function lichessThemeOptions(lang = 'ro') {
  const options = []
  const seen = new Set()
  const rows = Array.isArray(themeCatalog?.themes) ? themeCatalog.themes : []
  for (const row of rows) {
    const key = String(row?.key || '').trim()
    if (!key || seen.has(key)) continue
    seen.add(key)
    options.push({ key, label: themeLabel(key, lang) })
  }
  for (const item of lichessStagingItems()) {
    for (const theme of item.themes || []) {
      if (!theme || seen.has(theme)) continue
      seen.add(theme)
      options.push({ key: theme, label: themeLabel(theme, lang) })
    }
  }
  return options
}

export function lichessThemeLabel(key, lang = 'ro') {
  return themeLabel(key, lang)
}

export function stagingBoardFen(puzzle) {
  const diagram = String(puzzle?.diagramFen || puzzle?.fen || '').trim()
  if (diagram) return diagram
  const setupFen = String(puzzle?.fen || '').trim()
  const moves = String(puzzle?.moves || '').trim().split(/\s+/).filter(Boolean)
  if (!setupFen || !moves.length) return setupFen
  try {
    const chess = new Chess(setupFen)
    playTypedMove(chess, moves[0])
    return chess.fen()
  } catch {
    return setupFen
  }
}

export function filterLichessStaging({ theme = '', ratingMin = '', ratingMax = '' } = {}) {
  const min = ratingMin === '' || ratingMin == null ? null : Number(ratingMin)
  const max = ratingMax === '' || ratingMax == null ? null : Number(ratingMax)
  return lichessStagingItems().filter((item) => {
    if (theme && !(item.themes || []).includes(theme) && item.theme !== theme) return false
    if (min != null && Number.isFinite(min) && item.rating < min) return false
    if (max != null && Number.isFinite(max) && item.rating > max) return false
    return true
  })
}

export function fenPreviewRows(fen) {
  const placement = String(fen || '').trim().split(/\s+/)[0] || ''
  const ranks = placement.split('/')
  if (ranks.length !== 8) return []
  return ranks.map((rank) => {
    const cells = []
    for (const char of rank) {
      if (/\d/.test(char)) {
        for (let i = 0; i < Number(char); i += 1) cells.push('')
      } else {
        cells.push(PIECES[char] || '')
      }
    }
    while (cells.length < 8) cells.push('')
    return cells.slice(0, 8)
  })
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
  let fen = stagingBoardFen(puzzle)
  let line = moves
  if (!fen && moves.length > 1) {
    try {
      const chess = new Chess(String(puzzle?.diagramFen || puzzle?.fen || ''))
      playTypedMove(chess, moves[0])
      fen = chess.fen()
      line = moves.slice(1)
    } catch {
      fen = String(puzzle?.diagramFen || puzzle?.fen || '')
      line = moves
    }
  }
  const label = puzzle?.label || puzzle?.theme || ''
  const mate = (puzzle?.allThemes || puzzle?.themes || []).some((tag) => /mate/i.test(tag)) || /mate|mat/i.test(puzzle?.theme || '')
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
    diagramFen: String(puzzle?.diagramFen || puzzle?.fen || ''),
    source: 'lichess',
    external: true,
    authored: false,
    goal: mate ? 'mate' : '',
  }
}
