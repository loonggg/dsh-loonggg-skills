---
name: narrated-popup-book
description: From a single topic (the story is written for you) or a ready script, build a narrated 3D paper pop-up storybook and its mp4 — a papercraft world bound as a real book (printed pages, leaves that turn about the gutter, pop-ups that rise from each spread, a slow camera move on every page), read aloud by a MiniMax voice that turns the page once the page has been read, with a title card, an end card and soft page sounds, exported as a film. Use this skill whenever someone asks for a 立体书 / 立体绘本 / 纸艺动画 / 绘本动画视频 / pop-up book / 翻页绘本视频 / 儿童故事视频 / 睡前故事视频 / 有配音会自动翻页的故事, gives just a theme ("做一本关于分享的立体书", "小蝌蚪找妈妈") or a finished script and wants it turned into a video for children, or mentions reading a picture book aloud with page turns — even when they never say "pop-up", "papercraft" or "3D". Needs the papercraft skill's renderer and paper kit (bundled in the scaffold); narration needs a MiniMax API key, the export needs ffmpeg and Playwright.
---

# 立体书 + 旁白 + 成片

一本真正的纸艺立体书：papercraft 的 3D 渲染把每一跨做成"印好的书页 + 立起来的纸零件"，书页绕书脊翻动；每一跨有一段旁白，读完自动翻页；最后导出成 mp4。读者是 3–6 岁的孩子，所以画面要满、要一眼看懂，文字要短、要能听，故事要一口气讲得下去、不跳。

输入只有两种——**一个主题**，或**一段文案**。两种都一路做到成片，中途不停下来等确认。

`assets/wukong-book/` 是一本做完并验证过的样书（《孙悟空拜师学艺》，13 跨，带旁白和字幕卡）。它分两层：**引擎**（book.js、scene.js、index.html、text.js、harness.js、lib/、vendor/、narrate.mjs、export_video.py）原样复用；**世界**（story.js、palette.js、art.js、figures.js、spreads.js）按新故事重写。样书里的世界文件是"怎么写"的范例，不是零件目录：读它的做法，写你自己的零件。它的故事压缩在 13 跨里，是为了模板小巧；新书的页数和连贯性按第 1 节来，不照它的节奏。

## 1. 两种入口，一条流水线

**只给主题** → 你来写脚本（`references/story.md` 的"从主题到故事"）。读者看过第一本之后提的头一条就是这里："页与页之间的剧情还是感觉有点跳跃……你会跳很多剧情，导致很割裂，剧情脚本还是更丰富一些更好，哪怕制作的页数很多也没事。"所以要求是这样三条：

- **连着讲，不许跳**：先把整个故事一口气从头讲到尾，再按"一个动作一幅画"拆成页；两页之间不许藏着一件没画出来的事——换地方、过一夜、来新人、拿主意、出结果，各是一页。一般 20–30 跨，故事复杂就更多，不设上限。
- **丰富**：地方、角色、道具各 3–5 个，道具先出现再使用；出现过的人和东西要再回来（孩子靠"认出"跟上故事）；"三"是孩子跟得住的数字。
- **3–6 岁听得懂**（听得懂的词、短句、重复的句式、拟声词，不靠解释）。

写进 `story.md`，然后直接往下做——用户要的是做完的书，脚本会出现在报告里。

**给了文案** → 不改写，只拆分（`references/story.md` 的"把文案拆成分镜"）：一页一个画面一个动作，长句按逗号断行，超长的句子跨两页，每页配画面笔记；页数由文案决定，不设上限。只有朗读需要的断句、标点可以动；其余一字不改，动了要在报告里说明。

两条路从 `story.js` 开始完全一样。

## 2. 一路做到底

"直接制作"的意思是：交给他一本做完的书和一条成片。一个几个小时的流程，每停一次就是一次来回，所以：脚本不等确认，音色用默认（样本顺手生成，他想换再说，1 分钟重录），成片直接导出，导出放后台。只有三种情况才停下来问：MiniMax 的 key 没有（本机在 `~/.zshenv`，见 `references/narration.md`）；文案有会影响画面的歧义（人名、结局）；文案不是给孩子的（真正的危险、死亡、复杂的梗）——这时说明你怎么淡化处理，再继续。

最后给一份如实的报告：脚本在哪、用的音色、怎么打开网页、验证了什么、哪些没做或不完美。

## 3. 流程：每一步都带验证

1. **脚本** → `story.md`（给人读）+ `story.js`（书读的数据：`STORY = [{ key, n, title, mood, lines }]`）。验证：每跨 2–5 行、每行 ≤ 17 个全角字符、每跨 ≤ 85 字；每跨最后一句勾着下一页。然后 `scripts/check_story.py 项目目录` 把每一页的头尾打出来**连读一遍**：读到"怎么就到这里了"，中间就缺一页，补上再做（这会儿补一页只是一段文字，画做出来再补就要重做一跨）。
2. **scaffold**：`cp -R <本 skill>/assets/wukong-book <项目目录>`。先别改任何东西：`scripts/check_page.py <项目目录> /tmp/frame.png "" 3.2` 看样书能开、无报错——这一步证明环境是通的，之后再出问题就不是环境的事。看通了就删掉复制来的 `audio/`：那是样书的旁白，按页码播放，留着会在新书的页上读旧故事。
3. **纸张规格 + 调色**：在 `scene.js` 顶部的 PAPER SPEC 注释里按 papercraft §3 填一遍；`palette.js` 从故事的题材推颜色（桃花山是桃粉 + 苔绿 + 水青，海底、雪国、城市都要换），别沿用样书的。
4. **零件与版式**（最花时间的一步）：`art.js` 写场景零件，`figures.js` 写人物，`spreads.js` 写每一跨站什么、页面印什么（`references/book-engine.md`）。一跨一跨来：写完一跨立刻 `check_page.py <项目目录> /tmp/frame.png "page=N&still" 3.2` 看帧，有问题当场改，不要攒到最后。
5. **全书评审**：每跨一张 1920×1080（`still`，`scripts/shoot_all.py` 一次拍完并拼成联络表）、翻页的中间态、`measure.py`；按 papercraft §8 的清单过一遍；评审最多 3 轮（papercraft 的规矩，用完就停，剩下的如实写进报告）。
6. **旁白**：`node narrate.mjs`（`references/narration.md`），只读每页的正文，不读标题（读者提过：先读标题打断了故事）。顺手 `--sample` 出几个音色放在 `audio/samples/` 供用户以后换。没有 key 时用 `--placeholder`（macOS `say`）先把播放、自动翻页、导出全部跑通，key 到了只需重录、重导出。录完 `scripts/verify_narration.py` 转写核对。
7. **导出**：`/usr/bin/python3 export_video.py`（`references/export.md`）。先 `--until 2` 试两跨（约 1 分钟），确认音画对位、字幕卡和纸声都在，再出全片（5 分钟的片约 10 分钟，放后台跑）。全片先出到 `/tmp`（远景清楚以后母片约 1.1 GB），再用一条 `ffmpeg` 转成交付片（CRF 22，约 600 MB，约 2 分钟，见 `references/export.md`）——用户在意成片的大小。
8. **交付**：报告 + 网页地址（起好服务）。

## 4. 引擎与世界：哪些文件动、哪些不动

| 文件 | 角色 | 新故事时 |
|---|---|---|
| `book.js` | 物理书：页码块、绕书脊翻页、每页零件的平叠与起落编排、文字面板 | 不动 |
| `scene.js` | harness 配置、光线 mood、生活体（life）、旁白与自动翻页、镜头与字幕卡、UI | 改 PAPER SPEC、MOODS、LIFE 的种类；旁白、镜头（含 `farGain: 0`）、字幕卡那几段不动 |
| `index.html` | 页面、纸标签 UI、字幕卡 | 基本不动 |
| `text.js` | 文字块渲染 | 不动 |
| `harness.js` `lib/` `vendor/` | papercraft 的渲染器与纸艺 kit（v0.6.0） | 不动；papercraft 升级了就从它的 template 重新复制 |
| `narrate.mjs` `export_video.py` | 旁白合成（文字改了会自动重录那几页）、成片导出 | 不动 |
| `story.js` `story.md` | 脚本 | 重写 |
| `palette.js` | 颜色 | 重写 |
| `art.js` | 场景零件：山、海平线、树、水、石头、建筑、道具 | 通用零件可留（hill、horizonStrip、mountain、skyThing、bush、grass、flowers、rock、wave、lantern、jar、steps、bird）；故事特有的重写。新写的宽背景（楼群、城墙、森林）照 `mountain` 的做法：40 px、`sharedCard` 只印一次 |
| `figures.js` | 人物：纸偶骨架 `doll()` + 各角色 | 骨架留，角色重写（wukong 是范例） |
| `spreads.js` | 每一跨的布局与页面印刷 | 重写（13 个 builder 是范例） |

为什么这样分：引擎里写死了书页尺寸、翻页时间、平叠规则、旁白时序，这些和故事无关；世界文件里只有"这一跨站了什么、印了什么"。两者分开，新故事只需要关心后者，也不会因为改错引擎把翻页弄坏。

## 5. 让它像一部动画

纸只会绕折痕转（papercraft 法则 10），所以"动画感"不来自镜头内的角色动画，而来自节奏、镜头和声音。引擎里已经有四样，都是自动的：

- **页多而短**：20–30 跨，每跨 2–4 行（≤ 60 字，旁白 10–15 秒），大约每 15 秒翻一次页。节奏是翻页的频率换来的。同一地点可以连用几跨、换一个姿势，读起来就像一个动作的几个镜头——过渡页正好这样做，几乎不增加布景。
- **每跨一个镜头**（`scene.js` 的 `shot()`）：旁白期间相机缓慢推近、右摇或微微拉远，按跨轮换；翻页折平时柔和归位。走的是 harness 时钟，网页和成片一个样。
- **片头片尾**：书名的字幕卡盖在开场上，最后一页读完出现"完"（网页里带"再读一遍"）。
- **纸声**：每次翻页折起时一声很轻的纸声，由导出脚本铺在轨道上。

原有的生活体（花瓣、鸟、雾、萤火虫）和树的摇摆继续负责"画面是活的"。不要用缩放、淡入、补间去伪造动作——那是 papercraft 的禁项。

## 6. 写版式时心里要有的数（细节在 `references/book-engine.md`）

- **坐标**：书脊在 x = 0，近边在 z = 9，1 单位 = 1 cm；书页 25 × 25。左页近处 d 1–10.6 是文字面板；弹起零件从 d 8（右页）/ d 10.4（左页）站到 d 23.5；高背景（山、海平线、洞墙）贴远边 d 23.2、`fold: 'front'`、最高 12（镜头推近后画框顶会压低一点，12 仍然是上限）。
- **平叠**：往后折的零件合上时平躺在书页上，脚印是 x 方向宽 w、深度方向从 d 到 d + h。脚印压到更远的零件上，折痕就自动抬一层，所以脚印不能伸出书页（d + h ≤ 25），前后的山要像套娃一样一层层让开（`hills()` 的做法）。
- **起落**：最近的后折零件先起后落，最远的先落后起；往前折的背景最先起、最后落。顺序引擎管。脚印压到别的零件上时引擎会自动把折痕抬高一层，这没问题；要避免的是把一个高零件整个塞进另一个零件的脚印里——抬得太高，它立起来时会穿过前面的东西。
- **页面印刷**必须写在模块级的 `PRINTS[STORY[n].key] = { L, R }` 里，不能在 builder 运行时赋值。一张书页是在它第一次被做出来时印刷的，可能早于那一跨的布局运行——写在 builder 里，翻过去就是一张白页。
- **相机**：俯角 50°、fov 26、书占画面宽约 78%；人物放大 1.2–1.3 倍，约占画高 8%，脸要朝镜头。从上面看，低头、跪姿会变成一团，让头抬起来。
- **天空物**（太阳、月亮、云）贴在背景山上（`skyOn` + `attach`），不要用杆子立在地上，否则像棒棒糖。
- **清晰度**：读者不接受任何地方发虚，远景也不例外。镜头只虚化镜头跟前的书沿（`lens.farGain: 0`：比主角更远的远山、海平线、天空物和主角一样清楚）；背景卡按 40 px/单位印（`base(paper, seed, 40)`）。样书第一版把远山印成 24 px、又让镜头虚化它，读者第一眼就说"上半部分发虚"。宽背景（山、海平线、洞墙）用 `sharedCard` 只印一次，几跨共用。

## 7. 旁白与自动翻页的时序

旁白读的是每页的正文——`narrate.mjs` 的 `spoken()` 把几行连成一段，"——"换成停顿；标题只印在文字面板上，不读。

`scene.js` 里四个常量决定节奏：`VOICE_INTRO` 3.2 s（打开书、零件立起之后开始读第一跨；字幕卡在这之前退场）、`VOICE_DELAY` 1.2 s（翻到新一跨、立稳之后）、`VOICE_PAUSE` 0.8 s（读完到翻页）、`VOICE_HOLD` 4 s（最后一页读完，"完"出现，到成片结束）。网页里由 `<audio>` 的 `ended` 触发翻页；录制成片时同一套逻辑改走 harness 的固定时钟（`?capture`），页面把每段旁白的开始和每次翻页的时刻记在 `window.__book.voice.log`，导出脚本据此铺旁白和纸声。改这四个常量，网页和成片一起变。`?still` 关掉镜头运动和字幕卡（评审截图用）。

一段旁白读完到翻页立稳的这段时间里，后台不再印刷别的跨（`scene.js` 的 `quietUntil`）。原因在 harness 的时钟：每帧最多走 50 ms，主线程被一次半秒的印刷卡住，页面的钟就慢半秒，按它排的翻页在真实时间里会迟到几秒。新零件印得慢时看 `__papercraft.printStats()`（按调用处报印刷耗时），把贵的宽背景交给 `sharedCard`。

浏览器不允许没有点击就出声，所以页面的首次点击（"点一下，听故事"标签）才解锁声音；`?mute` 完全不出声；右上角"旁白：开/关"随时切换。

## 8. 出问题时

`references/pitfalls.md` 是做样书时踩过的坑（一行一个：现象 → 原因 → 解法），先查它。快速脚本都在 `scripts/`，都用 `/usr/bin/python3` 跑（只有 `verify_narration.py` 用 `~/.f5-venv/bin/python`，Whisper 在那个环境里）：

- `check_story.py 项目目录`：脚本的尺寸和连读链——每一页一行（第一句 ‖ 最后一句），◆ 是尺寸不对，▲ 是可能缺了一页的地方（文案模式加 `--script`）。
- `check_page.py 项目目录 /tmp/frame.png "page=3" 3.2`：起服务、加载、报页面错误、截图。papercraft 自带的 capture.py 遇到页面报错会等 5 分钟，先用这个。
- `check_turns.py 项目目录 /tmp/turns 1 2 "1.6,3,6"`：从第 1 跨翻到第 2 跨，三个时刻的帧拼成一条；两个方向都看，确认翻过去的页面有印刷、近处不是一片米色。
- `shoot_all.py 项目目录 /tmp/stills "0-49" "" 1920x1080`：一个浏览器走完全书，每跨立稳后截一张（文件名是 0 起的跨序号，比页面上印的页码小 1），再拼成 2×2 的联络表 `/tmp/stills/sheet_01-04.png …`。它在翻页后让时钟走 6.5 秒才截：3.05 秒后零件才开始起立，截早了远处的零件还平躺着，看着像人物躺倒、一大片米灰色的纸盖住画面（《偷吃人参果》第一轮评审大半的"问题"都是这个）。
- `verify_narration.py 项目目录`：用本机 Whisper 把每段旁白转写回来和原文比对（只差同音字算通过）。
- `check_voice_clock.py 项目目录 60`：网页里开着旁白读一分钟，报每跨"读完到翻页"隔了几秒（应在 0.8 秒上下，标 LATE 的就是被印刷卡住的）。

**读者说哪里"发虚 / 模糊"**（通常会发一张画了红框的截图）：

1. 把截图按原尺寸读，裁出他框的那一块，再从页面截同一块来比——先弄清那块画面是哪张卡（远景多半是贴远边的背景或天空物）。
2. 先查那张卡自己的印刷比例（`art.js` 里它的 `base(paper, seed, px)`）。远景发虚多半是印得粗，不是镜头的事；镜头只排第二（`farGain` 是不是 0）。
3. 只改他指的那一处，其余保持他验收过的样子。关掉整个镜头（`maxBlur: 0`、`chroma: 0`）、去掉雾、提高印刷比例（`?res=`）都不会让远景变清楚，只会让成片变大、网页变慢——这些"顺手改的"要撤回。
4. 改完用同一块裁图对比给他看；成片比上一版大得多时按 `references/export.md` 再转一份。

## 9. 交付前过一遍

- [ ] 故事：`check_story.py` 没有 ◆；连读链读过，两页之间没有藏着的事（换地方、过一夜、来新人、拿主意都有自己的一页）；20–30 跨，或故事需要的更多
- [ ] 每跨一张 1920×1080（`still`）看过；翻页两个方向看过；`check_page.py` 无 page error；`check_layout.py` 无 warning
- [ ] 文字面板：标题在远端、行不溢出、没被镜头虚化；推近、摇镜时场景没有出框
- [ ] 远景清楚：远山的山脊、海平线、天空物的边按 100 % 裁一块看，纸纹和笔触和主角一样清楚（样书第一版就是这里发虚）；镜头的书沿可以柔，别处不行
- [ ] 翻页准时：网页里每段旁白读完 0.8 秒上下开始翻页（`check_voice_clock.py` 没有标 LATE 的）
- [ ] 旁白：`verify_narration.py` 通过；抽听一段——直接读正文，没有先读标题；`audio/manifest.json` 的 `kind` 是 `minimax`（不是 `placeholder`）
- [ ] 成片：`ffprobe` 时长对；语音起点和 `voice.log` 一致；片头有书名、片尾有"完"；翻页处有一声纸声；画面里没有按钮；交付的是转码后的那份（5 分钟约 600 MB，不是 1 GB 多的母片）
- [ ] 报告写清：脚本、音色、怎么打开（http 命令）、快捷键、验证了什么、没做什么；没有 commit（除非用户要求）
