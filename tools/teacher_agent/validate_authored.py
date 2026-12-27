"""Audit read-only pentru exercițiile Train autorate.

Nu scrie în fișierul sursă. Raportează erori structurale și lacune față de
contractul din schema.json.
"""

from __future__ import annotations

import json
import re
import sys
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
DEFAULT_SOURCE = ROOT / 'web' / 'curriculum' / 'train-authored.json'
DEFAULT_SECTIONS = ROOT / 'web' / 'curriculum' / 'train-sections.json'
DEFAULT_EXCEPTIONS = Path(__file__).resolve().parent / 'exceptions.json'
STRICT_POLICY = {
    'allowSectionAnchorSelfId': False,
    'allowedCodeGaps': [],
}

REQUIRED = ('id', 'code', 'title', 'fen')
SAN_TOKEN = re.compile(
    r'^(?:O-O-O|O-O|[KQRBN][a-h]?[1-8]?x?[a-h][1-8](?:=[QRBN])?[+#]?|[a-h](?:x[a-h])?[1-8](?:=[QRBN])?[+#]?)$'
)
CODE_NUM = re.compile(r'^CX-(\d+)$')
PIECES = set('pnbrqkPNBRQK')
WHITE_TASK = re.compile(
    r'\b(?:albul\s+(?:mut[aă]|muit[aă]|la\s+mutare)|white\s+to\s+move)\b',
    re.IGNORECASE,
)
BLACK_TASK = re.compile(
    r'\b(?:negru[l]?\s+(?:mut[aă]|la\s+mutare)|black\s+to\s+move)\b',
    re.IGNORECASE,
)


def load_json(path: Path):
    text = path.read_text(encoding='utf-8')
    return json.loads(text)


def fen_problem(fen: str) -> str:
    parts = str(fen or '').split()
    if len(parts) != 6:
        return 'FEN-ul nu are 6 câmpuri'
    ranks = parts[0].split('/')
    if len(ranks) != 8:
        return 'FEN-ul nu are 8 rânduri'
    for rank in ranks:
        if not rank or re.search(r'[^pnbrqkPNBRQK1-8]', rank):
            return 'un rând FEN conține caractere nepermise'
        total = 0
        for char in rank:
            total += int(char) if char.isdigit() else 1
        if total != 8:
            return 'un rând FEN nu acoperă 8 câmpuri'
    if parts[1] not in ('w', 'b'):
        return 'culoarea la mutare nu este w sau b'
    if parts[2] != '-' and re.search(r'[^KQkq]', parts[2]):
        return 'rocada nu are formatul de bază'
    if parts[3] != '-' and not re.fullmatch(r'[a-h][36]', parts[3]):
        return 'câmpul en passant nu are formatul de bază'
    if not parts[4].isdigit() or not parts[5].isdigit():
        return 'contoarele FEN nu sunt numere'
    return ''


def color_contradiction(prompt: str, turn: str) -> str:
    text = str(prompt or '')
    if not text.strip() or turn not in ('w', 'b'):
        return ''
    says_white = bool(WHITE_TASK.search(text))
    says_black = bool(BLACK_TASK.search(text))
    if turn == 'b' and says_white and not says_black:
        return 'enunțul spune că mută albul, dar FEN-ul dă mutarea negrului'
    if turn == 'w' and says_black and not says_white:
        return 'enunțul spune că mută negrul, dar FEN-ul dă mutarea albului'
    return ''


def is_needs_position_anchor(item) -> bool:
    ident = str(item.get('id') or '').strip()
    section_id = str(item.get('sectionId') or '').strip()
    return bool(ident) and section_id == ident and item.get('agentReady') is False


def san_problem(move: str) -> str:
    tokens = [token for token in str(move or '').replace(',', ' ').split() if token]
    if not tokens:
        return 'mutarea lipsește'
    bad = [token for token in tokens if not SAN_TOKEN.fullmatch(token)]
    if bad:
        return f'mutarea nu este SAN: {" ".join(bad)}'
    return ''


def known_outline_ids(exercises, sections) -> set[str]:
    found = set()
    for item in exercises:
        for key in ('id', 'parentId', 'afterId'):
            value = str(item.get(key) or '').strip()
            if value:
                found.add(value)
        for value in item.get('ancestors') or []:
            text = str(value or '').strip()
            if text:
                found.add(text)
    for item in sections:
        value = str(item.get('id') or '').strip()
        if value:
            found.add(value)
    return found


def section_anchor(exercises) -> dict[str, dict]:
    return {str(item.get('id') or ''): item for item in exercises if item.get('id')}


def load_policy(path: Path | None = None) -> dict:
    target = path or DEFAULT_EXCEPTIONS
    if not target.is_file():
        return dict(STRICT_POLICY)
    data = load_json(target)
    if not isinstance(data, dict):
        return dict(STRICT_POLICY)
    gaps = data.get('allowedCodeGaps') if isinstance(data.get('allowedCodeGaps'), list) else []
    return {
        'allowSectionAnchorSelfId': bool(data.get('allowSectionAnchorSelfId')),
        'allowedCodeGaps': [str(item).strip() for item in gaps if str(item).strip()],
    }


def section_children(exercises, ident: str) -> list[dict]:
    return [
        item for item in exercises
        if str(item.get('id') or '').strip() != ident
        and str(item.get('sectionId') or '').strip() == ident
    ]


def is_section_anchor(item, exercises) -> bool:
    ident = str(item.get('id') or '').strip()
    section_id = str(item.get('sectionId') or '').strip()
    section = str(item.get('section') or '').strip()
    if not ident or section_id != ident:
        return False
    if section_children(exercises, ident):
        return True
    if not section:
        return False
    same_title = [
        other for other in exercises
        if str(other.get('section') or '').strip() == section
    ]
    return len(same_title) == 1


def audit(data, sections, policy=None) -> dict:
    errors = []
    warnings = []
    if not isinstance(data, dict) or not isinstance(data.get('exercises'), list):
        return {
            'errors': ['rădăcina trebuie să fie un obiect cu lista exercises'],
            'warnings': [],
            'entries': [],
        }
    exercises = data['exercises']
    policy = policy if isinstance(policy, dict) else load_policy()
    records = [item for item in exercises if isinstance(item, dict)]
    anchors = section_anchor(records)
    outline = known_outline_ids(anchors.values(), sections)
    seen_ids = {}
    seen_codes = {}
    seen_positions = {}
    section_titles = {}
    goals = Counter()
    levels = Counter()
    sections_named = Counter()
    entries = []

    for index, item in enumerate(exercises, start=1):
        if not isinstance(item, dict):
            errors.append(f'intrarea {index} nu este un obiect')
            continue
        code = str(item.get('code') or '').strip()
        ident = str(item.get('id') or '').strip()
        label = code or ident or f'intrarea {index}'
        row_warnings = []
        for field in REQUIRED:
            if not str(item.get(field) or '').strip():
                errors.append(f'{label}: lipsește câmpul obligatoriu {field}')
        if ident:
            if ident in seen_ids:
                errors.append(f'{label}: id duplicat cu {seen_ids[ident]}')
            else:
                seen_ids[ident] = label
        if code:
            if code in seen_codes:
                errors.append(f'{label}: cod duplicat cu {seen_codes[code]}')
            else:
                seen_codes[code] = label
        fen = str(item.get('fen') or '').strip()
        fen_error = fen_problem(fen)
        if fen and fen_error:
            errors.append(f'{label}: {fen_error}')
        turn = fen.split()[1] if fen and not fen_error else ''
        move_error = san_problem(item.get('move') or '')
        if move_error:
            row_warnings.append(move_error)
        parent = str(item.get('parentId') or '').strip()
        ancestors = item.get('ancestors')
        if not isinstance(ancestors, list):
            row_warnings.append('ancestors nu este o listă')
            ancestors = []
        else:
            ancestors = [str(value or '').strip() for value in ancestors if str(value or '').strip()]
        if not parent:
            row_warnings.append('parentId lipsește')
        elif ancestors and ancestors[-1] != parent:
            row_warnings.append('parentId nu este ultimul element din ancestors')
        goal = str(item.get('goal') or '').strip()
        if goal not in ('mate', 'advantage'):
            row_warnings.append('goal lipsește sau nu este mate/advantage')
            goals['nesetat'] += 1
        else:
            goals[goal] += 1
        difficulty = str(item.get('difficulty') or '').strip()
        if difficulty not in ('easy', 'medium', 'hard'):
            row_warnings.append('difficulty lipsește sau nu este easy/medium/hard')
            levels['nesetat'] += 1
        else:
            levels[difficulty] += 1
        section_id = str(item.get('sectionId') or '').strip()
        section = str(item.get('section') or '').strip()
        if section:
            sections_named[section] += 1
        else:
            sections_named['(fără titlu de secțiune)'] += 1
        if section and not section_id:
            row_warnings.append('secțiunea are titlu, dar sectionId este gol')
        if section_id and not section:
            row_warnings.append('sectionId este setat, dar titlul secțiunii este gol')
        if section_id:
            if section_id == ident:
                allowed_anchor = policy.get('allowSectionAnchorSelfId') and is_section_anchor(item, records)
                if not allowed_anchor:
                    row_warnings.append('sectionId indică propriul exercițiu')
            elif section_id not in outline:
                errors.append(f'{label}: sectionId {section_id} nu există în exerciții, secțiuni sau arbore')
            anchor = anchors.get(section_id)
            if anchor is not None:
                anchor_parent = str(anchor.get('parentId') or '').strip()
                anchor_section = str(anchor.get('section') or '').strip()
                if parent and anchor_parent and parent != anchor_parent:
                    row_warnings.append(f'sectionId {section_id} aparține capitolului {anchor_parent}')
                if section and anchor_section and section != anchor_section:
                    row_warnings.append(f'titlul secțiunii diferă de ancora {section_id}')
            section_titles.setdefault(section or '(fără titlu)', set()).add(section_id or '(gol)')
        if not str(item.get('prompt') or '').strip():
            row_warnings.append('enunțul este gol')
        else:
            color_warning = color_contradiction(item.get('prompt') or '', turn)
            if color_warning:
                row_warnings.append(color_warning)
        if is_needs_position_anchor(item):
            row_warnings.append('ancoră needs-position')
        if not str(item.get('note') or '').strip():
            row_warnings.append('observația este goală')
        after_id = str(item.get('afterId') or '').strip()
        if ident and after_id == ident:
            row_warnings.append('afterId indică propriul exercițiu')
        position = (fen, str(item.get('move') or '').strip())
        if fen and position[1]:
            if position in seen_positions:
                row_warnings.append(f'aceeași poziție și mutare ca {seen_positions[position]}')
            else:
                seen_positions[position] = label
        entries.append({
            'code': code,
            'id': ident,
            'turn': turn,
            'reviewStatus': 'accepted' if not row_warnings else 'revise',
            'warnings': row_warnings,
        })
        for warning in row_warnings:
            warnings.append(f'{label}: {warning}')

    numbers = sorted(int(match.group(1)) for code in seen_codes if (match := CODE_NUM.fullmatch(code)))
    if numbers:
        missing = [number for number in range(numbers[0], numbers[-1] + 1) if number not in set(numbers)]
        allowed = set(policy.get('allowedCodeGaps') or [])
        blocked = [number for number in missing if f'CX-{number:03d}' not in allowed]
        if blocked:
            shown = ', '.join(f'CX-{number:03d}' for number in blocked[:12])
            extra = '' if len(blocked) <= 12 else f' și încă {len(blocked) - 12}'
            warnings.append(f'lacune în șirul de coduri: {shown}{extra}')
    for title, ids in section_titles.items():
        if len(ids) > 1:
            warnings.append(f'secțiunea „{title}” are mai multe sectionId: {", ".join(sorted(ids))}')
    return {
        'count': len([item for item in exercises if isinstance(item, dict)]),
        'goals': goals,
        'levels': levels,
        'sections': sections_named,
        'errors': errors,
        'warnings': warnings,
        'entries': entries,
    }


def print_summary(path: Path, report: dict) -> None:
    print(f'Fișier: {path}')
    print(f'Intrări: {report.get("count", 0)}')
    goals = report.get('goals') or Counter()
    print('Obiective: ' + ', '.join(f'{key} {goals[key]}' for key in ('mate', 'advantage', 'nesetat') if goals[key]))
    levels = report.get('levels') or Counter()
    print('Dificultate: ' + ', '.join(f'{key} {levels[key]}' for key in ('easy', 'medium', 'hard', 'nesetat') if levels[key]))
    print('Secțiuni:')
    for name, count in (report.get('sections') or Counter()).most_common(12):
        print(f'  {count:3d}  {name}')
    errors = report.get('errors') or []
    warnings = report.get('warnings') or []
    print(f'Erori: {len(errors)}')
    for line in errors[:12]:
        print(f'  - {line}')
    if len(errors) > 12:
        print(f'  - și încă {len(errors) - 12}')
    print(f'Avertismente: {len(warnings)}')
    grouped = Counter(line.split(': ', 1)[1] if ': ' in line else line for line in warnings)
    for message, count in grouped.most_common(10):
        print(f'  - {count:3d}  {message}')


def main(argv: list[str]) -> int:
    source = Path(argv[1]).resolve() if len(argv) > 1 else DEFAULT_SOURCE
    if not source.is_file():
        print(f'Fișierul nu există: {source}', file=sys.stderr)
        return 2
    try:
        data = load_json(source)
    except json.JSONDecodeError as err:
        print(f'JSON invalid în {source}: {err}')
        return 1
    sections = []
    if DEFAULT_SECTIONS.is_file():
        try:
            stored = load_json(DEFAULT_SECTIONS)
            sections = stored.get('sections') if isinstance(stored, dict) else []
        except json.JSONDecodeError:
            sections = []
    report = audit(data, sections if isinstance(sections, list) else [], load_policy())
    print_summary(source, report)
    return 1 if report.get('errors') else 0


if __name__ == '__main__':
    sys.exit(main(sys.argv))
