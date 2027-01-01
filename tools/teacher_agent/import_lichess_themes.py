"""Import local de teme și puzzle-uri Lichess, ca pool de candidați.

Nu citește HTML. Nu scrie în train-authored.json și nu atinge draft_texts.json.
"""

from __future__ import annotations

import argparse
import csv
import hashlib
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
AGENT = Path(__file__).resolve().parent
THEME_MAP = AGENT / 'data' / 'lichess_themes.json'
OUT = AGENT / 'out'
DEFAULT_OUTPUT = OUT / 'imported_themes_candidates.json'
DEFAULT_POOL = OUT / 'lichess_pool_candidates.json'
AUTHORED = ROOT / 'web' / 'curriculum' / 'train-authored.json'
DRAFT_TEXTS = OUT / 'draft_texts.json'

UCI_MOVE = re.compile(r'^[a-h][1-8][a-h][1-8][qrbn]?$', re.IGNORECASE)
MATE_THEME = re.compile(r'(^mate$|^mateIn[1-5]$|Mate$)')

EXCLUDED_FROM_AUTOMATION = (
    'cx-014',
    'cx-015',
    'cx-026',
    'cx-098',
    'cx-099',
    'cx-100',
    'cx-101',
    'cx-102',
    'cx-104',
)
ALLOWED_CODE_GAPS = ('CX-103', 'CX-105')
UNNUMBERED_GAP = 'CX-024'

PROTECTED_OUTPUTS = {
    AUTHORED.resolve(),
    DRAFT_TEXTS.resolve(),
    (OUT / 'proposals.json').resolve(),
    (OUT / 'proposals.md').resolve(),
}

_CHESS = None
_CHESS_CHECKED = False
_WARNED_NO_CHESS = False


def file_digest(path: Path) -> str | None:
    if not path.is_file():
        return None
    return hashlib.sha256(path.read_bytes()).hexdigest()


def load_json(path: Path):
    return json.loads(path.read_text(encoding='utf-8'))


def load_theme_map(path: Path) -> dict[str, dict]:
    payload = load_json(path)
    themes = payload.get('themes') if isinstance(payload, dict) else payload
    if not isinstance(themes, list):
        raise ValueError(f'Catalogul de teme este invalid: {path}')
    mapped = {}
    for item in themes:
        if not isinstance(item, dict):
            continue
        key = str(item.get('key') or '').strip()
        if key:
            mapped[key] = item
    if not mapped:
        raise ValueError(f'Catalogul de teme este gol: {path}')
    return mapped


def parse_themes(raw: str) -> list[str]:
    return [part.strip() for part in str(raw or '').replace(',', ' ').split() if part.strip()]


def parse_theme_filter(raw: str) -> list[str]:
    if not str(raw or '').strip():
        return []
    seen = []
    for part in str(raw).replace(';', ',').split(','):
        key = part.strip()
        if key and key not in seen:
            seen.append(key)
    return seen


def python_chess_module():
    global _CHESS, _CHESS_CHECKED
    if not _CHESS_CHECKED:
        try:
            import chess
        except ImportError:
            _CHESS = None
        else:
            _CHESS = chess
        _CHESS_CHECKED = True
    return _CHESS


def warn_missing_chess() -> None:
    global _WARNED_NO_CHESS
    if _WARNED_NO_CHESS:
        return
    print(
        'Avertisment: python-chess lipsește. FEN-ul este verificat structural, iar conversia UCI → SAN rămâne unavailable.',
        file=sys.stderr,
    )
    _WARNED_NO_CHESS = True


def short_error(err: object, limit: int = 120) -> str:
    text = ' '.join(str(err or '').split())
    if len(text) <= limit:
        return text
    return text[: limit - 1] + '…'


def validate_fen_basic(fen: str) -> tuple[bool, str]:
    parts = str(fen or '').split()
    if len(parts) != 6:
        return False, 'FEN-ul nu are 6 câmpuri'
    ranks = parts[0].split('/')
    if len(ranks) != 8 or any(not rank for rank in ranks):
        return False, 'plasarea pieselor nu are 8 ranguri'
    if parts[1] not in ('w', 'b'):
        return False, 'culoarea la mutare nu este w sau b'
    return True, ''


def validate_fen(fen: str) -> tuple[bool, str, str]:
    chess = python_chess_module()
    if chess is None:
        valid, error = validate_fen_basic(fen)
        return valid, error, 'basic'
    try:
        board = chess.Board(fen)
    except ValueError as err:
        return False, short_error(err) or 'FEN invalid', 'python-chess'
    if hasattr(board, 'is_valid') and not board.is_valid():
        status = board.status() if hasattr(board, 'status') else 'invalid'
        return False, short_error(status) or 'FEN invalid', 'python-chess'
    return True, '', 'python-chess'


def convert_uci_to_san(fen: str, moves_uci: list[str], fen_valid: bool) -> tuple[list[str], str, str]:
    chess = python_chess_module()
    if chess is None:
        return [], 'unavailable', ''
    if not fen_valid:
        return [], 'error', 'FEN invalid'
    san_moves: list[str] = []
    try:
        board = chess.Board(fen)
        for uci in moves_uci:
            move = chess.Move.from_uci(uci)
            if move not in board.legal_moves:
                status = 'partial' if san_moves else 'error'
                return san_moves, status, f'mutare ilegală: {uci}'
            san_moves.append(board.san(move))
            board.push(move)
    except ValueError as err:
        status = 'partial' if san_moves else 'error'
        return san_moves, status, short_error(err) or 'conversie SAN eșuată'
    return san_moves, 'ok', ''


def goal_hint(themes: list[str]) -> str | None:
    if any(MATE_THEME.search(theme) for theme in themes):
        return 'mate'
    if 'crushing' in themes or 'advantage' in themes:
        return 'advantage'
    return None


def matched_themes(themes: list[str], wanted: list[str], catalog: dict[str, dict]) -> list[str]:
    catalog_keys = set(catalog)
    if wanted:
        wanted_set = set(wanted)
        return [theme for theme in themes if theme in wanted_set]
    return [theme for theme in themes if theme in catalog_keys]


def normalize_row(row: dict, wanted: list[str], catalog: dict[str, dict]) -> dict | None:
    puzzle_id = str(row.get('PuzzleId') or row.get('puzzleId') or '').strip()
    fen = str(row.get('FEN') or row.get('fen') or '').strip()
    moves_raw = str(row.get('Moves') or row.get('moves') or '').strip()
    themes = parse_themes(row.get('Themes') or row.get('themes') or '')
    if not puzzle_id or not fen or not moves_raw:
        return None
    moves_uci = [move.strip() for move in moves_raw.split() if move.strip()]
    if not moves_uci or any(not UCI_MOVE.match(move) for move in moves_uci):
        return None
    matched = matched_themes(themes, wanted, catalog)
    if wanted and not matched:
        return None
    rating_raw = str(row.get('Rating') or row.get('rating') or '').strip()
    try:
        rating = int(rating_raw) if rating_raw else None
    except ValueError:
        rating = None
    fen_valid, fen_error, fen_mode = validate_fen(fen)
    moves_san, conversion, san_error = convert_uci_to_san(fen, moves_uci, fen_valid)
    item = {
        'puzzleId': puzzle_id,
        'fen': fen,
        'fenValid': fen_valid,
        'fenCheckMode': fen_mode,
        'moves_uci': moves_uci,
        'moves_san': moves_san,
        'sanConversion': conversion,
        'rating': rating,
        'themes': themes,
        'matchedThemes': matched,
        'goal_hint': goal_hint(themes),
        'status': 'draft_candidate',
    }
    if fen_error:
        item['fenError'] = fen_error
    if san_error:
        item['sanError'] = san_error
    if fen_valid:
        item['diagram_fen'] = fen
        item['diagramStatus'] = 'ready'
    else:
        item['diagram_fen'] = ''
        item['diagramStatus'] = 'invalid'
    return item


def candidate_key(item: dict) -> tuple:
    moves = item.get('moves_uci') or []
    return (str(item.get('puzzleId') or ''), tuple(str(move) for move in moves))


def dedupe_candidates(candidates: list[dict]) -> list[dict]:
    unique = []
    seen = set()
    for item in candidates:
        key = candidate_key(item)
        if not key[0] or key in seen:
            continue
        seen.add(key)
        unique.append(item)
    return unique


def rating_in_range(item: dict, rating_min: int | None, rating_max: int | None) -> bool:
    rating = item.get('rating')
    if rating is None:
        return rating_min is None and rating_max is None
    if rating_min is not None and rating < rating_min:
        return False
    if rating_max is not None and rating > rating_max:
        return False
    return True


def read_candidates(
    csv_path: Path,
    wanted: list[str],
    catalog: dict[str, dict],
    limit: int,
    rating_min: int | None = None,
    rating_max: int | None = None,
) -> list[dict]:
    candidates = []
    with csv_path.open(encoding='utf-8', newline='') as handle:
        reader = csv.DictReader(handle)
        for row in reader:
            item = normalize_row(row, wanted, catalog)
            if item is None or not rating_in_range(item, rating_min, rating_max):
                continue
            candidates.append(item)
    unique = dedupe_candidates(candidates)
    return unique[:limit] if limit > 0 else unique


def assert_safe_output(path: Path) -> None:
    resolved = path.resolve()
    if resolved in PROTECTED_OUTPUTS:
        raise ValueError(f'Ieșirea protejată nu poate fi scrisă: {resolved}')


def candidate_counts(candidates: list[dict]) -> dict[str, int]:
    return {
        'total': len(candidates),
        'fenValid': sum(1 for item in candidates if item.get('fenValid') is True),
        'fenInvalid': sum(1 for item in candidates if item.get('fenValid') is not True),
        'sanOk': sum(1 for item in candidates if item.get('sanConversion') == 'ok'),
        'sanUnavailable': sum(1 for item in candidates if item.get('sanConversion') == 'unavailable'),
        'sanError': sum(1 for item in candidates if item.get('sanConversion') in ('error', 'partial')),
    }


def build_payload(
    csv_path: Path | None,
    wanted: list[str],
    catalog: dict[str, dict],
    limit: int,
    candidates: list[dict],
) -> dict:
    chess = python_chess_module()
    counts = candidate_counts(candidates)
    conversion = 'ok' if chess is not None else 'unavailable'
    if candidates:
        states = {item.get('sanConversion') for item in candidates}
        if states == {'ok'}:
            conversion = 'ok'
        elif 'unavailable' in states and states <= {'unavailable'}:
            conversion = 'unavailable'
        elif 'partial' in states or ('ok' in states and 'error' in states):
            conversion = 'partial'
        elif states == {'error'}:
            conversion = 'error'
        elif 'unavailable' in states:
            conversion = 'unavailable'
    unknown = [key for key in wanted if key not in catalog]
    fen_mode = 'python-chess' if chess is not None else 'basic'
    return {
        'kind': 'lichess-theme-candidates',
        'mode': 'import',
        'themeMap': str(THEME_MAP),
        'sourceCsv': str(csv_path) if csv_path else None,
        'themesFilter': wanted,
        'unknownThemes': unknown,
        'limit': limit,
        'pythonChess': chess is not None,
        'fenCheckMode': fen_mode,
        'sanConversion': conversion,
        'sanConversionNote': (
            'Mutările UCI au fost convertite în SAN cu python-chess.'
            if conversion == 'ok'
            else 'Conversia UCI → SAN este marcată explicit: python-chess nu este disponibil sau conversia a eșuat.'
        ),
        'counts': counts,
        'untouched': [
            'web/curriculum/train-authored.json',
            'tools/teacher_agent/out/draft_texts.json',
        ],
        'excludedFromAutomation': list(EXCLUDED_FROM_AUTOMATION),
        'allowedCodeGaps': list(ALLOWED_CODE_GAPS),
        'unnumberedGap': UNNUMBERED_GAP,
        'count': len(candidates),
        'candidates': candidates,
    }


def export_pool(candidates: list[dict]) -> dict:
    items = []
    seen = set()
    for item in candidates:
        if item.get('diagramStatus') != 'ready' or not item.get('diagram_fen'):
            continue
        key = candidate_key(item)
        if key in seen:
            continue
        seen.add(key)
        items.append({
            'id': item.get('puzzleId'),
            'diagramFen': item.get('diagram_fen'),
            'rating': item.get('rating'),
            'themes': list(item.get('themes') or []),
            'moves_uci': list(item.get('moves_uci') or []),
        })
    return {
        'source': 'imported_themes_candidates.json',
        'count': len(items),
        'items': items,
    }


def parse_args(argv: list[str] | None = None) -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description='Importă puzzle-uri Lichess dintr-un CSV local într-un pool de candidați. Nu modifică train-authored.json.',
    )
    parser.add_argument('--csv', default='', help='CSV local, de exemplu un extras din lichess_db_puzzle.csv.')
    parser.add_argument('--themes', default='', help='Teme canonice Lichess, separate prin virgulă. Exemplu: backRankMate,fork.')
    parser.add_argument('--limit', type=int, default=0, help='Număr maxim de candidați. 0 înseamnă fără plafon.')
    parser.add_argument('--rating-min', type=int, default=None, help='Rating minim, inclusiv. Implicit: fără prag.')
    parser.add_argument('--rating-max', type=int, default=None, help='Rating maxim, inclusiv. Implicit: fără prag.')
    parser.add_argument('--themes-file', default=str(THEME_MAP), help='Catalogul local de teme RO/EN/FR.')
    parser.add_argument('--out', default=str(DEFAULT_OUTPUT), help='Fișierul JSON de candidați din tools/teacher_agent/out/.')
    parser.add_argument('--pool-out', default=str(DEFAULT_POOL), help='Exportul de pool cu diagramFen, rating, themes și moves_uci.')
    return parser.parse_args(argv)


def main(argv: list[str] | None = None) -> int:
    args = parse_args(argv)
    theme_path = Path(args.themes_file).resolve()
    output = Path(args.out).resolve()
    pool_output = Path(args.pool_out).resolve()
    if not theme_path.is_file():
        print(f'Catalogul de teme nu există: {theme_path}', file=sys.stderr)
        return 2
    try:
        catalog = load_theme_map(theme_path)
        assert_safe_output(output)
        assert_safe_output(pool_output)
    except (OSError, ValueError, json.JSONDecodeError) as err:
        print(str(err), file=sys.stderr)
        return 2

    wanted = parse_theme_filter(args.themes)
    csv_path = Path(args.csv).resolve() if str(args.csv).strip() else None
    if csv_path is not None and not csv_path.is_file():
        print(f'CSV-ul nu există: {csv_path}', file=sys.stderr)
        return 2

    if python_chess_module() is None:
        warn_missing_chess()

    before_authored = file_digest(AUTHORED)
    before_drafts = file_digest(DRAFT_TEXTS)
    candidates = read_candidates(
        csv_path,
        wanted,
        catalog,
        args.limit,
        args.rating_min,
        args.rating_max,
    ) if csv_path else []
    payload = build_payload(csv_path, wanted, catalog, args.limit, candidates)
    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_text(json.dumps(payload, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    pool_payload = export_pool(candidates)
    pool_output.parent.mkdir(parents=True, exist_ok=True)
    pool_output.write_text(json.dumps(pool_payload, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')

    after_authored = file_digest(AUTHORED)
    after_drafts = file_digest(DRAFT_TEXTS)
    counts = payload['counts']
    print(f'Catalog: {theme_path}')
    print(f'Teme în catalog: {len(catalog)}')
    print(f'CSV: {csv_path if csv_path else "niciunul"}')
    print(f'Filtru teme: {", ".join(wanted) if wanted else "niciunul"}')
    print(f'Candidați: {len(candidates)}')
    print(f'Verificare FEN: {payload["fenCheckMode"]}')
    print(f'Conversie SAN: {payload["sanConversion"]}')
    print(
        'Contoare: '
        f'total={counts["total"]} '
        f'fenValid={counts["fenValid"]} '
        f'fenInvalid={counts["fenInvalid"]} '
        f'sanOk={counts["sanOk"]} '
        f'sanUnavailable={counts["sanUnavailable"]} '
        f'sanError={counts["sanError"]}'
    )
    print(f'Scris în: {output}')
    print(f'Pool: {pool_output} ({pool_payload["count"]})')
    if before_authored != after_authored:
        print('train-authored.json s-a schimbat în timpul importului.', file=sys.stderr)
        return 1
    if before_drafts != after_drafts:
        print('draft_texts.json s-a schimbat în timpul importului.', file=sys.stderr)
        return 1
    print('train-authored.json: neatins')
    print('draft_texts.json: neatins')
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
