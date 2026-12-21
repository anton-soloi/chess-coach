import test from 'node:test'
import assert from 'node:assert/strict'
import {
  Chess960Game,
  chess960BackRank,
  chess960Fen,
  chess960PositionInfo,
} from './chess960.js'
import { legalPieceTypes, pickAnnouncedType, squaresForPieceType } from './brain-hand.js'

test('id 518 is the classical array and every Chess 960 id is unique', () => {
  assert.equal(chess960BackRank(518), 'RNBQKBNR')
  const seen = new Set()
  for (let id = 0; id < 960; id += 1) {
    const info = chess960PositionInfo(id)
    assert.equal(info.kingBetweenRooks, true, `king ${id}`)
    assert.equal(info.bishopsOpposite, true, `bishops ${id}`)
    seen.add(info.back)
  }
  assert.equal(seen.size, 960)
})

test('standard Chess 960 castling ends on g1 and f1', () => {
  const game = new Chess960Game(chess960Fen(518))
  for (const san of ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5']) game.move(san)
  const castle = game.moves({ verbose: true }).find((move) => move.san === 'O-O')
  assert.ok(castle)
  const played = game.move('O-O')
  assert.equal(played.san, 'O-O')
  assert.equal(game.get('g1')?.type, 'k')
  assert.equal(game.get('f1')?.type, 'r')
  game.undo()
  assert.equal(game.get('e1')?.type, 'k')
  assert.equal(game.get('h1')?.type, 'r')
})

test('Chess 960 castling works when the king starts away from e1', () => {
  const game = new Chess960Game('6kr/8/8/8/8/8/8/6KR w Kk - 0 1')
  const played = game.move({ from: 'g1', to: 'h1' })
  assert.equal(played.san, 'O-O')
  assert.equal(game.get('g1')?.type, 'k')
  assert.equal(game.get('f1')?.type, 'r')
  assert.equal(game.get('h1'), null)
  game.undo()
  const again = game.move('O-O')
  assert.equal(again.san, 'O-O')
  assert.match(game.engineFen(), / H/i)
})

test('queenside Chess 960 castling ends on c1 and d1', () => {
  const game = new Chess960Game('4k3/8/8/8/8/8/8/R3K3 w Q - 0 1')
  const played = game.move('O-O-O')
  assert.equal(played.san, 'O-O-O')
  assert.equal(game.get('c1')?.type, 'k')
  assert.equal(game.get('d1')?.type, 'r')
})

test('Brain and Hand only announces a piece type that has a legal move', () => {
  const game = new Chess960Game(chess960Fen(518))
  const types = legalPieceTypes(game)
  assert.deepEqual(types, ['p', 'n'])
  const announced = pickAnnouncedType(game, 'e2e4')
  assert.equal(announced, 'p')
  assert.ok(squaresForPieceType(game, 'n').includes('g1'))
})
