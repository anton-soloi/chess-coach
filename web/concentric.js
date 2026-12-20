// Harta curriculumului: cinci domenii, inele concentrice, progres din exercițiile rezolvate.
// Configurația stă în curriculum/concentric-map.json. Un exercițiu nou intră pe nod
// dacă parentId, ancestors, themeId sau id se află în match.

import { onLang, t, tx } from './i18n.js'
import { onProfileChange, weakThemes } from './profile-store.js'
import { eloAccess, evaluateEloLayers, summarizeBlocked } from './elo-layer.js'

const SOLVED_KEY = 'chesscoach.trainSolved'
const SVG = 'http://www.w3.org/2000/svg'
const RADIUS = [28, 16.5, 8]
const SHAPE_FLOOR = 0.18

let hooks = {}
let map = null
let open = false
let loading = true
let loadError = ''
let domainId = 'tactics'
let pinnedRing = null
let selectedId = ''
let listening = false

export function mountConcentric(nextHooks = {}) {
  hooks = nextHooks
  const root = document.querySelector('#concentric')
  if (root && !listening) {
    listening = true
    root.addEventListener('click', onClick)
    document.addEventListener('keydown', onKey)
  }
  onLang(() => {
    if (open) render()
  })
  onProfileChange(() => {
    if (open) render()
  })
  loadMap()
}

export function openConcentric() {
  hooks.onOpen?.()
  open = true
  pinnedRing = null
  selectedId = ''
  const shell = document.querySelector('.shell')
  shell?.classList.remove('menu-on', 'levels-on', 'masters-on')
  shell?.classList.add('concentric-on')
  render()
  document.querySelector('#concentric')?.scrollTo?.({ top: 0 })
}

export function closeConcentric() {
  const was = open
  open = false
  document.querySelector('.shell')?.classList.remove('concentric-on')
  if (was && hooks.shouldShowMenu?.()) document.querySelector('.shell')?.classList.add('menu-on')
}

export function isConcentricOpen() {
  return open
}

export function refreshConcentric() {
  if (open) render()
}

export function buildConcentricModel(source, tree, solved, memoryRows, extra) {
  const model = buildModel(source, tree, solved, memoryRows)
  model.elo = evaluateEloLayers({
    train: extra?.train ?? tree,
    lichess: extra?.lichess ?? [],
    solved,
    domains: model.domains,
  })
  return model
}

export function eloSnapshot() {
  return currentModel()?.elo || null
}

export function drillEloAccess(item, teacher = false) {
  const elo = eloSnapshot()
  if (!elo) return { open: true, reason: '' }
  return eloAccess(elo, item, { teacher: Boolean(teacher) })
}

export function eloLockLabel(access) {
  if (!access || access.open || access.reason === 'duplicate') return ''
  const vars = {
    band: access.band || '',
    prev: access.previousBand || '',
    prevPct: access.previousPercent ?? 0,
    pct: access.threshold || 75,
  }
  if (access.reason === 'circles') return t('concentric.circlesLocked', vars)
  if (access.reason === 'both') return t('concentric.bothLocked', vars)
  if (access.reason === 'elo') return t('concentric.eloLocked', vars)
  return ''
}

async function loadMap() {
  loading = true
  try {
    const response = await fetch('curriculum/concentric-map.json', { cache: 'no-store' })
    if (!response.ok) throw new Error(String(response.status))
    const data = await response.json()
    if (!Array.isArray(data?.domains) || !data.domains.length) throw new Error('empty')
    map = data
    loadError = ''
  } catch (err) {
    map = null
    loadError = err instanceof Error ? err.message : String(err)
  } finally {
    loading = false
    if (open) render()
  }
}

function readSolved() {
  try {
    const data = JSON.parse(localStorage.getItem(SOLVED_KEY) || '[]')
    return new Set(Array.isArray(data) ? data.filter((id) => typeof id === 'string' && id) : [])
  } catch {
    return new Set()
  }
}

function textOf(value, fallback = '') {
  const out = tx(value)
  return out || fallback
}

function pct(ratio) {
  if (!Number.isFinite(ratio) || ratio <= 0) return 0
  return Math.max(0, Math.min(100, Math.round(ratio * 100)))
}

function weakIndex(rows) {
  const themes = new Set()
  const failed = new Set()
  const counts = new Map()
  for (const row of rows || []) {
    const id = String(row?.theme || '')
    if (id) {
      themes.add(id)
      counts.set(id, Number(row.mistakesCount) || 0)
    }
    for (const exerciseId of row?.failedExerciseIds || []) {
      if (typeof exerciseId === 'string' && exerciseId) failed.add(exerciseId)
    }
  }
  return { themes, failed, counts }
}

function collectLeaves(nodes, path = [], out = []) {
  for (const node of nodes || []) {
    const next = [...path, node.id]
    const playable = Boolean(node.fen || node.exerciseId || node.square || node.correctMove || node.choices)
    if (playable) out.push({ node, path: next })
    if (node.children?.length) collectLeaves(node.children, next, out)
  }
  return out
}

function indexNodes(source) {
  const nodes = []
  const index = new Map()
  for (const domain of source.domains || []) {
    ;(domain.rings || []).forEach((ring, ringIndex) => {
      for (const node of ring.nodes || []) {
        const keys = (Array.isArray(node.match) && node.match.length ? node.match : [node.id])
          .map((key) => String(key || ''))
          .filter(Boolean)
        const item = {
          ...node,
          keys,
          domainId: domain.id,
          ringIndex,
          leaves: [],
        }
        nodes.push(item)
        for (const key of keys) {
          if (!index.has(key)) index.set(key, item)
        }
      }
    })
  }
  return { nodes, index }
}

function isExternalLeaf(node) {
  const id = String(node?.id || '')
  return node?.external === true || node?.source === 'lichess' || id.startsWith('lichess-')
}

function ownerOf(entry, index) {
  const { node, path } = entry
  const chain = []
  if (node.themeId) chain.push(node.themeId)
  if (node.parentId) chain.push(node.parentId)
  if (Array.isArray(node.ancestors)) chain.push(...[...node.ancestors].reverse())
  chain.push(...[...path].reverse())
  if (node.id) chain.push(node.id)
  const seen = new Set()
  for (const key of chain) {
    if (!key || seen.has(key)) continue
    seen.add(key)
    const hit = index.get(key)
    if (hit) return hit
  }
  return null
}

function leafSolved(leaf, solved) {
  return [leaf.id, leaf.code, leaf.exerciseId].some((key) => key && solved.has(key))
}

function nodeIsWeak(node, memory) {
  if (node.keys.some((key) => memory.themes.has(key))) return true
  return node.leaves.some((leaf) => [leaf.id, leaf.code, leaf.exerciseId].some((key) => key && memory.failed.has(key)))
}

function mistakeCount(node, memory) {
  let count = 0
  for (const key of node.keys) count += memory.counts.get(key) || 0
  return count
}

function nodeStatus(node, unlockPercent) {
  if (!node.total) return 'soon'
  if (node.weak && node.percent < unlockPercent) return 'repair'
  if (node.percent >= unlockPercent) return 'mastered'
  if (node.percent > 0) return 'working'
  return 'fresh'
}

function buildModel(source, tree, solved, memoryRows) {
  const unlockRatio = Number(source?.unlockRatio) > 0 ? Number(source.unlockRatio) : 0.75
  const unlockPercent = pct(unlockRatio)
  const memory = weakIndex(memoryRows)
  const { nodes, index } = indexNodes(source || { domains: [] })
  for (const entry of collectLeaves(tree)) {
    if (isExternalLeaf(entry.node)) continue
    const owner = ownerOf(entry, index)
    if (owner) owner.leaves.push(entry.node)
  }
  for (const node of nodes) {
    node.total = node.leaves.length
    node.solved = node.leaves.filter((leaf) => leafSolved(leaf, solved)).length
    node.ratio = node.total ? node.solved / node.total : 0
    node.percent = pct(node.ratio)
    node.weak = nodeIsWeak(node, memory)
    node.mistakes = mistakeCount(node, memory)
    node.status = nodeStatus(node, unlockPercent)
  }
  const domains = (source?.domains || []).map((domain) => {
    const rings = (domain.rings || []).map((ring, index) => {
      const ringNodes = nodes.filter((node) => node.domainId === domain.id && node.ringIndex === index)
      const scored = ringNodes.filter((node) => node.total > 0)
      const ratio = scored.length
        ? scored.reduce((sum, node) => sum + node.ratio, 0) / scored.length
        : 0
      return {
        id: ring.id,
        title: ring.title,
        index,
        nodes: ringNodes,
        ratio,
        percent: pct(ratio),
        solved: ringNodes.reduce((sum, node) => sum + node.solved, 0),
        total: ringNodes.reduce((sum, node) => sum + node.total, 0),
        passed: scored.length > 0 && pct(ratio) >= unlockPercent,
      }
    })
    const scored = rings.flatMap((ring) => ring.nodes).filter((node) => node.total > 0)
    const ratio = scored.length
      ? scored.reduce((sum, node) => sum + node.ratio, 0) / scored.length
      : 0
    return { id: domain.id, title: domain.title, rings, ratio, percent: pct(ratio) }
  })
  return { unlockPercent, domains }
}

function workingIndex(domain) {
  let index = 0
  for (let i = 0; i < domain.rings.length - 1; i += 1) {
    if (!domain.rings[i].passed) break
    index = i + 1
  }
  return index
}

function focusedIndex(domain) {
  const max = Math.max(0, domain.rings.length - 1)
  const auto = workingIndex(domain)
  if (pinnedRing == null) return auto
  return Math.max(0, Math.min(max, pinnedRing))
}

function currentModel() {
  if (!map) return null
  const solved = readSolved()
  const tree = hooks.getTree?.() || []
  return buildConcentricModel(map, tree, solved, weakThemes(), {
    train: tree,
    lichess: hooks.getLichessPuzzles?.() || [],
  })
}

function render() {
  const page = document.querySelector('#concentric-page')
  if (!page) return
  page.replaceChildren()
  if (loading) {
    page.append(note(t('concentric.loading')))
    return
  }
  if (!map) {
    page.append(note(t('concentric.loadError')))
    return
  }
  const model = currentModel()
  const domain = model.domains.find((item) => item.id === domainId) || model.domains[0]
  if (!domain) {
    page.append(note(t('concentric.loadError')))
    return
  }
  domainId = domain.id
  const focus = focusedIndex(domain)
  const working = workingIndex(domain)
  const ring = domain.rings[focus]
  const teacher = Boolean(hooks.isTeacher?.())

  const head = document.createElement('header')
  head.className = 'concentric-head'
  const title = document.createElement('h2')
  title.textContent = t('concentric.title')
  const lead = document.createElement('p')
  lead.textContent = t('concentric.lead', { pct: model.unlockPercent })
  head.append(title, lead)

  page.append(
    head,
    domainRow(model, domain.id),
    crumbs(domain, focus),
    banner(domain, ring, focus, working, teacher, model),
    layout(domain, ring, focus, working, teacher, model),
    keyRow(),
  )
}

function note(text) {
  const p = document.createElement('p')
  p.className = 'concentric-note'
  p.textContent = text
  return p
}

function domainRow(model, activeId) {
  const row = document.createElement('div')
  row.className = 'concentric-domains'
  row.setAttribute('role', 'group')
  row.setAttribute('aria-label', t('concentric.domains'))
  for (const domain of model.domains) {
    const button = document.createElement('button')
    button.type = 'button'
    button.className = 'concentric-domain'
    button.dataset.concentricDomain = domain.id
    button.setAttribute('aria-pressed', String(domain.id === activeId))
    const orb = document.createElement('span')
    orb.className = 'concentric-orb'
    orb.append(orbSvg(domain.percent), orbPercent(domain.percent))
    const name = document.createElement('span')
    name.className = 'concentric-domain-name'
    name.textContent = textOf(domain.title, domain.id)
    button.append(orb, name)
    row.append(button)
  }
  return row
}

function orbSvg(percent) {
  const svg = document.createElementNS(SVG, 'svg')
  svg.setAttribute('viewBox', '0 0 36 36')
  svg.setAttribute('aria-hidden', 'true')
  for (const radius of [15, 10.5, 6]) {
    const circle = document.createElementNS(SVG, 'circle')
    circle.setAttribute('cx', '18')
    circle.setAttribute('cy', '18')
    circle.setAttribute('r', String(radius))
    circle.setAttribute('class', 'concentric-orb-ring')
    svg.append(circle)
  }
  if (percent > 0) {
    const arc = document.createElementNS(SVG, 'circle')
    const radius = 15
    const circ = 2 * Math.PI * radius
    const dash = (percent / 100) * circ
    arc.setAttribute('cx', '18')
    arc.setAttribute('cy', '18')
    arc.setAttribute('r', String(radius))
    arc.setAttribute('class', 'concentric-orb-progress')
    arc.setAttribute('stroke-dasharray', `${dash} ${circ}`)
    arc.setAttribute('transform', 'rotate(-90 18 18)')
    svg.append(arc)
  }
  return svg
}

function orbPercent(percent) {
  const span = document.createElement('span')
  span.className = 'concentric-orb-pct'
  span.textContent = `${percent}%`
  return span
}

function crumbs(domain, focus) {
  const nav = document.createElement('nav')
  nav.className = 'concentric-crumbs'
  nav.setAttribute('aria-label', t('concentric.crumbs'))
  nav.append(crumbButton('domain', t('concentric.domainCrumb', {
    name: textOf(domain.title, domain.id),
    pct: domain.percent,
  }), false))
  domain.rings.forEach((ring, index) => {
    nav.append(crumbButton(String(index), t('concentric.crumb', {
      n: index + 1,
      name: textOf(ring.title, ring.id),
      pct: ring.percent,
    }), index === focus, index > workingIndex(domain)))
  })
  return nav
}

function crumbButton(value, label, current, locked) {
  const button = document.createElement('button')
  button.type = 'button'
  button.className = `concentric-crumb${locked ? ' is-locked' : ''}`
  button.dataset.concentricCrumb = value
  button.textContent = label
  if (current) button.setAttribute('aria-current', 'page')
  return button
}

function themedAccesses(model, nodes) {
  const elo = model?.elo
  if (!elo) return []
  const accesses = []
  for (const node of nodes || []) {
    for (const slot of elo.slots || []) {
      if (slot.themeId !== node.id) continue
      accesses.push(eloAccess(elo, {
        id: slot.ids[0],
        band: slot.band,
        themeId: node.id,
        fen: slot.fen,
        diagramFen: slot.fen,
        source: 'lichess',
        external: true,
      }, { teacher: false }))
    }
  }
  return accesses
}

function gateCopy(model, ring, focus, working, teacher) {
  if (!ring || !model) return ''
  if (teacher && focus > working) return t('concentric.teacherPreview')
  const eloText = teacher ? '' : eloLockLabel(summarizeBlocked(themedAccesses(model, ring.nodes)))
  if (focus > working) {
    const circle = t('concentric.lockedHint', { pct: model.unlockPercent })
    return eloText ? `${circle} ${eloText}` : circle
  }
  if (eloText) return eloText
  if (focus < working) return t('concentric.recap')
  if (working > 0) return t('concentric.advanced', { pct: model.unlockPercent })
  return ''
}

function banner(domain, ring, focus, working, teacher, model) {
  const p = document.createElement('p')
  p.className = 'concentric-note'
  const text = gateCopy(model, ring, focus, working, teacher)
  if (!text) p.hidden = true
  else p.textContent = text
  return p
}

function layout(domain, ring, focus, working, teacher, model) {
  const wrap = document.createElement('div')
  wrap.className = 'concentric-layout'
  wrap.append(board(domain, focus), detail(domain, ring, focus, working, teacher, model))
  return wrap
}

function board(domain, focus) {
  const column = document.createElement('div')
  column.className = 'concentric-board-wrap'
  const ring = domain.rings[focus]
  const stage = document.createElement('div')
  stage.className = 'concentric-stage'
  if ((ring?.nodes.length || 0) > 8) stage.dataset.crowded = 'true'
  const svg = document.createElementNS(SVG, 'svg')
  svg.setAttribute('viewBox', '0 0 100 100')
  svg.setAttribute('aria-hidden', 'true')
  const nodes = document.createElement('div')
  nodes.className = 'concentric-nodes'
  domain.rings.forEach((item, index) => {
    const offset = index - focus
    if (offset < 0 || offset > 2) return
    const radius = RADIUS[offset]
    const kind = offset === 0 ? 'active' : offset === 1 ? 'preview' : 'far'
    svg.append(ringCircle(radius, kind))
    if (offset === 0) {
      const shape = progressPolygon(item.nodes, radius)
      if (shape) svg.append(shape)
      if (item.percent > 0) svg.append(progressArc(radius, item.percent))
    }
    if (offset > 0) svg.append(hitCircle(radius, index))
    item.nodes.forEach((node, nodeIndex) => {
      nodes.append(nodeButton(node, index, radius, nodeIndex, item.nodes.length, offset > 0))
    })
  })
  const center = document.createElement('div')
  center.className = 'concentric-center'
  const name = document.createElement('strong')
  name.textContent = ring ? textOf(ring.title, ring.id) : ''
  const percent = document.createElement('span')
  percent.textContent = ring ? `${ring.percent}%` : ''
  center.append(name, percent)
  stage.append(svg, nodes, center)
  column.append(stage)
  if (ring) column.append(legend(ring))
  return column
}

function shapeRadius(percent, ringRadius) {
  const ratio = Math.max(0, Math.min(100, Number(percent) || 0)) / 100
  return ringRadius * (SHAPE_FLOOR + (1 - SHAPE_FLOOR) * ratio)
}

function progressPolygon(nodes, ringRadius) {
  if (!nodes || nodes.length < 3) return null
  const points = nodes.map((node, index) => {
    const at = polar(index, nodes.length, shapeRadius(node.percent, ringRadius))
    return `${at.x},${at.y}`
  }).join(' ')
  const polygon = document.createElementNS(SVG, 'polygon')
  polygon.setAttribute('points', points)
  polygon.setAttribute('class', 'concentric-radar')
  return polygon
}

function ringCircle(radius, kind) {
  const circle = document.createElementNS(SVG, 'circle')
  circle.setAttribute('cx', '50')
  circle.setAttribute('cy', '50')
  circle.setAttribute('r', String(radius))
  circle.setAttribute('class', `concentric-orbit is-${kind}`)
  return circle
}

function hitCircle(radius, ringIndex) {
  const circle = document.createElementNS(SVG, 'circle')
  circle.setAttribute('cx', '50')
  circle.setAttribute('cy', '50')
  circle.setAttribute('r', String(radius))
  circle.setAttribute('class', 'concentric-hit')
  circle.dataset.concentricRing = String(ringIndex)
  return circle
}

function progressArc(radius, percent) {
  const circ = 2 * Math.PI * radius
  const dash = (percent / 100) * circ
  const arc = document.createElementNS(SVG, 'circle')
  arc.setAttribute('cx', '50')
  arc.setAttribute('cy', '50')
  arc.setAttribute('r', String(radius))
  arc.setAttribute('class', 'concentric-progress')
  arc.setAttribute('stroke-dasharray', `${dash} ${Math.max(circ - dash, 0.01)}`)
  arc.setAttribute('transform', 'rotate(-90 50 50)')
  return arc
}

function polar(index, count, radius) {
  const angle = -Math.PI / 2 + (count ? (index / count) * Math.PI * 2 : 0)
  const sine = Math.sin(angle)
  let side = 'right'
  if (sine < -0.62) side = 'top'
  else if (sine > 0.62) side = 'bottom'
  else side = Math.cos(angle) >= 0 ? 'right' : 'left'
  return {
    x: 50 + Math.cos(angle) * radius,
    y: 50 + Math.sin(angle) * radius,
    side,
  }
}

function nodeButton(node, ringIndex, radius, index, count, preview) {
  const at = polar(index, count, radius)
  const button = document.createElement('button')
  button.type = 'button'
  button.className = `concentric-node${preview ? ' is-preview' : ''}${!preview && node.id === selectedId ? ' is-selected' : ''}`
  button.dataset.concentricNode = node.id
  button.dataset.concentricRing = String(ringIndex)
  button.dataset.side = at.side
  button.style.left = `${at.x}%`
  button.style.top = `${at.y}%`
  const title = textOf(node.title, node.id)
  button.setAttribute('aria-pressed', String(!preview && node.id === selectedId))
  button.setAttribute('aria-label', `${title}. ${t(`concentric.${node.status}`)}. ${node.percent}%`)
  const dot = document.createElement('span')
  dot.className = 'concentric-dot'
  dot.dataset.state = node.status
  button.append(dot)
  if (!preview) {
    const label = document.createElement('span')
    label.className = 'concentric-node-label'
    label.textContent = textOf(node.short, title)
    button.append(label)
  }
  return button
}

function legend(ring) {
  const list = document.createElement('div')
  list.className = 'concentric-legend'
  for (const node of ring.nodes) {
    const button = document.createElement('button')
    button.type = 'button'
    button.className = `concentric-chip${node.id === selectedId ? ' is-selected' : ''}`
    button.dataset.concentricNode = node.id
    button.dataset.concentricRing = String(ring.index)
    const dot = document.createElement('span')
    dot.className = 'concentric-dot'
    dot.dataset.state = node.status
    const label = document.createElement('span')
    label.textContent = textOf(node.short, textOf(node.title, node.id))
    button.append(dot, label)
    list.append(button)
  }
  return list
}

function detail(domain, ring, focus, working, teacher, model) {
  const aside = document.createElement('aside')
  aside.className = 'concentric-detail'
  if (!ring) return aside
  const node = ring.nodes.find((item) => item.id === selectedId) || null
  if (!node) {
    aside.append(ringCard(domain, ring, focus))
    return aside
  }
  aside.append(nodeCard(domain, node, ring, focus, working, teacher, model))
  return aside
}

function kicker(domain, ring, focus) {
  const p = document.createElement('p')
  p.className = 'concentric-kicker'
  p.textContent = `${textOf(domain.title, domain.id)} · ${t('concentric.crumb', {
    n: focus + 1,
    name: textOf(ring.title, ring.id),
    pct: ring.percent,
  })}`
  return p
}

function ringCard(domain, ring, focus) {
  const card = document.createElement('article')
  card.className = 'concentric-card'
  const heading = document.createElement('h3')
  heading.textContent = textOf(ring.title, ring.id)
  const meter = document.createElement('p')
  meter.className = 'concentric-meter'
  meter.textContent = t('concentric.ringSummary', {
    themes: ring.nodes.length,
    solved: ring.solved,
    total: ring.total,
    pct: ring.percent,
  })
  const pick = document.createElement('p')
  pick.textContent = t('concentric.pick')
  card.append(kicker(domain, ring, focus), heading, meter, pick)
  return card
}

function nodeCard(domain, node, ring, focus, working, teacher, model) {
  const card = document.createElement('article')
  card.className = 'concentric-card'
  const heading = document.createElement('h3')
  heading.textContent = textOf(node.title, node.id)
  const status = document.createElement('p')
  status.className = 'concentric-status'
  status.dataset.state = node.status
  status.textContent = t(`concentric.${node.status}`)
  const blurb = document.createElement('p')
  blurb.className = 'concentric-blurb'
  blurb.textContent = textOf(node.blurb)
  const meter = document.createElement('p')
  meter.className = 'concentric-meter'
  meter.textContent = t('concentric.solved', {
    solved: node.solved,
    total: node.total,
    pct: node.percent,
  })
  card.append(kicker(domain, ring, focus), heading, status, blurb, meter)
  if (node.weak) {
    const repair = document.createElement('p')
    repair.className = 'concentric-repair'
    repair.textContent = node.mistakes > 0
      ? `${t('concentric.repairNote')} ${t('concentric.repairCount', { n: node.mistakes })}`
      : t('concentric.repairNote')
    card.append(repair)
  }
  const next = node.leaves.find((leaf) => !leafSolved(leaf, readSolved()))
  if (next) {
    const line = document.createElement('p')
    line.className = 'concentric-next'
    line.textContent = t('concentric.nextUp', { title: leafTitle(next) })
    card.append(line)
  }
  const eloText = teacher ? '' : eloLockLabel(summarizeBlocked(themedAccesses(model, [node])))
  if (eloText) card.append(note(eloText))
  const circleLocked = focus > working && !teacher
  const leaves = node.leaves || []
  const eloLocked = !teacher && leaves.length > 0 && leaves.every((leaf) => !eloAccess(model?.elo, leaf, { teacher: false }).open)
  const button = document.createElement('button')
  button.type = 'button'
  button.className = 'concentric-train'
  button.dataset.concentricTrain = node.id
  button.textContent = t('concentric.train')
  button.disabled = circleLocked || eloLocked || node.total === 0
  card.append(button)
  if (node.total === 0) card.append(note(t('concentric.emptyTrain')))
  return card
}

function leafTitle(leaf) {
  if (leaf.titleKey) return t(leaf.titleKey)
  return leaf.title || leaf.code || leaf.id || ''
}

function keyRow() {
  const list = document.createElement('ul')
  list.className = 'concentric-key'
  for (const state of ['fresh', 'working', 'mastered', 'repair', 'soon']) {
    const item = document.createElement('li')
    item.dataset.state = state
    const dot = document.createElement('span')
    dot.className = 'concentric-dot'
    dot.dataset.state = state
    const label = document.createElement('span')
    label.textContent = t(`concentric.${state}`)
    item.append(dot, label)
    list.append(item)
  }
  return list
}

function onClick(event) {
  const train = event.target.closest('[data-concentric-train]')
  if (train) {
    event.preventDefault()
    trainTheme(train.dataset.concentricTrain)
    return
  }
  const domain = event.target.closest('[data-concentric-domain]')
  if (domain) {
    event.preventDefault()
    domainId = domain.dataset.concentricDomain || domainId
    pinnedRing = null
    selectedId = ''
    render()
    return
  }
  const crumb = event.target.closest('[data-concentric-crumb]')
  if (crumb) {
    event.preventDefault()
    const value = crumb.dataset.concentricCrumb
    if (value === 'domain') pinnedRing = null
    else pinnedRing = Number(value)
    selectedId = ''
    render()
    return
  }
  const node = event.target.closest('[data-concentric-node]')
  if (node) {
    event.preventDefault()
    const ring = Number(node.dataset.concentricRing)
    const model = currentModel()
    const domain = model?.domains.find((item) => item.id === domainId)
    const focus = domain ? focusedIndex(domain) : 0
    if (Number.isInteger(ring) && ring !== focus) {
      pinnedRing = ring
      selectedId = ''
    } else {
      selectedId = node.dataset.concentricNode || ''
    }
    render()
    if (selectedId) {
      document.querySelector(`#concentric .concentric-node[data-concentric-node="${CSS.escape(selectedId)}"]`)
        ?.focus({ preventScroll: true })
    }
    return
  }
  const ring = event.target.closest('[data-concentric-ring]')
  if (ring) {
    event.preventDefault()
    pinnedRing = Number(ring.dataset.concentricRing)
    selectedId = ''
    render()
  }
}

function trainTheme(id) {
  const model = currentModel()
  const domain = model?.domains.find((item) => item.id === domainId)
  if (!domain) return
  const focus = focusedIndex(domain)
  const working = workingIndex(domain)
  const teacher = Boolean(hooks.isTeacher?.())
  if (focus > working && !teacher) return
  const node = domain.rings[focus]?.nodes.find((item) => item.id === id)
  if (!node?.leaves.length) return
  const leaves = node.leaves.filter((leaf) => eloAccess(model.elo, leaf, { teacher }).open)
  if (!leaves.length) return
  hooks.onTrain?.(leaves)
}

function onKey(event) {
  if (!open || event.key !== 'Escape') return
  if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement) return
  if (!selectedId && pinnedRing == null) return
  event.preventDefault()
  if (selectedId) selectedId = ''
  else pinnedRing = null
  render()
}
