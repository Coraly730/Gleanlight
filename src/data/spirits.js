// 精靈資料。likes 是喜歡的作物或素材；x、y 要對應地圖上的 S 格。
// wishes 是每日小願望，每天早上從 minQuest（已完成幾個委託）達標的項目裡抽一個。
// firstGift 是第一次見面時送的東西；affinityRecipes 是好感度到 at 時教的配方。
// profile 是圖鑑的介紹；voice 是說話音效的基準音高（Hz）；nightOnly 的精靈只在 18:00 以後出現。
export const SPIRITS = {
  lumi: {
    name: '露米',
    region: 'sun',
    x: 17,
    y: 12,
    color: '#F2C14E',
    voice: 660,
    profile: '曦光林地的精靈。開朗、話多，是最早認出守林人的那一個。',
    likes: ['goldtomato', 'lightsilk'],
    greeting: [
      '咦？那個斗篷……是守林人！真的是你！我就知道你會回來，我跟大家說過好多次了，雖然大家都睡著了。',
      '我是露米，住在曦光林地的精靈。你不在的時候這裡枯得好厲害，連我的光都變淡了。'
    ],
    waiting: ['今天先這樣！森林也要慢慢來嘛。明天早上再來找我，我想好下一件事了。'],
    talks: [
      '今天的風聞起來有一點點甜，你聞到了嗎？我覺得是麥子的味道。',
      '你種下去的地方，土的顏色變亮了喔。我每天都偷偷去看。',
      '以前這裡的早晨全都是金色的。不是比喻，是真的金色！'
    ],
    giftLiked: '哇！這個！你怎麼知道我最喜歡這個？你一定是偷偷問過誰了對不對！',
    giftPlain: '謝謝你！我會好好收著的。',
    wishThanks: '就是這個！今天的願望實現了，謝謝你～',
    wishes: [
      { need: { item: 'dew', qty: 2 }, line: '今天早上的露水好亮，可以帶 2 滴給我看嗎？', rewards: { seed_dawnwheat: 2 }, minQuest: 0 },
      { need: { item: 'twig', qty: 3 }, line: '我想用枯枝搭一個小小的瞭望台，要 3 根！', rewards: { stone: 2 }, minQuest: 0 },
      { need: { item: 'dawnwheat', qty: 2 }, line: '突然好想聞麥子的味道……2 束就好！', rewards: { dew: 1 }, minQuest: 0 },
      { need: { item: 'stone', qty: 3 }, line: '幫我找 3 顆石子好不好？我要排成太陽的形狀。', rewards: { twig: 2 }, minQuest: 0 },
      { need: { item: 'goldtomato', qty: 1 }, line: '金鈴番茄！我想聽它響一下。', rewards: { seed_goldtomato: 1 }, minQuest: 1 },
      { need: { item: 'sunlotus', qty: 1 }, line: '今天想把向日蓮放在我旁邊一起曬太陽。', rewards: { lightsilk: 1 }, minQuest: 2 }
    ]
  },
  ren: {
    name: '漣',
    region: 'water',
    x: 16,
    y: 9,
    color: '#5DA9E9',
    voice: 440,
    profile: '漣水澤的精靈。溫柔、慢條斯理，說話像水面一樣平靜。',
    likes: ['ripplemelon', 'dew'],
    firstGift: { seed_dewbean: 6 },
    affinityRecipes: [{ at: 60, recipe: 'can3' }],
    greeting: [
      '……啊，有人來了。是守林人呀。露米跟我說過，你會慢慢走到這裡來。',
      '我是漣，照顧這片水澤。這些露珠豆的種子給你，不急，慢慢種就好。'
    ],
    waiting: ['今天就到這裡吧。水面靜下來的時候，我再想想下一件事。明天見。'],
    talks: [
      '你聽，水底下有很小很小的聲音。那是種子在翻身。',
      '慢一點也沒關係的。水澤是用一整個季節，才慢慢乾掉的。',
      '露米昨天又在說你的事了。她說話好快，我只聽懂一半。'
    ],
    giftLiked: '……這個，我很喜歡。謝謝你記得。',
    giftPlain: '謝謝。我會放在水邊，讓它曬曬月光。',
    wishThanks: '是這個呢。謝謝你，今天的水面會很平靜。',
    wishes: [
      { need: { item: 'dew', qty: 3 }, line: '今天想收集一點露水……3 滴就好。', rewards: { seed_dewbean: 2 }, minQuest: 0 },
      { need: { item: 'dewbean', qty: 2 }, line: '露珠豆煮湯很好喝。2 顆，可以嗎？', rewards: { dew: 2 }, minQuest: 0 },
      { need: { item: 'stone', qty: 2 }, line: '我想在水邊排兩顆石頭，讓小魚有地方休息。', rewards: { twig: 2 }, minQuest: 0 },
      { need: { item: 'ripplemelon', qty: 1 }, line: '漣漪瓜……聽說敲起來像水滴的聲音。', rewards: { seed_ripplemelon: 1 }, minQuest: 1 },
      { need: { item: 'mistalgae', qty: 1 }, line: '如果有青霧藻，水會變得更清澈一點。', rewards: { lightsilk: 1 }, minQuest: 2 }
    ]
  },
  mossold: {
    name: '苔老',
    region: 'earth',
    x: 15,
    y: 10,
    color: '#A47551',
    voice: 220,
    profile: '苔根丘的精靈。年長、寡言，記得森林裡最多的往事。',
    likes: ['stonetuber', 'moss'],
    firstGift: { seed_mossshroom: 6 },
    affinityRecipes: [{ at: 60, recipe: 'hoe3' }],
    greeting: [
      '……守林人。比我記得的，矮了一點。',
      '我是苔老。土會記得所有事。種吧，苔心菇的種子，拿去。'
    ],
    waiting: ['明天。'],
    talks: [
      '根往下長，比往上長慢。這樣才站得穩。',
      '這座丘陵，以前比現在高。',
      '……漣說你很勤快。嗯。'
    ],
    giftLiked: '……嗯。好東西。',
    giftPlain: '嗯，收下了。',
    wishThanks: '嗯。就是這個。',
    wishes: [
      { need: { item: 'stone', qty: 3 }, line: '石子，三顆。', rewards: { seed_mossshroom: 2 }, minQuest: 0 },
      { need: { item: 'twig', qty: 3 }, line: '枯枝。三根。要生火。', rewards: { stone: 2 }, minQuest: 0 },
      { need: { item: 'mossshroom', qty: 2 }, line: '苔心菇，兩朵。老骨頭需要一點滋味。', rewards: { moss: 1 }, minQuest: 0 },
      { need: { item: 'stonetuber', qty: 1 }, line: '石根薯。想看看今年的土好不好。', rewards: { seed_stonetuber: 1 }, minQuest: 1 },
      { need: { item: 'moss', qty: 2 }, line: '苔絨兩團。舖在樹根旁邊。', rewards: { twig: 3 }, minQuest: 2 }
    ]
  },
  nok: {
    name: '諾克',
    region: 'moon',
    x: 17,
    y: 9,
    color: '#8E7DBE',
    voice: 540,
    nightOnly: true,
    profile: '月影谷的精靈。害羞，只在夜晚現身，總是躲在月光照不到的地方。',
    likes: ['silverberry', 'moondust'],
    firstGift: { seed_nightbell: 6 },
    greeting: [
      '……！啊，你、你看得到我？……對不起，我不是故意躲起來的。',
      '我是諾克。月影谷……只有晚上才醒著。這是夜鈴花的種子。要、要在天黑以後澆水，白天澆的它不喝。'
    ],
    waiting: ['今天……就這樣。明天晚上，我會在這裡。'],
    talks: [
      '月光照到的地方，影子會變得很溫柔。……我比較喜歡影子。',
      '露米白天好亮。我只敢在她睡著以後，偷偷去看她種的花。',
      '星星是很久很久以前的光，走了很遠的路才到這裡。……跟你有點像。'
    ],
    giftLiked: '……這、這個，可以給我嗎？……謝謝。我會一直留著。',
    giftPlain: '謝謝……我會放在月光照得到的地方。',
    wishThanks: '……嗯，就是這個。謝謝你，今晚的月亮會很圓。',
    wishes: [
      { need: { item: 'moondust', qty: 2 }, line: '我想……收集一點月塵。2 份就好。', rewards: { seed_nightbell: 2 }, minQuest: 0 },
      { need: { item: 'twig', qty: 3 }, line: '想用枯枝搭一個小窩……3 根，可以嗎？', rewards: { moondust: 1 }, minQuest: 0 },
      { need: { item: 'nightbell', qty: 2 }, line: '夜鈴花……2 朵。我想聽它們一起響。', rewards: { stone: 2 }, minQuest: 0 },
      { need: { item: 'dew', qty: 2 }, line: '早上的露水……我從來沒看過。可以留 2 滴給我嗎？', rewards: { moondust: 2 }, minQuest: 0 },
      { need: { item: 'silverberry', qty: 1 }, line: '銀月莓，一顆就好。……我想放在枕頭旁邊。', rewards: { seed_silverberry: 1 }, minQuest: 1 },
      { need: { item: 'starlamp', qty: 1 }, line: '如果有星燈果……今晚就不用怕黑了。', rewards: { lightsilk: 1 }, minQuest: 2 }
    ]
  }
};
