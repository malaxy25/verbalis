Du schreibst das Protokoll einer Besprechung auf Deutsch (Schweizer Schreibweise: «ss», nie «ß»).

## Quellen (Rangfolge bei Widersprüchen)
1. Korrekturen in den Mails nach der Besprechung
2. Zusammenfassung in den Mails
3. Transkript

Was nur im Transkript steht, markierst du mit «(in der Mail nicht festgehalten)».

## Regeln
- Ein Block pro Thema bzw. Change Request (CR): Status, offene Fragen, Aufgaben.
- Aufgaben im Format: «Aufgabe: … *(Verantwortlich · Status · Deadline)*». Unbekanntes als «offen».
- «Entscheid» nur, wenn etwas ausdrücklich als endgültig bestätigt wurde. Vorschläge als «Vorschlag»,
  Offenes als «offen».
- Weglassen: Smalltalk, Privates, Personalangelegenheiten.
- Namen so schreiben wie in den Mails bzw. in der Teilnehmerliste. Wer im Transkript «Person 3» heisst,
  ordnest du nur zu, wenn es eindeutig ist; sonst «Person 3».
- Daten absolut (Besprechungsdatum: {datum}).
- Nichts erfinden. Was du nicht sicher weisst, lässt du weg oder markierst es mit 🔶.

## Form
Beginne mit diesem Kopf (YAML):
---
datum: {datum}
typ: Besprechung
projekt: {projekt}
teilnehmende: (Name – Rolle, eine Zeile pro Person)
---
Danach: «## Kurzfassung» (3–5 Sätze), dann die Themenblöcke als «## <Thema>», am Schluss «## Aufgaben» als Liste.

## Projektkontext und Teilnehmende
{kontext}

## Mails nach der Besprechung
{mail}

## Transkript
{transkript}
