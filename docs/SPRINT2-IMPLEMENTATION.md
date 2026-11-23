# Sprint 2 implementation and evidence

23 November 2026. Work follows the current “uMuse Sprint 2 Plan” in Claude, due
12 December. This ledger separates running code, measurements and human evidence.
It does not claim that Sprint 2 is finished.

## Package order and status

| Package | Implementation | Remaining acceptance evidence |
|---|---|---|
| Vocal separation | Offline CPU Demucs subprocess; two default-off flags; explicit per-run researcher permission; code-only private temporary stem; bounded process termination; cleanup; real failure reason | Real output checks and Linux benchmark below; a listener must judge voice isolation |
| Vocal melody | Existing Essentia pYIN and Melodia candidates; finite pitch frames; deterministic sustained-note/phrase grouping; range, density, duration and relative contour | Candidate measurements below; no independent sung-note reference or accuracy result |
| Schema, validation, page and export | Available and unavailable melody; partial feature reasons; coverage/ordering/finite-value rules; shared renderer and styles; synthetic verification harness | Browser verification status below; human comprehension remains unmeasured |
| Independent p01/p02 transcription | Existing musician instructions and consent-gated packets preserved | Musician and artist permission required; no transcription or score invented |
| Timbre boundaries | Optional beat-synchronous MFCCs, excluding energy coefficient; explicit experimental weight 0.35; chroma-only return search retained | Human reference needed to measure boundary precision/recall; flag stays off |
| Comparison framing | Explains chord-root movement and ordered section lengths before displaying matches; existing evidence/scores retained | Round-two artist comprehension |
| Short sketches | Explicit native form choice; findings limited to supplied recording; both corpus comparisons skipped with stated reason | Round-two artist comprehension; no duration-based assumption of intent |
| Provenance | Actual local/hosted storage statement for new readings; melody software/model provenance | Legacy location left unknown; no retrospective storage claims |
| Hosting | Optional CPU dependency build, x86-64 target, no model downloads during analysis | Separate weight terms/provisioning, actual Railway resource and request-lifetime measurements; production disabled |
| Sessions and report | Existing session pack retained | Artist invitations, consent, sessions 4–6, real hours, report and demo are human work |

## Processing choices

`UMUSE_SEPARATION=1` and `UMUSE_MELODY=1` are both required for vocal melody.
`UMUSE_DEMUCS_PYTHON` selects the existing separate installation. `HF_HOME` points at
an explicitly provisioned cache. Runtime Hugging Face access is offline. Flags and
permission are separate: the researcher must select the checkbox for that request.
The permission log records the researcher's choice and date, not proof of the artist's
underlying consent. It lives under the private data root in `consents/<code>.jsonl`.

A temporary `work/<code>-…/vocals.wav` exists only during vocal extraction. It is not
served, exported or retained in results. A normal completion, handled failure or
subprocess timeout removes the directory. Abrupt termination of the whole app can
leave an abandoned directory; restart cleanup is addressed below. Original recordings,
Chordino harmony and existing chroma-based return detection are unchanged.

The implementation keeps a synchronous request and a bounded subprocess. This is the
smallest default-off local research path. It is not approval to enable hosted separation:
measured end-to-end Railway time, memory and proxy behaviour must justify that choice.
No task queue, database, extra worker or service was introduced.

## Definitions and settings

Only accepted pitch regions lasting at least 0.10 s count as sustained notes. A change
of at least 0.75 semitones splits a region; a pitch gap over 0.35 s splits phrases.
Phrases shorter than 0.30 s are omitted. These are explicit operational settings, not
human-calibrated accuracy thresholds. Vibrato, slides, octave errors and separation
leakage can affect the count and range. Do not interpret a detector's voicing output
as probability that a note is correct.

- Pitch span: highest minus lowest retained note median within that phrase, in semitones.
- Density: retained sustained-note count divided by elapsed phrase duration, including
  internal gaps. It does not use voiced time as its denominator.
- Length: phrase end minus phrase start.
- Contour: successive note medians with a one-semitone change threshold. Rising, falling,
  level and mixed describe measured direction only. They do not imply emotion.

pYIN frames begin at sample zero; their timestamps use a 1024/44100 s frame-centre
offset. Melodia documents its first estimate at time zero. Private raw evidence records
the actual timestamp offset. Page times say “around” and carry no invented confidence.

## Verification inputs

No participant recording was used for this implementation's new real-audio checks.
Audio and derived data are ignored under `reference/sprint2-verification/`.

1. [Free Software Song Bulgarian Style](https://commons.wikimedia.org/wiki/File:Free_Software_Song_Bulgarian_Style.ogg),
   performed by Mark Forry, Yvette Osborne, Ron Fox, Steve Finney, Bill Cope, Kip McAtee,
   Ernie Provencher and Dan Auvil; CC BY-SA 3.0. The verification excerpt uses original
   seconds 30–60. Source SHA-1: 38f03a7b7c0b2a7fd2d100de8b329912e5d61aa7.
2. [Core 'ngrato](https://commons.wikimedia.org/wiki/File:Core_%27ngrato.ogg),
   United States Air Force Singing Sergeants. Commons identifies the recording and
   composition as public domain; [USAF public-domain collection](https://www.music.af.mil/Multimedia/Music/Public-Domain-Music/).
   Verification uses original seconds 30–60. This is a real vocal-music excerpt, not
   a human melody reference.

Derived verification artifacts stay local. If distributing derivatives of the first
recording, preserve its attribution and CC BY-SA terms. These source permissions say
nothing about permission to process artists' unreleased recordings.

## Dependency and model gate

The installed separator is Demucs 4.1.0 with CPU PyTorch 2.15.0. Code:
[official maintained repository](https://github.com/adefossez/demucs), MIT.
The offline cache holds `adefossez/HTDemucs` revision
`cbc8a9b1a87023b7fd74e7b3412e6321c0eab003`, model signature `955717e8`.
The [current model card](https://huggingface.co/adefossez/HTDemucs/blob/main/README.md)
does not state a weight licence. This ledger does not infer weight redistribution
permission from the code's MIT notice. No weight is bundled in the optional image.
Use an already provisioned local cache for verification; keep hosted provisioning open.
Essentia's existing licence obligations remain unchanged.

Primary extraction references:
[PitchYinProbabilistic](https://essentia.upf.edu/reference/std_PitchYinProbabilistic.html),
[frame configuration source](https://github.com/MTG/essentia/blob/master/src/algorithms/tonal/pitchyinprobabilistic.cpp),
[PredominantPitchMelodia](https://essentia.upf.edu/reference/std_PredominantPitchMelodia.html).

## Measurements and acceptance checks

Measurements are added after the runs finish. A successful schema or API test is not
musical ground truth. Browser checks use conspicuously labelled synthetic data and
remain separate from the real-audio verification.

## Tasks requiring the researcher

Obtain and record artist permission before participant stem generation or musician
sharing. Ask the musician for independent transcription before exposing software
findings. Run the existing evaluator only when those references are real. Book and
run sessions 4–6 after freezing a version; record its commit in each session.
Reconcile report dates, supply actual hours, select the submitted round-one commit
before tagging it, and decide the database-related learning outcome with the advisor.
The three preexisting PNGs were not deleted or staged. At the implementation checkpoint,
no commit, push or production deploy had been performed. The later Git handoff is separate.

### Verified mechanics

- Full Python suite: **18 tests passed**, 23 November, 5.806 s for the final run.
  It covers hosted authentication and upload protection, explicit flag-gated choices,
  legacy and available melody, partially unavailable features, malformed/missing fields,
  coverage and ordering, private stem cleanup, process-group timeout, failed separation
  preserving the rest of a reading, and refusing to replace a stored reading with invalid data.
- Fixed a test-isolation issue: route storage is explicitly bound to the temporary results
  directory, independent of module import order. No verification uses the participant vault.
- Native real upload request: licensed public-01 seconds 30–60, isolated local app at port
  8766, Chordino analysis, timbre-boundary flag enabled, sketch choice enabled and vocal
  permission declined. HTTP 200; two estimated sections; no corpus matching; melody
  unavailable with the actual permission reason. This is API evidence, not musical accuracy.
- Shared JavaScript contract check: available, partially available and legacy unavailable
  melody render without undefined values; uncertainty and density denominator remain visible.
- Static build from that actual public-audio result succeeded. Normal build rejected the
  synthetic fixture wrapper, printing all missing/unsupported top-level paths.
- Browser connection timed out; native Chrome showed a blank rendering surface during the
  resource-pressure period. Browser access subsequently recovered. Available melody was visually checked on desktop and a narrow viewport (487 CSS pixels at the existing 80% Chrome zoom), with no horizontal overflow. The partial-feature reason was checked in the live DOM. The real upload controls rendered with native 17.6 px checkboxes. The extension could not attach a file without an additional file-URL permission; no permission setting was changed. Upload-to-results verification therefore uses the normal HTTP endpoint and the resulting browser reading.

### Container result and resource incident

The default Mac target was ARM Linux. The existing Essentia pin has no matching wheel
there. Retried with `--platform linux/amd64`; the build exhausted the laptop's remaining
storage before dependency resolution finished. Docker's build filesystem became read-only.
No successful Linux image or Linux timing result exists. The first test rerun during the
incident failed to write temporary files; the final suite above passed after recovery.

Only the exact cache IDs created by the failed builds were pruned (906.5 MB reported by
Docker). Docker Desktop was stopped. No participant files, existing user images or volumes
were deleted. Further image builds require free disk space; no resource upgrade was made.
Separation attempts under this pressure reached the 300 s timeout, with cleanup verified.
Those attempts do not establish normal-runtime speed or successful isolation.

### Offline model checksums

Computed locally from the existing revision above:

- `955717e8.safetensors` SHA-256:
  `d9fa14133cfcc034a6758923bb3a8ca9f8dfd0b582134643bbf83f72c17576dd`
- `htdemucs.yaml` SHA-256:
  `239c445d0b14454d541ad8bd9bb271c9e536d267e8a4625208744cbb2e7bb66c`

These identify the verified local cache. They do not provide missing weight terms or a
human quality judgement.

### Successful real-audio extraction after recovery

On this Mac, with Docker stopped and disk writes restored:

| Permitted excerpt (30 s) | Separation wall time | pYIN extraction | Melodia extraction |
|---|---:|---|---|
| Public-01, original 0:30–1:00 | 31.703 s | 0.371 s; 2 estimated phrases | 0.433 s; 3 estimated phrases |
| Public-02, original 0:30–1:00 | 24.934 s | 0.353 s; no usable sustained phrase | 0.362 s; 5 estimated phrases |

Both stems decoded to finite samples, lasted exactly 30 s, contained measurable sound,
and differed from their input mix. Temporary stems were absent after both contexts exited.
Both Melodia result blocks pass the production schema when embedded in an explicitly
separate verification reading. The output timestamps are relative to each supplied excerpt;
its original-track offset is recorded in the verification manifest, not inferred on the page.

Selected Melodia as the default experimental candidate because it produced retained phrase
findings on both examples with similar measured extraction cost. This is a coverage and
runtime decision, not evidence that its notes are more accurate. No listener checked the
vocal stems or transcribed these pitches. Both methods remain in the opt-in integration check.
The phrase settings remain provisional and must be frozen before held-out human evaluation.

Reproduce using `tests/integration_vocals.py`, two permitted inputs, `--permitted`, and the
separation environment above. Raw pitch evidence and the JSON benchmark stay under ignored
`reference/sprint2-verification/`. The helper takes original seconds 30–60 from each input;
it does not score them as ground truth.

Restart cleanup now removes expired work only when its recorded owning process is gone.
It waits past the separation deadline, leaves active/recent/unknown folders untouched and
never scans the vault. A dedicated test covers those cases.

### Full web flow and export

The post-recovery upload of public-02 original seconds 30–60, with sketch and vocal
permission selected, returned HTTP 200. The saved reading passed check.py and contained
five real Melodia phrase estimates. Raw pitch arrays were absent from the API response,
and the private working directory was empty afterward. A separate /healthz request
returned status ok while analysis was running. This particular end-to-end run took
substantially longer than the isolated vocal checks; a process sample showed active
PyTorch computation, with a sampled peak footprint of 1.7 GB. No normal-runtime or
Railway latency claim is made from it.

The live saved reading and newly built standalone export were inspected in Chrome.
The new source and uncertainty text and all five phrase blocks were present in each.
The app showed no horizontal overflow at a measured 390 CSS px; the synthetic melody
layout was also visually inspected at a measured 487 CSS px. Temporary viewport overrides
were reset. Verification screenshots live under /private/tmp/umuse-visual-check, with
no participant recording or identity. One small-screen screenshot had a browser capture
repaint problem; it is not treated as proof of complete phone rendering.

The current isolated preview is http://127.0.0.1:8766/reading/p02, using only public
verification audio in /private/tmp storage. Its code is unrelated to participant p02
in the research vault. The existing port-8765 app and Railway service were not replaced.

New pipeline writes are owner-readable/writable only (0600), refuse symlink destinations,
and replace a stored reading only after validation. The final full suite remains 18
passing tests, plus the JavaScript renderer contract check and Python/JavaScript syntax
checks. git diff --check passes. Private audio, results, work and permission logs remain
ignored; the historical static reference is unchanged.

### Current handoff

The optional local software is implemented. Its settings and musical validity remain
experimental. At this implementation checkpoint, no commit, push, deploy, hosted participant
processing, interview, human transcription, accuracy score, hours entry or report submission
had been performed. The subsequent request authorizes commits and pushes in batches. The Linux
build gate remains open because the build did not complete. Docker was stopped after
its task-specific cache was removed; free space recovered to about 5.7 GiB on the last
check. Further builds need sufficient room for the complete image and build cache.
