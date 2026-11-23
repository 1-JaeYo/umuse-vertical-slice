# uMuse — process documentation

Started 22 November 2026. This records the current vertical slice, its decisions and the limits of its evidence. Sources are the repository, COPY.md's former section 5, the Notion Daily Work Log, the session-record PDF and the 18 November Demucs report. No acoustic analysis, corpus sweep or hosted benchmark was rerun for this document.

## Dated record

Dates below are commit author dates in America/Los_Angeles unless specified. A commit date records a Git event; it does not establish the date every underlying activity happened.

| Date | Recorded artefact | Evidence |
| --- | --- | --- |
| 22 Oct | Initial vertical slice; README | eb661f8, 4dba1e7 |
| 3 Nov | Prepared readings shown first in sessions | 3aa9123 |
| 4 Nov | Three analysis-run screenshot folders recorded | 17813b3 |
| 5 Nov | Daily log records repository setup, README, screenshots and push | Existing Daily Work Log row; its date differs from earlier commit author dates |
| 8 Nov | Private Railway packaging and deployment verification committed | babe83c; DEPLOYMENT.md separately dates deployment checks 7 Nov |
| 16 Nov | Numeric key fit removed, three-section guard, clearer repeats wording, combined-score ranking preserved | 1d3897c, 204e020, 361e441, ba7f159; these are 17 Nov in UTC |
| 17 Nov | Stored hosted comparisons backed up/refreshed; temporary SSH registration removed after verification | Recorded maintenance run and reconstructed log entry |
| 18 Nov | Seven Demucs CPU timings reported | ~/demucs-timing/RESULTS.md |
| 22 Nov | Board reconciliation, evidence-based log reconstruction, LO updates, session materials and three implementation briefs | Current documentation and linked Notion pages |

Two date issues remain open. The Daily Work Log describes repository setup/push on 5 November while Git has earlier author dates. The session-record PDF lists 16, 17 and 20 October, while the 3 November log entry says the sessions were run then. These records need reconciliation. Neither later commits nor a later write-up establish the dates the artists actually met. No replacement session date is inferred here.

## Architecture and the storage change

The vertical slice receives a recording, checks type/size/decoding, assigns a participant code through intake, and copies the source into the private vault. Essentia supplies key, tempo, beats and chroma. Chordino supplies chord labels. Conversion produces scale degrees; structure estimates where one section ends and another begins, and searches for later appearances of section openings. The two corpus scripts produce comparisons and evidence. Validation runs before the page presents a reading.

Local use keeps recordings on the researcher's computer. Hosted mode, packaged in babe83c, serves Flask and the plain HTML/CSS/JavaScript frontend from one Railway container. HTTPS uploads reach a persistent volume with vault/, raw/ and results/. The local vault was not automatically transferred. Hosted processing needs its own consent coverage.

Gunicorn uses one gthread worker and four request threads, with a 900-second timeout. OMP_NUM_THREADS=1 and OPENBLAS_NUM_THREADS=1 constrain the analysis libraries. The process-local lock requires one worker and one replica. There is no queue or database. A shared researcher sign-in protects pages, assets, uploads and readings; /healthz is the sole public status response. People holding that sign-in are not isolated into separate artist accounts.

The Linux image rebuilds Chordino/Vamp from pinned revisions. Existing deployment checks in DEPLOYMENT.md record synthetic end-to-end analysis, authentication and persistence checks. Those are previous checks, not tests rerun today. `.dockerignore` and `scripts/deploy.py` exclude participant material and research documentation through allowlists; docs/ is outside the deployed bundle.

## Decisions and their evidence

| Decision | Reason recorded in the sources | Alternatives and remaining limit |
| --- | --- | --- |
| Working upload-to-reading app | The session needed actual output for the recording supplied. The existing pipeline could generate it automatically. | Static export remains available. A session starts on a prepared reading so processing failure cannot consume the content discussion. |
| Chordino chords | On the first minute of p01, agreement with a manually read Moises chart improved from about 28% for the Essentia detector to about 64–65% for Chordino. | Essentia detectors remain comparison modes. This is tool-to-tool agreement on one excerpt; none is independent ground truth. |
| Match root intervals | Matching survives a wrong or ambiguous display key. | Scale-degree matching was the earlier approach. Triad reduction and sequence alignment leave extensions, bass and many audible qualities outside the score. |
| Unnamed sections | The committed Sprint 1 work needed timestamps where sections change and openings return. | Verse/chorus classification is deferred. Detected sections and returns remain estimates. |
| Minimum 16 beats per section | Former COPY.md §5 records 4.0% of Harmonix sections and 5.6% of Billboard sections below four bars. On p01, minima 16–24 beats gave the same result; 8 or 12 changed sections, returns and matches. | Calling 16 beats four bars assumes four beats/bar. Meter is not inferred. Genuine short sections can be merged; one-track stability does not validate boundaries. |
| 16 chord-move window | The top p01 Billboard match held at 8, 12, 16 and 24 moves and changed at 32; lower ranks moved. | A fixed window removes the whole-song-length denominator problem. Stability does not establish that artists find a match musically relevant. |
| Key-ending heuristic needs three endings | Prevents a single observed ending from supplying the relative-minor flag. | At 16-beat sections, p01's alternative rests on 4 of 7 endings. At 12 beats it would be 5 of 10 and the flag would disappear. The reading remains borderline. |
| Numeric key fit removed | Round-one notes report that artists interpreted it as a percentage. | The underlying value remains available to the pipeline; a low-fit caution and competing readings remain on screen. The revised wording still needs round-two comprehension evidence. |
| Shape comparison needs three sections | One or two lengths produced many perfect corpus matches under the current rule. | Threshold three is an operational judgement. Three lengths can still produce a perfect score; see the measurement below. |

Implementation sources: scripts/analyse.py, convert.py, structure.py, billboard.py, harmonix.py, comparison_rules.py and check.py; display rules: CLAUDE.md, COPY.md and reading.js. Where the sources do not record another reason or alternative, no additional one is inferred.

## Shape-guard measurement

Method preserved from former COPY.md §5: take the first n annotated section lengths in bars from every fifth Harmonix entry with enough sections; run the existing shape matcher against every other Harmonix entry; pool all query–target pairs for each n. These queries use public corpus annotations, with no artist recordings. This table preserves the recorded measurement; it was not rerun on 22 November. Percentages below are derived from the recorded counts and rounded to one decimal place.

| Query sections | Perfect scores / pairs | Derived share |
| ---: | ---: | ---: |
| 1 | 103,368 / 166,713 | 62.0% |
| 2 | 45,629 / 166,713 | 27.4% |
| 3 | 19,618 / 166,713 | 11.8% |
| 4 | 10,483 / 166,713 | 6.3% |
| 5 | 5,711 / 166,713 | 3.4% |
| 6 | 3,765 / 165,802 | 2.3% |

Choosing three preserves eligibility for short sequences and avoids using only one or two lengths. Perfect scores remain common enough to matter at three and four. They describe alignment under the section-length rule. This experiment does not measure listener relevance or a probability of musical resemblance. The standalone measurement program was not located in the tracked scripts; retaining a reproducible runner is still useful work.

The shared constant is enforced in both comparison scripts and check.py. Billboard can retain chord-only matches with the shape-unavailable reason. Harmonix has no chord annotations and supplies no matches below the threshold. Overall similarity exists only with at least two available dimensions. The ranking correction preserves combined-score matches before ranking single-score fallbacks.

## Boundary and return limitations

The former COPY.md record compares p01's first minute with the Moises chart: the estimated boundary near 0:34 agrees, while 0:17 and 0:51 are missed. It records a weak 0:17 novelty peak (0.50 against a threshold of 0.58), no peak at 0:51, and strong early peaks near 0:03 and 0:42. These are previously recorded machine observations, not a new listening judgment.

Beat-synchronous chroma describes pitch content. Arrangement and delivery can change while the harmony repeats, so those changes can be missed. Lowering the peak threshold can add false boundaries. Adding a timbre feature remains planned and would need independent boundary evaluation. A return concerns a section's opening; the whole section may develop differently afterwards.

## Evaluation status

`scripts/evaluate.py` samples chord agreement every 0.1 seconds, checking roots and major/minor. It excludes reference N spans and does not score extensions or slash bass. Chord coverage is explicit. Unknown gaps must not inherit a preceding chord silently.

Section precision, recall and F1 use one-to-one matches within one assumed four-beat bar at the detected BPM. The tolerance depends on that BPM and meter assumption. The scorer's coverage-end filtering differs between predictions and reference starts; inspect edge cases before reporting partial-excerpt results. Key evaluation checks whether the supplied reading occurs among primary/alternative readings.

Former COPY.md records Moises-against-itself chord agreement of 100%, Chordino agreement of 64%, and first-minute section F1 of 0.50 at 16 beats versus 0.40 at 8 against a Moises stand-in. These check mechanics and consistency. No independent human accuracy follows from them.

On 22 November, reference/p01.truth.json was found with placeholders. It was preserved. A separate blank p01 packet was generated and the evaluator's placeholder refusal was checked. Independent listening, consent for musician access and human-reference scoring are pending. See [transcription preparation](research/independent-transcription.md). Melody needs a separate reference/harness; the existing evaluator does not score it.

## Demucs timing and the next implementation steps

The 18 November report records Demucs 4.1.0, PyTorch 2.15.0 and NumPy 2.5.5 in an isolated Mac environment. Seven CPU runs produced duration-checked vocal/accompaniment files. The long single-thread run took 175.11 seconds at 2.629 GB peak resident memory. Output duration checks establish file completeness; isolation quality was not assessed. Generated stems were deleted and source hashes were unchanged, according to that report.

The app pins NumPy 2.3.5. Complete Linux dependency installation, separation quality, actual Railway resources and the whole hosted-pipeline time remain untested. The Mac timing does not decide whether a background job is needed. At that 22 November checkpoint, separation and melody were absent from the app. The optional implementation and its 23 November evidence are recorded in [Sprint 2 implementation](SPRINT2-IMPLEMENTATION.md).

Three implementation briefs now record the gates and acceptance checks:

- [Source separation and possible job lifecycle](prompts/01-source-separation.md).
- [Vocal melody extraction](prompts/02-melody-extraction.md).
- [Melody schema, validation, copy and page](prompts/03-melody-schema-and-page.md).

## AI assistance and validation ledger

| Artefact | Recorded assistance | Validation evidence | Still unvalidated |
| --- | --- | --- | --- |
| Vertical slice and results page | Jonathan reports using Claude Code to build the testing app; Claude helped with write-up subheadings | Existing validation, static-build and hosting checks documented in the repo; actual analysis-run records | Musical correctness against independent transcription |
| Round-one fixes | Codex implementation recorded in this project conversation | Four 16 Nov commits; prior validator/corpus/render checks and hosted comparison refresh recorded | Round-two comprehension; broad musical relevance |
| Demucs timing | Codex execution of the supplied timing prompt | Report, seven timed runs, duration checks, source-hash/cleanup record | Linux performance, vocal quality and end-to-end hosted resource use |
| Current board, logs and LO changes | Claude supplies task prompts; Codex inspects evidence and executes | Saved Notion responses/readback, dates from sources, blank unknown hours; 26 named LO rows including unapplied SQL | Missing daily dates/hours; inaccessible official level rubrics |
| Current briefs and session materials | Claude planning prompts; Codex project-specific drafting | Repo/source inspection, checked calendar windows, proposal labels and local-link checks | Implementation, booked availability, agreed retention terms and artist comprehension |
| Transcription preparation | Claude planning prompt; Codex packet/guide | Blank JSON and pending provenance; placeholder refusal; reference/ ignore rule checked | Human listening and evaluation |

The current review corrected Claude's suggestion to use N for uncertainty: N has scoring consequences, so unresolved spans are recorded separately. Suggestions to repeat an already recorded completion confirmation were assessed against Jonathan's existing self-report. No hours, human findings or completed features were supplied to fill a gap. Other AI tools/roles are not added without a source from Jonathan.

## Remaining research and documentation gaps

- Independent chord/section/key transcriptions, including a held-out second recording; no human score yet.
- A separate melody reference and evidence for extractor/segmentation settings.
- Linux installation, model licensing/provisioning, real hosting limits and full-pipeline measurement.
- Round two and actual bookings; returning artists have prior exposure, which limits a cold-read comparison.
- A three-artist sample and parameter sensitivity observations centred on one track.
- Separate permission for generated stems and musician access; agreed viewers, retention dates and withdrawal handling.
- Official level-by-level LO rubrics, unknown work hours and unreconciled date records.

## Where the moved copy references lead

COPY.md §1's two “see section 5” pointers lead through the retained §5 stub to Decisions/Evaluation/Boundary limitations here. Its tempo line still points to §5 for display constants. CLAUDE.md's threshold and comparison-rule references remain supported by that stub. README.md still links to COPY.md, and reading.js's comment still names the copy source. No code comment needed changing. Section 5 keeps ROW_SECONDS=15, SHORT_SECTION_SECONDS=10, beat bands 1/1.5/3.5 and KEY_FIT_CAUTION=0.5.
