// Ecranul de bun venit și profilul local.
// Textele scurte se editează doar din obiectul WELCOME.copy.

import { lang, onLang } from './i18n.js'
import { getAvatarPath, writeUserGender } from './avatar-profile.js'
import {
  activateProfile,
  beginAnonymous,
  createProfile,
  deleteProfile,
  exportProfiles,
  importProfiles,
  listProfiles,
  profileSession,
  sessionProfile,
} from './profile-store.js'

export const WELCOME = {
  seenKey: 'chesscoach.welcomeSeen',
  logo: 'assets/caissa-wisdom-logo.jpg',
  bannerDir: 'assets',
  bannerFile: 'caissa-wisdom-banner.png',
  bannerVideo: 'caissa-wisdom-banner.mp4',
  pillars: ['vision', 'mission', 'purpose', 'theme'],
  copy: {
    ro: {
      open: 'Bun venit',
      openAbout: 'Bun venit / Despre',
      profile: 'Profil',
      profileAbout: 'Profil / Înregistrare',
      enter: 'Începem călătoria!',
      hello: 'Salut, {name}!',
      homeHint: 'Viziune, misiune, scop și tematică.',
      bannerAlt: 'CAÏSSA’S WISDOM — călătoria în șah începe',
      profileTitle: 'Profil / Înregistrare',
      profileLead: 'Fiecare profil își păstrează progresul. Modul anonim nu îl amestecă.',
      name: 'Nume / poreclă',
      role: 'Rol',
      roleHint: 'Rolul ales se aplică imediat. Intră în profilul salvat doar la „Înregistrează profil”.',
      child: 'Copil',
      teacher: 'Profesor',
      age: 'Vârstă (opțional)',
      gender: 'Gen / avatar',
      boy: 'Băiat',
      girl: 'Fată',
      unset: 'Necompletat',
      registered: 'Profil înregistrat',
      registeredEnter: 'Intră cu profilul și istoricul salvat.',
      registeredMeta: '{name} · {role}',
      anonymous: 'Continuă ca anonim',
      anonymousHint: 'Intră fără nume. Profilurile salvate și progresul lor rămân.',
      anonymousBar: 'Anonim',
      register: 'Înregistrează profil',
      delete: 'Ștergere profil',
      deleteAsk: 'Ștergi profilul {name}? Se șterge doar progresul lui. Celelalte profiluri rămân.',
      needPick: 'Alege mai întâi un profil din listă.',
      saved: 'Profil înregistrat.',
      cleared: 'Profilul a fost șters. Celelalte profiluri rămân.',
      exported: 'Profilurile au fost exportate.',
      imported: 'Profiluri restaurate: {count}.',
      importBad: 'Fișierul nu este un export de profiluri.',
      exportProfiles: 'Export profiluri (.json)',
      importProfiles: 'Import profiluri (.json)',
      needName: 'Scrie un nume sau o poreclă.',
      badAge: 'Vârsta trebuie să fie un număr între 1 și 120.',
      visionTitle: 'Viziune',
      vision: 'Un spațiu de formare șahistă unde gândirea limpede, curiozitatea și caracterul cresc împreună, de la primii pași până la măiestrie.',
      missionTitle: 'Misiune',
      mission: 'Să oferim o învățare ghidată, clară și interactivă, în care elevul înțelege de ce se face o mutare, iar profesorul are instrumente complete de lucru și analiză.',
      missionEm: 'de ce',
      purposeTitle: 'Scop',
      purpose: 'Să cultivăm atenția, rigoarea calculului, gândirea critică și încrederea de a lua decizii asumate pe tablă și în viață.',
      themeTitle: 'Tematică',
      theme: 'Fundamentele șahului, tactică și calcul, tipare de mat, finaluri și gândire strategică, structurate progresiv pe niveluri.',
    },
    en: {
      open: 'Welcome',
      openAbout: 'Welcome / About',
      profile: 'Profile',
      profileAbout: 'Profile / Register',
      enter: 'Let’s begin the journey!',
      hello: 'Hello, {name}!',
      homeHint: 'Vision, mission, purpose and themes.',
      bannerAlt: 'CAÏSSA’S WISDOM — the chess journey begins',
      profileTitle: 'Profile / Register',
      profileLead: 'Each profile keeps its own progress. Anonymous play stays separate.',
      name: 'Name / nickname',
      role: 'Role',
      roleHint: 'The chosen role applies at once. It is stored only when you register the profile.',
      child: 'Child',
      teacher: 'Teacher',
      age: 'Age (optional)',
      gender: 'Gender / avatar',
      boy: 'Boy',
      girl: 'Girl',
      unset: 'Not set',
      registered: 'Registered profile',
      registeredEnter: 'Enter with the saved profile and history.',
      registeredMeta: '{name} · {role}',
      anonymous: 'Continue as anonymous',
      anonymousHint: 'Enter without a name. Saved profiles and their progress stay.',
      anonymousBar: 'Anonymous',
      register: 'Register profile',
      delete: 'Delete profile',
      deleteAsk: 'Delete {name}? Only that profile’s progress is removed. The others stay.',
      needPick: 'Choose a profile from the list first.',
      saved: 'Profile registered.',
      cleared: 'Profile deleted. The other profiles stay.',
      exported: 'Profiles exported.',
      imported: 'Profiles restored: {count}.',
      importBad: 'This file is not a profile export.',
      exportProfiles: 'Export profiles (.json)',
      importProfiles: 'Import profiles (.json)',
      needName: 'Add a name or a nickname.',
      badAge: 'Age must be a number from 1 to 120.',
      visionTitle: 'Vision',
      vision: 'A chess training space where clear thinking, curiosity and character grow together, from the first steps to mastery.',
      missionTitle: 'Mission',
      mission: 'To offer guided, clear and interactive learning, in which the student understands why a move is played, and the teacher has complete tools for work and analysis.',
      missionEm: 'why',
      purposeTitle: 'Purpose',
      purpose: 'To cultivate attention, rigor in calculation, critical thinking and the confidence to make committed decisions on the board and in life.',
      themeTitle: 'Themes',
      theme: 'The fundamentals of chess, tactics and calculation, mating patterns, endgames and strategic thinking, structured progressively by level.',
    },
    fr: {
      open: 'Bienvenue',
      openAbout: 'Bienvenue / À propos',
      profile: 'Profil',
      profileAbout: 'Profil / Inscription',
      enter: 'Commençons le voyage !',
      hello: 'Bonjour, {name} !',
      homeHint: 'Vision, mission, but et thématique.',
      bannerAlt: 'CAÏSSA’S WISDOM — le voyage aux échecs commence',
      profileTitle: 'Profil / Inscription',
      profileLead: 'Chaque profil garde sa progression. Le mode anonyme ne la mélange pas.',
      name: 'Nom / surnom',
      role: 'Rôle',
      roleHint: 'Le rôle choisi s’applique tout de suite. Il n’est enregistré qu’avec « Enregistrer le profil ».',
      child: 'Enfant',
      teacher: 'Professeur',
      age: 'Âge (facultatif)',
      gender: 'Genre / avatar',
      boy: 'Garçon',
      girl: 'Fille',
      unset: 'Non renseigné',
      registered: 'Profil enregistré',
      registeredEnter: 'Entrer avec le profil et l’historique enregistrés.',
      registeredMeta: '{name} · {role}',
      anonymous: 'Continuer en anonyme',
      anonymousHint: 'Entrer sans nom. Les profils enregistrés et leur progression restent.',
      anonymousBar: 'Anonyme',
      register: 'Enregistrer le profil',
      delete: 'Supprimer le profil',
      deleteAsk: 'Supprimer {name} ? Seule sa progression est effacée. Les autres profils restent.',
      needPick: 'Choisis d’abord un profil dans la liste.',
      saved: 'Profil enregistré.',
      cleared: 'Profil supprimé. Les autres profils restent.',
      exported: 'Profils exportés.',
      imported: 'Profils restaurés : {count}.',
      importBad: 'Ce fichier n’est pas un export de profils.',
      exportProfiles: 'Exporter les profils (.json)',
      importProfiles: 'Importer les profils (.json)',
      needName: 'Écris un nom ou un surnom.',
      badAge: 'L’âge doit être un nombre entre 1 et 120.',
      visionTitle: 'Vision',
      vision: 'Un espace de formation échiquéenne où la pensée claire, la curiosité et le caractère grandissent ensemble, des premiers pas jusqu’à la maîtrise.',
      missionTitle: 'Mission',
      mission: 'Offrir un apprentissage guidé, clair et interactif, où l’élève comprend pourquoi un coup se joue, et où le professeur dispose d’outils complets de travail et d’analyse.',
      missionEm: 'pourquoi',
      purposeTitle: 'But',
      purpose: 'Cultiver l’attention, la rigueur du calcul, la pensée critique et la confiance de prendre des décisions assumées sur l’échiquier et dans la vie.',
      themeTitle: 'Thématique',
      theme: 'Les fondements des échecs, la tactique et le calcul, les schémas de mat, les finales et la pensée stratégique, structurés progressivement par niveaux.',
    },
  },
}

let hooks = {}
let holdWelcome = false
let statusKey = ''
let statusError = false
let sessionMode = ''
let selectedId = ''

function assetUrl(file) {
  return `${WELCOME.bannerDir}/${encodeURIComponent(file)}`
}

export function welcomeBannerUrl() {
  return assetUrl(WELCOME.bannerFile)
}

export function welcomeBannerVideoUrl() {
  return assetUrl(WELCOME.bannerVideo)
}

function reducedMotion() {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

function syncBannerMotion(video) {
  if (!(video instanceof HTMLVideoElement)) return
  if (reducedMotion()) {
    if (video.dataset.still === '1') {
      video.pause()
      return
    }
    video.dataset.still = '1'
    video.removeAttribute('autoplay')
    video.preload = 'none'
    video.pause()
    video.load()
    return
  }
  if (video.dataset.still === '1') {
    delete video.dataset.still
    video.preload = 'metadata'
    video.load()
  }
  video.autoplay = true
  if (video.paused) video.play().catch(() => {})
}

export function readProfile() {
  const profile = sessionProfile()
  if (!profile?.name) return null
  return {
    name: profile.name,
    role: profile.role === 'teacher' ? 'teacher' : 'child',
    age: profile.age || '',
    gender: profile.gender === 'boy' || profile.gender === 'girl' ? profile.gender : '',
  }
}

function syncSessionMode() {
  const kind = profileSession()
  sessionMode = kind === 'anonymous' ? 'anonymous' : (kind ? 'registered' : '')
}

export function mountWelcome(options = {}) {
  hooks = options
  const topbar = document.querySelector('.topbar')
  topbar?.addEventListener('click', onTopbarClick, true)
  document.querySelector('#home-menu')?.addEventListener('click', (event) => {
    const opener = event.target.closest('[data-open-welcome]')
    if (!opener) return
    openWelcome('top')
  })
  document.querySelector('#welcome-enter')?.addEventListener('click', () => closeWelcome(true))
  document.querySelector('#welcome-profile')?.addEventListener('submit', onSave)
  document.querySelector('#welcome-profile')?.addEventListener('change', (event) => {
    if (event.target?.name !== 'profileGender') return
    paintAvatar()
  })
  document.querySelector('#profile-reset')?.addEventListener('click', onDelete)
  document.querySelector('#profile-registered-list')?.addEventListener('click', (event) => {
    const button = event.target.closest('[data-profile-id]')
    if (!button) return
    selectedId = button.dataset.profileId || ''
    enterRegistered(selectedId)
  })
  document.querySelector('#profile-anonymous')?.addEventListener('click', enterAnonymous)
  document.querySelector('#profile-export')?.addEventListener('click', onExport)
  document.querySelector('#profile-import')?.addEventListener('click', () => {
    document.querySelector('#profile-import-file')?.click()
  })
  document.querySelector('#profile-import-file')?.addEventListener('change', onImport)
  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return
    if (document.querySelector('#theme-dialog:not([hidden]), #test-summary:not([hidden])')) return
    if (isProfileOpen()) {
      closeProfile()
      return
    }
    if (isWelcomeOpen()) closeWelcome(true)
  })
  onLang(paint)
  window.matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', () => {
    const banner = document.querySelector('#welcome-banner')
    if (banner) syncBannerMotion(banner)
  })
  clearForm()
  paint()
  syncWelcomeTop()
  window.addEventListener('resize', syncWelcomeTop)
  openWelcome()
}

function syncWelcomeTop() {
  const bar = document.querySelector('.topbar')
  if (!bar) return
  document.documentElement.style.setProperty('--topbar-h', `${bar.offsetHeight}px`)
}

function copy() {
  return WELCOME.copy[lang()] || WELCOME.copy.ro
}

function cleanAge(value) {
  if (value == null || value === '') return null
  const age = Number(value)
  if (!Number.isInteger(age) || age < 1 || age > 120) return undefined
  return age
}

function isWelcomeOpen() {
  const root = document.querySelector('#welcome')
  return Boolean(root && !root.hidden)
}

function setCovered(on) {
  document.querySelector('.shell')?.toggleAttribute('inert', on)
  document.querySelector('.statusbar')?.toggleAttribute('inert', on)
}

function syncCovered() {
  setCovered(isWelcomeOpen() || isProfileOpen())
}

function openWelcome() {
  const root = document.querySelector('#welcome')
  if (!root) return
  closeProfile()
  statusKey = ''
  statusError = false
  root.hidden = false
  syncCovered()
  paint()
  requestAnimationFrame(() => {
    root.scrollTop = 0
  })
}

function closeWelcome(remember) {
  const root = document.querySelector('#welcome')
  if (!root || root.hidden) return
  root.hidden = true
  syncCovered()
  if (remember) localStorage.setItem(WELCOME.seenKey, '1')
  paint()
}

function isProfileOpen() {
  const root = document.querySelector('#profile')
  return Boolean(root && !root.hidden)
}

function openProfile() {
  const root = document.querySelector('#profile')
  if (!root) return
  if (isWelcomeOpen()) closeWelcome(true)
  statusKey = ''
  statusError = false
  selectedId = sessionProfile()?.id || ''
  clearForm()
  root.hidden = false
  syncCovered()
  paint()
  requestAnimationFrame(() => {
    root.scrollTop = 0
    const entry = listProfiles().length ? '#profile-registered-list button' : '#profile-name'
    document.querySelector(entry)?.focus({ preventScroll: true })
  })
}

function enterRegistered(id) {
  const profile = activateProfile(id)
  if (!profile) return
  selectedId = profile.id
  syncSessionMode()
  if (profile.gender === 'boy' || profile.gender === 'girl') writeUserGender(profile.gender)
  holdWelcome = true
  try {
    hooks.onApplyRole?.(profile.role)
  } finally {
    holdWelcome = false
  }
  closeProfile()
}

function enterAnonymous() {
  beginAnonymous()
  syncSessionMode()
  closeProfile()
}

function closeProfile() {
  const root = document.querySelector('#profile')
  if (!root || root.hidden) return
  root.hidden = true
  syncCovered()
  paint()
}

function onTopbarClick(event) {
  if (holdWelcome) return
  if (event.target.closest('[data-open-welcome]')) {
    openWelcome()
    return
  }
  if (event.target.closest('[data-open-profile]')) {
    openProfile()
    return
  }
  if (!event.target.closest('button')) return
  if (isWelcomeOpen()) closeWelcome(true)
  if (isProfileOpen()) closeProfile()
}

function clearForm() {
  const form = document.querySelector('#welcome-profile')
  if (!form) return
  form.elements.profileName.value = ''
  form.elements.profileAge.value = ''
  setRadio(form, 'profileGender', '')
}

function setRadio(form, name, value) {
  form.querySelectorAll(`input[name="${name}"]`).forEach((input) => {
    input.checked = input.value === value
  })
}

function onSave(event) {
  event.preventDefault()
  const form = event.currentTarget
  const name = form.elements.profileName.value.trim()
  if (!name) {
    setStatus('needName', true)
    form.elements.profileName.focus()
    return
  }
  const ageRaw = form.elements.profileAge.value.trim()
  const age = cleanAge(ageRaw)
  if (ageRaw && age == null) {
    setStatus('badAge', true)
    form.elements.profileAge.focus()
    return
  }
  const role = document.querySelector('.roles .role.active')?.dataset.role === 'teacher' ? 'teacher' : 'child'
  const genderValue = form.querySelector('input[name="profileGender"]:checked')?.value || ''
  const gender = genderValue === 'boy' || genderValue === 'girl' ? genderValue : ''
  const profile = createProfile({ name, role, age: age == null ? '' : String(age), gender })
  if (!profile) {
    setStatus('needName', true)
    return
  }
  selectedId = profile.id
  syncSessionMode()
  if (gender) writeUserGender(gender)
  holdWelcome = true
  try {
    hooks.onApplyRole?.(role)
  } finally {
    holdWelcome = false
  }
  clearForm()
  setStatus('saved', false)
  paint()
}

function onDelete() {
  const profiles = listProfiles()
  const target = profiles.find((item) => item.id === selectedId) || sessionProfile()
  if (!target) {
    setStatus(profiles.length ? 'needPick' : 'cleared', Boolean(profiles.length))
    paint()
    return
  }
  const ask = copy().deleteAsk.replaceAll('{name}', target.name)
  if (!window.confirm(ask)) return
  deleteProfile(target.id)
  if (selectedId === target.id) selectedId = ''
  syncSessionMode()
  clearForm()
  setStatus('cleared', false)
  paint()
}

function onExport() {
  const blob = new Blob([exportProfiles()], { type: 'application/json' })
  const link = document.createElement('a')
  const stamp = new Date().toISOString().slice(0, 10)
  link.href = URL.createObjectURL(blob)
  link.download = `chesscoach-profiluri-${stamp}.json`
  link.click()
  URL.revokeObjectURL(link.href)
  setStatus('exported', false)
  paint()
}

function onImport(event) {
  const file = event.target.files?.[0]
  event.target.value = ''
  if (!file) return
  const reader = new FileReader()
  reader.addEventListener('load', () => {
    try {
      const count = importProfiles(String(reader.result || ''))
      syncSessionMode()
      statusKey = ''
      paint()
      const el = document.querySelector('#welcome-status')
      if (el) {
        el.textContent = copy().imported.replaceAll('{count}', String(count))
        el.classList.remove('is-error')
      }
    } catch {
      setStatus('importBad', true)
    }
  })
  reader.readAsText(file)
}

function setStatus(key, isError) {
  statusKey = key || ''
  statusError = Boolean(isError)
  const el = document.querySelector('#welcome-status')
  if (!el) return
  el.textContent = statusKey ? (copy()[statusKey] || '') : ''
  el.classList.toggle('is-error', statusError)
}

function paint() {
  syncSessionMode()
  const text = copy()
  document.querySelectorAll('[data-welcome-text]').forEach((el) => {
    const key = el.dataset.welcomeText
    if (text[key]) el.textContent = text[key]
  })
  const openBtn = document.querySelector('#welcome-open')
  if (openBtn) {
    openBtn.setAttribute('aria-label', text.open)
    openBtn.setAttribute('aria-expanded', String(isWelcomeOpen()))
    const logo = openBtn.querySelector('img')
    if (logo) {
      logo.title = text.open
      logo.setAttribute('aria-label', text.open)
    }
  }
  const profileBtn = document.querySelector('#profile-open')
  if (profileBtn) {
    profileBtn.title = text.profileAbout
    profileBtn.setAttribute('aria-label', text.profileAbout)
    profileBtn.setAttribute('aria-expanded', String(isProfileOpen()))
  }
  const banner = document.querySelector('#welcome-banner')
  if (banner) {
    const poster = welcomeBannerUrl()
    const videoUrl = welcomeBannerVideoUrl()
    if (banner instanceof HTMLVideoElement) {
      if (banner.getAttribute('poster') !== poster) banner.setAttribute('poster', poster)
      const source = banner.querySelector('source')
      if (source && source.getAttribute('src') !== videoUrl) source.setAttribute('src', videoUrl)
      const fallback = banner.querySelector('img')
      if (fallback) {
        if (fallback.getAttribute('src') !== poster) fallback.setAttribute('src', poster)
        fallback.alt = text.bannerAlt
      }
      banner.setAttribute('aria-label', text.bannerAlt)
      syncBannerMotion(banner)
    } else {
      if (banner.getAttribute('src') !== poster) banner.setAttribute('src', poster)
      banner.alt = text.bannerAlt
    }
  }
  document.querySelectorAll('.welcome-logo, .brand img').forEach((img) => {
    if (img.getAttribute('src') !== WELCOME.logo) img.setAttribute('src', WELCOME.logo)
  })
  const deleteBtn = document.querySelector('#profile-reset')
  if (deleteBtn) deleteBtn.hidden = !listProfiles().length
  const anonymousBtn = document.querySelector('#profile-anonymous')
  if (anonymousBtn) anonymousBtn.setAttribute('aria-label', `${text.anonymous}. ${text.anonymousHint}`)
  paintRegistered(text)
  paintCards(text)
  paintHello(text)
  paintAvatar()
  setStatus(statusKey, statusError)
}

function paintCards(text) {
  const host = document.querySelector('#welcome-cards')
  if (!host) return
  host.replaceChildren()
  for (const id of WELCOME.pillars) {
    const card = document.createElement('article')
    card.className = 'welcome-card'
    const title = document.createElement('h3')
    title.textContent = text[`${id}Title`] || ''
    const body = document.createElement('p')
    fillRich(body, text[id], text[`${id}Em`])
    card.append(title, body)
    host.append(card)
  }
}

function paintRegistered(text) {
  const host = document.querySelector('#profile-registered-list')
  const label = document.querySelector('#profile-registered-label')
  if (!host) return
  const profiles = listProfiles()
  host.hidden = !profiles.length
  if (label) label.hidden = !profiles.length
  host.replaceChildren()
  const activeId = sessionProfile()?.id || ''
  for (const profile of profiles) {
    const role = profile.role === 'teacher' ? text.teacher : text.child
    const line = text.registeredMeta.replaceAll('{name}', profile.name).replaceAll('{role}', role)
    const button = document.createElement('button')
    button.type = 'button'
    button.className = 'profile-registered'
    button.dataset.profileId = profile.id
    if (profile.id === selectedId || profile.id === activeId) button.classList.add('is-selected')
    const title = document.createElement('strong')
    title.textContent = line
    const hint = document.createElement('span')
    hint.textContent = text.registeredEnter
    button.append(title, hint)
    button.setAttribute('aria-label', `${text.registered}. ${line}. ${text.registeredEnter}`)
    host.append(button)
  }
}

function paintHello(text) {
  const profile = sessionMode === 'registered' ? readProfile() : null
  const line = profile
    ? text.hello.replaceAll('{name}', profile.name)
    : (sessionMode === 'anonymous' ? text.anonymousBar : '')
  const hello = document.querySelector('#welcome-hello')
  const barHello = document.querySelector('#profile-hello')
  if (hello) {
    hello.hidden = !profile
    hello.textContent = profile ? line : ''
  }
  if (barHello) {
    barHello.hidden = !line
    barHello.textContent = line
    barHello.title = line
  }
}

function paintAvatar() {
  const img = document.querySelector('#profile-avatar')
  if (!img) return
  const gender = document.querySelector('input[name="profileGender"]:checked')?.value
  if (gender !== 'boy' && gender !== 'girl') {
    img.hidden = true
    img.removeAttribute('src')
    return
  }
  img.hidden = false
  img.src = getAvatarPath(gender, 1, 'idle')
  img.alt = copy()[gender] || ''
}

function fillRich(el, text, emphasis) {
  const value = text || ''
  const index = emphasis ? value.indexOf(emphasis) : -1
  if (index < 0) {
    el.textContent = value
    return
  }
  const em = document.createElement('em')
  em.textContent = emphasis
  el.replaceChildren(value.slice(0, index), em, value.slice(index + emphasis.length))
}
