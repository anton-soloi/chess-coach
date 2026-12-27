"""Triere dry-run pentru exercițiile Train autorate.

Implicit nu scrie în web/curriculum/train-authored.json.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import sys
from collections import defaultdict
from pathlib import Path

from proposals import apply_proposals, build_proposals, draft_texts_payload, merge_approvals, render_markdown
from validate_authored import (
    DEFAULT_SECTIONS,
    DEFAULT_SOURCE,
    STRICT_POLICY,
    audit,
    load_json,
    load_policy,
)

OUT = Path(__file__).resolve().parent / 'out'
DRAFT_TEXTS = OUT / 'draft_texts.json'

CATEGORIES = (
    ('anchors', 'zgomot structural / ancore'),
    ('needsPosition', 'ancore needs-position'),
    ('codeGaps', 'lacune de cod'),
    ('metadata', 'metadate lipsă'),
    ('texts', 'texte didactice lipsă'),
    ('structure', 'structură'),
    ('risks', 'riscuri'),
    ('other', 'altele'),
)


def file_digest(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def load_sections() -> list:
    if not DEFAULT_SECTIONS.is_file():
        return []
    try:
        stored = load_json(DEFAULT_SECTIONS)
    except json.JSONDecodeError:
        return []
    sections = stored.get('sections') if isinstance(stored, dict) else []
    return sections if isinstance(sections, list) else []


def category_for(message: str) -> str:
    if 'ancoră needs-position' in message:
        return 'needsPosition'
    if 'sectionId indică propriul exercițiu' in message or 'afterId indică propriul exercițiu' in message:
        return 'anchors'
    if 'lacune în șirul de coduri' in message:
        return 'codeGaps'
    if 'difficulty' in message or message.endswith('goal lipsește sau nu este mate/advantage') or 'goal lipsește' in message:
        return 'metadata'
    if 'enunțul este gol' in message or 'observația este goală' in message:
        return 'texts'
    if 'sectionId' in message or 'secțiunea' in message or 'parentId' in message or 'ancestors' in message:
        return 'structure'
    if (
        'mutarea lipsește' in message
        or 'aceeași poziție' in message
        or 'nu este SAN' in message
        or 'FEN-ul dă mutarea' in message
    ):
        return 'risks'
    return 'other'


def group_warnings(warnings: list[str]) -> dict[str, list[str]]:
    grouped = defaultdict(list)
    for line in warnings:
        grouped[category_for(line)].append(line)
    return grouped


def allowed_gaps(data, policy) -> list[str]:
    codes = []
    for item in data.get('exercises') or []:
        code = str(item.get('code') or '')
        if code.startswith('CX-') and code[3:].isdigit():
            codes.append(int(code[3:]))
    if not codes:
        return []
    missing = [f'CX-{number:03d}' for number in range(min(codes), max(codes) + 1) if number not in set(codes)]
    allowed = set(policy.get('allowedCodeGaps') or [])
    return [code for code in missing if code in allowed]


def print_groups(title: str, grouped: dict[str, list[str]]) -> None:
    print(title)
    for key, label in CATEGORIES:
        rows = grouped.get(key) or []
        print(f'  {label}: {len(rows)}')
        for line in rows[:4]:
            print(f'    - {line}')
        if len(rows) > 4:
            print(f'    - și încă {len(rows) - 4}')


def write_outputs(payload: dict) -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / 'proposals.json').write_text(json.dumps(payload, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    (OUT / 'proposals.md').write_text(render_markdown(payload), encoding='utf-8')
    DRAFT_TEXTS.write_text(json.dumps(draft_texts_payload(payload), ensure_ascii=False, indent=2) + '\n', encoding='utf-8')


def confirm_apply(flag: str) -> bool:
    if flag == 'DA':
        return True
    if not sys.stdin.isatty():
        return False
    try:
        typed = input('Scrie DA pentru a completa doar câmpurile goale din train-authored.json: ').strip()
    except EOFError:
        return False
    return typed == 'DA'


def load_reviewed_drafts() -> dict | None:
    if not DRAFT_TEXTS.is_file():
        return None
    try:
        stored = load_json(DRAFT_TEXTS)
    except json.JSONDecodeError:
        return None
    return stored if isinstance(stored, dict) else None


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description='Triere dry-run pentru Agentul de Profesor')
    parser.add_argument('source', nargs='?', default=str(DEFAULT_SOURCE))
    parser.add_argument('--apply', action='store_true', help='Cere confirmare înainte de orice scriere în train-authored.json')
    parser.add_argument('--confirm', default='', help='Confirmare explicită pentru --apply. Valoarea acceptată este DA.')
    parser.add_argument(
        '--tranche',
        choices=('texts', 'markers'),
        default='',
        help='Aplică doar textele aprobate sau doar marcajele de duplicate/revizie.',
    )
    parser.add_argument('--field', default='', help='La --tranche texts, aplică doar câmpul cerut: prompt, note, goal sau difficulty.')
    parser.add_argument('--section', default='', help='Aplică doar intrările din secțiunea sau sectionId cerut.')
    parser.add_argument('--parent', default='', help='Aplică doar intrările cu parentId cerut.')
    args = parser.parse_args(argv)

    source = Path(args.source).resolve()
    if not source.is_file():
        print(f'Fișierul nu există: {source}', file=sys.stderr)
        return 2
    before_digest = file_digest(source)
    try:
        data = load_json(source)
    except json.JSONDecodeError as err:
        print(f'JSON invalid în {source}: {err}')
        return 1

    sections = load_sections()
    policy = load_policy()
    before = audit(data, sections, STRICT_POLICY)
    after = audit(data, sections, policy)
    exercises = data.get('exercises') if isinstance(data, dict) else []
    previous = load_reviewed_drafts()
    payload = build_proposals(exercises if isinstance(exercises, list) else [], previous)
    payload = merge_approvals(payload, previous)
    payload['source'] = str(source)
    payload['warningsBefore'] = len(before.get('warnings') or [])
    payload['warningsAfterPolicy'] = len(after.get('warnings') or [])
    reviewed = previous if args.apply else None
    if not args.apply:
        write_outputs(payload)

    print(f'Fișier: {source}')
    print('Mod: dry-run')
    print(f'Avertismente înainte de politica de excepții: {payload["warningsBefore"]}')
    print(f'Avertismente după politica de excepții: {payload["warningsAfterPolicy"]}')
    gaps = allowed_gaps(data if isinstance(data, dict) else {}, policy)
    print('Lacune de cod permise: ' + (', '.join(gaps) if gaps else 'niciuna'))
    print_groups('Triere după politică:', group_warnings(after.get('warnings') or []))
    print(f'Decizii de duplicate: {len(payload["duplicateDecisions"])}')
    for group in payload['duplicateDecisions']:
        print(f'  - {group["title"]}: {group["decision"]}')
    print(f'Ancore needs-position: {len(payload["needsPositionAnchors"])}')
    for item in payload['needsPositionAnchors']:
        print(f'  - {item["code"]} ({item["id"]}): {item["move"]} | {item["fen"]}')
    print(f'Revizie manuală: {len(payload["manualReview"])}')
    for item in payload['manualReview']:
        print(f'  - {item["code"]} ({item["id"]})')
    print(f'Schițe generate: {len(payload["drafts"])}')
    print(f'Schițe reținute: {len(payload["heldDrafts"])}')
    if not args.apply:
        print(f'Scrise în: {OUT / "proposals.json"}')
        print(f'Scrise în: {OUT / "proposals.md"}')
        print(f'Scrise în: {DRAFT_TEXTS}')

    if args.apply:
        if source != DEFAULT_SOURCE.resolve():
            print('Aplicarea este permisă doar pe fișierul implicit train-authored.json.')
            return 2
        if args.field and args.field not in ('prompt', 'note', 'goal', 'difficulty'):
            print('Câmpul --field trebuie să fie prompt, note, goal sau difficulty.')
            print('Aplicare oprită. train-authored.json a rămas nemodificat.')
            return 2
        if args.tranche not in ('texts', 'markers'):
            print('Aplicarea cere --tranche texts sau --tranche markers.')
            print('Aplicare oprită. train-authored.json a rămas nemodificat.')
        elif not confirm_apply(args.confirm):
            print('Aplicare oprită. train-authored.json a rămas nemodificat.')
        else:
            if reviewed is None:
                print('Lipsește tools/teacher_agent/out/draft_texts.json. Aplicare oprită.')
                print('train-authored.json: nemodificat')
                return 2
            changed = apply_proposals(
                data,
                reviewed,
                args.tranche,
                field=args.field,
                section=args.section,
                parent=args.parent,
            )
            if changed:
                source.write_text(json.dumps(data, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
            print(f'Tranșă: {args.tranche}')
            if args.field:
                print(f'Câmp: {args.field}')
            if args.section:
                print(f'Secțiune: {args.section}')
            if args.parent:
                print(f'Capitol: {args.parent}')
            print(f'Câmpuri completate: {changed}')
    if file_digest(source) != before_digest and not args.apply:
        print('Fișierul sursă s-a schimbat în timpul rulării dry-run.', file=sys.stderr)
        return 1
    if not args.apply:
        print('train-authored.json: nemodificat')
    elif file_digest(source) == before_digest:
        print('train-authored.json: nemodificat')
    return 1 if after.get('errors') else 0


if __name__ == '__main__':
    sys.exit(main())
