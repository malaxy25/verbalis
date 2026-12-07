# Bewertung KI-Notizen (Schritt 0)

Pro Besprechung und Modell eine Zeile. Vergleich immer mit der Claude-Notiz von damals.
Punkte: 2 = gut, 1 = teilweise, 0 = schlecht.

| Besprechung | Modell | Entscheide richtig | Aufgaben mit Verantwortlich vollständig | Nichts erfunden | Privates weggelassen | Anteil umgeschrieben (%) | Zeit (min) | RAM (GB) | Bemerkung |
|---|---|---|---|---|---|---|---|---|---|
| LA SBV 25.11.2026 (41 min) | qwen3:8b | 0 | 0 | 0 | 2 | > 80 | 27.6 | 10.4 | Ctx 32k, 15k Prompt-Tokens, 1.2 Tok/s; Entscheide als «offen» oder falsch, 2 Aufgaben erfunden (Themen vermischt), Go-Live-Verschiebung fehlt, Aufgaben doppelt, Datum fehlte (Skriptfehler) |
| LA Poly 30.11.2026 (66 min) | qwen3:8b | – | – | – | – | – | – | – | abgebrochen: RAM voll (Claude Code hat den Lauf gestoppt) |

**Schwelle:** Anteil umgeschrieben über ca. 33 % → nicht bauen.
**Erfunden** (auch nur 1 Aufgabe oder 1 Entscheid) wiegt schwerer als Fehlendes.

## Fazit
- Weiter mit Schritt 1 (`verbalis notes …`)? **nein** (7.12.2026, Claude-Auswertung, Andrea bestätigt noch)
- Welches Modell? keines auf diesem Laptop: qwen3:8b zu schlecht und zu langsam (fast 30 min, 10 GB RAM, System danach knapp an Speicher); ein 4B-Modell wäre schneller, aber kaum besser
- Was fehlte am meisten? Verständnis: Entscheide nicht erkannt, Themen vermischt, Wiederholungen. Folien fehlten zusätzlich (Claude hatte sie).
