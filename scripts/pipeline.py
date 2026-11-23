#!/usr/bin/env python3
"""Run the whole local analysis on one vault track, in order, and check the result.

    python scripts/pipeline.py p01

analyse.py -> convert.py -> structure.py -> billboard.py -> harmonix.py -> check.py,
in the uMuse process. Chordino estimates the chords; Essentia supplies key, tempo,
beats and chroma. Nothing is sent to Moises or any external analysis service.

Writes raw/<code>.raw.json and results/<code>.json. data/<code>.json is left alone:
that is where the hand-run pipeline (and the Moises reading for p01) lives.
"""
import json
import os
import sys
import argparse
from pathlib import Path

import billboard
import harmonix
import vault
from analyse import analyse
from check import check
from convert import RawError, convert
from structure import structure
from storage import RAW, RESULTS

ROOT = Path(__file__).resolve().parent.parent
TOP_MATCHES = 5


class PipelineError(Exception):
    """A step failed; `step` names it in plain words for the person running the app."""

    def __init__(self, step, detail):
        super().__init__(f"{step}: {detail}")
        self.step, self.detail = step, detail


def write_private(path, value, *, indent=None):
    path.parent.mkdir(parents=True, exist_ok=True, mode=0o700)
    fd = os.open(path, os.O_WRONLY | os.O_CREAT | os.O_TRUNC | os.O_NOFOLLOW, 0o600)
    with os.fdopen(fd, "w") as file:
        os.fchmod(file.fileno(), 0o600)
        file.write(json.dumps(value, indent=indent, allow_nan=False) + "\n")


def readable(audio):
    """Raise PipelineError unless the file decodes to some audio. Run before filing it in the vault."""
    import essentia.standard as es
    try:
        samples = es.MonoLoader(filename=str(audio), sampleRate=44100)()
    except Exception as e:
        raise PipelineError("Reading the audio", e) from e
    if len(samples) == 0:
        raise PipelineError("Reading the audio", "the file decoded to no sound")


def run(audio, code, *, vocal_consent=False, track_kind=None):
    """Analyse one track. Returns (data, problems); problems is check()'s list, empty when valid."""
    if not isinstance(code, str) or not vault.CODE.fullmatch(code):
        raise PipelineError("Checking the participant code", "A code such as p01 is required.")
    if track_kind not in (None, "sketch"):
        raise PipelineError("Checking the recording type", "Use sketch or leave the type unspecified.")
    try:
        raw = analyse(audio, code)
    except Exception as e:
        raise PipelineError("Reading the audio", e) from e
    write_private(RAW / f"{code}.raw.json", raw)
    try:
        data, _log, _before = convert(raw)
    except RawError as e:
        raise PipelineError("Turning the analysis into chords and key", e) from e
    data["track"]["processing_location"] = "hosted" if os.environ.get("UMUSE_HOSTED") == "1" else "local"
    if track_kind == "sketch":
        data["track"]["kind"] = "sketch"
    try:
        data = structure(raw, data)
    except Exception as e:
        raise PipelineError("Finding the sections of the song", e) from e
    try:
        if track_kind == "sketch":
            data["comparisons"] = {"available": False, "reason_if_unavailable":
                "You marked this recording as a short sketch, so reference-song matches were not run."}
            data["population_context"] = {"available": False, "reason_if_unavailable":
                "Collection comparisons were not run for this sketch."}
        else:
            data, _ = billboard.compare(data, TOP_MATCHES)
            if data["music"]["structure"].get("available"):
                data, _ = harmonix.compare(data, TOP_MATCHES)
    except Exception as e:
        raise PipelineError("Comparing with the song collections", e) from e
    from separation import melody_enabled, vocal_stem, record_permission, SeparationError
    if melody_enabled():
        record_permission(code, vocal_consent)
        if not vocal_consent:
            data["music"]["melody"] = {"available": False, "reason_if_unavailable":
                "Vocal separation was not authorised for this analysis."}
        else:
            try:
                from melody import extract
                with vocal_stem(audio, code, consent=True) as (stem, provenance):
                    melody, evidence = extract(stem, raw["duration_seconds"], provenance)
                    data["music"]["melody"] = melody
                    if evidence is not None:
                        write_private(RAW / f"{code}.melody.raw.json", evidence)
            except SeparationError as exc:
                data["music"]["melody"] = {"available": False, "reason_if_unavailable": str(exc)}
            except Exception:
                data["music"]["melody"] = {"available": False, "reason_if_unavailable":
                    "The software could not read the vocal melody in this recording."}
    problems = check(data)
    RESULTS.mkdir(parents=True, exist_ok=True, mode=0o700)
    if not problems:
        temporary = RESULTS / f".{code}.json.tmp"
        write_private(temporary, data, indent=2)
        temporary.replace(RESULTS / f"{code}.json")
    return data, problems


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("code")
    parser.add_argument("--vocal-consent", action="store_true",
                        help="Confirm recorded permission for temporary vocal separation and melody estimates")
    parser.add_argument("--sketch", action="store_true", help="Skip corpus matching for an excerpt or sketch")
    args = parser.parse_args()
    if not vault.CODE.fullmatch(args.code):
        parser.error("A participant code such as p01 is required.")
    code = args.code
    home = vault.location()
    audio = home / vault.load(home)[code]["audio"]
    data, problems = run(audio, code, vocal_consent=args.vocal_consent,
                         track_kind="sketch" if args.sketch else None)
    for p in problems:
        print(f"  {p}", file=sys.stderr)
    print(f"{code}: {len(problems)} problem(s)" if problems else f"{code}: ok, wrote results/{code}.json")
    return 1 if problems else 0


if __name__ == "__main__":
    raise SystemExit(main())
