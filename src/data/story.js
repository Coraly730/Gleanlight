// 序章、教學、結局的文字。
// 序章每頁的 art 決定背景畫什麼（render/story.js）：light 光種、tide 灰潮、leave 離開、seed 落下的微光、wake 醒來。

export const PROLOGUE = [
  { art: 'light', text: '很久以前，森林的光來自一顆種子。陽光、水、土、月光在古木的根下交會，長出了光種。' },
  { art: 'tide', text: '有一年，吞食光的灰潮從森林外漫了進來。' },
  { art: 'leave', text: '年輕的守林人握著光種走出森林。灰潮聞到光，跟著守林人走了。森林失去光，枯萎、睡去，但沒有被吃掉。' },
  { art: 'seed', text: '很多年以後，一點微光落在森林邊緣，發了芽。' },
  { art: 'wake', text: '從芽裡醒來的你，什麼都不記得，只覺得——該回家了。' }
];

// 教學步驟依序完成。check 對應 systems/tutorial.js 的判斷；第一次見到露米時，她的開場白會接著教。
export const TUTORIAL = [
  { check: 'met', text: '走出家門，找到頭上有金色菱形的露米，站在她面前按空白鍵說話。' },
  { check: 'tilled', text: '選快捷列 1 的鋤頭，對著枯萎的土地按空白鍵鋤地。滑鼠點身邊的格子也可以。' },
  { check: 'sown', text: '選快捷列 3 的晨光麥種子，對著鋤好的地播種。' },
  { check: 'watered', text: '選快捷列 2 的澆水壺替種子澆水。有水的作物才會長大，隔天早上地會變乾。' },
  { check: 'harvested', text: '晨光麥要長 2 天，睡覺的時間也算。18:00 以後回家睡覺，作物頂端發光時就能收成。' }
];
export const TUTORIAL_DONE = '教學完成！接下來照露米的委託，讓森林一區一區醒過來吧。';

// 結局：四區都完全復甦後的第一個早上，在家門前播放。gather 是精靈聚集的位置（曦光林地的格子）。
// 收集齊四塊身世拼圖時，在最後一句之前插入 extra。speaker 為 null 是旁白，'all' 是四位精靈一起說。
export const ENDING = {
  stand: { region: 'sun', x: 12, y: 10, facing: 'down' },
  gather: { lumi: { x: 10, y: 11 }, ren: { x: 11, y: 12 }, mossold: { x: 13, y: 12 }, nok: { x: 14, y: 11 } },
  pages: [
    { speaker: null, text: '四個區域都醒過來了。森林恢復了原本的顏色。' },
    { speaker: 'lumi', text: '守林人！你看你看！整座森林都亮起來了！' },
    { speaker: 'ren', text: '水在流動了。……好久沒聽到這麼多聲音。' },
    { speaker: 'mossold', text: '……土會記得今天。' },
    { speaker: 'nok', text: '……白天，原來是這個樣子。我、我不躲了。' },
    { speaker: 'lumi', text: '那個……我們有話想對你說。準備好了嗎？一、二——' }
  ],
  extra: [
    { speaker: null, text: '四位精靈把各自守著的記憶，拼在一起。' },
    { speaker: 'lumi', text: '你小時候每天早上都在這裡接光。' },
    { speaker: 'ren', text: '你握著光種離開，讓灰潮跟著你走。' },
    { speaker: 'mossold', text: '你和灰潮一起耗盡。光種落回森林，重新長出了你。' },
    { speaker: 'nok', text: '你說過你會回來。……你真的回來了。' },
    { speaker: 'lumi', text: '所以啊，你不是最後的守林人喔。你是第一個回家的守林人！' }
  ],
  last: { speaker: 'all', text: '歡迎回家，守林人。' },
  card: {
    title: '拾光森林',
    subtitle: '感謝遊玩',
    note: '森林還在，你可以繼續照顧它。按空白鍵繼續'
  }
};
