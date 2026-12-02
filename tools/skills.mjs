// Curated metadata for the skills bundled from github.com/loonggg/skills and local extras.
// Body text, description, and file lists are read from each SKILL.md so the
// panel never drifts from the shipped instructions.
import { readdir, readFile } from 'node:fs/promises'
import { dirname, join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')

export const SKILLS = [
  {
    id: 'html-slideshow-to-pptx',
    dir: 'html-slideshow-to-pptx',
    title: '网页幻灯片转 PPTX',
    tagline: '解析 HTML 幻灯片，逐页重建成高清 PPTX',
    category: 'ppt',
    triggers: ['网页转PPTX', 'HTML 转 PPTX', 'HTML 幻灯片转 PPT'],
    prompt: '把这个 HTML 幻灯片转成 PPTX：\n\n',
    deps: 'pptxgenjs / sharp / playwright',
  },
  {
    id: 'chuizi-ppt',
    dir: 'chuizi-ppt',
    title: '锤子风格网页 PPT',
    tagline: '发布会质感 × 杂志式版式，原生可编辑 PPTX',
    category: 'ppt',
    triggers: ['生成锤子风格PPT', '锤子PPT'],
    prompt: '生成锤子风格 PPT：\n\n',
    deps: 'python-pptx（系统 python3）· Playwright',
  },
  {
    id: 'ted-ppt',
    dir: 'ted-ppt',
    title: 'TED 演讲风格 PPT',
    tagline: 'TED 叙事 × 杂志式版式，原生可编辑 PPTX',
    category: 'ppt',
    triggers: ['生成 TED 风格PPT', 'TED PPT', '演讲风格 PPT'],
    prompt: '生成 TED 风格 PPT：\n\n',
    deps: 'python-pptx（系统 python3）· Playwright',
  },
  {
    id: 'ink-card',
    dir: 'ink-card',
    title: '多风格信息长图',
    tagline: '墨图 / 活力图 / 赤图 / 杂志图，一张长图说清一件事',
    category: 'card',
    triggers: ['墨图', '活力图', '赤图', '杂志图'],
    prompt: '墨图：\n\n',
    variants: [
      { label: '墨图', prompt: '墨图：\n\n' },
      { label: '活力图', prompt: '活力图：\n\n' },
      { label: '赤图', prompt: '赤图：\n\n' },
      { label: '杂志图', prompt: '杂志图：\n\n' },
    ],
    deps: 'Playwright（本机已有全局安装时自动复用）',
  },
  {
    id: 'redpage-card',
    dir: 'redpage-card',
    title: '分页观点图',
    tagline: '一个观点一张黑红漫画卡，不限制张数',
    category: 'card',
    triggers: ['分页观点图', 'redpage-card'],
    prompt: '分页观点图：\n\n',
    deps: 'Playwright（本机已有全局安装时自动复用）',
  },
  {
    id: 'redpage',
    dir: 'redpage',
    title: '横向页图',
    tagline: '1920×1080 单屏高密度信息图，奶油纸底 + 红黑报纸版式',
    category: 'card',
    triggers: ['横向页图', '页图', '横版图', '横屏图'],
    prompt: '横向页图：\n\n',
    deps: 'Playwright（本机已有全局安装时自动复用）',
  },
  {
    id: 'xhs-poster',
    dir: 'xhs-poster',
    title: '小红书海报',
    tagline: '3:4 竖版卡片系列，逐字保留、章节连续、每页填满',
    category: 'card',
    triggers: ['小红书海报', '小红书图文', '竖版卡片图', '3:4 海报'],
    prompt: '把这篇内容排成小红书海报：\n\n',
    deps: 'Python 3 · weasyprint · pymupdf；字体用本机 kami',
  },
  {
    id: 'minicharts',
    dir: 'minicharts',
    title: '手绘图表',
    tagline: '54 种图表画成真实物件，可交互 HTML',
    summary: '把数据画成真实物件的手绘图表：54 种类型、按比例绘制、每个部分可触摸，输出可交互 HTML 与截图。',
    category: 'chart',
    triggers: ['手绘图表', 'Minichart', '图表画成实物', 'minicharts'],
    prompt: '把这个主题画成手绘图表：\n\n',
    deps: 'Python 3 · Chrome（check.py 截图）',
    chartGroups: [
      {
        label: '部分与整体',
        types: [
          { id: 'pie', label: '饼图' },
          { id: 'doughnut', label: '环形图' },
          { id: 'waffle', label: '华夫图' },
          { id: 'treemap', label: '矩形树图' },
          { id: 'sunburst', label: '旭日图' },
          { id: 'stacked', label: '堆叠柱图' },
        ],
      },
      {
        label: '比较数量',
        types: [
          { id: 'bar', label: '柱状图' },
          { id: 'lollipop', label: '棒棒糖图' },
          { id: 'bubble', label: '气泡图' },
          { id: 'radar', label: '雷达图' },
          { id: 'pyramid', label: '金字塔图' },
          { id: 'wordcloud', label: '词云' },
        ],
      },
      {
        label: '单值对照区间',
        types: [
          { id: 'gauge', label: '仪表盘' },
          { id: 'spectrum', label: '光谱图' },
        ],
      },
      {
        label: '随时间变化',
        types: [
          { id: 'line', label: '折线图' },
          { id: 'steps', label: '阶梯线图' },
          { id: 'slope', label: '斜率图' },
          { id: 'spaghetti', label: '意大利面图' },
          { id: 'lasagna', label: '千层面图' },
          { id: 'candles', label: '蜡烛图' },
          { id: 'calendar', label: '日历热力图' },
          { id: 'rose', label: '玫瑰图' },
        ],
      },
      {
        label: '数值分布',
        types: [
          { id: 'box', label: '箱线图' },
          { id: 'violin', label: '小提琴图' },
          { id: 'bees', label: '蜂群图' },
          { id: 'ridge', label: '山脊图' },
          { id: 'raincloud', label: '雨云图' },
          { id: 'hexbin', label: '六边形分箱图' },
          { id: 'scatter', label: '散点图' },
          { id: 'manhattan', label: '曼哈顿图' },
          { id: 'volcano', label: '火山图' },
        ],
      },
      {
        label: '流程与步骤',
        types: [
          { id: 'waterfall', label: '瀑布图' },
          { id: 'funnel', label: '漏斗图' },
          { id: 'sankey', label: '桑基图' },
          { id: 'flow', label: '流程图' },
          { id: 'seq', label: '时序图' },
          { id: 'swim', label: '泳道图' },
          { id: 'journey', label: '用户旅程图' },
          { id: 'kanban', label: '看板' },
          { id: 'state', label: '状态机' },
          { id: 'loop', label: '循环图' },
          { id: 'gantt', label: '甘特图' },
          { id: 'timeline', label: '时间轴' },
        ],
      },
      {
        label: '连接关系',
        types: [
          { id: 'org', label: '组织架构图' },
          { id: 'tree', label: '决策树' },
          { id: 'mind', label: '思维导图' },
          { id: 'er', label: '实体关系图' },
          { id: 'arch', label: '架构图' },
          { id: 'fishbone', label: '鱼骨图' },
          { id: 'quad', label: '四象限图' },
          { id: 'venn', label: '韦恩图' },
          { id: 'nested', label: '嵌套图' },
          { id: 'plan', label: '平面图' },
          { id: 'exploded', label: '爆炸图' },
        ],
      },
    ],
  },
  {
    id: 'moji',
    dir: 'moji',
    title: '墨迹手绘信息图',
    tagline: '16:9 手绘白底，墨迹小人参与核心动作',
    category: 'card',
    triggers: ['墨迹图', '墨迹插图'],
    prompt: '墨迹图：\n\n',
    deps: 'Playwright（本机已有全局安装时自动复用）',
  },
  {
    id: 'video-news',
    dir: 'video-news',
    title: 'AI 新闻视频',
    tagline: 'AIHOT 取新闻 → 炸了体写稿 → 字幕新闻短片',
    summary: '两个主入口：最近 24 小时 AI 大事、今日 AI 日报；另有最近一周和自定义清单。',
    category: 'video',
    triggers: ['视频：24 小时', '视频：今日 AI 日报', '新闻短视频', 'AI 日报的视频版'],
    prompt: '把 AIHOT 的新闻做成一条字幕新闻短片。\n\n',
    variantsLabel: '选择新闻入口',
    variants: [
      { label: '最近 24 小时', prompt: '把最近 24 小时发生的 AI 大事做成一条字幕新闻短片。\n\n' },
      { label: '今日 AI 日报', prompt: '把今天的 AI 日报做成一条字幕新闻短片。\n\n' },
      { label: '最近一周', prompt: '把最近一周的 AI 大事做成一条字幕新闻短片。\n\n' },
      { label: '自定义清单', prompt: '把下面这份新闻清单做成一条字幕新闻短片（只使用我给的条目，不要补充新闻）：\n\n' },
    ],
    deps: 'aihot · lemo-opuscar（默认 ~/lemo-opuscar）· MiniMax TTS · ffmpeg · Node',
  },
  {
    id: 'ganhuo-video',
    dir: 'ganhuo-video',
    title: 'AI 视频干货',
    tagline: '主题 + 画面风格 → 带旁白字幕的干货短片',
    summary: '把一个主题做成 16:9 的 AI 视频干货：lemo-opuscar 风格出画、MiniMax 逐字配音、字幕与画面锚点同步。',
    category: 'video',
    triggers: ['AI 视频干货', '做条讲解视频', '主题做成视频', '干货视频'],
    prompt: '把下面这个主题做成一条 AI 视频干货：\n\n',
    deps: 'lemo-opuscar（默认 ~/lemo-opuscar）· MiniMax TTS · ffmpeg · Node',
  },
  {
    id: 'reel-animate',
    dir: 'reel-animate',
    title: '竖屏动画短片',
    tagline: '1080×1620 竖屏；文字层 + animate 动画画板',
    summary: '把文案做成 1080×1620 的竖屏动画短片：animate 的 7 种画风、独立文字层、MiniMax 配音与时间轴合成。',
    category: 'video',
    triggers: ['竖屏动画', 'reel-animate', 'animate 风格短片', '竖屏讲解'],
    prompt: '把下面这段文案做成竖屏动画短片：\n\n',
    deps: 'animate 引擎（随技能）· Playwright（随技能）· MiniMax TTS · ffmpeg',
  },
  {
    id: 'narrated-popup-book',
    dir: 'narrated-popup-book',
    title: '立体书 + 旁白成片',
    tagline: '纸艺立体书，旁白读完自动翻页，导出 MP4',
    summary: '输入一个主题或一段文案，直接做出一本 20–30 跨的纸艺立体书：3D 书页绕书脊翻动、每跨弹起纸零件、MiniMax 旁白读完自动翻页，最后导出带片头片尾和纸声的 MP4。',
    category: 'video',
    triggers: ['立体书', '立体绘本', '纸艺动画', '绘本动画视频', 'pop-up book', '睡前故事视频', '会自动翻页的故事'],
    prompt: '把这个主题做成立体书，带旁白并导出成片：\n\n',
    deps: 'Playwright · MiniMax TTS（key 在 ~/.zshenv）· ffmpeg · Whisper（~/.f5-venv）',
  },
  {
    id: 'idiom-papercraft-film',
    dir: 'idiom-papercraft-film',
    title: '成语纸艺动画',
    tagline: '一个成语拍成纸艺剪纸短片，1080×1440',
    summary: '把一个成语做成卡纸剪纸动画：拆开的纸偶、分层印刷的纸舞台、缓慢推拉横移的镜头，22 句 MiniMax 旁白配底部短字幕，90–110 秒成片。',
    category: 'video',
    triggers: ['成语动画', '成语故事短片', '纸艺动画', '剪纸风动画', '成语故事视频', '狐假虎威那种'],
    prompt: '把下面这个成语做成纸艺剪纸动画短片：\n\n',
    deps: 'Playwright · MiniMax TTS（~/.config/vertical-explainer/minimax.json）· ffmpeg · Python',
  },
  {
    id: 'magazine-poster',
    dir: 'magazine-poster',
    title: '杂志海报',
    tagline: '紧凑杂志长图，高度随内容增长',
    category: 'card',
    triggers: ['杂志海报', 'Magazine Layout', '杂志排版', '信纸色海报'],
    prompt: '把这个主题做成杂志海报：\n\n',
    deps: 'Playwright（本机已有全局安装时自动复用）',
  },
]

function frontmatterValue(text, key) {
  const match = new RegExp(`^${key}:\\s*(.+)$`, 'm').exec(text.split(/\n---/)[0])
  if (!match) return ''
  let value = match[1].trim()
  if (value.startsWith('"') && value.endsWith('"')) {
    try {
      value = JSON.parse(value)
    } catch {
      value = value.slice(1, -1)
    }
  } else if (value.startsWith("'") && value.endsWith("'")) {
    value = value.slice(1, -1)
  }
  return String(value).replace(/\s+/g, ' ').trim()
}

async function listFiles(dir, base = dir) {
  const out = []
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules') continue
    const path = join(dir, entry.name)
    if (entry.isDirectory()) out.push(...(await listFiles(path, base)))
    else out.push(relative(base, path).split('\\').join('/'))
  }
  return out
}

export async function loadSkills() {
  const loaded = []
  for (const [position, skill] of SKILLS.entries()) {
    const base = join(ROOT, 'skills', skill.dir)
    const text = await readFile(join(base, 'SKILL.md'), 'utf8')
    const body = text.replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n?/, '').trim()
    const files = (await listFiles(base)).sort((a, b) => {
      if (a === 'SKILL.md') return -1
      if (b === 'SKILL.md') return 1
      return a.localeCompare(b)
    })
    const loadInstruction =
      '请先调用 skill 工具加载 `' + skill.id + '` 技能，只使用该技能完成下面的任务：\n\n';
    loaded.push({
      id: skill.id,
      index: position + 1,
      name: frontmatterValue(text, 'name') || skill.dir,
      ...skill,
      prompt: loadInstruction + (skill.prompt || ''),
      variants: (skill.variants || []).map((variant) => ({
        ...variant,
        prompt: loadInstruction + variant.prompt,
      })),
      description: skill.summary || frontmatterValue(text, 'description'),
      body,
      files,
    })
  }
  return loaded
}
