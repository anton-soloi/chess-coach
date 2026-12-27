"""Propuneri dry-run: decizie de duplicate și schițe pentru câmpuri goale.

Nu scrie în train-authored.json. FEN-ul și mutările existente rămân neschimbate.
"""

from __future__ import annotations

import re

MANUAL_IDS = {
    'cx-014',
    'cx-015',
}

FILLABLE = ('difficulty', 'goal', 'prompt', 'note')
MARKER_FIELDS = ('needs_manual_review', 'duplicateGroup', 'reviewDecision')

THEME_BY_PARENT = {
    'pillsbury': 'matul lui Pillsbury',
    'boden': 'matul lui Boden',
    'balestra': 'matul Balestra',
    'arabian': 'matul arab',
    'anastasia': 'matul Anastasiei',
    'blind-swine': 'matul Blind Swine',
    'back-rank': 'matul pe ultima linie',
    'hook': 'matul Hook',
    'smothered': 'matul prin sufocare',
    'section-001': 'matul lui Greco',
    'basic': 'tema tactică a secțiunii',
    'pawn-endings': 'regula de final de pioni',
}

NOTE_BY_PARENT = {
    'pillsbury': 'Urmărește regele advers ținut de propriile piese și felul în care turnul și nebunul închid câmpurile de fugă.',
    'boden': 'Cei doi nebuni lucrează pe diagonale încrucișate. Regele advers rămâne fără ieșire când aceste diagonale se taie lângă el.',
    'balestra': 'Tiparul Balestra folosește de regulă dama împreună cu un pion aproape de promovare. Verifică dacă regele advers este împins spre margine.',
    'arabian': 'Matul arab cere turnul și calul lângă colț: calul ia câmpurile de fugă, iar turnul dă șahul decisiv.',
    'anastasia': 'Matul Anastasiei închide regele între propriile piese, cu turnul sau dama pe coloana deschisă și calul pe câmpurile de fugă.',
    'blind-swine': 'Cele două turnuri sau dame lucrează pe linia a șaptea și a opta. Regele advers nu mai poate ieși de pe ultima linie.',
    'back-rank': 'Matul pe ultima linie apare când regele este închis de propriii pioni. Caută coloana sau linia pe care piesa grea poate intra.',
    'hook': 'Matul Hook leagă turnul, calul și un pion: calul acoperă câmpurile de fugă, iar turnul dă șahul.',
    'smothered': 'Matul prin sufocare apare când regele este înconjurat de propriile piese și calul dă un șah pe care nimeni nu îl poate opri.',
    'section-001': 'Matul lui Greco folosește nebunul pentru câmpurile de fugă și o piesă grea pe linia regelui.',
    'basic': 'Numește piesa legată, țintele furculiței sau cele două piese care dau șah, după tema secțiunii, înainte de a alege mutarea.',
    'pawn-endings': 'În finalul de pioni, calculează distanțele, opoziția și câmpurile cheie înainte de a muta regele sau pionul.',
}

ENDGAME_BY_THEME = {
    'square': (
        'Desenează pătratul pionului și calculează dacă regele advers îl poate opri. Alege mutarea abia după acest calcul.',
        'Pătratul pornește de la pion și ajunge pe linia de promovare, cu latura egală cu drumul rămas. Observă dacă regele advers este în interiorul pătratului.',
    ),
    'triangulation': (
        'Caută triunghiul prin care regele pierde un timp și îi lasă adversarului mutarea. Alege mutarea abia după ce ai văzut câmpurile de așteptare.',
        'Triangulația mută regele pe trei câmpuri ca să schimbe cine este la mutare. Perechea de câmpuri corespondente decide cine cedează.',
    ),
    'corresponding': (
        'Găsește câmpul corespondent pentru rege. Alege mutarea abia după ce ai văzut perechea de câmpuri.',
        'Două câmpuri sunt corespondente dacă, în poziția dată, cine este la mutare din câmpul său pierde opoziția sau pătrunderea. Pe coloana blocată, harta acestor perechi înlocuiește calculul orb.',
    ),
    'shoulder': (
        'Calculează drumul regelui advers și așază-ți regele pe câmpurile de trecere. Alege mutarea abia după ce ai văzut acest drum.',
        'Blocarea regelui advers înseamnă să îi ocupi câmpurile de trecere cu propriul rege. Drumul drept și drumul în zigzag costă același număr de mutări.',
    ),
    'opposition': (
        'Citește opoziția regilor și alege câmpul din care adversarul trebuie să cedeze.',
        'Opoziția așază regii față în față, cu un număr impar de câmpuri între ei. Cine nu este la mutare păstrează opoziția.',
    ),
    'zugzwang': (
        'Caută mutarea după care adversarul este obligat să strice poziția.',
        'Zugzwang-ul apare când orice mutare a adversarului înrăutățește poziția. În finalul de pioni, acest lucru vine adesea din opoziție sau din câmpurile cheie.',
    ),
    'self-stalemate': (
        'Verifică dacă regele poate fi lăsat fără mutare legală și dacă aceasta este ținta poziției.',
        'Autopatul lasă partea la mutare fără mutare legală, deși regele nu este în șah. În final, acest rezultat poate salva o poziție pierdută.',
    ),
}


def turn_of(fen: str) -> str:
    parts = str(fen or '').split()
    return parts[1] if len(parts) > 1 and parts[1] in ('w', 'b') else ''


def side_label(fen: str) -> str:
    turn = turn_of(fen)
    if turn == 'b':
        return 'Negrul mută.'
    if turn == 'w':
        return 'Albul mută.'
    return ''


def empty(value) -> bool:
    return not str(value or '').strip()


def is_section_anchor(item) -> bool:
    ident = str(item.get('id') or '').strip()
    return bool(ident) and str(item.get('sectionId') or '').strip() == ident


def role_of(item) -> str:
    status = str(item.get('status') or '').strip()
    ready = item.get('agentReady')
    if is_section_anchor(item) and status == 'needs-position':
        return 'ancoră de secțiune / schiță (status needs-position, agentReady false)'
    if is_section_anchor(item) and (status == 'ready' or ready is True):
        return 'ancoră de secțiune / exercițiu pregătit'
    if is_section_anchor(item):
        return 'ancoră de secțiune'
    if status == 'needs-position':
        return 'schiță (status needs-position)'
    if status == 'ready' or ready is True:
        return 'exercițiu pregătit'
    return 'exercițiu'


def theme_name(item) -> str:
    theme = str(item.get('themeId') or '').strip()
    if theme in ENDGAME_BY_THEME:
        return {
            'square': 'regula pătratului',
            'triangulation': 'triangulația',
            'corresponding': 'câmpurile corespondente',
            'shoulder': 'blocarea regelui advers',
            'opposition': 'opoziția',
            'zugzwang': 'zugzwang-ul',
            'self-stalemate': 'autopatul',
        }[theme]
    section = str(item.get('section') or '').strip()
    if section:
        return section.split('·')[-1].strip() or section
    parent = str(item.get('parentId') or '').strip()
    return THEME_BY_PARENT.get(parent, str(item.get('title') or 'tema exercițiului'))


def suggested_goal(item) -> str:
    move = str(item.get('move') or '').strip()
    if move.endswith('#'):
        return 'mate'
    blob = ' '.join([
        str(item.get('title') or ''),
        str(item.get('prompt') or ''),
        str(item.get('note') or ''),
        str(item.get('section') or ''),
    ]).lower()
    if 'mat' in blob:
        return 'mate'
    if move:
        return 'advantage'
    return ''


def suggested_difficulty(item) -> str:
    move = str(item.get('move') or '').strip()
    if move.endswith('#'):
        return 'easy'
    if str(item.get('parentId') or '') == 'pawn-endings':
        return 'medium'
    if move.endswith('+'):
        return 'medium'
    return 'medium'


def sketch_prompt(item) -> str:
    side = side_label(item.get('fen') or '')
    if not side:
        return ''
    theme = str(item.get('themeId') or '').strip()
    if theme in ENDGAME_BY_THEME:
        return f'{side} {ENDGAME_BY_THEME[theme][0]}'
    parent = str(item.get('parentId') or '').strip()
    goal = str(item.get('goal') or '').strip() or suggested_goal(item)
    name = theme_name(item)
    if goal == 'mate':
        return f'{side} Caută {name}. Alege mutarea abia după ce ai văzut câmpurile de fugă ale regelui.'
    if parent == 'basic':
        section = str(item.get('section') or '').lower()
        if 'pin' in section or 'legătura' in section:
            return f'{side} Caută ideea legăturii. Numește piesa care nu se poate mișca, apoi alege mutarea.'
        if 'furculi' in section:
            return f'{side} Caută furculița. Găsește piesa care atacă două ținte deodată.'
        if 'dublu' in section:
            return f'{side} Caută dublul șah. O singură mutare trebuie să facă două piese să atace regele.'
        return f'{side} Caută ideea tactică a secțiunii. Alege mutarea abia după ce ai numit motivul.'
    if goal == 'advantage':
        return f'{side} Caută mutarea care păstrează sau mărește avantajul în tema „{name}”.'
    return f'{side} Caută obiectivul temei „{name}”. Alege mutarea abia după ce ai văzut motivul.'


def sketch_note(item) -> str:
    move = str(item.get('move') or '').strip()
    theme = str(item.get('themeId') or '').strip()
    if theme in ENDGAME_BY_THEME:
        reason = ENDGAME_BY_THEME[theme][1]
    else:
        parent = str(item.get('parentId') or '').strip()
        reason = NOTE_BY_PARENT.get(parent, 'Explică motivul tactic al temei înainte de a verifica mutarea.')
        section = str(item.get('section') or '').lower()
        if parent == 'basic':
            if 'pin' in section or 'legătura' in section:
                reason = 'Legătura ține o piesă pe linia regelui sau a unei piese mai valoroase. Piesa legată nu poate opri atacul.'
            elif 'furculi' in section:
                reason = 'Furculița atacă două ținte cu aceeași piesă. Notează ambele ținte înainte de a juca.'
            elif 'dublu' in section:
                reason = 'Dublul șah apare când o singură mutare face ca două piese să atace regele. Regele trebuie să mute.'
    if move:
        return f'{reason} Mutarea de verificat este {move}.'
    return reason


def prompt_reveals_move(prompt: str, move: str) -> bool:
    token = str(move or '').strip()
    if not token:
        return False
    return token in str(prompt or '')


def by_id(exercises) -> dict[str, dict]:
    return {str(item.get('id') or ''): item for item in exercises if isinstance(item, dict) and item.get('id')}


def duplicate_entry(item) -> dict:
    return {
        'id': str(item.get('id') or ''),
        'code': str(item.get('code') or ''),
        'title': str(item.get('title') or ''),
        'section': str(item.get('section') or ''),
        'sectionId': str(item.get('sectionId') or ''),
        'themeId': item.get('themeId'),
        'fen': str(item.get('fen') or ''),
        'move': str(item.get('move') or ''),
        'prompt': str(item.get('prompt') or ''),
        'note': str(item.get('note') or ''),
        'status': item.get('status'),
        'agentReady': item.get('agentReady'),
        'role': role_of(item),
        'anchor': is_section_anchor(item),
    }


def is_needs_position_anchor(item) -> bool:
    return is_section_anchor(item) and item.get('agentReady') is False


def position_key(item) -> tuple[str, str] | None:
    fen = str(item.get('fen') or '').strip()
    move = str(item.get('move') or '').strip()
    if fen and move:
        return fen, move
    return None


def member_ids(group) -> tuple[str, ...]:
    ids = []
    for member in group.get('members') or []:
        ident = str(member.get('id') or '').strip()
        if ident:
            ids.append(ident)
    if not ids:
        ids = [str(value).strip() for value in group.get('ids') or [] if str(value).strip()]
    return tuple(sorted(ids))


def group_title(members) -> str:
    codes = [str(item.get('code') or item.get('id') or '') for item in members]
    if len(codes) == 2:
        return f'{codes[0]} vs {codes[1]}'
    return ' / '.join(codes)


def live_duplicate_groups(exercises) -> list[dict]:
    buckets = {}
    for item in exercises:
        key = position_key(item)
        if key is None:
            continue
        buckets.setdefault(key, []).append(item)
    groups = []
    for (fen, move), rows in buckets.items():
        if len(rows) < 2:
            continue
        members = [duplicate_entry(item) for item in rows]
        differences = []
        prompts = {item['prompt'] for item in members}
        titles = {item['title'] for item in members}
        if len(prompts) > 1:
            differences.append('enunțurile diferă, deși poziția și mutarea sunt aceleași')
        if len(titles) > 1:
            differences.append('titlurile diferă: ' + ' / '.join(f'„{title}”' for title in sorted(titles)))
        groups.append({
            'id': '-'.join(item['id'] for item in members),
            'title': group_title(members),
            'kind': 'exercise-duplicate',
            'sameFenAndMove': True,
            'fen': fen,
            'move': move,
            'keepHint': members[0]['id'],
            'repeatHint': members[1]['id'] if len(members) > 1 else '',
            'decision': 'pending',
            'autoDelete': False,
            'needs_manual_review': True,
            'members': members,
            'ids': [item['id'] for item in members],
            'differences': differences,
            'question': 'Păstrezi ambele intrări, rescrii una dintre poziții sau scoți repetarea după revizie?',
        })
    groups.sort(key=lambda item: item['title'])
    return groups


def resolved_duplicate_groups(exercises, previous) -> list[dict]:
    records = by_id(exercises)
    live_keys = {member_ids(group) for group in live_duplicate_groups(exercises)}
    resolved = []
    seen = set()
    for old in previous or []:
        key = member_ids(old)
        if len(key) < 2:
            key = tuple(sorted(str(value).strip() for value in (old.get('ids') or []) if str(value).strip()))
        if len(key) < 2:
            key = tuple(sorted(set(re.findall(r'cx-\d+', str(old.get('id') or '')))))
        if len(key) < 2 or key in live_keys or key in seen:
            continue
        seen.add(key)
        members = [duplicate_entry(records[ident]) for ident in key if ident in records]
        fens = {item['fen'] for item in members}
        moves = {item['move'] for item in members}
        same_position = len(members) >= 2 and len(fens) == 1 and len(moves) == 1
        if same_position:
            continue
        missing = [ident for ident in key if ident not in records]
        differences = []
        if missing:
            differences.append('membri lipsă față de raportul anterior: ' + ', '.join(missing))
        if len(members) >= 2 and not same_position:
            differences.append('poziția sau mutarea nu mai coincid pentru toți membrii rămași')
        elif len(members) < 2:
            differences.append('grupul nu mai are cel puțin doi membri')
        resolved.append({
            'id': old.get('id') or '-'.join(key),
            'title': old.get('title') or group_title(members) or '-'.join(key),
            'kind': old.get('kind') or 'exercise-duplicate',
            'sameFenAndMove': False,
            'fen': next(iter(fens), '') if len(fens) == 1 else '',
            'move': next(iter(moves), '') if len(moves) == 1 else '',
            'keepHint': '',
            'repeatHint': '',
            'decision': 'resolved',
            'autoDelete': False,
            'needs_manual_review': False,
            'members': members,
            'ids': list(key),
            'differences': differences,
            'question': 'Grupul anterior nu mai este un duplicat activ de poziție și mutare.',
        })
    return resolved


def build_duplicate_decisions(exercises, previous=None) -> list[dict]:
    return live_duplicate_groups(exercises) + resolved_duplicate_groups(exercises, previous)


def needs_position_anchors(exercises) -> list[dict]:
    rows = []
    for item in exercises:
        if not is_needs_position_anchor(item):
            continue
        rows.append({
            'id': str(item.get('id') or ''),
            'code': str(item.get('code') or ''),
            'title': str(item.get('title') or ''),
            'section': str(item.get('section') or ''),
            'sectionId': str(item.get('sectionId') or ''),
            'fen': str(item.get('fen') or ''),
            'move': str(item.get('move') or ''),
            'status': item.get('status'),
            'agentReady': item.get('agentReady'),
            'role': role_of(item),
        })
    return rows


def review_reason(ident: str, duplicate_ids: set[str]) -> str:
    if ident in duplicate_ids and ident in MANUAL_IDS:
        return 'duplicat de poziție și mutare, plus revizie manuală cerută; FEN-ul și mutarea rămân neschimbate'
    if ident in duplicate_ids:
        return 'duplicat de poziție și mutare detectat la rulare; așteaptă decizia manuală'
    if ident in MANUAL_IDS:
        return 'revizie manuală cerută; FEN-ul și mutarea rămân neschimbate'
    return ''


def empty_fields(item) -> dict:
    fields = {}
    if empty(item.get('goal')) or str(item.get('goal') or '').strip() not in ('mate', 'advantage'):
        goal = suggested_goal(item)
        if goal:
            fields['goal'] = {'from': str(item.get('goal') or ''), 'to': goal}
    if empty(item.get('difficulty')) or str(item.get('difficulty') or '').strip() not in ('easy', 'medium', 'hard'):
        fields['difficulty'] = {'from': str(item.get('difficulty') or ''), 'to': suggested_difficulty(item)}
    if empty(item.get('prompt')):
        prompt = sketch_prompt(item)
        move = str(item.get('move') or '').strip()
        if prompt and not prompt_reveals_move(prompt, move):
            fields['prompt'] = {'from': '', 'to': prompt}
    if empty(item.get('note')):
        note = sketch_note(item)
        if note:
            fields['note'] = {'from': '', 'to': note}
    return fields


def build_proposals(exercises, previous=None) -> dict:
    records = [item for item in exercises if isinstance(item, dict)]
    previous_groups = []
    if isinstance(previous, dict):
        previous_groups = previous.get('duplicateDecisions') or []
    decisions = build_duplicate_decisions(records, previous_groups)
    duplicate_ids = {
        member.get('id')
        for group in decisions
        if group.get('decision') == 'pending'
        for member in group.get('members') or []
        if member.get('id')
    }
    review_ids = set(MANUAL_IDS) | duplicate_ids
    group_by_member = {}
    for group in decisions:
        if group.get('decision') != 'pending':
            continue
        for member in group.get('members') or []:
            ident = str(member.get('id') or '')
            if ident:
                group_by_member[ident] = group.get('id') or ''
    drafts = []
    held = []
    manual = []
    for item in records:
        ident = str(item.get('id') or '').strip()
        code = str(item.get('code') or '').strip()
        review = ident in review_ids
        fields = empty_fields(item)
        if review:
            manual.append({
                'id': ident,
                'code': code,
                'title': str(item.get('title') or ''),
                'fen': str(item.get('fen') or ''),
                'move': str(item.get('move') or ''),
                'role': role_of(item),
                'needs_manual_review': True,
                'reason': review_reason(ident, duplicate_ids),
            })
            if fields:
                held.append({
                    'id': ident,
                    'code': code,
                    'section': str(item.get('section') or ''),
                    'sectionId': str(item.get('sectionId') or ''),
                    'parentId': str(item.get('parentId') or ''),
                    'approved': False,
                    'needs_manual_review': True,
                    'apply': False,
                    'fields': fields,
                    'untouched': ['fen', 'move'],
                    'holdReason': 'schița este reținută până la decizia manuală',
                })
            continue
        if not fields:
            continue
        drafts.append({
            'id': ident,
            'code': code,
            'title': str(item.get('title') or ''),
            'section': str(item.get('section') or ''),
            'sectionId': str(item.get('sectionId') or ''),
            'parentId': str(item.get('parentId') or ''),
            'approved': False,
            'needs_manual_review': False,
            'apply': False,
            'fields': fields,
            'untouched': ['fen', 'move'],
        })
    markers = []
    for item in manual:
        markers.append({
            'id': item['id'],
            'code': item['code'],
            'needs_manual_review': True,
            'duplicateGroup': group_by_member.get(item['id'], ''),
            'reviewDecision': 'pending',
            'approved': False,
        })
    return {
        'mode': 'dry-run',
        'duplicateDecisions': decisions,
        'needsPositionAnchors': needs_position_anchors(records),
        'manualReview': manual,
        'heldDrafts': held,
        'drafts': drafts,
        'markers': markers,
        'proposals': drafts,
    }


def render_markdown(payload: dict) -> str:
    lines = [
        '# Propuneri dry-run',
        '',
        'Nicio modificare nu este aplicată în `web/curriculum/train-authored.json`.',
        'FEN-ul și mutările existente rămân neschimbate. Nicio intrare nu este ștearsă.',
        'Lacunele de cod permise rămân cele din `exceptions.json`.',
        '',
        '## Decizie duplicate',
        '',
        'Grupurile active sunt calculate după FEN și mutare, doar când există cel puțin doi membri.',
        'Agentul nu șterge și nu unește intrări.',
        '',
    ]
    decisions = payload.get('duplicateDecisions') or []
    if not decisions:
        lines.append('Niciun duplicat activ de poziție și mutare.')
        lines.append('')
    for group in decisions:
        lines.append(f"### {group.get('title')}")
        lines.append('')
        lines.append(f"- Tip: `{group.get('kind')}`")
        lines.append(f"- Aceeași poziție și mutare: {'da' if group.get('sameFenAndMove') else 'nu'}")
        if group.get('fen'):
            lines.append(f"- FEN: `{group.get('fen')}`")
        if group.get('move'):
            lines.append(f"- Mutare: `{group.get('move')}`")
        if group.get('decision') == 'pending' and group.get('keepHint') and group.get('repeatHint'):
            lines.append(f"- `{group.get('repeatHint')}` repetă `{group.get('keepHint')}`")
        lines.append(f"- Decizie: `{group.get('decision') or 'pending'}`")
        lines.append('- Ștergere automată: nu')
        lines.append('')
        for member in group.get('members') or []:
            lines.append(
                f"- {member.get('code')} (`{member.get('id')}`): {member.get('title')}. "
                f"Rol: {member.get('role')}. FEN: `{member.get('fen')}`. Mutare: `{member.get('move')}`."
            )
        if group.get('differences'):
            lines.append('')
            lines.append('Diferențe:')
            for row in group['differences']:
                lines.append(f'- {row}')
        lines.append('')
        lines.append(group.get('question') or '')
        lines.append('')
    lines.extend(['## Ancore needs-position', ''])
    anchors = payload.get('needsPositionAnchors') or []
    if not anchors:
        lines.append('Nicio ancoră needs-position.')
        lines.append('')
    for item in anchors:
        lines.append(
            f"- {item.get('code')} (`{item.get('id')}`): {item.get('title')}. "
            f"FEN: `{item.get('fen')}`. Mutare: `{item.get('move')}`. "
            f"status: `{item.get('status')}`, agentReady: false."
        )
    lines.extend(['', '## Revizie manuală', ''])
    for item in payload.get('manualReview') or []:
        move = item.get('move') or '(fără mutare)'
        lines.append(
            f"- {item.get('code')} (`{item.get('id')}`): {item.get('title')}. "
            f"Mutare: `{move}`. needs_manual_review: true. {item.get('reason')}."
        )
    lines.extend(['', '## Schițe reținute până la decizie', ''])
    held = payload.get('heldDrafts') or []
    if not held:
        lines.append('Nicio schiță reținută.')
    for item in held:
        lines.append(f"### {item.get('code')} — needs_manual_review: true")
        for name, change in (item.get('fields') or {}).items():
            lines.append(f"- `{name}`: `{change.get('to')}`")
        lines.append('')
    lines.extend(['## Schițe pentru câmpuri goale', ''])
    lines.append('Aplicarea textelor cere `approved: true` în `draft_texts.json`. Aprobarea se păstrează doar dacă textul schiței nu s-a schimbat.')
    lines.append('')
    for item in payload.get('drafts') or []:
        fields = item.get('fields') or {}
        if not fields:
            continue
        lines.append(f"### {item.get('code')}")
        for name, change in fields.items():
            lines.append(f"- `{name}`: `{change.get('to')}`")
        lines.append('')
    return '\n'.join(lines).rstrip() + '\n'


def draft_texts_payload(payload: dict) -> dict:
    return {
        'mode': payload.get('mode') or 'dry-run',
        'source': payload.get('source'),
        'duplicateDecisions': payload.get('duplicateDecisions') or [],
        'needsPositionAnchors': payload.get('needsPositionAnchors') or [],
        'manualReview': payload.get('manualReview') or [],
        'heldDrafts': payload.get('heldDrafts') or [],
        'drafts': payload.get('drafts') or [],
        'markers': payload.get('markers') or [],
        'applyRequires': ['--apply', '--confirm DA', '--tranche texts|markers'],
    }


def draft_signature(draft) -> tuple:
    fields = draft.get('fields') or {}
    packed = []
    for name in sorted(fields):
        change = fields.get(name) or {}
        packed.append((name, str(change.get('from') or ''), str(change.get('to') or '')))
    return (
        str(draft.get('id') or ''),
        bool(draft.get('needs_manual_review')),
        tuple(packed),
    )


def marker_signature(marker) -> tuple:
    return (
        str(marker.get('id') or ''),
        str(marker.get('duplicateGroup') or ''),
        str(marker.get('reviewDecision') or ''),
    )


def merge_approvals(payload: dict, previous: dict | None) -> dict:
    if not isinstance(previous, dict):
        return payload
    previous_drafts = {}
    for draft in (previous.get('drafts') or []) + (previous.get('heldDrafts') or []):
        previous_drafts[str(draft.get('id') or '')] = draft
    for draft in (payload.get('drafts') or []) + (payload.get('heldDrafts') or []):
        old = previous_drafts.get(str(draft.get('id') or ''))
        if old and old.get('approved') and draft_signature(old) == draft_signature(draft):
            draft['approved'] = True
        else:
            draft['approved'] = False
    previous_markers = {str(marker.get('id') or ''): marker for marker in previous.get('markers') or []}
    for marker in payload.get('markers') or []:
        old = previous_markers.get(str(marker.get('id') or ''))
        if old and old.get('approved') and marker_signature(old) == marker_signature(marker):
            marker['approved'] = True
        else:
            marker['approved'] = False
    payload['proposals'] = payload.get('drafts') or []
    return payload


def matches_filters(item, section: str = '', parent: str = '') -> bool:
    if parent and str(item.get('parentId') or '').strip() != parent:
        return False
    if section:
        wanted = section.strip().lower()
        section_name = str(item.get('section') or '').strip().lower()
        section_id = str(item.get('sectionId') or '').strip().lower()
        if wanted not in (section_name, section_id) and wanted not in section_name:
            return False
    return True


def apply_markers(data, payload, section: str = '', parent: str = '') -> int:
    by_ident = by_id(data.get('exercises') or [])
    changed = 0
    for marker in payload.get('markers') or []:
        if not marker.get('approved'):
            continue
        item = by_ident.get(str(marker.get('id') or ''))
        if item is None or not matches_filters(item, section, parent):
            continue
        item['needs_manual_review'] = True
        if marker.get('duplicateGroup'):
            item['duplicateGroup'] = marker.get('duplicateGroup')
        item['reviewDecision'] = marker.get('reviewDecision') or 'pending'
        changed += 1
    return changed


def apply_texts(data, payload, field: str = '', section: str = '', parent: str = '') -> int:
    by_ident = by_id(data.get('exercises') or [])
    changed = 0
    wanted_field = str(field or '').strip()
    for draft in payload.get('drafts') or []:
        if not draft.get('approved') or draft.get('needs_manual_review'):
            continue
        item = by_ident.get(str(draft.get('id') or ''))
        if item is None or not matches_filters(item, section, parent):
            continue
        for name, change in (draft.get('fields') or {}).items():
            if name not in FILLABLE:
                continue
            if wanted_field and name != wanted_field:
                continue
            current = str(item.get(name) or '').strip()
            if name in ('goal', 'difficulty'):
                allowed = ('mate', 'advantage') if name == 'goal' else ('easy', 'medium', 'hard')
                if current in allowed:
                    continue
            elif current:
                continue
            value = str(change.get('to') or '').strip()
            if not value:
                continue
            if name == 'prompt' and prompt_reveals_move(value, item.get('move') or ''):
                continue
            item[name] = value
            changed += 1
    return changed


def apply_proposals(data, payload, tranche: str = '', field: str = '', section: str = '', parent: str = '') -> int:
    if tranche == 'markers':
        return apply_markers(data, payload, section, parent)
    if tranche == 'texts':
        return apply_texts(data, payload, field, section, parent)
    return 0
