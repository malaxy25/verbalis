"""Step 0 of the AI meeting notes: let a local model (Ollama) write a note from transcript + mail + context.

python tools/ai_notes/run.py <meeting folder> --model qwen3:8b [--date 2026-10-19] [--project SGUM] [--ctx 16384]

The meeting folder holds transcript.md, optionally mail.txt and context.txt. Writes note-<model>.md and
metrics-<model>.json next to them. Only talks to Ollama on 127.0.0.1 – nothing leaves the computer.
Standard library only (no new dependency for a test).
"""

from __future__ import annotations

import argparse
import json
import re
import time
import urllib.request
from pathlib import Path

OLLAMA = "http://127.0.0.1:11434"
PROMPT = Path(__file__).with_name("prompt.md")
CHARS_PER_TOKEN = 3.5      # rough for German text
RESERVE_TOKENS = 3500      # prompt rules + mail + answer


def ollama(path: str, payload: dict | None = None, timeout: float = 3600) -> dict:
    data = None if payload is None else json.dumps(payload).encode("utf-8")
    req = urllib.request.Request(OLLAMA + path, data=data, headers={"Content-Type": "application/json"})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return json.loads(r.read().decode("utf-8"))


def build_prompt(folder: Path, date: str, project: str, ctx: int) -> tuple[str, bool]:
    """Fill prompt.md; shorten the transcript (keep the start) if it would not fit into the context."""
    read = lambda name: (folder / name).read_text(encoding="utf-8").strip() if (folder / name).exists() else ""
    transcript = read("transcript.md")
    if not transcript:
        raise SystemExit(f"{folder / 'transcript.md'} fehlt")
    fits = int((ctx - RESERVE_TOKENS) * CHARS_PER_TOKEN)
    shortened = len(transcript) > fits
    if shortened:
        transcript = transcript[:fits] + "\n\n[… Transkript hier gekürzt, passt nicht in den Kontext]"
    text = PROMPT.read_text(encoding="utf-8")
    values = {"datum": date, "projekt": project or "offen", "kontext": read("context.txt") or "(keiner)",
              "mail": read("mail.txt") or "(keine Mail)", "transkript": transcript}
    return re.sub(r"\{(\w+)\}", lambda m: values.get(m.group(1), m.group(0)), text), shortened


def main() -> None:
    p = argparse.ArgumentParser()
    p.add_argument("folder", type=Path)
    p.add_argument("--model", default="qwen3:8b")
    p.add_argument("--date", default="")
    p.add_argument("--project", default="")
    p.add_argument("--ctx", type=int, default=16384)
    a = p.parse_args()
    date = a.date or (re.search(r"\d{4}-\d{2}-\d{2}", a.folder.name) or [""])[0] or "offen"
    prompt, shortened = build_prompt(a.folder, date, a.project, a.ctx)

    start = time.perf_counter()
    answer = ollama("/api/generate", {"model": a.model, "prompt": prompt, "stream": False, "think": False,
                                      "options": {"num_ctx": a.ctx, "temperature": 0.2}})
    seconds = time.perf_counter() - start
    loaded = [m for m in ollama("/api/ps").get("models", []) if m.get("name", "").startswith(a.model)]

    tag = a.model.replace(":", "-").replace("/", "-")
    (a.folder / f"note-{tag}.md").write_text(answer.get("response", ""), encoding="utf-8")
    metrics = {
        "model": a.model, "context": a.ctx, "minutes": round(seconds / 60, 1),
        "prompt_tokens": answer.get("prompt_eval_count"), "answer_tokens": answer.get("eval_count"),
        "tokens_per_s": round(answer["eval_count"] / (answer["eval_duration"] / 1e9), 1)
        if answer.get("eval_duration") else None,
        "memory_gb": round(loaded[0]["size"] / 1e9, 1) if loaded else None,
        "transcript_shortened": shortened,
    }
    (a.folder / f"metrics-{tag}.json").write_text(json.dumps(metrics, indent=1), encoding="utf-8")
    print(json.dumps(metrics, indent=1))


if __name__ == "__main__":
    main()
