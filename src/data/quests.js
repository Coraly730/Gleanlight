// 精靈 id → 依序解鎖的主線委託。
// needs 每一項三選一：item 指定物品；element 任意該元素作物；crafted 做過幾件製作物（不收走）。
// rewards.items 是物品 id → 數量，rewards.recipes 是配方 id。
export const QUESTS = {
  lumi: [
    {
      type: 'open',
      title: '第一口陽光',
      needs: [{ element: 'sun', qty: 5, label: '任意陽光作物' }],
      ask: ['可以幫我帶 5 個陽光作物來嗎？什麼都好！鋤地、播種、澆水，有水的時候它就會慢慢長大。'],
      done: ['好香！森林好久沒有聞到這個味道了。這些種子給你，金鈴番茄，搖起來會響喔！'],
      rewards: { items: { seed_goldtomato: 4 } }
    },
    {
      type: 'exact',
      title: '金鈴與枯枝',
      needs: [{ item: 'goldtomato', qty: 3 }, { item: 'twig', qty: 6 }],
      ask: ['我想做一個會響的小風鈴！需要 3 個金鈴番茄和 6 根枯枝。枯枝在地上的採集點就撿得到，每天位置都不一樣喔。'],
      done: ['成功了！你聽！……好啦它不太響。這是向日蓮的種子，還有我記得的澆水壺改良方法，去工作台試試看！'],
      rewards: { items: { seed_sunlotus: 3 }, recipes: ['can2'] }
    },
    {
      type: 'open',
      title: '守林人的手藝',
      needs: [{ crafted: true, qty: 1, label: '做出任意製作物' }],
      ask: ['你以前什麼都做得出來！用家裡的工作台做一件東西給我看看嘛。露水只有早上才採得到喔。'],
      done: ['哇，你的手還記得！那我也想起來一件事了：聚光鏡的做法。別的地方用得到，我覺得啦！'],
      rewards: { recipes: ['sunlens'] }
    },
    {
      type: 'exact',
      title: '向日的光',
      needs: [{ item: 'sunlotus', qty: 2 }, { item: 'lightsilk', qty: 3 }],
      ask: ['最後一件事：我需要 2 朵向日蓮和 3 束光絲。向日蓮收成時會留下光絲，它長得比較慢，在光斑裡澆水會多收一點。'],
      done: [
        '……好亮。謝謝你，守林人。曦光林地醒過來了。',
        '有件事我一直想說：你小時候，常常來這裡曬太陽。等我們再熟一點，我就全部告訴你！'
      ],
      rewards: {}
    }
  ],
  ren: [
    {
      type: 'open',
      title: '水澤的第一份收成',
      needs: [{ element: 'water', qty: 5, label: '任意水作物' }],
      ask: ['可以……帶 5 個水作物給我嗎？什麼都可以。水邊的土比較好種，慢慢來。'],
      done: ['謝謝你。水澤好像比較有精神了。這是漣漪瓜的種子，它長得慢一點，但很好看。'],
      rewards: { items: { seed_ripplemelon: 4 } }
    },
    {
      type: 'exact',
      title: '一池清水',
      needs: [{ item: 'ripplemelon', qty: 3 }, { item: 'dew', qty: 4 }],
      ask: ['我想把一個小池子清乾淨。需要 3 個漣漪瓜和 4 滴露水。漣漪瓜收成時，也會滴下露水喔。'],
      done: ['……池底看得見了。這是青霧藻的種子。它只肯長在水邊，是個怕寂寞的孩子。'],
      rewards: { items: { seed_mistalgae: 3 } }
    },
    {
      type: 'open',
      title: '想念陽光',
      needs: [{ element: 'sun', qty: 4, label: '任意陽光作物' }],
      ask: ['露米常說陽光的味道。我……也想知道。可以帶 4 個陽光作物來嗎？在這裡種的話，要有聚光鏡才長得好。'],
      done: ['原來是這樣暖的味道。謝謝。作為回禮，教你做集水器，放在旁邊，別的地方也能種水作物。'],
      rewards: { recipes: ['waterpump'] }
    },
    {
      type: 'exact',
      title: '霧的盡頭',
      needs: [{ item: 'mistalgae', qty: 2 }, { item: 'dew', qty: 3 }],
      ask: ['最後一件事。2 份青霧藻、3 滴露水。我想讓霧散開，看看水澤原本的樣子。'],
      done: [
        '……啊。是這個樣子的。謝謝你，守林人。',
        '你離開的那一晚，水面映出一道很亮的光。……等你再常來一點，我就說給你聽。'
      ],
      rewards: {}
    }
  ],
  mossold: [
    {
      type: 'open',
      title: '土的味道',
      needs: [{ element: 'earth', qty: 5, label: '任意土作物' }],
      ask: ['土作物，五個。什麼都行。'],
      done: ['嗯。土還活著。石根薯的種子，拿去。'],
      rewards: { items: { seed_stonetuber: 4 } }
    },
    {
      type: 'exact',
      title: '老樹的工具',
      needs: [{ item: 'stonetuber', qty: 3 }, { item: 'moss', qty: 3 }],
      ask: ['石根薯三個，苔絨三團。苔絨從苔心菇來。'],
      done: ['好。古木苗的種子，長得很慢。還有，你的鋤頭太費力了，照這個改。'],
      rewards: { items: { seed_ancientsapling: 3 }, recipes: ['hoe2'] }
    },
    {
      type: 'open',
      title: '水的記憶',
      needs: [{ element: 'water', qty: 4, label: '任意水作物' }],
      ask: ['這座丘陵很久沒下雨了。帶四個水作物來，讓土想起水。'],
      done: ['……嗯。土想起來了。沃土壺的做法，教你。放在別的地方，土作物也長得出來。'],
      rewards: { recipes: ['soilpot'] }
    },
    {
      type: 'exact',
      title: '古木的根',
      needs: [{ item: 'ancientsapling', qty: 1 }, { item: 'twig', qty: 6 }],
      ask: ['古木苗一棵，枯枝六根。最後一件。'],
      done: [
        '……這棵樹，我等很久了。',
        '你小時候，在古木下睡著過。……以後再說。'
      ],
      rewards: {}
    }
  ],
  nok: [
    {
      type: 'open',
      title: '夜裡的第一朵花',
      needs: [{ element: 'moon', qty: 5, label: '任意月光作物' }],
      ask: ['可、可以帶 5 個月光作物給我嗎？……記得，天黑以後才澆水。晚上澆過的地，會一直濕到隔天晚上。'],
      done: ['……好香。月影谷好久沒有花開的聲音了。這是銀月莓的種子，收成的時候會掉下月塵。'],
      rewards: { items: { seed_silverberry: 4 } }
    },
    {
      type: 'exact',
      title: '銀色的小路',
      needs: [{ item: 'silverberry', qty: 3 }, { item: 'moondust', qty: 4 }],
      ask: ['我想……把山谷的小路照亮一點。3 顆銀月莓、4 份月塵。月塵晚上才撿得到。'],
      done: ['……亮了一點點。這是星燈果的種子，它長得很慢，可是成熟以後，會自己發光。'],
      rewards: { items: { seed_starlamp: 3 } }
    },
    {
      type: 'open',
      title: '土的溫度',
      needs: [{ element: 'earth', qty: 4, label: '任意土作物' }],
      ask: ['苔老說……土作物抱起來是暖的。可以帶 4 個給我嗎？我、我一直很想知道。'],
      done: ['真的是暖的……謝謝。月光燈的做法，給你。放在旁邊，別的地方也種得出月光作物。'],
      rewards: { recipes: ['moonlamp'] }
    },
    {
      type: 'exact',
      title: '一盞星燈',
      needs: [{ item: 'starlamp', qty: 1 }, { item: 'moondust', qty: 3 }],
      ask: ['最後……我想點一盞燈。1 顆星燈果、3 份月塵。'],
      done: [
        '……好亮。原來，我也可以不用躲起來。',
        '那天晚上……其實我也在。等我再勇敢一點，我會告訴你。'
      ],
      rewards: {}
    }
  ]
};
