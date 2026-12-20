#!/usr/bin/env python3
"""Filtrează un CSV local de puzzle-uri Lichess într-un JSON mic, pe temele din web/train-exercises.js.

Nu descarcă nimic. CSV-ul rămâne pe disc, iar aplicația încarcă doar JSON-ul rezultat.

Straturile sunt ferestre de 100 Elo, de jos în sus, începând cu 1000-1099.
O diagramă intră într-un singur strat și într-un singur procedeu. Pe măsură ce
ratingul crește, densitatea (câte diagrame păstrăm pe temă) scade: diagramele
devin mai rare, iar fiecare poartă, de obicei, mai multe etichete.

Rulare pe exemplul din repository:

    python scripts/sort_lichess_puzzles.py scripts/fixtures/lichess_puzzles_sample.csv -o web/curriculum/lichess-curated.json

Verificare fără să scrii fișierul:

    python scripts/sort_lichess_puzzles.py --self-test

Pe baza mare, aceleași straturi (1000-1099 … 1800-1899):

    python scripts/sort_lichess_puzzles.py lichess_db_puzzle.csv -o web/curriculum/lichess-curated.json
"""

from __future__ import annotations

import argparse
import csv
import json
import re
import sys
from collections import defaultdict
from datetime import datetime, timezone
from pathlib import Path

# Prima fereastră este 1000-1099. Ultima fereastră implicită este 1800-1899,
# ca ratingul 1800, acceptat de filtrul vechi, să rămână într-un strat întreg.
RATING_MIN = 1000
RATING_MAX = 1899
BAND_WIDTH = 100

# Densitatea este plafonul de diagrame pe temă, în interiorul unui strat.
# 1000-1099 păstrează DENSITY_BASE. Fiecare strat cu 100 Elo mai sus păstrează
# cu DENSITY_STEP mai puține, dar nu sub DENSITY_FLOOR. Scăderea ține loc de
# repetiție: sus sunt mai puține diagrame bune, și fiecare acoperă mai multe procedee.
DENSITY_BASE = 100
DENSITY_STEP = 10
DENSITY_FLOOR = 20

# Primul procedeu definitoriu este prima intrare de aici ale cărei etichete
# sunt toate prezente. Ordinea este didactică: tiparul concret înaintea
# categoriei largi. Nu este ordinea mutărilor din soluție.
THEME_PRIORITY = [
    ('back-rank', 'Back-Rank Mate', ('backRankMate',)),
    ('hook', 'Hook Mate', ('hookMate',)),
    ('anastasia', "Anastasia's Mate", ('anastasiaMate',)),
    ('smothered', 'Smothered Mate', ('smotheredMate',)),
    ('double-bishop', 'Double Bishop Mate', ('doubleBishopMate',)),
    ('boden', "Boden's Mate", ('bodenMate',)),
    ('arabian', 'Arabian Mate', ('arabianMate',)),
    ('dovetail', 'Dovetail Mate', ('dovetailMate',)),
    ('opera', 'Opera Mate', ('operaMate',)),
    ('epaulette', 'Epaulette Mate', ('epauletteMate',)),
    ('fork', 'Furculiță', ('fork',)),
    ('discovery', 'Șah prin descoperire', ('discoveredAttack',)),
    ('deflection', 'Deflecție', ('deflection',)),
    ('rook-mate', 'Mat cu turnul', ('mate', 'rookEndgame')),
    ('sac-h7', 'Sacrificiu', ('sacrifice',)),
]

# Teme din train-exercises.js fără etichetă Lichess sigură. Se adaugă deasupra când apare una.
UNMAPPED = (
    'blind-swine',
    'balestra',
    'corner',
    'morphy',
    'pillsbury',
    'damiano',
    'lolli',
    'anderssen',
    'cozio',
    'swallow',
    'pawn-mate',
    'overload',
    'active-king',
    'check-pawn',
    'check-knight',
    'check-bishop',
    'check-rook',
    'check-queen',
)

DEFINING_PROCEDURE = (
    'Primul procedeu definitoriu este prima temă din themeMap ale cărei etichete '
    'Lichess sunt toate prezente. Etichetele acoperă poziția și continuarea mutărilor; '
    'celelalte procedee rămân în allThemes și nu deschid o a doua încadrare.'
)

UCI_MOVE = re.compile(r'^[a-h][1-8][a-h][1-8][qrbn]?$', re.IGNORECASE)
ROOT = Path(__file__).resolve().parents[1]
FIXTURE = ROOT / 'scripts' / 'fixtures' / 'lichess_puzzles_sample.csv'


def diagram_key(fen):
    """Poziția desenată, fără contoarele de mutare.

    Aceeași diagramă înseamnă același plasament, aceeași parte la mutare,
    aceleași rocări și același en-passant. Ceasul de semi-mutări nu deschide
    o diagramă nouă. PuzzleId-ul rămâne, separat, cheia rândului din CSV.
    """
    return ' '.join(fen.split()[:4])


def band_start(rating):
    return (int(rating) // BAND_WIDTH) * BAND_WIDTH


def band_label(start):
    return f'{start}-{start + BAND_WIDTH - 1}'


def band_starts(rating_min, rating_max):
    if rating_max < rating_min:
        return []
    first = band_start(rating_min)
    last = band_start(rating_max)
    return list(range(first, last + 1, BAND_WIDTH))


def density_for(start, base=DENSITY_BASE):
    """Câte diagrame pe temă încăpem în stratul care începe la `start`."""
    steps = max(0, (int(start) - RATING_MIN) // BAND_WIDTH)
    raw = int(base) - steps * DENSITY_STEP
    if int(base) <= DENSITY_FLOOR:
        return max(0, int(base))
    return max(DENSITY_FLOOR, raw)


def primary_theme(tags):
    """Întoarce primul procedeu definitoriu, sau ('', '') dacă niciunul nu se potrivește.

    Lichess pune în Themes toate procedeele văzute în poziție și în continuarea
    mutărilor. Scriptul nu parcurge linia ca să afle care procedeu apare la
    prima mutare: „primul” înseamnă primul din THEME_PRIORITY, nu primul în timp.

    O diagramă etichetată backRankMate și fork este deci back-rank. Furculița
    rămâne vizibilă în allThemes, dar nu mai produce o a doua diagramă, nici
    în același strat, nici într-unul superior. La rating mare aceeași regulă
    se aplică nealterată, chiar dacă lista de etichete este mai lungă.
    """
    owned = set(tags)
    for theme, label, required in THEME_PRIORITY:
        if all(tag in owned for tag in required):
            return theme, label
    return '', ''


def read_rows(path):
    with path.open(newline='', encoding='utf-8-sig') as handle:
        reader = csv.DictReader(handle)
        for row in reader:
            yield {key: (value or '').strip() for key, value in row.items() if key}


def candidate(row, rating_min, rating_max):
    """Validează un rând. Nu consumă PuzzleId-ul dacă rândul nu e acceptabil.

    Deduplicarea după PuzzleId brut se face în curate(), pe primul rând care
    trece de aici. Un rând invalid sau în afara ferestrei nu blochează un
    duplicat ulterior, la fel ca filtrul anterior.
    """
    puzzle_id = row.get('PuzzleId') or row.get('id') or ''
    fen = row.get('FEN') or row.get('fen') or ''
    moves = row.get('Moves') or row.get('moves') or ''
    themes = (row.get('Themes') or row.get('themes') or '').split()
    if not puzzle_id or len(fen.split()) < 2:
        return None
    tokens = [token.lower() for token in moves.split() if UCI_MOVE.match(token)]
    if len(tokens) < 2 or len(tokens) != len(moves.split()):
        return None
    try:
        rating = int(float(row.get('Rating') or row.get('rating') or ''))
    except ValueError:
        return None
    if rating < rating_min or rating > rating_max:
        return None
    theme, label = primary_theme(themes)
    if not theme:
        return None
    stored_id = puzzle_id if puzzle_id.startswith('lichess-') else f'lichess-{puzzle_id}'
    return {
        'id': stored_id,
        'rawId': puzzle_id,
        'fen': fen,
        'moves': ' '.join(tokens),
        'rating': rating,
        'band': band_label(band_start(rating)),
        'theme': theme,
        'label': label,
        'allThemes': themes,
        'source': 'lichess',
    }


def curate(rows, rating_min=RATING_MIN, rating_max=RATING_MAX, limit=DENSITY_BASE):
    """Repartizează diagramele pe straturi, de jos în sus.

    Un PuzzleId brut intră o singură dată: primul rând valid din CSV. În plus,
    o diagramă (cheie FEN, fără ceas) emisă într-un strat inferior nu mai poate
    ieși mai sus, nici măcar cu alt PuzzleId. În interiorul stratului, la
    aceeași diagramă câștigă procedeul mai din față în THEME_PRIORITY; ratingul
    doar ordonează copiile aceluiași procedeu și taie ce trece de densitate.

    Diagramele tăiate de densitate nu sunt promovate în stratul următor.
    Ratingul lor le ține în stratul propriu, iar stratul superior nu le reia.
    """
    seen_ids = set()
    buckets = defaultdict(lambda: defaultdict(list))
    for row in rows:
        puzzle_id = row.get('PuzzleId') or row.get('id') or ''
        if not puzzle_id or puzzle_id in seen_ids:
            continue
        puzzle = candidate(row, rating_min, rating_max)
        if not puzzle:
            continue
        seen_ids.add(puzzle_id)
        buckets[band_start(puzzle['rating'])][puzzle['theme']].append(puzzle)

    emitted_ids = set()
    emitted_fens = set()
    puzzles = []
    for start in band_starts(rating_min, rating_max):
        cap = density_for(start, limit)
        for theme, _label, _tags in THEME_PRIORITY:
            group = sorted(
                buckets[start].get(theme, []),
                key=lambda item: (item['rating'], item['id']),
            )
            kept = 0
            for puzzle in group:
                if kept >= cap:
                    break
                diagram = diagram_key(puzzle['fen'])
                if puzzle['rawId'] in emitted_ids or diagram in emitted_fens:
                    continue
                emitted_ids.add(puzzle['rawId'])
                emitted_fens.add(diagram)
                puzzles.append({key: value for key, value in puzzle.items() if key != 'rawId'})
                kept += 1
    return puzzles


def layer_report(puzzles, rating_min, rating_max, limit):
    grouped = defaultdict(lambda: defaultdict(list))
    for puzzle in puzzles:
        grouped[puzzle['band']][puzzle['theme']].append(puzzle)
    layers = []
    for start in band_starts(rating_min, rating_max):
        label = band_label(start)
        themes = {}
        items = []
        for theme, _label, _tags in THEME_PRIORITY:
            count = len(grouped[label][theme])
            if count:
                themes[theme] = count
            items.extend(grouped[label][theme])
        procedures = sum(len(puzzle['allThemes']) for puzzle in items)
        layers.append({
            'band': label,
            'ratingMin': max(start, rating_min),
            'ratingMax': min(start + BAND_WIDTH - 1, rating_max),
            'density': density_for(start, limit),
            'count': len(items),
            'meanProcedures': round(procedures / len(items), 2) if items else 0,
            'themes': themes,
        })
    return layers


def document(puzzles, rating_min, rating_max, limit):
    return {
        'kind': 'chesscoach-lichess-curated',
        'version': 2,
        'source': 'lichess',
        'generatedAt': datetime.now(timezone.utc).replace(microsecond=0).isoformat(),
        'definingProcedure': DEFINING_PROCEDURE,
        'filters': {
            'ratingMin': rating_min,
            'ratingMax': rating_max,
            'bandWidth': BAND_WIDTH,
            'densityBase': limit,
            'densityStep': DENSITY_STEP,
            'densityFloor': DENSITY_FLOOR,
        },
        'layers': layer_report(puzzles, rating_min, rating_max, limit),
        'themeMap': [
            {'theme': theme, 'label': label, 'lichess': list(tags)}
            for theme, label, tags in THEME_PRIORITY
        ],
        'unmappedThemes': list(UNMAPPED),
        'puzzles': puzzles,
    }


def write_json(path, payload):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(payload, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')


def summarize(puzzles, rating_min=RATING_MIN, rating_max=RATING_MAX, limit=DENSITY_BASE):
    lines = [f'{len(puzzles)} diagrame']
    for layer in layer_report(puzzles, rating_min, rating_max, limit):
        lines.append(
            f"{layer['band']} · densitate {layer['density']} · {layer['count']} diagrame · "
            f"procedee/diagramă {layer['meanProcedures']:.2f}"
        )
        for theme, count in layer['themes'].items():
            lines.append(f'  {theme}: {count}')
    return '\n'.join(lines)


def self_test():
    puzzles = curate(read_rows(FIXTURE), 600, 1350)
    by_id = {puzzle['id']: puzzle for puzzle in puzzles}
    back_rank = [puzzle for puzzle in puzzles if puzzle['theme'] == 'back-rank']
    bands = {puzzle['band'] for puzzle in puzzles}
    checks = [
        'lichess-br-a' in by_id and by_id['lichess-br-a']['theme'] == 'back-rank',
        by_id['lichess-br-a']['band'] == '700-799',
        'lichess-brfork' not in by_id and 'lichess-br-d' not in by_id and 'lichess-br-e' not in by_id,
        'lichess-fork1' in by_id and by_id['lichess-fork1']['theme'] == 'fork',
        'lichess-disc1' in by_id and by_id['lichess-disc1']['theme'] == 'discovery',
        'lichess-defl1' in by_id and by_id['lichess-defl1']['theme'] == 'deflection',
        'lichess-defl1' in by_id and by_id['lichess-defl1']['band'] == '1000-1099',
        'high' not in by_id and 'lichess-high' not in by_id and 'low' not in by_id and 'mix' not in by_id,
        [puzzle['rating'] for puzzle in back_rank] == sorted(puzzle['rating'] for puzzle in back_rank),
        by_id['lichess-br-a']['source'] == 'lichess' and by_id['lichess-br-a']['moves'].startswith('a7a6'),
        len(by_id) == len(puzzles),
        len({diagram_key(puzzle['fen']) for puzzle in puzzles}) == len(puzzles),
        all(puzzle['id'].startswith('lichess-') for puzzle in puzzles),
        '600-699' not in bands and '2000-2099' not in bands,
    ]
    if not all(checks):
        raise SystemExit('self-test eșuat')
    capped = curate(read_rows(FIXTURE), 600, 1350, limit=1)
    low_band = [puzzle for puzzle in capped if puzzle['band'] == '700-799' and puzzle['theme'] == 'back-rank']
    if len(low_band) != 1 or low_band[0]['id'] != 'lichess-br-a':
        raise SystemExit('densitatea pe strat nu păstrează diagrama cea mai ușoară')
    if sum(1 for puzzle in capped if puzzle['theme'] == 'back-rank') < 2:
        raise SystemExit('straturile superioare nu își păstrează diagrama proprie')
    if density_for(1000) != 100 or density_for(1500) != 50 or density_for(1800) != 20 or density_for(2200) != 20:
        raise SystemExit('scara de densitate nu scade odată cu ratingul')

    shared_fen = '6k1/p4ppp/8/8/8/8/8/1R2K3 b - - 0 1'
    synthetic = [
        {'PuzzleId': 'low', 'FEN': shared_fen, 'Moves': 'a7a6 b1b8', 'Rating': '1050', 'Themes': 'backRankMate fork mate'},
        {'PuzzleId': 'highsame', 'FEN': '6k1/p4ppp/8/8/8/8/8/1R2K3 b - - 7 24', 'Moves': 'a7a6 b1b8', 'Rating': '1550', 'Themes': 'fork discoveredAttack'},
        {'PuzzleId': 'dup', 'FEN': '4k3/8/8/8/8/8/8/4K3 w - - 0 1', 'Moves': 'e1d1 e8d8', 'Rating': '1120', 'Themes': 'fork'},
        {'PuzzleId': 'dup', 'FEN': '4k3/8/8/8/8/8/8/4K3 w - - 0 1', 'Moves': 'e1e2 e8e7', 'Rating': '1010', 'Themes': 'fork'},
        {'PuzzleId': 'badmove', 'FEN': '4k3/8/8/8/8/8/8/4K3 w - - 0 1', 'Moves': 'e1d1 ZZ', 'Rating': '1300', 'Themes': 'fork'},
        {'PuzzleId': 'badfen', 'FEN': 'not-a-fen', 'Moves': 'e1d1 e8d8', 'Rating': '1300', 'Themes': 'fork'},
        {'PuzzleId': 'multi', 'FEN': '4k3/3q4/8/8/6N1/8/8/6K1 b - - 0 1', 'Moves': 'd7d5 g4f6', 'Rating': '1710', 'Themes': 'sacrifice deflection discoveredAttack fork'},
        {'PuzzleId': 'cut-a', 'FEN': '8/8/8/8/8/8/7k/7K w - - 0 1', 'Moves': 'h1g2 h2g3', 'Rating': '1510', 'Themes': 'fork'},
        {'PuzzleId': 'cut-b', 'FEN': '8/8/8/8/8/8/6k1/6K1 w - - 0 1', 'Moves': 'g1f2 g2f3', 'Rating': '1540', 'Themes': 'fork'},
        {'PuzzleId': 'cut-c', 'FEN': '8/8/8/8/8/8/5k2/5K2 w - - 0 1', 'Moves': 'f1e2 f2e3', 'Rating': '1580', 'Themes': 'fork'},
    ]
    curated = curate(synthetic, 1000, 1899, limit=2)
    got = {puzzle['id']: puzzle for puzzle in curated}
    if got['lichess-low']['theme'] != 'back-rank' or got['lichess-low']['band'] != '1000-1099':
        raise SystemExit('procedeul definitoriu nu bate etichetele secundare')
    if 'lichess-highsame' in got:
        raise SystemExit('același FEN a urcat într-un strat superior')
    if got.get('lichess-dup', {}).get('rating') != 1120 or got['lichess-dup']['band'] != '1100-1199':
        raise SystemExit('deduplicarea după PuzzleId nu păstrează primul rând valid')
    if 'lichess-badmove' in got or 'lichess-badfen' in got:
        raise SystemExit('validarea FEN sau UCI a lăsat un rând invalid')
    if got['lichess-multi']['theme'] != 'fork' or got['lichess-multi']['band'] != '1700-1799':
        raise SystemExit('ordinea didactică nu fixează procedeul când sunt mai multe etichete')
    if len(got['lichess-multi']['allThemes']) != 4:
        raise SystemExit('etichetele suplimentare nu rămân în allThemes')
    kept_cuts = [puzzle['id'] for puzzle in curated if puzzle['id'] in {'lichess-cut-a', 'lichess-cut-b', 'lichess-cut-c'}]
    if kept_cuts != ['lichess-cut-a', 'lichess-cut-b']:
        raise SystemExit('peste densitate, diagramele nu sunt tăiate de jos în sus')
    ids = [puzzle['id'] for puzzle in curated]
    if len(ids) != len(set(ids)):
        raise SystemExit('un id a fost emis de două ori')
    print(f'self-test ok ({len(puzzles)} diagrame în exemplu)')


def main(argv):
    parser = argparse.ArgumentParser(description='Sortează un CSV Lichess pe straturi Elo și pe temele Caïssa.')
    parser.add_argument('csv', nargs='?', help='CSV local, cu coloanele PuzzleId, FEN, Moves, Rating, Themes')
    parser.add_argument('-o', '--output', help='JSON-ul curat, de exemplu web/curriculum/lichess-curated.json')
    parser.add_argument('--min', type=int, default=RATING_MIN)
    parser.add_argument('--max', type=int, default=RATING_MAX)
    parser.add_argument('--limit', type=int, default=DENSITY_BASE, help='densitatea de pornire, pe temă, în stratul 1000-1099')
    parser.add_argument('--self-test', action='store_true', help='verifică exemplul mic din scripts/fixtures')
    args = parser.parse_args(argv)
    if args.self_test:
        self_test()
        return 0
    if not args.csv:
        parser.error('lipsește calea către CSV')
    source = Path(args.csv)
    puzzles = curate(read_rows(source), args.min, args.max, args.limit)
    print(summarize(puzzles, args.min, args.max, args.limit))
    if args.output:
        payload = document(puzzles, args.min, args.max, args.limit)
        write_json(Path(args.output), payload)
        print(args.output)
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
