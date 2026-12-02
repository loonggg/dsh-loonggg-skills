# 出片流水线（详细版）

`SKILL.md` 是流程，这里是每一档的细节和验收口径。

## 目录

```
<name>/
├── film.json          唯一内容源：文案、世界、锚点、音乐、静音点
├── timeline.json      build_timeline.py 生成：章节时间、字幕、锚点
├── index.html         页面壳（字体 @font-face）
├── main.js            渲染器：相机、字幕、标签、转场、镜头
├── chars.js           你的角色
├── worlds.js          一个世界一个函数 + 前景层 front() + 转场 ring()
├── toon.js / parts.js 引擎（勿改）
├── audio/
│   ├── mix.py         混音与配乐（改 MUSIC / SFX / 静音点）
│   ├── vo/<id>.mp3    MiniMax 旁白
│   ├── vo/sub/<id>.json 句级时间戳
│   └── vo/dur.json    每章时长
├── fonts/
├── out/               中间产物
└── build.sh
```

## 命令顺序

```sh
python3 <SKILL>/scripts/new_project.py <name>/ --lib <LIB>
cd <name>
sh <SKILL>/scripts/fonts.sh            # 首次下载 Noto 变量字体，之后只做子集
# 写 film.json → 写 chars.js / worlds.js / main.js 的镜头
python3 <SKILL>/scripts/tts.py .       # 只补没生成的段落；可传章节 id
python3 <SKILL>/scripts/build_timeline.py .
sh build.sh
```

调试单帧：

```sh
cd <LIB> && node core/render/still.mjs "<项目绝对路径>" 12.5 40 2>&1 | tail -3
```

## film.json 字段

| 字段 | 作用 |
|---|---|
| `voice` | MiniMax 模型与音色。默认 `speech-02-hd` / `male-qn-jingying` / `speed 0.95`（约 5.4 字/秒） |
| `gap` / `lead` / `tail` | 章间静音、片头留白、片尾留白 |
| `caption_chars` | 每条字幕的字数上限，默认 21 |
| `silences` | `[{ch, at, lead, tail}]`：冷场（配乐拟音全静，只留底噪） |
| `music` | 每个世界一套 bed：`root`（MIDI 根音）、`beat`（拍长）、`chords`（两组和弦音程） |
| `chapters[].text` | **原文，一字不改** |
| `chapters[].tts` | 可选：只在数字/缩写读错时写等价读法，字幕仍用 `text` |
| `chapters[].world` | 画面世界，对应 `worlds.js` 的函数与 `music` 的键 |
| `chapters[].kind` | `title` / `header` / `chapter` |
| `chapters[].anchors` | 画面落点：`{名字: 原文片段}`，必须能在该章 `text` 里找到 |

## 拆章与拆镜

- **一章 = 一个自然段**。一段 120 字约 22 秒，正好 2–4 个镜头。
- 小标题（"第一组数据……"）单独一章，`kind: header`，用来开虫洞/换世界，3–5 秒。
- 一个镜头一件事。每 6–10 秒切一次；同一个景别不要连用两个。
- 至少四种运镜（推、拉、横移、纵摇、跟移、升降），一个签名镜头，一个回环的结尾。
- 每个荒诞画面后面给一个反应特写，笑点长在脸上。
- 底部约 170 px 是字幕带：脸、数字牌都别压进去。

## 镜头写法

```js
SH.shelf = (t) => {
  const st = C['03'].t0;
  cam(960, 560, lerp(1.0, 1.06, seg(t, st, A('03', 'reverse'))));
  Wd.shelf(t, { rise: ss(seg(t, st, A('03', 'peak'))) });
  CAST.k(t, { x: 720, look: [.1, 0] });
  CAST.m(t, { x: 960, nerv: .7, mouth: { o: .2 * ss(seg(t, A('03','replace'), A('03','replace')+.4)) } });
  plate(1240, 420, '75%', seg(t, A('03','n75') - .05, A('03','n75') + .35));
};
```

要点：

- 时间全部来自 `A(ch, name)` 或 `C[ch].t0/t1`，**不写绝对秒数**。
- 参数用 `seg/ss/back` 包一层做缓动，不要用 `if` 切姿势。
- 角色按 12 fps 步进（`q(t)`），相机与特效走 24 fps。

## 自检

1. 抽帧：`still.mjs <proj> --range 2:<DUR>:8`，拼成联系表看构图与空帧。
2. 动作条：关键动作每 0.2 秒一格，看手、道具、落点。
3. 字幕：`build_timeline.py` 已保证不重叠、切镜前清屏；抽一两帧确认。
4. 声音：`sh build.sh` 打印的 LUFS 应在 −14 左右；静音点真的只剩底噪。
   10 秒以内的短片 loudnorm 可能差 1–2 LU（积分窗太短），以成片实测为准，不必反复重混。
5. 无黑帧：`ffmpeg -i <mp4> -vf blackdetect=d=0.2:pix_th=0.06 -an -f null -`。
6. 交付前对照风格文件的 pitfalls 一节逐条过一遍。

## 交付

`<name>.mp4`、`poster.jpg`（第一帧有字的画面）、`<name>.srt`、`TREATMENT.md`、`CREDITS`、`FACTS.md`（讲事实时）、`build.sh`。
告诉用户：项目在哪、片子在哪个文件、`CREDITS` 列了哪些第三方素材、素材责任在用户。
