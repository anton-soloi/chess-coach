import { eloAccess, evaluateEloLayers } from './elo-layer.js'

const fenA = '6k1/p4ppp/8/8/8/8/8/3RK3 b - - 0 1'
const fenALater = '6k1/p4ppp/8/8/8/8/8/3RK3 b - - 7 24'
const fenB = '6k1/1q3ppp/8/8/8/8/Q7/6K1 b - - 0 1'
const fenC = '4k3/8/8/8/8/8/8/4K3 w - - 0 1'

function tactics(basesPassed) {
  return [{
    id: 'tactics',
    rings: [
      { index: 0, passed: basesPassed, nodes: [{ id: 'back-rank' }, { id: 'fork' }] },
      { index: 1, passed: false, nodes: [{ id: 'deflection' }] },
    ],
  }]
}

function layer(elo, band) {
  return elo.layers.find((entry) => entry.band === band)
}

const lichess = [
  { id: 'lichess-br-e', fen: fenA, band: '1000-1099', theme: 'back-rank', rating: 1040, allThemes: ['backRankMate', 'fork', 'mate'] },
  { id: 'br-e', fen: fenA, band: '1000-1099', theme: 'back-rank', rating: 1040, source: 'lichess' },
  { id: 'lichess-same', fen: fenALater, band: '1400-1499', theme: 'fork', rating: 1420, source: 'lichess' },
  { id: 'lichess-defl', fen: fenB, band: '1000-1099', theme: 'deflection', rating: 1050, allThemes: ['deflection', 'short'] },
  { id: 'lichess-high', fen: fenC, band: '1200-1299', theme: 'back-rank', rating: 1210 },
]
const originalOrder = lichess.map((item) => item.id)

const train = [
  { id: 'cx-010', code: 'CX-010', fen: fenB, authored: true, themeId: 'deflection' },
  { id: 'cx-011', code: 'CX-011', fen: '8/8/8/8/8/8/7k/7K w - - 0 1', authored: true, themeId: 'fork' },
  { id: 'cx-band', code: 'CX-BAND', fen: '8/8/8/8/8/8/6k1/6K1 w - - 0 1', authored: true, themeId: 'fork', band: '1300-1399' },
  { id: 'px-1', fen: fenC, themeId: 'back-rank' },
  { id: 'back-rank-1', code: 'M.BR1', fen: fenA, themeId: 'back-rank' },
  {
    id: 'mate',
    children: [
      { id: 'cx-nested', code: 'CX-NESTED', fen: '8/8/8/4k3/8/8/8/4K3 w - - 0 1', authored: true, themeId: 'back-rank' },
    ],
  },
]

const elo = evaluateEloLayers({
  train,
  lichess,
  solved: ['CX-010', 'lichess-br-e', 'lichess-high'],
  domains: tactics(false),
})

if (originalOrder.join() !== lichess.map((item) => item.id).join()) throw new Error('input list was reordered')
if (layer(elo, '1000-1099').denominator !== 2) throw new Error('same diagram and same id must count once')
if (layer(elo, '1000-1099').numerator !== 2) throw new Error('cx code should cover the shared deflection diagram once')
if (layer(elo, '1100-1199').empty !== true || layer(elo, '1100-1199').percent !== null) throw new Error('empty layer must be skipped')
if (layer(elo, '1200-1299').eloReady !== true) throw new Error('an empty layer must not block the next one when the previous non-empty layer passed')
if (layer(elo, '1200-1299').previousBand !== '1000-1099') throw new Error('previous layer should skip the empty band')
if (layer(elo, '1400-1499').denominator !== 0) throw new Error('a higher copy of the same diagram must not open a new slot')
if (elo.unassigned.map((item) => item.id).sort().join() !== 'cx-010,cx-011,cx-nested') throw new Error('only cx without a band are unassigned')
if (elo.unassigned.some((item) => item.id === 'cx-band' || item.id === 'px-1')) throw new Error('banded cx and px leaked into unassigned')
if (layer(elo, '1300-1399').denominator !== 1) throw new Error('an explicit band on cx is its own diagram')

const shared = elo.slots.find((slot) => slot.themeId === 'deflection')
if (!shared.cover.includes('cx-010') || !shared.cover.includes('CX-010') || !shared.cover.includes('lichess-defl')) {
  throw new Error('either id must be able to cover the shared position')
}
if (elo.slots.filter((slot) => slot.fen.startsWith('6k1/p4ppp')).length !== 1) throw new Error('clock must not split one diagram')
if (elo.layers.some((entry) => entry.empty && entry.percent !== null)) throw new Error('empty layers keep percent null')
const highSlot = elo.slots.find((slot) => slot.band === '1200-1299')
if (!highSlot || highSlot.cover.includes('px-1')) throw new Error('px must stay out of the layer')

const sharedOnce = evaluateEloLayers({
  lichess: [{ id: 'lichess-defl', fen: fenB, band: '1000-1099', theme: 'deflection' }],
  train: [{ id: 'cx-010', code: 'CX-010', fen: fenB, authored: true, themeId: 'deflection' }],
  solved: ['cx-010', 'lichess-defl', 'CX-010'],
})
if (layer(sharedOnce, '1000-1099').denominator !== 1 || layer(sharedOnce, '1000-1099').numerator !== 1) {
  throw new Error('one shared fen stays one diagram even when every id is solved')
}
const viaHigher = evaluateEloLayers({
  lichess: [
    { id: 'lichess-br-e', fen: fenA, band: '1000-1099', theme: 'back-rank' },
    { id: 'lichess-same', fen: fenALater, band: '1400-1499', theme: 'fork' },
  ],
  solved: ['lichess-same'],
})
if (layer(viaHigher, '1000-1099').numerator !== 1 || layer(viaHigher, '1400-1499').denominator !== 0) {
  throw new Error('a higher copy only covers the lower slot')
}

const backRank = { id: 'lichess-br-e', fen: fenA, band: '1000-1099', theme: 'back-rank', source: 'lichess', external: true }
const deflection = { id: 'lichess-defl', fen: fenB, band: '1000-1099', theme: 'deflection', source: 'lichess', external: true }
const higherCopy = { id: 'lichess-same', fen: fenALater, band: '1400-1499', theme: 'fork', source: 'lichess', external: true }
const cx = { id: 'cx-011', code: 'CX-011', authored: true, themeId: 'fork' }
if (!eloAccess(elo, backRank).open) throw new Error('first layer on the inner ring stays open')
if (eloAccess(elo, deflection).reason !== 'circles') throw new Error('inner circle must block a theme on the next ring')
if (eloAccess(elo, higherCopy).reason !== 'duplicate') throw new Error('the lower layer keeps the diagram')
if (!eloAccess(elo, cx).open || !eloAccess(elo, cx).unassigned) throw new Error('unassigned cx stays outside the layers')
if (!eloAccess(elo, deflection, { teacher: true }).open) throw new Error('teacher bypasses the gate')

function fenAt(n) {
  const ranks = ['8', '8', '8', '8', '8', '8', '8', '8']
  const place = (rank, file, piece) => {
    const chars = ['1', '1', '1', '1', '1', '1', '1', '1']
    chars[file] = piece
    ranks[rank] = chars.join('')
  }
  place(0, n % 8, 'P')
  place(1, Math.floor(n / 8) % 8, 'p')
  place(2, Math.floor(n / 64) % 8, 'N')
  return `${ranks.join('/')} w - - 0 1`
}

const low = []
for (let index = 0; index < 10; index += 1) {
  low.push({
    id: `lichess-low-${index}`,
    fen: fenAt(index),
    band: '1000-1099',
    theme: 'back-rank',
    rating: 1000 + index,
  })
}
const solvedLow = low.slice(0, 7).map((item) => item.id)
const blocked = evaluateEloLayers({
  lichess: [
    ...low,
    { id: 'lichess-next', fen: '8/8/8/8/4k3/8/8/4K3 w - - 0 1', band: '1200-1299', theme: 'back-rank', rating: 1210 },
  ],
  solved: solvedLow,
  domains: tactics(true),
})
if (layer(blocked, '1000-1099').percent !== 70 || layer(blocked, '1000-1099').passed) throw new Error('7/10 must stay under 75')
if (layer(blocked, '1200-1299').eloReady) throw new Error('a layer under 75 must keep the next one closed')
const nextAccess = eloAccess(blocked, {
  id: 'lichess-next',
  fen: '8/8/8/8/4k3/8/8/4K3 w - - 0 1',
  band: '1200-1299',
  theme: 'back-rank',
  source: 'lichess',
})
if (nextAccess.reason !== 'elo' || nextAccess.previousBand !== '1000-1099' || nextAccess.previousPercent !== 70) {
  throw new Error('the missing condition should be the previous layer')
}

const eight = evaluateEloLayers({
  lichess: low.slice(0, 4).map((item, index) => ({ ...item, id: `lichess-q-${index}` })),
  solved: ['lichess-q-0', 'lichess-q-1', 'lichess-q-2'],
  domains: tactics(true),
})
if (layer(eight, '1000-1099').percent !== 75 || !layer(eight, '1000-1099').passed) throw new Error('3/4 rounds to the threshold and passes')

const half = []
for (let index = 0; index < 200; index += 1) {
  half.push({
    id: `lichess-h-${index}`,
    fen: fenAt(index + 20),
    band: '1000-1099',
    theme: 'fork',
    rating: 1000,
  })
}
const rounded = evaluateEloLayers({
  lichess: half,
  solved: half.slice(0, 149).map((item) => item.id),
  domains: tactics(false),
})
if (layer(rounded, '1000-1099').percent !== 75) throw new Error('149/200 must round to 75')

const both = evaluateEloLayers({
  lichess: [
    { id: 'lichess-base', fen: fenA, band: '1000-1099', theme: 'back-rank', rating: 1010 },
    { id: 'lichess-outer', fen: fenB, band: '1200-1299', theme: 'deflection', rating: 1210 },
  ],
  solved: [],
  domains: tactics(false),
})
const bothAccess = eloAccess(both, {
  id: 'lichess-outer',
  fen: fenB,
  band: '1200-1299',
  theme: 'deflection',
  source: 'lichess',
})
if (bothAccess.reason !== 'both') throw new Error('both the previous layer and the inner circles are missing')

console.log('elo-layer ok')
