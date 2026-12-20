// Profiluri izolate în localStorage. Fără rețea.
// La încărcare sesiunea rămâne goală: nimic nu se activează singur.
// Progresul stă pe profil. Diagramele și exercițiile editate de profesor
// sunt comune, ca elevul să vadă aceeași poziție.
// Cheile vechi de progres sunt redirecționate către chesscoach.data.<id>.*

import { lang } from './i18n.js'

const PROFILES_KEY = 'chesscoach.profiles'
const ACTIVE_KEY = 'chesscoach.activeProfileId'
const LEGACY_PROFILE = 'chesscoach.profile'
const ANON = 'anonymous'

const SCOPED = {
  'chesscoach.trainSolved': 'trainSolved',
  'chesscoach.levelProgress': 'levelProgress',
  'chesscoach.competencies': 'competencies',
  'chesscoach.piecePath': 'piecePath',
}

const SHARED_FLAG = 'chesscoach.sharedCurriculum'
const CONTENT_KEYS = [
  { storage: 'chesscoach.trainDrills', field: 'trainDrills' },
  { storage: 'chesscoach.practice.exercises', field: 'practiceExercises' },
]

const DATA_FIELDS = [...Object.values(SCOPED), 'coachMemory']

const raw = {
  getItem: localStorage.getItem.bind(localStorage),
  setItem: localStorage.setItem.bind(localStorage),
  removeItem: localStorage.removeItem.bind(localStorage),
  key: localStorage.key.bind(localStorage),
}

let sessionKind = ''
const listeners = new Set()

const REMIND = {
  ro: {
    'back-rank': 'Înainte să muți, verifică ultima linie: regele nu trebuie să rămână blocat de propriile piese.',
    fork: 'Înainte să muți, caută furculița: o piesă care atacă două ținte deodată.',
    discovery: 'Înainte să muți, caută șahul prin descoperire: piesa din față pleacă, cea din spate lovește.',
    overload: 'Înainte să muți, vezi dacă o piesă are două sarcini și nu le poate ține pe amândouă.',
    deflection: 'Înainte să muți, caută deflecția: o piesă atrasă de lângă câmpul pe care îl păzește.',
    generic: 'Înainte să muți, verifică iar tiparul: {theme}.',
  },
  en: {
    'back-rank': 'Before you move, check the back rank: the king must not stay boxed in by its own pieces.',
    fork: 'Before you move, look for the fork: one piece attacking two targets at once.',
    discovery: 'Before you move, look for the discovered check: the front piece steps away and the one behind strikes.',
    overload: 'Before you move, see whether one piece has two jobs and cannot keep both.',
    deflection: 'Before you move, look for the deflection: a piece pulled away from the square it guards.',
    generic: 'Before you move, check this pattern again: {theme}.',
  },
  fr: {
    'back-rank': 'Avant de jouer, vérifie la dernière rangée : le roi ne doit pas rester bloqué par ses propres pièces.',
    fork: 'Avant de jouer, cherche la fourchette : une pièce qui attaque deux cibles à la fois.',
    discovery: 'Avant de jouer, cherche l’échec à la découverte : la pièce devant s’écarte et celle derrière frappe.',
    overload: 'Avant de jouer, vois si une pièce a deux tâches et ne peut pas les tenir toutes les deux.',
    deflection: 'Avant de jouer, cherche la déviation : une pièce attirée loin de la case qu’elle protège.',
    generic: 'Avant de jouer, vérifie encore ce schéma : {theme}.',
  },
}

function scopeId() {
  if (!sessionKind || sessionKind === ANON) return ANON
  return sessionKind
}

function mapKey(key) {
  const name = String(key)
  const suffix = SCOPED[name]
  if (!suffix) return name
  return dataKey(scopeId(), suffix)
}

function dataKey(id, field) {
  return `chesscoach.data.${id}.${field}`
}

function installStorage() {
  localStorage.getItem = (key) => raw.getItem(mapKey(key))
  localStorage.setItem = (key, value) => raw.setItem(mapKey(key), String(value))
  localStorage.removeItem = (key) => raw.removeItem(mapKey(key))
}

function parseJson(text, fallback) {
  try {
    return JSON.parse(text)
  } catch {
    return fallback
  }
}

function cleanProfile(data) {
  if (!data || typeof data !== 'object') return null
  const name = String(data.name || '').trim()
  const id = String(data.id || '').trim()
  if (!name || !id) return null
  const age = data.age == null || data.age === '' ? '' : String(data.age)
  return {
    id,
    name,
    role: data.role === 'teacher' ? 'teacher' : 'child',
    age,
    gender: data.gender === 'boy' || data.gender === 'girl' ? data.gender : '',
    createdAt: Number(data.createdAt) || Date.now(),
    lastActiveAt: Number(data.lastActiveAt) || 0,
  }
}

function readProfiles() {
  const data = parseJson(raw.getItem(PROFILES_KEY) || '[]', [])
  return Array.isArray(data) ? data.map(cleanProfile).filter(Boolean) : []
}

function writeProfiles(list) {
  raw.setItem(PROFILES_KEY, JSON.stringify(list))
}

function newId() {
  const stamp = Date.now().toString(36)
  const salt = Math.random().toString(36).slice(2, 8)
  return `p${stamp}${salt}`
}

function legacyProfile() {
  const data = parseJson(raw.getItem(LEGACY_PROFILE) || 'null', null)
  if (!data || typeof data !== 'object') return null
  const name = String(data.name || '').trim()
  if (!name) return null
  return {
    name,
    role: data.role === 'teacher' ? 'teacher' : 'child',
    age: data.age == null || data.age === '' ? '' : String(data.age),
    gender: data.gender === 'boy' || data.gender === 'girl' ? data.gender : '',
  }
}

function migrateLegacy() {
  if (raw.getItem(PROFILES_KEY) != null) return
  const legacy = legacyProfile()
  const carried = {}
  for (const [key, field] of Object.entries(SCOPED)) {
    const value = raw.getItem(key)
    if (value != null) carried[field] = value
  }
  if (!legacy && !Object.keys(carried).length) {
    writeProfiles([])
    return
  }
  const now = Date.now()
  const profile = {
    id: newId(),
    name: legacy?.name || 'Profil salvat',
    role: legacy?.role || 'child',
    age: legacy?.age || '',
    gender: legacy?.gender || '',
    createdAt: now,
    lastActiveAt: 0,
  }
  writeProfiles([profile])
  for (const [field, value] of Object.entries(carried)) raw.setItem(dataKey(profile.id, field), value)
  for (const key of Object.keys(SCOPED)) raw.removeItem(key)
  raw.removeItem(LEGACY_PROFILE)
}

function bootSession() {
  sessionKind = ''
  raw.setItem(ACTIVE_KEY, 'null')
}

function emit() {
  for (const fn of listeners) fn(sessionKind)
}

const SCHEMA_URL = 'curriculum/coach-memory-schema.json'
const FALLBACK_THRESHOLD = 5.0
const RULE_IDS = ['regula.patratului', 'regula.blocarii']

const FALLBACK_SCHEMA = {
  id: 'coach-memory',
  version: 1,
  resolutionThreshold: FALLBACK_THRESHOLD,
  thresholds: { resolutionThreshold: FALLBACK_THRESHOLD },
  rules: {
    'regula.patratului': {
      ruleId: 'regula.patratului',
      status: 'active',
      themeId: 'square',
      sectionId: 'cx-098',
      checks: [
        { id: 'side-to-move', label: 'Cine este la mutare' },
        { id: 'double-step', label: 'Pionul de pe linia de start poate avansa două câmpuri' },
        { id: 'side-length', label: 'Pioni sau piese care modifică latura pătratului' },
      ],
      preMoveCheck: {
        required: true,
        checks: ['side-to-move', 'double-step', 'side-length'],
        onMiss: 'stay',
        reason: 'pre-move-check-missed',
      },
      catalog: [
        { id: 'cx-107', code: 'CX-107', themeId: 'square' },
        { id: 'cx-108', code: 'CX-108', themeId: 'square' },
        { id: 'cx-109', code: 'CX-109', themeId: 'square' },
      ],
      selection: { order: ['cx-107', 'cx-108', 'cx-109'] },
      remediation: { 'cx-109': ['cx-108', 'cx-107'], 'cx-108': ['cx-108'], 'cx-107': ['cx-107'] },
    },
    'regula.blocarii': {
      ruleId: 'regula.blocarii',
      status: 'draft',
      themeId: 'shoulder',
      sectionId: 'cx-112',
      shouldering: {
        denyKeySquares: 'Îndepărtează regele advers de pe câmpurile cheie.',
        approachTargetPawn: 'Apropie propriul rege de pionul țintă pentru captură.',
        targetPawn: 'a7',
      },
      checks: [
        { id: 'side-to-move', label: 'Cine este la mutare' },
        { id: 'key-squares-denied', label: 'Câmpurile cheie sunt refuzate regelui advers' },
        { id: 'king-approach-to-target-pawn', label: 'Regele propriu se apropie de pionul țintă pentru captură' },
      ],
      preMoveCheck: {
        required: true,
        checks: ['side-to-move', 'key-squares-denied', 'king-approach-to-target-pawn'],
        onMiss: 'stay',
        reason: 'pre-move-check-missed',
      },
      catalog: [{ id: 'cx-112', code: 'CX-112', themeId: 'shoulder' }],
      selection: { order: ['cx-112'] },
      remediation: { 'cx-112': ['cx-112'] },
    },
  },
}

let coachSchema = FALLBACK_SCHEMA

function checkIds(rule) {
  const fromChecks = Array.isArray(rule?.checks)
    ? rule.checks.map((item) => (typeof item === 'string' ? item : item?.id)).filter(Boolean)
    : []
  if (fromChecks.length) return fromChecks
  return Array.isArray(rule?.preMoveCheck?.checks) ? rule.preMoveCheck.checks.filter(Boolean) : []
}

function schemaThreshold(data) {
  const value = Number(data?.resolutionThreshold ?? data?.thresholds?.resolutionThreshold ?? data?.thresholds?.diagramSolved?.value)
  return Number.isFinite(value) ? value : NaN
}

export function validateCoachSchema(data) {
  if (!data || typeof data !== 'object' || data.id !== 'coach-memory') return null
  if (schemaThreshold(data) !== FALLBACK_THRESHOLD) return null
  const square = data.rules?.['regula.patratului']
  const shoulder = data.rules?.['regula.blocarii']
  if (!square || square.themeId !== 'square' || !shoulder || shoulder.themeId !== 'shoulder') return null
  if (checkIds(square).join() !== 'side-to-move,double-step,side-length') return null
  if (checkIds(shoulder).join() !== 'side-to-move,key-squares-denied,king-approach-to-target-pawn') return null
  if (!shoulder.shouldering || typeof shoulder.shouldering !== 'object') return null
  return data
}

export function installCoachMemorySchema(data) {
  coachSchema = validateCoachSchema(data) || FALLBACK_SCHEMA
  return coachSchema
}

export function coachMemorySchema() {
  return coachSchema
}

export function resolutionThreshold() {
  const value = schemaThreshold(coachSchema)
  return Number.isFinite(value) ? value : FALLBACK_THRESHOLD
}

export async function loadCoachMemorySchema() {
  try {
    const response = await fetch(SCHEMA_URL)
    if (!response.ok) throw new Error('missing-schema')
    return installCoachMemorySchema(await response.json())
  } catch {
    coachSchema = FALLBACK_SCHEMA
    return coachSchema
  }
}

export function resolutionReached(evaluationPawns, mate = false) {
  if (mate) return true
  const value = Number(evaluationPawns)
  return Number.isFinite(value) && value >= resolutionThreshold()
}

function exerciseKey(value) {
  return String(value || '').trim().toLowerCase()
}

export function coachRuleForTheme(themeId) {
  const theme = String(themeId || '').trim()
  if (!theme) return null
  for (const ruleId of RULE_IDS) {
    const rule = coachSchema.rules?.[ruleId]
    if (rule?.themeId === theme) return rule
  }
  return null
}

export function coachRuleForExercise(item) {
  const ids = [item?.id, item?.code, item?.exerciseId, item].map(exerciseKey).filter(Boolean)
  for (const ruleId of RULE_IDS) {
    const rule = coachSchema.rules?.[ruleId]
    const catalog = Array.isArray(rule?.catalog) ? rule.catalog : []
    if (catalog.some((entry) => ids.includes(exerciseKey(entry.id)) || ids.includes(exerciseKey(entry.code)))) return rule
  }
  return coachRuleForTheme(item?.themeId)
}

function emptyRuleState(rule) {
  return {
    ruleId: rule.ruleId,
    themeId: rule.themeId,
    sectionId: rule.sectionId || '',
    exercises: {},
    diagnosis: { status: 'unseen', seen: 0, solved: 0, misses: 0, weakChecks: [], lastExerciseId: '' },
    next: { action: 'stay', exerciseId: rule.selection?.order?.[0] || '', reason: rule.status === 'draft' ? 'rule-draft' : '' },
  }
}

function emptyExerciseState() {
  return {
    status: 'unseen',
    hintsUsed: 0,
    failCount: 0,
    attempts: [],
    confirmedChecks: [],
    remediation: { needed: false, fromExerciseId: '' },
    solved: false,
  }
}

function emptyMemory() {
  return { weakThemes: {}, recentMistakes: [], version: 1, updatedAt: 0, session: null, rules: {} }
}

function readMemory() {
  const data = parseJson(raw.getItem(dataKey(scopeId(), 'coachMemory')) || 'null', null)
  if (!data || typeof data !== 'object') return emptyMemory()
  const weakThemes = data.weakThemes && typeof data.weakThemes === 'object' ? data.weakThemes : {}
  const recentMistakes = Array.isArray(data.recentMistakes) ? data.recentMistakes : []
  const rules = data.rules && typeof data.rules === 'object' && !Array.isArray(data.rules) ? data.rules : {}
  const session = data.session && typeof data.session === 'object' ? data.session : null
  return {
    weakThemes,
    recentMistakes,
    version: 1,
    updatedAt: Number(data.updatedAt) || 0,
    session,
    rules,
  }
}

function writeMemory(memory) {
  raw.setItem(dataKey(scopeId(), 'coachMemory'), JSON.stringify(memory))
}

function readBucket(id) {
  const bucket = {}
  for (const field of DATA_FIELDS) {
    const value = raw.getItem(dataKey(id, field))
    if (value == null) continue
    bucket[field] = parseJson(value, value)
  }
  return bucket
}

function writeBucket(id, bucket) {
  if (!bucket || typeof bucket !== 'object') return
  for (const field of DATA_FIELDS) {
    if (!Object.prototype.hasOwnProperty.call(bucket, field)) continue
    const value = bucket[field]
    if (value == null) raw.removeItem(dataKey(id, field))
    else raw.setItem(dataKey(id, field), JSON.stringify(value))
  }
}

function removeBucket(id) {
  const prefix = `chesscoach.data.${id}.`
  const keys = []
  for (let index = 0; index < localStorage.length; index += 1) {
    const key = raw.key(index)
    if (key && key.startsWith(prefix)) keys.push(key)
  }
  for (const key of keys) raw.removeItem(key)
}

function readObject(value) {
  const data = typeof value === 'string' ? parseJson(value, null) : value
  if (!data || typeof data !== 'object' || Array.isArray(data)) return null
  return data
}

function mergeContent(base, extra) {
  const incoming = readObject(extra)
  if (!incoming) return { ...(base || {}) }
  return { ...(base || {}), ...incoming }
}

function foldedContent(profiles, sourceFor) {
  const stores = {}
  for (const item of CONTENT_KEYS) {
    let merged = readObject(raw.getItem(item.storage)) || {}
    merged = mergeContent(merged, raw.getItem(dataKey(ANON, item.field)))
    for (const profile of profiles) {
      if (profile.role === 'teacher') continue
      merged = mergeContent(merged, sourceFor(profile, item.field))
    }
    for (const profile of profiles) {
      if (profile.role !== 'teacher') continue
      merged = mergeContent(merged, sourceFor(profile, item.field))
    }
    stores[item.field] = merged
  }
  return stores
}

function writeContent(stores) {
  for (const item of CONTENT_KEYS) {
    const merged = stores[item.field]
    if (!merged || !Object.keys(merged).length) continue
    raw.setItem(item.storage, JSON.stringify(merged))
  }
}

function shareCurriculumContent() {
  if (raw.getItem(SHARED_FLAG) === '1') return
  const profiles = readProfiles()
  writeContent(foldedContent(profiles, (profile, field) => raw.getItem(dataKey(profile.id, field))))
  raw.setItem(SHARED_FLAG, '1')
}

installStorage()
migrateLegacy()
shareCurriculumContent()
bootSession()

export function listProfiles() {
  return readProfiles()
}

export function profileSession() {
  return sessionKind
}

export function sessionProfile() {
  if (!sessionKind || sessionKind === ANON) return null
  return readProfiles().find((item) => item.id === sessionKind) || null
}

export function onProfileChange(fn) {
  listeners.add(fn)
  return () => listeners.delete(fn)
}

export function activateProfile(id) {
  const profile = readProfiles().find((item) => item.id === id)
  if (!profile) return null
  const now = Date.now()
  const next = readProfiles().map((item) => (item.id === id ? { ...item, lastActiveAt: now } : item))
  writeProfiles(next)
  sessionKind = id
  raw.setItem(ACTIVE_KEY, JSON.stringify(id))
  emit()
  return next.find((item) => item.id === id) || null
}

export function beginAnonymous() {
  sessionKind = ANON
  raw.setItem(ACTIVE_KEY, JSON.stringify(ANON))
  emit()
}

export function clearSession() {
  bootSession()
  emit()
}

export function createProfile(fields) {
  const name = String(fields?.name || '').trim()
  if (!name) return null
  const now = Date.now()
  const profile = {
    id: newId(),
    name,
    role: fields.role === 'teacher' ? 'teacher' : 'child',
    age: fields.age == null || fields.age === '' ? '' : String(fields.age),
    gender: fields.gender === 'boy' || fields.gender === 'girl' ? fields.gender : '',
    createdAt: now,
    lastActiveAt: now,
  }
  writeProfiles([...readProfiles(), profile])
  sessionKind = profile.id
  raw.setItem(ACTIVE_KEY, JSON.stringify(profile.id))
  emit()
  return profile
}

export function deleteProfile(id) {
  const list = readProfiles()
  if (!list.some((item) => item.id === id)) return false
  writeProfiles(list.filter((item) => item.id !== id))
  removeBucket(id)
  if (sessionKind === id) bootSession()
  emit()
  return true
}

function sharedContent() {
  const content = {}
  for (const item of CONTENT_KEYS) {
    const data = readObject(raw.getItem(item.storage))
    if (data) content[item.field] = data
  }
  return content
}

export function exportProfiles() {
  const profiles = readProfiles()
  const data = {}
  for (const profile of profiles) data[profile.id] = readBucket(profile.id)
  return JSON.stringify({
    kind: 'chesscoach-profiles',
    version: 1,
    exportedAt: new Date().toISOString(),
    profiles,
    data,
    content: sharedContent(),
  }, null, 2)
}

export function importProfiles(text) {
  const data = parseJson(text, null)
  if (!data || data.kind !== 'chesscoach-profiles' || !Array.isArray(data.profiles)) {
    throw new Error('bad-file')
  }
  const current = readProfiles()
  const byId = new Map(current.map((item) => [item.id, item]))
  let count = 0
  for (const rawProfile of data.profiles) {
    const profile = cleanProfile(rawProfile)
    if (!profile) continue
    byId.set(profile.id, profile)
    writeBucket(profile.id, data.data?.[profile.id])
    count += 1
  }
  writeProfiles([...byId.values()])
  const imported = data.profiles.map(cleanProfile).filter(Boolean)
  const stores = foldedContent(imported, (profile, field) => data.data?.[profile.id]?.[field])
  for (const item of CONTENT_KEYS) {
    stores[item.field] = mergeContent(stores[item.field], data.content?.[item.field])
  }
  writeContent(stores)
  raw.setItem(SHARED_FLAG, '1')
  emit()
  return count
}

export function recordMistake(entry) {
  if (sessionProfile()?.role === 'teacher') return readMemory()
  const theme = String(entry?.theme || 'general').trim() || 'general'
  const memory = readMemory()
  const previous = memory.weakThemes[theme] && typeof memory.weakThemes[theme] === 'object'
    ? memory.weakThemes[theme]
    : { theme, mistakesCount: 0, lastSeen: 0, failedExerciseIds: [] }
  const failed = Array.isArray(previous.failedExerciseIds) ? previous.failedExerciseIds.filter((id) => typeof id === 'string') : []
  const exerciseId = String(entry?.exerciseId || '').trim()
  if (exerciseId && !failed.includes(exerciseId)) failed.push(exerciseId)
  memory.weakThemes[theme] = {
    theme,
    label: String(entry?.label || previous.label || theme),
    mistakesCount: Number(previous.mistakesCount) + 1 || 1,
    lastSeen: Date.now(),
    failedExerciseIds: failed.slice(-12),
  }
  const mistake = {
    exerciseId,
    playedMove: String(entry?.playedMove || ''),
    bestMove: String(entry?.bestMove || ''),
    reasonTag: String(entry?.reasonTag || theme),
    hintsUsed: Number(entry?.hintsUsed) || 0,
    timestamp: Number(entry?.timestamp) || Date.now(),
  }
  memory.recentMistakes = [mistake, ...memory.recentMistakes].slice(0, 20)
  writeMemory(memory)
  return memory
}

export function themeReminder(themeId, label) {
  if (!themeId || themeId === 'general') return ''
  if (sessionProfile()?.role === 'teacher') return ''
  const row = readMemory().weakThemes[themeId]
  if (!row || Number(row.mistakesCount) < 2) return ''
  const pack = REMIND[lang()] || REMIND.ro
  if (pack[themeId]) return pack[themeId]
  const theme = String(row.label || label || themeId)
  return pack.generic.replaceAll('{theme}', theme)
}

export function weakThemes() {
  return Object.values(readMemory().weakThemes)
    .filter((row) => row && Number(row.mistakesCount) > 0)
    .sort((a, b) => Number(b.mistakesCount) - Number(a.mistakesCount) || Number(b.lastSeen) - Number(a.lastSeen))
}

function ruleState(memory, rule) {
  const current = memory.rules[rule.ruleId]
  if (current && typeof current === 'object') {
    current.exercises = current.exercises && typeof current.exercises === 'object' ? current.exercises : {}
    return current
  }
  const next = emptyRuleState(rule)
  memory.rules[rule.ruleId] = next
  return next
}

function exerciseState(ruleMemory, exerciseId) {
  const id = exerciseKey(exerciseId)
  const current = ruleMemory.exercises[id]
  if (current && typeof current === 'object') {
    current.attempts = Array.isArray(current.attempts) ? current.attempts : []
    current.confirmedChecks = Array.isArray(current.confirmedChecks) ? current.confirmedChecks : []
    current.failCount = Number(current.failCount) || 0
    current.remediation = current.remediation && typeof current.remediation === 'object'
      ? current.remediation
      : { needed: false, fromExerciseId: '' }
    return current
  }
  const next = emptyExerciseState()
  ruleMemory.exercises[id] = next
  return next
}

function catalogId(rule, item) {
  const ids = [item?.id, item?.code, item?.exerciseId, item].map(exerciseKey).filter(Boolean)
  const hit = (rule.catalog || []).find((entry) => ids.includes(exerciseKey(entry.id)) || ids.includes(exerciseKey(entry.code)))
  return hit?.id || ids[0] || ''
}

export function readCoachMemory() {
  return readMemory()
}

export function beginCoachExercise(item) {
  if (sessionProfile()?.role === 'teacher' && item?.asStudent !== true) return null
  const rule = coachRuleForExercise(item)
  if (!rule) return null
  const memory = readMemory()
  const state = ruleState(memory, rule)
  const exerciseId = catalogId(rule, item)
  const exercise = exerciseState(state, exerciseId)
  if (exercise.status === 'unseen') exercise.status = 'in-progress'
  exercise.confirmedChecks = []
  memory.session = {
    id: memory.session?.id || `ses-${Date.now().toString(36)}`,
    ruleId: rule.ruleId,
    exerciseId,
    phase: 'check-before-move',
    startedAt: Date.now(),
  }
  memory.updatedAt = Date.now()
  writeMemory(memory)
  return { rule, exerciseId, exercise, checks: rule.checks || [] }
}

export function confirmCoachChecks(item, confirmed) {
  if (sessionProfile()?.role === 'teacher' && item?.asStudent !== true) return null
  const rule = coachRuleForExercise(item)
  if (!rule) return null
  const memory = readMemory()
  const state = ruleState(memory, rule)
  const exerciseId = catalogId(rule, item)
  const exercise = exerciseState(state, exerciseId)
  const allowed = new Set(checkIds(rule))
  exercise.confirmedChecks = [...new Set((confirmed || []).map((id) => String(id || '').trim()).filter((id) => allowed.has(id)))]
  if (memory.session) memory.session.phase = 'attempt'
  memory.updatedAt = Date.now()
  writeMemory(memory)
  const missed = checkIds(rule).filter((id) => !exercise.confirmedChecks.includes(id))
  return { rule, exerciseId, confirmed: exercise.confirmedChecks, missed, ready: missed.length === 0 }
}

export function coachChecksReady(item) {
  const rule = coachRuleForExercise(item)
  if (!rule || rule.preMoveCheck?.required === false) return true
  const memory = readMemory()
  const exercise = memory.rules?.[rule.ruleId]?.exercises?.[catalogId(rule, item)]
  const confirmed = Array.isArray(exercise?.confirmedChecks) ? exercise.confirmedChecks : []
  return checkIds(rule).every((id) => confirmed.includes(id))
}

function solvedExercise(ruleMemory, exerciseId) {
  return Boolean(ruleMemory.exercises?.[exerciseId]?.solved)
}

function nextCoachAction(rule, ruleMemory, exerciseId, solved, missed) {
  if (!solved && missed.length) return { action: 'stay', exerciseId, reason: 'pre-move-check-missed' }
  if (!solved) {
    const fails = Number(ruleMemory.exercises?.[exerciseId]?.failCount) || 0
    if (fails >= 3) return { action: 'remediate', exerciseId, reason: 'attempts-exhausted' }
    return { action: 'stay', exerciseId, reason: 'below-diagram-solved' }
  }
  if (rule.ruleId === 'regula.patratului') {
    if (solvedExercise(ruleMemory, 'cx-107') && solvedExercise(ruleMemory, 'cx-108') && !solvedExercise(ruleMemory, 'cx-109')) {
      return { action: 'advance', exerciseId: 'cx-109', reason: 'easy-pair-solved' }
    }
    if (exerciseId === 'cx-109') return { action: 'advance', exerciseId: 'cx-109', reason: 'rule-steady' }
  }
  if (rule.ruleId === 'regula.blocarii' && exerciseId === 'cx-112') {
    return { action: 'advance', exerciseId: 'cx-112', reason: 'rule-steady' }
  }
  const order = rule.selection?.order || []
  const index = order.indexOf(exerciseId)
  const following = index >= 0 ? order[index + 1] : ''
  return following
    ? { action: 'advance', exerciseId: following, reason: 'exercise-solved' }
    : { action: 'stay', exerciseId, reason: 'rule-steady' }
}

export function coachRemediationTarget(item) {
  const rule = coachRuleForExercise(item)
  if (!rule) return ''
  const exerciseId = catalogId(rule, item)
  const list = rule.remediation?.[exerciseId]
  return Array.isArray(list) && list.length ? list[0] : exerciseId
}

export function recordCoachAttempt(entry) {
  if (sessionProfile()?.role === 'teacher' && entry?.asStudent !== true) return readMemory()
  const rule = coachRuleForExercise(entry)
  if (!rule) return readMemory()
  const memory = readMemory()
  const state = ruleState(memory, rule)
  const exerciseId = catalogId(rule, entry)
  const exercise = exerciseState(state, exerciseId)
  const confirmed = Array.isArray(entry?.confirmedChecks) ? entry.confirmedChecks : exercise.confirmedChecks
  const missed = checkIds(rule).filter((id) => !confirmed.includes(id))
  const mate = Boolean(entry?.mate)
  const evaluationPawns = entry?.evaluationPawns == null ? null : Number(entry.evaluationPawns)
  const reached = resolutionReached(evaluationPawns, mate)
  const solved = reached && missed.length === 0
  if (!reached) exercise.failCount += 1
  exercise.hintsUsed = Math.max(Number(exercise.hintsUsed) || 0, Number(entry?.hintsUsed) || 0)
  exercise.attempts = [...exercise.attempts, {
    n: exercise.attempts.length + 1,
    playedMove: String(entry?.playedMove || ''),
    evaluationPawns,
    diagramSolvedMin: resolutionThreshold(),
    resolutionThreshold: resolutionThreshold(),
    solved,
    hintsUsed: Number(entry?.hintsUsed) || 0,
    preMoveCheck: { asked: true, confirmed: missed.length === 0, missed },
    at: Date.now(),
  }].slice(-12)
  exercise.solved = solved || exercise.solved
  exercise.status = exercise.solved ? 'solved' : (exercise.failCount >= 3 ? 'needs-remediation' : 'in-progress')
  if (exercise.failCount >= 3 && !exercise.solved) {
    exercise.remediation = { needed: true, fromExerciseId: exerciseId }
  }
  const diagnosis = state.diagnosis && typeof state.diagnosis === 'object' ? state.diagnosis : emptyRuleState(rule).diagnosis
  diagnosis.seen = Number(diagnosis.seen) + 1 || 1
  diagnosis.lastExerciseId = exerciseId
  if (solved) diagnosis.solved = Number(diagnosis.solved) + 1 || 1
  else diagnosis.misses = Number(diagnosis.misses) + 1 || 1
  diagnosis.weakChecks = [...new Set([...(diagnosis.weakChecks || []), ...missed])]
  diagnosis.status = exercise.solved && diagnosis.solved >= (rule.selection?.order || []).length ? 'steady' : (diagnosis.misses ? 'shaky' : 'emerging')
  state.diagnosis = diagnosis
  state.next = nextCoachAction(rule, state, exerciseId, exercise.solved, missed)
  if (memory.session) {
    memory.session.phase = exercise.solved ? 'done' : (state.next.action === 'remediate' ? 'remediation' : 'attempt')
    memory.session.exerciseId = exerciseId
  }
  memory.updatedAt = Date.now()
  writeMemory(memory)
  return {
    memory,
    rule,
    exerciseId,
    solved: exercise.solved,
    reached,
    missed,
    failCount: exercise.failCount,
    remediation: exercise.remediation,
    next: state.next,
    threshold: resolutionThreshold(),
  }
}
