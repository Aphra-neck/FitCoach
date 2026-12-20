"""One-shot ASR pipeline: deps -> CUDA wheels + model -> audio -> transcription.

Usage:
  python run_pipeline.py                 # all 8 episodes, priority order
  python run_pipeline.py --only b1 i2    # subset
  python run_pipeline.py --cpu           # skip CUDA bits, transcribe on CPU
"""

import argparse
import json
import os
import pathlib
import subprocess
import sys
import time

ROOT = pathlib.Path(__file__).resolve().parent
VENV = ROOT / ".venv"
VPY = VENV / "Scripts" / "python.exe"
MODEL_DIR = ROOT / "models" / "faster-whisper-large-v3"
PRIORITY = ["b1", "i2", "i1", "b2", "i3", "i4", "i5", "b3"]


def log(msg: str) -> None:
    line = f"[{time.strftime('%H:%M:%S')}] {msg}"
    print(line, flush=True)
    with open(ROOT / "run.log", "a", encoding="utf-8") as f:
        f.write(line + "\n")


def clean_env() -> dict:
    env = {k: v for k, v in os.environ.items() if "PROXY" not in k.upper()}
    env.setdefault("HF_ENDPOINT", "https://hf-mirror.com")
    return env


def ensure_venv() -> None:
    if not VPY.exists():
        subprocess.run([sys.executable, "-m", "venv", str(VENV)], check=True)
    log("venv ready")


def has_module(name: str) -> bool:
    r = subprocess.run([str(VPY), "-c", f"import {name}"], capture_output=True)
    return r.returncode == 0


def ensure_deps() -> None:
    if has_module("yt_dlp") and has_module("faster_whisper"):
        log("deps already installed")
        return
    log("installing yt-dlp + faster-whisper from pypi.org")
    subprocess.run(
        [
            str(VPY), "-m", "pip", "install", "--disable-pip-version-check",
            "-i", "https://pypi.org/simple", "-r", str(ROOT / "requirements.txt"),
        ],
        check=True,
        env=clean_env(),
    )
    log("deps installed")


def run_step(args: list, env: dict | None = None) -> None:
    p = subprocess.Popen(
        args, stdout=subprocess.PIPE, stderr=subprocess.STDOUT,
        text=True, encoding="utf-8", errors="replace", env=env,
    )
    assert p.stdout is not None
    for line in p.stdout:
        line = line.rstrip()
        if line:
            print(line, flush=True)
    rc = p.wait()
    if rc != 0:
        raise RuntimeError(f"step failed rc={rc}: {' '.join(args[:3])}")


def ensure_big_files(use_cuda: bool) -> None:
    # wheels for CUDA 12 runtime (cublas + cudnn) — needed by ctranslate2 on Windows
    if use_cuda:
        wheels = sorted((ROOT / "wheels").glob("nvidia_*.whl"))
        installed = [str(w) for w in wheels]
        if len(wheels) < 2:
            log("fetching CUDA wheels")
            run_step([str(VPY), str(ROOT / "fetch_big_files.py"), "wheels"], env=clean_env())
            wheels = sorted((ROOT / "wheels").glob("nvidia_*.whl"))
            installed = [str(w) for w in wheels]
        done_marker = VENV / "cuda_wheels_installed.txt"
        if not done_marker.exists():
            log("installing CUDA wheels into venv")
            subprocess.run(
                [str(VPY), "-m", "pip", "install", "--disable-pip-version-check", "--no-deps", "-q"] + installed,
                check=True, env=clean_env(),
            )
            done_marker.write_text("ok", encoding="utf-8")
            log("CUDA wheels installed")
    if not (MODEL_DIR / "model.bin").exists():
        log("fetching whisper large-v3 model (hf-mirror, parallel ranges)")
        run_step([str(VPY), str(ROOT / "fetch_big_files.py"), "model"], env=clean_env())
    else:
        log("model already present")


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--only", nargs="*", default=None)
    ap.add_argument("--cpu", action="store_true")
    args = ap.parse_args()

    episodes = json.loads((ROOT / "episodes.json").read_text(encoding="utf-8"))
    by_ep = {e["ep"]: e for e in episodes}
    order = [e for e in PRIORITY if e in by_ep] + [e for e in by_ep if e not in PRIORITY]
    if args.only:
        order = [e for e in order if e in set(args.only)]

    ensure_venv()
    ensure_deps()
    ensure_big_files(use_cuda=not args.cpu)
    env = clean_env()

    for ep in order:
        title = by_ep[ep]["title"]
        notes_json = ROOT.parent.parent / "docs" / "notes" / f"{ep}.json"
        if notes_json.exists():
            log(f"[{ep}] transcript exists, skip")
            continue
        log(f"[{ep}] {title} :: download audio")
        try:
            run_step([str(VPY), str(ROOT / "download_audio.py"), ep], env=env)
        except Exception as exc:
            log(f"[{ep}] download failed: {exc}")
            continue
        log(f"[{ep}] {title} :: transcribe")
        cmd = [str(VPY), str(ROOT / "transcribe.py"), "--ep", ep, "--model", str(MODEL_DIR)]
        if args.cpu:
            cmd += ["--device", "cpu"]
        try:
            run_step(cmd, env=env)
        except Exception as exc:
            log(f"[{ep}] transcribe failed: {exc}")
            continue
        log(f"[{ep}] done")

    log("ALL DONE")


if __name__ == "__main__":
    main()
