'use strict';
/* ごほうびの しくみ(2026-12-09 ノブさんの答えから)
   - 日本一周の絵はがき: 6面クリアごとに 次の県へ。47県で282面、300面で「日本一周」。そのあとは 次の章として ずっと続く
   - 季節のイベント: 期間中のクリア1回で かざりが1つ。期限までに完成すると「限定」のカード。
     間に合わなかった分は、次のイベントに そのまま 引きつぐ(終わったイベントは 閉じる)
   - なかまの庭: 1面クリアごとに 花や家が1つ ふえて、動物の なかまが 遊びにくる
   古い iPhone でも動くように、var と function だけで書く。 */
var Rewards = (function () {
  /* ── 日本一周 ── */
  var STEP = 6, CHAPTER = 300;
  var PREFS = [
    ['北海道', 'ラベンダー畑の丘', '💜'], ['青森', 'りんご畑と岩木山', '🍎'], ['岩手', '浄土ヶ浜の白い岩', '🌊'], ['宮城', '松島の島々', '🏝️'],
    ['秋田', '竿燈まつりの灯り', '🏮'], ['山形', '蔵王の樹氷', '❄️'], ['福島', '鶴ヶ城と桜', '🏯'], ['茨城', 'ネモフィラの丘', '💙'],
    ['栃木', '華厳の滝と紅葉', '🍁'], ['群馬', '草津温泉の湯畑', '♨️'], ['埼玉', '川越の蔵の町', '🔔'], ['千葉', '菜の花と海', '🌼'],
    ['東京', '夕やけの東京タワー', '🗼'], ['神奈川', '鎌倉の大仏', '🙏'], ['新潟', '夕日の棚田', '🌾'], ['富山', '海の向こうの立山', '🏔️'],
    ['石川', '兼六園の雪づり', '🌲'], ['福井', '東尋坊の崖', '🌊'], ['山梨', '富士山と五重塔', '🗻'], ['長野', '上高地の川と山', '⛰️'],
    ['岐阜', '雪の白川郷', '🏠'], ['静岡', '茶畑と富士山', '🍵'], ['愛知', '名古屋城の金のしゃちほこ', '🏯'], ['三重', '朝日の夫婦岩', '🌅'],
    ['滋賀', '琵琶湖の鳥居', '⛩️'], ['京都', '伏見稲荷の千本鳥居', '⛩️'], ['大阪', '大阪城と桜', '🌸'], ['兵庫', '白い姫路城', '🏯'],
    ['奈良', '奈良公園の鹿', '🦌'], ['和歌山', '那智の滝と三重塔', '💧'], ['鳥取', '鳥取砂丘', '🐫'], ['島根', '出雲大社の大しめ縄', '⛩️'],
    ['岡山', '倉敷の白壁の町', '🛶'], ['広島', '宮島の大鳥居', '⛩️'], ['山口', '錦帯橋', '🌉'], ['徳島', '鳴門のうず潮', '🌀'],
    ['香川', '夕日の父母ヶ浜', '🌇'], ['愛媛', 'みかん畑と瀬戸内海', '🍊'], ['高知', '四万十川の沈下橋', '🏞️'], ['福岡', '太宰府の梅', '🌸'],
    ['佐賀', '有田焼の町', '🏺'], ['長崎', '眼鏡橋', '🌉'], ['熊本', '熊本城', '🏯'], ['大分', '別府の湯けむり', '♨️'],
    ['宮崎', '高千穂峡', '🚣'], ['鹿児島', '桜島', '🌋'], ['沖縄', '青い海とシーサー', '🐚']
  ];
  /* 章(300面ごとの ひと区切り)。次の章の中身は あとから足せる(stops が空なら「じゅんび中」) */
  var CHAPTERS = [
    { id: 'japan', name: '日本一周', goalName: '日本一周 たっせい!', goalImg: 'img/goal-japan.jpg', goalEmoji: '🗾' },
    { id: 'next', name: 'つぎの旅', goalName: 'つぎの旅も たっせい!', goalImg: '', goalEmoji: '🌏' }
  ];
  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function hagakiImg(i) { return 'img/hagaki/' + pad2(i + 1) + '.jpg'; }
  /* n = クリアした面の数 → 旅の ようす */
  function tabi(n) {
    var ch = Math.floor(n / CHAPTER), inCh = n % CHAPTER;
    var chap = CHAPTERS[Math.min(ch, CHAPTERS.length - 1)];
    var got = ch === 0 ? Math.min(PREFS.length, Math.floor(inCh / STEP)) : PREFS.length;
    var next = null, left = 0;
    if (ch === 0) {
      if (got < PREFS.length) { next = PREFS[got]; left = (got + 1) * STEP - inCh; }
      else { next = [CHAPTERS[0].goalName.replace(' たっせい!', ''), 'ゴール', '🏁']; left = CHAPTER - inCh; }
    } else { next = null; left = CHAPTER - inCh; }
    return { chapter: ch, chap: chap, inCh: inCh, got: got, next: next, left: left, total: n };
  }
  /* 1面クリアしたとき: 新しく もらえた絵はがき・ゴール */
  function tabiGain(before, after) {
    var a = tabi(before), b = tabi(after), out = { newPref: -1, goal: false, chapter: b.chapter };
    if (b.chapter === 0 && b.got > a.got) out.newPref = b.got - 1;
    if (Math.floor(after / CHAPTER) > Math.floor(before / CHAPTER)) out.goal = true;
    return out;
  }

  /* ── 季節のイベント(日付は日本時間・終わりの日も ふくむ) ── */
  var EVENTS = [
    { id: 'xmas2026', name: 'クリスマスツリーを かざろう', short: 'クリスマス', icon: '🎄', start: '2026-12-09', end: '2026-12-25', goal: 25,
      base: 'img/event/xmas-base.jpg', done: 'img/event/xmas-done.jpg', unit: 'かざり', bg: '#1f6b45',
      items: ['🔴', '🔔', '🎁', '🟡', '🍭', '❄️', '🧦', '🎀', '🔵', '🕯️', '🍪', '🧸'], topItem: '⭐',
      area: { x0: 30, x1: 70, y0: 26, y1: 74, top: [50, 18] } },
    { id: 'shogatsu2027', name: 'お正月の かざりつけ', short: 'お正月', icon: '🎍', start: '2026-12-26', end: '2027-01-15', goal: 20,
      base: 'img/event/shogatsu-base.jpg', done: 'img/event/shogatsu-done.jpg', unit: 'おかざり', bg: '#b3322b',
      items: ['🍊', '🎍', '🌸', '🧧', '🪁', '🎴', '🍡', '🐟', '🎋', '🐑'], topItem: '🌅',
      area: { x0: 18, x1: 82, y0: 40, y1: 88, top: [50, 22] } },
    { id: 'setsubun2027', name: '節分の 豆まき', short: '節分', icon: '👹', start: '2027-01-16', end: '2027-02-03', goal: 15,
      base: '', done: '', unit: '豆', bg: '#7a4b1e', items: ['🫘', '🫘', '🫘', '🌰', '🍀'], topItem: '😊',
      area: { x0: 15, x1: 85, y0: 45, y1: 90, top: [50, 30] }, scene: '👹' },
    { id: 'hina2027', name: 'ひなまつり', short: 'ひなまつり', icon: '🎎', start: '2027-02-04', end: '2027-03-03', goal: 20,
      base: '', done: '', unit: 'かざり', bg: '#c94f7c', items: ['🌸', '🍡', '🏮', '🍑', '🌼', '🍬'], topItem: '🎎',
      area: { x0: 15, x1: 85, y0: 45, y1: 90, top: [50, 30] }, scene: '🎎' }
  ];
  function today() {
    var d = new Date(Date.now() + (9 * 60 + new Date().getTimezoneOffset()) * 60000);   // 日本の日付にそろえる
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
  }
  function active(dt) { dt = dt || today(); for (var i = 0; i < EVENTS.length; i++) if (EVENTS[i].start <= dt && dt <= EVENTS[i].end) return EVENTS[i]; return null; }
  function byId(id) { for (var i = 0; i < EVENTS.length; i++) if (EVENTS[i].id === id) return EVENTS[i]; return null; }
  function daysLeft(ev) {
    var a = today().split('-'), b = ev.end.split('-');
    return Math.round((Date.UTC(+b[0], b[1] - 1, +b[2]) - Date.UTC(+a[0], a[1] - 1, +a[2])) / 86400000) + 1;
  }
  /* いまのイベントに 合わせる。前のイベントが 未完成なら、進んだ分を 引きつぐ */
  function sync(S) {
    if (!S.ev) S.ev = { id: '', pts: 0, done: {}, carried: 0, from: '' };
    if (!S.ev.done) S.ev.done = {};
    var ev = active();
    if (!ev || S.ev.id === ev.id) return { ev: ev, carriedNow: false };
    var prev = byId(S.ev.id), carried = 0;
    if (prev && !S.ev.done[prev.id]) carried = Math.min(S.ev.pts || 0, ev.goal - 1);
    else if (!prev && S.ev.pts) carried = Math.min(S.ev.pts, ev.goal - 1);
    S.ev.from = prev && !S.ev.done[prev.id] && carried ? prev.short : '';
    S.ev.id = ev.id; S.ev.pts = carried; S.ev.carried = carried;
    return { ev: ev, carriedNow: carried > 0 };
  }
  /* 1面クリアしたとき */
  function evGain(S) {
    var s = sync(S), ev = s.ev;
    if (!ev || S.ev.done[ev.id]) return { ev: ev, added: false };
    S.ev.pts = (S.ev.pts || 0) + 1;
    var done = S.ev.pts >= ev.goal;
    if (done) {
      S.ev.done[ev.id] = today();
      if (!S.album) S.album = [];
      S.album.push({ id: ev.id, at: today() });
    }
    return { ev: ev, added: true, pts: S.ev.pts, done: done };
  }
  /* かざりの置き場所(イベントごとに いつも同じ) */
  function spots(ev) {
    var r = Sudoku.rng(Sudoku.hash32('spot:' + ev.id)), out = [], a = ev.area, tries = 0;
    while (out.length < ev.goal - 1 && tries < 2000) {
      tries++;
      var y = a.y0 + r() * (a.y1 - a.y0), t = (y - a.y0) / (a.y1 - a.y0);
      var half = (a.x1 - a.x0) / 2 * (ev.id.indexOf('xmas') === 0 ? 0.35 + 0.65 * t : 1);   // ツリーは 三角の中に
      var x = 50 + (r() * 2 - 1) * half;
      var ok = true;
      for (var k = 0; k < out.length; k++) { var dx = out[k][0] - x, dy = (out[k][1] - y) * 0.8; if (dx * dx + dy * dy < 70) { ok = false; break; } }
      if (ok) out.push([x, y]);
    }
    while (out.length < ev.goal - 1) out.push([a.x0 + r() * (a.x1 - a.x0), a.y0 + r() * (a.y1 - a.y0)]);
    out.push(a.top);
    return out;
  }

  /* ── なかまの庭 ── */
  var GARDEN = ['🌷', '🌼', '🌱', '🌻', '🍀', '🌳', '🌸', '🍄', '🪨', '🌾', '🏡', '🌺', '🌿', '⛲', '🪴', '🌹', '🌲', '🐞', '🦋', '🏠',
    '🌵', '🍓', '🎋', '🪻', '🚲', '🌴', '⛺', '🍉', '🏕️', '🪵', '🌽', '🥕', '🎡', '🛖', '🌈', '🍎', '🏮', '🎐', '🪷', '🗿'];
  var MAXG = 140;
  function gardenItem(i) { return GARDEN[i % GARDEN.length]; }
  function gardenSpots(n) {
    var r = Sudoku.rng(Sudoku.hash32('niwa')), out = [];
    for (var i = 0; i < Math.min(n, MAXG); i++) out.push([6 + r() * 88, 30 + r() * 64]);
    return out;
  }

  return {
    STEP: STEP, CHAPTER: CHAPTER, PREFS: PREFS, CHAPTERS: CHAPTERS, EVENTS: EVENTS, hagakiImg: hagakiImg, tabi: tabi, tabiGain: tabiGain,
    today: today, active: active, byId: byId, daysLeft: daysLeft, sync: sync, evGain: evGain, spots: spots,
    gardenItem: gardenItem, gardenSpots: gardenSpots, MAXG: MAXG
  };
})();
