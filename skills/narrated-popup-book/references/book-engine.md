# 书本引擎：book.js 与 spreads.js

新故事不动 `book.js`，但写 `spreads.js` 必须按它的规矩来。这一页是规矩本身和"怎么写一跨"。先读 `book.js` 的头注释和 `lay / rise / fall / show / turn / build`（约 150 行），再读 `spreads.js` 的 helpers 和两三个 builder（`huaguoshan`、`chuhai`、`sangeng` 各代表户外、海、室内），再读 `art.js` 里你要用的零件。

## 1. 坐标

- 书脊（gutter）在 x = 0，从近到远；近边在 z = `ZN` = 9；1 单位 = 1 cm。书页 25 × 25，一跨 50 宽。
- 一个零件的位置写 `(side, x, d)`：`side` 是 'L' | 'R'；`x` 是离书脊的距离（`X('R', 12)` → 12，`X('L', 12)` → −12）；`d` 是折痕离近边的深度，零件站在 z = 9 − d。
- **深度带**（右页）：d 1–8 镜头的虚化带，放矮的近景（草、花、浪、石头，h ≤ 2）；d 8–13.5 人物和道具；d 13.6–21.6 层叠的山；d 23.2 背景（山、海平线、洞墙）。左页 d 1–10.6 是文字面板，d 10.4 起才能站东西。
- **高度**：背景 ≤ 12（画框顶在远边约 y 13.5）；树 7–10；人物 4.4（hero）、3–5（配角）；近景 ≤ 2。
- **远景要清楚**：比主角更远的地方不虚化（`scene.js` 的 `lens.farGain: 0`），远山、海平线、天空物和主角一样清楚；虚化只留给镜头跟前的书沿。读者把远景的柔当成缺陷（样书第一版就被说"上半部分发虚"），而远景清不清楚，先取决于背景卡的印刷比例（§6）。

为什么是这些数：相机俯角 50°、距 80、fov 26，书占画面宽约 78%；从上看，太高的东西出画框，太近的东西被虚化掉，所以中间那一段才是"舞台"。

## 2. 一个零件怎么描述

```js
piece(side, x, d, h, make, { w, fold, sway, kind, yaw, lean, name, id, ride, pose, z, lamp, fx0, fx1, fd0, fd1 })
```

- `make()` 返回一个 THREE.Object3D（通常 `ART.makeCard(...)`），底边在 y = 0，面朝 +z（镜头）。
- `h` 站起来的高度；`w` 平躺时的宽度（脚印的 x 范围是 x ± w/2）。
- `fold`: `'back'`（默认，往后倒）| `'front'`（往前倒，只有贴远边的背景用）。
- `yaw`：不填就自动稍转向镜头（`autoYaw`）；背景填 0（正对远边）。`kind: 'cross'` 给十字插接的树和灯笼。
- `name: 'hero'`：那一跨的主角，harness 用它做 hero handle（每跨最多一个；第一跨没有就用 stand-in，scene.js 已经写了）。
- `id` / `ride` / `z`：一个有平面的 construction（床、平台）给 `id: 'bed'`，站在它上面的零件写 `ride: 'bed'`、`z: -1.1`（在平台上的位置）；引擎通过 `userData.deck` 把它放到平台面上。
- `pose`：`make()` 返回的 api 若有 `pose(name)`，引擎按它摆姿势。
- `lamp: { y, k, dist }` 或数组：灯笼、灯龛的实际光源位置；`scene.js` 有一个 8 盏的灯池（`lampPool`），一跨超过 8 盏要先扩大它。
- `fx0, fx1, fd0, fd1`：脚印覆盖（默认 x ± w/2、d 到 d + h），给"躺倒时比站着宽"的零件（床、洞墙）用。

helpers（`spreads.js` 顶部）：`peach / pineP / bambooP`（十字树）、`hillSail / hills`（层叠山）、`backdrop`（远山，带天空物）、`horizon`（海平线）、`bushP / grassP / flowersP / rockP / waveP / lanternP`、`simple(side, x, d, h, fn, o)`（直接调 `ART.xxx(seed, paper, opts)`）、`figure(...)`、`wukong / master / disciple / woodsman`（scaled 人物）。新故事照这几个的样子再加。

## 3. 平叠与起落：引擎的规矩

合上书时每个零件平躺在书页上，打开时立起来。引擎这样排：

- **脚印**：往后折的零件，脚印是 x 方向 w 宽、深度方向从 d 到 d + h。`lay()` 从最远的开始放，一个零件的脚印压到已放好的（更远的）零件上，折痕就抬到那个零件的高度 + 0.11（一层纸）。往前折的背景放在最上面。
- **起**：往后折的零件最近的先起，每远 1 单位晚 0.045 s，再带一点随机；往前折的背景最先起。
- **落**：最远的先落；背景最后落（盖在躺平的零件上面）。
- 翻页：1.45 s 折平 → 1.3 s 翻过书脊 → 0.3 s 落定 → 新一跨起。

所以版式要保证的只有两件事：**脚印不出书页**（d + h ≤ 25，所以背景最高 12，山要一层层让开，见 `hills()` 的 `d0 13.6, hs [2.6, 3.4, 3.6], gap 0.35`）；**别把高零件塞进矮零件的脚印里**（引擎会把它抬高，但抬得太高立起来时会穿过前面的东西——`check_turns.py` 看翻页中间态就能发现）。

## 4. 页面印刷：`PRINTS`

```js
const PRINTS = {
  [STORY[0].key]: { L: (P) => printNature(P, 'L', { water: C.water, waterTo: 13.4 }), R: (P) => printNature(P, 'R', { water: C.water, waterTo: 9.4, sand: C.sand }) },
};
export const pagePrint = (sp, side) => PRINTS[sp.key]?.[side];
```

- 必须写在模块级、以 `STORY[n].key` 为键。一张书页（叶子）是在它第一次被做出来时印刷的，可能早于那一跨的布局运行；印刷函数在 builder 里赋值，翻过去就是白页（样书第一天就栽在这里）。
- 印刷坐标：x 同零件（离书脊），**y = d**（离近边的深度）。`P.box` 是整张页；`edges(P, side)` 给可印范围（左页 y0 = 10.6，近处留给文字面板）。
- 文字面板由 `book.js` 画（标题在面板远端、行往下排、1.0 号字 1.32 行距），印刷里不要管它。
- 现成的：`printNature(P, side, { sky, ground, water, waterTo, sand, path })`（地、水、沙滩、小路、草叶和花的密印）、`printSea`、`printCave({ night, rug })`、`printCourtyard`；`torn()` 做撕边的色块。
- papercraft 的规矩同样管页面：地要 pale、muted，比零件亮 0.16–0.22；天和水写得更蓝一点（grade 会暖化）；区域边界是撕边，不是直线。

## 5. 写一跨的配方（右页为例）

```js
function chuhai() {                                  // 出海：海、远山退成一线、筏子、主角撑篙
  horizon(72);                                       // d 23.2：海平线背景（往前折）
  skyOn('R', 19.8, { kind: 'sun', w: 5.2, y: 3.0 }); // 天空物登记给这一页……
  skyOn('L', 18.4, { kind: 'cloud', w: 6.5, y: 2.8 });
  for (const s of ['L', 'R']) { waveP(s, X(s, 12.6), 17.6, { w: 20, h: 1, crests: 12 }); /* …更近的两排浪 */ }
  wukong('R', X('R', 12.6), 9.4, { pose: 'punt', name: 'hero', yaw: 0.25 });           // d 9–10：主角
  simple('R', X('R', 12.6), 8.3, 1.1, (s, p) => ART.raft(71, p, { w: 6.6, h: 1.1 }), { w: 6.6, name: 'raft' });
  bambooP('L', X('L', 20.6), 11.6, { h: 10, w: 4.2 });                                 // 左页：岸上的送别（d ≥ 10.4）
  monkey('L', X('L', 9.4), 10.4, { pose: 'wave' });
  // nearField(key) 在 layout() 里自动加近景（浪、草、石头）
}
```

注意 `chuhai` 里 `horizon(72)` 先于 `skyOn` 调用也行：`attach` 是在 `make()`（建零件时）才把登记的天空物粘上去，只要 `layout()` 的这一次运行里两者都在就够。

顺序：`skyOn` → 背景（`backdrop` / `horizon` / `caveWall`）→ `hills` → 中景（树、建筑、道具）→ 人物 → 近景（`nearField` + `SCATTER`，按 key 写）。最后 `BUILDERS[STORY[n].key] = builder`、`PRINTS[key]`、`LIFE_OF[key]` 三处登记。

同一地点的跨共用背景：`courtyard(seed)` 一次放好远山、洞门、云和太阳，几跨都调它。

## 6. 写一个新零件（art.js）

- 样板：`rock`、`jar`、`lantern`（小而简单）、`caveGate`（折起的卡纸盒子）、`bed`（带平面的 platform，`userData.deck`）、`caveWall`（往前折的墙 + 灯龛）、`mountain` / `horizonStrip`（背景）。
- 套路：先在单位坐标里画轮廓 `pts`（底边 y = 0），再用 `drawnPiece` / `printCard` 写分层印刷（papercraft 法则 4：3 层以上的色阶 + 一点装饰 + 对比色），最后 `makeCard(pts, { ...base(paper, seed), paint, back: 'mirror' })`。
- 印刷比例：`base(paper, seed)` 默认 36 px/单位，背景卡（山、海平线、洞墙、天空物）写 40。它们又远又大，印粗了在画面上就是"糊的"。样书第一版为了省时间把远山印成 24、洞墙 26、太阳和云 32，镜头又虚化远景，两层叠在一起，看帧时没发现。px 变了，`blurPx` 这类按画布像素算的参数要跟着换算（`18 * px / 24`），否则阴影的软硬会变。
- 宽背景只印一次：`sharedCard(key, (materials) => makeCard(pts, { ...base(paper, seed, 40), paint, materials }))`，key 写全决定这张卡长相的参数。第一次调用把它印出来，之后同样的 key 复用它的材质（`setGlow` 也从第一张拷过来）。一张 40 px 的宽卡要印半秒，如果每一跨各印一遍，页面的时钟会走慢、翻页迟到（pitfalls 的"画面发虚"一节）。
- 头顶、塔尖这类"镜头会从上面看到顶"的东西，顶要压在视线以下（人物的 `wedgeHead` 就是这个原因），否则会像天线。
- `fromDrawing` 的 warning 都是真问题（零件画出了自己的框、断成几块），当场改，别攒着。
- 立着的圆东西（树、灯笼、柱子）用十字插接（`crossCard` / `kind: 'cross'`），矮的东西用单片朝镜头。

## 7. 写一个新人物（figures.js）

- `doll()` 是纸偶骨架：身体、头、四肢是卡片，绕肩、髋、脖子转；姿势只有旋转（papercraft 法则 10：纸只绕折痕转）。`wukong()` 是完整范例（stand / wave / jump / kneel / point / bow / proud / flip / carry / punt / raise / ears / dive）。
- 骨架按 3.4 高做，`spreads.js` 里用 `scaled(make, 1.3)` 放大（hero 约 8 % 画高）。
- 从 50° 俯角看，低头和跪会变成一团：跪也要抬头（`kneel` 的 `neck.rotation.x` 是 0.2，不是 0.55）。笑脸的弧在 y 向上的画布上是 `1.15π..1.85π`。
- harness 报 "the hero's cards cut into each other" 时，站姿的重叠要修；特定姿势（撑篙、跪）的小重叠在这个尺度看不见，看帧确认即可。

## 8. 光线、生活体、镜头

- `MOODS`：`day`、`golden`、`night` 三种，各自的 key / fill / sky / leak / lamp / glow / post；新光线加一项，`STORY[n].mood` 用它的名字。
- 生活体 `LIFE`：petals、birds、mist、motes、fireflies、spray；`LIFE_OF[key]` 写每跨显示哪几种（3–5 种以内， papercraft 法则 12）。
- 镜头：`view { pitch 50, dist 80, target [0, 6.5, -3] }`，`lens.focus [10, 1.5, 2.0]`、`focusBand 0.34`、`farGain: 0`（文字面板和主角清晰；比主角更远的也不虚化；只有镜头跟前的书沿是柔的）。书的尺寸变了才动它。别用 `maxBlur: 0`、`chroma: 0` 或 `?res=` 换清晰度：远景不会因此变清楚（它的清楚与否在 §6 的印刷比例里），成片却会大一倍、网页会慢一半。
- 镜头运动（`shot()`）：每跨旁白期间 `H.view.dist` 和 `H.target.x` 在 harness 时钟上缓动——推近到 0.94 倍、右摇 2 单位、或拉远到 1.03 倍并左摇 2 单位，按跨轮换；`go()` 时 1.5 s 缓回总览。能这样做是因为 harness 每一步先跑 `onStep` 再 `placeCamera`，而相机读的就是这两个暴露的对象。幅度别超过 ±6 % / ±2 单位：推得太多远山出框，摇得太多书沿出框。`?still` 关掉。
- 字幕卡：`#title`（`BOOK_TITLE` / `BOOK_SUBTITLE`）在 0.3–3.5 s 之间淡入淡出，`#end`（完）在最后一页旁白读完后出现；透明度按时钟算，不靠 CSS transition（固定时钟下 transition 的时长不可控）。
- `H.printGround` 画桌面（书外面的世界），一种亚麻布就够。

## 9. 验证一跨

- `check_page.py 项目目录 /tmp/f.png "page=N&still" 3.2` → 看 100 % 的帧，再裁主角的局部看（`still`：镜头不动、没有字幕卡，帧是可比的）。
- `check_layout.py 项目目录`：把每一跨的每个零件都建一遍，把 warning 归到（跨、零件）。无输出 = 干净。
- 裁一块远景按 100 % 看（远山的山脊、海平线、天空物的边）：纸纹和笔触要和主角一样清楚。
- 印了新的宽背景之后，网页里开着旁白读两三跨：`scripts/check_voice_clock.py 项目目录`，每跨"读完到翻页"应在 1 秒上下。
- `check_turns.py 项目目录 /tmp/turns N N+1 1.6,3,6`：翻页三个时刻；两个方向都看。
- 最后每跨一张 1920×1080，跑 papercraft 的 `measure.py`，按它的 §8 清单评审（最多 3 轮）。
