# AI meeting notes – step 0: hand test with a local model

Goal (BACKLOG «Later – AI meeting notes», Andrea 2 Dec 2026): find out whether a local model writes meeting notes
good enough as a first draft. **Bar:** if Andrea would rewrite more than about a third, don't build it.
Nothing here is part of the app; no data leaves the computer.

## Set-up (once)

1. Ollama for Windows (MIT, llama.cpp inside): `winget install Ollama.Ollama`. It runs as a local service on
   `127.0.0.1:11434`.
2. Models (Q4, CPU only; Andrea's PC: Core Ultra 7 255U, 15.5 GB RAM, no graphics card):
   - `ollama pull qwen3:8b` (Apache 2.0, about 5.2 GB) – first choice
   - `ollama pull gemma3:4b` or the current Gemma «E4B» (smaller, faster) – second, only if Qwen is too slow
3. Close big programs before a run (Teams, browser tabs): the 8B model with 16k context needs about 7–8 GB.

## Inputs per meeting (Andrea chooses 2–3 meetings that already have a Claude note)

| File | Where it comes from |
|---|---|
| `transcript.md` | the recording folder, Andrea names it |
| `mail.txt` | mails after the meeting, pasted by Andrea (optional) |
| `context.txt` | one sentence of project context + participants with role (Andrea) |
| `claude-note.md` | the note Claude Code wrote back then (only for comparing, not given to the model) |

Claude does not read transcripts or notes unless Andrea names a file.

## Run

```
.venv\Scripts\python tools\ai_notes\run.py <meeting folder> --model qwen3:8b
```

The meeting folder holds the files above. The script fills `prompt.md`, calls Ollama (temperature 0.2,
context 16k), and writes `note-<model>.md` and `metrics-<model>.json` (time, tokens per second, memory,
whether the transcript had to be shortened) into the meeting folder.

## Rate

Andrea fills `bewertung.md` per meeting and model, next to the Claude note. Decision afterwards:
step 1 (`verbalis notes …`) only if the bar is met.
