# Bilingual Voiceover, 3-Movement Lyria 3 Score & ASS Subtitles

How `scripts/build_audio.py` creates emotionally paced soundtracks, lip-free
24 fps puppet animation envelopes, and clean broadcast-safe bilingual subtitles.

## 1. 18-Beat Bilingual Dramaturgy

Alternate two voices cleanly across ~3.5–4.0 minutes (`220–270s`):
- **Mandarin Narrator (`lang: "zh"`, voice `Zephyr`)**: Concise storytelling bridging chapters (`camDist ~24–28`, wider `pitchDeg ~20°`).
- **First-Person English Acting (`lang: "en"`, voices `Puck`, `Charon`, `Orus`, `Fenrir`)**: Tighter close-up (`camDist ~20–22`, lower `pitchDeg ~18.6–19.2°`), emotional inflection matching age/role.
  - Every `en` beat MUST supply BOTH `en_text` and a faithful concise `zh_text` translation for dual-line ASS rendering.

### Voice Casting Guide (`google/gemini-3.8-flash-tts`)
| Speaker Role | Primary Voice | Fallback | Character Texture |
| :--- | :--- | :--- | :--- |
| Mandarin Narrator | `Zephyr` | — | Warm documentary storyteller |
| Young Protagonist / Co-Founder | `Puck` | `Orus` | Energetic, earnest, youthful |
| Mature / Elder Protagonist | `Charon` | `Orus` | Resonant, reflective, authoritative |
| Board Executive / Challenger | `Fenrir` | `Orus` | Crisp, stern, boardroom gravitas |
| Friendly Mentor / Statesman | `Orus` | `Zephyr` | Steady, calm encouragement |

## 2. Raw PCM vs Container Decoding & Trimming

OpenRouter's `/api/v1/audio/speech` may return either standard headered containers (`RIFF`, `ID3`, `fLaC`, `OggS`, ADTS AAC) or raw signed 16-bit LE PCM @ `24000 Hz`.
`decode_tts_bytes()` inspects the first 16 magic bytes automatically and applies a gentle leading/trailing `-45 dB` silence trim before resampling everything to `48000 Hz` mono WAV. Each beat is content-hashed (`.hash` sidecar) so editing one line only regenerates that single beat.

## 3. 24 fps RMS Envelope Generation

Each beat WAV is sliced into exact `1/24s` (`48000 / 24 = 2000`-sample) hops, normalized against the 95th-percentile voiced RMS, and smoothed asymmetrically (`attack=0.52`, `release=0.24`) into `env: [0.0..1.0]` inside `timeline.json`.
In `scene.js`, `animatePuppet()` samples `beat.env` linearly at frame time `t` so paper arms and heads bounce organically in lockstep with spoken syllables without disturbing idle characters.

## 4. 3-Movement Lyria 3 Soundtrack & Hushed-Silence Breath

`try_lyria_clip()` streams 3 instrumental cues from `google/lyria-3-pro-preview` (fallback `google/lyria-3-clip-preview`, and clean procedural acoustic guitar/piano `synth_acoustic_fallback()` if API quota/offline):
1. **Act 1 (`ch1`–`ch2`)**: Warm acoustic curiosity (`~78–82 bpm`).
2. **Act 2 (`ch3`–`ch4`)**: Cello exile tension blooming into playful/determined rebirth (`~94–96 bpm`).
3. **Act 3 (`ch5`–`ch6`)**: Luminous piano & warm string transcendence (`~70–74 bpm`).

The movements loop and blend with `acrossfade=d=1.8:c1=tri:c2=tri`. When `hush_beat_id` is configured (e.g., *"Oh wow..."* or *"Jensen, this is Morris Chang."*), `ffmpeg`'s frame-evaluated `volume=` expression drops BGM down to `7%` right before the line, holding a dramatic 1.5s emotional hush before swelling gently back.

## 5. Mastering & ASS Subtitle Standards

- **Sidechain Ducking**: Voice stem compresses the BGM bus (`threshold=0.02`, `ratio=5.2`, `attack=25ms`, `release=280ms`) so dialogue always stays crisp.
- **2-Pass EBU R128 Loudnorm**: `loudnorm=I=-14:TP=-1.2:LRA=9` yields YouTube/Shorts-ready `-14 LUFS` stereo WAV (`out/master_mix.wav`).
- **ASS Subtitle Layout (`1920x1080`)**:
  - Top-left `ChapterPill` (`Alignment=7`, translucent dark card) shows chapter dates/titles.
  - Bottom `Narrator` / `ActZH` (`Alignment=2`, translucent card behind readable `Microsoft JhengHei` + gold speaker badge + mint English + cream Mandarin translation) sits safely clear of foreground props.
