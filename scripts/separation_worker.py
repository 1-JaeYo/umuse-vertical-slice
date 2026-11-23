"""Private Demucs subprocess. Only machine provenance is written to stdout."""
import argparse
import hashlib
import importlib.metadata
import json
import os
from pathlib import Path


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("source")
    parser.add_argument("destination")
    args = parser.parse_args()
    # Model provisioning is an installation/build operation, never part of analysis.
    os.environ["HF_HUB_OFFLINE"] = "1"
    os.environ["TRANSFORMERS_OFFLINE"] = "1"
    os.environ["HF_HUB_DISABLE_TELEMETRY"] = "1"
    import torch
    torch.set_num_threads(1)
    torch.manual_seed(0)
    from demucs.api import Separator, save_audio
    source = Path(args.source)
    separator = Separator(model="htdemucs", device="cpu", shifts=0,
                          overlap=0.25, progress=False, jobs=0)
    _original, stems = separator.separate_audio_file(source)
    save_audio(stems["vocals"], args.destination, samplerate=separator.samplerate,
               as_float=True, clip="none")
    print(json.dumps({"tool": "Demucs", "version": importlib.metadata.version("demucs"),
                      "model": "htdemucs", "device": "cpu", "shifts": 0,
                      "overlap": 0.25, "sample_rate": separator.samplerate,
                      "stem_sha256": hashlib.sha256(Path(args.destination).read_bytes()).hexdigest()}))


if __name__ == "__main__":
    try:
        main()
    except Exception as exc:
        # Input paths and names must not escape into a hosted response or log.
        print(json.dumps({"error": type(exc).__name__}))
        raise SystemExit(1)
