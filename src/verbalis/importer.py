"""Import an audio or video file (e.g. a Teams meeting recording) as a recording.

The sound becomes the «others» track (16 kHz FLAC, mono) – there is no own microphone, so the speakers are told
apart by diarization. From a video, one frame per second goes through the same ChangeDetector as the live screen
snapshots, so the pictures land in `screens/` exactly as if they had been captured during a call. The folder is
then an ordinary recording, ready to transcribe in the app («Bereit zum Transkribieren»).

Decoding uses PyAV, which faster-whisper already brings along (FFmpeg inside), so mp4, m4a, mp3, wav … all work.
"""

from __future__ import annotations

import logging
import platform
import re
import shutil
from datetime import datetime
from pathlib import Path
from typing import Callable

import numpy as np

from . import __version__, screens
from .pipeline import COMPLETE, consent_record, write_json_atomic

log = logging.getLogger(__name__)

RATE = 16000
TRACK = "others"
# Teams names its recordings «<title>-20261019_130314-Besprechungsaufzeichnung.mp4» (start time in the name)
_TEAMS = re.compile(r"^(?P<title>.*?)-(?P<date>\d{8})_(?P<time>\d{6})(?:-.*)?$")


def title_and_start(path: Path) -> tuple[str, datetime]:
    """Title and start time from the file name (Teams pattern), otherwise the name and the file's time."""
    if m := _TEAMS.match(path.stem):
        try:
            start = datetime.strptime(m["date"] + m["time"], "%Y%m%d%H%M%S").astimezone()
            return m["title"].strip(" -_") or path.stem, start
        except ValueError:
            pass
    return path.stem, datetime.fromtimestamp(path.stat().st_mtime).astimezone()


def free_folder(base: Path, start: datetime) -> Path:
    folder = base / start.strftime("%Y-%m-%d_%H%M%S")
    n = 1
    while folder.exists():
        folder = base / f"{start.strftime('%Y-%m-%d_%H%M%S')}-{n}"
        n += 1
    return folder


def import_media(source: Path, base: Path, consent_time: str, pictures: bool = True,
                 progress: Callable[[float], None] | None = None,
                 min_shown_s: float = screens.MIN_SHOWN_S) -> Path:
    """Create a recording folder in `base` from `source`; returns the folder. progress: 0–1.
    The pictures are prepared for an AI right away (cut, chosen), as after a live recording."""

    source = Path(source)
    title, start = title_and_start(source)
    folder = free_folder(base, start)
    # built in a hidden folder (not a valid recording id, so the app's list ignores it) and renamed at the end:
    # the app never sees a half-imported recording, and a failed import leaves nothing behind
    work = base / f".import-{folder.name}"
    shutil.rmtree(work, ignore_errors=True)
    work.mkdir(parents=True)
    log.info("Importing %s into %s", source.name, folder.name)
    try:
        duration, kept = _convert(source, work, title, start, consent_time, pictures, progress, min_shown_s)
        work.rename(folder)
    except BaseException:
        shutil.rmtree(work, ignore_errors=True)
        raise
    if progress:
        progress(1.0)
    log.info("Imported %s: %.0f s audio, %d pictures", folder.name, duration, kept)
    return folder


def _convert(source: Path, work: Path, title: str, start: datetime, consent_time: str, pictures: bool,
             progress: Callable[[float], None] | None, min_shown_s: float) -> tuple[float, int]:
    """Audio track, pictures and meta.json into `work`; returns (seconds of audio, pictures kept)."""
    import av
    import soundfile as sf

    with av.open(str(source)) as container:
        if not container.streams.audio:
            raise RuntimeError(f"«{source.name}» enthält keinen Ton.")
        audio = container.streams.audio[0]
        video = container.streams.video[0] if pictures and container.streams.video else None
        streams = [audio] + ([video] if video else [])
        if video:
            video.thread_type = "AUTO"
        total = float(container.duration / av.time_base) if container.duration else None
        resampler = av.AudioResampler(format="s16", layout="mono", rate=RATE)
        detector = screens.ChangeDetector()
        next_picture, kept, frames, last_report = 0.0, 0, 0, -1.0

        with sf.SoundFile(str(work / f"{TRACK}.flac"), "w", RATE, 1, "PCM_16") as out:
            for packet in container.demux(*streams):
                for frame in packet.decode():
                    if packet.stream is audio:
                        for chunk in resampler.resample(frame):
                            pcm = chunk.to_ndarray().reshape(-1)
                            out.write(pcm)
                            frames += len(pcm)
                    elif frame.time is not None and frame.time >= next_picture:
                        next_picture = frame.time + screens.INTERVAL_S
                        picture = frame.to_ndarray(format="rgb24")
                        at = detector.feed(screens.small(picture), frame.time)
                        if at is not None:
                            screens.save(work, at, picture)
                            kept += 1
                    if progress and total and frame.time is not None and frame.time - last_report >= 10:
                        last_report = frame.time
                        progress(min(1.0, frame.time / total))
            for chunk in resampler.resample(None):
                pcm = chunk.to_ndarray().reshape(-1)
                out.write(pcm)
                frames += len(pcm)

    duration = frames / RATE
    meta = {
        "app_version": __version__,
        "title": title,
        "start": start.isoformat(timespec="seconds"),
        "state": COMPLETE,
        "duration_s": round(duration, 1),
        "samplerate": RATE,
        "system": f"{platform.system()} {platform.release()}",
        "consent": consent_record(consent_time),
        "devices": {TRACK: f"Datei: {source.name}"},
        "imported": {"file": source.name, "pictures": kept if video else None,
                     "at": datetime.now().astimezone().isoformat(timespec="seconds")},
        "tracks": {TRACK: {"file": f"{TRACK}.flac", "device": f"Datei: {source.name}",
                           "length_s": round(duration, 1), "padded_silence_s": 0}},
    }
    write_json_atomic(work / "meta.json", meta)
    if kept:
        screens.prepare(work, duration, min_shown_s)
    return duration, kept
