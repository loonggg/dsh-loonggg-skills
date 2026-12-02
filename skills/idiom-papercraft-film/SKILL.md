---
name: idiom-papercraft-film
description: >-
  把一个成语故事做成纸艺剪纸动画短片：卡纸印刷质感的角色与布景、奶油色切边、可见纸纤维，缓慢推拉横移的镜头，
  MiniMax 中文配音 + 底部短字幕，输出 1080×1440 / 24fps / 90–110 秒的 mp4。用户说「把 XX 成语做成动画/视频」
  「成语故事短片」「纸艺动画」「剪纸风动画」「成语故事视频」「像之前狐假虎威那样的片子」，或者给一个成语、
  寓言、小故事说「做成这种效果的视频」时，务必使用这个 skill。也用于给已有成片换故事、换动物、加长或改镜头。
---

# 成语纸艺动画

一条流水线：**成语 → 分镜脚本 → 22 句配音 → 14 个镜头 → 逐帧渲染 → 成片**。
角色是拆开的卡纸木偶（头/身体/脚/尾各自一张卡），布景是分层印刷的纸舞台，镜头是一台很慢的摄影机。
成品见 `references/example.md` 里那支《狐假虎威》——它就是这套机器的第一次完整产物，也是质量标尺。

读者只给你一个成语。你要自己决定：讲哪 8–14 个画面、说哪 22 句话、画哪几只动物。

## 0. 先起工程，再定三件事（10 分钟，别跳过）

```bash
bash <skill>/scripts/new_film.sh ~/Documents/test/<成语拼音>-film
cd ~/Documents/test/<成语拼音>-film
```

脚手架会拷模板、给 `playwright` 做软链、生成 `SPEC.md`（模板是 `SPEC.md.example`）。
然后做三件事：

1. **故事骨架**：把成语拆成「起因 → 冲突 → 转折 → 结果 → 点题」五段，落到 12–14 个镜头。
   `references/story.md` 有一张 14 镜表，直接照着改。成语里若是两个角色对峙（狐假虎威、鹬蚌相争），
   给两边都建木偶；若只有一个主角（守株待兔、亡羊补牢），第二角色就换成「那件东西」或「一群小动物」。
2. **角色表**：谁会说话（有配音）、谁只是背景。每只说话的动物都要一个能读的正面和侧面、会眨眼、会动嘴。
   画法见 `references/art.md`——**照着现有狐狸/老虎的构造改，别从头发明**。
3. **世界**：季节、时辰、地貌。`src/stage.js` 里是黄昏森林，改 `PAL` 与 `buildWorld` 的树/地面/山就能换成
   竹林、海边、雪原、庭院、集市。世界要服务成语：守株待兔要田垄和树桩，亡羊补牢要羊圈和缺口。

把这三点写进刚生成的 `SPEC.md`（15 项：BRIEF / SUBJECT / **CAST** / **SHOTS** / PALETTE / LIGHT / LENS /
FORMAT / GROUND / LAYOUT / MOTION / LIFE / TYPES / SOUND / BANNED / QA）。CAST 写谁说话、用什么音色；
SHOTS 把 14 镜一句话各记一行。写不出的一律留空，别编。

## 1. 工程里有什么

模板里已跑通过一整支片，**不要重新发明引擎**：`src/paper.js`（纸张材质）、`src/stage.js`（世界）、
`src/art.js`（角色）、`src/film.js`（镜头）、`src/story.js`（文字）。

| 文件 | 什么时候改 | 怎么判断改够了 |
| --- | --- | --- |
| `src/story.js` | 每个新成语都改 | 22 句字幕 + 牌匾文字都在这里；台词在 `voice/lines.json` |
| `src/art.js` | 换了动物就改 | 每只角色 10–16 张卡，正面/侧面都有，眨眼、动嘴、尾巴、迈步都能演 |
| `src/stage.js` | 换世界就改 | 天空/远山/树排/地面/前景五层各自是独立贴图，palette 是这个世界自己的色 |
| `src/film.js` | 每个成语都要调 | 14 个镜头函数（`SHOTS.S1`…`S14`）+ 运镜关键帧，角色摆位跟着故事走 |
| `src/timings.js` | 不要手改 | 由 `gen_voice.py` 从 `voice/dur.json` 重新生成；它错了，整条时间轴都是旧的 |
| `SPEC.md` | 每个成语都重写 | 13 行纸艺规格，写之前先想清楚 |
| `src/paper.js` | 基本不改 | 纸张物理与印刷效果；只有想换整体质感时才动 |
| `capture.mjs` `make_cues.mjs` `gen_voice.py` `build_audio.py` | 不改 | 工程机械 |

## 2. 写台词，先出声

台词决定时间轴：每一镜的时长由它的配音长度算出来，先有声音再有画面。

1. 写 `voice/lines.json`：`{"id":"s01","who":"narrator","text":"森林里，住着一只饿坏了的老虎。"}`
2. **先改 `voice/voices.json`**：模板里只有 `narrator / fox / tiger` 三个键，新故事的角色要自己加，
   否则 `gen_voice.py` 会 KeyError。格式 `"角色键": ["MiniMax 音色 id", 语速]`。
3. 台词**一句一件事，口语，8–26 字**（模板里也有 6 字的短句，短句更有力，只要念得顺），
   念出来 2.5–4.5 秒；两条 cue 之间靠 `gap` 留 0.5–0.7 秒气口。
4. `python3 gen_voice.py` → `voice/<id>.mp3` + `voice/dur.json` + **重写 `src/timings.js`**。
   已有 mp3 不会重录（改完台词要加 `--force`，或先删掉对应的 mp3）。
   MiniMax key 在 `~/.config/vertical-explainer/minimax.json`，端点与失败重试逻辑脚本里已经写好。
5. `python3 -c "import json;d=json.load(open('voice/dur.json'));print(sum(d.values()))"` 看总时长；
   落在 55–72 秒之间最舒服（成片 90–110 秒）。太短就加两句，太长就删。

写台词时记住这是**成语故事的旁白调**：短句、白描、少形容词。旁白推进，角色只说不超过两句的话。

## 3. 分镜与文字

`src/story.js` 里三样东西：

- `SCENES`：每个镜头吃哪几条 cue（`lines`），前面留多少气（`lead`）、后面留多少尾（`tail`）、
  两句之间的间隔（`gap`），以及是否用纸质转场（`wipe: true`，全片 2 处足够）。
  **`id` 必须是 S1…S14**：`film.js` 里每个 id 对应一段舞台调度。想做 12 个镜头，不是删两个 id，
  而是让多出来的镜头 `alias: 'S8'` 借用别人已经写好的调度（或者干脆保持 14 个）。
- `TEXT`：每句 cue 对应一条屏幕字幕，**6–13 字（含标点）**，不要把整句念白抄上去。
- `FILM`：`title` 牌匾标题（4 字）、`kicker` 小字（就是「成语故事」，不要加空格）、`seal` 印章上那一个字、
  `quote` 出处、`lines` 结束卡上的两句（第一句是成语本义/事实，第二句是道理或警示）。

`src/film.js` 的 `timeline` 会自动把这些算成秒数并导出 cue 表，不要手写时间。

## 4. 画角色：卡纸木偶的规矩

完整配方在 `references/art.md`，先看它再动手。四条最容易翻车的：

- **每张卡自带完整印刷**：底色渐变 + 纸纤维 + 印刷小斑点 + 右下暗部，再压一条奶油切边和一重心纸厚描边。
  直接用 `P.card(g, path, {box, c1, c2})`，不要让部件是纯色块。
- **脚是独立的卡**：身体里不要烘死脚掌（烘死了就没法迈步）。`foot()` 画两只奶油脚爪，
  用步相 `dx = sin(phase) * A`、抬脚 `lift = -max(0, sin) * 抬升量`。
- **部件用 `part()` + `drawPart()`**：`part` 把一张卡烘成贴图（局部坐标 = 设计坐标），
  `drawPart` 以设计坐标里的枢轴旋转贴上去，这样头/尾巴/耳朵摆多少角度都不会错位。
- **角色大小按屏幕高度定**：正面角色屏幕高 ≈ 860 × s × 镜头 z（老虎）、660 × s × z（狐狸）。
  近景 620–740 px、中景 420–520、全景 250–350。超过就会被画框切头。

## 5. 世界与镜头

`src/stage.js` 生成五层贴图（天空/远山/树排/地面/前景），`drawLayer` 按视差深度和预烘焙模糊把它们画出来：
远景 blur 1.5–2.5，前景 blur 7–9。**任何时刻都不该看见地平线**：让山脊、树排、地面互相压住。

镜头语法见 `references/camera.md`，按参考片的规律来：

- 一个镜头只做一件事：慢推、慢拉、或一次长横移。推拉幅度 1.05–1.25 倍，绝不抖。
- 长镜头里画面几乎静止，让台词和角色动作成为主体；**快切靠剪辑，不靠运镜**。
- 三个镜头一组：近景对峙、中景叙事、全景收束。全片 2 处撕边纸张抽离转场足够。
- 角色永远在画面中间 60% 内：`屏幕 x = W/2 + z*(世界 x - 镜头 x)`，摆位前先算一遍。

## 6. 渲染与验收

```bash
node capture.mjs index.html --times 3,20,46,70,92 --out qa/check   # 抽 5 帧看构图
node make_cues.mjs                                                 # 时间轴 → voice/cues.json
python3 build_audio.py                                             # 22 句配音 + 低频床 → out/voice_track.wav
node capture.mjs index.html --frames 0:<TOTAL>:24 --out out/frames  # 2480 帧左右，约 3 分钟
bash <skill>/scripts/encode.sh .                                  # → out/film.mp4
```

每改一次画面就抽帧看，别攒着。**必须过的检查**（`references/checklist.md`）：

- [ ] 牌匾、字幕、语录都在安全区内，中文没被字体吃掉（`g.font` 与 `g.fillText` 千万分行写）
- [ ] 印章没有压到标题的最后一个字（`film.js` 里 `cx + 296`）
- [ ] 每只角色都完整在画框里（近景最容易被切），脚踩在地上、有接地影
- [ ] 走路时两只脚在动、身体有起伏，落步有纸屑尘
- [ ] 前景灌木从不挡在角色前面（只放在画面左右两侧与最底部）
- [ ] 全片没有一帧透出纯色底（结束卡、牌匾都要铺满）
- [ ] 配音与字幕对得上：任意抽 3 个 cue 的时刻，画面里的人正在说那句话

## 7. 交付

1. 成片拷到项目上一级并用成语命名：`<成语>.mp4`；抽牌匾帧做 `封面.png`。
2. 调用 `publish_result` 登记成果：`skill` 填 `idiom-papercraft-film`，`title` 用 `<成语> · 纸艺动画`，`files` 传成片和封面，`style` 填 `纸艺剪纸`。
3. 用 `answer-me-with-html` 渲一页（讲了什么、怎么做的、交付在哪），回复末尾附链接。
4. 报告里只写验证过的：帧数、时长、文件大小、抽检了哪几帧、哪些没验。

## 参考文件

| 想知道 | 读 |
| --- | --- |
| 14 镜骨架、台词与字幕的写法、不同成语怎么改结构 | `references/story.md` |
| 角色怎么画：头/眼/耳/尾/脚、道具、小动物、尺寸公式 | `references/art.md` |
| 纸张材质：纤维、斑点、切边、纸厚、投影、合成调色 | `references/material.md` |
| 镜头语法、转场、镜头长度、参考片的量化规律 | `references/camera.md` |
| 出声、时间轴、渲染、编码的完整命令 | `references/pipeline.md` |
| 验收清单（含每条检查抓到过的真实 bug） | `references/checklist.md` |
| 踩过的坑：卡纸 API、坐标、ffmpeg、工具链 | `references/pitfalls.md` |
| 已经交付的那支片子长什么样、工程在哪 | `references/example.md` |
