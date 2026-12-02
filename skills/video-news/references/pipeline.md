# 出片流水线（caption-news）

这是把 `film.json` 变成 mp4 的全部细节。风格本身由 `lemo-opuscar/styles/caption-news/STYLE.md` 定义，这里只记本项目跑通过的实现。

## 目录

```
<slug>/
├── film.json          文案 + 字幕 + 画面参数（唯一的内容源）
├── index.html         页面壳（字体 @font-face）
├── main.js            Canvas 渲染器（数据驱动，不需要改）
├── build.sh           一条命令构建
├── audio/
│   ├── mix.py         配乐 + 拟音 + 人声
│   ├── vo/*.mp3       每章旁白
│   ├── vo/sub/*.json  MiniMax 句级时间戳
│   └── vo/dur.json    每章时长
├── fonts/             Noto Sans SC 子集 + Inter Tight
├── timeline.json      build_timeline.py 生成（画面和声音共用的时钟）
└── out/               中间产物
```

## 命令顺序

```sh
SKILL="{SKILL_DIR}"
python3 "$SKILL/scripts/new_project.py" <slug>/
cd <slug>
# 写 film.json
sh "$SKILL/scripts/fonts.sh"        # 首次 17 MB 字体下载，之后走 ~/.cache/video-news
sh build.sh
```

`build.sh` 内部：`tts.py → build_timeline.py → readcheck → mix.py → video.mjs --fps 24 → mux.sh 24 1 → srt.py`。

单步调试：

```sh
python3 "$SKILL/scripts/tts.py"            # 只补没生成的段落；可传章节 id
python3 "$SKILL/scripts/build_timeline.py" # 改字幕/画面后重跑
node ~/lemo-opuscar/core/render/still.mjs "$PWD" 110 --out stills   # 看一帧
```

## 时间轴怎么来的

1. 每章的旁白整段合成，MiniMax 返回句子级 `time_begin/time_end` 和字符偏移。
2. `build_timeline.py` 把该章的字幕行按字符数摊到这一段文字上，再用句子块插值 → 每条字幕的 `t0`。
3. 章的 `a/b` 由 `vo` 起点和 `dur.json` 决定；章与章之间留 `gap`（默认 0.5 s）。
4. 画面里所有“揭示”动作按 `ch.a + k` 或字幕时间推进，因此换文案后仍然对齐。

## 画面类型与参数

`visual.kind` 决定画法，其余字段直接读进 `timeline.json` 的章对象。

| kind | 参数 |
|---|---|
| `card` | `title`、`kicker`、`rows[]`（`{k:"num",label,v,unit}` 或 `{k:"kv",label,value,unit}`）、`tag` |
| `bars` | `title`、`kicker`、`bars:[[label,value,hot]]`、`unit`、`max` |
| `delta` | `title`、`kicker`、`v1`、`v2`、`sub` |
| `doc` | `title`、`kicker`、`lines[]`、`nums:[[number,unit,label]]` |
| `split` | `title`、`kicker`、`left`/`right`（`{lab,v,unit,col:"honey"|"loss"}`）、`note` |
| `grid` | `title`、`kicker`、`panels:[[zh,en]]` |
| `cost` | `title`、`kicker`、`rows:[[label,isCheapest]]`、`note` |
| `quote` | `title`、`kicker`、`quote`、`by`、`sub` |
| `quick` | `title`、`kicker`、`rows:[string]` |
| `verdict` | `lines:[第一行, 第二行]`（第二行蜂蜜色） |

标题 ≤6 个汉字；`num` 行的数字是画面主角，不要超过 3 个。

## 坑（都踩过）

- **字幕超时就拆行**：一行 14 字以内大概 3 s；TTS 读得快时字幕会 1.6 s 就切，读不完。合并或重切，不要拉长到压住下一句。
- **字幕与卡片撞车**：字幕基线 946、高 86 px，所以卡片内容别低于 y≈850；`card` 的行距是 150。
- **数字和单位分开量**：`num()` 返回宽度，单位用返回值定位，别用 `measureText` 估，字体权重不同会错位。
- **长章节要重构图**：超过 ~15 s 的一章，`main.js` 在第 5、第 9 条字幕处换构图（±3 % 推拉 + 微移 + 1 帧闪光），否则画面会“定住”。
- **文档镜头的高亮要按行测宽**：`doc` 的 `lines` 用 `tw(line)` 算高亮宽度，写死宽度会盖出纸外。
- **字体**：Noto Sans SC 完整变量字体 17 MB，每个 headless 浏览器都要解析一次 → 必须子集化（`fonts.sh`）。
- **混音**：配乐音量大一点就会盖住人声；`mix.py` 已经做了 8 dB 衰减 + 1.2–5 kHz 挖空 + duck，改配器后重新听一遍。
- **渲染时间**：4.5 分钟片子 6649 帧、4 workers 约 1 分钟；改一次画面重渲很便宜，不要省这一步。

## 交付前检查

```sh
node ~/lemo-opuscar/core/render/readcheck.mjs "$PWD" --step 0.1   # 字幕停留
ffmpeg -v error -i <slug>.mp4 -vf blackdetect=d=0.05:pix_th=0.02 -an -f null -
ffmpeg -hide_banner -nostats -i <slug>.mp4 -af ebur128 -f null - | tail -5
node ~/lemo-opuscar/core/render/still.mjs "$PWD" --range 0:277:12 --prefix s_ --out stills
~/.venv/bin/python ~/lemo-opuscar/core/render/sheet.py contact.jpg stills/s_*.jpg --cols 4 --w 480
```

看 contact sheet 时只问四件事：构图是否撞字幕、数字是否读得出、镜头是否长时间空着、章节顺序是否和旁白一致。

## 不做什么

- 不下载第三方影像、不用生成图片；画面一律代码画。
- 不把接口地址、UA、actor、时间戳写进成片。
- 不在片尾放库的署名（`LemoLab` 之类）；片尾只放数据来源、旁白引擎、字体授权。
