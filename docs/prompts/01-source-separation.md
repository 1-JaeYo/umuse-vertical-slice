Status: historical proposal from 22 November. The user authorised implementation on 23 November; see [current implementation and evidence](../SPRINT2-IMPLEMENTATION.md). Acceptance gates still require their stated evidence.

# Source separation: implementation brief and agent prompt

Prepared 22 November 2026 after consulting Claude for task 6. This file completes the prompt-writing task. It does not enable separation or authorise deployment.

## Evidence and limits

| Evidence | Status | Implication |
| --- | --- | --- |
| `~/demucs-timing/RESULTS.md`, 18 November: Demucs 4.1.0, PyTorch 2.15.0, NumPy 2.5.5; seven CPU runs on an Apple M2 | Measured on Mac | Long single-thread run: 175.11 s, 2.629 GB peak memory. Duration checks passed. Vocal isolation quality was not evaluated. |
| `Dockerfile`, `requirements.txt`, `gunicorn.conf.py` | Inspected | Python 3.14, NumPy 2.3.5, one gthread worker, four request threads, 900 s timeout, OMP_NUM_THREADS=1. |
| `web/app.py`, `scripts/pipeline.py` | Inspected | One process-local lock; synchronous analysis; no database or queue. Existing harmony and structure use the original recording. |
| Linux wheels reported in the timing report | Metadata checked only | Full dependency resolution with the app's pins, image runtime, Railway memory limits and end-to-end duration remain untested. |
| Model package, weights and licence manifest | Incomplete | Exact model hashes and redistribution terms must be recorded before packaging. No licence conclusion is made here. |

The 175.11 s measurement is separation time on this Mac. It does not establish that the complete hosted analysis fits a request lifetime. Hosting proxy limits may differ from Gunicorn's timeout.

## Architecture options and decision gate

Keep the present request-based pipeline as the baseline while measuring the real Linux image. Consider these options explicitly:

1. In-request separation: smallest integration; a disconnected browser, proxy timeout or worker restart can interrupt it.
2. A bounded in-process job thread with state files: permits an immediate response and polling but requires new job endpoints, durable terminal states, restart recovery and coordination with the existing lock. A thread is not durable across restarts.
3. A subprocess: isolates native failures and allows process-group timeout/termination; request lifetime is still a separate question. It can be used within either option above.
4. Local-only separation: useful if the hosting plan cannot accommodate measured CPU, memory or model storage.

Provisional recommendation: use a killable subprocess for isolation and measure synchronous end-to-end execution first. Choose a background job only when measured request behaviour or research requirements justify its additional lifecycle. Do not introduce a queue service, database, extra replica or worker. Record the decision and its measurements before changing the web flow.

## Dependencies, models and provenance

Start with the benchmarked Demucs 4.1.0 and `htdemucs`, subject to compatibility checks. Sources: [maintained repository](https://github.com/adefossez/demucs), [versioned package](https://pypi.org/project/demucs/4.1.0/), [official CPU PyTorch index](https://download.pytorch.org/whl/cpu/).

Before installation, record exact package versions, distribution hashes, upstream source revision, model signature, weight URLs and hashes, code licences and separate weight terms. Preserve required notices. These manifest values are not supplied by this brief. Do not infer the weights' terms from the code licence. Recheck the full dependency set against Python 3.14, NumPy 2.3.5 and Essentia's existing pin; do not silently change the working stack.

The timing report lists the CPU-only torch 2.15.0+cpu Linux CPython 3.14 wheel at 209.53 MB compressed. This is not the total image increase: dependencies, model weights and installed files add to it. Prefer provisioning verified models at build time or via an explicitly provisioned model directory. Disable runtime model downloads so processing does not make external requests. Missing models must produce a clear unavailable result.

Review the Docker and deployment allowlists before adding a model manifest or configuration file; `scripts/deploy.py` currently copies a small explicit set. Participant audio must never be part of the image or model cache.

## Consent, storage and cleanup

Stems are participant recordings. Use code-only directories beneath the configured private data root or vault, with owner-only permissions. Never use titles, original filenames or lyrics in derived filenames, manifests, exceptions or logs. The app/vault helpers may resolve an authorised source; the agent must not open or print `participants.json`.

Separation is opt-in and off by default. Proposed consent record: a minimal code-keyed processing permission outside source control, containing the scope, date and policy version, linked to the researcher's separately held consent record. This storage design requires an explicit decision before implementation; an environment flag alone does not establish individual consent. Declining separation must preserve ordinary analysis.

Use a private temporary directory per run. Delete accompaniment when it is not needed. Keep the vocal stem only for the dependent melody operation and delete it in `finally` after success, failure or timeout, unless separate retention consent requires a defined alternative. Clean abandoned working directories on restart without deleting active work. Agree backup/deletion handling before retaining any stems. Existing ignore rules cover `reference/`, generated results and WAVs; add explicit derived-artifact directories and test both `.gitignore` and `.dockerignore`.

## Output and failure contract

The separation adapter should return a typed success with the private vocal path and provenance, or an unavailable result with a safe reason. File paths are internal only. Keep harmony, structure, tempo and comparisons based on the original audio. A separation failure must not discard valid existing findings. No vocal file, missing model, timeout, unsupported input or failed output checks must leave melody unavailable with the actual reason.

On a non-participant or explicitly licensed test recording, verify decode, sample rate, channel handling, finite samples, duration within the predeclared tolerance, and that the output is non-empty and not an identical copy of the mix. These checks do not establish that a stem contains useful vocals. Have a listener assess audible voice and leakage separately; record who listened and any uncertainty. Calibrate a no-usable-vocal rule on evidence and record it as an operational rule, not a confidence probability.

## Build sequence and acceptance checks

1. Record package/weight manifest and licences. Accept only a resolved Linux installation with the existing pins; report incompatibility rather than upgrading silently.
2. Implement the isolated separator behind a default-off feature flag and individual permission gate. Verify flag-off results and stored readings retain existing behaviour.
3. Check private paths, timeout termination, safe errors and cleanup. Inject missing-model, child-process failure and restart cases using synthetic fixtures.
4. Verify real output on non-participant audio. Record its licence/source, duration, artifact checks and separate listening assessment. No participant upload is authorised by this prompt.
5. Build the actual Linux image and run the complete pipeline on short, medium and long permitted inputs with OMP_NUM_THREADS=1. Measure warm/cold wall time, peak container memory, health response and worker restart behaviour. Compare with the actual hosting plan limits, proxy lifetime and 900 s Gunicorn setting. State measured margin; do not invent a safety allowance.
6. Record the job-architecture decision. If a background job is justified, specify authenticated POST/status/results endpoints, atomic code-only state, one-job concurrency, 409 behaviour, stale-job recovery and bounded retention. Tests must cover duplicate submission, disconnect, restart and unauthorised status access. Do not silently resume an interrupted job.
7. Run meaningful adapter/cleanup/permission tests and the existing hosting suite. Keep integration tests opt-in and fixtures separate from participant results. Preserve static export and normal error handling.

## Rollback and open decisions

Use a new default-off feature flag, with the original analysis path intact. Switching it off disables separation; it must not alter earlier readings or delete source audio. Revert packaging changes if installation or resource checks fail. Do not push, deploy, change Railway resources or reprocess stored participant recordings as part of preparing this brief.

Open: full Linux compatibility, weight redistribution/provisioning, real hosting CPU/memory limits, individual permission storage, retention policy, usable-vocal criteria and job architecture. Melody extraction and its schema/page integration are separate prompts. Human transcription is still pending; Jonathan's musician friend would supply it.

## Implementation prompt

Read CLAUDE.md, this brief and the current source. First complete the dependency, licence and Linux benchmark gates using permitted non-participant audio; write a concise decision record. Implement the smallest source-separation adapter justified by those checks, default off and consent-gated. Preserve the original audio analysis and all validation. Add a background job only if the measured gate supports it and the resulting architecture has been agreed. Verify output, cleanup, privacy, concurrency and rollback, and report application failures separately from isolation quality. Leave unmeasured values and unsupported capabilities unavailable. Stop before production deployment, new hosted resources or participant processing. Do not claim success from mocked tests alone.
