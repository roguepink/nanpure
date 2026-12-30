'use strict';
/* なかまの庭 その2(2026-12-30 ノブさんの答え「重くならない程度に 全部。今まで集めた分も 直して」)
   - たね: 宝さがしマスで ひろう → 庭に 植える → クリア3面で 育つ(芽 → ふたば → 花・実)。10こ目ごとに 金のたね
   - 生きもの図鑑: 庭に ある物で、鳥・虫・けものが 遊びに来る。来たら 図鑑に のる(ヒントつき)
   - 季節: 本当の 日付で 冬・春・夏・秋に 着がえる(雪・花びら・落ち葉。少しだけ)
   鳥と トンボ・ホタルは 絵文字が ないので、その場で 小さな 絵(SVG)を 描く。画像は 読まない。
   古い iPhone でも動くように、var と function だけで書く。 */
var Niwa2 = (function () {
  /* ── たね ── z: 植える場所(0 もり・1 いけ・2 むら・3 花ばたけ・4 はたけ)。fruit: 木に なる 実や 花 */
  var SEEDS = [
    { k: 'himawari', name: 'ひまわり', e: '🌻', z: 3 },
    { k: 'ichigo', name: 'いちご', e: '🍓', z: 4 },
    { k: 'sakura', name: 'さくらの木', e: '🌳', fruit: '🌸', z: 0 },
    { k: 'tulip', name: 'チューリップ', e: '🌷', z: 3 },
    { k: 'suika', name: 'すいか', e: '🍉', z: 4 },
    { k: 'ringo', name: 'りんごの木', e: '🌳', fruit: '🍎', z: 4 },
    { k: 'hasu', name: 'はすの花', e: '🪷', z: 1 },
    { k: 'kabocha', name: 'かぼちゃ', e: '🎃', z: 4 },
    { k: 'mikan', name: 'みかんの木', e: '🌳', fruit: '🍊', z: 2 },
    { k: 'hibiscus', name: 'ハイビスカス', e: '🌺', z: 3 },
    { k: 'kinoko', name: 'きのこ', e: '🍄', z: 0 },
    { k: 'budou', name: 'ぶどう', e: '🍇', z: 4 },
    { k: 'tomato', name: 'トマト', e: '🍅', z: 4 },
    { k: 'bara', name: 'バラ', e: '🌹', z: 3 },
    { k: 'momo', name: 'ももの木', e: '🌳', fruit: '🍑', z: 2 },
    { k: 'nasu', name: 'なす', e: '🍆', z: 4 }
  ];
  var GROW = 3;   // 植えてから 3面で 育つ
  function seedOf(i) { return { s: SEEDS[i % SEEDS.length], gold: (i + 1) % 10 === 0 }; }
  /* 持っている たねを ぜんぶ 植える(n = いま クリアした面の数) */
  function plantAll(S, n) {
    var k = S.tane || 0, out = [];
    for (var j = 0; j < k; j++) { var i = S.plants.length; S.plants.push({ i: i, at: n }); out.push(seedOf(i)); }
    S.tane = 0;
    return out;
  }
  function growth(p, n) { var d = n - p.at; return d >= GROW ? 2 : d >= 1 ? 1 : 0; }   // 0 芽・1 ふたば・2 育った
  function grownList(S, n) { var o = []; (S.plants || []).forEach(function (p) { if (growth(p, n) === 2) o.push(seedOf(p.i)); }); return o; }
  /* このクリアで 育った たね */
  function justGrown(S, n) { var o = []; (S.plants || []).forEach(function (p) { if (n - p.at === GROW) o.push(seedOf(p.i)); }); return o; }

  /* ── 季節(日本の 日付) ── */
  function season(dt) {
    var m = +(dt || Rewards.today()).split('-')[1];
    return m === 12 || m <= 2 ? 'fuyu' : m <= 5 ? 'haru' : m <= 8 ? 'natsu' : 'aki';
  }
  var SEASON_NAME = { fuyu: '冬 ❄️', haru: '春 🌸', natsu: '夏 🌻', aki: '秋 🍁' };

  /* ── 鳥の絵(SVG)。c = [からだ, おなか, つばさ, あたま, くちばし, 目のまわり(なし は '')]・long = しっぽが 長い ── */
  function birdSvg(c, long) {
    return '<svg viewBox="0 0 64 56" width="44" height="38" aria-hidden="true">' +
      (long ? '<path d="M14 34 L0 44 L4 36 L0 30 Z" fill="' + c[2] + '"/>' : '<path d="M14 33 L3 38 L6 31 Z" fill="' + c[2] + '"/>') +
      '<ellipse cx="30" cy="33" rx="18" ry="13" fill="' + c[0] + '"/>' +
      '<ellipse cx="33" cy="38" rx="12" ry="8" fill="' + c[1] + '"/>' +
      '<path d="M18 30 Q28 22 38 31 Q28 38 18 30 Z" fill="' + c[2] + '"/>' +
      '<circle cx="45" cy="20" r="10" fill="' + c[3] + '"/>' +
      '<path d="M54 19 L62 21 L54 23 Z" fill="' + c[4] + '"/>' +
      (c[5] ? '<circle cx="48" cy="18" r="4" fill="' + c[5] + '"/>' : '') +
      '<circle cx="48" cy="18" r="2.2" fill="#1d1d1d"/><circle cx="48.8" cy="17.3" r=".8" fill="#fff"/>' +
      '<path d="M28 45 L27 52 M34 45 L35 52" stroke="#8a6a3a" stroke-width="2" stroke-linecap="round"/></svg>';
  }
  function tomboSvg() {
    return '<svg viewBox="0 0 64 40" width="46" height="29" aria-hidden="true">' +
      '<ellipse cx="22" cy="12" rx="14" ry="5" fill="#e6f4ff" opacity=".85" transform="rotate(-12 22 12)"/><ellipse cx="42" cy="12" rx="14" ry="5" fill="#e6f4ff" opacity=".85" transform="rotate(12 42 12)"/>' +
      '<ellipse cx="22" cy="24" rx="12" ry="4.5" fill="#e6f4ff" opacity=".85" transform="rotate(10 22 24)"/><ellipse cx="42" cy="24" rx="12" ry="4.5" fill="#e6f4ff" opacity=".85" transform="rotate(-10 42 24)"/>' +
      '<rect x="30" y="14" width="4" height="24" rx="2" fill="#e2452f"/><circle cx="32" cy="12" r="4.5" fill="#d23a24"/></svg>';
  }
  function hotaruSvg() {
    return '<svg viewBox="0 0 40 40" width="34" height="34" aria-hidden="true"><circle cx="20" cy="24" r="12" fill="#f7ff9a" opacity=".45"/>' +
      '<circle cx="20" cy="24" r="6" fill="#efff5a"/><ellipse cx="20" cy="14" rx="4" ry="6" fill="#3b3326"/><circle cx="20" cy="8" r="3" fill="#e2452f"/></svg>';
  }

  /* ── 遊びに来る 生きもの ──
     need(c): c.z[ゾーン] = そのゾーンの 物の数(植えて育った物も ふくむ)、c.g[種類] = 育った数、c.all = 庭の物の数
     s: 来る季節(なければ 一年中)。hint: まだ来ていないときの ヒント */
  var V = [
    { k: 'suzume', name: 'スズメ', z: 4, d: birdSvg(['#a8794b', '#efe2cc', '#7b5532', '#8a5a33', '#3a3a3a', '']), hint: 'はたけに 物が 3つ', need: function (c) { return c.z[4] >= 3; } },
    { k: 'kamo', name: 'カルガモ', z: 1, e: '🦆', hint: 'いけに 物が 2つ', need: function (c) { return c.z[1] >= 2; } },
    { k: 'chou', name: 'モンシロチョウ', z: 3, e: '🦋', s: 'haru natsu aki', hint: '花ばたけに 物が 5つ(冬は お休み)', need: function (c) { return c.z[3] >= 5; } },
    { k: 'shijuu', name: 'シジュウカラ', z: 0, d: birdSvg(['#6f8c8e', '#f4f4ef', '#5d6f74', '#1f1f22', '#2a2a2a', '#ffffff']), hint: 'もりに 物が 5つ', need: function (c) { return c.z[0] >= 5; } },
    { k: 'tentou', name: 'テントウムシ', z: 3, e: '🐞', hint: 'たねが 1つ 育つ', need: function (c) { return c.grown >= 1; } },
    { k: 'tsubame', name: 'ツバメ', z: 2, d: birdSvg(['#1f2a55', '#f6f2ea', '#18214a', '#c8342b', '#222', ''], true), s: 'haru natsu', hint: 'むらに 物が 3つ(春と 夏)', need: function (c) { return c.z[2] >= 3; } },
    { k: 'kawasemi', name: 'カワセミ', z: 1, d: birdSvg(['#1d8fc4', '#f08a3a', '#1576a8', '#1d8fc4', '#2b2b2b', '']), hint: 'いけに 物が 4つ', need: function (c) { return c.z[1] >= 4; } },
    { k: 'mejiro', name: 'メジロ', z: 0, d: birdSvg(['#9bb33c', '#e9e6c2', '#7f9a2c', '#a5bd3f', '#3a3a3a', '#ffffff']), hint: 'さくらの木か ももの木が 育つ', need: function (c) { return c.g.sakura || c.g.momo; } },
    { k: 'mitsubachi', name: 'ミツバチ', z: 3, e: '🐝', s: 'haru natsu aki', hint: 'ひまわりか バラが 育つ(冬は お休み)', need: function (c) { return c.g.himawari || c.g.bara; } },
    { k: 'hiyodori', name: 'ヒヨドリ', z: 4, d: birdSvg(['#8b8f99', '#c9c2b8', '#6e727c', '#7c808a', '#2b2b2b', '#a8573a'], true), hint: '実の なる木(りんご・みかん)が 育つ', need: function (c) { return c.g.ringo || c.g.mikan; } },
    { k: 'usagi', name: 'ノウサギ', z: 4, e: '🐇', hint: 'はたけに 物が 8つ', need: function (c) { return c.z[4] >= 8; } },
    { k: 'katatsumuri', name: 'カタツムリ', z: 3, e: '🐌', s: 'haru natsu', hint: '花ばたけに 物が 10(春と 夏)', need: function (c) { return c.z[3] >= 10; } },
    { k: 'uguisu', name: 'ウグイス', z: 0, d: birdSvg(['#8a8a4e', '#d8d4b0', '#6f7040', '#8f8f52', '#3a3a3a', '']), s: 'haru', hint: 'もりに 物が 8つ(春だけ)', need: function (c) { return c.z[0] >= 8; } },
    { k: 'tombo', name: 'アカトンボ', z: 1, d: tomboSvg(), s: 'natsu aki', hint: 'いけに 物が 5つ(夏と 秋)', need: function (c) { return c.z[1] >= 5; } },
    { k: 'hotaru', name: 'ホタル', z: 1, d: hotaruSvg(), s: 'natsu', hint: 'いけに はすの花(夏だけ)', need: function (c) { return c.g.hasu || c.lotus; } },
    { k: 'kabuto', name: 'カブトムシ', z: 0, e: '🪲', s: 'natsu', hint: 'もりに 物が 12(夏だけ)', need: function (c) { return c.z[0] >= 12; } },
    { k: 'jobi', name: 'ジョウビタキ', z: 2, d: birdSvg(['#5b4636', '#e9893a', '#3d2f25', '#b7b3ad', '#2a2a2a', '']), s: 'fuyu', hint: '庭の物が 20(冬だけ)', need: function (c) { return c.all >= 20; } },
    { k: 'tanuki', name: 'タヌキ', z: 0, e: '🦝', hint: 'もりに 物が 15', need: function (c) { return c.z[0] >= 15; } },
    { k: 'hakuchou', name: 'ハクチョウ', z: 1, e: '🦢', s: 'fuyu', hint: 'いけに 物が 8つ(冬だけ)', need: function (c) { return c.z[1] >= 8; } },
    { k: 'shika', name: 'シカ', z: 0, e: '🦌', hint: 'もりに 物が 25', need: function (c) { return c.z[0] >= 25; } },
    { k: 'inoshishi', name: 'イノシシ', z: 4, e: '🐗', hint: 'はたけに 物が 20', need: function (c) { return c.z[4] >= 20; } },
    { k: 'kinchou', name: '金の チョウ', z: 3, e: '🦋', gold: 1, hint: '金のたねが 育つ', need: function (c) { return c.gold >= 1; } }
  ];
  function byKey(k) { for (var i = 0; i < V.length; i++) if (V[i].k === k) return V[i]; return null; }
  function inSeason(v, se) { return !v.s || v.s.indexOf(se) >= 0; }
  /* 庭の ようすを 数える。zc = 物の ゾーンごとの 数(index.html の 並べ方から) */
  function counts(S, n, zc, lotus) {
    var c = { z: zc.slice(), g: {}, grown: 0, gold: 0, all: 0, lotus: lotus };
    (S.plants || []).forEach(function (p) {
      if (growth(p, n) !== 2) return;
      var o = seedOf(p.i); c.z[o.s.z]++; c.g[o.s.k] = (c.g[o.s.k] || 0) + 1; c.grown++; if (o.gold) c.gold++;
    });
    for (var i = 0; i < c.z.length; i++) c.all += c.z[i];
    return c;
  }
  /* 来られる 生きもので、まだ 図鑑に のっていない ものを のせる。max = 1回に のせる数(なし = ぜんぶ) */
  function visit(S, c, se, max) {
    var out = [];
    for (var i = 0; i < V.length; i++) {
      var v = V[i];
      if (S.visit[v.k] || !inSeason(v, se) || !v.need(c)) continue;
      S.visit[v.k] = Rewards.today(); out.push(v);
      if (max && out.length >= max) break;
    }
    return out;
  }
  /* いま 庭に 来ている 生きもの(図鑑に のっていて、季節が 合う) */
  function here(S, se) { var o = []; V.forEach(function (v) { if (S.visit[v.k] && inSeason(v, se)) o.push(v); }); return o; }
  function look(v) { return v.d || '<span class="ve">' + v.e + '</span>'; }

  return { SEEDS: SEEDS, GROW: GROW, seedOf: seedOf, plantAll: plantAll, growth: growth, grownList: grownList, justGrown: justGrown,
    season: season, SEASON_NAME: SEASON_NAME, V: V, byKey: byKey, inSeason: inSeason, counts: counts, visit: visit, here: here, look: look };
})();
