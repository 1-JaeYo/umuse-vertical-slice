# Independent transcription preparation

Prepared 22 November 2026. Listening has not been completed and there is no human accuracy result. A musician supplies the reference; Jonathan does not need to transcribe it himself.

## Permission and independence

Before sharing any recording, obtain the artist's separate permission for the named musician, exact excerpt, transfer route, storage and deletion arrangements. Do not infer this from session or hosted-processing consent. This preparation creates no audio excerpt and sends no message.

Give the musician only coded audio and a blank worksheet. Do not show the app, predicted key, chords, boundaries, Moises chart or comparison songs. Record any prior exposure. Keep identities and contact details outside the repository. The planned transcriber code is not evidence that someone has agreed to participate.

## Blank worksheet

Use one worksheet per recording. The first planned excerpt is p01, 0:00–1:00. Exact coverage must be confirmed from the excerpt actually supplied. The second worksheet is a separate recording and independent reference.

- Recording code and transcriber code.
- Actual date completed and time spent, as reported by the musician.
- Exact excerpt start and end, relative to the original recording; any offset introduced by export.
- Prior exposure to the song or software output, and listening method.
- Key and mode if you can identify them. Explain uncertainty in words; leaving them unresolved is acceptable.
- Chord-change times and written chord labels. Use the precision you can support; approximate times are welcome. Extensions and bass notes can be included but the current scorer only evaluates root and major/minor.
- Timestamps where you hear one section end and a new one begin. Mark the start of the excerpt and each internal change. Section names are optional research notes and are not required for scoring.
- Uncertain or disputed spans, with start/end and the reason. Leave their label unresolved in the worksheet. Do not use N as shorthand for uncertainty: N is a no-clear-chord annotation and is currently excluded from chord scoring.
- Which contiguous stretch you are willing to submit for scoring, and which questions you could not answer.
- Confirm whether you saw any machine findings before completing this reading.

## Musician request — unsent draft

Could you help me check one minute of music for my capstone? I need an independent reading of the chords, key if you can identify it, and the times where you hear sections change. I will give you a coded excerpt and a blank worksheet after the artist agrees to that sharing. I will keep the software's answers hidden until your reading is recorded. Uncertain answers are useful; please mark them and say which stretch you are comfortable having scored. We should agree any compensation or credit, who can see the reference and when to delete your copy before I send anything. Could you also record the date and roughly how long the transcription took?

## Artist permission request — unsent draft

Would you be comfortable with one musician listening to an agreed excerpt of your recording to make an independent transcription for this project? I would share it under a code, without your name or title. Before you decide, I will tell you who will receive it, how I will transfer it, what they will write down, who can see the reference and when their copy will be deleted. This is separate from taking part in the session or using the hosted app. Saying no is fine.

## Researcher handoff and scoring

The blank packets live under git-ignored `reference/transcription-packets/`. They contain no predicted findings. An existing `reference/p01.truth.json` was found with placeholders and is preserved. Do not overwrite it or call it a completed reference.

After consent, use an agreed secure route to make the excerpt from the original source through the authorised intake/vault workflow. Do not open or print `participants.json`. Export only the agreed span, keep any offset documented, and hash the exact excerpt provided. No export command with an identifying source path is saved here.

Transcribe the returned worksheet into a **new** human-reference file only after confirming its provenance. Use `reference/p01.human.json` for the first reference and the corresponding second code for the next. Keep the original worksheet and uncertainty notes alongside it. Record actual transcriber/date/consent metadata in the sidecar; fill no blank from a guess.

Remove unresolved key/mode together. Include only supported fields and declare exact coverage in `parts_cover_seconds` and `chords_cover_seconds`. The scorer assumes each chord persists to the next change or coverage end. Never bridge an unknown gap by carrying the preceding chord through it: score separate, clearly delimited contiguous stretches if needed, and report them separately. Do not select only easy spans without reporting the exclusions. Boundary handling near an excerpt edge needs manual inspection because the current scorer filters predicted boundaries near the coverage end differently from reference boundaries.

From the project root, after a real reference exists:

```sh
python3 scripts/evaluate.py reference/p01.human.json
python3 scripts/evaluate.py reference/p01.human.json --sweep
```

Use `--sweep` only when the coded raw analysis exists and the musician supplied section starts. It recalculates alternative settings without saving them. Keep an initial result before tuning; use the second recording as a held-out check and disclose any later tuning on it.

## Interpretation limits

The existing scorer samples chords every 0.1 seconds and checks root plus major/minor. It does not score extensions or slash bass, and excludes reference N spans. Boundary precision, recall and F1 use one-to-one matching within one assumed four-beat bar at the **detected** tempo. Neither meter nor tempo is independently established by that tolerance. A single musician's reading is a reference with possible uncertainty, not infallible truth. Report coverage, exclusions, tolerance and disagreement alongside every result. The current harness does not evaluate vocal melody.

Blank-template refusal has been checked. That establishes a guard in the evaluation workflow; it is not an acoustic accuracy measurement.
