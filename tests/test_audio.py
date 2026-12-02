"""Compressing and retaining the audio files."""

import json
import threading
import time
from datetime import datetime, timedelta

import numpy as np
import pytest
import soundfile as sf

from verbalis import pipeline
from verbalis.service import MB, Service
from verbalis.settings import Settings


def _wav(path, seconds=3.0, sr=48000):
    t = np.arange(int(seconds * sr)) / sr
    sf.write(path, (0.4 * np.sin(2 * np.pi * 440 * t)).astype(np.float32), sr)


def _recording(base, days_old: float, transcript=True, mb=0.5):
    start = datetime.now().astimezone() - timedelta(days=days_old)
    folder = base / start.strftime("%Y-%m-%d_%H%M%S")
    folder.mkdir(parents=True)
    (folder / "meta.json").write_text(json.dumps({"start": start.isoformat(timespec="seconds")}))
    for track in pipeline.TRACKS:
        (folder / f"{track}.flac").write_bytes(b"x" * int(mb * MB / 2))
    if transcript:
        (folder / "transcript.json").write_text('{"segments": []}')
    return folder


def _service(**settings):
    return Service(settings=Settings(**settings), list_devices=lambda: {}, cleanup_on_start=False)


def test_compress_wav_to_flac(tmp_path):
    for track in pipeline.TRACKS:
        _wav(tmp_path / f"{track}.wav")
    before = pipeline.audio_bytes(tmp_path)
    assert pipeline.compress_audio(tmp_path) == 2
    assert not (tmp_path / "me.wav").exists()
    data, sr = sf.read(tmp_path / "me.flac")
    assert sr == 16000 and abs(len(data) - 48000) < 10
    assert 0.35 < np.abs(data[1000:-1000]).max() < 0.45     # tone preserved
    assert pipeline.audio_bytes(tmp_path) < before / 3
    assert pipeline.read_meta(tmp_path)["audio"]["samplerate"] == 16000
    assert pipeline.audio_file(tmp_path, "me").suffix == ".flac"


def test_delete_audio_keeps_transcript(tmp_path):
    folder = _recording(tmp_path, 0, mb=1)
    assert pipeline.delete_audio(folder, "Test") == MB
    assert not pipeline.has_audio(folder) and pipeline.is_recording_folder(folder)
    assert (folder / "transcript.json").exists()
    assert pipeline.read_meta(folder)["audio_deleted"]["reason"] == "Test"


def test_retention_in_days(home):
    base = home / "recordings"
    old = _recording(base, 4)
    new = _recording(base, 1)
    without_transcript = _recording(base, 10, transcript=False)
    s = _service(audio_days="3")
    assert s.cleanup() == [old.name]
    assert pipeline.has_audio(new) and pipeline.has_audio(without_transcript)   # protected without transcript
    entry = {r["id"]: r for r in s.recordings()}
    assert entry[old.name]["audio"] is False
    assert entry[new.name]["audio_delete"][:10] == (datetime.now() + timedelta(days=2)).strftime("%Y-%m-%d")


def test_imported_file_counts_from_the_import_not_the_meeting(home):
    """A Teams recording from September imported today keeps its audio for the retention period (lost the audio
    of «Fibu-Schulung Teil 1» right after transcribing, so no listening samples for naming the speakers)."""
    base = home / "recordings"
    meeting = _recording(base, 70)
    now = datetime.now().astimezone().isoformat(timespec="seconds")
    pipeline.update_meta(meeting, imported={"file": "x.mp4", "pictures": None, "at": now})
    older = _recording(base, 71)                                   # imported before this fix: no «at», the consent counts
    pipeline.update_meta(older, imported={"file": "y.mp4", "pictures": None}, consent={"timestamp": now})
    s = _service(audio_days="14")
    assert s.cleanup() == []
    entry = {r["id"]: r for r in s.recordings()}
    assert entry[meeting.name]["audio_delete"][:10] == (datetime.now() + timedelta(days=14)).strftime("%Y-%m-%d")


def test_zero_days_and_unlimited(home):
    r = _recording(home / "recordings", 0.01)
    assert _service(audio_days="").cleanup() == []
    assert _service(audio_days="0").cleanup() == [r.name]


def test_size_limit_deletes_oldest_first(home):
    base = home / "recordings"
    a = _recording(base, 2.0, mb=4)
    b = _recording(base, 1.5, mb=4)
    c = _recording(base, 1.0, mb=4)
    s = _service(audio_days="", audio_max_mb="9")
    assert s.audio_usage() == {"audio_mb": 12.0}
    assert s.cleanup() == [a.name]
    assert s.audio_usage() == {"audio_mb": 8.0}
    assert pipeline.has_audio(b) and pipeline.has_audio(c)


def test_no_retranscription_without_audio(home):
    folder = _recording(home / "recordings", 0)
    s = _service()
    s.delete_audio(folder.name)
    with pytest.raises(RuntimeError, match="gelöscht"):
        s.transcribe(folder.name)


def test_settings_validate_input():
    s = Settings.from_dict({"audio_days": "abc", "audio_max_mb": "-5"})
    assert (s.days, s.max_mb) == (3, None)
    assert Settings.from_dict({"audio_days": "", "audio_max_mb": "500"}).max_mb == 500


def test_size_query_while_compressing(tmp_path):
    """Regression: GitHub Action on Windows – FileNotFoundError for gegenueber.wav.

    The UI queries the size while the background thread deletes the WAV after
    compressing.
    """
    errors = []
    for round_ in range(20):
        folder = tmp_path / f"r{round_}"
        folder.mkdir()
        for track in pipeline.TRACKS:
            _wav(folder / f"{track}.wav", seconds=1)
        stop = threading.Event()

        def query():
            while not stop.is_set():
                try:
                    pipeline.audio_bytes(folder)
                except FileNotFoundError as e:
                    errors.append(e)
                    return

        t = threading.Thread(target=query)
        t.start()
        pipeline.compress_audio(folder)
        stop.set()
        t.join()
    assert errors == []


def test_kept_audio_survives_retention_days_and_size_limit(home):
    """0.7.17 bug: a test recording was deleted by the size limit – «Audio behalten» protects it."""
    base = home / "recordings"
    kept = _recording(base, 10, mb=4)
    other = _recording(base, 1, mb=4)
    s = _service(audio_days="3", audio_max_mb="5")
    s.keep_audio(kept.name)
    assert s.cleanup() == []                         # kept: neither too old nor over the limit
    assert pipeline.has_audio(kept) and pipeline.has_audio(other)
    entry = {r["id"]: r for r in s.recordings()}
    assert entry[kept.name]["keep_audio"] is True and entry[kept.name]["audio_delete"] is None
    assert entry[other.name]["keep_audio"] is False

    s.keep_audio(kept.name, False)                   # no longer kept → the next cleanup runs right away
    deadline = time.monotonic() + 5
    while pipeline.has_audio(kept) and time.monotonic() < deadline:
        time.sleep(0.02)
    assert not pipeline.has_audio(kept)
    s.delete_audio(other.name)                       # by hand it can always be deleted
    assert not pipeline.has_audio(other)


def test_track_without_any_audio_does_not_block_the_transcription(tmp_path):
    """0.7.24 on macOS: recorded with the microphone only – the silent system audio track became a 0-byte
    FLAC and transcribing failed with «Error opening …: Format not recognised»."""
    with sf.SoundFile(tmp_path / "others.wav", "x", samplerate=48000, channels=1, subtype="PCM_16"):
        pass                                                   # the device never delivered audio
    _wav(tmp_path / "me.wav")
    assert pipeline.compress_audio(tmp_path) == 1
    assert not (tmp_path / "others.wav").exists() and not (tmp_path / "others.flac").exists()
    assert pipeline.missing_tracks(tmp_path) == ["others"]    # the transcript says it is missing

    (tmp_path / "others.flac").write_bytes(b"")                 # recordings made with 0.7.24
    assert pipeline.audio_file(tmp_path, "others") is None and pipeline.has_audio(tmp_path)
