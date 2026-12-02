---
name: magazine-poster
description: 杂志版式长图海报生成器：宽度固定 1400px，高度随内容自然增长；信纸色底、超大中文标题、小号英文点缀、简洁勾线图标、单色透明渐变高亮，所有信息完整呈现，输出 PNG + HTML。当用户说「杂志海报」「Magazine Layout」「杂志排版」「信纸色海报」「杂志长图」时使用。
---

> **运行环境（DSH 插件）**：本技能随 `dsh-loonggg-skills` 插件分发。`{SKILL_DIR}` 指 `skill` 工具返回的 base directory
> （即插件内的 `skills/magazine-poster/`）；模板与截图脚本都从它出发。依赖 Playwright（本机已有全局安装时自动复用）。
> 可用工具：`read` / `grep` / `edit` / `write` / `bash` / `present`。

# 杂志海报（magazine-poster）

把一段内容排成一张 **宽度 1400px 的杂志长图**：浅色信纸底、超大标题或数字、中文为主、小号英文点缀、简洁勾线图标与单色渐变高亮。字号保持不变，内容多时只让图片变长。

## 设计规范（不可协商）

| 项目 | 要求 |
|---|---|
| 版式 | Magazine Layout，现代高端；固定宽度 `1400px`，高度 `auto`，`min-height:1800px` |
| 底色 | 发黄信纸色 `#f9f6f0` / `#fbf8f2`，不用纯白 |
| 中文 | 大号、粗体，承担主要视觉冲击 |
| 英文 | 小号、字距拉开，只做点缀，与中文形成比例反差 |
| 超大元素 | 主标题、数字、背景装饰必须够大，与小元素形成强对比 |
| 图形 | 简洁勾线风格；图标用 Font Awesome / Material Icons，走 CDN，不用 emoji 当主要图标 |
| 高亮 | 每种高亮色单独使用，渐变只用同一颜色的透明度变化，不混色 |
| 内容 | 完整呈现所有要点，不省略；中文为主，字号不随内容变多而缩小 |
| 长图 | 高度随内容自然增长；不设固定高度、不裁切、不缩小字号 |
| 密度 | 正文 `30px`、小节标题 `42px`、卡题 `28px`、卡文 `22px`；正文不小于 `28px`，保证原尺寸和缩略图都看得清 |
| 组合 | 并列 3 点用三栏卡，2 点对照用双栏，长正文用 `.two-column-body` 双栏；不要把所有内容纵向堆成一列 |

## 工作流

### 1. 读模板

1. `{SKILL_DIR}/assets/template.html` — 已验证的 1400 宽、自适应高度基础模板，直接复制到工作目录再填，不要从零写。
2. 模板已内置 `.section-head` / `.section-title` / `.section-body` / `.two-column-body`；长内容直接复用这些类，不要临时发明一套竖排文章版式。
3. 如需可选版式，模板底部注释里有双栏等宽、四栏卡片、引用、时间轴等组件，按内容取舍。

### 2. 整理内容

先把要放的内容列成清单：主标题、副题、侧栏观察、导语、核心高亮、3 个要点卡、3 个关键数字、正文段落、特别高亮、结论。用户给的要点必须全部放进去，不省略；内容太多时只精简措辞，不删要点、不缩小字号。

### 3. 填模板

复制 `{SKILL_DIR}/assets/template.html` → 工作目录 `{name}.html`，替换所有 `{{...}}`：

| 占位符 | 内容 |
|---|---|
| `{{PAGE_TITLE}}` | 浏览器标题 |
| `{{MAIN_TITLE}}` | 超大中文主标题 |
| `{{SUBTITLE}}` | 小号英文副题 |
| `{{SIDEBAR_TITLE}}` / `{{SIDEBAR_CONTENT}}` | 左侧观察框 |
| `{{INTRO_PARAGRAPH}}` / `{{MAIN_PARAGRAPH_1..4}}` | 正文段落 |
| `{{HIGHLIGHT_LABEL}}` / `{{HIGHLIGHT_CONTENT}}` | 蓝色高亮块 |
| `{{CARD1..3_NUMBER/TITLE/DESC}}` | 三张要点卡 |
| `{{STAT1..3_NUMBER/LABEL}}` | 三个关键数字 |
| `{{SPECIAL_HIGHLIGHT_TITLE}}` / `{{SPECIAL_HIGHLIGHT_CONTENT}}` | 紫色特别高亮 |
| `{{CONCLUSION_TEXT}}` / `{{CONCLUSION_SUBTITLE}}` | 结论区 |
| `{{FOOTER_LEFT}}` / `{{FOOTER_RIGHT}}` | 底部页脚，可放栏目标签与期号 |

- 图标写成 Font Awesome 类名，如 `<i class="fas fa-lightbulb icon"></i>`；不要用 emoji 代替。
- 英文只做小号点缀，不要和中文抢层级。
- 每种高亮色单独使用；不要把一个橙色渐变和一个蓝色渐变混在同一个块里。
- 模板只设 `width:1400px` 与 `min-height:1800px`；不要加固定 `height`，不要加 `overflow:hidden`。
- 字体尺度固定：正文 `30px`，小节标题 `42px`，卡题 `28px`，卡文 `22px`；正文不要低于 `28px`，也不要把每段正文都配一个巨标题。
- 内容多时先重排：3 个以上并列要点用三栏卡；2 个观点对照用双栏；成段长文用 `<div class="section-body two-column-body">` 双栏承接；时间线用横向时间轴。纵向一路堆叠是最后手段。
- 排完仍放不下时让页面自然变长，不缩小字号、不压缩行距、不裁切底部结论；短内容也保持 `1800px` 的最低高度。

### 4. 截图与验收

```bash
node {SKILL_DIR}/assets/capture.js {name}.html {name}.png 1400 auto
```

然后 `read` 这张 PNG 检查：

- 宽度 1400，高度随内容变化，无横向滚动、无裁切；
- 正文不小于 28px，信息块有横向组合，不是通栏文章；
- 标题 / 数字够大，中文与英文比例反差明显；
- 图标不是 emoji，勾线图形清晰；
- 每种高亮色独立，没有混色渐变；
- 所有要点都在，没有被省略；
- 底部结论完整，四周留白均衡。

内容变长时让页面继续向下延伸；不得为了塞进固定高度而缩小字号、压缩行距或删要点。短内容保持 1800px 的最小高度。

### 5. 交付

用 `present` 展示 PNG 与 HTML，并告知路径。

## 完成后登记结果

产物确认生成后，调用 `publish_result` 工具，把这次结果收进侧边栏「创作工坊」的「成果」页：

- `skill`：`magazine-poster`
- `title`：主题，20 字以内
- `summary`：一句话说明（可选）
- `files`：`{name}.png` 与 `{name}.html` 的绝对路径

只登记最终 PNG 与 HTML，不登记中间文件。
