// Pozițiile Chess 960 (0..959) și regulile de rocada Fischer.
// chess.js din vendor acceptă doar rocada clasică, deci partida 960 trece pe aici.

import { Chess } from './vendor/chess.js'

const FILES = 'abcdefgh'
const KNIGHT_PAIRS = [
  [0, 1], [0, 2], [0, 3], [0, 4],
  [1, 2], [1, 3], [1, 4],
  [2, 3], [2, 4],
  [3, 4],
]

export function normalizeChess960Id(value) {
  const id = Number(value)
  if (!Number.isInteger(id) || id < 0 || id > 959) return null
  return id
}

export function randomChess960Id() {
  return Math.floor(Math.random() * 960)
}

function placeNthEmpty(board, index, piece) {
  let seen = 0
  for (let file = 0; file < 8; file += 1) {
    if (board[file]) continue
    if (seen === index) {
      board[file] = piece
      return
    }
    seen += 1
  }
}

export function chess960BackRank(id) {
  const safe = normalizeChess960Id(id)
  if (safe == null) throw new Error('chess960-id')
  const board = Array(8).fill('')
  let n = safe
  board[(n % 4) * 2 + 1] = 'B'
  n = Math.floor(n / 4)
  board[(n % 4) * 2] = 'B'
  n = Math.floor(n / 4)
  placeNthEmpty(board, n % 6, 'Q')
  n = Math.floor(n / 6)
  const empties = board.map((piece, file) => (piece ? -1 : file)).filter((file) => file >= 0)
  const [first, second] = KNIGHT_PAIRS[n]
  board[empties[first]] = 'N'
  board[empties[second]] = 'N'
  const rest = board.map((piece, file) => (piece ? -1 : file)).filter((file) => file >= 0)
  board[rest[0]] = 'R'
  board[rest[1]] = 'K'
  board[rest[2]] = 'R'
  return board.join('')
}

function mirrorRank(rank) {
  return rank.replace(/[A-Z]/g, (piece) => piece.toLowerCase())
}

export function chess960Fen(id) {
  const back = chess960BackRank(id)
  return `${mirrorRank(back)}/pppppppp/8/8/8/8/PPPPPPPP/${back} w KQkq - 0 1`
}

function rookFiles(back) {
  const files = []
  for (let file = 0; file < 8; file += 1) {
    if (back[file] === 'R') files.push(FILES[file])
  }
  return files
}

export function chess960EngineFen(id, fen = chess960Fen(id)) {
  const back = chess960BackRank(id)
  const [queenRook, kingRook] = rookFiles(back)
  const parts = String(fen || chess960Fen(id)).trim().split(/\s+/)
  const rights = parts[2] && parts[2] !== '-' ? parts[2] : ''
  let shredder = ''
  if (rights.includes('K')) shredder += kingRook.toUpperCase()
  if (rights.includes('Q')) shredder += queenRook.toUpperCase()
  if (rights.includes('k')) shredder += kingRook
  if (rights.includes('q')) shredder += queenRook
  parts[2] = shredder || '-'
  return parts.join(' ')
}

export function chess960PositionInfo(id) {
  const back = chess960BackRank(id)
  const king = back.indexOf('K')
  const rooks = rookFiles(back)
  const bishops = [...back].map((piece, file) => (piece === 'B' ? file : -1)).filter((file) => file >= 0)
  return {
    id: normalizeChess960Id(id),
    back,
    king,
    rooks,
    bishops,
    kingBetweenRooks: king > Math.min(...rooks.map((file) => FILES.indexOf(file))) && king < Math.max(...rooks.map((file) => FILES.indexOf(file))),
    bishopsOpposite: bishops.length === 2 && (bishops[0] % 2) !== (bishops[1] % 2),
  }
}

function squareName(file, rank) {
  return `${FILES[file]}${rank}`
}

function parseSquare(square) {
  return { file: FILES.indexOf(square[0]), rank: Number(square[1]) }
}

function cloneBoard(board) {
  return { ...board }
}

function readPlacement(fen) {
  const board = {}
  const rows = String(fen || '').split(/\s+/)[0].split('/')
  for (let row = 0; row < 8; row += 1) {
    let file = 0
    for (const symbol of rows[row]) {
      if (symbol >= '1' && symbol <= '8') {
        file += Number(symbol)
        continue
      }
      const color = symbol === symbol.toUpperCase() ? 'w' : 'b'
      board[squareName(file, 8 - row)] = { type: symbol.toLowerCase(), color }
      file += 1
    }
  }
  return board
}

function placementOf(board) {
  const rows = []
  for (let rank = 8; rank >= 1; rank -= 1) {
    let empty = 0
    let row = ''
    for (let file = 0; file < 8; file += 1) {
      const piece = board[squareName(file, rank)]
      if (!piece) {
        empty += 1
        continue
      }
      if (empty) {
        row += empty
        empty = 0
      }
      row += piece.color === 'w' ? piece.type.toUpperCase() : piece.type
    }
    if (empty) row += empty
    rows.push(row)
  }
  return rows.join('/')
}

function findKing(board, color) {
  return Object.keys(board).find((square) => board[square]?.type === 'k' && board[square].color === color) || ''
}

function attacked(board, square, byColor) {
  const target = parseSquare(square)
  for (const [from, piece] of Object.entries(board)) {
    if (!piece || piece.color !== byColor) continue
    const origin = parseSquare(from)
    const df = target.file - origin.file
    const dr = target.rank - origin.rank
    if (piece.type === 'p') {
      const step = byColor === 'w' ? 1 : -1
      if (dr === step && Math.abs(df) === 1) return true
      continue
    }
    if (piece.type === 'n') {
      if ((Math.abs(df) === 1 && Math.abs(dr) === 2) || (Math.abs(df) === 2 && Math.abs(dr) === 1)) return true
      continue
    }
    if (piece.type === 'k') {
      if (Math.max(Math.abs(df), Math.abs(dr)) === 1) return true
      continue
    }
    const diagonal = Math.abs(df) === Math.abs(dr) && df !== 0
    const straight = (df === 0) !== (dr === 0)
    if (piece.type === 'b' && !diagonal) continue
    if (piece.type === 'r' && !straight) continue
    if (piece.type === 'q' && !diagonal && !straight) continue
    if (piece.type !== 'b' && piece.type !== 'r' && piece.type !== 'q') continue
    const steps = Math.max(Math.abs(df), Math.abs(dr))
    const stepF = Math.sign(df)
    const stepR = Math.sign(dr)
    let blocked = false
    for (let step = 1; step < steps; step += 1) {
      if (board[squareName(origin.file + stepF * step, origin.rank + stepR * step)]) {
        blocked = true
        break
      }
    }
    if (!blocked) return true
  }
  return false
}

function pathSquares(from, to) {
  const start = parseSquare(from)
  const end = parseSquare(to)
  if (start.rank !== end.rank) return []
  const step = Math.sign(end.file - start.file)
  const squares = []
  for (let file = start.file + step; step && file !== end.file; file += step) {
    squares.push(squareName(file, start.rank))
  }
  squares.push(to)
  return squares
}

function castleSpec(board, rights, color, side) {
  const rank = color === 'w' ? 1 : 8
  const kingFrom = findKing(board, color)
  const rookFrom = rights[color]?.[side]
  if (!kingFrom || !rookFrom || kingFrom[1] !== String(rank) || rookFrom[1] !== String(rank)) return null
  const kingTo = `${side === 'k' ? 'g' : 'c'}${rank}`
  const rookTo = `${side === 'k' ? 'f' : 'd'}${rank}`
  const reserved = new Set([kingFrom, rookFrom])
  const needed = new Set([...pathSquares(kingFrom, kingTo), ...pathSquares(rookFrom, rookTo), kingTo, rookTo])
  for (const square of needed) {
    if (!reserved.has(square) && board[square]) return null
  }
  const enemy = color === 'w' ? 'b' : 'w'
  for (const square of [kingFrom, ...pathSquares(kingFrom, kingTo)]) {
    if (attacked(board, square, enemy)) return null
  }
  const next = cloneBoard(board)
  delete next[kingFrom]
  delete next[rookFrom]
  next[kingTo] = { type: 'k', color }
  next[rookTo] = { type: 'r', color }
  if (attacked(next, kingTo, enemy)) return null
  return { kingFrom, kingTo, rookFrom, rookTo, side }
}

function rightsFromFen(fen, board) {
  const token = String(fen || '').trim().split(/\s+/)[2] || '-'
  const rights = { w: { k: '', q: '' }, b: { k: '', q: '' } }
  if (!token || token === '-') return rights
  const whiteKing = findKing(board, 'w')
  const blackKing = findKing(board, 'b')
  if ([...token].some((letter) => !'KQkq'.includes(letter))) {
    for (const letter of token) {
      const file = letter.toLowerCase()
      if (!FILES.includes(file)) continue
      const color = letter === letter.toUpperCase() ? 'w' : 'b'
      const king = color === 'w' ? whiteKing : blackKing
      const square = `${file}${color === 'w' ? 1 : 8}`
      const piece = board[square]
      if (!king || piece?.type !== 'r' || piece.color !== color) continue
      rights[color][square[0] > king[0] ? 'k' : 'q'] = square
    }
    return rights
  }
  const assign = (color, king, letter, side) => {
    if (!token.includes(letter) || !king) return
    const rank = color === 'w' ? '1' : '8'
    const rook = [...FILES].map((file) => `${file}${rank}`).find((square) => {
      const piece = board[square]
      if (piece?.type !== 'r' || piece.color !== color) return false
      return side === 'k' ? square[0] > king[0] : square[0] < king[0]
    })
    if (rook) rights[color][side] = rook
  }
  assign('w', whiteKing, 'K', 'k')
  assign('w', whiteKing, 'Q', 'q')
  assign('b', blackKing, 'k', 'k')
  assign('b', blackKing, 'q', 'q')
  return rights
}

function castleToken(rights) {
  let text = ''
  if (rights.w.k) text += 'K'
  if (rights.w.q) text += 'Q'
  if (rights.b.k) text += 'k'
  if (rights.b.q) text += 'q'
  return text || '-'
}

function bareFen(board, turn, ep, half, full) {
  return `${placementOf(board)} ${turn} - ${ep || '-'} ${half} ${full}`
}

function castleSan(game, side) {
  const base = side === 'k' ? 'O-O' : 'O-O-O'
  if (!game.inCheck()) return base
  return game.moves().length ? `${base}+` : `${base}#`
}

export class Chess960Game {
  constructor(fen = chess960Fen(518)) {
    this.load(fen)
  }

  load(fen) {
    const parts = String(fen || '').trim().split(/\s+/)
    this.board = readPlacement(fen)
    this._turn = parts[1] === 'b' ? 'b' : 'w'
    this.rights = rightsFromFen(fen, this.board)
    this.ep = parts[3] && parts[3] !== '-' ? parts[3] : '-'
    this.half = Number(parts[4]) || 0
    this.full = Number(parts[5]) || 1
    this.stack = []
    this.sans = []
    this.startFen = `${placementOf(this.board)} ${this._turn} ${castleToken(this.rights)} ${this.ep} ${this.half} ${this.full}`
    this.seen = [this._seenKey()]
    this._sync()
    return this
  }

  _seenKey() {
    return `${placementOf(this.board)} ${this._turn} ${castleToken(this.rights)} ${this.ep}`
  }

  _sync() {
    this.inner = new Chess(bareFen(this.board, this._turn, this.ep, this.half, this.full))
  }

  fen() {
    return `${placementOf(this.board)} ${this._turn} ${castleToken(this.rights)} ${this.ep} ${this.half} ${this.full}`
  }

  engineFen() {
    const rank = (color) => {
      const row = []
      for (const file of FILES) {
        const piece = this.board[`${file}${color === 'w' ? 1 : 8}`]
        row.push(piece ? (color === 'w' ? piece.type.toUpperCase() : piece.type) : '')
      }
      return row
    }
    void rank
    let shredder = ''
    if (this.rights.w.k) shredder += this.rights.w.k[0].toUpperCase()
    if (this.rights.w.q) shredder += this.rights.w.q[0].toUpperCase()
    if (this.rights.b.k) shredder += this.rights.b.k[0]
    if (this.rights.b.q) shredder += this.rights.b.q[0]
    return `${placementOf(this.board)} ${this._turn} ${shredder || '-'} ${this.ep} ${this.half} ${this.full}`
  }

  turn() {
    return this._turn
  }

  get(square) {
    const piece = this.board[square]
    return piece ? { type: piece.type, color: piece.color } : null
  }

  _castleMoves() {
    const moves = []
    for (const side of ['k', 'q']) {
      const spec = castleSpec(this.board, this.rights, this._turn, side)
      if (!spec) continue
      moves.push({
        color: this._turn,
        from: spec.kingFrom,
        to: spec.kingTo,
        piece: 'k',
        san: side === 'k' ? 'O-O' : 'O-O-O',
        flags: side,
        castle: spec,
        rookFrom: spec.rookFrom,
      })
    }
    return moves
  }

  moves(options = {}) {
    const normal = this.inner.moves({ ...options, verbose: true }).filter((move) => move.piece !== 'k' || Math.abs(move.from.charCodeAt(0) - move.to.charCodeAt(0)) !== 2)
    const castle = this._castleMoves().filter((move) => !options.square || move.from === options.square || move.castle.rookFrom === options.square)
    const all = [...normal, ...castle]
    if (options.verbose) return all
    return all.map((move) => move.san)
  }

  _clearRightsFor(square, color) {
    if (this.rights[color].k === square) this.rights[color].k = ''
    if (this.rights[color].q === square) this.rights[color].q = ''
  }

  _applyCastle(spec) {
    const color = this._turn
    delete this.board[spec.kingFrom]
    delete this.board[spec.rookFrom]
    this.board[spec.kingTo] = { type: 'k', color }
    this.board[spec.rookTo] = { type: 'r', color }
    this.rights[color] = { k: '', q: '' }
    this._turn = color === 'w' ? 'b' : 'w'
    this.ep = '-'
    if (color === 'b') this.full += 1
    this.half += 1
    this._sync()
  }

  move(input) {
    const before = this.fen()
    const snapshot = {
      board: cloneBoard(this.board),
      turn: this._turn,
      rights: JSON.parse(JSON.stringify(this.rights)),
      half: this.half,
      full: this.full,
      ep: this.ep,
    }
    let played = null
    const castle = this._matchCastle(input)
    if (castle) {
      this._applyCastle(castle.castle)
      const san = castleSan(this, castle.castle.side)
      played = {
        ...castle,
        color: snapshot.turn,
        before,
        after: this.fen(),
        san,
      }
    } else {
      const result = typeof input === 'string' ? this.inner.move(input) : this.inner.move(input)
      this.board = readPlacement(result.after)
      if (result.piece === 'k') this.rights[result.color] = { k: '', q: '' }
      if (result.piece === 'r') this._clearRightsFor(result.from, result.color)
      if (result.captured === 'r') this._clearRightsFor(result.to, result.color === 'w' ? 'b' : 'w')
      this._turn = this.inner.turn()
      const afterParts = this.fenParts(result.after)
      this.ep = afterParts[3] && afterParts[3] !== '-' ? afterParts[3] : '-'
      this.half = Number(afterParts[4]) || 0
      this.full = Number(afterParts[5]) || 1
      played = { ...result, before, after: this.fen() }
      this._sync()
    }
    this.stack.push(snapshot)
    this.sans.push(played.san)
    this.seen.push(this._seenKey())
    return played
  }

  fenParts(fen) {
    return String(fen || '').trim().split(/\s+/)
  }

  _matchCastle(input) {
    const options = this._castleMoves()
    if (!options.length) return null
    if (typeof input === 'string') {
      const text = input.trim().replace(/[+#]/g, '').replace(/0/g, 'O').toUpperCase()
      if (text === 'O-O' || text === 'OO') return options.find((move) => move.san === 'O-O') || null
      if (text === 'O-O-O' || text === 'OOO') return options.find((move) => move.san === 'O-O-O') || null
      const uci = input.trim().toLowerCase()
      if (/^[a-h][1-8][a-h][1-8]$/.test(uci)) {
        return options.find((move) => (move.from === uci.slice(0, 2) && move.to === uci.slice(2, 4)) || (move.from === uci.slice(0, 2) && move.castle.rookFrom === uci.slice(2, 4))) || null
      }
      return null
    }
    if (!input || typeof input !== 'object') return null
    return options.find((move) => (
      (move.from === input.from && (move.to === input.to || move.castle.rookFrom === input.to))
      || (move.castle.rookFrom === input.from && (input.to === move.from || input.to === move.to))
    )) || null
  }

  undo() {
    const previous = this.stack.pop()
    if (!previous) return null
    this.board = previous.board
    this._turn = previous.turn
    this.rights = previous.rights
    this.half = previous.half
    this.full = previous.full
    this.ep = previous.ep || '-'
    this.sans.pop()
    this.seen.pop()
    this._sync()
    return previous
  }

  history(options = {}) {
    const replay = new Chess960Game(this.startFen || this.fen())
    const moves = []
    for (const san of this.sans) {
      const move = replay.move(san)
      moves.push(options.verbose ? move : move.san)
    }
    return moves
  }

  inCheck() {
    return attacked(this.board, findKing(this.board, this._turn), this._turn === 'w' ? 'b' : 'w')
  }

  isCheck() {
    return this.inCheck()
  }

  isCheckmate() {
    return this.inCheck() && this.moves().length === 0
  }

  isStalemate() {
    return !this.inCheck() && this.moves().length === 0
  }

  isInsufficientMaterial() {
    return this.inner.isInsufficientMaterial()
  }

  isThreefoldRepetition() {
    const key = this._seenKey()
    return this.seen.filter((item) => item === key).length >= 3
  }

  isDraw() {
    return this.isStalemate() || this.isInsufficientMaterial()
  }

  isGameOver() {
    return this.moves().length === 0 || this.isInsufficientMaterial()
  }
}

export function createGamePosition(fen, variant = 'standard') {
  return variant === 'chess960' ? new Chess960Game(fen) : new Chess(fen)
}

export function applyEngineMove(game, uci, chess960 = false) {
  const text = String(uci || '').trim().toLowerCase()
  if (!text) throw new Error('missing-move')
  if (chess960 || game instanceof Chess960Game) return game.move(text)
  return game.move({
    from: text.slice(0, 2),
    to: text.slice(2, 4),
    promotion: text[4],
  })
}
