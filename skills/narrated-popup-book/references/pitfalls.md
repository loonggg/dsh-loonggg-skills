# 踩过的坑：现象 → 原因 → 解法

做样书《孙悟空拜师学艺》和第一本新书《三毛流浪记》时真实遇到过的问题。先在这里找，再去找 papercraft 的文档。

## 故事

| 现象 | 原因 | 解法 |
|---|---|---|
| 读者说"页与页之间跳跃、割裂，跳了很多剧情"（《三毛》19 跨） | 脚本是照"节拍清单"写的：一页一件新事，页数压在 16–20；两页之间的事（走回去、睡一夜、谁跑来了、他怎么想的）被一句话带过或根本没写 | 先一口气讲完整个故事，再拆成页；两页之间不许藏着没画出来的事——换地方、过一夜、来新人、拿主意、出结果各成一页；20–30 跨起，不设上限。`check_story.py` 打出连读链和 ▲，画做出来之前先把缺的页补上 |
| 旁白每翻一页先读标题 | `spoken()` 把标题拼在正文前面 | 只读正文（模板已改），标题只印在页面上 |

## 加载与环境

| 现象 | 原因 | 解法 |
|---|---|---|
| 页面一直 NOT READY，capture.py 卡 5 分钟 | 页面有 page error，papercraft 的 capture.py 不报错只等 | 用 `scripts/check_page.py`，1 秒内打印 page error 和第一帧 |
| `TypeError: Cannot read properties of undefined (reading 'replace')` | 调色板少了某个颜色名（如 `C.sky`） | 在 `palette.js` 补上 |
| `papercraft harness: call H.setHero(...) before H.start()` | 第一跨没有叫 `hero` 的零件（主角还没出场） | scene.js 已用 stand-in：保持那段不动 |
| `Assignment to constant variable` | `layout()` 里给 `const CTX` 整体赋值 | `Object.assign(CTX, …)` |
| `layout()` 不产出任何零件 | helper 返回描述但不入列，builder 没有 `yield` | builder 是普通函数，往 `OUT` 推；`yield* OUT` |
| 用户说 localhost 打不开 | 验证用的是临时服务，测完就关了 | 交付时起一个常驻服务（`python3 -m http.server 8000 &`）并告诉用户命令 |
| 右下角按钮、页码、提示都看不见 | harness 把 canvas 追加在按钮之后，同级绘制压在上面 | UI 元素 `z-index: 2` |
| 成片里出现"听故事 / 旁白"按钮 | `body.voiced #listen { display: block }` 的优先级压过 `.capture … { display: none }` | `body.voiced.capture #voice, body.voiced.capture #listen { display: none; }` 放在它后面 |

## 版式与翻页

| 现象 | 原因 | 解法 |
|---|---|---|
| 翻过去是一张米色/白页，零件却正常立起 | 那张叶子第一次被做出来时印刷，早于它那一跨的布局运行；印刷函数写在 builder 里 | 印刷写在模块级 `PRINTS[STORY[n].key]`，导出 `pagePrint` |
| `pagePrint is not a function`，但源码"看起来对" | 两处把 `pagePrint` 写成了 `pagePaint`（只差一个字母，肉眼反复看不出来） | 函数改名 `paintFace`，和参数名拉开；**别给两个东西起只差一个字母的名字**；怀疑时用 `od -c` 看字节 |
| 翻页时高零件从矮零件中间穿出来 | 高零件的脚印落在矮零件的脚印里，折痕被抬高 | 挪 `d`、改 `fd0/fd1/fx0/fx1`，或让矮零件让位；`check_turns.py` 看中间态 |
| 远山合上时伸出书外 | 背景 `d + h > 25` | 贴远边的背景用 `fold: 'front'`，h ≤ 12 |
| 前后两排山合上时叠在一起 | 山的脚印重叠 | `hills()`：每座山比前一座远 h + 0.35 |
| 太阳、云像插在地上的棒棒糖 | 天空物做成立在杆子上的零件 | `skyOn` 登记后由 `attach` 粘到背景山上 |
| fromDrawing warning：零件画出框 / 断成几块 | 轮廓超出 `{w, h}` 盒子，或几个部分不相连 | 当场改盒子或把部件连上；`check_layout.py` 把 warning 归到零件 |
| 文字面板：标题跑到下面、行溢出页面 | 标题画在了面板近端 | 标题在面板远端，行从 `ty − title.h − 0.3` 往下排，字号 1.0、行距 1.32 |
| 文字被镜头虚化 | 焦点不在文字面板上 | `focus [10, 1.5, 2.0]`、`focusBand 0.34`、`ramp 0.3`；其余地方的虚化见下面"画面发虚、模糊"一节 |
| 夜景里主角看不见 | 没有近的光源 | 主角旁加一盏灯笼（`lanternP`），灯池 `lampPool` 扩到 8 盏；地面印一圈地毯提色 |
| 评审截图里远处的人物像躺着、背景是一大片米灰色的纸、有的零件"没做出来"（《偷吃人参果》第一轮评审大半问题都是它） | 翻页后 3.05 秒零件才开始起立，最远的 4.2 秒才起、5 秒立稳；截图取在翻页后 3.5 秒，它们还平躺着（往前折的背景平躺时露的是纸背） | 翻页后至少让时钟走 6.5 秒再截：`scripts/shoot_all.py`；`check_turns.py` 的最后一个时刻也要给到 6 秒以上 |

## 人物与零件

| 现象 | 原因 | 解法 |
|---|---|---|
| 主角头顶有根"天线" | 50° 俯角下，侧脸卡片从正脸卡片顶上露出来 | 头的侧片用斜顶（`wedgeHead`），顶压在视线以下 |
| 主角在哭（弧线朝下） | y 向上的画布里笑脸的弧方向反了 | `arc(…, 1.15π, 1.85π)` |
| harness：the hero's cards cut into each other | 腿重叠、扁担穿过头、袖子压衣 | 站姿的重叠要修（`hipX 0.24`、扁担放到衣后）；撑篙/跪姿的小重叠这个尺度看不见，看帧确认 |
| 跪着的主角变成一团红 | 低头太狠，俯视只看到背 | `kneel` 的 `neck.rotation.x` 0.2（抬头露脸） |
| 筋斗云姿势的主角头沉到页下 | 整体旋转后位置没抬 | `flip`：`body.position.y = 2.9`、`rotation.z = 2.2` |
| 一跨零件不够、画面空 | 只有主角和背景 | `nearField` + `SCATTER` 加近景（草、花、石头、浪），地面印刷加草叶和花的密印 |

## 镜头与字幕卡

| 现象 | 原因 | 解法 |
|---|---|---|
| 镜头推近后远山被画框切掉 | 推近太多，或背景高于 12 | 推近不超过 6 %（`shot()` 的 0.94）；背景 ≤ 12 |
| 摇镜时书沿出框 | 平移超过 2 单位 | `shot()` 里 ±2 以内 |
| 评审截图每帧都不一样，measure.py 没法比 | 镜头运动和字幕卡在动 | 评审截图加 `&still` |
| 字幕卡在成片里半透明、每次不一样 | 用了 CSS transition（走真实时间，固定时钟下不可控） | 透明度按时钟算（`cardsTick()`） |
| 成片里翻页没有纸声 | 翻页不是自动发生的（`?mute`、手动 `go()`），`voice.log` 里没有 `turnT` | 导出时让旁白开着 |
| 片尾"完"看不见时"再读一遍"也能被点到 | 卡片的 pointer-events 没跟着透明度走 | `card()` 同时设 opacity 和 pointerEvents |

## 画面发虚、模糊

读者不接受任何地方发虚。他说"上面 / 远处的房子有点虚"时，通常会发一张画了红框的截图。

| 现象 | 原因 | 解法 |
|---|---|---|
| 读者说"上半部分 / 远处发虚"，框的是远山、楼群、天空物 | 两个原因叠在一起：背景卡印得粗（样书的远山 24 px/单位、洞墙 26、太阳和云 32，别的零件 36–40）；镜头把比主角更远的地方都虚化了（`farGain` 默认 1）。印得粗原先被虚化盖着，看整帧时没发现 | 两处一起改：背景卡 `base(paper, seed, 40)`（`blurPx` 跟着换算），`lens` 加 `farGain: 0`。镜头跟前的书沿照旧是柔的，他没把它当问题 |
| "还是虚"，成片却大了一倍（757 MB → 1.3 GB） | 改错了地方：`maxBlur: 0`、`chroma: 0`、去掉雾、`?res=` 提高印刷比例——都是顺手一起改的，没有一张碰到背景卡的印刷比例。他要的是只改他指的那一处 | 回到他验收过的状态；按原尺寸看他框的那一块，弄清是哪张卡，只改那张卡的 px 和镜头的 `farGain`，其余不动 |
| 远景印清楚以后，旁白读完要等好几秒才翻页 | 40 px 的宽卡每印一张卡住主线程半秒；harness 的时钟每帧最多走 50 ms，卡多久页面就慢多久；别的跨还在后台建，印刷正好撞上翻页 | 宽背景用 `sharedCard` 只印一次（《三毛》的印刷总时长 30 s → 15 s）；`scene.js` 的 `quietUntil` 让旁白读完到翻页立稳之间不印刷。`scripts/check_voice_clock.py 项目目录` 量每跨"读完到翻页"的秒数，应在 1 秒上下 |
| 想用 `?res=1.5` 让网页更清楚 | 印刷量按面积涨：样书实测 `res` 2 时首次加载 7 s、后台建书时约 6 fps | 不动它。远景不清先查那张卡的 px |
| 看整帧觉得远景"还行"，读者一眼就说虚 | 整帧缩略图上看不出印刷比例的差别 | 评审时把远山、天空物裁出来按 100 % 看，和主角的局部放在一起比 |

## 旁白

| 现象 | 原因 | 解法 |
|---|---|---|
| 点了页面没声音 | 浏览器禁止未点击前出声；或 arm 绑在 `pointerdown` 上，按钮在同一次点击里被藏起来 | arm 绑 `click`；第一次点击后才播 |
| MiniMax 返回 `1004 login fail` / `2049 invalid api key` | 给的不是 key（19 位纯数字是 GroupId） | 要 `sk-api-…` 的接口密钥 |
| MiniMax 返回 `1004 token not match group` | 带了不匹配的 `?GroupId=` | 不要带 GroupId |
| 测试里 `audio.currentTime = …` 跳不动 | `python -m http.server` 不支持 Range 请求，音频不可拖动 | 书里只从头播，没问题；测试就等它真的播完 |
| 翻页时有一声很短的"噗" | 点击翻页按钮时先开了读又被停 | 在翻页/旁白标签上点击不立刻开读 |
| 旁白里某段读音可疑 | 多音字 | `verify_narration.py` 转写比对；在 `spoken()` 里给那个词注音或换措辞 |
| 网页实测到最后一页，"完"不出现、镜头不动 | 测试脚本为了读时钟调了 `window.__papercraft.step(0)`——它会停掉实时循环，时钟从此不动 | 网页模式只读 `__book.voice` 和 DOM，不要调 `step()` |
| 改了一行字，重录后还是旧读音 | 旧版脚本只要文件在就"kept"，`--force` 也一样 | 模板按文字指纹重录：改过的页自动重录，其余保留（`--force` 全部重来，`--force --only 3,9` 只重来这几跨） |
| 录到十几段后报 rate limit，重跑又从头录 | 账号每分钟约 12 次请求；旧版要整轮成功才写 manifest | 模板已限速（5.5 秒一次）、限流自动等 15 秒再试、每页写 manifest；一次命令录完整本，不要分批 |
| `verify_narration.py` 报 `No module named transformers` | 用了 `/usr/bin/python3` | 用 `~/.f5-venv/bin/python` |

## 导出

| 现象 | 原因 | 解法 |
|---|---|---|
| 导出脚本 90 秒后超时 | 页面在 `?capture` 下报错，或 manifest 还没到 | 先 `check_page.py 项目目录 /tmp/f.png "capture" 3.2` |
| 音画错位 | `clock0` 没读、或帧 0 不是时钟 0 | 脚本 `restart()` 后 `step(0)` 读 `clock0`，`adelay` 都减它 |
| `--until N` 没提前停 | 旁白开着时读完 0.8 s 就自动翻页 | 停止条件是"该跨旁白结束后 0.5 s" |
| 每帧要 300 多毫秒 | PNG 截图 | JPEG q92，约 90 ms |
| 成片比上一版大很多 | 远景清楚以后纸纹多了，CRF 18 的码率跟着涨 | 导出脚本不动：`--out /tmp/master.mp4` 出母片，再用 `ffmpeg -crf 22 -preset slow` 转一份（命令见 export.md），画质看不出差别，体积不到一半 |

## Shell

| 现象 | 原因 | 解法 |
|---|---|---|
| `zsh: no matches found: frames/*.png`，整条命令中断 | zsh 对空通配报错 | 用绝对路径，或 `rm -f` 前先 `ls`；别把多条命令串在它后面 |
| 命令在错误的目录里跑 | shell 的 cwd 被重置 | 每条命令自己 `cd` 或用绝对路径 |
| Python 脚本 `import playwright` 失败 | 装在系统 Python 里 | 用 `/usr/bin/python3` |
