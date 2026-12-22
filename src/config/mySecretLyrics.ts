export interface SyncedLyricLine {
  /** Exact start timestamp in seconds matched to public/audio/my-secret.m4a */
  timeSec: number;
  /** Original Chinese lyric line */
  zh: string;
  /** Poetic, natural Italian translation */
  it: string;
  /** Optional subtle marker for title / interlude lines */
  isMeta?: boolean;
}

/**
 * Timestamp-accurate lyrics for G.E.M. 邓紫棋 — 《我的秘密》
 * Calibrated directly against public/audio/my-secret.m4a (4:12 fast-start AAC studio track).
 */
export const MY_SECRET_LYRICS: SyncedLyricLine[] = [
  {
    timeSec: 0.0,
    zh: '《我的秘密》 · 邓紫棋',
    it: 'Il Mio Segreto · G.E.M.',
    isMeta: true,
  },
  {
    timeSec: 9.8,
    zh: '最近一直很好心情',
    it: 'Ultimamente sono sempre di buon umore',
  },
  {
    timeSec: 14.2,
    zh: '不知道什么原因',
    it: 'senza nemmeno sapere il perché',
  },
  {
    timeSec: 19.0,
    zh: '我现在这一种心情',
    it: 'Questo sentimento che porto nel cuore',
  },
  {
    timeSec: 23.8,
    zh: '我想要唱给你听',
    it: 'voglio cantarlo solo per te',
  },
  {
    timeSec: 37.3,
    zh: '看着窗外的小星星',
    it: 'Guardo le piccole stelle fuori dalla finestra',
  },
  {
    timeSec: 42.0,
    zh: '心里想着我的秘密',
    it: 'pensando in silenzio al mio segreto',
  },
  {
    timeSec: 46.8,
    zh: '算不算爱我不太确定',
    it: 'Non so ancora con certezza se sia amore',
  },
  {
    timeSec: 51.5,
    zh: '我只知道我在想你',
    it: 'so soltanto che ti sto pensando',
  },
  {
    timeSec: 64.9,
    zh: '我们之间的距离 好像忽远又忽近',
    it: 'La distanza tra noi sembra svanire e poi tornare',
  },
  {
    timeSec: 69.7,
    zh: '你明明不在我身边 我却觉得很亲',
    it: 'Anche quando non sei accanto a me, ti sento vicinissima',
  },
  {
    timeSec: 74.6,
    zh: '有一种感觉我想说明',
    it: 'C’è un’emozione che vorrei spiegarti',
  },
  {
    timeSec: 78.9,
    zh: '我心里的秘密 是你给的甜蜜',
    it: 'Il segreto nel mio cuore è la dolcezza che mi doni',
  },
  {
    timeSec: 83.6,
    zh: '我们之间的距离 好像一点点靠近',
    it: 'La distanza tra di noi si accorcia passo dopo passo',
  },
  {
    timeSec: 88.3,
    zh: '是不是你对我也有一种特殊感情',
    it: 'Dimmi, provi anche tu qualcosa di speciale per me?',
  },
  {
    timeSec: 93.2,
    zh: '我犹豫要不要告诉你',
    it: 'Esito ancora se confessartelo o no',
  },
  {
    timeSec: 97.5,
    zh: '我心里的秘密 是我好像喜欢了你',
    it: 'Il segreto nel mio cuore è che mi sono innamorato di te',
  },
  {
    timeSec: 111.5,
    zh: '夜里陪着我的声音',
    it: 'La tua voce che mi fa compagnia nella notte',
  },
  {
    timeSec: 116.2,
    zh: '就算沙了也动听',
    it: 'anche un po’ roca, resta la melodia più bella',
  },
  {
    timeSec: 121.0,
    zh: '这一种累了的声音',
    it: 'Quel tuo tono stanco a fine giornata',
  },
  {
    timeSec: 125.8,
    zh: '是最温柔的证明',
    it: 'è la prova più tenera che ci sia',
  },
  {
    timeSec: 130.6,
    zh: '你是我心里的秘密',
    it: 'Sei il segreto custodito nel mio cuore',
  },
  {
    timeSec: 138.8,
    zh: '我们之间的距离 好像忽远又忽近',
    it: 'La distanza tra noi sembra svanire e poi tornare',
  },
  {
    timeSec: 143.6,
    zh: '你明明不在我身边 我却觉得很亲',
    it: 'Anche quando non sei accanto a me, ti sento vicinissima',
  },
  {
    timeSec: 148.5,
    zh: '有一种感觉我想说明',
    it: 'C’è un’emozione che vorrei spiegarti',
  },
  {
    timeSec: 152.8,
    zh: '我心里的秘密 是你给的甜蜜',
    it: 'Il segreto nel mio cuore è la dolcezza che mi doni',
  },
  {
    timeSec: 157.4,
    zh: '我们之间的距离 好像一点点靠近',
    it: 'La distanza tra di noi si accorcia passo dopo passo',
  },
  {
    timeSec: 162.2,
    zh: '是不是你对我也有一种特殊感情',
    it: 'Dimmi, provi anche tu qualcosa di speciale per me?',
  },
  {
    timeSec: 167.0,
    zh: '我犹豫要不要告诉你',
    it: 'Esito ancora se confessartelo o no',
  },
  {
    timeSec: 171.2,
    zh: '我心里的秘密 是我好像喜欢了你',
    it: 'Il segreto nel mio cuore è che mi sono innamorato di te',
  },
  {
    timeSec: 184.5,
    zh: '这模糊的关系',
    it: 'Questo legame sospeso tra le sfumature',
  },
  {
    timeSec: 187.8,
    zh: '是莫名的美丽',
    it: 'ha una bellezza inspiegabile',
  },
  {
    timeSec: 194.2,
    zh: '我们之间的距离 好像忽远又忽近',
    it: 'La distanza tra noi sembra svanire e poi tornare',
  },
  {
    timeSec: 199.0,
    zh: '你明明不在我身边 我却觉得很亲',
    it: 'Anche quando non sei accanto a me, ti sento vicinissima',
  },
  {
    timeSec: 203.8,
    zh: '这一刻我真的想说明',
    it: 'In questo istante voglio dirtelo davvero',
  },
  {
    timeSec: 208.2,
    zh: '我心里的秘密 是你给的甜蜜',
    it: 'Il segreto nel mio cuore è la dolcezza che mi doni',
  },
  {
    timeSec: 212.8,
    zh: '我们之间的距离 每天一点点靠近',
    it: 'Ogni giorno la distanza tra di noi si fa più sottile',
  },
  {
    timeSec: 217.6,
    zh: '这是种别人无法理解的特殊感情',
    it: 'È un sentimento unico che nessun altro può capire',
  },
  {
    timeSec: 222.4,
    zh: '我要让全世界都清晰',
    it: 'Voglio che tutto il mondo lo sappia chiaramente',
  },
  {
    timeSec: 226.8,
    zh: '我心里的秘密 是我会一直深爱着你',
    it: 'Il segreto nel mio cuore è che ti amerò profondamente, per sempre',
  },
  {
    timeSec: 234.5,
    zh: '深爱着你',
    it: 'Ti amerò per sempre',
  },
];
