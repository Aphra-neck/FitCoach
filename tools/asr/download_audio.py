import json
import pathlib
import sys

import yt_dlp

ROOT = pathlib.Path(__file__).resolve().parent
RAW = ROOT / "raw"


def find_audio(ep: str):
    for p in sorted(RAW.glob(f"{ep}.*")):
        if p.suffix not in (".part", ".ytdl"):
            return p
    return None


def download(ep: str, bvid: str) -> None:
    exist = find_audio(ep)
    if exist and exist.stat().st_size > 500_000:
        print(f"[{ep}] exists {exist.name} ({exist.stat().st_size // 1024} KB)", flush=True)
        return
    RAW.mkdir(parents=True, exist_ok=True)
    opts = {
        "format": "bestaudio[ext=m4a]/bestaudio",
        "outtmpl": str(RAW / f"{ep}.%(ext)s"),
        "noplaylist": True,
        "quiet": True,
        "no_warnings": True,
        "retries": 3,
    }
    with yt_dlp.YoutubeDL(opts) as ydl:
        ydl.download([f"https://www.bilibili.com/video/{bvid}"])
    got = find_audio(ep)
    print(f"[{ep}] downloaded {got.name if got else '?'}", flush=True)


def main() -> None:
    eps = json.loads((ROOT / "episodes.json").read_text(encoding="utf-8"))
    only = set(sys.argv[1:])
    for e in eps:
        if only and e["ep"] not in only:
            continue
        try:
            download(e["ep"], e["bvid"])
        except Exception as ex:
            print(f"[{e['ep']}] FAILED: {ex}", flush=True)


if __name__ == "__main__":
    main()
