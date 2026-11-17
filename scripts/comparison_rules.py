"""Shared comparison rules; safe to import from the lightweight data check."""

MIN_SECTIONS_TO_COMPARE = 3


def comparison_block(matches):
    if matches:
        return {"available": True, "matches": matches}
    return {"available": False,
            "reason_if_unavailable": "No song matches could be made from the available chords and sections."}
