// story.js — the script of 《孙悟空拜师学艺》 as the book reads it (story.md is the same text with the scene notes).
// lines: printed on the left page of each spread, one string per line (<= 17 full-width characters).
// title: the heading above the text. mood: the spread's light (day | golden | night). scene: the layout key spreads.js builds.

export const BOOK_TITLE = '孙悟空';
export const BOOK_SUBTITLE = '拜师学艺';

export const STORY = [
  { key: 'huaguoshan', n: 1, title: '花果山', mood: 'day',
    lines: ['大海那边，有一座花果山。', '山上开满桃花，结满大桃子。', '山顶上，蹲着一块圆滚滚的大石头。', '太阳晒，月亮照，', '有一天，石头忽然动了一下——'] },
  { key: 'chushi', n: 2, title: '石猴出世', mood: 'day',
    lines: ['“咔嚓！”石头裂开啦！', '一只小猴子蹦了出来！', '他眼睛一眨，射出两道金光，', '嗖——一直射到天上去！', '小猴子们拍着手：“石头里蹦出一只猴！”'] },
  { key: 'shuilian', n: 3, title: '水帘洞', mood: 'day',
    lines: ['山脚下，有条大瀑布，哗啦啦！', '“谁敢钻进去，谁就当大王！”', '石猴闭上眼睛：嗖——', '他钻了进去，里面是个大石洞！', '从此，大家都叫他“美猴王”。'] },
  { key: 'xinshi', n: 4, title: '美猴王的心事', mood: 'golden',
    lines: ['爬树、摘桃、荡秋千，天天真开心。', '可是有一天，一只老猴子睡着了，', '再也没有醒来。', '美猴王擦擦眼泪：“我要学会不老的本领！”'] },
  { key: 'chuhai', n: 5, title: '出海', mood: 'golden',
    lines: ['美猴王砍下竹子，扎了一只小筏子。', '小猴子们挥着手：“大王，早去早回！”', '他跳上筏子，撑起竹篙：', '“出发喽——”'] },
  { key: 'zhao', n: 6, title: '找神仙', mood: 'day',
    lines: ['飘呀飘，飘过了大海。', '岸边，一个樵夫在砍柴：叮叮，叮叮。', '“请问，神仙住在哪里？”', '“翻过这座山，就是斜月三星洞！”'] },
  { key: 'baishi', n: 7, title: '拜师', mood: 'day',
    lines: ['洞门关得紧紧的。', '美猴王轻轻敲门，等呀等。', '门开了！走出一位白胡子老神仙。', '“菩提祖师，请收我做徒弟吧！”', '咚，咚，咚，他磕了三个头。'] },
  { key: 'quming', n: 8, title: '取名字', mood: 'day',
    lines: ['祖师摸摸他的头：', '“你像个小猢狲，就姓孙吧。', '到你是“悟”字辈，你就叫——孙悟空！”', '“我有名字啦！”他高兴得翻了个跟头。'] },
  { key: 'qinian', n: 9, title: '学了七年', mood: 'day',
    lines: ['从此，孙悟空每天扫地、挑水、砍柴。', '一学，就是七年。', '他一点也不着急：', '“学本领，要先学会耐心呀。”'] },
  { key: 'sangeng', n: 10, title: '三更学秘诀', mood: 'night',
    lines: ['夜里，咚——咚——咚，三更鼓响了。', '孙悟空悄悄走到祖师床前，', '跪下来，安安静静地等着。', '祖师睁眼笑了：“好孩子，我教你秘诀！”', '孙悟空竖起耳朵，一句一句，全记在心里。'] },
  { key: 'bian', n: 11, title: '七十二变', mood: 'day',
    lines: ['“变！”孙悟空一摇，变成一棵小松树。', '“再变！”变成一只小鸟，飞上了天。', '祖师又教他筋斗云：', '“一个跟头，十万八千里！”', '嗖——孙悟空翻上云头，飞得好高好高！'] },
  { key: 'jiaoao', n: 12, title: '骄傲的松树', mood: 'day',
    lines: ['师兄弟们拍手叫好：“再变一个！”', '孙悟空得意极了，变成一棵大松树，', '摇来摇去，神气得不得了。', '祖师叹了口气：“本领不能用来炫耀。”', '孙悟空低下头：“师父，我错了。”'] },
  { key: 'huijia', n: 13, title: '回家', mood: 'day',
    lines: ['翻个筋斗，嗖——孙悟空回到了花果山！', '“大王回来啦！”小猴子们扑进他怀里。', '“我把本领都带回来啦，', '以后，我来保护大家！”', '花果山上，又响起了哈哈哈的笑声。'] },
];
