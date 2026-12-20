"""Download big wheels (CUDA 12 runtime) and the whisper model with parallel range requests.

Single connections are slow here (~300-500 KB/s); 16 parallel ranges help a lot.
"""

import json
import pathlib
import sys
import time
import urllib.request
from concurrent.futures import ThreadPoolExecutor

ROOT = pathlib.Path(__file__).resolve().parent
WHEELS = ROOT / "wheels"
MODELS = ROOT / "models"
OPENER = urllib.request.build_opener(urllib.request.ProxyHandler({}))
HF = "https://hf-mirror.com"
MODEL_REPO = "Systran/faster-whisper-large-v3"
MODEL_FILES = ["config.json", "preprocessor_config.json", "tokenizer.json", "vocabulary.json", "model.bin"]


def log(msg: str) -> None:
    print(f"[{time.strftime('%H:%M:%S')}] {msg}", flush=True)


def head_size(url: str):
    req = urllib.request.Request(url, method="HEAD", headers={"User-Agent": "Mozilla/5.0"})
    with OPENER.open(req, timeout=30) as r:
        return int(r.headers.get("Content-Length", 0)), r.geturl()


def fetch_range(url: str, start: int, end: int, retries: int = 6) -> bytes:
    for attempt in range(retries):
        try:
            req = urllib.request.Request(
                url, headers={"Range": f"bytes={start}-{end}", "User-Agent": "Mozilla/5.0"}
            )
            with OPENER.open(req, timeout=180) as r:
                data = r.read()
            if len(data) == end - start + 1:
                return data
        except Exception:
            time.sleep(1 + attempt)
    raise RuntimeError(f"range failed {start}-{end}")


def download(url: str, dest: pathlib.Path, threads: int = 16, chunk_mb: int = 8) -> None:
    dest.parent.mkdir(parents=True, exist_ok=True)
    size, final = with_retry(lambda: head_size(url))
    if size == 0:
        raise RuntimeError(f"empty file: {url}")
    if dest.exists() and dest.stat().st_size == size:
        log(f"skip {dest.name} ({size / 1e6:.1f} MB)")
        return
    chunk = chunk_mb * 1024 * 1024
    ranges = [(s, min(s + chunk - 1, size - 1)) for s in range(0, size, chunk)]
    parts = [None] * len(ranges)
    state = {"done": 0}
    t0 = time.time()

    def work(i: int) -> None:
        s, e = ranges[i]
        parts[i] = fetch_range(final, s, e)
        state["done"] += e - s + 1
        if i % 6 == 0 or state["done"] >= size:
            speed = state["done"] / 1024 / max(1e-6, time.time() - t0)
            log(f"  {dest.name}: {state['done'] / 1e6:.0f}/{size / 1e6:.0f} MB  {speed:.0f} KB/s")

    with ThreadPoolExecutor(max_workers=threads) as ex:
        list(ex.map(work, range(len(ranges))))

    tmp = dest.with_suffix(dest.suffix + ".tmp")
    with open(tmp, "wb") as f:
        for p in parts:
            f.write(p)
    tmp.replace(dest)
    log(f"done {dest.name} ({size / 1e6:.1f} MB) in {time.time() - t0:.0f}s")


def with_retry(fn, attempts: int = 6, wait: float = 3.0):
    last = None
    for i in range(attempts):
        try:
            return fn()
        except Exception as exc:
            last = exc
            log(f"  retry {i + 1}/{attempts} after error: {type(exc).__name__}: {exc}")
            time.sleep(wait * (i + 1))
    raise last


def pypi_win_wheel(pkg: str):
    def probe():
        d = json.loads(OPENER.open(f"https://pypi.org/pypi/{pkg}/json", timeout=30).read())
        files = list(d["urls"])
        if not any("win_amd64" in f["filename"] for f in files):
            files = [f for rel in d["releases"].values() for f in rel]
        wins = [f for f in files if "win_amd64" in f["filename"] and f["filename"].endswith(".whl")]
        wins.sort(key=lambda f: f.get("upload_time_iso_8601", ""))
        best = wins[-1]
        return best["filename"], best["url"], best["size"]

    return with_retry(probe)


def fetch_wheels() -> None:
    for pkg in ("nvidia-cublas-cu12", "nvidia-cudnn-cu12"):
        name, url, size = pypi_win_wheel(pkg)
        dest = WHEELS / name
        if dest.exists() and dest.stat().st_size == size:
            log(f"skip wheel {name}")
            continue
        log(f"fetch wheel {name} ({size / 1e6:.0f} MB)")
        with_retry(lambda: download(url, dest))


def fetch_model() -> pathlib.Path:
    mdir = MODELS / "faster-whisper-large-v3"
    for fn in MODEL_FILES:
        dest = mdir / fn
        url = f"{HF}/{MODEL_REPO}/resolve/main/{fn}"
        log(f"fetch model file {fn}")
        with_retry(lambda: download(url, dest), attempts=4)
    return mdir


def main() -> None:
    what = sys.argv[1] if len(sys.argv) > 1 else "all"
    if what in ("wheels", "all"):
        fetch_wheels()
    if what in ("model", "all"):
        fetch_model()
    log("FETCH DONE")


if __name__ == "__main__":
    main()
