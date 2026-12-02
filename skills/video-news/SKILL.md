---
name: video-news
description: 把一份新闻清单做成「字幕新闻」风格的横屏视频：1920×1080（16:9）、MiniMax 中文旁白、音画同步的大字幕、全部由代码绘制的画面。当用户说「视频：24 小时发生的 AI 圈的大事」「视频：今日 AI 日报」，或者说「把这条新闻做成视频」「做一条字幕新闻视频」「AI 日报的视频版」「新闻短视频」，或者把 aihot 取到的资讯/日报直接要求变成视频时，务必使用这个 skill。它把 aihot（取新闻）、炸了体文案（写稿）和 lemo-opuscar 的 caption-news（出片）串成一条流水线；只要用户的要求里同时出现“视频”和“新闻/AI 资讯/日报/24 小时/热点”，就走它。
---

> **运行环境（DSH 插件）**：本技能随 `dsh-loonggg-skills` 分发；`{SKILL_DIR}` 指 skill 工具返回的 base directory（插件内 `skills/video-news/`）。依赖 `aihot` 技能、lemo-opuscar 库（默认 `~/lemo-opuscar`，先跑它的 `scripts/setup.sh`）、MiniMax TTS、ffmpeg、Node/Playwright。

# AI 新闻视频工作流

一句话：**取新闻 → 按固定文风写稿 → 用 caption-news 风格出片**。三段都不能省，顺序不能换。

固定规格（用户已经验收过，不要擅自改）：

- **风格**：`caption-news`（字幕新闻）——大字幕是主角，关掉声音也看得懂；黄块关键词、来源标签、数据卡/文档/分屏/网格镜头。
- **画幅**：1920×1080，16:9，24 fps。
- **声音**：MiniMax TTS 中文旁白，逐段整读；用 MiniMax 返回的**句级时间戳**把字幕钉在人声上，所以音画是同一套时钟。
- **字幕**：中文一行（≤14 字，2–3 段砸入，一个关键词包黄块）+ 一行英文（旁白的浓缩，不逐字翻）。
- **画面**：全部由 `main.js` 用 Canvas 2D 绘制。不下载任何第三方影像、照片、字体图，也不生成图片。
- **配乐/拟音**：代码合成（`audio/mix.py`），混到 −14 LUFS。

## 第 0 步：分流

| 用户怎么说 | 取哪里 | 条目数与结构 |
|---|---|---|
| 「视频：24 小时发生的 AI 圈的大事」 | `https://aihot.news/api/v1/agent/latest` | 10 条，开场 + 10 + 收尾 |
| 「视频：今日 AI 日报」 | `https://aihot.news/api/v1/agent/daily` | 日报各栏目，通常 12 条，开场 + 12 + 收尾 |
| 「视频：最近一周」 | `/api/v1/agent/latest?window=7d` | 10 条 |
| 「视频：某个话题/公司」 | `/api/v1/agent/search?q=` | 挑最重要的 5–8 条 |

不明确时按“24 小时”处理。取数用 `aihot` skill 的规则（UA、actor、只 GET、只引返回内容），不要把接口细节写进成片。

## 第 1 步：取新闻

按 `aihot` skill 的说明请求对应地址，把返回的条目原文留在手边（标题、来源、北京时间、摘要、原文链接）。**只写返回里的事实**：数字、时间、说法都能在返回文本里找到；拿不准的用“据报道 / WSJ 说”限定。

## 第 2 步：写稿（炸了体）

先读 `references/copy-style.md`，照它写。要点：

- 标题是有态度的判断，不是“新闻汇总”。
- **两种开头，不能混**：24 小时精选先点名公司再“过去 X 小时的重磅消息都在这儿了”；今日 AI 日报固定用“今日 AI 事件大回顾，下面是 AI 圈此刻正在发生的 N 件大事。”
- 每条：加粗钩子 + 具体数字 + 口语短句，可以跨条呼应；保持 AIHOT 的先后顺序，不自己排榜。
- 收尾一句金句，不总结、不客套。

写稿的同时把字幕也拆好：每条切成若干条中文行（≤14 字），每行给一句英文；一行最多一个 `{}` 关键词。

## 第 3 步：出片

读 `references/pipeline.md`（完整命令、章节类型、常见坑）。最短路径：

```sh
SKILL="{SKILL_DIR}"
python3 "$SKILL/scripts/new_project.py" <slug>/          # 复制 main.js / index.html / mix.py / build.sh
# 写 <slug>/film.json（章节 + 文案 + 字幕 + 画面参数，见 pipeline.md）
cd <slug> && sh "$SKILL/scripts/fonts.sh"                 # Noto Sans SC 子集 + Inter Tight
sh build.sh                                              # TTS → 时间轴 → 画面 → 混音 → 成片 → 字幕
```

`build.sh` 会依次跑：`tts.py`（MiniMax 逐段配音 + 句级时间戳）→ `build_timeline.py`（把字幕映射到人声）→ `readcheck`（提示字幕停留时间）→ `mix.py`（配乐 + 拟音 + 人声）→ `video.mjs`（6649 帧级渲染）→ `mux.sh`（−14 LUFS）→ `.srt`。

## film.json

一份文件描述整条片子。`chapters` 每一项是一章：`text` 是旁白原文（逐字），`captions` 是这一章的字幕行，`visual` 决定画面。

```json
{
  "slug": "ai-daily-news",
  "source": "AIHOT 日报 2026-11-12",
  "intro": {
    "voice_at": 4.8, "sting": 2.42, "hook": 0.13,
    "number": 12, "label": "件大事",
    "dateline": "2026.11.12 · 北京时间",
    "title": ["模型在变便宜", "账单在变贵"],
    "title_en": "THE DAILY WIRE", "date_line": "2026.11.12 · 今日 AI 日报",
    "open_label": "今日 AI 日报", "open_sub": "THE DAILY WIRE · 12 STORIES",
    "outro": "THAT’S THE DAILY WIRE"
  },
  "bug": { "name": "AI 日报", "topic": "今日 12 件", "en": "DAILY WIRE" },
  "credits": "数据与说法：AIHOT 日报 2026.11.12 · 旁白：MiniMax TTS · 画面由代码绘制",
  "music": { "silence_before": ["07"] },
  "chapters": [
    {
      "id": "01",
      "text": "谷歌把“做选择”这件事……（逐字旁白）",
      "captions": [["谷歌把“做选择”|做成了{生意}", "Google turned decision-making into a product."]],
      "visual": { "kind": "card", "title": "决策接口", "kicker": "Google · Gemini Decision 1",
                  "rows": [{ "k": "num", "label": "一次评估", "v": 1000, "unit": "道题" }],
                  "tag": "最多 256K tokens" }
    }
  ]
}
```

画面类型（`visual.kind`，参数写法见 `references/pipeline.md`）：

| kind | 什么时候用 |
|---|---|
| `card` | 一条新闻有几个关键数字：计数器 + 说明行 |
| `bars` | 榜单、名次、成功率对比 |
| `delta` | 两个百分比的变化（两倍、涨跌） |
| `doc` | 有“原始文件”的证据：财报、S-1、报告页 + 荧光笔 + 数字飞出 |
| `split` | 两组数字对照（收入 vs 亏损、诉讼 vs 漏洞） |
| `grid` | 三个并列项（三种原因、三条结论） |
| `cost` | 定性比较（谁最省、谁最贵），不编数字 |
| `quote` | 一句观点、没有数字的条目 |
| `quick` | 快讯多条，一行一条 |
| `verdict` | 收尾金句（两行，第二行蜂蜜色） |

## 质量线

成片前逐条过（pipeline.md 有命令）：

1. 每条字幕在 1.8 s 以上，读得完；读不完就拆行，不要压时长。
2. 每个数字和“来源”标签同框；没有数字的条目不要硬造数据。
3. 两处真静默（转折章前、收尾前），音乐真的停下来。
4. `readcheck` 只报时间不足；`blackdetect` 不能有黑帧；混音响度 −14 LUFS ±1。
5. 抽 6–8 帧拼 contact sheet 看一遍：构图不撞字幕、不裁字、不空镜超过 2 s。
6. 交付：`<slug>.mp4`、`poster.jpg`、`<slug>.srt`、`film.json`、`CREDITS`、`build.sh`，以及一页说明（answer-me-with-html）。

## 边界

- 新闻事实只来自 AIHOT 的返回；不编、不补、不换更“劲爆”的说法。
- 不用第三方影像和字体图；需要文档时就画一张“纸”，把原文里的关键行放进去，并标明来源。
- 人名、公司、产品名照抄返回文本；敏感人事/诉讼类必须写清信源（“WSJ 报道”“彭博社报道”）。
- 片的时长由文案决定（4–6 分钟很常见），不要为了短而砍掉用户要的内容。
