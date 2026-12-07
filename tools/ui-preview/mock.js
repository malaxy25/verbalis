// Fake backend for tools/ui_preview.py: answers the pywebview API with sample data.
window.__scenario = window.__scenario || "transcript";
// as in settings.py (PROMPT_INTRO, DEFAULT_PROMPTS); the preview's «Meeting» is changed, so «Standard» shows a difference
const PROMPT_INTRO = "Lies das Transkript {transkript}.\n{bilder}\nDas Transkript ist aus Schweizerdeutsch übersetzt, Fachbegriffe sind teils verhört. Korrigiere sie anhand der Bilder und des Zusammenhangs.\n\nAufnahme: {titel} ({datum}, {dauer})\nProjekt: {projekt}\nTeilnehmende: {teilnehmende}\nNotizen: {notizen}\n";
const DEFAULT_PROMPTS = [
  { id: "meeting", name: "Meeting", text: PROMPT_INTRO + "\nFasse die Besprechung als Meeting zusammen und lege es unter dem Projekt im Vault ab. Nur ausdrücklich Entschiedenes als Entscheid notieren, Vorschläge als Vorschlag. Personennamen nicht korrigieren." },
  { id: "training", name: "Schulung", text: PROMPT_INTRO + "\nFasse die Besprechung nach Themen zusammen." },
];
const segments = [
  ["Andrea", 1, "Guten Tag zusammen. Das ist eine Testaufnahme für die Mitschrift, und ich lese jedes Mal genau denselben Text vor."],
  ["Gegenüber", 9, "Ja, danke. Können wir kurz mit dem Hund über das nächste Release von Toko sprechen? Die Deadline ist am 24. Oktober."],
  ["Andrea", 17, "Gerne. Das Budjet liegt bei 25'300 Franken, das sollte reichen, wenn wir den Umfang halten."],
  ["Gegenüber", 25, "Darf ich noch kurz ergänzen: Die Schnittstelle zum ERP ist noch nicht getestet."],
  ["Gegenüber", 33, "Das nehmen wir in die nächste Sitzung mit."],
].map(([s, t, x], i) => s === "Andrea" ? { speaker: s, track: "me", start: t, end: t + 6, text: x }
  : { speaker: i === 1 || i === 4 ? "Gegenüber 1" : "Gegenüber 2", speaker_id: i === 1 || i === 4 ? "others-1" : "others-2",
      track: "others", start: t, end: t + 6, text: x });
// interjections while someone else speaks (reading flow)
segments.push({ speaker: "Andrea", track: "me", start: 11, end: 11.4, text: "mhm", aside: true },
              { speaker: "Andrea", track: "me", start: 27, end: 27.5, text: "Ja, genau.", aside: true });
segments.sort((x, y) => x.start - y.start);
const speakerMap = { "others-1": { name: "Gegenüber 1", track: "others" }, "others-2": { name: "Gegenüber 2", track: "others" } };
for (let n = 3; n <= 7; n++) {   // short extra speakers – diarization of real calls finds many
  speakerMap[`others-${n}`] = { name: `Gegenüber ${n}`, track: "others" };
  segments.push({ speaker: `Gegenüber ${n}`, speaker_id: `others-${n}`, track: "others", start: 33 + n * 4, end: 33 + n * 4 + n / 2, text: "Ja, genau." });
}
// screen snapshots (screens.overview): the chosen ones are cut copies in screens_crop/, the others left out with a reason
const pictures = [[0, ""], [3, "short"], [8, ""], [12, "short"], [20, "same", 0], [30, ""], [36, "short"], [44, ""]]
  .map(([t, reason, same]) => {
    const name = `00-00-${String(t).padStart(2, "0")}.png`;
    return { t, source: `screens/${name}`, file: reason ? null : `screens_crop/${name}`, used: !reason, reason,
             same_as: same ?? null, manual: null, auto: reason };
  });
function mockScreenData() {
  return { pictures: pictures.map(({ auto, ...p }) => ({ ...p })),
           screens: pictures.filter((p) => p.used).map((p) => ({ t: p.t, file: p.file, source: p.source, manual: p.manual })) };
}
function mockChoosePictures(sources, choice) {   // as screens.choose_by_hand
  for (const p of pictures.filter((x) => sources.includes(x.source))) {
    p.manual = choice === "auto" ? null : choice;
    p.used = choice === "auto" ? !p.auto : choice === "in";
    p.reason = p.used ? "" : choice === "out" ? "manual" : p.auto;
    p.file = p.used ? p.source.replace("screens/", "screens_crop/") : null;
  }
  window.__chosen = [sources, choice];
  return mockScreenData();
}
const recs = [
  { id: "2026-10-08_093012", start: "2026-10-08T09:30:12+02:00", duration_s: 1834, status: "running", error: null, audio: true, audio_mb: 60, audio_delete: null },
  { id: "2026-10-15_100000", start: "2026-10-15T10:00:00+02:00", duration_s: null, status: "planned", audio: false, audio_mb: 0, title: "Weekly mit dem Team", project: "tocco Release", participants: { me: ["Andrea"], others: ["Eva Beispiel", "Tom Muster"] }, notes: "Agenda: Release-Termin" },
  { id: "2026-10-07_204727", title: "Sprint Review", project: "Verbalis", participants: { me: ["Andrea"], others: ["Hans Muster", "Eva Beispiel"] }, notes: "Release am Freitag besprechen", start: "2026-10-07T20:47:27+02:00", duration_s: 66.1, status: "done", error: null, audio: true, audio_mb: 2.4, audio_delete: "2026-10-10T20:47+02:00" },
  { id: "2026-10-07_143000", start: "2026-10-07T14:30:00+02:00", duration_s: 412, status: "none", error: null, audio: true, audio_mb: 14, audio_delete: null, people: {} },
  { id: "2026-10-06_101500", start: "2026-10-06T10:15:00+02:00", duration_s: 2710, status: "error", error: "Modell konnte nicht geladen werden.", audio: true, audio_mb: 80, audio_delete: null },
];
const ok = (d) => Promise.resolve({ ok: true, data: d });
let t0 = 754;
window.pywebview = { api: {
  version: () => ok("0.7.0"),
  settings: () => ok({ default_prompts: DEFAULT_PROMPTS, prompt_intro: PROMPT_INTRO, prompts: window.__prompts || [{ ...DEFAULT_PROMPTS[0], text: DEFAULT_PROMPTS[0].text.replace("im Vault", "im Vault C:/Vault/Projekte") }, DEFAULT_PROMPTS[1]], diarize_others: "on", diarize_me: "off", speaker_split: "normal", asides: "on", auto_transcribe: "off", live_transcribe: "on", keep_display_on: "on", call_detection: "on", max_recording_min: "120", screen_min_s: "5", model_auto_update: "off", storage_warning: window.__scenario === "dev" ? "Der Aufnahmeordner liegt in einem synchronisierten Ordner (Verbalis in «onedrive - tocco ag»). Aufnahmen würden so in die Cloud kopiert – für vertrauliche Gespräche einen lokalen Ordner wählen." : null, update_check: "on", name: "Andrea", others: "Gegenüber", model: "gcoli/whisper-large-v3-turbo-swiss-german-mit", quality: "accurate", keywords: "tocco, Höngg", recordings_dir: "", microphone: "", speakers: "", audio_days: "3", audio_max_mb: "", recordings_path: "C:\\Users\\AndreaFrehner\\.verbalis\\recordings" }),
  acceleration_info: () => ok(window.__scenario === "linux"
    ? { kind: "nvidia", ready: false, problem: "Keine Nvidia-Grafikkarte gefunden (oder kein aktueller Nvidia-Treiber).", can_install: false, size: "1.3 GB", task: null, phase: "", progress: null, error: null, speed: null, notification: { ok: true, clicked: true, detail: "Meldung gezeigt und angeklickt – Verbalis kam nach vorne." }, calls: { ok: true, detail: "Call erkannt: Teams – am Mikrofon: teams-for-linux" } }
    : { kind: "nvidia", ready: false, problem: "Die Nvidia-Bibliotheken (cuBLAS, cuDNN) fehlen noch – einmalig laden: Einstellungen → Diagnose → «Nvidia-Bibliotheken laden» oder verbalis gpu --install", can_install: true, size: "1.3 GB", task: null, phase: "", progress: null, error: null,
        speed: ["CPU: 81.2 s für 120 s Audio (0.68× Echtzeit)", "Nvidia-Grafikkarte: 27.5 s für 120 s Audio (0.23× Echtzeit) – 3.0× so schnell wie die CPU", "Übereinstimmung der Texte: 97%"],
        notification: null, calls: null }),
  start_acceleration_install: () => ok(null),
  start_speed_test: () => ok(null),
  test_notification: () => ok({ ok: true, detail: "Meldung gezeigt – bitte darauf klicken.", clicked: false }),
  check_calls: () => ok({ ok: false, detail: "Kein Call-Programm am Mikrofon – kein Programm am Mikrofon", programs: [] }),
  devices: () => window.__scenario === "nomic" ? ok({ platform: "win32", virtual_device: true, microphones: [], speakers: ["Lautsprecher (Realtek(R) Audio)"], default_microphone: "", default_speakers: "Lautsprecher (Realtek(R) Audio)", problems: ["Es wurde kein Mikrofon gefunden. Headset oder Mikrofon anschliessen – und unter Windows in den Einstellungen → Datenschutz und Sicherheit → Mikrofon den Zugriff für Desktop-Apps erlauben. Danach «Geräte neu laden»."] }) : ok({ platform: window.__scenario === "linux" ? "linux" : "win32", virtual_device: true, problems: [], microphones: ["Microphone Array (Intel® Smart Sound Technology)", "Jabra Evolve2 65"], speakers: ["Speakers (Realtek(R) Audio)", "Jabra Evolve2 65"], default_microphone: "Microphone Array (Intel® Smart Sound Technology)", default_speakers: "Speakers (Realtek(R) Audio)" }),
  models: () => ok([
    { id: "gcoli/whisper-large-v3-turbo-swiss-german-mit", name: "Schweizerdeutsch turbo (gcoli)", size_gb: 1.6, description: "Schweizerdeutsch-Fine-Tune von large-v3-turbo: bestes Ergebnis in echten Teams-Anrufen, etwa doppelt so schnell wie Flix, MIT-Lizenz auch für Trainingsdaten", status: "auf diesem PC", local: true, label: "gcoli – auf diesem PC", page: "https://huggingface.co/gcoli/whisper-large-v3-turbo-swiss-german-mit", revision: "7d1c0aa", loaded: "2026-10-12T09:10+02:00", source: "Hugging Face" },
    { id: "Flix-AI/flix-swissgerman-full", name: "Flix Schweizerdeutsch", size_gb: 3.1, description: "Schweizerdeutsch-Fine-Tune (large-v3), langsamer", status: "auf diesem PC", local: true, label: "Flix-AI/flix-swissgerman-full – auf diesem PC", page: "https://huggingface.co/malaxy/flix-swissgerman-ct2", revision: "4f2e9c1", loaded: "2026-10-08T15:20+02:00", source: "Hugging Face" },
    { id: "large-v3", name: "Whisper large-v3", size_gb: 3.1, description: "Original von OpenAI, fast gleich gut, etwas schneller", status: "wird bei Bedarf heruntergeladen (ca. 3,1 GB)", local: false, label: "large-v3 – wird bei Bedarf heruntergeladen (ca. 3,1 GB)", page: "https://huggingface.co/Systran/faster-whisper-large-v3", revision: null, loaded: null, source: "Hugging Face" },
    { id: "large-v3-turbo", previous: true, name: "Whisper large-v3 turbo", size_gb: 1.6, description: "deutlich schneller, aber schwächer bei Dialekt", status: "auf diesem PC", local: true, label: "large-v3-turbo – auf diesem PC", page: "https://huggingface.co/mobiuslabsgmbh/faster-whisper-large-v3-turbo", revision: "0c94664", loaded: "2026-10-07T21:43+02:00", source: "Hugging Face" }]),
  check_models_now: () => ok([
    { id: "gcoli/whisper-large-v3-turbo-swiss-german-mit", name: "Schweizerdeutsch turbo (gcoli)", size_gb: 1.6, description: "Schweizerdeutsch-Fine-Tune", local: true, revision: "540fb2e", loaded: "2026-10-08T15:20+02:00", source: "Hugging Face", check: { state: "current", changed: "2026-09-30T10:00+02:00", checked: new Date().toISOString() } }]),
  model_updates: () => new Promise((res) => setTimeout(() => res({ ok: true, data: { "Flix-AI/flix-swissgerman-full": { revision: "9be17d0", changed: "2026-11-02T08:00+01:00" } } }), 300)),
  open_model_page: (id) => { window.__modelPage = id; return ok(null); },
  update_model: (id) => { window.__modelDl = { model: id, progress: 0.42 }; return ok(null); },
  rollback_model: (id) => { window.__rolledBack = id; return ok("a".repeat(40)); },
  dismiss_model_updates: () => { window.__modelsDismissed = true; return ok(null); },
  dismiss_notice: () => { window.__noticeGone = true; return ok(null); },
  recordings: () => ok((list => window.__scenario === "transcript" ? list.map((a, i) => i === 1 ? { ...a, state: "interrupted", problem: "Verbalis wurde während der Aufnahme beendet (Absturz oder Stromausfall). Das Audio bis dahin ist gesichert.", missing_tracks: ["others"] } : a) : list)(window.__scenario === "paused" ? recs.map((a, i) => i === 0 ? { ...a, status: "paused" } : a) : window.__scenario === "empty" ? [] : window.__scenario === "recording" ? [{ id: "2026-10-08_110000", start: "2026-10-08T11:00:00+02:00", duration_s: null, status: "recording", audio: true, audio_mb: 0, title: "Weekly mit dem Team", participants: window.__participants || { me: ["Andrea"], others: ["Basil", "Sandra"] }, speaker_marks: window.__marks || [] }, ...recs.slice(1)] : recs)),
  state: () => ok({ recording: window.__scenario === "recording" ? { id: "2026-10-08_110000", duration_s: (t0 += 0.25), levels: { me: -14 - Math.random() * 6, others: -90 }, paused: !!window.__recPaused, others_silent_s: 75, others_device: "Speakers (Realtek(R) Audio)", disk_minutes_left: 42, live: { done_s: 600, recorded_s: Math.round(t0), problem: null, stopped: !!window.__liveStopped }, screens: { count: 7, problem: null, paused: !!window.__screensPaused }, screen: "monitor:1", meeting_window: window.__meetingDismissed ? null : { value: "window:Besprechung | Microsoft Teams", label: "Besprechung | Microsoft Teams", name: "Teams-Meeting" } } : null, model_updates: window.__modelsDismissed ? [] : ["Flix-AI/flix-swissgerman-full"], model_download: window.__modelDl || null, notice: window.__scenario === "notice" && !window.__noticeGone ? "Das Modell Flix-AI/flix-swissgerman-full wurde aktualisiert (neuer Stand 9be17d0). Details auf der Modellseite in den Einstellungen." : null, update: window.__scenario === "empty" ? null : { latest: "0.7.5" }, update_progress: window.__progress ?? null, job: { id: "2026-10-08_093012", phase: "Spur «Andrea» wird transkribiert", progress: 0.37, remaining_s: 1260 }, queued: [], pause: window.__scenario === "paused" ? "manual" : (window.__scenario === "recording" ? "recording" : null), recording_error: null, importing: window.__importing || null, imported: null, call: window.__scenario === "call" && !window.__callDismissed ? { app: "Teams", planned: { id: "2026-10-15_100000", title: "Weekly mit dem Team" } } : null }),
  transcript: () => ok({ title: "", header: { Modell: "Flix-AI/flix-swissgerman-full", Aufnahmedauer: "1.1 min", Rechenzeit: "1.7 min (1.54× Echtzeit)" }, tracks: { me: "Andrea", others: "Gegenüber" }, speakers: speakerMap, segments, markdown: "# x", edited: true, ...mockScreenData(), mark_doubts: window.__doubtsGone ? [] : [{ t: 41.5, name: "Sandra", heard: "Gegenüber 1" }] }),
  search: (query) => {   // simplified: lower case only; every finished recording has the sample transcript
    const words = query.toLowerCase().split(/\s+/).filter(Boolean);
    const has = (text) => words.every((w) => text.toLowerCase().includes(w));
    return ok(recs.filter((a) => a.status === "done" || has(a.title || "")).map((a) => {
      const found = a.status === "planned" ? [] : segments.map((g, index) => ({ ...g, index })).filter((g) => has(g.text));
      return { id: a.id, title: a.title || "", start: a.start, project: a.project || "", places: found.length,
        hits: found.length, in_details: has(`${a.title || ""} ${a.project || ""}`),
        snippets: found.slice(0, 3).map((g) => ({ index: g.index, start: g.start, speaker: g.speaker, hits: 1, text: g.text })) };
    }).filter((r) => r.places || r.in_details));
  },
  dismiss_mark_doubts: () => { window.__doubtsGone = true; return ok(null); },
  rename_speakers: (id, names) => { for (const [k, v] of Object.entries(names)) { speakerMap[k].name = v; segments.forEach((g) => { if (g.speaker_id === k) g.speaker = v; }); } window.__renamed = names; return ok([]); },
  merge_speakers: (id, src, dst) => { if (/^Gegenüber( \d+)?$/.test(speakerMap[dst].name) && !/^Gegenüber( \d+)?$/.test(speakerMap[src].name)) speakerMap[dst].name = speakerMap[src].name; segments.forEach((g) => { if (g.speaker_id === dst) g.speaker = speakerMap[dst].name; }); segments.forEach((g) => { if (g.speaker_id === src) { g.speaker_id = dst; g.speaker = speakerMap[dst].name; } }); delete speakerMap[src]; window.__merged = [src, dst]; return ok([]); },
  set_paragraph_speaker: (id, i, sid) => { segments[i].speaker_id = sid; segments[i].speaker = speakerMap[sid].name; window.__moved = [i, sid]; return ok(null); },
  speaker_sample: (id, sid) => { window.__sample = sid; return ok({ url: "data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAgD4AAAB9AAACABAAZGF0YQAAAAA=", start: 0 }); },
  split_paragraph: (id, i, first, second) => {
    const s = segments[i], middle = s.start + (s.end - s.start) * first.length / (first.length + second.length);
    segments.splice(i, 1, { ...s, text: first, end: middle }, { ...s, text: second, start: middle });
    return ok({ index: i + 1, suggestions: [] });
  },
  edit_transcript: (id, i, text) => { segments[i].text = text; return ok({ suggestions: [
    { variant: "Toko", target: "tocco", kind: "new", previous: null },
    { variant: "Limet nah", target: "Limmat", kind: "added", previous: null },
    { variant: "Hund", target: "Kunden", kind: "replaces", previous: "Hunde" } ] }); },
  corrections: () => ok([{ target: "Limmat", variants: ["Limetnah"] }, { target: "tocco", variants: ["Tokko", "Toko"] }]),
  remember_corrections: () => ok({ remembered: 2, replaced: 3 }),
  remove_correction: () => ok([{ target: "tocco", variants: ["Tokko"] }]),
  audio_usage: () => ok({ audio_mb: 412.3 }),
  delete_audio: () => ok(null),
  plan_recording: () => { const id = "2026-10-20_140000"; recs.unshift({ id, start: "2026-10-20T14:00:00+02:00", duration_s: null, status: "planned", audio: false, audio_mb: 0, title: "Aufnahme Mo 20.10., 14:00", project: "", participants: {}, notes: "" }); return ok(id); },
  update_details: (id, data) => { const r = recs.find((x) => x.id === id); if (r) Object.assign(r, data, data.participants ? { participants: Object.fromEntries(Object.entries(data.participants).map(([k, v]) => [k, Array.isArray(v) ? v : String(v).split(/[\n,]/).map((x) => x.trim()).filter(Boolean)])) } : {}); window.__details = [id, data]; return ok({ participants: (r && r.participants) || {} }); },
  projects: () => ok(["tocco Release", "Verbalis"]),
  extend_recording: () => { window.__extended = true; return ok(null); },
  keep_recording: () => { window.__kept_recording = true; return ok(null); },
  install_check: () => ok(window.__scenario === "macinstall" ? { reason: "Verbalis liegt in «Desktop», nicht im Ordner «Programme».", target: "/Users/andrea/Applications", target_name: "Programme (in deinem Benutzerordner)" } : null),
  install_to_applications: () => ok({ target: "/Users/andrea/Applications/Verbalis.app", left_behind: null }),
  dismiss_call: () => { window.__callDismissed = true; return ok(null); },
  audio_clip: (id, start, end) => { window.__clip = [start, end]; return ok({ url: "data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAgD4AAAB9AAACABAAZGF0YQAAAAA=", start }); },
  partial_transcript: () => ok({ until: 240, tracks: { me: "Andrea", others: "Gegenüber" }, segments: segments.filter((g) => g.start < 30).map((g) => ({ ...g, speaker: g.track === "me" ? "Andrea" : "Gegenüber", speaker_id: null })) }),
  reassign_speakers: (id, track, count) => new Promise((res) => setTimeout(() => {
    window.__reassigned = [track, count];
    for (const k of Object.keys(speakerMap)) if (+k.split("-")[1] > count) delete speakerMap[k];
    segments.forEach((g) => { if (g.speaker_id && !speakerMap[g.speaker_id]) { g.speaker_id = "others-1"; g.speaker = speakerMap["others-1"].name; } });
    res({ ok: true, data: [] });
  }, 600)),
  keep_audio: (id, keep) => { const r = recs.find((x) => x.id === id); if (r) { r.keep_audio = keep; r.audio_delete = keep ? null : "2026-10-10T20:47+02:00"; } window.__kept = [id, keep]; return ok(null); },
  preview_levels: (mic, spk) => { window.__previewing = true; return ok({ me: -22 - Math.random() * 10, others: -35 - Math.random() * 15 }); },
  stop_preview: () => { window.__previewing = false; return ok(null); }, transcribe: (id, people) => { window.__transcribed = [id, people]; return ok(null); }, open_folder: () => ok(null),
  start_recording: (...args) => { window.__startArgs = args; return ok("x"); },
  ai_prompt: (id, i) => { window.__aiPrompt = i; return ok("Lies das Transkript C:/Users/x/transcript.md. Fasse zusammen."); },
  screen_sources: () => ok({ windows_supported: true, monitors: [{ value: "monitor:1", label: "Ganzer Bildschirm 1 (1920×1080)" }, { value: "monitor:2", label: "Ganzer Bildschirm 2 (2560×1440)" }], meetings: [{ value: "window:Besprechung | Microsoft Teams", label: "Besprechung | Microsoft Teams", call: true }, { value: "window:Kalender | Microsoft Teams", label: "Kalender | Microsoft Teams", call: false }], windows: [{ value: "window:Konzept.pptx - PowerPoint", label: "Konzept.pptx - PowerPoint" }] }),
  // a grey «slide» with the time on it
  screen_image: (id, file) => ok("data:image/svg+xml," + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="480" height="270"><rect width="480" height="270" fill="#dde3ea"/><text x="24" y="60" font-family="sans-serif" font-size="28" fill="#333">${file.startsWith("screens_crop/") ? "Folie" : "Bildschirm"} ${file.split("/").pop().slice(0, 8)}</text><rect x="24" y="90" width="300" height="12" fill="#aab"/><rect x="24" y="115" width="260" height="12" fill="#aab"/></svg>`)),
  open_screen_image: (id, file) => { window.__openedImage = file; return ok(null); },
  choose_screens: (id, sources, choice) => ok(mockChoosePictures(sources, choice)),
  delete_screens: (id, sources) => { for (const s of sources) pictures.splice(pictures.findIndex((p) => p.source === s), 1); window.__deleted = sources; return ok(mockScreenData()); },
  pause_screens: (paused) => { window.__screensPaused = paused; return ok(null); },
  dismiss_meeting_window: () => { window.__meetingDismissed = true; return ok(null); }, stop_recording: () => ok("x"), save_settings: (d) => { window.__saved = d; return window.pywebview.api.settings().then((r) => ({ ok: true, data: { ...r.data, ...d } })); },
  pause: () => ok(null), resume: () => ok(null),
  stop_live: () => { window.__liveStopped = true; return ok(null); },
  mark_speaker: (name, track) => { (window.__marks = window.__marks || []).push({ t: Math.round(t0 * 10) / 10, name, track }); const p = window.__participants = window.__participants || { me: ["Andrea"], others: ["Basil", "Sandra"] }; if (!(p[track] || []).includes(name)) p[track] = [...(p[track] || []), name]; return ok([...window.__marks]); },
  remove_speaker_mark: (i) => { (window.__marks = window.__marks || []).splice(i, 1); return ok([...window.__marks]); },
  // the transcription while recording is 10 minutes in (state.live.done_s): later marks have no text yet
  split_speaker: () => ok(null),
  assign_paragraph: (id, index, name) => ok({ speaker_id: "x" }),
  speaker_mark_texts: () => ok({ live: true, texts: (window.__marks || []).map((m) => m.t > 600 ? null : m.t % 7 < 1 ? "" : "und dänn händ mir gseit, mir mached das bis Ende Monet fertig, oder?") }),
  pause_recording: () => { window.__recPaused = true; return ok(null); },
  resume_recording: () => { window.__recPaused = false; return ok(null); },
  spelling_check: (words) => ok({ status: "ready", error: null, misspelled: words.filter((w) => ["Toko", "Hund", "Budjet"].includes(w) && !(window.__known || []).includes(w)) }),
  spelling_suggest: (w) => new Promise((res) => setTimeout(() => res({ ok: true, data: { suggestions: { Toko: ["Tokio", "Toto"], Budjet: ["Budget"], Hund: [] }[w] || [] } }), 150)),
  spelling_add: (w) => { (window.__known = window.__known || []).push(w); return ok(null); },
  add_correction: (v, t) => v && t ? ok({ info: { variant: v, target: t, kind: t === "tocco" ? "added" : "new", previous: null }, list: [{ target: "tocco", variants: ["Tokko", "Toko", v] }] }) : Promise.resolve({ ok: false, error: "Bitte beide Felder ausfüllen: was falsch erkannt wird und wie es richtig heisst." }),
  open_project_page: () => { window.__opened = true; return ok(true); },
  diagnose_info: () => ok({ Verbalis: "0.7.23.dev1", System: "Darwin 23.6.0 (arm64)", Python: "3.12.10", Daten: "~/.verbalis", macOS: "14.6.1", "Systemton-Hilfsprogramm": "/Applications/Verbalis.app/Contents/MacOS/verbalis-audiotap", Mikrofone: "MacBook Air-Mikrofon", "Systemton (Ausgabe)": "Systemton (alle Programme), MacBook Air-Mikrofon" }),
  check_network: () => ok([{ name: "GitHub (Updates)", ok: true, detail: "HTTP 200", seconds: 0.3 }, { name: "Hugging Face (Modelle)", ok: false, detail: "CERTIFICATE_VERIFY_FAILED", seconds: 0.2 }]),
  start_diagnosis: () => { window.__diag = 0; return ok(null); },
  diagnosis: () => { window.__diag = (window.__diag || 0) + 1; const done = window.__diag > 3; const r = (device, good) => ({ device, first_data_s: good ? 0.2 : null, received_s: good ? 3 : 0, peak_db: good ? -32 : -90, hangs: !good, close_s: good ? 0.1 : 4, error: null }); return ok({ running: !done, error: null, steps: [
    { title: "Nur Mikrofon", running: false, results: [r("MacBook Air-Mikrofon", true)] },
    { title: "Nur Systemton", running: false, results: [r("Systemton (alle Programme)", true)] },
    { title: "Beide zusammen", running: !done, results: done ? [r("MacBook Air-Mikrofon", false), r("Systemton (alle Programme)", false)] : [] }] }); },
  diagnose_report: () => ok("Verbalis-Diagnose …"),
  prepare_model: () => ok({ downloading: false }),
  report_info: () => ok({ can_send: true, contact: "andrea@frehner.tech" }),
  report_problem: (message) => { window.__report = message; return ok({ sent: true }); },
  report_by_mail: () => ok(null),
  copy_text: (text) => { window.__copied = text; return ok(false); },
  open_data_folder: () => ok(null),
  open_update_download: () => { window.__downloadOpened = true; return ok(null); },
  update_info: () => ok({ current: "0.7.4", latest: "0.7.5", available: true, can_install: window.__scenario !== "dev" && window.__scenario !== "macmanual",
    manual: window.__scenario === "macmanual" ? "Verbalis darf «/Applications» nicht ändern – dafür braucht es ein Administratorkonto. Bitte das Update herunterladen, entpacken und Verbalis.app dort ersetzen." : undefined,
    installer_mb: 263, notes: "- **Neue Funktion:** Sprechererkennung für mehrere Personen auf der Gegenüber-Spur\n- Fix: Export im Log\n  funktioniert wieder\n\n**Installation:** `Verbalis-0.7.5-setup.exe` herunterladen und ausführen." }),
  check_updates: () => ok({ current: "0.7.4", latest: "0.7.5", available: true }),
  install_update: () => new Promise((res) => { window.__progress = 0.42; setTimeout(() => res({ ok: true, data: { started: true } }), 400); }),
  whats_new: () => ok(window.__scenario === "news" ? [
    { version: "0.7.4", title: "0.7.4 – 2026-10-08", body: "- **Update-Hinweis** in der App\n- Modelle werden bei Bedarf geladen" },
    { version: "0.7.3", title: "0.7.3 – 2026-10-08", body: "- **Eigene Rechtschreibprüfung**\n- Pause bei der Aufnahme" } ] : []),
  whats_new_seen: () => { window.__seen = true; return ok(null); },
  delete_recording: (id) => { const i = recs.findIndex((r) => r.id === id); if (i >= 0) recs.splice(i, 1); return ok(null); },
  logs: (errorsOnly) => ok([
    { time: "2026-10-08 11:02:00", level: "INFO", source: "verbalis", message: "Verbalis closed", details: "" },
    { time: "2026-10-08 11:01:00", level: "ERROR", source: "verbalis.service", message: "Transcription of 2026-10-06_101500 failed", details: "Traceback (most recent call last):\n  File \"~/dev/verbalis/src/verbalis/service.py\", line 312, in _work\nRuntimeError: Modell konnte nicht geladen werden\n" },
    { time: "2026-10-08 11:00:05", level: "WARNING", source: "verbalis.app", message: "Could not enable the context menu (spelling suggestions)", details: "" },
    { time: "2026-10-08 11:00:00", level: "INFO", source: "verbalis", message: "Verbalis 0.7.1 starting", details: "" },
  ].filter((e) => !errorsOnly || e.level !== "INFO")),
  import_file: () => { window.__importing = { name: "Schulung-20261019_130314-Besprechungsaufzeichnung.mp4", progress: 0.4 }; return ok(window.__importing.name); },
  import_dropped: () => { window.__importing = { name: "Schulung-20261019_130314-Besprechungsaufzeichnung.mp4", progress: 0.4 }; return ok(window.__importing.name); },
  export_logs: () => ok({ path: "C:\\Users\\AndreaFrehner\\Downloads\\verbalis-log-2026-10-08_1102.zip" }),
}};
