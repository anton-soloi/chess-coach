# Agentul pentru Profesor

Pasul 1 este strict read-only. Validatorul citește `web/curriculum/train-authored.json` și raportează. Nu rescrie exercițiile, nu propune mutări în fișierul sursă și nu atinge UI-ul.

Contractul unui exercițiu validat este în `schema.json`. Câmpurile `turn`, `reviewStatus` și `warnings` sunt produse de audit. Ele nu există încă în fișierul de exerciții.

Politica de excepții stă în `exceptions.json`. Ancorele cu `sectionId` egal cu propriul id nu mai produc avertisment când au copii sau sunt singurul membru al unei secțiuni cu titlu. Lacunele `CX-103` și `CX-105` sunt permise.

Schițele din finalurile de pioni sunt marcate în sursă cu `status` și `agentReady`. `needs-position` și `agentReady: false` înseamnă schiță. `ready` și `agentReady: true` înseamnă exercițiu pregătit. Ancora de secțiune are `sectionId` egal cu propriul `id`. Ancorele cu `agentReady: false` sunt raportate separat, cu FEN-ul și mutarea lor curentă.

Validatorul compară formula de sarcină din enunț (`Albul mută` / `Negrul mută`) cu `w` sau `b` din FEN. O contradicție este avertisment de risc.

## Rulare

Din rădăcina repo-ului, în PowerShell:

```text
python tools/teacher_agent/validate_authored.py
python tools/teacher_agent/triage.py
```

`triage.py` rulează implicit în dry-run. Scrie propunerile în `tools/teacher_agent/out/` (`proposals.json`, `proposals.md`, `draft_texts.json`) și nu modifică `train-authored.json`.

Duplicatele se calculează dinamic după FEN și mutare, doar când există cel puțin doi membri. Un grup din raportul anterior care a dispărut sau s-a rupt este marcat `resolved`. Revizia manuală cuprinde cazurile explicite `cx-014` și `cx-015`, plus membrii duplicatelor active detectate la rulare. Lista efectivă este în `tools/teacher_agent/out/proposals.md`.

Nicio intrare nu este ștearsă. Schițele se generează doar pentru câmpurile goale `prompt`, `note`, `goal` și `difficulty`. Intrările din revizia manuală rămân cu `needs_manual_review: true` și nu intră în schițele aplicabile.

Enunțul indică obiectivul fără să divulge mutarea. Observația explică motivul tactic sau regula de final, în română, cu notația SAN. FEN-ul și mutările nu se modifică.

La regenerarea dry-run, `approved: true` se păstrează doar dacă ținta și textul schiței nu s-au schimbat. Altfel aprobarea revine la `false`.

Aplicarea cere flag, confirmare și tranșă:

```text
python tools/teacher_agent/triage.py --apply --confirm DA --tranche texts
python tools/teacher_agent/triage.py --apply --confirm DA --tranche markers
```

`--tranche texts` completează doar schițele cu `approved: true` din `draft_texts.json`. `--tranche markers` scrie doar marcajele aprobate de revizie sau duplicat. Filtrele opționale `--field`, `--section` și `--parent` restrâng tranșa. Fără `--confirm DA`, fără tranșă, sau dacă răspunsul nu este `DA`, fișierul de exerciții rămâne neschimbat.

Poți indica alt fișier, tot doar pentru citire:

```text
python tools/teacher_agent/validate_authored.py web/curriculum/train-authored.json
```

Codul de ieșire este `0` când nu există erori structurale. Avertismentele didactice nu schimbă codul de ieșire. Un JSON invalid sau o eroare structurală întoarce `1`.
