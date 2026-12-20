# 健身教练 App — 设计文档 v0.2

> 定位：给健身人群用的 **训练计划 + 饮食搭配 + 动作纠错** App，按水平分 **新手 / 中手** 两档。
> 第一版做成 Web PWA。内容来源全部为 UP 主「好人松松」的两个 B 站合集，共 8 集约 9.5 小时。

## 0. 内容来源

**新手合集《新手健身看这个✔》**（3 集，3.5h）：

| 集 | 标题 | 时长 | BV |
|---|---|---|---|
| 1 | 必修：训练框架 | 57 min | BV1Hk4y187jF |
| 2 | 必修：增肌减脂饮食底表 | 42 min | BV1zu4m1N76R |
| 3 | 选修：饮食全解 | 111 min | BV1yX4y1q7LP |

**中手合集《健身中手看这个✔》**（5 集，6h）：关节活动 52min / 练胸 65min / 练肩 66min / 练背 94min / 练臂&腹 84min（BV1jEnuz9ESc = 第 4 集）。

## 1. 决策记录

| 项 | 决定 |
|---|---|
| 第一版形态 | 浏览器 Web（PWA），纯前端、无后端，全部本地计算 |
| 起步范围 | 三件套最小闭环：计划 + 饮食 + 离线录像动作分析 |
| 内容结构 | **新手 / 中手 双档**：两套内容、两套计划逻辑、两套分析重点（2026-12-20 追加） |
| 视频知识 | 全量 ASR 转写（后台跑），产出结构化笔记再进知识层 |
| 代码位置 | `F:\WorkBuddy\fitness-coach` |

## 2. 范围边界

**P0 做：**
- 首次进入选档位（新手 / 中手），之后可切换
- 新手：目标 + 器械 + 天数 → 全身基础周计划；中手：再选部位 → 部位分化周计划
- 身体数据 + 目标 → 每日热量 / 三大素 / 三餐搭配
- 上传录像（或摄像头录一段）→ 姿态分析 → 每 rep 纠错报告
- 动作库卡片（分档；要点、常见错误、替代动作）

**P0 不做：**
- 账号 / 云同步 / 社区 / 原生安装包 / 实时语音播报（P1）
- 医疗、疾病、孕期等特殊饮食建议
- 自定义模型训练（现成姿态模型 + 规则）

## 3. 总体结构

```mermaid
flowchart LR
  T[首次进入：选 新手 / 中手]
  subgraph IN[用户输入]
    A1[新手：目标 + 器械 + 天数]
    A2[中手：部位 + 目标 + 器械 + 天数]
    A3[身体数据 + 饮食目标]
    A4[录像 / 摄像头]
  end
  subgraph ENG[引擎层 纯前端 TS]
    B1[计划引擎]
    B2[饮食引擎]
    B3[动作分析引擎]
  end
  subgraph OUT[输出]
    C1[新手：全身 A/B/C 计划]
    C2[中手：部位分化周计划]
    C3[每日餐单 + 宏量]
    C4[纠错报告]
  end
  subgraph DATA[知识层 静态 JSON]
    D1[新手：基础动作 + 3 模板 + 训练框架]
    D2[中手：部位动作 + 6 模板 + 解剖要点]
    D3[食物库 + 饮食底表]
    D4[动作规则配置]
  end
  T --> A1
  T --> A2
  A1 --> B1 --> C1
  A2 --> B1 --> C2
  A3 --> B2 --> C3
  A4 --> B3 --> C4
  DATA -.-> ENG
```

## 4. 双档设计：新手 / 中手

| 维度 | 新手 | 中手 |
|---|---|---|
| 人群 | 0–6 个月，不会安排训练 | 半年以上，有动作基础，要系统化/补弱项 |
| 内容来源 | 新手合集 3 集（训练框架 / 饮食底表 / 饮食全解） | 中手合集 5 集（分部位解剖） |
| 计划逻辑 | **动作模式优先**：蹲 / 髋铰链 / 水平推 / 水平拉 / 垂直推 / 垂直拉 / 核心 七大模式；默认全身 2–3 次/周，固定 A/B/C | **部位优先**：选肌群（可细到细肌群）→ 分化模板（PPL / UL 等）；追每周组数覆盖 + 弱项补强 |
| 输入项 | 目标、器械、每周天数；**不选部位** | 目标、器械、天数 + **部位多选** |
| 动作库 | ~15 个基础复合动作 + 基础孤立（先学标准模式） | ~40 个动作，细分主/次肌群 + 替代动作 + 变式 |
| 饮食 | 引擎同一套；默认参数优先对齐《增肌减脂饮食底表》，餐单模板更固定 | 引擎同一套；可调比例、更多替换余地 |
| 分析重点 | 5 大动作模式的标准性：幅度、躯干、节奏 | 孤立/细节动作：借力、左右不对称、底部停顿、上臂漂移 |
| 知识卡 | 训练原则卡（频率、组次、渐进超负荷）+ 动作模式卡 | 部位解剖 + 动作要点 / 常见错误 |

**实现规则**：
- `profile.tier: "beginner" | "intermediate"`，首次选、设定页可改。
- 一条数据用 `tiers: ["beginner", "intermediate"]` 标在两档里出现；同一动作可以两档都有，但 `cues_beginner` / `cues_intermediate` 的侧重点不同（新手说模式，中手说细节）。
- 皮肤/文案不改，只改入口字段和默认值：新手隐藏「部位多选」，默认选全身模板。
- 新手全套模板起步：`full2`（全身 A/B）、`full3`（全身 A/B/C）；中手：`ul4` `ppl3` `ppl5` `ppl6`。

## 5. 技术栈

| 层 | 选型 | 说明 |
|---|---|---|
| 构建 | Vite + React + TypeScript | 已有 Node 22 |
| 姿态估计 | `@mediapipe/tasks-vision`（PoseLandmarker / BlazePose，33 关键点） | 浏览器 WASM + WebGL 本地跑，视频不上传 |
| 持久化 | localStorage（版本前缀 `fc.v1.*`） | P0 无后端 |
| 图表 | 自绘 SVG 折线（角度曲线） | 不引图表库 |
| PWA | `vite-plugin-pwa` | 手机浏览器用摄像头需 HTTPS |
| 数据 | 静态 JSON + `npm run validate` 脚本 | 构建前挡住脏数据 |
| ASR 工具 | Python 3.13 + faster-whisper（独立于 web） | 产出 `docs/notes/` |

**注意：**
- WASM（`node_modules/@mediapipe/tasks-vision/wasm`）与模型（`pose_landmarker_full.task`）提前放 `web/public/`，不依赖 `storage.googleapis.com` 在线拉。
- 摄像头 API 只在 localhost/HTTPS 可用；P0 只保证 localhost。

## 6. 目录结构

```
F:\WorkBuddy\fitness-coach\
├─ docs\
│   ├─ DESIGN.md
│   └─ notes\                 # ASR 产物：ep1..ep8 转写 + 要点
├─ tools\asr\
│   ├─ episodes.json          # 8 集清单（bvid / 标题 / 档位）
│   ├─ download_audio.py
│   └─ transcribe.py
├─ web\
│   ├─ public\models\ pose_landmarker_full.task
│   ├─ public\wasm\
│   ├─ src\
│   │   ├─ data\              # muscles.json exercises.json splits.json foods.json rules\
│   │   ├─ engine\            # program.ts nutrition.ts pose\
│   │   ├─ pages\             # Plan Diet Analyze Library
│   │   └─ components\
│   ├─ index.html
│   └─ vite.config.ts
└─ README.md
```

## 7. 数据模型

### 7.1 肌群表（muscle keys）

| 大部位 | 细肌群 key |
|---|---|
| 胸 | `chest_upper` `chest_mid` `chest_lower` |
| 肩 | `shoulder_front` `shoulder_side` `shoulder_rear` |
| 背 | `back_lats` `back_mid` `back_erector` |
| 臂 | `arm_biceps` `arm_triceps` `arm_forearm` |
| 核心 | `abs_rectus` `abs_oblique` |
| 腿臀 | `legs_quad` `legs_ham` `legs_glute` `legs_calf` |

### 7.2 动作表 `exercises.json`

```json
{
  "id": "barbell_bench_press",
  "name_zh": "杠铃卧推",
  "tiers": ["beginner", "intermediate"],
  "primary": ["chest_mid"],
  "secondary": ["arm_triceps", "shoulder_front"],
  "equipment": ["barbell", "bench"],
  "pattern": "push_h",
  "difficulty": 2,
  "alternatives": ["db_bench_press", "machine_chest_press", "push_up"],
  "cues_beginner": ["肩胛后缩下沉贴凳", "杠铃落点在下胸线", "手腕中立"],
  "cues_intermediate": ["肘部 45–70° 不外展到 90°", "起桥固定不塌臀", "离心 2s 控制"],
  "mistakes": ["肘部过度外展", "臀部离凳借力", "下落反弹"],
  "source": { "ep": 2, "t": 0 }
}
```

- `equipment`：`barbell` `dumbbell` `machine` `cable` `bench` `pullup_bar` `bodyweight` `band`
- `pattern`：`squat` `hinge` `push_h` `push_v` `pull_h` `pull_v` `core` `iso`
- 新手必配 7 大模式各 1 个主推荐动作：深蹲 / 硬拉(RDL) / 卧推 / 划船 / 推举 / 引体或高位下拉 / 核心。

### 7.3 分化模板 `splits.json`

| key | 档位 | 天数 | 模板 |
|---|---|---|---|
| `full2` | 新手 | 2 | 全身 A / B |
| `full3` | 新手 | 3 | 全身 A / B / C |
| `ppl3` | 中手 | 3 | 推 / 拉 / 腿 |
| `ul4` | 中手 | 4 | 上肢 / 下肢 / 上肢 / 下肢 |
| `ppl_ul5` | 中手 | 5 | 推 / 拉 / 腿 / 上肢 / 弱项 |
| `ppl6` | 中手 | 6 | 推 / 拉 / 腿 ×2 |

### 7.4 食物表 `foods.json`

```json
{ "id": "oats", "name_zh": "燕麦", "kcal": 377, "protein": 15.0, "carb": 66.0, "fat": 6.7,
  "cat": "carb", "state": "dry", "meal": ["breakfast"], "per": 100 }
```
每 100g 可食部；`cat`：`protein` `carb` `veg` `fruit` `dairy` `fat`。

### 7.5 本地存储

| key | 内容 |
|---|---|
| `fc.v1.profile` | 性别、年龄、身高、体重、活动量、目标、**tier** |
| `fc.v1.plan` | 当前周计划 + 生成参数 |
| `fc.v1.logs` | 训练记录（P1） |
| `fc.v1.calibration` | 每个动作的个人幅度阈值 |
| `fc.v1.settings` | 餐数、器械条件 |

## 8. 计划引擎

**输入**：
- 新手：目标（增肌 / 力量 / 减脂 / 一般体能）、器械条件、每周天数、水平（默认新手）
- 中手：上述 + 目标肌群多选

**组次表**（按目标 × 动作类型）：

| 目标 | 复合动作 | 孤立动作 |
|---|---|---|
| 增肌 | 4×8–12 @RPE 7–8 | 3×10–15 @RPE 8 |
| 力量 | 5×3–6 @RPE 8–9 | 3×8–10 |
| 减脂 | 3×12–15 @RPE 7–8 | 3×15–20 |
| 一般/体态 | 3×10–12 @RPE 7 | 2×12–15 |

组间休息：复合 120–180s，孤立 60–90s。

**算法步骤**：
1. `tier=beginner` → 只从 `full2/full3` 取模板，每天覆盖 7 大动作模式各 1 个动作（按器械过滤），不依赖部位选择。
2. `tier=intermediate` → 按天数取中手模板；每天带「肌群槽位」，与用户选中的肌群求交；未选中的槽位丢弃。
3. 每槽位先挑 1 个复合动作（`difficulty ≤ 水平`、`equipment ⊆ 可用器械`），不够补孤立动作；同一天不重复动作。
4. 按组次表填 sets × reps × RPE × rest。
5. 输出：周计划 + **覆盖汇总**（中手：每肌群周组数；新手：各动作模式覆盖）。中手目标组数：新手式 8–12 组/肌群，有基础 12–18 组/周。
6. 渐进规则（P0 只显示，P1 接日志）：所有组摸到次数上限 → 下次上肢 +2.5kg / 下肢 +5kg（自重 +1 次）。

**P0 数据规模**：新手动作 ≥ 15，中手动作 ≥ 40（其中基础动作可复用）。

## 9. 饮食引擎

**输入**：性别、年龄、身高 cm、体重 kg、活动系数（1.2 / 1.375 / 1.55 / 1.725）、目标。

**计算**：
- BMR（Mifflin-St Jeor）：`10×体重 + 6.25×身高 − 5×年龄 + (男 5 / 女 −161)`
- TDEE = BMR × 活动系数
- 目标热量：增肌 `×1.10~1.15`，减脂 `×0.80~0.85`，维持 `×1.0`；减脂下限不低于 `BMR×1.1`
- 宏量：蛋白 `1.8 g/kg`（1.6–2.2）、脂肪 `0.9 g/kg`、碳水 = 剩余热量 ÷ 4
- 餐次热量：早 30% / 午 40% / 晚 30%（餐数可配）

> 新手《增肌减脂饮食底表》转写后，若其系数/表格与上述默认值不同，以底表为准更新这里的默认参数。

**算例**（男 20 岁 180cm 75kg，中等活动 1.55，增肌）：BMR = 1780 → TDEE ≈ 2759 → 增肌 ≈ 3050 kcal；蛋白 135g / 脂肪 68g / 碳水 ≈ 470g；早 915 / 午 1220 / 晚 915 kcal。

**排餐算法**：
1. 每餐按 `蛋白源 + 主食 + 蔬果 (+ 脂肪)` 结构选食物（按 `meal` 标签过滤）。
2. 固定蔬果一份，对蛋白源/主食/乳品解小型最小二乘：调克数让该餐热量误差 ≤5%、蛋白达标。
3. 克数四舍五入到 5g / 10g，展示「食物 + 克数 + 热量 + 蛋白/碳水/脂肪」。
4. 「换一换」：同 `cat` 内等蛋白克数替换。
5. 整日汇总条：实际 vs 目标，超差 >5% 标红。

**边界**：不算维生素矿物质；不针对疾病人群；页面固定一行「通用参考，非医疗建议」。

## 10. 动作分析引擎

### 10.1 管线

```
视频帧(≤15fps) ─► PoseLandmarker(33 点) ─► 可见性过滤 ─► EMA 平滑
   ─► 关节角序列 ─► rep 状态机(阈值+滞回) ─► 规则检查 ─► 评分 + 报告
```

- 视频来源：选录像文件 / 摄像头录一段（P0 只做录完再分析，实时放 P1）。
- 抽帧：`detectForVideo(video, tMs)`；结果含 `landmarks`(2D) 与 `worldLandmarks`(3D)。
- 丢帧保护：`visibility < 0.5` 视为缺失；连续多帧缺失 → 提示「机位或光线问题」。
- 位移类阈值除以躯干长或肩宽做归一化；角度无尺度。

### 10.2 角度定义

| 名称 | 三点（中间为顶点） | 用途 |
|---|---|---|
| `elbow_angle` | shoulder–elbow–wrist | 弯举 / 卧推 / 臂屈伸 |
| `knee_angle` | hip–knee–ankle | 深蹲 / 腿举 |
| `hip_angle` | shoulder–hip–knee | 硬拉 / 俯身 |
| `trunk_tilt` | 肩中点–髋中点 连线与竖直夹角 | 前倾、弯腰 |
| `shoulder_abduct` | hip–shoulder–elbow | 侧平举 |

### 10.3 rep 状态机

- 每动作一个**主信号**（深蹲 = `knee_angle`，弯举 = `elbow_angle`）。
- `TOP`（> top_min）→ 穿越 `bottom_max` 进 `BOTTOM`（取 3 帧中值防抖）→ 回到 `TOP` 记 1 次；滞回带防抖。
- 单 rep < 0.6s 判「甩动」；间隔 > 2s 的帧丢弃。

### 10.4 规则配置（`rules/<exercise>.json`）

```json
{
  "exercise": "db_bicep_curl",
  "view": "front",
  "signal": "elbow_angle",
  "top_min": 150,
  "bottom_max": 75,
  "checks": [
    { "code": "rom",      "joint": "elbow_angle", "target": [55, 75], "tol": 10, "msg": "下放幅度不够，接近伸直再弯" },
    { "code": "tempo",    "ecc": [1.5, 5.0], "con": [0.8, 2.5], "msg": "离心太快，控制下放" },
    { "code": "swing",    "joint": "shoulder_abduct", "max_delta": 20, "msg": "上臂前摆借力" },
    { "code": "symmetry", "joint": "elbow_angle", "max_diff": 12, "msg": "左右手臂幅度不一致" }
  ]
}
```

```json
{
  "exercise": "barbell_squat",
  "view": "side",
  "signal": "knee_angle",
  "top_min": 160,
  "bottom_max": 105,
  "checks": [
    { "code": "rom",    "joint": "knee_angle", "target": [70, 105], "tol": 8, "msg": "下蹲不够深（大腿未到水平）" },
    { "code": "tempo",  "ecc": [1.5, 5.0], "con": [0.8, 2.5] },
    { "code": "trunk",  "joint": "trunk_tilt", "target": [15, 50], "msg": "躯干过度前倾 / 弯腰" },
    { "code": "valgus", "max_offset": 0.06, "view": "front", "msg": "膝盖内扣" }
  ]
}
```

### 10.5 检查项清单

| code | 依据 | 依赖视角 | 判定 |
|---|---|---|---|
| `rom` | 最低点关节角 | 任意 | 低于目标区间下限 − tol |
| `tempo` | 离心 / 向心时长 | 任意 | 超出区间 |
| `pause` | 底部停留时长 | 任意 | < 期望值 |
| `symmetry` | 左右同名角度差 / 肩髋高度差 | 正面 | 差 > 阈值 |
| `trunk` | trunk_tilt | 侧面 | 超区间 |
| `swing` | 上臂/肩角在 rep 内漂移 | 侧面/正面 | 漂移 > 阈值 |
| `sway` | 髋中点水平位移 / 躯干长 | 正面 | 晃动借力 |
| `valgus` | 膝 x 相对踝 x 内偏 / 髋宽 | 正面 | 内偏 > 阈值 |

### 10.6 评分与报告

- 每组 100 分扣：`rom` −8/rep，`valgus` −8，`trunk` −8，`swing` −5，`symmetry` −5，`tempo` −5；同 rep 多问题只提示最重一项。
- 等级：≥90 优秀 / 75–89 良好 / 60–74 及格 / <60 需改进。
- 报告：总分、rep 数、每 rep 表（幅度、离心/向心秒、主要问题）、角度曲线 SVG（带目标区间底色）、机位提示、每个问题一句「怎么改」（取自 `cues_*`）。

### 10.7 个人标定

第一次练某动作 → 录一次「自认为标准」rep → 最低角度 ±10° 存为个人目标幅度（`fc.v1.calibration`）；未标定用默认值。

### 10.8 能测 vs 不能测

| 维度 | 能 | 说明 |
|---|---|---|
| rep 数、节奏 | ✓ | 角度序列 + 时间 |
| 幅度够不够 | ✓ | 最低点 vs 目标区间 |
| 左右不对称 | ✓（正面） | 左右角度差/高度差 |
| 躯干前倾、晃动借力 | ✓（侧面为主） | trunk_tilt、髋位移 |
| 膝内扣（近似） | ✓（正面） | 投影近似 |
| 肩胛骨位置、具体肌群代偿 | ✗ | 2D 关键点看不到 |
| 真实 3D 力线、重量合理 | ✗ | 单目无深度 |
| 腰椎曲度 | ✗ | 2D 近似不可靠 |

### 10.9 机位表

| 动作 | 建议机位 |
|---|---|
| 深蹲 / 硬拉 / 卧推 / 划船 / 弯举 | 侧面 90°（离 2–3m，全身入镜） |
| 侧平举 / 推举 / 引体 | 正面 0° |
| 需要同时看膝内扣 | 正面再加一段 |

## 11. 页面与交互（4 个 tab）

0. **首次进入**：选档位（新手 / 中手）→ 填基础资料。
1. **计划**：新手 = 目标/器械/天数 → 生成全身计划；中手 = 多一块部位多选 → 周计划卡片（动作 / 组次 / RPE / 休息）+ 覆盖汇总。
2. **饮食**：表单 → 热量宏量卡 + 三餐表 + 换一换 + 汇总对比条。
3. **分析**：选动作（按档位过滤列表）→ 机位示意卡 → 上传视频或录一段 → 进度 → 报告。
4. **动作库**：顶部分「新手 / 中手」两区；动作详情：要点、常见错误、替代动作、来源（第几集）。

## 12. ASR 知识管线

1. `tools/asr/episodes.json` 登记 8 集（tier / bvid / 标题 / 时长）。
2. `download_audio.py`：yt-dlp 取音频（`-f ba`，m4a）→ `tools/asr/raw/`（不进 git）。
3. `transcribe.py`：faster-whisper（GPU 用 `large-v3` fp16，无 GPU 用 `medium` int8），`language=zh`，`vad_filter=True` → `docs/notes/ep{N}.json`（segment 级）。
4. 产出 `ep{N}.md` + `ep{N}_outline.md`（动作切段 + 起止时间）。
5. 把 `cues_beginner` / `cues_intermediate` / `mistakes` 填进 `exercises.json`，带 `source.ep` + 时间戳。
6. **优先级**：先跑新手第 1 集（训练框架）、中手第 1 集（关节活动）、中手第 2 集（胸）→ 够 M2/M4 开工；其余 5 集后台排。

## 13. P0 里程碑与完成标准（DoD）

| # | 里程碑 | 完成标准 |
|---|---|---|
| M0 | 脚手架 | `npm run dev` 出 4 tab 骨架；PWA 插件就位 |
| M1 | 数据层 | `npm run validate` 通过：肌群 ≥17、动作 ≥55（新手 ≥15）、食物 ≥50、模板 ≥6、规则 ≥5 份（新手 5 大模式 + 中手 2 个孤立） |
| M2 | 计划页 | 新手：不选部位出全身 A/B；中手：「胸+肩，增肌，4 天，健身房」出分化计划 + 周组数汇总；换器械动作跟着变 |
| M3 | 饮食页 | 算例数据出热量/宏量/三餐；每餐误差 ≤5%；换一换不崩 |
| M4 | 分析页 | 上传 30–60s 视频：深蹲(侧视)/卧推(侧视)/弯举(正面)/侧平举(正面) rep 数正确、每 rep 有问题标注、角度曲线渲染；无人帧不崩 |
| M5 | 打包 + 文档 | `npm run build` 通过、PWA 可安装预览；README 写清用法 |

依赖顺序：M0 → M1 → {M2, M3 并行} → M4；ASR 在 M1 前启动后台跑，不阻塞前端。

## 14. 风险与合规

- **版权**：两个合集均属 UP 主内容。转写笔记限于自己学习；不分发原片、不在 App 里挂原视频。对外发布时要点文案自己重写并注明参考。
- **医疗免责**：饮食/计划页固定声明；减脂热量不低于 BMR × 1.1。
- **姿态误差**：报告措辞用「疑似 / 建议回看」，机位/光线不合格时提示重拍。
- **网络**：MediaPipe 模型与 wasm 本地化。
- **手机摄像头**：需 HTTPS，P0 只保证 localhost。

## 15. 待定（P1 再定）

- 两餐模式是否内置（P0 先 3 餐可配）。
- 训练日志 + 渐进加重：P1 接 `workout_log`。
- 实时摄像头叠加 + 语音播报：P1。
- 知识库 RAG 问答、周期化/减载周：P2。
