"""Bounded, offline, opt-in vocal separation with private temporary storage."""
from contextlib import contextmanager
import datetime
import json
import os
import re
from pathlib import Path
import signal
import shutil
import subprocess
import sys
import tempfile
import time

from storage import DATA_ROOT


class SeparationError(Exception):
    pass


def enabled():
    return os.environ.get("UMUSE_SEPARATION") == "1"


def melody_enabled():
    return enabled() and os.environ.get("UMUSE_MELODY") == "1"


def cleanup_abandoned():
    """On restart, remove expired, code-only work whose owning process is gone.

    Wait beyond the child deadline before removal: an orphan may still be exiting.
    Unknown folders and live processes are left alone.
    """
    parent = DATA_ROOT / "work"
    if not parent.is_dir():
        return
    deadline = max(360, float(os.environ.get("UMUSE_SEPARATION_TIMEOUT", "300")) + 60)
    for path in parent.iterdir():
        if path.is_symlink() or not path.is_dir() or not re.fullmatch(r"p\d{2,}-[A-Za-z0-9_-]+", path.name):
            continue
        try:
            owner = json.loads((path / "owner.json").read_text())
            if not isinstance(owner, dict):
                continue
            pid = owner.get("pid")
            if isinstance(pid, bool) or not isinstance(pid, int) or pid <= 0:
                continue
            if time.time() - owner.get("started_at", time.time()) <= deadline:
                continue
            try:
                os.kill(pid, 0)
            except ProcessLookupError:
                shutil.rmtree(path)
        except (OSError, ValueError, TypeError):
            continue


def record_permission(code, requested):
    """Record the researcher's explicit choice; original consent is held separately."""
    if not re.fullmatch(r"p\d{2,}", code):
        raise SeparationError("A participant code is required for vocal analysis.")
    parent = DATA_ROOT / "consents"
    parent.mkdir(parents=True, exist_ok=True, mode=0o700)
    parent.chmod(0o700)
    record = {"vocal_analysis_requested": bool(requested),
              "recorded_at": datetime.datetime.now(datetime.timezone.utc).isoformat(),
              "basis": "explicit researcher choice for this run", "policy": "vocal-analysis-v1"}
    fd = os.open(parent / f"{code}.jsonl", os.O_APPEND | os.O_CREAT | os.O_WRONLY, 0o600)
    with os.fdopen(fd, "a") as file:
        file.write(json.dumps(record) + "\n")


def run_worker(source, destination, timeout):
    python = os.environ.get("UMUSE_DEMUCS_PYTHON", sys.executable)
    worker = Path(__file__).with_name("separation_worker.py")
    env = {**os.environ, "OMP_NUM_THREADS": "1", "OPENBLAS_NUM_THREADS": "1",
           "HF_HUB_OFFLINE": "1", "HF_HUB_DISABLE_TELEMETRY": "1"}
    process = subprocess.Popen([python, str(worker), str(source), str(destination)],
                               env=env, stdout=subprocess.PIPE, stderr=subprocess.PIPE,
                               text=True, start_new_session=True)
    try:
        output, _errors = process.communicate(timeout=timeout)
    except subprocess.TimeoutExpired:
        os.killpg(process.pid, signal.SIGTERM)
        try:
            process.communicate(timeout=2)
        except subprocess.TimeoutExpired:
            os.killpg(process.pid, signal.SIGKILL)
            process.communicate()
        raise SeparationError("Vocal separation exceeded its time limit.") from None
    if process.returncode or not destination.is_file():
        raise SeparationError("Vocal separation could not produce a stem. Check the offline model installation.")
    try:
        metadata = json.loads(output.strip().splitlines()[-1])
        if metadata.get("tool") != "Demucs" or "version" not in metadata:
            raise ValueError()
        return metadata
    except (ValueError, IndexError, TypeError):
        raise SeparationError("Vocal separation returned incomplete provenance.") from None


@contextmanager
def vocal_stem(source, code, *, consent=False, timeout=None):
    """The returned stem exists only within the caller's with block."""
    if not enabled():
        raise SeparationError("Vocal analysis is switched off for this installation.")
    if not consent:
        raise SeparationError("Vocal separation was not authorised for this analysis.")
    import re
    if not re.fullmatch(r"p\d{2,}", code):
        raise SeparationError("A participant code is required for vocal analysis.")
    parent = DATA_ROOT / "work"
    parent.mkdir(parents=True, exist_ok=True, mode=0o700)
    parent.chmod(0o700)
    # TemporaryDirectory removes stems even when extraction or validation raises.
    with tempfile.TemporaryDirectory(prefix=f"{code}-", dir=parent) as temporary:
        home = Path(temporary)
        home.chmod(0o700)
        owner = home / "owner.json"
        owner.write_text(json.dumps({"pid": os.getpid(), "started_at": time.time()}))
        owner.chmod(0o600)
        destination = home / "vocals.wav"
        try:
            metadata = run_worker(Path(source), destination,
                                  timeout or float(os.environ.get("UMUSE_SEPARATION_TIMEOUT", "300")))
        except (OSError, ValueError) as exc:
            raise SeparationError("Vocal separation is unavailable in this installation.") from exc
        destination.chmod(0o600)
        yield destination, metadata
