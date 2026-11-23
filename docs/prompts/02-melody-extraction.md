Status: historical proposal from 22 November. The user authorised implementation on 23 November; see [current implementation and evidence](../SPRINT2-IMPLEMENTATION.md). Acceptance gates still require their stated evidence.

# Vocal melody extraction — implementation brief and agent prompt

Prepared 22 November 2026 after Claude task 8. Depends on [source separation](01-source-separation.md): a usable vocal stem, permission to generate it, and Linux end-to-end resource checks. Current `music.melody` is unavailable; `scripts/check.py` rejects an available melody block.

## Contract and boundaries

Keep Chordino, harmony, key, tempo, structure and comparisons on their existing inputs. Melody consumes a private separated vocal stem and never feeds back into those findings. Do not extract a supposed vocal melody from the original mix as an undocumented fallback.

Only key and tempo are whole-track values. Every melody finding must cover a phrase or section with original-track start/end seconds. Phrase boundaries are computed from vocal activity and are distinct from the existing estimated song sections. Phrase length does not imply a verse or chorus. No whole-song vocal-range statistic is proposed.

## Candidate audit — decision pending evidence

| Candidate | Verified source information | Still to establish |
| --- | --- | --- |
| Essentia `PredominantPitchMelodia` | Official documentation describes pitch in Hz, detector confidence and voiced/unvoiced handling. | Availability in the app's pinned build; stem suitability; timing/latency; octave errors; licence review; CPU and memory. |
| Essentia `PitchYinProbabilistic` | Official documentation describes mono input, pitch estimates and voiced probabilities. | The same checks, including output time alignment and handling of negative unvoiced pitches. |

Sources checked 22 November: [PredominantPitchMelodia](https://essentia.upf.edu/reference/std_PredominantPitchMelodia.html), [PitchYinProbabilistic](https://essentia.upf.edu/reference/std_PitchYinProbabilistic.html). These outputs have different meanings; do not substitute a voiced probability for pitch correctness. Neither has been run for this task. Audit existing Essentia licensing and the exact build before choosing. Any additional model needs its own primary source, weight terms, hashes, Linux/Python compatibility and no-runtime-download plan.

Choose using reproducible measurements on permitted examples: pitch/voicing errors, determinism, speed and peak memory in the real Linux image. Reuse the separation brief's hosting gate. Do not select from API availability alone.

## Processing and measured settings

Retain the original time origin and record resampling and any measured frame offset. Store raw frame times, Hz, voiced state and actual extractor-provided confidence privately under the configured data root, excluded from Git and deployment bundles. Do not send frame arrays to the browser by default. Record stem hash, separator/model version, extractor/version, sample rate, frame/hop, preprocessing and every threshold.

Preserve unvoiced gaps. Breaths, leakage, backing vocals, overlapping voices, ad-libs and speech/rap can defeat a single-melody interpretation. Label the affected interval unavailable when the method cannot support a finding. An instrumental or failed separation must not acquire a fabricated melody. Silence checks establish signal presence only.

Do not automatically correct octave jumps or interpolate across gaps. Audit such errors against independent reference; record any filtering and its effect. Vibrato and glides must not become many artificial note onsets.

Measure three segmentation choices: minimum note duration, pitch-change threshold and the gap separating phrases. Predeclare candidate ranges and compare them on synthetic signals plus independently annotated vocal examples. Record note onset/offset, voicing and octave-error performance, sensitivity across settings and the selection criterion. Freeze settings before the held-out second recording. No defensible numeric thresholds have yet been established.

## Per-phrase output proposal

This is an internal contract proposal for the schema prompt, not a currently valid result. Each phrase has start/end seconds and each feature has its own available/reason pair:

- Range: observed pitch span in semitones over accepted voiced evidence, with the supporting interval. Record minimum/maximum internally only if valid samples support them. It describes what was detected in that phrase, not the singer's capability.
- Density: counted note onsets divided by the explicitly recorded phrase duration in seconds; also store the onset count and denominator. Do not change the denominator silently to voiced time.
- Phrase length: first accepted onset to last accepted offset, including internal gaps retained by the documented phrase rule. Store the same supporting bounds.
- Contour: relative pitch movement over time, anchored to that phrase. A rising/falling/level/mixed description must be generated from an explicit, measured rule; uncertain intervals remain unavailable. Do not infer emotion or intent.

Store feature evidence intervals and settings so every statement can be traced back to frames/notes. Counts, spans and contours are derived measurements, not extractor-emitted confidence. Preserve only genuine confidence internally with its named meaning and scale; do not create an aggregate confidence score or show another badge.

## Independent evaluation

The existing chord/section `evaluate.py` does not measure melody. A melody reference needs separate voiced intervals, pitch or note annotations, original-track offsets, coverage and uncertainty notes. A musician supplies it without seeing software output and only after permission for the shared material. Do not reuse chord agreement as melody accuracy. Document unavailable reference spans, cents tolerance, voiced/unvoiced errors and octave handling before computing any metric. No human melody reference or score exists for this task.

## Build sequence and acceptance checks

1. Complete separation and Linux prerequisites. Demonstrate a real permitted vocal stem; no participant upload or production deployment is authorised here.
2. Audit candidates, dependencies and licences. Record the selected extractor and actual version/parameters, or the reason no candidate is suitable.
3. Implement raw pitch extraction behind a default-off melody flag that depends on the separation flag and individual permission. Flag-off must preserve current output.
4. Implement deterministic note/phrase segmentation and the four definitions above. Verify known synthetic tones, silence, gaps, vibrato, glides, octave jumps, noise and overlap cases. Synthetic expected values belong only in test fixtures.
5. Run the documented settings sweep and independent-reference evaluation when reference exists. Keep unsupported quality claims out of the page.
6. Verify original-track time alignment and resource use with the complete Linux pipeline. Include failed/missing/empty stem and extractor-timeout cases.
7. Hand the measured contract to `03-melody-schema-and-page.md`. Do not insert an available melody fragment into participant results until schema, validator and renderer all support it.

Extraction failure must preserve valid existing findings and emit the actual unavailable reason. Clean private temporary audio on success/failure/timeout. Keep the raw melody evidence under the same retention/withdrawal rules as the source. Turning off the flag restores the existing analysis path and leaves stored readings unchanged.

## Implementation prompt

Read CLAUDE.md and the separation brief. Establish the prerequisites, then measure the two documented Essentia candidates on permitted data and record the choice. Implement private raw extraction, deterministic segmentation and timestamped per-phrase range, density, length and contour behind a default-off flag. Use genuine source metadata and confidence only. Verify synthetic mechanics, independent-reference quality when available, privacy, alignment, missing-data behaviour and Linux resources. Leave no usable vocal or insufficient evidence unavailable. Preserve the original chord/structure/comparison pipeline. Do not deploy, upload participant audio or claim that this brief establishes accuracy.
