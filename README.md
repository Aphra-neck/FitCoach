# FitCoach · 健身教练 App

给健身人群用的 **训练计划 + 饮食搭配 + 动作纠错** Android 应用和 Web App（PWA），按水平分 **新手 / 中手** 两档。
纯前端本地计算，视频不上传。原训练内容参考 B 站 UP 主「好人松松」的两个合集。3D 动作为自行制作，生活化饮食菜式为应用自拟示例。

## Android 安装与下载

当前测试版本为 **v0.8.1**，Android 版本号为 **9**，支持 Android 7.0 及以上。

- [打开 v0.8.1 发布页](https://github.com/Aphra-neck/FitCoach/releases/tag/v0.8.1)
- [下载 Android APK](https://github.com/Aphra-neck/FitCoach/releases/download/v0.8.1/FitCoach-0.8.1-debug.apk)
- [下载 SHA-256 校验文件](https://github.com/Aphra-neck/FitCoach/releases/download/v0.8.1/SHA256SUMS.txt)

这是使用调试签名的预发布测试包。下载 APK 后在手机上手动打开，按系统提示允许当前来源安装。升级前建议在「我的」导出备份，再尝试覆盖安装。签名不一致时请先保留备份，卸载会删除本机数据。本次未进行真机覆盖安装验收。

相机分析和录像在设备本地处理，模型与动作演示随安装包提供。饮食数值为估算，动作分析为回看参考。应用没有账号与云端同步，卸载或清除数据前请导出备份。

## 0.8.1 生活化饮食更新

饮食页重做为本周七天用餐安排，内置 47 道菜式或食物搭配单元、38 套整餐组合。支持自己做饭、食堂、外卖与便利速食，正餐和加餐独立设置，每餐可换场景、换餐、替换同类菜和调整生活份量。

支持常见食材排除、菜谱与点餐提示、当天和一周采购清单。营养为配方估算，食堂与外卖的用油、份量和调味需要另行核实。饮食选择保存在原有设置内并随备份导出，兼容 0.8.0 备份。更改整体场景、食材筛选或换一周会重新生成本周自选餐，具体行为和限制见 [0.8.1 说明](docs/RELEASE-0.8.1.md)。

## 0.8.0 个人训练测试版

本轮覆盖此前 0.4–0.8 阶段的功能，包含 RIR 与疼痛记录、可采纳的渐进加重参考、训练周报和动作历史、身体周均变化、12 个原创 3D 示意、骨骼叠加与逐采样帧回放、备份恢复和 Android 返回键处理。

- 「我的」可查看训练统计、调整加重增量、导出及导入备份。导入前会预览，确认后替换本机数据。Android 导出打开系统分享面板，需自行选择保存位置。
- 分析完成后可开关骨骼，以 0.1 秒为一步回看片段，支持慢放和疑似问题定位。分析规则保持 5 类动作覆盖，自制动画覆盖 12 项。
- 无新权限要求用户连接调试线。保留本地离线架构，无账号与云上传。动画和算法尚需真机及专业内容复核。

完整功能、计算口径、隐私、备份格式和限制见 [0.8.0 说明](docs/RELEASE-0.8.0.md)。

### 基础使用

- 首页展示本周进度。训练中可记重量、次数或秒数，撤销、跳过组间休息、续练，结束后在「我的」查看历史。
- 在「我的 → 编辑」切换「增肌增重」或「体态重组」。在「我的 → 体态与增重」记录体重，可选填腰围、体脂率和目标体重。按本地日期保存，每天一条，支持补录和修改。趋势图显示最近 14 次，变化量相对第一条记录。饮食目标沿用个人资料中的体重。
- 从首页打开「动作分析」，选择动作，打开相机预览。确认全身入镜后按「开始录制」，点击停止或到 60 秒后可回看，再点「开始分析」。只录画面。取消预览不会生成录像，也可直接选择视频文件。
- 视频仅在本机临时处理，离开分析页后无法找回应用内录制的片段。训练和测量数据保存在本机，清除应用数据或卸载会丢失记录。

## 功能

| 模块 | 新手档 | 中手档 |
|---|---|---|
| 训练计划 | 选目标 / 器械 / 天数 → 全身 A/B/C（7 大动作模式，不选部位） | 多选肌群 → 推拉腿 / 上下肢等分化 + 每周组数覆盖 |
| 饮食搭配 | 七天生活餐单、四种用餐场景、菜式替换、份量调整与采购清单 | 同左 |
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
npm run test:diet  # 餐单引擎、筛选、备份与窄屏界面
npm run test:pose  # 合成关键点验证 rep 切分 / 规则判断
npm run test:workout && npm run test:goal && npm run test:camera
npm test           # 核心引擎与移动界面回归，需安装 Chrome
npm run build && npm run test:offline # 断网重开、分析和 3D 播放
```

MediaPipe 的 wasm 与姿态模型已本地化到 `web/public/wasm/` 和 `web/public/models/pose_landmarker_full.task`，不依赖外网 CDN。
调试入口：`http://localhost:5173/?demo=beginner&tab=2`（`demo` 取 `beginner|intermediate`，`tab` 取 `0..5`）。

首次打开选档位（新手 / 中手）→ 填身体数据 → 进入首页。底部导航含首页、训练、动作库、饮食和我的。

## Android 测试包

开发环境使用 Node 24、JDK 21 和 Android SDK 36。在 `web/` 执行 `npm run android:debug`，脚本会构建前端、同步 Capacitor 并生成 `android/app/build/outputs/apk/debug/app-debug.apk`。将 APK 复制到手机，手动打开安装。已有同签名测试版时优先覆盖升级。调试签名仅供测试。

## 原创动作演示

`tools/motion/` 中的 Three.js 场景由本机 Chrome 渲染，再由 FFmpeg 导出 H.264 视频。安装 Chrome 和带 libx264 的 FFmpeg 后，在此目录运行 `npm ci`、`npm run render`。可用 `npm run render -- goblet_squat` 单独更新一个动作。成片和封面写入 `web/public/motion/`，重新构建即可随 APK 分发。动作库及训练页可半速播放，缺少视频时显示文字。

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
| M3 | 生活化饮食页，含七天餐单、场景、替换和采购 | 完成 |
| M4 | 动作分析：PoseLandmarker + rep 状态机 + 规则评分（深蹲 / RDL / 卧推 / 弯举 / 侧平举） | 完成 |
| M5 | Android 调试包、训练记录和 12 个离线演示 | 已构建，待真机验收 |
| M6 | 录像预览、体态重组、身体记录 | 浏览器回归通过，待真机验收 |
| M7 | 训练进阶、周报、骨骼回放、备份恢复 | 0.8 测试版，验收记录见版本说明 |

## 数据来源与版权声明

内容体系参考 B 站 UP 主「好人松松」的合集：

- 新手《新手健身看这个✔》：BV1Hk4y187jF（训练框架）· BV1zu4m1N76R（增肌减脂饮食底表）· BV1yX4y1q7LP（饮食全解）
- 中手《健身中手看这个✔》：BV1mM6JY6Ei9 · BV1YgcdeqE7y · BV167LAzaE14 · BV1jEnuz9ESc · BV1X1Lj66ENe

本项目不包含、不分发原视频与音频；转写笔记仅用于个人学习。对外分发时请使用自行重写的文案并注明参考来源。

## 免责声明

本 App 输出为通用健身参考，不构成医疗或营养诊断建议；有基础疾病、伤病或特殊生理情况请遵医嘱。
姿态分析基于 2D 关键点估计，结果可能存在误差，仅作「疑似 / 建议回看」提示。
