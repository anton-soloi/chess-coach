# Agentul pentru Profesor

Pasul 1 este strict read-only. Validatorul citește `web/curriculum/train-authored.json` și raportează. Nu rescrie exercițiile, nu propune mutări în fișierul sursă și nu atinge UI-ul.

Contractul unui exercițiu validat este în `schema.json`. Câmpurile `turn`, `reviewStatus` și `warnings` sunt produse de audit. Ele nu există încă în fișierul de exerciții.

## Rulare

Din rădăcina repo-ului:

```text
python tools/teacher_agent/validate_authored.py
```

Poți indica alt fișier, tot doar pentru citire:

```text
python tools/teacher_agent/validate_authored.py web/curriculum/train-authored.json
```

Codul de ieșire este `0` când nu există erori structurale. Avertismentele didactice nu schimbă codul de ieșire. Un JSON invalid sau o eroare structurală întoarce `1`.
