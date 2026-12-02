---
name: ganhuo-video
description: 把一个主题（加一个画面风格）做成一条「AI 视频干货」短片：调用 lemo-opuscar 的风格出片，MiniMax 配音、旁白逐字使用原文案、字幕、音画严格同步、背景音乐压很低、转场音效干净不刺耳。用户说「帮我做一条 AI 视频干货」「把这个主题做成视频」「用 XX 风格做一条片子」「做条讲解视频／知识视频／干货视频」「给这段文案配成视频」，或者给一个主题 + 一个视频风格要做成片时，务必使用这个 skill。它把 lemo-opuscar（风格与镜头）、MiniMax（配音与句级时间戳）和一条已验证的混音配方串成流水线；只要用户想把内容做成带旁白、带字幕的成片，就走它。
---

> **运行环境（DSH 插件）**：本技能随 `dsh-loonggg-skills` 分发；`{SKILL_DIR}` 指 skill 工具返回的 base directory（插件内 `skills/ganhuo-video/`）。依赖 lemo-opuscar 库（默认 `~/lemo-opuscar`）、MiniMax TTS、ffmpeg、Node/Playwright。

# AI 视频干货 · 出片流水线

一句话：**定风格 → 写分镜（不动原文案）→ MiniMax 按段配音 → 用句级时间戳建一条时间轴 → 画面、字幕、配乐都挂在这条时间轴上 → 渲染 → 混音 → 交付。**

规格（用户验收过的口径，别擅自改）：

- **16:9**，1920×1080，24 fps，−14 LUFS。
- **旁白逐字用用户给的文案**，一个字不改。只有数字/英文缩写可以为读顺而改写法，字幕仍用原文。
- **必须有字幕**；同一时刻只出现一条。
- **音画同步**：画面里的每个数字、每次切镜、每句字幕，都取时间轴上的时间，不手填秒数。
- **没有配乐**，默认只有旁白和与画面动作绑定的音效：每次换世界一声低频涌动，东西落下、纸翻开才响。不要白噪声扫风、电子滴答、机械咔哒（原因与做法见 `references/audio.md`）。用户明确要配乐时才开 `bgm`，并且压到人声下面 −18 dB。

---

## 0. 先确认（一轮问完，别反复问）

用户已经说清的就跳过。缺的只有四件：

1. **主题**：讲什么，给谁看。
2. **风格**：lemo-opuscar 的哪个风格（按主题推荐 2–3 个，报风格名）。用户没概念时按内容属性推荐：数据/报告 → `scifi-toon` 或 `caption-news`；工具/流程 → `blueprint`／`iso-infographic`；科普 → `whiteboard`／`chalkboard`；品牌 → `dark-keynote`。
3. **文案**：是用户给的一段话，还是你要写的。若是你写，先出稿让他确认——**稿定了就锁死，后面一个字都不改**。
4. **时长预期**：按字数算，中文约 5.3 字/秒。

系统里缺东西的话（Node、ffmpeg、Python、库），先跑 `sh <lemo-opuscar>/plugin/skills/lemo-opuscar/scripts/setup.sh` 看它报什么，一次问清。

## 1. 装库、建项目

```sh
sh "<lemo-opuscar skill 目录>/scripts/setup.sh"          # 找库，打印 LIB=
sh "<lemo-opuscar skill 目录>/scripts/setup.sh" deps voice
python3 <SKILL>/scripts/new_project.py <name>/            # 项目骨架 + 引擎
cd <name> && sh <SKILL>/scripts/fonts.sh                 # 字体（首次下载）
```

`new_project.py` 会放好 `index.html`、`fonts.css`、`engine/{toon,parts}.js`、`main.js` 骨架、`build.sh` 和空的 `film.json`。**`LIB` 记在 `build.sh` 顶部。**

然后照 lemo-opuscar 走：读它的 `AGENTS.md`／`DIRECTOR.md`，**先写 `TREATMENT.md` 再打开 demo**，再按风格写 `chars.js`／`worlds.js`。

## 2. 拆章：一个自然段一章

`film.json` 是唯一的内容源：

```json
{
  "voice": {"model": "speech-02-hd", "voice_id": "male-qn-jingying", "speed": 0.95},
  "chapters": [
    {"id": "00", "text": "原文案第一段，一字不改。", "world": "booth", "kind": "title"},
    {"id": "01", "text": "第二段。", "world": "w1", "kind": "chapter",
     "anchors": {"n75": "涨了75%", "peak": "近四年最高点"}},
    {"id": "02", "text": "…", "world": "w2", "kind": "chapter",
     "anchorAt": {"beat": 0.5}}
  ]
}
```

- `text` 必须是原文；`tts` 字段可选，只在数字读错时写一个等价读法（字幕仍用 `text`）。
- `world` 是画面世界（一套配色 + 一套背景），`kind` 取 `title`／`header`／`chapter`。
- `anchors`：**画面要落点的那句话**，键是你在 `main.js` 里用的名字，值是原文里的一个片段。这是同步的钩子——数字牌、切镜、反应特写全挂在这里。

## 3. 配音 → 时间轴

```sh
python3 <SKILL>/scripts/tts.py .            # 每章一个 mp3 + 句级时间戳
python3 <SKILL>/scripts/build_timeline.py . # timeline.json + out/cues.json
```

`build_timeline.py` 做三件事，都有原因：

1. 用 MiniMax 的句级 `time_begin/end` 和字符偏移，把「某句话里的第几个字」换算成秒。
2. 把每章切成 12–21 字一条字幕；**上一条在下一条出现前 0.07 秒消失，章末（世界切换）前 0.10 秒清屏**——字幕重叠和切镜时留半句都会让人分心。
3. 输出 `anchors` 的绝对时间，画面直接取用。

## 4. 画面

`main.js` 的骨架已经给好：相机、屏幕坐标文字、圆形小窗、字幕、世界标签、转场 wipe、事件导出。你要做的是：

- `chars.js`：设计**自己的**角色（至少两个，剪影要能分辨；风格文件里的角色一律不能照抄）。
- `worlds.js`：一个世界一个函数，一世界一套配色（3–5 色），色相和明度都要跳。
- 镜头表：按 `references/pipeline.md` 的写法，每个 `kind: chapter` 拆 2–4 个镜头。

所有落点写成锚点取时间，例如：

```js
plate(720, 340, '75%', seg(t, A('03','n75') - .05, A('03','n75') + .4));
```

数字牌、切镜、角色反应都这样写。**不要写 `t > 42.5` 这种硬时间**，文案一改就全错。

## 5. 声音

`mix.py` 是模板，改两处：`SFX` 表里删掉你不用的、`silences` 换成你的两处冷场。默认 `bgm: false`（无配乐）。其余别动——电平是验过的：

| 声部 | 相对人声 | 做法 |
|---|---|---|
| 人声 | 0 | 轻压缩，短早期反射 |
| 拟音 | −10 dB | 过滤波噪声、低频轻落物；噪声一律 12 dB/oct |
| 转场 | 每次换世界一声 | 155→58 Hz 下降正弦 + 320 Hz 以下暗空气 |
| 配乐 | 默认关闭 | 用户要才开 `"bgm": true`，且压到 −18 dB |

片子干净的办法是**少**：留白、静场、让画面自己的动作发声，而不是铺一层音乐盖住呼吸。

细节与为什么：`references/audio.md`。

## 6. 出片与自检

```sh
sh build.sh                # 时间轴 → 事件 → 渲染 → 混音 → 混流 → srt
```

`build.sh` 会打印 LUFS。自检清单（不合格就改，一轮改完）：

- 抽帧看：0.2 秒一条动作条、8 秒一张联系表，画面有没有空帧、字压脸、数字被画面边缘切掉。
- `readcheck` 对字幕要求偏严（按无声阅读算时间），字幕是跟着人声走的，可以把 `window.TEXTS` 的条目标 `pass: true`；但**上一条绝不能和下一条同屏**。
- 听：配乐在有人声时让路（duck −74%），两处冷场真的只有底噪。
- 测：`ffmpeg -i ... -af ebur128` 约 −14 LUFS；`blackdetect` 无黑帧。

交付（项目文件夹里）：`<name>.mp4`、`poster.jpg`、`<name>.srt`、`TREATMENT.md`、`CREDITS`、`FACTS.md`（讲事实的片子必须写）、能一条命令重跑的 `build.sh`。

## 文件地图

| 你要读/用的 | 什么时候 |
|---|---|
| `references/pipeline.md` | 开工前：完整步骤、目录、镜头写法、验收清单 |
| `references/audio.md` | 写 `mix.py` 前：电平、音色、为什么不能刺耳 |
| `references/sync.md` | 拆锚点前：同步的三种写法与常见错 |
| `references/style-direction.md` | 选风格后：每种风格适合什么内容、镜头语汇怎么借 |
| `scripts/*` | 直接用，不要重写 |
| `eval-viewer` 相关 | 用户要跑评测时再说 |
