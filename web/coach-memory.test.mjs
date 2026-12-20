const store = new Map()
globalThis.localStorage = {
  getItem(key) {
    return store.has(key) ? store.get(key) : null
  },
  setItem(key, value) {
    store.set(String(key), String(value))
  },
  removeItem(key) {
    store.delete(key)
  },
  key(index) {
    return [...store.keys()][index] ?? null
  },
  get length() {
    return store.size
  },
}

const schema = JSON.parse(await (await import('node:fs/promises')).readFile(new URL('./curriculum/coach-memory-schema.json', import.meta.url), 'utf8'))
const {
  beginAnonymous,
  beginCoachExercise,
  coachRemediationTarget,
  confirmCoachChecks,
  installCoachMemorySchema,
  recordCoachAttempt,
  resolutionReached,
  resolutionThreshold,
  validateCoachSchema,
} = await import('./profile-store.js')
const { ELO_THRESHOLD } = await import('./elo-layer.js')

if (!validateCoachSchema(schema)) throw new Error('canonical schema must validate')
if (installCoachMemorySchema(schema).resolutionThreshold !== 5) throw new Error('schema threshold must stay 5.0')
if (installCoachMemorySchema({ id: 'broken' }).rules['regula.patratului'].themeId !== 'square') {
  throw new Error('invalid schema must fall back to the square rule')
}
if (resolutionThreshold() !== 5) throw new Error('resolution threshold must be 5.0')
if (resolutionReached(4.9) || !resolutionReached(5) || !resolutionReached(5.0) || !resolutionReached(null, true)) {
  throw new Error('diagram resolution must require 5.0 pawns or mate')
}
if (ELO_THRESHOLD !== 75) throw new Error('elo gate must stay at 75')

beginAnonymous()

const square = beginCoachExercise({ id: 'cx-107', code: 'CX-107', themeId: 'square', asStudent: true })
if (!square || square.checks.map((item) => item.id).join() !== 'side-to-move,double-step,side-length') {
  throw new Error('square rule must expose the three pre-move checks')
}
const missed = confirmCoachChecks({ id: 'cx-107', themeId: 'square', asStudent: true }, ['side-to-move'])
if (missed.ready || !missed.missed.includes('double-step')) throw new Error('square pre-move check must stay incomplete')
confirmCoachChecks({ id: 'cx-107', themeId: 'square', asStudent: true }, ['side-to-move', 'double-step', 'side-length'])

const low = recordCoachAttempt({
  id: 'cx-107',
  themeId: 'square',
  playedMove: 'Kh7',
  evaluationPawns: 3.2,
  asStudent: true,
})
if (low.solved || low.next.reason !== 'below-diagram-solved') throw new Error('3.2 must stay below the 5.0 resolution threshold')

confirmCoachChecks({ id: 'cx-107', themeId: 'square', asStudent: true }, ['side-to-move', 'double-step', 'side-length'])
const highMiss = recordCoachAttempt({
  id: 'cx-107',
  themeId: 'square',
  playedMove: 'Kg7',
  evaluationPawns: 5.4,
  confirmedChecks: ['side-to-move'],
  asStudent: true,
})
if (highMiss.solved || highMiss.next.reason !== 'pre-move-check-missed') {
  throw new Error('a missed square check must stay even when evaluation is at least 5.0')
}

for (let n = 0; n < 2; n += 1) {
  confirmCoachChecks({ id: 'cx-107', themeId: 'square', asStudent: true }, ['side-to-move', 'double-step', 'side-length'])
  recordCoachAttempt({ id: 'cx-107', themeId: 'square', playedMove: 'Kh7', evaluationPawns: 2.1, asStudent: true })
}
confirmCoachChecks({ id: 'cx-107', themeId: 'square', asStudent: true }, ['side-to-move', 'double-step', 'side-length'])
const squareRemediate = recordCoachAttempt({
  id: 'cx-107',
  themeId: 'square',
  playedMove: 'Kh7',
  evaluationPawns: 1.4,
  asStudent: true,
})
if (squareRemediate.failCount < 3 || squareRemediate.next.action !== 'remediate' || !squareRemediate.remediation.needed) {
  throw new Error('three square failures below 5.0 must trigger remediation')
}
if (coachRemediationTarget({ id: 'cx-109', themeId: 'square' }) !== 'cx-108') {
  throw new Error('cx-109 remediation must return to cx-108')
}

const shoulder = beginCoachExercise({ id: 'cx-112', code: 'CX-112', themeId: 'shoulder', asStudent: true })
if (!shoulder || shoulder.rule.themeId !== 'shoulder') throw new Error('shoulder rule must bind CX-112')
if (shoulder.checks.map((item) => item.id).join() !== 'side-to-move,key-squares-denied,king-approach-to-target-pawn') {
  throw new Error('shoulder rule must expose the three shouldering checks')
}
if (!shoulder.rule.shouldering?.denyKeySquares || !shoulder.rule.shouldering?.approachTargetPawn) {
  throw new Error('shoulder rule must keep the shouldering plan')
}
for (let n = 0; n < 3; n += 1) {
  confirmCoachChecks({ id: 'cx-112', themeId: 'shoulder', asStudent: true }, [
    'side-to-move',
    'key-squares-denied',
    'king-approach-to-target-pawn',
  ])
  var shoulderFail = recordCoachAttempt({
    id: 'cx-112',
    themeId: 'shoulder',
    playedMove: 'Ke5',
    evaluationPawns: 0.4,
    asStudent: true,
  })
}
if (shoulderFail.next.action !== 'remediate' || coachRemediationTarget({ id: 'cx-112', themeId: 'shoulder' }) !== 'cx-112') {
  throw new Error('three shoulder failures must remediate CX-112')
}
confirmCoachChecks({ id: 'cx-112', themeId: 'shoulder', asStudent: true }, [
  'side-to-move',
  'key-squares-denied',
  'king-approach-to-target-pawn',
])
const shoulderSolved = recordCoachAttempt({
  id: 'cx-112',
  themeId: 'shoulder',
  playedMove: 'Ke6',
  evaluationPawns: 5.0,
  asStudent: true,
})
if (!shoulderSolved.solved || shoulderSolved.threshold !== 5) throw new Error('CX-112 must resolve at 5.0 when checks are confirmed')

console.log('coach-memory ok 5.0 square shoulder')
