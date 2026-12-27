# Propuneri dry-run

Nicio modificare nu este aplicată în `web/curriculum/train-authored.json`.
FEN-ul și mutările existente rămân neschimbate. Nicio intrare nu este ștearsă.
Lacunele `CX-103` și `CX-105` rămân permise.

## Decizie duplicate

Fiecare grup așteaptă o decizie manuală. Agentul nu șterge și nu unește intrări.

### CX-023 vs CX-024

- Tip: `exercise-duplicate`
- Aceeași poziție și mutare: da
- FEN: `8/3kP3/3b1Qp1/1q4B1/6P1/2p5/5P2/6K1 w - - 0 1`
- Mutare: `e8=Q+`
- `cx-024` repetă `cx-023`
- Decizie: `pending`
- Ștergere automată: nu

- CX-023 (`cx-023`): Balestra Mate #8. Rol: exercițiu. Mutare: `e8=Q+`.

Păstrezi ambele intrări, rescrii una dintre poziții sau scoți repetarea după revizie?

### CX-033 vs CX-034

- Tip: `exercise-duplicate`
- Aceeași poziție și mutare: da
- FEN: `7k/Q4R2/5n1p/3p1p1q/P2P1B2/4PnPP/1r4B1/R6K b - - 0 1`
- Mutare: `Qxh3+`
- `cx-034` repetă `cx-033`
- Decizie: `pending`
- Ștergere automată: nu

- CX-033 (`cx-033`): Arabian Mat#10. Rol: exercițiu. Mutare: `Qxh3+`.
- CX-034 (`cx-034`): Arabian Mate#11. Rol: exercițiu. Mutare: `Qxh3+`.

Diferențe:
- enunțurile diferă, deși poziția și mutarea sunt aceleași
- titlurile diferă: „Arabian Mat#10” / „Arabian Mate#11”
- CX-034 spune „Albul mută”, dar FEN-ul dă mutarea negrului

Păstrezi ambele intrări, rescrii una dintre poziții sau scoți repetarea după revizie?

### CX-100 / CX-101 / CX-102

- Tip: `anchor-sketch-placeholder`
- Aceeași poziție și mutare: nu
- FEN: `1r6/8/8/8/8/K2Q4/8/k7 b - - 0 1`
- Mutare: `Kf7`
- Decizie: `pending`
- Ștergere automată: nu

- CX-100 (`cx-100`): Opoziția. Rol: ancoră de secțiune / schiță (status needs-position, agentReady false). Mutare: `Kb2`.
- CX-101 (`cx-101`): Zugzwang-ul. Rol: ancoră de secțiune / schiță (status needs-position, agentReady false). Mutare: `Kf7`.
- CX-102 (`cx-102`): Self-stalemate. Rol: ancoră de secțiune / schiță (status needs-position, agentReady false). Mutare: `Rb3+`.

Diferențe:
- cele trei intrări sunt ancore de secțiune și schițe (status needs-position, agentReady false), nu exerciții pregătite
- fiecare are alt titlu de temă (Opoziția, Zugzwang-ul, Autopatul), dar aceeași poziție-substitut și aceeași mutare Kb2
- un exercițiu pregătit din același capitol, de exemplu CX-107, are status ready, agentReady true și texte didactice proprii

Înlocuiești poziția-substitut pe fiecare temă, păstrând ancorele și codurile, sau unești schițele după revizie?

## Revizie manuală

- CX-014 (`cx-014`): Boden's Mate #8. Mutare: `Rf5+`. needs_manual_review: true. revizie manuală cerută; FEN-ul și mutarea rămân neschimbate.
- CX-015 (`cx-015`): Boden's Mate #9. Mutare: `Nb6+`. needs_manual_review: true. revizie manuală cerută; FEN-ul și mutarea rămân neschimbate.
- CX-023 (`cx-023`): Balestra Mate #8. Mutare: `e8=Q+`. needs_manual_review: true. duplicat confirmat de poziție și mutare; așteaptă decizia manuală.
- CX-033 (`cx-033`): Arabian Mat#10. Mutare: `Qxh3+`. needs_manual_review: true. duplicat confirmat de poziție și mutare; așteaptă decizia manuală.
- CX-034 (`cx-034`): Arabian Mate#11. Mutare: `Qxh3+`. needs_manual_review: true. duplicat confirmat de poziție și mutare; așteaptă decizia manuală.
- CX-100 (`cx-100`): Opoziția. Mutare: `Kb2`. needs_manual_review: true. duplicat de poziție și mutare, plus revizie manuală cerută; FEN-ul și mutarea rămân neschimbate.
- CX-101 (`cx-101`): Zugzwang-ul. Mutare: `Kf7`. needs_manual_review: true. duplicat de poziție și mutare, plus revizie manuală cerută; FEN-ul și mutarea rămân neschimbate.
- CX-102 (`cx-102`): Self-stalemate. Mutare: `Rb3+`. needs_manual_review: true. duplicat confirmat de poziție și mutare; așteaptă decizia manuală.

## Schițe reținute până la decizie

### CX-015 — needs_manual_review: true
- `prompt`: `Albul mută. Caută mutarea care păstrează sau mărește avantajul în tema „Boden's Mate #9”.`
- `note`: `Cei doi nebuni lucrează pe diagonale încrucișate. Regele advers rămâne fără ieșire când aceste diagonale se taie lângă el. Mutarea de verificat este Nb6+.`

### CX-023 — needs_manual_review: true
- `goal`: `mate`
- `note`: `Tiparul Balestra folosește de regulă dama împreună cu un pion aproape de promovare. Verifică dacă regele advers este împins spre margine. Mutarea de verificat este e8=Q+.`

### CX-033 — needs_manual_review: true
- `difficulty`: `medium`

### CX-034 — needs_manual_review: true
- `difficulty`: `medium`

### CX-100 — needs_manual_review: true
- `prompt`: `Albul mută. Citește opoziția regilor și alege câmpul din care adversarul trebuie să cedeze.`
- `note`: `Opoziția așază regii față în față, cu un număr impar de câmpuri între ei. Cine nu este la mutare păstrează opoziția. Mutarea de verificat este Kb2.`

### CX-101 — needs_manual_review: true
- `prompt`: `Albul mută. Caută mutarea după care adversarul este obligat să strice poziția.`
- `note`: `Zugzwang-ul apare când orice mutare a adversarului înrăutățește poziția. În finalul de pioni, acest lucru vine adesea din opoziție sau din câmpurile cheie. Mutarea de verificat este Kf7.`

### CX-102 — needs_manual_review: true
- `prompt`: `Negrul mută. Verifică dacă regele poate fi lăsat fără mutare legală și dacă aceasta este ținta poziției.`
- `note`: `Autopatul lasă partea la mutare fără mutare legală, deși regele nu este în șah. În final, acest rezultat poate salva o poziție pierdută. Mutarea de verificat este Rb3+.`

## Schițe pentru câmpuri goale

Toate schițele au `approved: false`. Aplicarea textelor cere aprobare explicită în `draft_texts.json`.

### CX-001
- `goal`: `mate`
- `difficulty`: `easy`
- `prompt`: `Albul mută. Caută matul lui Pillsbury. Alege mutarea abia după ce ai văzut câmpurile de fugă ale regelui.`

### CX-002
- `goal`: `mate`
- `difficulty`: `medium`

### CX-003
- `goal`: `mate`
- `difficulty`: `medium`

### CX-004
- `goal`: `mate`
- `difficulty`: `medium`

### CX-005
- `difficulty`: `medium`

### CX-006
- `difficulty`: `medium`

### CX-007
- `difficulty`: `medium`

### CX-008
- `difficulty`: `medium`

### CX-009
- `goal`: `mate`
- `difficulty`: `easy`
- `note`: `Cei doi nebuni lucrează pe diagonale încrucișate. Regele advers rămâne fără ieșire când aceste diagonale se taie lângă el. Mutarea de verificat este Ba6#.`

### CX-012
- `goal`: `mate`
- `difficulty`: `medium`

### CX-016
- `note`: `Cei doi nebuni lucrează pe diagonale încrucișate. Regele advers rămâne fără ieșire când aceste diagonale se taie lângă el. Mutarea de verificat este Ne6+.`

### CX-017
- `goal`: `mate`
- `difficulty`: `easy`
- `note`: `Tiparul Balestra folosește de regulă dama împreună cu un pion aproape de promovare. Verifică dacă regele advers este împins spre margine. Mutarea de verificat este Bc7#.`

### CX-018
- `goal`: `mate`
- `difficulty`: `medium`
- `note`: `Tiparul Balestra folosește de regulă dama împreună cu un pion aproape de promovare. Verifică dacă regele advers este împins spre margine. Mutarea de verificat este Qf6+.`

### CX-019
- `goal`: `mate`
- `difficulty`: `medium`
- `note`: `Tiparul Balestra folosește de regulă dama împreună cu un pion aproape de promovare. Verifică dacă regele advers este împins spre margine. Mutarea de verificat este Qf8+.`

### CX-020
- `difficulty`: `medium`

### CX-021
- `difficulty`: `medium`
- `note`: `Tiparul Balestra folosește de regulă dama împreună cu un pion aproape de promovare. Verifică dacă regele advers este împins spre margine. Mutarea de verificat este Qxh3+.`

### CX-022
- `note`: `Tiparul Balestra folosește de regulă dama împreună cu un pion aproape de promovare. Verifică dacă regele advers este împins spre margine. Mutarea de verificat este Nh4+.`

### CX-025
- `difficulty`: `medium`
- `note`: `Tiparul Balestra folosește de regulă dama împreună cu un pion aproape de promovare. Verifică dacă regele advers este împins spre margine. Mutarea de verificat este Qe7+.`

### CX-026
- `difficulty`: `medium`
- `note`: `Tiparul Balestra folosește de regulă dama împreună cu un pion aproape de promovare. Verifică dacă regele advers este împins spre margine. Mutarea de verificat este Qh4+.`

### CX-027
- `difficulty`: `medium`

### CX-028
- `difficulty`: `medium`

### CX-029
- `difficulty`: `medium`

### CX-031
- `goal`: `mate`
- `difficulty`: `medium`

### CX-032
- `difficulty`: `medium`

### CX-035
- `difficulty`: `medium`

### CX-036
- `difficulty`: `medium`

### CX-037
- `difficulty`: `medium`

### CX-038
- `difficulty`: `medium`

### CX-039
- `difficulty`: `medium`

### CX-040
- `difficulty`: `medium`

### CX-041
- `difficulty`: `medium`

### CX-042
- `difficulty`: `medium`

### CX-043
- `difficulty`: `medium`

### CX-044
- `difficulty`: `medium`

### CX-045
- `difficulty`: `medium`

### CX-046
- `difficulty`: `medium`

### CX-047
- `difficulty`: `medium`

### CX-048
- `difficulty`: `medium`

### CX-049
- `difficulty`: `medium`

### CX-050
- `difficulty`: `medium`

### CX-051
- `difficulty`: `medium`

### CX-052
- `difficulty`: `medium`

### CX-053
- `difficulty`: `medium`

### CX-054
- `difficulty`: `medium`

### CX-055
- `difficulty`: `medium`

### CX-056
- `difficulty`: `medium`

### CX-057
- `difficulty`: `medium`

### CX-058
- `difficulty`: `medium`

### CX-059
- `difficulty`: `medium`

### CX-060
- `difficulty`: `medium`

### CX-061
- `difficulty`: `medium`

### CX-062
- `difficulty`: `easy`

### CX-063
- `difficulty`: `medium`

### CX-064
- `difficulty`: `easy`

### CX-065
- `difficulty`: `medium`

### CX-066
- `difficulty`: `medium`

### CX-067
- `difficulty`: `easy`

### CX-068
- `difficulty`: `medium`

### CX-069
- `difficulty`: `medium`

### CX-070
- `difficulty`: `medium`

### CX-071
- `difficulty`: `medium`

### CX-072
- `difficulty`: `medium`

### CX-073
- `difficulty`: `medium`

### CX-074
- `difficulty`: `medium`

### CX-075
- `difficulty`: `medium`

### CX-076
- `difficulty`: `medium`

### CX-077
- `difficulty`: `medium`

### CX-078
- `difficulty`: `medium`

### CX-079
- `difficulty`: `medium`

### CX-080
- `difficulty`: `medium`

### CX-081
- `difficulty`: `medium`

### CX-082
- `difficulty`: `medium`

### CX-083
- `difficulty`: `medium`

### CX-084
- `difficulty`: `medium`

### CX-085
- `difficulty`: `medium`

### CX-086
- `difficulty`: `easy`

### CX-087
- `goal`: `mate`
- `difficulty`: `medium`

### CX-088
- `goal`: `mate`
- `difficulty`: `medium`

### CX-089
- `goal`: `mate`
- `difficulty`: `medium`

### CX-090
- `goal`: `mate`
- `difficulty`: `medium`

### CX-091
- `goal`: `mate`
- `difficulty`: `medium`

### CX-092
- `goal`: `mate`
- `difficulty`: `medium`

### CX-093
- `goal`: `mate`
- `difficulty`: `medium`

### CX-094
- `difficulty`: `medium`

### CX-095
- `difficulty`: `medium`

### CX-096
- `difficulty`: `medium`

### CX-097
- `difficulty`: `medium`

### CX-098
- `goal`: `advantage`
- `prompt`: `Albul mută. Desenează pătratul pionului și calculează dacă regele advers îl poate opri. Alege mutarea abia după acest calcul.`
- `note`: `Pătratul pornește de la pion și ajunge pe linia de promovare, cu latura egală cu drumul rămas. Observă dacă regele advers este în interiorul pătratului. Mutarea de verificat este d5.`

### CX-099
- `prompt`: `Albul mută. Caută triunghiul prin care regele pierde un timp și îi lasă adversarului mutarea. Alege mutarea abia după ce ai văzut câmpurile de așteptare.`
- `note`: `Triangulația mută regele pe trei câmpuri ca să schimbe cine este la mutare. Perechea de câmpuri corespondente decide cine cedează. Mutarea de verificat este Kc4.`

### CX-104
- `prompt`: `Albul mută. Găsește câmpul corespondent pentru rege. Alege mutarea abia după ce ai văzut perechea de câmpuri.`
- `note`: `Două câmpuri sunt corespondente dacă, în poziția dată, cine este la mutare din câmpul său pierde opoziția sau pătrunderea. Pe coloana blocată, harta acestor perechi înlocuiește calculul orb. Mutarea de verificat este Kb1.`

### CX-106
- `goal`: `advantage`
- `prompt`: `Albul mută. Desenează pătratul pionului și calculează dacă regele advers îl poate opri. Alege mutarea abia după acest calcul.`

### CX-107
- `goal`: `advantage`

### CX-108
- `goal`: `advantage`

### CX-110
- `prompt`: `Albul mută. Desenează pătratul pionului și calculează dacă regele advers îl poate opri. Alege mutarea abia după acest calcul.`
- `note`: `Pătratul pornește de la pion și ajunge pe linia de promovare, cu latura egală cu drumul rămas. Observă dacă regele advers este în interiorul pătratului. Mutarea de verificat este Ka4.`

### CX-111
- `prompt`: `Albul mută. Desenează pătratul pionului și calculează dacă regele advers îl poate opri. Alege mutarea abia după acest calcul.`
- `note`: `Pătratul pornește de la pion și ajunge pe linia de promovare, cu latura egală cu drumul rămas. Observă dacă regele advers este în interiorul pătratului. Mutarea de verificat este Kb1.`

### CX-112
- `goal`: `advantage`

### CX-113
- `prompt`: `Albul mută. Calculează drumul regelui advers și așază-ți regele pe câmpurile de trecere. Alege mutarea abia după ce ai văzut acest drum.`
- `note`: `Blocarea regelui advers înseamnă să îi ocupi câmpurile de trecere cu propriul rege. Drumul drept și drumul în zigzag costă același număr de mutări. Mutarea de verificat este Kb1.`

### CX-114
- `prompt`: `Negrul mută. Caută ideea legăturii. Numește piesa care nu se poate mișca, apoi alege mutarea.`
- `note`: `Legătura ține o piesă pe linia regelui sau a unei piese mai valoroase. Piesa legată nu poate opri atacul. Mutarea de verificat este Qxh3+.`

### CX-115
- `prompt`: `Albul mută. Caută Dublu șah. Alege mutarea abia după ce ai văzut câmpurile de fugă ale regelui.`
- `note`: `Dublul șah apare când o singură mutare face ca două piese să atace regele. Regele trebuie să mute. Mutarea de verificat este Nc6#.`

### CX-117
- `note`: `Legătura ține o piesă pe linia regelui sau a unei piese mai valoroase. Piesa legată nu poate opri atacul. Mutarea de verificat este Re8+.`

### CX-118
- `prompt`: `Albul mută. Caută mutarea care păstrează sau mărește avantajul în tema „matul pe ultima linie”.`
- `note`: `Matul pe ultima linie apare când regele este închis de propriii pioni. Caută coloana sau linia pe care piesa grea poate intra. Mutarea de verificat este Qxc4.`

### CX-119
- `prompt`: `Albul mută. Caută furculița. Găsește piesa care atacă două ținte deodată.`
- `note`: `Furculița atacă două ținte cu aceeași piesă. Notează ambele ținte înainte de a juca. Mutarea de verificat este Bg5.`

### CX-120
- `prompt`: `Albul mută. Caută furculița. Găsește piesa care atacă două ținte deodată.`
- `note`: `Furculița atacă două ținte cu aceeași piesă. Notează ambele ținte înainte de a juca. Mutarea de verificat este Nf6+.`

### CX-121
- `prompt`: `Albul mută. Caută matul pe ultima linie. Alege mutarea abia după ce ai văzut câmpurile de fugă ale regelui.`
- `note`: `Matul pe ultima linie apare când regele este închis de propriii pioni. Caută coloana sau linia pe care piesa grea poate intra. Mutarea de verificat este Qxa8+.`

### CX-122
- `prompt`: `Albul mută. Caută ideea legăturii. Numește piesa care nu se poate mișca, apoi alege mutarea.`
- `note`: `Legătura ține o piesă pe linia regelui sau a unei piese mai valoroase. Piesa legată nu poate opri atacul. Mutarea de verificat este Kg1.`

### CX-123
- `prompt`: `Albul mută. Caută mutarea care păstrează sau mărește avantajul în tema „Autopatul”.`
- `note`: `În finalul de pioni, calculează distanțele, opoziția și câmpurile cheie înainte de a muta regele sau pionul. Mutarea de verificat este Qg5+.`

### CX-124
- `prompt`: `Albul mută. Caută mutarea care păstrează sau mărește avantajul în tema „Autopatul”.`
- `note`: `În finalul de pioni, calculează distanțele, opoziția și câmpurile cheie înainte de a muta regele sau pionul. Mutarea de verificat este Ra8.`

### CX-125
- `prompt`: `Albul mută. Caută mutarea care păstrează sau mărește avantajul în tema „Autopatul”.`
- `note`: `În finalul de pioni, calculează distanțele, opoziția și câmpurile cheie înainte de a muta regele sau pionul. Mutarea de verificat este Rh7+.`

### CX-126
- `prompt`: `Negrul mută. Caută mutarea care păstrează sau mărește avantajul în tema „Autopatul”.`
- `note`: `În finalul de pioni, calculează distanțele, opoziția și câmpurile cheie înainte de a muta regele sau pionul. Mutarea de verificat este Rb8.`
