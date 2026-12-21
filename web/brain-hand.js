// Brain & Hand: o parte alege tipul piesei, cealaltă execută mutarea.

export const PIECE_ORDER = ['p', 'n', 'b', 'r', 'q', 'k']

export function legalMovesOfType(game, type) {
  const piece = String(type || '').toLowerCase()
  return game.moves({ verbose: true }).filter((move) => move.piece === piece)
}

export function legalPieceTypes(game) {
  const found = new Set(game.moves({ verbose: true }).map((move) => move.piece))
  return PIECE_ORDER.filter((type) => found.has(type))
}

export function squaresForPieceType(game, type) {
  const piece = String(type || '').toLowerCase()
  const squares = new Set()
  for (const move of legalMovesOfType(game, piece)) squares.add(move.from)
  return [...squares]
}

export function pickAnnouncedType(game, preferredMove) {
  const legal = legalPieceTypes(game)
  if (!legal.length) return ''
  const from = String(preferredMove || '').slice(0, 2)
  const piece = from ? game.get(from) : null
  if (piece && legal.includes(piece.type)) return piece.type
  return legal[0]
}
