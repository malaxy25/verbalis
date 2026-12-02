# Verbalis

[![Tests](https://github.com/malaxy25/verbalis/actions/workflows/tests.yml/badge.svg)](https://github.com/malaxy25/verbalis/actions/workflows/tests.yml)
[![Build & Release](https://github.com/malaxy25/verbalis/actions/workflows/release.yml/badge.svg)](https://github.com/malaxy25/verbalis/actions/workflows/release.yml)
[![Dependabot](https://github.com/malaxy25/verbalis/actions/workflows/dependabot/dependabot-updates/badge.svg)](https://github.com/malaxy25/verbalis/actions/workflows/dependabot/dependabot-updates)
[![Neueste Version](https://img.shields.io/github/v/release/malaxy25/verbalis?label=release)](https://github.com/malaxy25/verbalis/releases/latest)

Verbalis records conversations – your own microphone **and** the system audio,
i.e. everyone in a Teams call – and turns them into a transcript. It understands
Standard German and Swiss German. Everything runs locally; nothing leaves the
computer.

The user interface and all user-facing messages are German, the code and the
documentation English.

## Features

- **Two-track recording:** microphone (`me`) and system audio (`others`) in sync,
  so "me vs. the others" is clear without speaker recognition.
- **Transcription in the background** with faster-whisper; Swiss German
  fine-tunes supported. Pause/resume, remaining time, automatic pause while
  recording.
- **Correcting in the transcript:** click a paragraph, fix it; Verbalis suggests
  rules for a correction list (e.g. «Toko» → «tocco») that apply to all future
  transcripts.
- **Audio retention:** compressed to 16 kHz FLAC after recording (one hour ≈
  100 MB), deleted after N days and/or above a size limit. Transcripts stay.
- **Screen snapshots (beta):** while recording, Verbalis keeps a picture of a monitor or a window
  (e.g. the Teams meeting) whenever the shared content changes – a new slide, another page. The pictures
  are linked in `transcript.md` at the right time, so an AI writing the minutes knows what was shown.
- **Search** across all recordings: titles, people, notes and the transcript text.
- **Switch devices during a recording** (beta): microphone, system audio and the screen for snapshots.
- **Consent** is confirmed before every recording and stored with it.

## Architecture

```
UI (HTML/JS in a pywebview window)        app.py, ui/index.html
        │  JavaScript calls Python directly
Service: recording, queue, history        service.py
Pipeline: audio files, metadata           pipeline.py
 ├─ audio/          two-track recording (microphone + loopback)
 ├─ transcription/  exchangeable backends (faster-whisper), model management
 ├─ transcript.py   merge tracks, Markdown/JSON
 ├─ diarization.py  telling the other speakers apart
 ├─ screens.py      screen snapshots, cut to the shared content afterwards
 ├─ search.py       search across recordings
 ├─ corrections.py  correction list
 └─ evaluation.py   word error rate for model comparisons
```

## Setup

Python 3.11 or newer.

```bash
python -m venv .venv
# Windows:  .venv\Scripts\activate
# Ubuntu:   source .venv/bin/activate
pip install -e ".[dev]"
```

## Linux (experimental)

Runs from the repository only – there is no installer or automatic update for Linux.
Not yet tested on real hardware; please report problems with «Problem melden».

- **PipeWire** with `pipewire-pulse` (default on Ubuntu 22.04+) or PulseAudio. The system audio
  comes from the speaker's «monitor» source.
- **Window:** GTK or Qt, e.g. `sudo apt install python3-gi gir1.2-webkit2-4.1` (with a venv created
  using `--system-site-packages`) or `pip install pywebview[qt]`.
- **Call detection:** `pactl` (package `pulseaudio-utils`) lists the programs using the microphone.
- **Notifications:** `notify-send` (package `libnotify-bin`, 0.7.10+ for the click action).
- Start with `verbalis app`. A second start shows «Verbalis ist bereits geöffnet.»

Install without cloning the repository, directly from GitHub with [pipx](https://pipx.pypa.io)
(`sudo apt install pipx`); replace the version with the latest release (0.7.34 or newer):

```bash
pipx install "verbalis[qt] @ git+https://github.com/malaxy25/verbalis.git@v0.7.34"
verbalis app
```

`[qt]` brings the Qt window along (no system GTK packages needed). Update: the same command with the
new version and `--force`. The app shows when a new version is out, but can't update itself on Linux.

## Mac

For Macs with Apple Silicon (M1 or newer). Tested on real Macs since 0.7.24.

1. Open `Verbalis-X.Y.Z-macos-arm64.dmg` and drag **Verbalis** onto «Programme» – or just open
   Verbalis: it offers to move itself there (into the personal «Programme» folder without an
   administrator account) and starts again from there.
2. **First start: macOS blocks the app** as long as it is not notarized by Apple («Verbalis»
   kann nicht geöffnet werden). Close the message, then open Systemeinstellungen → Datenschutz &
   Sicherheit, scroll down to the notice about Verbalis and click **«Dennoch öffnen»**, confirm with
   your password. This is needed once; updates keep it. Notarized versions (see
   [Code signing policy](#code-signing-policy)) only ask once whether to open an app from the internet.
3. On the first recording macOS asks twice: for the **Mikrofon** and for **audio recording**
   (Bildschirm- & Systemaudioaufnahme – the others' voices). Allow both. If you clicked «Nicht
   erlauben»: Systemeinstellungen → Datenschutz & Sicherheit → Mikrofon or Bildschirm- &
   Systemaudioaufnahme, switch Verbalis on, restart Verbalis.

From **macOS 14.2** Verbalis records the system audio itself – «Systemton kommt über:
Systemton (alle Programme)», preselected, like loopback on Windows. You keep hearing the call.

Older Macs need the free virtual audio device **BlackHole 2ch** instead: install it, create a
«Gerät mit mehreren Ausgängen» in Audio-MIDI-Setup with your headset **and** BlackHole, let
Teams play through it and choose BlackHole in Verbalis.

Updates install themselves from the update notice, like on Windows.

## Start by double-click (Windows)

Once, inside the repo with the `.venv` activated:

```powershell
pip install -e ".[dev]"
.\tools\create-shortcut.ps1
```

This creates «Verbalis» on the desktop and in the Start menu. The shortcut
starts `.venv\Scripts\verbalis-app.exe` without a console window and points to
the repo, so updates take effect immediately. Errors are logged to
`~/.verbalis/verbalis.log`. The app can only be opened once at a time.

## Using the app

- **Record:** pick the microphone and the device Teams plays sound on, confirm
  that all participants consent, start and stop with the red button. The small
  button below pauses and resumes; paused time is not recorded.
- **Transcript:** created automatically in the background after stopping, with
  progress and remaining time. The model stays loaded, so the next
  transcription starts faster.
- **Correct:** click a paragraph, edit, save. Verbalis suggests the changed
  words for the correction list; ticked suggestions apply from then on.
- **Spelling:** while correcting, misspelled words are underlined; right-click
  for suggestions or «Als richtig merken». Uses the Swiss German dictionary of
  LibreOffice (GPL), downloaded on first use.
- **Settings:** your name, label for the others, model, speed (accurate/fast),
  keywords, correction list (add entries by hand, click a word to add another
  variant), audio retention and recordings folder.
- **Screen snapshots (beta):** in the recording view choose «Bildschirm-Schnappschüsse»: none, a whole monitor or one
  window (windows only on Windows). If a Teams call is open while the whole screen is captured, Verbalis
  suggests «Bilder nur vom Meeting-Fenster?» – never switched automatically (when you share yourself,
  the whole screen is right). «Bilder pausieren» stops the pictures while the audio goes on; with
  «Schnappschüsse erst nach Klick starten» they begin only on request. After the recording the pictures are cut to the
  shared content and only those shown long enough (default 5 s, no repeats) go into the transcript.
  The panel «Bilder» above the transcript shows all of them: take a picture in or out (Shift+click for a
  range), show the original, delete; `transcript.md` follows.
- **Speakers:** on the Teams track Verbalis tells the other participants apart
  («Gegenüber 1», «Gegenüber 2», …). Above the transcript, listen to a short sample of
  each, give names, merge two that are the same person; click a name in the text to move
  a paragraph to someone else. On by default for the others, off for the own microphone
  (switch on for meetings in a room); both in the settings. Voice prints are only used
  within one recording and never stored.
- **Updates:** Verbalis checks GitHub for a newer version at start (can be
  switched off). A notice bottom left opens the release notes and installs the
  update. After an update, «Neu in Verbalis» shows what changed.
- **Log:** the «Log» tab in the settings shows the log with a filter for warnings and errors.
  «Exportieren …» saves a ZIP for bug reports – without names, paths or
  conversation content.

## Data

Everything lives in `~/.verbalis` (override with the `VERBALIS_HOME` environment
variable):

| Path | Content |
|---|---|
| `settings.json` | settings |
| `corrections.json` | correction list |
| `dictionaries/` | spelling dictionary (downloaded on first use) |
| `words.txt` | words marked as correct |
| `stats.json` | speed per model, for the remaining-time estimate |
| `models/` | converted models |
| `recordings/YYYY-MM-DD_HHMMSS/` | `me.flac`, `others.flac`, `meta.json`, `transcript.md/.json` |
| `…/screens/` | screen snapshots `HH-MM-SS.png` (recording time), thumbnails in `.thumbs/` |
| `…/screens_crop/` | pictures cut to the shared content that `transcript.md` links; choices by hand in `index.json` |
| `verbalis.log` | log file, rotates at 1 MB (one backup `verbalis.log.1`) |

During a recording audio is written as WAV (crash-safe) and compressed afterwards.

**Upgrading from «Mitschrift» (≤ 0.6):** on first start Verbalis moves settings,
correction list, models and recordings from `~/.mitschrift` to `~/.verbalis` and
renames files and fields. A note file is left in the old folder, which can then
be deleted.

## Command line

Commands and options are English, output is German.

```bash
verbalis app                                   # open the UI
verbalis devices                               # list microphones and speakers
verbalis record --speakers jabra --duration 30 # record (asks for consent)
verbalis transcribe ~/.verbalis/recordings/2026-10-07_143000 --name Andrea
verbalis transcribe … --model large-v3 --keywords "tocco, Höngg" --beam 1
verbalis speakers-test <folder> --thresholds 0.6 0.7 0.8   # speakers per threshold, numbers only
```

`verbalis import <file> …` turns an audio or video file (e.g. a Teams meeting recording, mp4/m4a/mp3/wav) into
a recording: the sound becomes the «others» track (speakers told apart as usual), a video gives screen
snapshots like a live recording (one frame per second through the same change detection). Title and start
come from the Teams file name. Then choose «Transkribieren» in the app. About 1 minute per hour of video.

`--beam 1` is about twice as fast but slightly less accurate.

## Models and comparison

```bash
verbalis models                                # overview with status
pip install -e ".[convert]"                    # once, large (torch)
verbalis convert-model Flix-AI/flix-swissgerman-full
verbalis compare <folder> --reference testdata/reference_standard_german.txt
```

`compare` runs all recommended models on the first 3 minutes (`--until 0` for the
whole recording) and writes `comparison.md` with load time, compute time,
real-time factor and word error rate (WER), plus one transcript per model.

**Nvidia graphics card (experimental, Windows and Linux):** Verbalis transcribes on the GPU when
NVIDIA's cuBLAS and cuDNN libraries are there (about 1.3 GB download, 1.7 GB on disk, in
`~/.verbalis/cuda`); otherwise, and after any GPU error, on the CPU:

```bash
verbalis gpu              # status: graphics card, libraries, CPU or GPU
verbalis gpu --install    # once: download cuBLAS 12.8 + cuDNN 9.10 from PyPI (SHA-256 checked)
```

With the installed app: `%LOCALAPPDATA%\Programs\Verbalis\verbalis-cli.exe gpu --install`. The app
then uses the GPU too (log: «runs on the Nvidia GPU»). `--device cpu` forces the CPU.

**In the app:** Einstellungen → Diagnose → «Experimentell: Tempo und neue Systeme» shows the graphics
chip, loads the Nvidia libraries or MLX (Mac, about 90 MB into `~/.verbalis/mlx`) with one button, and
measures the speed on 2 minutes of the newest recording (CPU against graphics chip). «Meldung testen» and
«Anruf-Erkennung prüfen» help on Linux. All results go into «Diagnose kopieren» / «Problem melden».

**Mac with M chip – GPU (experimental, measuring only):** today Verbalis only uses the CPU of a Mac.
`mlx:` before a model name transcribes on the GPU with MLX (no beam search, keywords go into the prompt);
the model is converted once into `~/.verbalis/models/mlx/`:

```bash
pip install -e ".[mac-gpu]"
verbalis compare <folder> --reference transcript --until 600 --name Andrea   --models gcoli/whisper-large-v3-turbo-swiss-german-mit mlx:gcoli/whisper-large-v3-turbo-swiss-german-mit
verbalis compare <folder> --reference transcript --until 600 --name Andrea --beam 1   --models gcoli/whisper-large-v3-turbo-swiss-german-mit   # fair: also greedy on the CPU
```

Models are downloaded on first use, with progress in the app; the model list in
the settings shows which ones are already on this computer. Flix only exists in
Transformers format upstream, so a ready-converted copy is provided in
`malaxy/flix-swissgerman-ct2` (model card in `tools/flix-model/`).

Model updates: before transcribing, Verbalis compares the model files on this
computer with the latest ones on Hugging Face (documentation changes don't count)
and downloads newer ones with progress and a notice. The settings show each model's
revision, download date, available updates and a link to its page on its own
tile; the chosen tile is the default model. For Flix, a
monthly GitHub Action watches the original and opens an issue when it has new model
files – our copy only changes when we convert, compare and upload a new version.

Any Hugging Face Whisper model can be converted with `convert-model` and used with
`--model <hf-id>`. The read-aloud text for tests is in
`testdata/read_aloud_zurich.md`.

All models write Swiss German as **Standard German**. That is usually what you
want for minutes, but it is a translation, not a verbatim record – correct
translations worded differently also count as errors in the WER, so compare
models relative to each other.

## Choosing the best model for your calls

Benchmarks of other people measure other audio. What counts is how well a model
understands *your* calls:

1. Record a real call, let Verbalis transcribe it and **correct the transcript
   completely** in the app – this becomes the reference.
2. Compare the candidates on that recording:
   ```bash
   verbalis compare <folder> --reference transcript \
       --models Flix-AI/flix-swissgerman-full gcoli/whisper-large-v3-turbo-swiss-german-mit large-v3
   ```
   `comparison.md` shows the word error rate overall and per track (your voice vs.
   Teams) plus the speed on this computer. Repeat with two or three calls of
   different kinds before deciding.
3. Pick the default on the model tiles in the settings.

To compare an old and a new Flix: the old conversion stays available as
`malaxy/flix-swissgerman-ct2`, a fresh local conversion is used for
`Flix-AI/flix-swissgerman-full`.

## Privacy, storage and law

**What Verbalis does**

- Records and transcribes **only on this computer**. Audio and transcripts are never
  uploaded. Network access is limited to: update check (GitHub), model and dictionary
  downloads (Hugging Face, LibreOffice on GitHub) and «Problem melden» (only when the user sends
  a report) – no recording data is sent.
- **Storage:** `~/.verbalis/recordings/` in the user's profile (Windows:
  `C:\Users\<name>\.verbalis`), readable with that user's permissions only, as far as the
  operating system enforces it. A different folder can be set; Verbalis warns if it lies in a
  folder synchronised by OneDrive, Dropbox, iCloud & co., because recordings would then be
  copied to the cloud.
- **Retention:** audio is compressed after transcription and deleted after the configured
  number of days or when the size limit is exceeded; transcripts and screen snapshots stay until
  deleted by hand (single pictures in the panel «Bilder», or the whole recording).
  Recordings without a transcript are never deleted automatically. Deleting a recording
  removes its folder completely.
- **Screen snapshots** are off by default and only taken during a recording, of the monitor or window
  the user chose; they can show other people's shared content – include them when asking for consent.
- **Consent:** before every recording the user confirms that all participants agreed
  (Swiss criminal law, StGB Art. 179ter). `meta.json` stores time, wording and version of
  that confirmation – written at the start, so it survives a crash. Verbalis can't verify
  consent itself; it records that the user confirmed it.
- **Honest records:** `meta.json` states how a recording ended (complete, ended early by a
  device error or full disk, not stopped cleanly, interrupted by a crash); the app shows it.
- **Log export** for support contains no recordings or transcripts; the home path, the
  names of the user and the others and all audio device names are removed.
- **Updates** (app and models) only after confirmation; downloads are checked against the
  size and SHA-256 published by GitHub. Models are loaded from a fixed, approved revision;
  the previous one is kept for going back.

**What Verbalis can't do – to be arranged by the organisation**

- encryption of the disk (BitLocker / FileVault) and access to the computer
- backups: whether and where `~/.verbalis` is backed up, and how long
- the consent and information process for customer calls, and who is responsible for the data
- what happens to recordings when an employee leaves or a device is replaced

Recordings contain personal data; they are excluded from the repo via `.gitignore`.

## Releases and installer

A release needs no manual tag: raise the version, add a CHANGELOG section and push.
When the **Tests** workflow is green for that push and the version has no tag yet, the
**Release** GitHub Action builds exactly the tested commit:

1. bundles Verbalis with PyInstaller (`packaging/verbalis.spec`) into `Verbalis.exe`
   (app, no console) and `verbalis-cli.exe` (command line),
2. runs `verbalis-cli selftest` on the bundle,
3. builds `Verbalis-<version>-setup.exe` with Inno Setup (`packaging/verbalis.iss`),
4. builds `Verbalis.app` for macOS in parallel (self-tested on a GitHub Mac, DMG and ZIP),
5. publishes one GitHub Release with both files and the matching CHANGELOG section – a failing
   Mac build doesn't block the Windows release.

Then it creates the tag `v<version>`. The installer installs per user into
`%LOCALAPPDATA%\Programs\Verbalis` without admin rights; installing a newer
version updates in place and keeps `~/.verbalis`. As long as the installer is not signed, Windows
SmartScreen warns on first install («Weitere Informationen» → «Trotzdem ausführen»).

The workflow can also be started manually (Actions → Release → Run workflow): it then
only builds and attaches the installer to the run, without publishing.

The build uses the exact versions in `packaging/requirements-build.txt`.

Local build: `pip install -c packaging/requirements-build.txt -e ".[build]"`, then
`pyinstaller packaging/verbalis.spec --noconfirm`.

## Code signing policy

Windows: free code signing provided by [SignPath.io](https://signpath.io), certificate by
[SignPath Foundation](https://signpath.org). macOS: signed with an Apple Developer ID and notarized
by Apple. Setup and order of the switch: [docs/CODE-SIGNING.md](docs/CODE-SIGNING.md).

- Only installers built by the GitHub Actions release workflow from this repository are signed –
  nothing built on a personal computer. Every Windows signing request is approved by hand.
- **Committers and reviewers:** [Andrea Frehner](https://github.com/malaxy25) (owner). Changes by
  others come as pull requests and are reviewed before merging.
- **Approvers:** [Andrea Frehner](https://github.com/malaxy25).
- **Privacy:** this program will not transfer any information to other networked systems unless
  specifically requested by the user or the person installing or operating it – see
  [Privacy, storage and law](#privacy-storage-and-law): the update check and model downloads can be
  switched off or need a confirmation, «Problem melden» is only sent on request, recordings and
  transcripts never leave the computer.

## Development

```bash
pytest
```

The GitHub Action runs the tests on Windows and Ubuntu with Python 3.11 and 3.13.
Dependabot proposes grouped dependency updates once a month as pull requests;
merge them when the tests are green.
Open work is tracked in [`BACKLOG.md`](BACKLOG.md), changes in
[`CHANGELOG.md`](CHANGELOG.md), the maintenance routine in
[`MAINTENANCE.md`](MAINTENANCE.md). How the code is tested – and what isn't – is in
[`docs/TESTING.md`](docs/TESTING.md); a quick start for a new developer or AI in
[`docs/AI-CONTEXT.md`](docs/AI-CONTEXT.md).

After adding or renaming tests run `python tools/test_catalog.py` (CI checks it).
The UI can be viewed in a browser with sample data: `python tools/ui_preview.py`.

## License

MIT

### Models

- **Schweizerdeutsch turbo (default):** [gcoli/whisper-large-v3-turbo-swiss-german-mit](https://huggingface.co/gcoli/whisper-large-v3-turbo-swiss-german-mit),
  MIT – a fine-tune of OpenAI's `whisper-large-v3-turbo` (MIT) on the Swiss Parliaments Corpus and the
  Gemeinderat Zürich Audio Corpus by **FHNW/i4ds** (MIT), labels partly from `whisper-large-v3` (Apache 2.0).
  Thanks to FHNW/i4ds for the corpora. Commercial use is permitted (checked 15 Oct 2026).
- **Speaker diarization:** pyannote segmentation 3.0 (MIT) and 3D-Speaker ERes2Net (Apache 2.0) via sherpa-onnx.
