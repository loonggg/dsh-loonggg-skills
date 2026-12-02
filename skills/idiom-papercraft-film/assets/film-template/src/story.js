// story.js — the film's words: shot list, captions, plaque text.
// This is the file to rewrite for a new idiom. Everything else is the machine.
export const FILM = {
  title: '狐假虎威',
  kicker: '成语故事',
  seal: '虎',
  quote: '——《战国策·楚策一》',
  lines: ['借别人的威风，吓唬别人', '威风是假的，总有露馅的一天'],
};

// one entry per shot: which narration cues it carries, and how much air before and after them
export const SCENES = [
  { id: 'S1', lines: ['s01', 's02'], lead: 1.1, tail: 1.2, gap: .7 },
  { id: 'S2', lines: ['s03'], lead: .7, tail: 1.3, gap: .6 },
  { id: 'S3', lines: ['s04', 's05'], lead: .8, tail: 1.0, gap: .5 },
  { id: 'S4', lines: ['s06'], lead: .8, tail: 1.0, gap: .5 },
  { id: 'S5', lines: ['s07', 's08'], lead: .8, tail: 1.0, gap: .5 },
  { id: 'S6', lines: ['s09'], lead: .8, tail: 1.0, gap: .5 },
  { id: 'S7', lines: ['s10'], lead: .9, tail: 1.1, gap: .5 },
  { id: 'S8', lines: ['s11', 's12'], lead: .8, tail: 1.0, gap: .5, wipe: true },
  { id: 'S9', lines: ['s13'], lead: .8, tail: 1.0, gap: .5 },
  { id: 'S10', lines: ['s14'], lead: .8, tail: 1.0, gap: .5 },
  { id: 'S11', lines: ['s15'], lead: .8, tail: 1.2, gap: .5 },
  { id: 'S12', lines: ['s16', 's17'], lead: .8, tail: 1.2, gap: .6, wipe: true },
  { id: 'S13', lines: ['s18', 's19'], lead: .8, tail: 1.2, gap: .5 },
  { id: 'S14', lines: ['s20', 's21', 's22'], lead: .9, tail: 5.6, gap: .6 },
];

// the on-screen caption for each cue: short, 6–12 characters, never the whole sentence
export const TEXT = {
  s01: '住着一只饿坏了的老虎', s02: '它每走一步，草木都跟着发抖', s03: '这天，它逮住了一只小狐狸',
  s04: '“我是天帝派来管百兽的”', s05: '“吃了我，您要受罚”', s06: '“就凭你？也配管百兽？”',
  s07: '“跟在我身后，走一趟看看”', s08: '“百兽见了我，没有不跑的”', s09: '“好，我倒要看看”',
  s10: '狐狸走在前，老虎跟在后', s11: '兔子先看见了它们', s12: '一溜烟，钻进了草里',
  s13: '小鹿抬头，撒腿就跑', s14: '野猪哼一声，也转身逃了', s15: '百兽四散，谁也不敢回头',
  s16: '老虎看得目瞪口呆', s17: '百兽怕的，是它自己', s18: '狐狸回过头，笑得很得意',
  s19: '老虎以为，狐狸真有威风', s20: '这就叫作，狐假虎威', s21: '借别人的威风，吓唬别人', s22: '威风是假的，总有露馅的一天',
};