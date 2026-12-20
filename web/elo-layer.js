// Straturile Elo sunt o axă separată de inelele concentrice.
// Modulul doar citește liste deja încărcate și id-urile rezolvate.
// Nu face fetch, nu scrie în localStorage și nu mută obiectele primite.

export const ELO_BANDS = [
  '1000-1099',
  '1100-1199',
  '1200-1299',
  '1300-1399',
  '1400-1499',
  '1500-1599',
  '1600-1699',
  '1700-1799',
  '1800-1899',
]

export const ELO_THRESHOLD = 75

const BANDS = new Set(ELO_BANDS)

export function diagramKey(fen) {
  const parts = String(fen || '').trim().split(/\s+/)
  if (parts.length < 4) return ''
  return parts.slice(0, 4).join(' ')
}

function knownBand(value) {
  const band = String(value || '').trim()
  return BANDS.has(band) ? band : ''
}

function rawKey(item) {
  const id = String(item?.id || item?.puzzleId || '').trim()
  if (!id) return ''
  if (id.startsWith('lichess-')) return id.slice(8)
  if (item?.rawId) return String(item.rawId).trim()
  return id
}

function isPx(item) {
  const id = String(item?.id || '')
  const code = String(item?.code || '')
  return id.startsWith('px-') || code.startsWith('px-')
}

function isLichess(item) {
  const id = String(item?.id || '')
  return item?.external === true || item?.source === 'lichess' || id.startsWith('lichess-')
}

function isAuthored(item) {
  const id = String(item?.id || '')
  return item?.authored === true || id.startsWith('cx-')
}

function asSet(solved) {
  if (solved instanceof Set) return solved
  const set = new Set()
  for (const id of solved || []) {
    if (typeof id === 'string' && id) set.add(id)
  }
  return set
}

function pushKey(keys, value) {
  const text = String(value || '').trim()
  if (text && !keys.includes(text)) keys.push(text)
}

function identityKeys(item) {
  const keys = []
  const id = String(item?.id || '').trim()
  const raw = rawKey(item)
  pushKey(keys, id)
  pushKey(keys, raw)
  if (id.startsWith('lichess-')) pushKey(keys, id.slice(8))
  else if (raw && (item?.source === 'lichess' || item?.external === true)) pushKey(keys, `lichess-${raw}`)
  return keys
}

function coverKeys(item) {
  const keys = identityKeys(item)
  pushKey(keys, item?.code)
  pushKey(keys, item?.exerciseId)
  return keys
}

function eachPlayable(nodes, visit) {
  for (const node of nodes || []) {
    if (!node || typeof node !== 'object') continue
    if (Array.isArray(node.children) && node.children.length) eachPlayable(node.children, visit)
    const playable = node.fen || node.exerciseId || node.square || node.correctMove || node.choices
    if (playable) visit(node)
  }
}

function themeOf(item) {
  return String(item?.themeId || item?.theme || '').trim()
}

function positionFen(item) {
  return String(item?.diagramFen || item?.fen || '')
}

function makeSlot(band, item) {
  return {
    band,
    themeId: themeOf(item),
    fen: positionFen(item),
    ids: identityKeys(item),
    cover: new Set(coverKeys(item)),
  }
}

function addCover(slot, item) {
  for (const key of coverKeys(item)) slot.cover.add(key)
}

function slotSolved(slot, solved) {
  for (const key of slot.cover) {
    if (solved.has(key)) return true
  }
  return false
}

function indexPlaces(domains) {
  const place = {}
  for (const domain of domains || []) {
    const rings = (domain?.rings || []).map((ring, index) => ({
      index: Number.isInteger(ring?.index) ? ring.index : index,
      passed: Boolean(ring?.passed),
    }))
    rings.forEach((ring, index) => {
      const source = domain.rings[index]
      for (const node of source?.nodes || []) {
        const id = String(node?.id || '').trim()
        if (!id || place[id]) continue
        place[id] = { domainId: domain.id, ringIndex: ring.index, rings }
      }
    })
  }
  return place
}

function circlesOpen(elo, themeId) {
  const found = elo?.place?.[themeId]
  if (!found) return true
  for (let index = 0; index < found.ringIndex; index += 1) {
    if (!found.rings[index]?.passed) return false
  }
  return true
}

export function evaluateEloLayers({ train = [], lichess = [], solved = [], domains = [] } = {}) {
  const done = asSet(solved)
  const grouped = new Map(ELO_BANDS.map((band) => [band, []]))
  const pending = []

  for (const item of lichess || []) {
    if (!item || isPx(item)) continue
    const band = knownBand(item.band)
    if (!band) continue
    grouped.get(band).push(item)
  }

  eachPlayable(train, (item) => {
    if (!item || isPx(item) || isLichess(item)) return
    const band = knownBand(item.band)
    if (band) {
      grouped.get(band).push(item)
      return
    }
    if (isAuthored(item)) pending.push(item)
  })

  const seenRaw = new Set()
  const byDiagram = new Map()
  const primaryById = new Map()
  const slots = []

  for (const band of ELO_BANDS) {
    const items = grouped.get(band).slice().sort((a, b) => (
      (Number(a.rating) || 0) - (Number(b.rating) || 0) || String(a.id).localeCompare(String(b.id))
    ))
    for (const item of items) {
      const raw = rawKey(item)
      const diagram = diagramKey(positionFen(item))
      if (raw && seenRaw.has(raw)) continue
      if (diagram && byDiagram.has(diagram)) {
        addCover(byDiagram.get(diagram), item)
        if (raw) seenRaw.add(raw)
        continue
      }
      const slot = makeSlot(band, item)
      slots.push(slot)
      if (raw) seenRaw.add(raw)
      if (diagram) byDiagram.set(diagram, slot)
      for (const key of slot.ids) {
        if (!primaryById.has(key)) primaryById.set(key, slot)
      }
    }
  }

  const unassigned = []
  const seenUnassigned = new Set()
  for (const item of pending) {
    const id = String(item.id || '').trim()
    if (!id || seenUnassigned.has(id)) continue
    seenUnassigned.add(id)
    const diagram = diagramKey(positionFen(item))
    if (diagram && byDiagram.has(diagram)) addCover(byDiagram.get(diagram), item)
    unassigned.push({
      id,
      code: String(item.code || ''),
      themeId: themeOf(item),
    })
  }

  const byBand = new Map(ELO_BANDS.map((band) => [band, []]))
  for (const slot of slots) byBand.get(slot.band).push(slot)

  let previous = null
  const layers = ELO_BANDS.map((band) => {
    const bandSlots = byBand.get(band)
    const denominator = bandSlots.length
    const numerator = bandSlots.filter((slot) => slotSolved(slot, done)).length
    const empty = denominator === 0
    const percent = empty ? null : Math.round((numerator / denominator) * 100)
    const passed = !empty && percent >= ELO_THRESHOLD
    const layer = {
      band,
      empty,
      skipped: empty,
      denominator,
      numerator,
      percent,
      passed,
      eloReady: empty || (previous ? previous.passed : true),
      previousBand: previous ? previous.band : '',
      previousPercent: previous ? previous.percent : null,
    }
    if (!empty) previous = layer
    return layer
  })

  return {
    threshold: ELO_THRESHOLD,
    layers,
    slots: slots.map((slot) => ({
      band: slot.band,
      themeId: slot.themeId,
      fen: slot.fen,
      ids: slot.ids.slice(),
      cover: [...slot.cover],
    })),
    unassigned,
    byDiagram,
    primaryById,
    place: indexPlaces(domains),
  }
}

function primarySlot(elo, item) {
  if (!elo?.primaryById) return null
  for (const key of coverKeys(item)) {
    const slot = elo.primaryById.get(key)
    if (slot) return slot
  }
  return null
}

export function eloAccess(elo, item, { teacher = false } = {}) {
  if (teacher || !item) return { open: true, reason: '' }
  const band = knownBand(item.band)
  if (!band && isAuthored(item)) return { open: true, reason: '', unassigned: true }
  const diagram = diagramKey(positionFen(item))
  const owned = diagram ? elo?.byDiagram?.get(diagram) : null
  const mine = new Set(coverKeys(item))
  const isPrimary = Boolean(owned) && owned.ids.some((key) => mine.has(key))
  if (owned && !isPrimary && (band || isLichess(item))) {
    return { open: false, reason: 'duplicate', band: owned.band }
  }
  const slot = isPrimary ? owned : primarySlot(elo, item)
  const effective = band || slot?.band || ''
  if (!effective) return { open: true, reason: '', unassigned: isAuthored(item) }
  const layer = elo?.layers?.find((entry) => entry.band === effective)
  if (!layer || layer.empty) return { open: true, reason: '' }
  const eloOk = Boolean(layer.eloReady)
  const circlesOk = circlesOpen(elo, themeOf(item) || slot?.themeId)
  if (eloOk && circlesOk) return { open: true, reason: '', band: effective }
  let reason = 'both'
  if (eloOk) reason = 'circles'
  else if (circlesOk) reason = 'elo'
  return {
    open: false,
    reason,
    band: effective,
    previousBand: layer.previousBand,
    previousPercent: layer.previousPercent,
    threshold: ELO_THRESHOLD,
  }
}

export function summarizeBlocked(accesses) {
  const relevant = (accesses || []).filter((access) => (
    access && !access.open && (access.reason === 'elo' || access.reason === 'circles' || access.reason === 'both')
  ))
  if (!relevant.length) return { open: true, reason: '' }
  const hasElo = relevant.some((access) => access.reason === 'elo' || access.reason === 'both')
  const hasCircles = relevant.some((access) => access.reason === 'circles' || access.reason === 'both')
  const reason = hasElo && hasCircles ? 'both' : (hasElo ? 'elo' : 'circles')
  const sample = relevant.find((access) => access.reason === reason)
    || relevant.find((access) => access.previousBand)
    || relevant[0]
  return { ...sample, open: false, reason }
}
