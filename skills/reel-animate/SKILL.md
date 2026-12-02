---
name: reel-animate
description: 竖屏讲解短片（1080×1620，2–3 分钟），文案 → MiniMax 配音 → 时间轴 → 用 animate 引擎做动画画板 → ffmpeg 合成。固定版式：账号名、一句话主旨、字幕、拼音行、标签，整体白底，动画区域四边留白。动画风格来自 animate（剪纸、交叉排线、瑞索、铅笔、数学、像素、等距）。当用户说「做个竖屏视频/科普/讲解」「用 animate 风格」「/reel-animate」时使用。
---

> **运行环境（DSH 插件）**：本技能随 `dsh-loonggg-skills` 分发；`{SKILL_DIR}` 指 skill 工具返回的 base directory（插件内 `skills/reel-animate/`）。Playwright 已随 `node_modules` 打包；另需 MiniMax TTS、ffmpeg、Node。

# reel-animate

一个竖屏短片流水线：**文字层用 ASS/PNG 叠，动画层用 animate 的项目结构**。
两者分开的好处是——动画可以整段重做而文字和配音不动，反之亦然。

```
scripts/      init · tts · timeline · patch-piece · textlayer · composite · mix
vendor/animate/   animate 引擎（kit、styles、tools、templates），4MB，随包走
```

## 0 · 开工确认（硬门槛，不许跳）

**六项必须由用户本次确认。** 即使用户上次选过、即使你觉得「大概还是这个」，也要重新问一遍。
这不是形式：风格、账号名、标签决定了整条片子长什么样，替他决定就是做错。

| 项 | 你要做的 |
|---|---|
| 主题 | 用户给的，或问 |
| 账号名称 | 给一个推荐，等他确认 |
| 拼音 | 由账号名生成，逐字核对 |
| 一句话主旨 | 2–3 个候选，每个 ≤18 字 |
| 标签 | 一组推荐（≤3 个） |
| **动画风格** | **把 7 种全部摆出来**：先发 `assets/previews/animate-styles.jpg`，再逐条列名字和一句话，让他直接选 |

风格只有 7 种，**不要替他筛成 3–4 个方向**——全给他，一次选完：

| key | 名字 | 一句话 | 适合 |
|---|---|---|---|
| `cut-paper` | 剪纸拼贴 | 撕边纸片、投影、纸纹，有角色和表情 | 故事、情绪、科普 |
| `crosshatch` | 交叉排线 | 钢笔排线，黑白线稿的手绘感 | 讲解、人物、历史 |
| `riso` | 瑞索印刷 | 两色错位套印，颗粒和脏感 | 观点、年轻向、海报感 |
| `sketchbook` | 铅笔速写 | 笔记本、铅笔、涂改痕迹 | 教程、复盘、思考过程 |
| `math` | 数学演示 | 深底、坐标系、逐步推导 | 原理、公式、数据 |
| `pixel` | 像素画 | 低分辨率方块，游戏感 | 工具、历史、轻松向 |
| `isometric` | 等距线稿 | 45° 等距、细线、工程图 | 结构、流程、产品拆解 |

`init.mjs` 缺任何一项（包括 `--style`）都会拒绝运行，并把这 7 个打出来：

```
$ node scripts/init.mjs 某某片子 --account .. --pinyin .. --theme .. --tags ..
缺少用户输入：--style
这五项必须由用户本次确认，不能默认、也不能沿用上一个项目。
风格从这 7 个里让他挑（先发 assets/previews/animate-styles.jpg 给他看）：
  cut-paper 剪纸 / crosshatch 交叉排线 / …
```

用户没答完就停在那里等。**不要「先按默认往下走」**——那正是上次出错的地方。

## 1 · 文案（先确认再动）

规则和上一个 skill 相同：0–8 秒钩子、给结构预期、每步问题→做法→效果、结尾回收钩子。
**写完整段贴给用户确认**，他点头之前不配音、不做动画。

## 2 · 配音与时间轴

```sh
python3 scripts/tts.py <项目>        # MiniMax 逐句，密钥读 ~/.config/vertical-explainer/minimax.json
python3 scripts/timeline.py <项目>    # 唯一时间轴
```

## 3 · 动画（animate 的部分）

`scripts/init.mjs` 已经把 animate 的 `templates/piece/` 拷进 `<项目>/piece/`。
按 animate 的流程做分镜（它的 `vendor/animate/SKILL.md` 是完整说明）：

1. 选风格：`piece.json` 的 `"style"`（cut-paper / crosshatch / riso / sketchbook / math / pixel / isometric）。
2. 写 `piece/src/scenes.js`：每个 era 一个场景函数，用该风格的 kit 画（见 `vendor/animate/styles/<style>/STYLE.md`）。
3. 对齐时长与画板尺寸：`node scripts/patch-piece.mjs <项目>`（改成 900×640、时长 = 时间轴）。
4. 构建与导出：
   ```sh
   node vendor/animate/tools/build.mjs <项目>/piece
   node vendor/animate/tools/export.mjs <项目>/piece     # → piece/renders/final.mp4
   ```

**动画画板是 900×640**（四边留白、贴在成片 (90,810) 的位置），不是满屏。所以分镜按画板构图，别用满屏坐标。

## 4 · 合成

```sh
node scripts/textlayer.mjs <项目>                       # 透明文字层 → layers/*.png
python3 scripts/mix.py <项目>                            # 旁白 → out/mix.wav
node scripts/composite.mjs <项目> <项目>/piece/renders/final.mp4 <项目>/成片.mp4
```

`composite.mjs` 做三件事：白底 1080×1620、画板视频贴进镜头区、文字层按 `layers.json` 的时间窗叠上去。

## 5 · 交付前检查

- 成片 1080×1620、24fps、2–3 分钟；
- 每句字幕都落在语音起点（`timeline.json` 是唯一真源）；
- 画板内容没有超出 900×640，四周留白均匀；
- 动画区域每一句至少有变化（animate 的节奏规则见 `vendor/animate/craft.md`）。

## 和上一个 skill（vertical-explainer）的区别

| 项 | vertical-explainer | reel-animate |
|---|---|---|
| 动画 | 自己写的 42 个渲染器 | animate 的 7 个风格 + 它的分镜语法 |
| 文字 | 画在同一张 canvas 上 | 独立透明层，ffmpeg 叠 |
| 合成 | 逐帧渲染后编码 | 画板视频 + 文字层叠加，几乎不花渲染时间 |
| 适合 | 图解型讲解 | 有角色、有世界、有情绪的短片 |
