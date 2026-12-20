import argparse
import importlib
import json
import os
import pathlib
import sys
import time

ROOT = pathlib.Path(__file__).resolve().parent
RAW = ROOT / "raw"
OUT = ROOT.parent.parent / "docs" / "notes"


def register_cuda_dlls() -> None:
    if os.name != "nt":
        return
    for name in ("nvidia.cublas", "nvidia.cudnn", "nvidia.cuda_runtime"):
        try:
            pkg = importlib.import_module(name)
        except Exception:
            continue
        for dll in pathlib.Path(pkg.__file__).parent.rglob("*.dll"):
            try:
                os.add_dll_directory(str(dll.parent))
            except Exception:
                pass


def find_audio(ep: str):
    for p in sorted(RAW.glob(f"{ep}.*")):
        if p.suffix not in (".part", ".ytdl"):
            return p
    return None


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--ep", required=True)
    ap.add_argument("--model", default="large-v3")
    ap.add_argument("--device", default="auto", choices=["auto", "cuda", "cpu"])
    ap.add_argument("--compute-type", default="")
    args = ap.parse_args()

    audio = find_audio(args.ep)
    if audio is None:
        sys.exit(f"audio not found for {args.ep}; run download_audio.py first")

    register_cuda_dlls()
    from faster_whisper import WhisperModel

    model = None
    if args.device in ("auto", "cuda"):
        try:
            ct = args.compute_type or "float16"
            model = WhisperModel(args.model, device="cuda", compute_type=ct)
            print(f"[{args.ep}] using cuda/{ct} model={args.model}", flush=True)
        except Exception as exc:
            print(f"[{args.ep}] cuda unavailable: {exc}", flush=True)
            if args.device == "cuda":
                raise
    if model is None:
        ct = args.compute_type or "int8"
        model = WhisperModel(args.model, device="cpu", compute_type=ct, cpu_threads=os.cpu_count() or 8)
        print(f"[{args.ep}] using cpu/{ct} model={args.model}", flush=True)

    t0 = time.time()
    segments, info = model.transcribe(
        str(audio),
        language="zh",
        vad_filter=True,
        beam_size=5,
        condition_on_previous_text=False,
    )
    segs = []
    for s in segments:
        segs.append({"start": round(s.start, 2), "end": round(s.end, 2), "text": s.text.strip()})
        if len(segs) % 50 == 0:
            print(
                f"[{args.ep}] {s.end:.0f}s / {info.duration:.0f}s, {len(segs)} segs, {time.time() - t0:.0f}s elapsed",
                flush=True,
            )

    OUT.mkdir(parents=True, exist_ok=True)
    payload = {
        "ep": args.ep,
        "audio": audio.name,
        "duration": round(info.duration, 1),
        "model": args.model,
        "segments": segs,
    }
    (OUT / f"{args.ep}.json").write_text(json.dumps(payload, ensure_ascii=False, indent=1), encoding="utf-8")
    lines = []
    for s in segs:
        mm = int(s["start"] // 60)
        ss = int(s["start"] % 60)
        lines.append(f"[{mm:02d}:{ss:02d}] {s['text']}")
    (OUT / f"{args.ep}.md").write_text("\n".join(lines), encoding="utf-8")
    print(f"[{args.ep}] done {len(segs)} segs in {time.time() - t0:.0f}s -> {OUT}", flush=True)


if __name__ == "__main__":
    main()
