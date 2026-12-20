# FitCoach · 健身教练 App

给健身人群用的 **训练计划 + 饮食搭配 + 动作纠错** Web App（PWA），按水平分 **新手 / 中手** 两档。
纯前端本地计算，视频不上传；内容体系参考 B 站 UP 主「好人松松」的两个合集（8 集约 9.5 小时）。

## 功能

| 模块 | 新手档 | 中手档 |
|---|---|---|
| 训练计划 | 选目标 / 器械 / 天数 → 全身 A/B/C（7 大动作模式，不选部位） | 多选肌群 → 推拉腿 / 上下肢等分化 + 每周组数覆盖 |
| 饮食搭配 | 同一套引擎；填身体数据 → BMR / TDEE / 三大素 / 每日餐单（可换一套） | 同左 |
| 动作纠错 | 录像 → 姿态识别 → rep 计数、幅度、节奏、躯干 | 增加借力、左右不对称、底部停顿等细节（M4 接入） |
| 动作库 | 按档位过滤，搜索动作 / 肌群；要点、常见错误、替换动作 | 同左 |

## 技术栈

- Vite + React + TypeScript（`web/`）
- 姿态估计：`@mediapipe/tasks-vision`（PoseLandmarker，33 关键点，浏览器本地跑）
- 持久化：localStorage（`fc.v1.*`）
- PWA：`vite-plugin-pwa`
- ASR 工具：Python + faster-whisper + yt-dlp（`tools/asr/`，离线跑）

## 目录

```
fitness-coach/
├─ docs/
│   ├─ DESIGN.md          # 设计文档（数据模型、引擎规格、里程碑）
│   └─ notes/             # ASR 转写产物（git 忽略）
├─ tools/asr/
│   ├─ episodes.json      # 8 集清单（bvid / 档位 / 标题）
│   ├─ download_audio.py  # 下载音频
│   └─ transcribe.py      # faster-whisper 转写
└─ web/
    ├─ scripts/validate-data.mjs
    └─ src/
        ├─ data/          # muscles / exercises / splits / foods / rules
        ├─ engine/        # program.ts（计划）、nutrition.ts（饮食）、pose/（M4）
        ├─ pages/         # 计划 / 饮食 / 分析 / 动作库
        └─ components/
```

## 快速开始

```bash
cd web
npm install
npm run dev        # http://localhost:5173
npm run build      # tsc --noEmit && vite build
npm run validate   # 校验 src/data 下的 JSON 数据
npm run test:pose  # 合成关键点验证 rep 切分 / 规则判断
```

MediaPipe 的 wasm 与姿态模型已本地化到 `web/public/wasm/` 和 `web/public/models/pose_landmarker_full.task`，不依赖外网 CDN。
调试入口：`http://localhost:5173/?demo=beginner&tab=2`（`demo` 取 `beginner|intermediate`，`tab` 取 `0..3`）。

首次打开选档位（新手 / 中手）→ 填身体数据 → 进入 4 个 tab。

## ASR 管线（视频知识 → 结构化笔记）

```bash
cd tools/asr
python -m venv .venv
.venv\Scripts\python -m pip install -r requirements.txt
.venv\Scripts\python download_audio.py        # 下载 8 集音频到 raw/
.venv\Scripts\python transcribe.py --ep b1    # 转写到 docs/notes/b1.{json,md}
```

- 有 NVIDIA 显卡优先 CUDA（`large-v3`, fp16）；失败自动回退 CPU（`int8`）。
- 编外集清单见 `episodes.json`：新手 `b1`–`b3`，中手 `i1`–`i5`。
- 转写文本只做内部学习笔记，不随仓库分发（`docs/notes/` 与 `tools/asr/raw/` 已 gitignore）。

## 路线图

| 里程碑 | 内容 | 状态 |
|---|---|---|
| M0 | 脚手架 + 4 tab + PWA | 完成 |
| M1 | 数据层：19 肌群 / 45 动作 / 6 模板 / 50 食物 | 完成 |
| M2 | 计划页：双档生成 + 周组数覆盖 | 完成 |
| M3 | 饮食页：BMR/TDEE/宏量/餐单/换一套 | 完成 |
| M4 | 动作分析：PoseLandmarker + rep 状态机 + 规则评分（深蹲 / RDL / 卧推 / 弯举 / 侧平举） | 完成 |
| M5 | 打包 + 文档 | 待做 |

## 数据来源与版权声明

内容体系参考 B 站 UP 主「好人松松」的合集：

- 新手《新手健身看这个✔》：BV1Hk4y187jF（训练框架）· BV1zu4m1N76R（增肌减脂饮食底表）· BV1yX4y1q7LP（饮食全解）
- 中手《健身中手看这个✔》：BV1mM6JY6Ei9 · BV1YgcdeqE7y · BV167LAzaE14 · BV1jEnuz9ESc · BV1X1Lj66ENe

本项目不包含、不分发原视频与音频；转写笔记仅用于个人学习。对外分发时请使用自行重写的文案并注明参考来源。

## 免责声明

本 App 输出为通用健身参考，不构成医疗或营养诊断建议；有基础疾病、伤病或特殊生理情况请遵医嘱。
姿态分析基于 2D 关键点估计，结果可能存在误差，仅作「疑似 / 建议回看」提示。
