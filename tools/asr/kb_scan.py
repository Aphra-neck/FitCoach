import json
import pathlib
import re
import sys

ROOT = pathlib.Path(__file__).resolve().parent
NOTES = ROOT.parent.parent / "docs" / "notes"
DATA = ROOT.parent.parent / "web" / "src" / "data" / "exercises.json"

KEYWORDS = {
    "barbell_squat": ["深蹲", "哈克"],
    "db_rdl": ["罗马尼亚", "直腿硬拉", "rdl", "RDL"],
    "barbell_deadlift": ["硬拉"],
    "barbell_bench_press": ["卧推"],
    "db_bench_press": ["哑铃卧推"],
    "incline_db_press": ["上斜"],
    "cable_fly": ["夹胸", "飞鸟"],
    "dips": ["双杠", "臂屈伸"],
    "lat_pulldown": ["高位下拉", "下拉"],
    "pull_up": ["引体"],
    "seated_cable_row": ["坐姿划船", "绳索划船", "坐姿绳索"],
    "barbell_row": ["杠铃划船", "俯身划船"],
    "one_arm_db_row": ["单臂", "哑铃划船"],
    "db_shoulder_press": ["哑铃推举", "肩推", "哑铃肩上"],
    "barbell_ohp": ["站姿推举", "杠铃推举", "实力举"],
    "lateral_raise": ["侧平举"],
    "rear_delt_fly": ["俯身飞鸟", "反向飞鸟", "蝴蝶机反向"],
    "face_pull": ["面拉"],
    "db_bicep_curl": ["哑铃弯举", "弯举"],
    "hammer_curl": ["锤式"],
    "preacher_curl": ["牧师凳", "牧师椅"],
    "triceps_pushdown": ["下压", "三头下压"],
    "overhead_triceps_ext": ["颈后臂屈伸", "过头臂屈伸", "颈后"],
    "close_grip_bench": ["窄距"],
    "shrug": ["耸肩"],
    "plank": ["平板支撑"],
    "crunch": ["卷腹"],
    "hanging_leg_raise": ["悬垂举腿", "举腿"],
    "cable_crunch": ["绳索卷腹"],
    "russian_twist": ["俄罗斯转体", "俄罗斯"],
    "ab_wheel": ["健腹轮"],
    "leg_press": ["腿举", "倒蹬"],
    "leg_extension": ["腿屈伸"],
    "leg_curl": ["腿弯举", "俯卧腿弯举"],
    "hip_thrust": ["臀推", "臀冲"],
    "bulgarian_split_squat": ["保加利亚", "分腿蹲"],
    "standing_calf_raise": ["提踵"],
    "pull_up_bar": ["单杠"],
}

EPS = ["b1", "b2", "b3", "i1", "i2", "i3", "i4", "i5"]
texts = {}
for ep in EPS:
    d = json.loads((NOTES / f"{ep}.json").read_text(encoding="utf-8"))
    texts[ep] = [(s["start"], s["text"]) for s in d["segments"]]

out = {}
for ex, kws in KEYWORDS.items():
    hits = []
    for ep in EPS:
        for start, text in texts[ep]:
            if any(k.lower() in text.lower() for k in kws):
                hits.append((ep, start, text.strip()))
    out[ex] = hits

# summary: per exercise, hits per ep
for ex, hits in out.items():
    by_ep = {}
    for ep, start, _ in hits:
        by_ep.setdefault(ep, []).append(start)
    summary = ", ".join(f"{ep}:{len(v)}({int(v[0]//60):02d}:{int(v[0]%60):02d}~{int(v[-1]//60):02d}:{int(v[-1]%60):02d})" for ep, v in by_ep.items())
    print(f"{ex:24s} total {len(hits):3d} | {summary}")

(ROOT / "kb_hits.json").write_text(
    json.dumps({k: [[e, s, t] for e, s, t in v] for k, v in out.items()}, ensure_ascii=False),
    encoding="utf-8",
)
