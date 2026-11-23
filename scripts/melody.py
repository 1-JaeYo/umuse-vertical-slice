"""Vocal pitch estimates and timestamped phrases; no changes to the mix analysis."""
import numpy as np

SAMPLE_RATE = 44100
HOP = 256
# Operational segmentation settings, versioned and explicit, not accuracy claims.
MIN_NOTE_SECONDS = 0.10
PITCH_CHANGE_SEMITONES = 0.75
PHRASE_GAP_SECONDS = 0.35
MIN_PHRASE_SECONDS = 0.30
CONTOUR_CHANGE_SEMITONES = 1.0


def unavailable(reason):
    return {"available": False, "reason_if_unavailable": reason}


def summarise(times, pitches, duration, *, extractor, version, separator):
    times, pitches = np.asarray(times, float), np.asarray(pitches, float)
    if times.shape != pitches.shape or times.ndim != 1:
        raise ValueError("Pitch timestamps and values must have the same shape.")
    valid = np.isfinite(pitches) & (pitches > 0) & np.isfinite(times) & (times >= 0) & (times < duration)
    if not valid.any():
        return unavailable("The software could not follow a usable pitched vocal line.")
    midi = np.zeros_like(pitches)
    midi[valid] = 69 + 12 * np.log2(pitches[valid] / 440)
    indices = np.flatnonzero(valid)
    groups = np.split(indices, np.where(np.diff(times[indices]) > PHRASE_GAP_SECONDS)[0] + 1)
    phrases = []
    dt = float(np.median(np.diff(times))) if len(times) > 1 else HOP / SAMPLE_RATE
    for group in groups:
        start, end = float(times[group[0]]), min(duration, float(times[group[-1]]) + dt)
        if end - start < MIN_PHRASE_SECONDS:
            continue
        # Split sustained pitch regions at gaps or measured pitch changes.
        cuts = [0]
        anchor = midi[group[0]]
        for i in range(1, len(group)):
            if (times[group[i]] - times[group[i-1]] > dt * 1.5
                    or abs(midi[group[i]] - anchor) >= PITCH_CHANGE_SEMITONES):
                cuts.append(i)
                anchor = midi[group[i]]
        cuts.append(len(group))
        notes = []
        for a, b in zip(cuts, cuts[1:]):
            ids = group[a:b]
            if times[ids[-1]] + dt - times[ids[0]] >= MIN_NOTE_SECONDS:
                notes.append(float(np.median(midi[ids])))
        if not notes:
            continue
        movement = np.diff(notes)
        up, down = np.any(movement >= CONTOUR_CHANGE_SEMITONES), np.any(movement <= -CONTOUR_CHANGE_SEMITONES)
        direction = "mixed" if up and down else "rising" if up else "falling" if down else "level"
        phrases.append({"start_seconds": round(start, 4), "end_seconds": round(end, 4),
                        "range": {"available": True, "span_semitones": round(max(notes)-min(notes), 3)},
                        "density": {"available": True, "note_count": len(notes),
                                    "denominator": "phrase_elapsed_seconds"},
                        "length": {"available": True},
                        "contour": {"available": True, "direction": direction,
                                    "rule": "successive_note_medians_v1"}})
    if not phrases:
        return unavailable("There were too few sustained vocal notes to describe a phrase reliably.")
    return {"available": True,
            "source": {"tool": extractor, "version": version,
                       "separator": "Demucs", "separator_version": separator["version"],
                       "model": separator["model"], "covers_seconds": [0, duration],
                       "settings": {"sample_rate": SAMPLE_RATE, "hop_size": HOP,
                                    "min_note_seconds": MIN_NOTE_SECONDS,
                                    "pitch_change_semitones": PITCH_CHANGE_SEMITONES,
                                    "phrase_gap_seconds": PHRASE_GAP_SECONDS,
                                    "min_phrase_seconds": MIN_PHRASE_SECONDS,
                                    "contour_change_semitones": CONTOUR_CHANGE_SEMITONES}},
            "phrases": phrases}


def extract(stem, duration, separator, *, method="melodia"):
    import essentia
    import essentia.standard as es
    signal = es.MonoLoader(filename=str(stem), sampleRate=SAMPLE_RATE)()
    if not len(signal) or not np.isfinite(signal).all():
        return unavailable("The separated vocal file did not contain usable audio."), None
    if abs(len(signal) / SAMPLE_RATE - duration) > 1:
        return unavailable("The separated vocal timing did not match the recording."), None
    if float(np.max(np.abs(signal))) < 1e-7:
        return unavailable("The separated vocal file contained no measurable sound."), None
    if method == "melodia":
        pitch, confidence = es.PredominantPitchMelodia(sampleRate=SAMPLE_RATE, hopSize=HOP,
                                                      guessUnvoiced=False)(signal)
        pitch = np.where(np.asarray(confidence) > 0, pitch, 0)
        name = "Essentia PredominantPitchMelodia"
    elif method == "yin":
        pitch, _voiced_probability = es.PitchYinProbabilistic(sampleRate=SAMPLE_RATE, hopSize=HOP,
                                                            outputUnvoiced="zero")(signal)
        name = "Essentia PitchYinProbabilistic"
    else:
        raise ValueError("Unknown vocal pitch extractor.")
    # pYIN cuts frames starting at sample zero; report their centres. Melodia's
    # documented first estimate is centred at time zero. Never reuse one offset.
    offset = 1024 / SAMPLE_RATE if method == "yin" else 0.0
    times = np.arange(len(pitch)) * HOP / SAMPLE_RATE + offset
    result = summarise(times, pitch, duration, extractor=name, version=essentia.__version__, separator=separator)
    evidence = {"times_seconds": times.tolist(), "pitch_hz": np.asarray(pitch).tolist(),
                "stem_sha256": separator["stem_sha256"], "extractor": name,
                "version": essentia.__version__, "frame_time_offset_seconds": offset}
    return result, evidence
