"""Importing an audio or video file (e.g. a Teams meeting recording) as a recording."""

from __future__ import annotations

from fractions import Fraction
from pathlib import Path

import numpy as np
import pytest
import soundfile as sf

av = pytest.importorskip("av")

from verbalis import importer, pipeline, screens  # noqa: E402


def _make_video(path: Path, seconds: int = 8, change_at: int = 4, video: bool = True) -> None:
    """A small mp4: a dark picture, from `change_at` a bright one with a box; a 440 Hz tone at 48 kHz stereo."""
    with av.open(str(path), "w") as out:
        v = None
        if video:
            v = out.add_stream("mpeg4", rate=4)
            v.width, v.height, v.pix_fmt = 320, 240, "yuv420p"
        a = out.add_stream("aac", rate=48000)
        a.layout = "stereo"
        for i in range(seconds * 4 if video else 0):
            img = np.full((240, 320, 3), 30, np.uint8)
            if i / 4 >= change_at:
                img[:] = 220
                img[60:180, 80:240] = (200, 30, 30)
            frame = av.VideoFrame.from_ndarray(img, format="rgb24")
            frame.pts = i
            frame.time_base = Fraction(1, 4)
            for p in v.encode(frame):
                out.mux(p)
        if v:
            for p in v.encode():
                out.mux(p)
        t = np.arange(48000 * seconds) / 48000
        tone = (0.3 * np.sin(2 * np.pi * 440 * t)).astype(np.float32)
        stereo = np.vstack([tone, tone])
        for start in range(0, stereo.shape[1], 1024):
            chunk = np.ascontiguousarray(stereo[:, start:start + 1024])
            frame = av.AudioFrame.from_ndarray(chunk, format="fltp", layout="stereo")
            frame.sample_rate = 48000
            frame.pts = start
            for p in a.encode(frame):
                out.mux(p)
        for p in a.encode():
            out.mux(p)


def test_teams_file_name_gives_title_and_start(tmp_path):
    f = tmp_path / "Fibu-Schulung Tocco - Teil 2 im Tocco-20261019_130314-Besprechungsaufzeichnung.mp4"
    f.write_bytes(b"")
    title, start = importer.title_and_start(f)
    assert title == "Fibu-Schulung Tocco - Teil 2 im Tocco"
    assert start.strftime("%Y-%m-%d_%H%M%S") == "2026-10-19_130314"


def test_other_file_name_is_the_title(tmp_path):
    f = tmp_path / "Kundengespräch.m4a"
    f.write_bytes(b"")
    title, _ = importer.title_and_start(f)
    assert title == "Kundengespräch"


def test_video_becomes_a_recording_with_others_track_and_pictures(tmp_path):
    src = tmp_path / "Schulung-20261019_130314-Besprechungsaufzeichnung.mp4"
    _make_video(src)
    folder = importer.import_media(src, tmp_path / "recordings", "2026-12-02T10:00:00+01:00")
    assert folder.name == "2026-10-19_130314"
    data, rate = sf.read(folder / "others.flac")
    assert rate == 16000 and data.ndim == 1 and abs(len(data) / rate - 8) < 0.2
    meta = pipeline.read_meta(folder)
    assert meta["title"] == "Schulung" and meta["state"] == pipeline.COMPLETE
    assert meta["consent"]["confirmed"] and meta["imported"]["file"] == src.name
    assert pipeline.missing_tracks(folder) == []          # no «me» on purpose
    times = [t for t, _ in screens.listing(folder)]
    assert times and any(3 <= t <= 5 for t in times)        # the change at 4 s gave a picture
    assert screens.read_png(folder / screens.listing(folder)[-1][1]).shape == (240, 320, 3)
    assert (folder / screens.CROP_FOLDER / screens.INDEX).exists()   # prepared for the AI, as after a recording


def test_audio_only_and_no_pictures(tmp_path):
    src = tmp_path / "ton.m4a"
    _make_video(src, seconds=3, video=False)
    folder = importer.import_media(src, tmp_path / "recordings", "2026-12-02T10:00:00+01:00")
    assert (folder / "others.flac").exists() and screens.listing(folder) == []
    assert pipeline.read_meta(folder)["imported"]["pictures"] is None


def test_importing_twice_gives_a_second_folder(tmp_path):
    src = tmp_path / "ton-20261019_130314.m4a"
    _make_video(src, seconds=2, video=False)
    a = importer.import_media(src, tmp_path / "r", "2026-12-02T10:00:00+01:00")
    b = importer.import_media(src, tmp_path / "r", "2026-12-02T10:00:00+01:00")
    assert a != b and b.name.startswith(a.name)


def test_file_without_sound_is_refused(tmp_path):
    src = tmp_path / "stumm.mp4"
    with av.open(str(src), "w") as out:
        v = out.add_stream("mpeg4", rate=4)
        v.width, v.height, v.pix_fmt = 64, 64, "yuv420p"
        for i in range(4):
            f = av.VideoFrame.from_ndarray(np.zeros((64, 64, 3), np.uint8), format="rgb24")
            f.pts = i
            for p in v.encode(f):
                out.mux(p)
        for p in v.encode():
            out.mux(p)
    with pytest.raises(RuntimeError, match="keinen Ton"):
        importer.import_media(src, tmp_path / "r", "2026-12-02T10:00:00+01:00")
    assert not any((tmp_path / "r").iterdir())


# ------------------------------------------------------------------ in the app (Service)

def test_app_import_needs_consent(tmp_path):
    from test_service import make_service

    src = tmp_path / "ton.m4a"
    _make_video(src, seconds=2, video=False)
    with pytest.raises(RuntimeError, match="zugestimmt"):
        make_service().import_file(str(src), consent=False)


def test_app_import_runs_in_background_and_names_the_new_recording(tmp_path):
    from test_service import make_service, wait_until

    src = tmp_path / "Schulung-20261019_130314-Besprechungsaufzeichnung.mp4"
    _make_video(src, seconds=6, change_at=3)
    svc = make_service()
    svc.import_file(str(src), consent=True)
    assert wait_until(lambda: svc.state()["imported"] == "2026-10-19_130314", timeout=30)
    assert svc.state()["importing"] is None
    entry = next(r for r in svc.recordings() if r["id"] == "2026-10-19_130314")
    assert entry["imported"] and entry["audio"] and entry["title"] == "Schulung"


def test_app_no_second_import_or_recording_while_importing(tmp_path):
    from test_service import make_service

    src = tmp_path / "ton.m4a"
    _make_video(src, seconds=2, video=False)
    svc = make_service()
    svc._import = {"name": "anderes.mp4", "progress": 0.5}     # one is running
    with pytest.raises(RuntimeError, match="schon"):
        svc.import_file(str(src), consent=True)
    with pytest.raises(RuntimeError, match="importiert"):
        svc.start_recording(consent=True)


def test_app_failed_import_is_a_notice_and_leaves_nothing(tmp_path):
    from test_service import make_service, wait_until

    src = tmp_path / "kaputt.mp4"
    src.write_bytes(b"not a video")
    svc = make_service()
    svc.import_file(str(src), consent=True)
    assert wait_until(lambda: svc.state()["importing"] is None and svc.state()["notice"], timeout=10)
    assert "kaputt.mp4" in svc.state()["notice"]
    assert not [p for p in svc._s.recordings.iterdir()] if svc._s.recordings.exists() else True
