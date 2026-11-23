Status: historical proposal from 22 November. The user authorised implementation on 23 November; see [current implementation and evidence](../SPRINT2-IMPLEMENTATION.md). Acceptance gates still require their stated evidence.

# Melody schema, validation and presentation — agent brief

Prepared 22 November 2026 after Claude task 9. This defines implementation work. It changes no schema, participant result or page today. Read the [separation](01-source-separation.md) and [extraction](02-melody-extraction.md) briefs first.

## Verified starting point

| Source at the current main commit | Observed behaviour |
| --- | --- |
| `scripts/check.py:315` onward | The melody check rejects `available: true`; unavailable melody needs a reason. |
| `scripts/convert.py:408` | Writes unavailable melody with the Sprint 2 reason. |
| `web/static/reading.js:308` | Renders the unavailable block; the true branch currently renders nothing. Accepting a new schema alone would silently hide melody. |
| `scripts/build.py`, `template.html` | Standalone export validates data and inlines the shared reading files. |
| `web/app.py`, stored-reading route | Revalidates stored JSON before returning it. |

These references are a baseline, not permanent line numbers. Re-read the files before editing. Real vocal extraction, Linux resource checks and human melody evaluation are untested/unimplemented.

## Proposed contract — confirm against extractor output before implementing

Preserve the current unavailable shape exactly: `available: false` plus `reason_if_unavailable`. Do not require a migration or new field on old readings.

An available block would have closed keys: `available`, `source`, `phrases`. `source` records extractor/version, separator/model/version, actual analysis date, coverage intervals and settings. The stem hash and raw evidence stay server-side; no filenames, audio paths or frame arrays reach the reading. Keep real extractor confidence in private raw evidence with its exact meaning, not in the public melody block.

Each phrase has closed keys: `start_seconds`, `end_seconds`, `range`, `density`, `length`, `contour`. Every feature follows the existing available/reason convention. Its evidence bounds are inherited from the enclosing phrase, with narrower coverage only if explicitly included in the agreed contract. No whole-track melody scalar is allowed.

- Available range: `span_semitones`, based on accepted voiced evidence for that phrase. No note-name range or singer-capability claim.
- Available density: non-negative integer `note_count` and a declared denominator policy `phrase_elapsed_seconds`. Derive the denominator from the phrase bounds, then derive notes/second from count divided by that duration. Use this single canonical calculation for copy. If the implementation elects to store a rate too, the checker must verify equality within a documented numerical tolerance; do not keep disagreeing copies.
- Available length: derive from phrase bounds; do not store another duration that can disagree. This means elapsed first-onset to last-offset under the documented phrase rule.
- Available contour: a closed direction label from the measured extraction rule and its rule identifier/settings. Supporting relative movements remain timestamped; no mood/intent judgment. If a suitable rule has not been established, contour stays unavailable.

These field names are proposed requirements, not synthetic participant findings. Resolve provenance fields, partial coverage semantics and the measured contour rule before coding. Do not create a speculative number-filled example.

## Validation acceptance criteria

Extend the dedicated melody check without weakening other checks. Reject unknown keys and placeholders with full offending field paths. Reject booleans used as numbers, non-finite values, negative spans/counts and non-integer counts. Require start < end, bounds within track duration, phrases in time order with no overlap, and evidence within both the phrase and declared source coverage. Do not assume coverage is the entire song.

Require a non-empty phrase list and at least one supported finding for an available block. Each unavailable feature must have its own non-empty reason and no value. A complete failure uses the original unavailable shape. Do not fill absent keys or infer why a feature failed.

Keep the earlier unavailable JSON valid without adding version metadata. A version marker is needed only if a later incompatible change requires one; this additive available branch can be discriminated by availability. Test the exact stored legacy shape. The validator establishes structure and consistency, not acoustic correctness.

## Copy and layout before coding

Keep melody after tempo and before comparisons. Use the existing black/emerald theme and shared system typography. Proposed composition: a short source/uncertainty sentence, then phrases in time order with a readable paragraph or compact list for each. Do not make equal cards for four metrics or add controls. The layout decision can be tested with isolated fixtures before extraction exists.

Draft every line in COPY.md with its JSON field or explicit deterministic derivation before editing the renderer. Suggested line patterns, used only when supported:

| Copy pattern | Source |
| --- | --- |
| “Around {start}–{end}, the detected vocal line spans {span} semitones.” | phrase bounds and range.span_semitones |
| “The software counted {count} notes across this {duration}-second phrase.” | phrase bounds, density.note_count and declared denominator policy |
| “This phrase lasts about {duration} seconds.” | phrase bounds, only when length is available |
| “The detected line moves {direction} in this phrase.” | measured contour label/rule and phrase bounds |
| Unavailable reason, next to the affected finding | feature.reason_if_unavailable, copied without a substitute reason |

These are format patterns, not actual copy about a recording. Explain semitones plainly if retained. Keep “around m:ss” for estimated times. State that software estimated the line from a separated vocal and it has not been checked by ear, unless actual independent verification metadata supports a different statement. Provenance must match the source actually used. No confidence numbers, grades or gauges.

For total failure, show the true block reason: separation failed, no usable vocal, extractor failed or insufficient evidence, whichever the pipeline recorded. Do not replace all failures with “not analysed yet”. For partial availability, show supported findings and the reason beside each unavailable feature.

DOM order must match reading/time order. Any contour graphic needs a visible text equivalent. Labels and line styles must convey meaning without colour alone. Check contrast, large text, mobile overflow, keyboard reading and reduced-motion behaviour. Results remain noninteractive; no hover-only explanations.

## Fixtures, export and privacy

Keep verification fixtures in `tests/fixtures/`, with a wrapper that explicitly labels them synthetic and has no participant code or identity. Normal pipeline/results/build entry points must reject that wrapper; they must never auto-unwrap it. A separate test/export helper or explicit fixture-only option can unwrap it and add a prominent verification-fixture banner, while refusing identity lookup. Do not add fixture fields to the production schema or copy fixtures into real results/data directories.

No shape validator can prove that arbitrary valid-looking values came from audio. Controlled pipeline writes, provenance and separation of test files are necessary alongside validation. Do not claim that a fixture marker makes fabricated data impossible.

Use shared reading.js/CSS in both app and standalone output. Keep the existing template markers. Build fixtures without participant data; normal exports must still call check.py. The API/static HTML must not expose raw melody arrays, stems, filesystem paths or secrets. Screenshots containing participant findings stay outside version control unless separately authorised.

## Implementation sequence and tests

1. Agree the extractor contract and add a types-only schema example. Check old unavailable readings still validate.
2. Add strict melody validation and targeted invalid-case tests for every boundary above, including partial coverage and a missing reason.
3. Draft COPY.md's data report, reading order, line mapping and number ledger from actual output when it exists. Fixture values must be labelled and never presented as observations.
4. Implement the shared renderer and minimal CSS. Exercise available, partially available and each unavailable reason with clearly isolated fixtures. Use a simple local/browser harness; no npm or new frontend stack is required.
5. Verify app and fresh standalone export at desktop and narrow widths. Inspect rendered notation/text, reading order and overflow. Confirm legacy unavailable rendering remains equivalent; distinguish DOM/text checks from visual checks.
6. Run the existing hosting suite and static-build checks. Confirm the feature-off path preserves earlier results, stored readings and ordinary exports.
7. Connect real extraction only after its gates pass, then validate and inspect the actual result. A passing fixture does not establish real melody quality.

No production deploy, participant upload, reprocessing of hosted readings or external service is authorised by this brief. Roll back by disabling melody and restoring the existing unavailable path; preserve source audio and earlier stored results.

## Implementation prompt

Read CLAUDE.md and the three briefs. Confirm the measured extraction contract, then implement its smallest additive schema/check/renderer path while preserving old unavailable readings. Work against explicitly isolated fixtures first. Write the copy-field mapping before the page; enforce timestamp/coverage/availability rules and private raw evidence. Verify invalid cases, app/static exports, accessibility, legacy behaviour and hosting protections. Wire real output only after separation and extraction pass their gates. Report fixture mechanics, real extraction and human quality evidence separately. Do not deploy or process participant audio as part of this work.
