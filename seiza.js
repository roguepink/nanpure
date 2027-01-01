'use strict';
/* 星座めぐり(2026-12-31 ノブさんの注文から)
   - ナンプレを 1回 クリアするごとに 星が 3つ。全部で 715こ・88星座(有名な星座から 順に 完成)
   - 星の 数は index.html が 出す(3 ×(いまの クリア数 − 出発点)。出発点 = この版を はじめて ひらいた日の クリア数)
   - この ファイルは 星座の 画面を ひらいたとき・クリアの 画面で 星を 見せるときだけ 読みこむ(はじめの 重さを ふやさない)
   - 3D は Canvas 2D で 自前で 投影する(どの 端末でも 動くように)。光は 前もって 作った 光の 絵を 足し算で 重ねる
   - 星の データは data/seiza/stars.json(HYG v4.1・CC BY-SA 4.0)、順番は order.json、お話は hanashi.json / tokubetsu.json(無くても こわれない)
   古い iPhone でも動くように、var と function だけで書く。 */
var Seiza = (function () {
  var TOTAL = 715, PER = 3, RAD = Math.PI / 180;
  var O = null, CONS = null, BG = null, H = null, T = null, loadWaits = null, textWaits = null;
  var api = null, root = null, flights = [], flyRaf = 0, flyCv = null, runTimer = 0, busy = false, alive = false;

  /* ── 読みこみ ── */
  function getJSON(url, ok, ng) {
    var x = new XMLHttpRequest();
    x.open('GET', url);
    x.onload = function () { if ((x.status >= 200 && x.status < 300) || (x.status === 0 && x.responseText)) { var d = null; try { d = JSON.parse(x.responseText); } catch (e) {} if (d) ok(d); else ng(); } else ng(); };
    x.onerror = ng; x.ontimeout = ng; x.timeout = 20000;
    try { x.send(); } catch (e) { ng(); }
  }
  function ready(cb, fail) {
    if (O) { cb(); return; }
    if (loadWaits) { loadWaits.push([cb, fail]); return; }
    loadWaits = [[cb, fail]];
    var got = 0, bad = false, od = null, sd = null;
    function done() {
      var w = loadWaits; loadWaits = null;
      if (bad || !od || !sd) { w.forEach(function (x) { if (x[1]) x[1](); }); return; }
      prepare(od, sd); w.forEach(function (x) { x[0](); });
    }
    getJSON('data/seiza/order.json', function (d) { od = d; if (++got === 2) done(); }, function () { bad = true; if (++got === 2) done(); });
    getJSON('data/seiza/stars.json', function (d) { sd = d; if (++got === 2) done(); }, function () { bad = true; if (++got === 2) done(); });
  }
  /* お話(書いている 途中でも、無くても よい)。お話は 演出・お話の ページで、カードの 文は カードで はじめて 読む */
  var tw = {};
  function loadText(key, url, cb) {
    if (key === 'H' ? H : T) { cb(); return; }
    if (tw[key]) { tw[key].push(cb); return; }
    tw[key] = [cb];
    function fin(d) { if (key === 'H') H = d && typeof d === 'object' ? d : {}; else T = d && typeof d === 'object' ? d : {}; var w = tw[key]; tw[key] = null; w.forEach(function (f) { f(); }); }
    getJSON(url, fin, function () { fin(null); });
  }
  function hanashi(cb) { loadText('H', 'data/seiza/hanashi.json', cb); }
  function tokubetsu(cb) { loadText('T', 'data/seiza/tokubetsu.json', cb); }
  function texts(cb) { hanashi(function () { tokubetsu(cb); }); }
  function prepare(od, sd) {
    CONS = sd.cons; BG = sd.bg || [];
    O = [];
    var at = 0;
    (od.order || []).forEach(function (o, i) {
      var c = CONS[o.id]; if (!c) return;
      var n = c.stars.length, ord = [];
      for (var k = 0; k < n; k++) ord.push(k);
      ord.sort(function (a, b) { return c.stars[a][3] - c.stars[b][3]; });   // 明るい星から 席に 入る
      O.push({ i: O.length, id: o.id, ja: o.ja, en: o.en || c.en, n: n, start: at, end: at + n, seat: ord, c: c });
      at += n;
    });
    TOTAL = at;
  }

  /* ── 数 ── */
  function consAt(n) { for (var i = 0; i < O.length; i++) if (O[i].end > n) return i; return O.length - 1; }
  function doneCount(n) { var k = 0; for (var i = 0; i < O.length; i++) if (O[i].end <= n) k++; return k; }
  function leftClears(n) { return Math.ceil(Math.max(0, TOTAL - n) / PER); }
  /* クリアの 画面用: before → after で 何が おきたか */
  function gain(before, after) {
    var ci = consAt(Math.max(0, after - 1)), o = O[ci], got = Math.min(o.n, Math.max(0, after - o.start));
    var done = [];
    for (var i = 0; i < O.length; i++) if (O[i].end > before && O[i].end <= after) done.push(O[i]);
    return { o: o, got: got, done: done, all: after >= TOTAL };
  }

  /* ── ベクトル ── */
  function vec(ra, de) { var a = ra * RAD, d = de * RAD, c = Math.cos(d); return [c * Math.cos(a), c * Math.sin(a), Math.sin(d)]; }
  function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
  function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
  function norm(a) { var l = Math.sqrt(dot(a, a)) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }
  function add(a, b, k) { return [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k]; }
  function mul(a, k) { return [a[0] * k, a[1] * k, a[2] * k]; }
  function rot(v, k, a) {   // ロドリゲスの 回転
    var c = Math.cos(a), s = Math.sin(a), kv = cross(k, v), d = dot(k, v) * (1 - c);
    return [v[0] * c + kv[0] * s + k[0] * d, v[1] * c + kv[1] * s + k[1] * d, v[2] * c + kv[2] * s + k[2] * d];
  }
  function basis(f) {
    var e = cross([0, 0, 1], f);
    if (Math.sqrt(dot(e, e)) < 1e-6) e = [0, 1, 0];
    e = norm(e);
    var R = mul(e, -1), U = norm(cross(f, e));   // 空を 見上げるので 東が 左
    return { f: f, R: R, U: U };
  }
  function tan2(b, v) { var z = dot(v, b.f); return z > 0.02 ? [dot(v, b.R) / z, dot(v, b.U) / z] : null; }
  /* 星座の 正面(形の まん中)を 決める */
  function frameOf(o) {
    if (o.fr) return o.fr;
    var vs = o.c.stars.map(function (s) { return vec(s[0], s[1]); }), f = [0, 0, 0];
    vs.forEach(function (v) { f = add(f, v, 1); });
    f = norm(f);
    var b, box;
    for (var it = 0; it < 3; it++) {
      b = basis(f); box = [1e9, 1e9, -1e9, -1e9];
      vs.forEach(function (v) { var t = tan2(b, v); if (!t) return; box[0] = Math.min(box[0], t[0]); box[1] = Math.min(box[1], t[1]); box[2] = Math.max(box[2], t[0]); box[3] = Math.max(box[3], t[1]); });
      f = norm(add(add(f, b.R, (box[0] + box[2]) / 2), b.U, (box[1] + box[3]) / 2));
    }
    b = basis(f); box = [1e9, 1e9, -1e9, -1e9];
    var pts = vs.map(function (v) { var t = tan2(b, v) || [0, 0]; box[0] = Math.min(box[0], t[0]); box[1] = Math.min(box[1], t[1]); box[2] = Math.max(box[2], t[0]); box[3] = Math.max(box[3], t[1]); return t; });
    o.fr = { b: b, vs: vs, pts: pts, box: box };
    return o.fr;
  }
  /* 2D の 形(ケース・一覧・カード用)。w×h の 中に pad を あけて おさめる */
  function fit2d(o, w, h, pad) {
    var fr = frameOf(o), bx = fr.box, bw = Math.max(1e-3, bx[2] - bx[0]), bh = Math.max(1e-3, bx[3] - bx[1]);
    var k = Math.min((w - pad * 2) / bw, (h - pad * 2) / bh), cx = w / 2, cy = h / 2, mx = (bx[0] + bx[2]) / 2, my = (bx[1] + bx[3]) / 2;
    return fr.pts.map(function (t) { return [cx + (t[0] - mx) * k, cy - (t[1] - my) * k]; });
  }

  /* ── 星の 色(色指数 B-V から) ── */
  var BV = [[-0.4, [155, 176, 255]], [0.0, [202, 215, 255]], [0.3, [248, 247, 255]], [0.6, [255, 244, 234]], [0.9, [255, 226, 190]], [1.2, [255, 204, 150]], [1.6, [255, 170, 110]], [2.0, [255, 140, 90]]];
  function bvRGB(bv) {
    if (bv == null || isNaN(bv)) bv = 0.6;
    if (bv <= BV[0][0]) return BV[0][1];
    for (var i = 1; i < BV.length; i++) if (bv <= BV[i][0]) {
      var a = BV[i - 1], b = BV[i], t = (bv - a[0]) / (b[0] - a[0]);
      return [Math.round(a[1][0] + (b[1][0] - a[1][0]) * t), Math.round(a[1][1] + (b[1][1] - a[1][1]) * t), Math.round(a[1][2] + (b[1][2] - a[1][2]) * t)];
    }
    return BV[BV.length - 1][1];
  }
  function bvBucket(bv) { if (bv == null || isNaN(bv)) bv = 0.6; for (var i = 0; i < BV.length; i++) if (bv <= BV[i][0] + 0.15) return i; return BV.length - 1; }
  function rgb(c, a) { return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + (a == null ? 1 : a) + ')'; }
  function colorName(bv) { return bv < 0 ? '青白い' : bv < 0.3 ? '白い' : bv < 0.6 ? 'うす黄色の' : bv < 1.0 ? '黄色っぽい' : bv < 1.4 ? 'だいだい色の' : '赤い'; }

  /* ── 星の 名前(カタカナ)。お話の ファイルに 名前が あれば そちらを 使う ── */
  var KANA = {};
  ('Sirius:シリウス|Canopus:カノープス|Arcturus:アークトゥルス|Vega:ベガ|Capella:カペラ|Rigel:リゲル|Procyon:プロキオン|Betelgeuse:ベテルギウス|Achernar:アケルナル|Hadar:ハダル|' +
   'Altair:アルタイル|Acrux:アクルックス|Aldebaran:アルデバラン|Antares:アンタレス|Spica:スピカ|Pollux:ポルックス|Fomalhaut:フォーマルハウト|Deneb:デネブ|Mimosa:ミモザ|Regulus:レグルス|' +
   'Adhara:アダーラ|Castor:カストル|Gacrux:ガクルックス|Shaula:シャウラ|Bellatrix:ベラトリックス|Elnath:エルナト|Miaplacidus:ミアプラキドゥス|Alnilam:アルニラム|Alnitak:アルニタク|Mintaka:ミンタカ|' +
   'Saiph:サイフ|Meissa:メイサ|Alioth:アリオト|Dubhe:ドゥーベ|Merak:メラク|Phecda:フェクダ|Megrez:メグレズ|Mizar:ミザール|Alkaid:アルカイド|Polaris:ポラリス(北極星)|' +
   'Kochab:コカブ|Pherkad:フェルカド|Mirfak:ミルファク|Algol:アルゴル|Wezen:ウェズン|Sargas:サルガス|Kaus Australis:カウス・アウストラリス|Avior:アヴィオール|Menkalinan:メンカリナン|Atria:アトリア|' +
   'Alhena:アルヘナ|Peacock:ピーコック|Mirzam:ミルザム|Alphard:アルファルド|Hamal:ハマル|Algieba:アルギエバ|Diphda:ディフダ|Nunki:ヌンキ|Menkent:メンケント|Mirach:ミラク|' +
   'Alpheratz:アルフェラッツ|Rasalhague:ラス・アルハゲ|Denebola:デネボラ|Almach:アルマク|Alphecca:アルフェッカ|Markab:マルカブ|Scheat:シェアト|Algenib:アルゲニブ|Enif:エニフ|Sadr:サドル|' +
   'Albireo:アルビレオ|Thuban:トゥバン|Eltanin:エルタニン|Rastaban:ラスタバン|Zubenelgenubi:ズベン・エル・ゲヌビ|Zubeneschamali:ズベン・エス・カマリ|Unukalhai:ウヌクアルハイ|Cor Caroli:コル・カロリ|Vindemiatrix:ビンデミアトリックス|Porrima:ポリマ|' +
   'Zosma:ゾスマ|Chertan:シェルタン|Tarazed:タラゼド|Alshain:アルシャイン|Sheliak:シェリアク|Sulafat:スラファト|Ruchbah:ルクバー|Caph:カフ|Schedar:シェダル|Segin:セギン|' +
   'Sadalmelik:サダルメリク|Sadalsuud:サダルスウド|Skat:スカト|Mira:ミラ|Menkar:メンカル|Arneb:アルネブ|Nihal:ニハル|Gomeisa:ゴメイサ|Aludra:アルドラ|Furud:フルド|' +
   'Suhail:スハイル|Alnair:アルナイル|Ankaa:アンカー|Acamar:アカマル|Cursa:クルサ|Sabik:サビク|Izar:イザール|Muphrid:ムフリッド|Seginus:セギヌス|Nekkar:ネッカル|' +
   'Kornephoros:コルネフォロス|Sheratan:シェラタン|Mesarthim:メサルティム|Deneb Algedi:デネブ・アルゲディ|Algedi:アルゲディ|Dabih:ダビー|Nashira:ナシラ|Acrab:アクラブ|Dschubba:ジュバ|Atlas:アトラス|' +
   'Errai:エライ|Alderamin:アルデラミン|Alfirk:アルフィルク|Rotanev:ロタネブ|Sualocin:スアロキン|Tejat:テジャト|Mebsuta:メブスタ|Wasat:ワサト|Propus:プロプス|Alzirr:アルジル|' +
   'Asellus Borealis:アセルス・ボレアリス|Asellus Australis:アセルス・アウストラリス|Acubens:アクベンス|Tarf:タルフ|Alkes:アルケス|Gienah:ギェナー|Algorab:アルゴラブ|Kraz:クラズ|Rigil Kentaurus:リギル・ケンタウルス|Ascella:アスケラ|' +
   'Kaus Media:カウス・メディア|Kaus Borealis:カウス・ボレアリス|Albaldah:アルバルダー|Rukbat:ルクバト|Sadachbia:サダクビア|Matar:マタル|Homam:ホマム|Biham:ビハム|Baten Kaitos:バテン・カイトス|Alrescha:アルレシャ|' +
   'Talitha:タリタ|Tania Borealis:タニア・ボレアリス|Tania Australis:タニア・アウストラリス|Muscida:ムスキダ|Adhafera:アダフェラ|Rasalas:ラサラス|Aljanah:アルジャナー|Zaniah:ザニア|Heze:ヘゼ|Syrma:シルマ|' +
   'Brachium:ブラキウム|Zubenelhakrabi:ズベン・エル・アクラビ|Yed Prior:イェド・プリオル|Yed Posterior:イェド・ポステリオル|Cebalrai:ケバルライ|Kitalpha:キタルファ|Sadalbari:サダルバリ|Alpherg:アルフェルグ|Phact:ファクト|Wazn:ワズン|' +
   'Markeb:マルケブ|Aspidiske:アスピディスケ|Naos:ナオス|Grumium:グルミウム|Edasich:エダシク|Giausar:ギアウサル|Yildun:イルドゥン|Alya:アルヤ|Okab:オカブ|Albali:アルバリ|' +
   'Menkib:メンキブ|Atik:アティク|Ain:アイン|Diadem:ディアデム|Azha:アザー|Tabit:タビト|Sham:シャム|Anser:アンセル|Altais:アルタイス|Alchiba:アルキバ|Alnasl:アルナスル|' +
   'Hassaleh:ハッサレー|Ancha:アンカ|Alsephina:アルセフィナ|Alsciaukat:アルシャウカト|Theemin:テーミン|Beemim:ベーミム|Sarin:サリン|Mothallah:モサラー|Kang:カン|Polis:ポリス').split('|').forEach(function (p) { var k = p.split(':'); KANA[k[0]] = k[1]; });
  var GREEK = { Alp: 'α', Bet: 'β', Gam: 'γ', Del: 'δ', Eps: 'ε', Zet: 'ζ', Eta: 'η', The: 'θ', Iot: 'ι', Kap: 'κ', Lam: 'λ', Mu: 'μ', Nu: 'ν', Xi: 'ξ', Omi: 'ο', Pi: 'π', Rho: 'ρ', Sig: 'σ', Tau: 'τ', Ups: 'υ', Phi: 'φ', Chi: 'χ', Psi: 'ψ', Ome: 'ω' };
  function hoshiOf(o) { var h = H && H[o.id]; return h && h.hoshi && h.hoshi.length ? h.hoshi : null; }
  function starName(o, k) {
    var s = o.c.stars[k], hs = hoshiOf(o);
    if (hs) for (var i = 0; i < hs.length; i++) if (hs[i].hip && +hs[i].hip === +s[6] && hs[i].name) return String(hs[i].name);
    var n = s[5] || '';
    if (KANA[n]) return KANA[n];
    var g = n.split('-');
    if (GREEK[g[0]]) return GREEK[g[0]] + (g[1] ? g[1] : '') + '星';
    return '';
  }
  function ly(d) { return d < 100 ? Math.round(d) : d < 1000 ? Math.round(d / 10) * 10 : Math.round(d / 100) * 100; }
  function lyText(d) { return 'およそ ' + ly(d).toLocaleString('ja-JP') + '光年'; }

  /* ── 光の 旅(いま 見ている光は いつ 星を 出たか) ── */
  var ERAS = [[2019, '令和'], [1989, '平成'], [1926, '昭和'], [1912, '大正'], [1868, '明治'], [1603, '江戸時代'], [1573, '安土桃山時代'], [1336, '室町時代'], [1185, '鎌倉時代'],
    [794, '平安時代'], [710, '奈良時代'], [592, '飛鳥時代'], [250, '古墳時代'], [-1000, '弥生時代'], [-14000, '縄文時代']];
  function eraOf(y) { for (var i = 0; i < ERAS.length; i++) if (y >= ERAS[i][0]) return ERAS[i][1]; return '旧石器時代'; }
  function hikariText(d) {
    var now = new Date().getFullYear(), y = now - d, r = ly(d);
    if (d >= 16000) return 'いま 見ている光は、およそ' + Math.round(d / 10000) + '万年前に 星を 出た光です。';
    var yy = Math.round(y / (r < 100 ? 1 : 10)) * (r < 100 ? 1 : 10);
    var when = yy > 0 ? '西暦' + yy + '年ごろ' : '紀元前' + (1 - yy) + '年ごろ';
    return 'いま 見ている光は、およそ' + r.toLocaleString('ja-JP') + '年前(' + when + '・日本では ' + eraOf(y) + ')に 星を 出た光です。';
  }

  /* ── 見た目(この画面だけ 夜空・金・上品な 文字) ── */
  var MIN = '"Hiragino Mincho ProN","Hiragino Mincho Pro","Yu Mincho","YuMincho","Noto Serif JP","Noto Serif CJK JP","Source Han Serif JP",serif';
  function css() {
    if (document.getElementById('seizaCss')) return;
    var st = document.createElement('style'); st.id = 'seizaCss';
    var gold = 'linear-gradient(135deg,#f9e7a1 0%,#c99a3b 22%,#fff3c4 45%,#a8761f 63%,#f1d47c 82%,#b8862b 100%)';
    st.textContent = [
      '#seiza,.sz-story,.sz-sheet,.sz-ov{word-break:normal;line-break:strict;overflow-wrap:break-word}',
      '#seiza{background:radial-gradient(120% 70% at 50% 0%,#18224d 0%,#090d24 50%,#03040c 100%);color:#efe4c4;font-family:' + MIN + '}',
      '#seiza::before{content:"";position:absolute;inset:0;pointer-events:none;background-image:var(--szsky);background-size:420px 420px;opacity:.9}',
      '#seiza .bar{position:relative;z-index:1}#seiza .bar h2{font-family:' + MIN + ';font-weight:600;font-size:21px;letter-spacing:.08em;color:#f3d98e;text-shadow:0 0 14px rgba(255,210,120,.45)}',
      '#seiza .bar h2 small{display:block;margin:2px auto 0;padding:0;background:none;color:#bfae80;letter-spacing:.14em;font-weight:400;font-size:12.5px}',
      '#seiza .pill,.sz-story .pill{background:rgba(10,14,36,.7);color:#f3d98e;border:1.5px solid #b8913f;box-shadow:0 3px 10px rgba(0,0,0,.5);font-family:' + MIN + ';font-weight:600}',
      '#seizaBody{position:relative;z-index:1;padding-bottom:40px}',
      '.sz-msg{text-align:center;padding:40px 10px;font-size:18px;line-height:1.9;color:#e9dcb5}',
      '.sz-top{text-align:center;margin:2px 0 14px}',
      '.sz-count{display:inline-block;font-size:17px;letter-spacing:.14em;color:#d8c48e}',
      '.sz-count b{font-size:40px;font-weight:600;letter-spacing:.02em;background:' + gold + ';-webkit-background-clip:text;background-clip:text;color:transparent;-webkit-text-fill-color:transparent;padding:0 4px;filter:drop-shadow(0 0 8px rgba(255,200,90,.35))}',
      '.sz-meter{position:relative;height:8px;margin:8px 18px 8px;border-radius:8px;background:rgba(255,255,255,.08);box-shadow:inset 0 0 0 1px rgba(216,180,90,.45);overflow:hidden}',
      '.sz-meter i{position:absolute;left:0;top:0;bottom:0;border-radius:8px;background:' + gold + ';box-shadow:0 0 10px rgba(255,210,110,.8)}',
      '.sz-sub{font-size:15.5px;line-height:1.75;color:#cdbb8a}.sz-sub b{color:#f6dc92;font-weight:600}',
      '.sz-rule{margin:10px 6px 16px;padding:10px 14px;border-top:1px solid rgba(216,180,90,.35);border-bottom:1px solid rgba(216,180,90,.35);font-size:15px;line-height:1.8;color:#cdbb8a;text-align:center}',
      /* ケース */
      '.sz-case{position:relative;margin:4px auto 10px;max-width:420px;padding:11px;border-radius:26px;background:' + gold + ';box-shadow:0 14px 40px rgba(0,0,0,.75),0 0 0 1px #5a4210,inset 0 0 0 1px rgba(255,255,255,.55)}',
      '.sz-case::before{content:"";position:absolute;inset:5px;border-radius:21px;border:1px solid rgba(90,60,10,.55);box-shadow:inset 0 0 0 1px rgba(255,244,200,.5);pointer-events:none}',
      '.sz-in{position:relative;border-radius:16px;overflow:hidden;background:radial-gradient(ellipse 80% 70% at 50% 40%,#1c2858 0%,#0c1233 52%,#03050f 100%);box-shadow:inset 0 0 40px rgba(0,0,0,.95),inset 0 0 0 1px rgba(255,220,140,.55),0 0 0 3px #3b2a07,0 0 0 4px #e6c66e}',
      '.sz-in::before{content:"";position:absolute;inset:0;background-image:var(--szvel);opacity:.55;mix-blend-mode:screen;pointer-events:none}',
      '.sz-in::after{content:"";position:absolute;inset:0;background:linear-gradient(125deg,rgba(255,255,255,.16) 0%,rgba(255,255,255,.04) 26%,rgba(255,255,255,0) 40%,rgba(255,255,255,0) 72%,rgba(255,255,255,.06) 100%);pointer-events:none}',
      '.sz-head{position:absolute;left:0;right:0;top:14px;text-align:center;z-index:2;pointer-events:none}',
      '.sz-head small{display:block;font-size:12.5px;letter-spacing:.32em;color:#b9a46c}',
      '.sz-head b{display:block;font-size:24px;font-weight:600;letter-spacing:.16em;color:#f5dd97;text-shadow:0 0 12px rgba(255,205,110,.5)}',
      '.sz-svg{display:block;width:100%;height:auto}',
      '.sz-svg .ln{fill:none;stroke:#d8b25a;stroke-width:1.1;stroke-dasharray:2 5;opacity:.38}',
      '.sz-svg .ls{fill:none;stroke:#ffd98a;stroke-width:1.7;stroke-linecap:round;filter:url(#szGl);transition:stroke-dashoffset 1.6s cubic-bezier(.4,0,.2,1)}',
      '.sz-svg .seat{fill:rgba(0,0,0,.45);stroke:#d9b45a;stroke-width:1.1}',
      '.sz-svg .seat2{fill:#e9c870;opacity:.65}',
      '.sz-svg .on .seat,.sz-svg .on .seat2{display:none}',
      '.sz-svg .glow{opacity:0;transition:opacity .5s}.sz-svg .on .glow{opacity:1}',
      '.sz-svg .core{opacity:0}.sz-svg .on .core{opacity:1}',
      '.sz-plate{position:relative;margin:12px auto 2px;width:76%;padding:7px 10px 8px;text-align:center;border-radius:8px;background:' + gold + ';box-shadow:0 2px 6px rgba(0,0,0,.6),inset 0 0 0 1px rgba(255,255,255,.6),inset 0 -2px 3px rgba(90,60,10,.4)}',
      '.sz-plate b{display:block;font-size:19px;font-weight:600;letter-spacing:.2em;color:#3d2a05;text-shadow:0 1px 0 rgba(255,245,210,.8)}',
      '.sz-plate small{display:block;font-size:12px;letter-spacing:.22em;color:#5c4210;text-shadow:0 1px 0 rgba(255,245,210,.7)}',
      '.sz-orn{position:absolute;width:46px;height:46px;z-index:2;pointer-events:none}',
      '.sz-prog{text-align:center;font-size:16px;color:#d9c690;margin:6px 0 2px;letter-spacing:.06em}.sz-prog b{color:#ffe39a;font-weight:600;font-size:20px}',
      '.sz-btns{display:flex;gap:10px;justify-content:center;flex-wrap:wrap;margin:10px 0 4px}',
      '.sz-btn{min-height:50px;padding:0 20px;border-radius:14px;border:1.5px solid #c9a24c;background:linear-gradient(180deg,rgba(40,48,96,.9),rgba(12,16,40,.95));color:#f5dc96;font-family:' + MIN + ';font-size:17px;font-weight:600;letter-spacing:.08em;box-shadow:0 0 0 1px rgba(0,0,0,.6),0 4px 14px rgba(0,0,0,.5),inset 0 1px 0 rgba(255,230,160,.25)}',
      '.sz-btn.gold{background:' + gold + ';color:#3a2806;border-color:#7a5a17;text-shadow:0 1px 0 rgba(255,245,210,.7)}',
      '.sz-h{display:flex;align-items:center;gap:10px;margin:26px 4px 12px;font-size:19px;font-weight:600;letter-spacing:.2em;color:#f1d487}',
      '.sz-h::before,.sz-h::after{content:"";flex:1;height:1px;background:linear-gradient(90deg,rgba(216,180,90,0),rgba(216,180,90,.8),rgba(216,180,90,0))}',
      /* 一覧 */
      '.sz-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:7px}',
      '.sz-cell{position:relative;aspect-ratio:1/1.18;border-radius:10px;padding:4px 3px 3px;background:radial-gradient(ellipse at 50% 40%,#18214a,#070a1c);border:1px solid rgba(201,162,76,.55);box-shadow:inset 0 0 12px rgba(0,0,0,.8);display:flex;flex-direction:column;align-items:center;justify-content:space-between;font-family:' + MIN + ';color:#e9d9a8;overflow:hidden}',
      '.sz-cell svg{width:100%;flex:1;min-height:0}',
      '.sz-cell span{font-size:11.5px;line-height:1.25;letter-spacing:0;text-align:center;white-space:nowrap}',
      '.sz-cell.lock{background:rgba(255,255,255,.03);border-color:rgba(201,162,76,.22);color:#8d8366}',
      '.sz-cell.lock i{font-style:normal;font-size:26px;color:#5f5843;flex:1;display:flex;align-items:center}',
      '.sz-cell.now{border-color:#ffd77a;box-shadow:0 0 12px rgba(255,210,110,.5),inset 0 0 12px rgba(0,0,0,.8)}',
      '.sz-cell.now i{color:#e9c870}',
      /* スペシャルカード */
      '.sz-cardwrap{position:relative;width:78%;max-width:330px;margin:8px auto 6px;-webkit-perspective:1400px;perspective:1400px}',
      '.sz-card{position:relative;width:100%;padding-top:140%;-webkit-transform-style:preserve-3d;transform-style:preserve-3d;-webkit-transition:-webkit-transform 1.2s cubic-bezier(.2,.75,.2,1);transition:transform 1.2s cubic-bezier(.2,.75,.2,1);cursor:pointer}',
      '.sz-card.flip{-webkit-transform:rotateY(180deg);transform:rotateY(180deg)}',
      '.sz-face{position:absolute;left:0;top:0;width:100%;height:100%;border-radius:16px;overflow:hidden;-webkit-backface-visibility:hidden;backface-visibility:hidden;box-shadow:0 18px 50px rgba(0,0,0,.8),0 0 30px rgba(255,200,90,.25)}',
      '.sz-face img{display:block;width:100%;height:100%}',
      '.sz-front::after{content:"";position:absolute;top:0;bottom:0;width:45%;left:-60%;background:linear-gradient(105deg,rgba(255,255,255,0),rgba(255,250,220,.55),rgba(255,255,255,0));-webkit-animation:szShine 4.5s ease-in-out infinite;animation:szShine 4.5s ease-in-out infinite}',
      '@-webkit-keyframes szShine{0%,55%{left:-60%}85%,100%{left:120%}}@keyframes szShine{0%,55%{left:-60%}85%,100%{left:120%}}',
      '.sz-back{-webkit-transform:rotateY(180deg);transform:rotateY(180deg);background:' + gold + ';padding:12px}',
      /* iPhone(Safari)は backface-visibility が きかず、表に 裏の 文が 鏡文字で 出た(12-31)。表と 裏を、回る 途中(ま横を 向く ころ)で 見える/見えないに 切りかえて、どの 機種でも 確実に する */
      '.sz-front,.sz-back{-webkit-transition:visibility 0s linear .16s;transition:visibility 0s linear .16s}',
      '.sz-back{visibility:hidden}.sz-card.flip .sz-back{visibility:visible}.sz-card.flip .sz-front{visibility:hidden}',
      '.sz-back-in{position:relative;height:100%;border-radius:10px;background:radial-gradient(ellipse at 50% 30%,#1a2453,#080b1f 80%);box-shadow:inset 0 0 0 1px #f0d07c,inset 0 0 0 4px #3b2a07,inset 0 0 0 5px #caa04a,inset 0 0 30px rgba(0,0,0,.9);padding:22px 18px 16px;text-align:center;overflow:hidden;display:flex;flex-direction:column}',
      '.sz-back-in .o{color:#d9b45a;font-size:18px;letter-spacing:.6em;margin-left:.6em}',
      '.sz-back-in h3{margin:8px 0 10px;font-size:22px;font-weight:600;letter-spacing:.12em;line-height:1.45;color:#f7df9b;text-shadow:0 0 12px rgba(255,205,110,.5)}',
      '.sz-back-in p{margin:0;flex:1;overflow:hidden;font-size:15px;line-height:1.95;color:#eadcb4;text-align:left;-webkit-mask-image:linear-gradient(180deg,#000 72%,transparent);mask-image:linear-gradient(180deg,#000 72%,transparent)}',
      '.sz-back-in small{display:block;margin-top:6px;font-size:13px;color:#b9a46c;letter-spacing:.1em}',
      '.sz-tap{text-align:center;font-size:14.5px;color:#b9a46c;letter-spacing:.1em;margin:6px 0 0}',
      '.sz-lockcard .sz-face{-webkit-filter:blur(5px) brightness(.55) saturate(.7);filter:blur(5px) brightness(.55) saturate(.7)}',
      '.sz-lockmsg{position:absolute;left:8%;right:8%;top:50%;-webkit-transform:translateY(-50%);transform:translateY(-50%);z-index:3;text-align:center;padding:18px 12px;border-radius:14px;background:rgba(5,7,20,.72);border:1px solid #c9a24c;color:#f3dc9a;font-size:16px;line-height:1.85}',
      '.sz-lockmsg b{display:block;font-size:20px;font-weight:600;letter-spacing:.1em;color:#ffe3a0;margin-bottom:4px}',
      /* 読みもの */
      '.sz-read{margin:10px 2px 0;padding:22px 18px 26px;border-radius:14px;background:linear-gradient(180deg,rgba(20,26,60,.78),rgba(6,8,22,.88));border:1px solid rgba(201,162,76,.55);box-shadow:inset 0 0 0 4px rgba(6,8,22,.9),inset 0 0 0 5px rgba(201,162,76,.35)}',
      '.sz-read h3{margin:28px 0 12px;font-size:20px;font-weight:600;letter-spacing:.12em;line-height:1.5;color:#f3d68b;text-align:center}',
      '.sz-read h3::before{content:"❖";display:block;font-size:14px;color:#c9a24c;margin-bottom:6px;letter-spacing:0}',
      '.sz-read h3:first-child{margin-top:4px}',
      '.sz-read p{margin:0 0 1.1em;font-size:17.5px;line-height:2.05;color:#ece0bf;text-align:left;-webkit-user-select:text;user-select:text}',
      '.sz-read p.first::first-letter{float:left;font-size:3.1em;line-height:1;margin:.06em .12em 0 0;color:#f7d77e;text-shadow:0 0 12px rgba(255,200,90,.5)}',
      '.sz-kan{margin:14px -4px 6px;padding:16px 15px 6px;border-radius:14px;background:linear-gradient(180deg,#fbf3dc,#f1e2b8);border:2px solid #d6b25a;box-shadow:0 6px 18px rgba(0,0,0,.45)}',
      '.sz-kan .kt{display:block;text-align:center;font-size:20px;font-weight:700;letter-spacing:.14em;color:#3a2a08;margin:0 0 12px}',
      '.sz-kan .kr{margin:0 0 12px}',
      '.sz-kan .kr span{display:inline-block;font-size:14.5px;font-weight:700;letter-spacing:.06em;color:#fff6d8;background:#1c2657;border-radius:999px;padding:3px 12px;margin:0 0 5px}',
      '.sz-read .sz-kan .kr p{margin:0;font-size:18.5px;line-height:2;color:#241a06;font-weight:500;word-break:keep-all;overflow-wrap:anywhere;line-break:strict}',
      '.sz-kan rt{font-size:.5em;color:#5a4410;font-weight:500;letter-spacing:0}',
      '.sz-more{display:flex;align-items:center;gap:10px;margin:26px 0 2px}.sz-more i{flex:1;height:1px;background:rgba(216,180,90,.55)}.sz-more b{font-size:16px;font-weight:600;letter-spacing:.12em;color:#f3d68b}',
      '.sz-more2{text-align:center;font-size:14px;color:#bfae80;margin:0 0 4px}',
      '.sz-read .catch{font-size:21px;line-height:1.7;text-align:center;color:#ffe3a0;letter-spacing:.06em;margin:4px 0 8px}',
      '.sz-read ul{margin:0 0 1em;padding:0;list-style:none}',
      '.sz-read li{position:relative;padding-left:1.5em;margin:0 0 .9em;font-size:17px;line-height:1.95;color:#ece0bf;-webkit-user-select:text;user-select:text}',
      '.sz-read li::before{content:"✦";position:absolute;left:0;top:0;color:#e2bd5e}',
      '.sz-read .star{margin:0 0 1em;padding:10px 12px;border-left:2px solid #c9a24c;background:rgba(255,220,140,.05);border-radius:0 8px 8px 0}',
      '.sz-read .star b{display:block;font-size:18px;font-weight:600;color:#f7df9b;letter-spacing:.06em}',
      '.sz-read .star small{display:block;font-size:14px;color:#bfae80;margin:2px 0 4px}',
      '.sz-read .star p{margin:0;font-size:16.5px;line-height:1.95}',
      '.sz-read .src{margin-top:24px;font-size:13px;line-height:1.7;color:#9d9174;word-break:break-all}',
      '.sz-read .yet{text-align:center;color:#cdbb8a;font-size:16px;line-height:1.9;padding:8px 0}',
      '.sz-dot{display:inline-block;width:.7em;height:.7em;border-radius:50%;vertical-align:.05em;margin-right:.35em;box-shadow:0 0 8px currentColor}',
      /* 重ねる 画面 */
      '.sz-ov{position:fixed;inset:0;z-index:60;background:#000;display:none;font-family:' + MIN + ';color:#efe4c4}.sz-ov.on{display:block}',
      '.sz-ov canvas{position:absolute;left:0;top:0;width:100%;height:100%;touch-action:none}',
      '.sz-skip{position:absolute;right:12px;top:calc(env(safe-area-inset-top) + 12px);z-index:2;min-height:44px;padding:0 16px;border-radius:22px;border:1px solid rgba(216,180,90,.7);background:rgba(0,0,0,.45);color:#f0d68e;font-family:' + MIN + ';font-size:16px;letter-spacing:.1em}',
      '.sz-end{position:absolute;left:0;right:0;bottom:calc(env(safe-area-inset-bottom) + 18px);z-index:2;display:none;flex-direction:column;align-items:center;gap:10px;padding:0 16px}',
      '.sz-end.on{display:flex;-webkit-animation:szIn .8s ease both;animation:szIn .8s ease both}',
      '@-webkit-keyframes szIn{from{opacity:0;-webkit-transform:translateY(12px)}to{opacity:1;-webkit-transform:none}}@keyframes szIn{from{opacity:0;transform:translateY(12px)}to{opacity:1;transform:none}}',
      '.sz-end .row{display:flex;gap:10px;flex-wrap:wrap;justify-content:center}',
      '.sz-end .hint{font-size:13.5px;color:#b9a46c;letter-spacing:.08em}',
      '.sz-story{position:fixed;inset:0;z-index:61;display:none;background:radial-gradient(120% 70% at 50% 0%,#18224d 0%,#090d24 55%,#03040c 100%);font-family:' + MIN + ';color:#efe4c4}.sz-story.on{display:flex;flex-direction:column}',
      '.sz-story .sbar{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:calc(env(safe-area-inset-top) + 8px) 12px 8px;border-bottom:1px solid rgba(216,180,90,.3)}',
      '.sz-story .sbar b{font-size:19px;font-weight:600;letter-spacing:.16em;color:#f3d98e}',
      '.sz-story .sbody{flex:1;overflow-y:auto;-webkit-overflow-scrolling:touch;padding:12px 12px calc(env(safe-area-inset-bottom) + 40px)}',
      '.sz-story .sin{max-width:620px;margin:0 auto}',
      '.sz-sheet{position:fixed;inset:0;z-index:62;display:none;align-items:flex-end;justify-content:center;background:rgba(0,0,0,.55)}.sz-sheet.on{display:flex}',
      '.sz-sheet .in{width:100%;max-width:520px;margin:0 8px calc(env(safe-area-inset-bottom) + 10px);padding:18px 16px 14px;border-radius:18px;background:linear-gradient(180deg,#141c44,#070a1d);border:1px solid #c9a24c;text-align:center;font-family:' + MIN + '}',
      '.sz-sheet .in b{display:block;font-size:22px;font-weight:600;letter-spacing:.14em;color:#f5dd97}',
      '.sz-sheet .in small{display:block;font-size:13px;letter-spacing:.2em;color:#b9a46c;margin-bottom:12px}',
      '.sz-sheet .sz-btn{width:100%;margin:5px 0}',
      '.sz-fly{position:fixed;inset:0;width:100%;height:100%;z-index:58;pointer-events:none}',
      '.sz-new{-webkit-animation:szGlow 2.2s ease-in-out 3;animation:szGlow 2.2s ease-in-out 3}',
      '@-webkit-keyframes szGlow{50%{-webkit-filter:drop-shadow(0 0 22px rgba(255,215,120,.95))}}@keyframes szGlow{50%{filter:drop-shadow(0 0 22px rgba(255,215,120,.95))}}',
      '@media (prefers-reduced-motion: reduce){.sz-front::after{-webkit-animation:none;animation:none}}'
    ].join('\n');
    document.head.appendChild(st);
    try { document.documentElement.style.setProperty('--szsky', 'url(' + skyTile() + ')'); document.documentElement.style.setProperty('--szvel', 'url(' + velvet() + ')'); } catch (e) {}
  }
  /* 画面の うしろの 星(1回だけ 描く) */
  function skyTile() {
    var c = document.createElement('canvas'); c.width = c.height = 420; var x = c.getContext('2d'), r = rnd(7);
    for (var i = 0; i < 150; i++) { var a = r() * r(); x.fillStyle = 'rgba(255,' + (230 + r() * 25 | 0) + ',' + (190 + r() * 60 | 0) + ',' + (0.15 + a * 0.8).toFixed(2) + ')'; var s = 0.5 + a * 1.4; x.beginPath(); x.arc(r() * 420, r() * 420, s, 0, 7); x.fill(); }
    return c.toDataURL('image/png');
  }
  function velvet() {   // ビロードの 毛なみ(ごく うすい つぶ)
    var c = document.createElement('canvas'); c.width = c.height = 160; var x = c.getContext('2d'), r = rnd(11), im = x.createImageData(160, 160), d = im.data;
    for (var i = 0; i < d.length; i += 4) { var v = r() * 60 | 0; d[i] = v * 0.6; d[i + 1] = v * 0.7; d[i + 2] = v; d[i + 3] = 40; }
    x.putImageData(im, 0, 0);
    return c.toDataURL('image/png');
  }
  function rnd(seed) { var s = seed >>> 0 || 1; return function () { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return (s % 100000) / 100000; }; }
  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function el(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }

  /* 金の 飾り(四すみ) */
  var ORN = '<svg viewBox="0 0 46 46" aria-hidden="true"><defs><linearGradient id="szOg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff2bf"/><stop offset=".5" stop-color="#d4a443"/><stop offset="1" stop-color="#8a6116"/></linearGradient></defs>' +
    '<g fill="none" stroke="url(#szOg)" stroke-width="1.4" stroke-linecap="round"><path d="M3 30 Q3 3 30 3"/><path d="M8 34 Q8 8 34 8" opacity=".7"/>' +
    '<path d="M3 30 q6 -2 7 -9 q1 6 6 6"/><path d="M30 3 q-2 6 -9 7 q6 1 6 6"/><circle cx="12" cy="12" r="2.6"/><path d="M16 16 q6 2 8 8" opacity=".6"/></g>' +
    '<g fill="#f6dc92"><circle cx="12" cy="12" r="1.1"/><circle cx="3" cy="30" r="1.4"/><circle cx="30" cy="3" r="1.4"/></g></svg>';
  function ornaments() {
    return ['left:6px;top:6px', 'right:6px;top:6px;-webkit-transform:scaleX(-1);transform:scaleX(-1)', 'left:6px;bottom:6px;-webkit-transform:scaleY(-1);transform:scaleY(-1)', 'right:6px;bottom:6px;-webkit-transform:scale(-1,-1);transform:scale(-1,-1)']
      .map(function (s) { return '<div class="sz-orn" style="' + s + '">' + ORN + '</div>'; }).join('');
  }

  /* ── 星座の 形の SVG ── */
  function lineD(o, P) {
    var d = '';
    o.c.lines.forEach(function (l) { l.forEach(function (k, j) { var p = P[k]; if (!p) return; d += (j ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1); }); });
    return d;
  }
  function miniSvg(o, w, h) {
    var P = fit2d(o, w, h, 7), s = '<svg viewBox="0 0 ' + w + ' ' + h + '" aria-hidden="true"><path d="' + lineD(o, P) + '" fill="none" stroke="#d9b45a" stroke-width="1" opacity=".85"/>';
    o.c.stars.forEach(function (st, k) { var r = Math.max(0.9, 2.6 - st[3] * 0.35); s += '<circle cx="' + P[k][0].toFixed(1) + '" cy="' + P[k][1].toFixed(1) + '" r="' + r.toFixed(1) + '" fill="' + rgb(bvRGB(st[4])) + '"/>'; });
    return s + '</svg>';
  }
  function gradDefs() {
    var s = '<defs><filter id="szGl" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="1.6" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>';
    BV.forEach(function (b, i) { var c = b[1]; s += '<radialGradient id="szG' + i + '"><stop offset="0" stop-color="#fff"/><stop offset=".22" stop-color="' + rgb(c) + '"/><stop offset=".5" stop-color="' + rgb(c, 0.35) + '"/><stop offset="1" stop-color="' + rgb(c, 0) + '"/></radialGradient>'; });
    return s + '</defs>';
  }
  /* ケースの 中身(席と 線) */
  function caseSvg(o, filled) {
    var W = 300, Hh = 286, P = fit2d(o, W, Hh, 30).map(function (p) { return [p[0], p[1] + 50]; });
    var s = '<svg class="sz-svg" viewBox="0 0 ' + W + ' ' + (Hh + 64) + '" aria-hidden="true">' + gradDefs();
    var d = lineD(o, P);
    s += '<path class="ln" d="' + d + '"/>';
    o.c.lines.forEach(function (l, li) { var dd = ''; l.forEach(function (k, j) { dd += (j ? 'L' : 'M') + P[k][0].toFixed(1) + ' ' + P[k][1].toFixed(1); }); s += '<path class="ls" data-l="' + li + '" d="' + dd + '" style="opacity:0"/>'; });
    var rank = {}; o.seat.forEach(function (k, j) { rank[k] = j; });
    o.c.stars.forEach(function (st, k) {
      var r = Math.max(3.2, 7.2 - st[3] * 0.75), on = rank[k] < filled;
      s += '<g class="st' + (on ? ' on' : '') + '" data-k="' + k + '" data-x="' + P[k][0].toFixed(1) + '" data-y="' + P[k][1].toFixed(1) + '">' +
        '<circle class="glow" cx="' + P[k][0].toFixed(1) + '" cy="' + P[k][1].toFixed(1) + '" r="' + (r * 2.7).toFixed(1) + '" fill="url(#szG' + bvBucket(st[4]) + ')"/>' +
        '<circle class="core" cx="' + P[k][0].toFixed(1) + '" cy="' + P[k][1].toFixed(1) + '" r="' + (r * 0.42).toFixed(1) + '" fill="#fffaf0"/>' +
        '<circle class="seat" cx="' + P[k][0].toFixed(1) + '" cy="' + P[k][1].toFixed(1) + '" r="' + r.toFixed(1) + '"/>' +
        '<circle class="seat2" cx="' + P[k][0].toFixed(1) + '" cy="' + P[k][1].toFixed(1) + '" r="1.1"/></g>';
    });
    return s + '</svg>';
  }
  function showLines(box, now) {
    var ps = box.querySelectorAll('.ls');
    for (var i = 0; i < ps.length; i++) (function (p, i) {
      var L = 300; try { L = p.getTotalLength(); } catch (e) {}
      p.style.strokeDasharray = L + ' ' + L;
      if (now) { p.style.transition = 'none'; p.style.strokeDashoffset = '0'; p.style.opacity = '1'; return; }
      p.style.transition = 'none'; p.style.strokeDashoffset = L; p.style.opacity = '1';
      setTimeout(function () { p.style.transition = ''; p.style.strokeDashoffset = '0'; }, 60 + i * 260);
    })(ps[i], i);
  }

  /* ── 星座の 画面 ── */
  function open(rootEl, a) {
    api = a; root = rootEl; alive = true; css();
    root.innerHTML = '<div class="sz-msg">星を よんでいます…</div>';
    ready(function () { if (!alive) return; render(); setTimeout(run, 500); },
      function () { if (!alive) return; root.innerHTML = '<div class="sz-msg">星の データが よみこめませんでした。<br>電波の よい所で もう一度 ひらいてね</div>'; });
  }
  function hide() {
    alive = false; clearTimeout(runTimer); busy = false;
    flights = []; if (flyRaf) cancelAnimationFrame(flyRaf); flyRaf = 0; if (flyCv) { flyCv.remove(); flyCv = null; }
    closeMovie(true); closeStory(); closeSheet();
  }
  function z() { return api.state(); }
  function caseIndex() { var s = z(), dc = doneCount(s.shown); return dc > s.seen ? s.seen : consAt(s.shown); }
  function render() {
    var stars = api.stars(), s = z();
    if (s.shown > stars) s.shown = stars;
    var shown = s.shown, ci = caseIndex(), o = O[ci], filled = Math.max(0, Math.min(o.n, shown - o.start)), done = doneCount(shown);
    var html = '<div class="sz-top"><div class="sz-count">星 <b id="szCount">' + shown + '</b> / ' + TOTAL + '</div>' +
      '<div class="sz-meter"><i id="szMeter" style="width:' + (shown / TOTAL * 100).toFixed(2) + '%"></i></div>' +
      '<div class="sz-sub" id="szSub">' + subText(shown, done) + '</div></div>';
    html += '<div class="sz-case" id="szCase"><div class="sz-in">' + ornaments() +
      '<div class="sz-head"><small>' + (filled >= o.n ? '完成した 星座' : 'いま あつめている 星座') + '</small><b>' + esc(o.ja) + '</b></div>' +
      '<div id="szSvgBox">' + caseSvg(o, filled) + '</div></div>' +
      '<div class="sz-plate"><b>' + esc(o.ja) + '</b><small>' + esc(o.en) + '</small></div></div>';
    html += '<div class="sz-prog" id="szProg">' + progText(o, filled) + '</div>';
    html += '<div class="sz-rule">ナンプレを 1回 クリアするごとに、星が 3つ。<br>星が そろうと 星座が 完成します。<br>有名な 星座から 順番に、全部で 88星座。</div>';
    html += '<div class="sz-h">星座の 一覧 <small style="font-size:14px;letter-spacing:.06em;color:#bfae80">' + done + ' / ' + O.length + '</small></div><div class="sz-grid" id="szGrid">' + gridHtml(shown, s.seen) + '</div>';
    html += '<div class="sz-h">スペシャルカード</div><div id="szCardBox"></div>';
    root.innerHTML = html;
    if (filled >= o.n) showLines(root, true);
    root.querySelector('#szGrid').onclick = function (e) { var c = e.target.closest('[data-c]'); if (!c) return; api.sound('tap'); openSheet(+c.getAttribute('data-c')); };
    cardBox();
  }
  function subText(shown, done) {
    if (shown >= TOTAL) return '<b>全部の 星が そろいました</b><br>88星座 すべて 完成。おめでとうございます';
    return 'あと <b>' + leftClears(shown) + '回</b> クリアで 全部の 星が そろいます<br>完成した 星座 <b>' + done + '</b> / ' + O.length;
  }
  function progText(o, filled) {
    if (filled >= o.n) return '<b>完成!</b>  星 ' + o.n + 'こ';
    var left = o.n - filled;
    return '星 <b>' + filled + '</b> / ' + o.n + '  ・  あと ' + left + 'こ(' + Math.ceil(left / PER) + '回 クリア)で 完成';
  }
  function gridHtml(shown, seen) {
    var h = '', cur = consAt(shown);
    O.forEach(function (o, i) {
      if (o.end <= shown && i < seen) h += '<button type="button" class="sz-cell" data-c="' + i + '" aria-label="' + esc(o.ja) + '">' + miniSvg(o, 80, 70) + '<span>' + esc(o.ja) + '</span></button>';
      else if (i === cur && shown < TOTAL) h += '<div class="sz-cell lock now"><i>✦</i><span>星 ' + Math.max(0, shown - o.start) + ' / ' + o.n + '</span></div>';
      else h += '<div class="sz-cell lock"><i>?</i><span>星 ' + o.n + 'こ</span></div>';
    });
    return h;
  }

  /* 開いたときの 流れ: 増えた 星を ケースへ 飛ばす → 完成したら 演出 → 次の 星座へ */
  function run() {
    if (!alive || busy) return;
    var s = z(), stars = api.stars();
    if (doneCount(s.shown) > s.seen) {   // 完成したのに まだ 見ていない 星座
      var oi = s.seen;
      busy = true;
      runTimer = setTimeout(function () {
        if (!alive) { busy = false; return; }
        openMovie(oi, { auto: true, onClose: function () { s.seen = Math.max(s.seen, oi + 1); api.save(); busy = false; if (!alive) return; render(); runTimer = setTimeout(run, 700); } });
      }, 900);
      return;
    }
    if (s.shown >= TOTAL && s.seen >= O.length && !s.card) { s.card = 1; api.save(); cardBox(true); var cb = root.querySelector('#szCardBox'); if (cb) cb.scrollIntoView({ behavior: 'smooth', block: 'center' }); return; }
    if (s.shown >= stars) return;
    var ci = consAt(s.shown), o = O[ci], end = Math.min(stars, o.end), from = s.shown;
    var quick = Math.max(from, end - 9);   // 多すぎる分は すぐ 入れる(飛ばすのは 最後の 9こまで)
    if (quick > from) { for (var q = from; q < quick; q++) lightSeat(o, q - o.start); s.shown = quick; api.save(); counter(quick); }
    busy = true;
    fly(o, quick, end, function () {
      busy = false; if (!alive) return;
      if (end === o.end) { var hd = root.querySelector('.sz-head small'); if (hd) hd.textContent = '完成した 星座'; showLines(root, false); api.sound('line'); var pg = root.querySelector('#szProg'); if (pg) pg.innerHTML = progText(o, o.n); runTimer = setTimeout(run, 2400); }
    });
  }
  function counter(n) {
    var c = root.querySelector('#szCount'), m = root.querySelector('#szMeter'), sb = root.querySelector('#szSub');
    if (c) c.textContent = n; if (m) m.style.width = (n / TOTAL * 100).toFixed(2) + '%'; if (sb) sb.innerHTML = subText(n, doneCount(n));
  }
  function seatEl(o, j) { var k = o.seat[j]; return root.querySelector('#szSvgBox .st[data-k="' + k + '"]'); }
  function lightSeat(o, j) { var g = seatEl(o, j); if (g) g.classList.add('on'); }
  /* 星が 光の 尾を ひいて 席へ 飛びこむ */
  function fly(o, from, to, cb) {
    if (from >= to) { cb(); return; }
    if (!flyCv) { flyCv = el('canvas', 'sz-fly'); document.body.appendChild(flyCv); }
    var dpr = Math.min(2, window.devicePixelRatio || 1), W = innerWidth, Hh = innerHeight;
    flyCv.width = W * dpr; flyCv.height = Hh * dpr;
    var x = flyCv.getContext('2d'), t0 = performance.now(), list = [], sparks = [];
    for (var q = from; q < to; q++) { var j = q - o.start, g = (q - from), grp = Math.floor(g / PER); list.push({ j: j, q: q, at: g * 420 + grp * 380, dur: 1000, trail: [], done: false, c: bvRGB(o.c.stars[o.seat[j]][4]), side: (g % 2 ? 1 : -1) * (0.25 + (g % 3) * 0.12) }); }
    var spr = glowSprite([255, 236, 190]);
    var cvs = root.querySelector('#szCase');
    if (cvs && cvs.getBoundingClientRect().top > Hh * 0.55) cvs.scrollIntoView({ behavior: 'smooth', block: 'center' });
    function seatPos(j) {
      var g = seatEl(o, j), sv = root.querySelector('#szSvgBox svg'); if (!g || !sv) return null;
      var r = sv.getBoundingClientRect(), vb = sv.viewBox.baseVal;
      return [r.left + (+g.getAttribute('data-x')) / vb.width * r.width, r.top + (+g.getAttribute('data-y')) / vb.height * r.height];
    }
    function step(now) {
      if (!alive || !flyCv) return;
      var t = now - t0, live = false;
      x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, W, Hh);
      x.globalCompositeOperation = 'lighter';
      var c0 = root.querySelector('#szCount'), sr = c0 ? c0.getBoundingClientRect() : { left: W / 2, top: 40, width: 0, height: 0 }, sx = sr.left + sr.width / 2, sy = sr.top + sr.height / 2;
      list.forEach(function (f) {
        if (f.done) return; live = true;
        var u = (t - f.at) / f.dur; if (u < 0) return;
        var p = seatPos(f.j); if (!p) { f.done = true; return; }
        if (u >= 1) {
          f.done = true; lightSeat(o, f.j); var sh = z(); sh.shown = Math.max(sh.shown, f.q + 1); api.save(); counter(sh.shown);
          var pg = root.querySelector('#szProg'); if (pg) pg.innerHTML = progText(o, f.j + 1);
          sparks.push({ x: p[0], y: p[1], t: t, c: f.c }); api.sound('sz'); return;
        }
        var e = u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
        var mx = (sx + p[0]) / 2 + (p[1] - sy) * f.side, my = Math.min(sy, p[1]) - 60;
        var px = (1 - e) * (1 - e) * sx + 2 * (1 - e) * e * mx + e * e * p[0], py = (1 - e) * (1 - e) * sy + 2 * (1 - e) * e * my + e * e * p[1];
        f.trail.push([px, py]); if (f.trail.length > 26) f.trail.shift();
        for (var k = 1; k < f.trail.length; k++) {
          var a = k / f.trail.length;
          x.strokeStyle = rgb(f.c, a * 0.55); x.lineWidth = 0.6 + a * 4.2; x.lineCap = 'round';
          x.beginPath(); x.moveTo(f.trail[k - 1][0], f.trail[k - 1][1]); x.lineTo(f.trail[k][0], f.trail[k][1]); x.stroke();
        }
        var sz = 34 + Math.sin(u * Math.PI) * 16;
        x.drawImage(spr, px - sz / 2, py - sz / 2, sz, sz);
        x.fillStyle = '#fff'; x.beginPath(); x.arc(px, py, 2.4, 0, 7); x.fill();
      });
      sparks = sparks.filter(function (s) {
        var a = (t - s.t) / 900; if (a > 1) return false; live = true;
        var r = 6 + a * 30;
        x.strokeStyle = rgb(s.c, (1 - a) * 0.9); x.lineWidth = 1.6; x.beginPath(); x.arc(s.x, s.y, r, 0, 7); x.stroke();
        var L = (1 - a) * 26 + 6; x.strokeStyle = 'rgba(255,250,230,' + (1 - a).toFixed(2) + ')'; x.lineWidth = 1.2;
        x.beginPath(); x.moveTo(s.x - L, s.y); x.lineTo(s.x + L, s.y); x.moveTo(s.x, s.y - L); x.lineTo(s.x, s.y + L); x.stroke();
        var gs = 50 * (1 - a) + 20; x.globalAlpha = 1 - a; x.drawImage(spr, s.x - gs / 2, s.y - gs / 2, gs, gs); x.globalAlpha = 1;
        return true;
      });
      x.globalCompositeOperation = 'source-over';
      if (live) flyRaf = requestAnimationFrame(step);
      else { flyRaf = 0; x.clearRect(0, 0, W, Hh); cb(); }
    }
    flyRaf = requestAnimationFrame(step);
  }

  /* ── 光の 絵(前もって 作る) ── */
  var sprites = {};
  function glowSprite(c, key) {
    key = key || c.join(',');
    if (sprites[key]) return sprites[key];
    var s = document.createElement('canvas'); s.width = s.height = 64; var x = s.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.12, rgb(c, 0.95)); g.addColorStop(0.32, rgb(c, 0.38)); g.addColorStop(0.6, rgb(c, 0.1)); g.addColorStop(1, rgb(c, 0));
    x.fillStyle = g; x.fillRect(0, 0, 64, 64);
    return (sprites[key] = s);
  }
  function spikeSprite() {
    if (sprites.spike) return sprites.spike;
    var s = document.createElement('canvas'); s.width = 256; s.height = 16; var x = s.getContext('2d'), g = x.createLinearGradient(0, 0, 256, 0);
    g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.5, 'rgba(255,255,255,.9)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.fillRect(0, 7, 256, 2);
    var g2 = x.createLinearGradient(0, 0, 256, 0); g2.addColorStop(0, 'rgba(255,240,210,0)'); g2.addColorStop(0.5, 'rgba(255,240,210,.25)'); g2.addColorStop(1, 'rgba(255,240,210,0)');
    x.fillStyle = g2; x.fillRect(0, 4, 256, 8);
    return (sprites.spike = s);
  }
  function hazeSprite(c) {
    c = c || [190, 200, 255]; var key = 'hz' + c.join(',');
    if (sprites[key]) return sprites[key];
    var s = document.createElement('canvas'); s.width = s.height = 64; var x = s.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, rgb(c, 0.9)); g.addColorStop(0.5, rgb(c, 0.35)); g.addColorStop(1, rgb(c, 0));
    x.fillStyle = g; x.fillRect(0, 0, 64, 64);
    return (sprites[key] = s);
  }
  function softSprite(c) {   // 星雲(まん中も 白くない うすい 光)
    var key = 'sf' + c.join(',');
    if (sprites[key]) return sprites[key];
    var s = document.createElement('canvas'); s.width = s.height = 128; var x = s.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, rgb(c, 0.55)); g.addColorStop(0.35, rgb(c, 0.25)); g.addColorStop(0.7, rgb(c, 0.07)); g.addColorStop(1, rgb(c, 0));
    x.fillStyle = g; x.fillRect(0, 0, 128, 128);
    return (sprites[key] = s);
  }

  /* ── 天の川(銀河の 赤道に そって うすい 光) ── */
  var MILKY = null, BGV = null;
  function milky() {
    if (MILKY) return MILKY;
    var T = [[-0.0548755604, -0.8734370902, -0.4838350155], [0.4941094279, -0.4448296300, 0.7469822445], [-0.8676661490, -0.1980763734, 0.4559837762]];
    var r = rnd(99), out = [];
    for (var i = 0; i < 260; i++) {
      var l = r() * 360, b = (r() + r() + r() - 1.5) * 9, lr = l * RAD, br = b * RAD;
      var g = [Math.cos(br) * Math.cos(lr), Math.cos(br) * Math.sin(lr), Math.sin(br)];
      var v = [T[0][0] * g[0] + T[1][0] * g[1] + T[2][0] * g[2], T[0][1] * g[0] + T[1][1] * g[1] + T[2][1] * g[2], T[0][2] * g[0] + T[1][2] * g[1] + T[2][2] * g[2]];
      var dl = Math.min(l, 360 - l), w = 0.35 + 0.65 * Math.exp(-dl * dl / (2 * 55 * 55));
      out.push({ v: v, w: w * (0.6 + r() * 0.6), s: (5 + r() * 9) * RAD });
    }
    return (MILKY = out);
  }
  function bgv() {
    if (BGV) return BGV;
    var r = rnd(3);
    BGV = BG.map(function (s) { var m = s[2]; return { v: vec(s[0], s[1]), m: m, c: bvRGB(s[3]), a: Math.max(0.12, Math.min(1, 1.25 - m * 0.17)), r: Math.max(0.45, 1.9 - m * 0.28), p: r() * 6.28 }; });
    return BGV;
  }

  /* ── 完成の 演出(動画のように。12〜18秒・とばせる・指で まわせる) ── */
  var MV = null, END = 17.2;
  /* 星座ごとに 演出を 少しずつ 変える(2026-12-31 ノブさん「88個 全部 変えて。大げさで なくていい。星の 出方・形・色を 少しずつ」)
     略号(Ori など)から 下の 表で 番号 j が 決まり、j から 組み合わせが 決まる。同じ 星座は いつも 同じ。
     背景の 色(8)・飾り(5)・線の 引き方(3)の 組は 8×5×3=120 通りで、88の 星座で 1つも 重ならない */
  var PAL = [
    { n: '紺',       bg: [1, 2, 10], hz: [190, 200, 255], nb: [[60, 80, 190], [110, 70, 170]] },
    { n: 'すみれ',   bg: [6, 2, 14], hz: [212, 188, 255], nb: [[130, 70, 200], [190, 80, 160]] },
    { n: '深い青緑', bg: [0, 6, 10], hz: [170, 230, 230], nb: [[30, 140, 150], [50, 90, 170]] },
    { n: 'あかね',   bg: [9, 2, 6], hz: [255, 205, 205], nb: [[190, 60, 80], [200, 110, 70]] },
    { n: '銀河の金', bg: [7, 5, 3], hz: [255, 232, 185], nb: [[200, 150, 70], [160, 100, 60]] },
    { n: '藍と銀',   bg: [2, 4, 12], hz: [222, 230, 245], nb: [[90, 120, 170], [150, 160, 190]] },
    { n: '夜明けの青', bg: [2, 5, 14], hz: [180, 215, 255], nb: [[50, 120, 220], [190, 110, 150]] },
    { n: '深い緑',   bg: [1, 7, 5], hz: [195, 240, 215], nb: [[40, 150, 100], [60, 120, 150]] }
  ];
  var LINEC = [
    { n: '金', g: [255, 196, 90], c: [255, 222, 150] },
    { n: '白金', g: [200, 214, 255], c: [240, 244, 255] },
    { n: 'ローズゴールド', g: [255, 150, 125], c: [255, 208, 190] },
    { n: '淡い青銀', g: [130, 185, 255], c: [205, 230, 255] }
  ];
  var IGN = ['明るい順', '線の順', '中心から外へ', '外から中へ', 'ひとつずつ きらめく', '流れ星が 星になる'];
  var LNS = ['1本ずつ', '中心から 広がる', '全部 いっしょに'];
  var DECO = ['流れ星', '光の ちり', '天球の 線', '光の 帯', '星の またたき'];
  var ORB = ['横に まわる', '縦に まわる', 'ななめに まわる', '左右に ゆれる'];
  var APP = ['横から', '下から', 'うずまき', '深い ズーム'];
  var TTL = ['光が はしる', '下から 浮かぶ', 'ちりが 集まる'];
  // 略号 → 番号 j の 表(いまの 順番で 固定。順番を 入れかえても 星座ごとの 演出は 変わらない)
  var SZ_IDS = 'Cas,UMi,Ori,UMa,Sco,Cyg,Lyr,Aql,Tau,Gem,Leo,CMa,CMi,Vir,Sgr,Aqr,Psc,Ari,Cnc,Lib,Cap,Peg,And,Per,Aur,Cru,Cen,Her,Boo,CrB,Dra,Cep,Phe,Scl,Vul,Crv,Oph,Tel,Ara,Hor,Nor,Pic,Lyn,Ret,Sex,Ind,Mic,Hya,Col,Eri,Com,Car,Cam,Crt,PsA,Vel,Lep,Cae,Oct,Men,Aps,Lac,LMi,Cir,Pup,Sct,Gru,Del,Mon,Mus,Hyi,Sge,TrA,Cet,Cha,CrA,For,Pav,CVn,Tuc,Dor,Lup,Ant,Pyx,Ser,Vol,Equ,Tri'.split(',');
  function hashS(str) { var h = 2166136261; for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return h >>> 0; }
  function styleOf(o) {
    if (o.sty) return o.sty;
    var j = SZ_IDS.indexOf(o.id); if (j < 0) j = hashS(o.id) % 88;
    var r = rnd(hashS(o.id) * 7 + 11), sg = function () { return r() < 0.5 ? -1 : 1; };
    // となりあう 星座(つづけて 見る 星座)は、どの 項目も 必ず ちがう ものに なる
    var st = { j: j, pal: j % 8, deco: j % 5, lns: j % 3,
      ign: (j + Math.floor(j / 3)) % 6, lc: (j + Math.floor(j / 8)) % 4, orb: (j + Math.floor(j / 5)) % 4,
      app: (j + Math.floor(j / 7)) % 4, ttl: (j + Math.floor(j / 9)) % 3 };
    // 近づき方
    var a = st.app, s1 = sg(), s2 = sg();
    st.ay = a === 0 ? 0.62 * s1 : a === 1 ? 0.16 * s1 : a === 2 ? 0.42 * s1 : 0.1 * s1;
    st.ap = a === 0 ? -0.16 : a === 1 ? -0.58 : a === 2 ? -0.22 : -0.06;
    st.ar = a === 2 ? 0.85 * s2 : (r() - 0.5) * 0.24;
    st.z0 = a === 3 ? 0.12 : 0.28 + r() * 0.14;
    st.aEnd = a === 3 ? 5.0 : 3.9 + r() * 0.6;
    // まわり方
    var b = st.orb, s3 = sg();
    st.oy = b === 0 ? 0.82 * s3 : b === 1 ? 0.18 * s3 : b === 2 ? 0.6 * s3 : 0.78 * s3;
    st.op = b === 0 ? 0.22 : b === 1 ? 0.62 * sg() : b === 2 ? 0.46 * sg() : 0.16;
    // 飾りの 向き・ちらばり
    st.dir = (r() * 0.7 + 0.35) * (r() < 0.5 ? 1 : -1);   // 流れ星の 向き
    st.seed = hashS(o.id);
    st.name = [PAL[st.pal].n, LINEC[st.lc].n, IGN[st.ign], LNS[st.lns], DECO[st.deco], ORB[st.orb], APP[st.app], TTL[st.ttl]].join(' / ');
    return (o.sty = st);
  }
  function movieDom() {
    var ov = document.getElementById('szMovie');
    if (ov) return ov;
    ov = el('div', 'sz-ov'); ov.id = 'szMovie'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-label', '星座の 完成');
    ov.innerHTML = '<canvas></canvas><button type="button" class="sz-skip">とばす ›</button>' +
      '<div class="sz-end"><div class="row"><button type="button" class="sz-btn gold" data-a="story">📖 お話を 読む</button></div>' +
      '<div class="row"><button type="button" class="sz-btn" data-a="again">↻ もう一度</button><button type="button" class="sz-btn" data-a="close">とじる</button></div>' +
      '<div class="hint">指で なぞると 星座を まわせます</div></div>';
    document.body.appendChild(ov);
    ov.querySelector('.sz-skip').onclick = function () { if (MV) { api.sound('tap'); MV.t0 = performance.now() - END * 1000; MV.skipped = true; kick(); } };
    ov.querySelector('.sz-end').onclick = function (e) {
      var b = e.target.closest('[data-a]'); if (!b || !MV) return; api.sound('tap');
      var a = b.getAttribute('data-a');
      if (a === 'again') { MV.t0 = performance.now(); MV.yaw = MV.pitch = 0; MV.user = false; MV.ended = false; MV.seek = null; ov.querySelector('.sz-end').classList.remove('on'); ov.querySelector('.sz-skip').style.display = ''; kick(); }
      else if (a === 'story') openStory(MV.oi);
      else closeMovie();
    };
    var cv = ov.querySelector('canvas'), drag = null;
    cv.addEventListener('pointerdown', function (e) { if (!MV || !MV.ended) return; drag = [e.clientX, e.clientY, MV.yaw, MV.pitch]; try { cv.setPointerCapture(e.pointerId); } catch (er) {} });
    cv.addEventListener('pointermove', function (e) { if (!drag || !MV) return; MV.user = true; MV.yaw = drag[2] + (e.clientX - drag[0]) * 0.006; MV.pitch = Math.max(-1.2, Math.min(1.2, drag[3] - (e.clientY - drag[1]) * 0.006)); kick(); });
    cv.addEventListener('pointerup', function () { drag = null; });
    cv.addEventListener('pointercancel', function () { drag = null; });
    document.addEventListener('visibilitychange', function () { if (!MV) return; if (document.hidden) { MV.pausedAt = performance.now(); } else if (MV.pausedAt) { MV.t0 += performance.now() - MV.pausedAt; MV.pausedAt = 0; kick(); } });
    addEventListener('resize', function () { if (MV) { sizeCv(); endTop(); kick(); } });
    return ov;
  }
  function sizeCv() {
    var cv = MV.cv, dpr = Math.min(2, window.devicePixelRatio || 1);
    MV.W = innerWidth; MV.H = innerHeight; MV.dpr = dpr;
    cv.width = Math.round(MV.W * dpr); cv.height = Math.round(MV.H * dpr);
    var o = O[MV.oi], fr = frameOf(o), bx = fr.box, w = Math.max(0.02, bx[2] - bx[0]), h = Math.max(0.02, bx[3] - bx[1]);
    MV.focal = Math.min(MV.W * 0.80 / w, MV.H * 0.50 / h, MV.W / (2 * Math.tan(4 * RAD)));
    MV.fin = null;
  }
  function openMovie(oi, opt) {
    css(); var ov = movieDom(); hanashi(function () {});   // 題の 下の 一言・星の 名前に 使う
    var o = O[oi], fr = frameOf(o);
    var ds = o.c.stars.map(function (s) { return s[2] > 0 ? Math.sqrt(Math.max(4, s[2])) : 0; }), known = ds.filter(function (d) { return d > 0; }).sort(function (a, b) { return a - b; });
    var rp = known.length ? known[known.length >> 1] : 20;
    // 奥行きは 形の 広さに 合わせて ちぢめる(まわしても 形が つぶれないように)。名前の 横の 光年は 本当の 数
    var lat = rp * Math.max(fr.box[2] - fr.box[0], fr.box[3] - fr.box[1]), dmin = known.length ? known[0] : rp, dmax = known.length ? known[known.length - 1] : rp;
    var kz = dmax - dmin > 1e-6 ? Math.min(1, 1.4 * lat / (dmax - dmin)) : 1;
    var P3 = o.c.stars.map(function (s, k) { var r = ds[k] || rp; return mul(fr.vs[k], rp + (r - rp) * kz); });
    var order = o.c.stars.map(function (s, k) { return k; }).sort(function (a, b) { return o.c.stars[a][3] - o.c.stars[b][3]; });
    var segs = []; o.c.lines.forEach(function (l) { for (var j = 1; j < l.length; j++) segs.push([l[j - 1], l[j]]); });
    // 名前を 出す 星: 明るい星 5つ + いちばん 近い星・遠い星
    var named = [], withD = order.filter(function (k) { return o.c.stars[k][2] > 0 && starName(o, k); });
    withD.slice(0, 3).forEach(function (k) { named.push(k); });
    var near = -1, far = -1;
    o.c.stars.forEach(function (s, k) { if (s[2] <= 0) return; if (near < 0 || s[2] < o.c.stars[near][2]) near = k; if (far < 0 || s[2] > o.c.stars[far][2]) far = k; });
    [near, far].forEach(function (k) { if (k >= 0 && named.indexOf(k) < 0) named.push(k); });
    var sty = styleOf(o), r = rnd(sty.seed + 3), nS0 = o.c.stars.length;
    // 星の ともる 順番
    var bxm = [(fr.box[0] + fr.box[2]) / 2, (fr.box[1] + fr.box[3]) / 2], dc = fr.pts.map(function (q) { var dx = q[0] - bxm[0], dy = q[1] - bxm[1]; return dx * dx + dy * dy; });
    var seq = order.slice();
    if (sty.ign === 1) { seq = []; segs.forEach(function (sg) { sg.forEach(function (k) { if (seq.indexOf(k) < 0) seq.push(k); }); }); order.forEach(function (k) { if (seq.indexOf(k) < 0) seq.push(k); }); }
    else if (sty.ign === 2) seq.sort(function (a, b) { return dc[a] - dc[b]; });
    else if (sty.ign === 3) seq.sort(function (a, b) { return dc[b] - dc[a]; });
    else if (sty.ign === 4) { for (var i = seq.length - 1; i > 0; i--) { var jj = Math.floor(r() * (i + 1)), tmp = seq[i]; seq[i] = seq[jj]; seq[jj] = tmp; } }
    var tOn = []; seq.forEach(function (k, q) { tOn[k] = 3.4 + (q / Math.max(1, nS0)) * (sty.ign === 4 ? 2.9 : 2.6); });
    // 線の 時刻 [はじめ, おわり, 逆向き, 両はしから]
    var segT = [], nSg = segs.length;
    if (sty.lns === 0) segs.forEach(function (sg, i) { segT.push([6.0 + 3.0 * i / nSg, 6.0 + 3.0 * (i + 1) / nSg, false, false]); });
    else if (sty.lns === 2) segs.forEach(function (sg, i) { segT.push([6.3 + r() * 0.25, 7.7 + r() * 0.25, false, true]); });
    else {   // まん中の 星から 枝が 広がる
      var dep = []; for (var k2 = 0; k2 < nS0; k2++) dep[k2] = -1;
      var inSeg = []; segs.forEach(function (sg) { inSeg[sg[0]] = inSeg[sg[1]] = true; });
      var left = function () { var best = -1; for (var k = 0; k < nS0; k++) if (inSeg[k] && dep[k] < 0 && (best < 0 || dc[k] < dc[best])) best = k; return best; };
      var st0;
      while ((st0 = left()) >= 0) {
        dep[st0] = 0; var qu = [st0];
        while (qu.length) { var c = qu.shift(); segs.forEach(function (sg) { var nb = sg[0] === c ? sg[1] : sg[1] === c ? sg[0] : -1; if (nb >= 0 && dep[nb] < 0) { dep[nb] = dep[c] + 1; qu.push(nb); } }); }
      }
      var md = 0; segs.forEach(function (sg) { md = Math.max(md, Math.min(dep[sg[0]], dep[sg[1]])); });
      var D = 3.0 / (md + 1);
      segs.forEach(function (sg) { var d0 = Math.min(dep[sg[0]], dep[sg[1]]); segT.push([6.0 + d0 * D, 6.0 + (d0 + 1) * D, dep[sg[1]] < dep[sg[0]], false]); });
    }
    // 星雲(星座の まわりに うすく 2〜3こ)
    var neb = [], bw0 = fr.box[2] - fr.box[0], bh0 = fr.box[3] - fr.box[1], pal = PAL[sty.pal];
    for (var q2 = 0; q2 < 3; q2++) {
      var v = norm(add(add(fr.b.f, fr.b.R, bxm[0] + (r() - 0.5) * bw0 * 1.3), fr.b.U, bxm[1] + (r() - 0.5) * bh0 * 1.3));
      neb.push({ v: v, s: Math.max(bw0, bh0) * (0.45 + r() * 0.4), c: pal.nb[q2 % 2], a: 0.1 + r() * 0.06 });
    }
    MV = { oi: oi, o: o, fr: fr, P3: P3, rp: rp, order: order, segs: segs, named: named, near: near, far: far, opt: opt || {}, cv: ov.querySelector('canvas'),
      sty: sty, tOn: tOn, segT: segT, neb: neb,
      t0: performance.now() + 250, yaw: 0, pitch: 0, user: false, ended: false, raf: 0, skipped: false };
    MV.x = MV.cv.getContext('2d');
    sizeCv();
    ov.querySelector('.sz-end').classList.remove('on'); ov.querySelector('.sz-skip').style.display = '';
    ov.classList.add('on');
    endTop();
    kick();
  }
  function endTop() {   // 終わりの ボタンの 上の はし(星の 名前が かぶらないように)
    var en = document.querySelector('#szMovie .sz-end'); if (!en || !MV) return;
    var on = en.classList.contains('on');
    if (!on) { en.style.visibility = 'hidden'; en.style.display = 'flex'; en.style.animation = 'none'; en.style.webkitAnimation = 'none'; }
    MV.endTop = en.offsetTop;
    if (!on) { en.style.display = ''; en.style.visibility = ''; en.style.animation = ''; en.style.webkitAnimation = ''; }
  }
  function closeMovie(quiet) {
    var ov = document.getElementById('szMovie'); if (!ov) return;
    if (MV && MV.raf) cancelAnimationFrame(MV.raf);
    var cb = MV && MV.opt.onClose; MV = null;
    ov.classList.remove('on');
    if (cb && !quiet) cb();
  }
  function kick() { if (MV && !MV.raf) MV.raf = requestAnimationFrame(frame); }
  function ease(u) { u = u < 0 ? 0 : u > 1 ? 1 : u; return u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2; }
  function seg(t, a, b) { return t <= a ? 0 : t >= b ? 1 : (t - a) / (b - a); }
  function frame(now) {
    if (!MV) return;
    MV.raf = 0;
    if (document.hidden) return;
    var t = Math.max(0, (now - MV.t0) / 1000);
    if (MV.seek != null) t = MV.seek;
    draw(t);
    if (t < END) { if (MV.seek == null) MV.raf = requestAnimationFrame(frame); }
    else if (!MV.ended) { MV.ended = true; var ov = document.getElementById('szMovie'); ov.querySelector('.sz-end').classList.add('on'); ov.querySelector('.sz-skip').style.display = 'none'; }
  }
  /* カメラ: 地球(原点)から 星座を 見る → 星座の 中心を 軸に まわる */
  function camera(t) {
    var fr = MV.fr, b = fr.b, f = b.f, R = b.R, U = b.U;
    var sy = MV.sty, ae = ease(seg(t, 0.6, sy.aEnd)), app = 1 - ae;           // 近づく(星座ごとに 来る向きが ちがう)
    var yaw = sy.ay * app, pitch = sy.ap * app, roll = sy.ar * app * app, zoom = sy.z0 + (1 - sy.z0) * ae;
    var orb = ease(seg(t, 9.2, 11.8)) - ease(seg(t, 12.9, 14.9)), pull = 1 + 0.5 * orb;
    var oy = sy.oy * orb, op = sy.op * orb;
    if (sy.orb === 3) oy = sy.oy * orb * Math.cos(Math.PI * ease(seg(t, 10.2, 13.6)));   // 左右に ゆれる
    if (MV.ended || t >= END) { oy = MV.yaw; op = MV.pitch; pull = 1 + Math.min(0.5, (Math.abs(oy) + Math.abs(op)) * 0.4); }
    // 近づく間は その場で 向きを かえる
    var F = rot(f, U, yaw), Rr = rot(R, U, yaw); F = rot(F, Rr, pitch); var Uu = rot(U, Rr, pitch);
    var C = [0, 0, 0];
    if (oy || op) {   // 星座の まん中を 軸に まわる
      var P = mul(f, MV.rp), off = mul(f, -MV.rp);
      var o1 = rot(off, U, oy), F1 = rot(f, U, oy), R1 = rot(R, U, oy);
      var o2 = rot(o1, R1, op); F = rot(F1, R1, op); Uu = rot(U, R1, op); Rr = R1;
      C = add(P, o2, pull);
    }
    if (roll && !MV.ended) { Rr = rot(Rr, F, roll); Uu = rot(Uu, F, roll); }
    return { app: app, C: C, F: F, R: Rr, U: Uu, zoom: zoom, orb: Math.max(orb, (MV.ended || t >= END) ? Math.min(1, (Math.abs(oy) + Math.abs(op)) * 1.5) : 0) };
  }
  function draw(t) {
    var x = MV.x, W = MV.W, Hh = MV.H, dpr = MV.dpr, o = MV.o, cam = camera(t);
    x.setTransform(dpr, 0, 0, dpr, 0, 0);
    x.globalCompositeOperation = 'source-over'; x.globalAlpha = 1;
    var sy = MV.sty, pal = PAL[sy.pal], lc = LINEC[sy.lc];
    x.fillStyle = rgb(pal.bg); x.fillRect(0, 0, W, Hh);
    var fade = ease(seg(t, 0, 1.4));
    // 星座が いつも 画面の よい所に おさまるように(まわしても はみ出さない)。近づく 間は 正面の 枠で
    var endK = t >= END ? 1 : ease(seg(t, 14.6, 16.0)), areaH = Hh * (0.54 - 0.16 * endK), cyT = Hh * (0.44 + 0.05 * endK);
    var bx = MV.fr.box;
    if (cam.app <= 0) {
      bx = [1e9, 1e9, -1e9, -1e9];
      MV.P3.forEach(function (p) { var q = [p[0] - cam.C[0], p[1] - cam.C[1], p[2] - cam.C[2]], z = dot(q, cam.F); if (z < MV.rp * 0.08) return; var u = dot(q, cam.R) / z, v = dot(q, cam.U) / z; bx[0] = Math.min(bx[0], u); bx[1] = Math.min(bx[1], v); bx[2] = Math.max(bx[2], u); bx[3] = Math.max(bx[3], v); });
      if (bx[0] > bx[2]) bx = MV.fr.box;
    }
    var bw = Math.max(0.02, bx[2] - bx[0]), bh = Math.max(0.02, bx[3] - bx[1]), uc = (bx[0] + bx[2]) / 2, vc = (bx[1] + bx[3]) / 2;
    var focal = Math.min(W * 0.80 / bw, areaH / bh, W / (2 * Math.tan(4 * RAD))) * cam.zoom, cx = W / 2 - uc * focal, cy = cyT + vc * focal;
    MV.focalNow = focal;
    function projD(v) { var z = dot(v, cam.F); if (z < 0.05) return null; return [cx + dot(v, cam.R) / z * focal, cy - dot(v, cam.U) / z * focal, z]; }
    function projP(p) { var q = [p[0] - cam.C[0], p[1] - cam.C[1], p[2] - cam.C[2]], z = dot(q, cam.F); if (z < MV.rp * 0.08) return null; return [cx + dot(q, cam.R) / z * focal, cy - dot(q, cam.U) / z * focal, z]; }
    x.globalCompositeOperation = 'lighter';
    // 天の川
    var hz = hazeSprite(pal.hz);
    MV.neb.forEach(function (nb) {   // 星雲(うすい 色の 雲)
      var p = projD(nb.v); if (!p) return;
      var sz = Math.min(W * 1.8, nb.s * focal * 2); if (sz < 20) return;
      x.globalAlpha = nb.a * fade * (0.85 + 0.15 * Math.sin(t * 0.4 + nb.s * 50)); x.drawImage(softSprite(nb.c), p[0] - sz / 2, p[1] - sz / 2, sz, sz);
    });
    if (sy.deco === 2) grid(projD, fade, lc);
    if (sy.deco === 3) aurora(t, fade, pal);
    milky().forEach(function (m) {
      var p = projD(m.v); if (!p) return;
      var s = Math.min(W * 0.9, Math.tan(m.s) * focal * 2); if (s < 4) return;
      if (p[0] < -s || p[0] > W + s || p[1] < -s || p[1] > Hh + s) return;
      x.globalAlpha = m.w * 0.11 * fade; x.drawImage(hz, p[0] - s / 2, p[1] - s / 2, s, s);
    });
    x.globalAlpha = 1;
    // 背景の 星(本当の 位置)
    var dimBg = 1 - 0.45 * ease(seg(t, 3.8, 6.5)) * (1 - 0.6 * cam.orb), tw = t * 1.7;
    bgv().forEach(function (s) {
      var p = projD(s.v); if (!p || p[0] < -4 || p[0] > W + 4 || p[1] < -4 || p[1] > Hh + 4) return;
      var a = s.a * fade * dimBg * (0.82 + 0.18 * Math.sin(tw + s.p));
      x.fillStyle = rgb(s.c, a.toFixed(3));
      var r = s.r * (0.9 + cam.zoom * 0.25);
      if (r < 1) x.fillRect(p[0] - r, p[1] - r, r * 2, r * 2); else { x.beginPath(); x.arc(p[0], p[1], r, 0, 6.283); x.fill(); }
      if (sy.deco === 4 && s.m < 4.6 && t < END) {   // 星の またたき(ときどき 十字に 光る)
        var ph = (t * 0.23 + s.p * 0.161) % 1;
        if (ph < 0.12) { var fa = Math.sin(ph / 0.12 * Math.PI) * fade * dimBg, Ls = (16 + (4.6 - s.m) * 7) * (0.9 + cam.zoom * 0.2);
          x.globalAlpha = fa * 0.9; x.drawImage(spikeSprite(), p[0] - Ls / 2, p[1] - Ls * 0.04, Ls, Ls * 0.08);
          x.save(); x.translate(p[0], p[1]); x.rotate(Math.PI / 2); x.drawImage(spikeSprite(), -Ls / 2, -Ls * 0.04, Ls, Ls * 0.08); x.restore();
          x.drawImage(glowSprite(s.c), p[0] - 6, p[1] - 6, 12, 12); x.globalAlpha = 1; }
      }
    });
    if (sy.deco === 0) meteors(t, fade, lc);
    if (sy.deco === 1) dust(t, fade, lc);
    // 星座の 星
    var P = MV.P3.map(function (p) { return projP(p); });
    // 地球からの 見通しの 線(まわしたとき、遠さの ちがいが わかる)
    if (cam.orb > 0.02) {
      var E = projP([0, 0, 0]) || null;
      x.globalAlpha = 0.5 * cam.orb; x.strokeStyle = 'rgba(200,180,120,.55)'; x.lineWidth = 0.7;
      if (x.setLineDash) x.setLineDash([2, 5]);
      MV.P3.forEach(function (p3, k) {
        if (o.c.stars[k][2] <= 0) return;
        var a = mul(p3, 0.35), pa = projP(a), pb = P[k]; if (!pa || !pb) return;
        x.beginPath(); x.moveTo(pa[0], pa[1]); x.lineTo(pb[0], pb[1]); x.stroke();
      });
      if (x.setLineDash) x.setLineDash([]);
      x.globalAlpha = 1;
      if (E) { var ga = glowSprite([120, 170, 255]); x.drawImage(ga, E[0] - 14, E[1] - 14, 28, 28); }
    }
    // 線(星座ごとに 色と 引き方が ちがう)
    x.lineCap = 'round';
    var gC = rgb(lc.g, 0.16), cC = rgb(lc.c, 0.9), flash = sy.lns === 2 && t < END ? Math.exp(-Math.max(0, t - 7.9) * 2.2) * (t > 7.7 ? 1 : 0) : 0;
    for (var i = 0; i < MV.segs.length; i++) {
      var TT = MV.segT[i], u = t >= END ? 1 : seg(t, TT[0], TT[1]); if (u <= 0) continue;
      var a = P[MV.segs[i][TT[2] ? 1 : 0]], b = P[MV.segs[i][TT[2] ? 0 : 1]]; if (!a || !b) continue;
      var dx = b[0] - a[0], dy = b[1] - a[1], L = Math.sqrt(dx * dx + dy * dy) || 1, g0 = Math.min(L * 0.3, 7);
      var sx = a[0] + dx / L * g0, sy2 = a[1] + dy / L * g0, tx = b[0] - dx / L * g0, ty = b[1] - dy / L * g0;
      // 全部 いっしょに: どの線も うすく 全体が 浮かび、明るく なって 一度に 光る
      var pieces = TT[3] ? [[sx, sy2, tx, ty]] : [[sx, sy2, sx + (tx - sx) * u, sy2 + (ty - sy2) * u]];
      x.globalAlpha = TT[3] ? u * u : 1;
      pieces.forEach(function (pc) {
        x.strokeStyle = gC; x.lineWidth = 5 + flash * 6; x.beginPath(); x.moveTo(pc[0], pc[1]); x.lineTo(pc[2], pc[3]); x.stroke();
        x.strokeStyle = cC; x.lineWidth = 1.3 + flash * 1.2; x.beginPath(); x.moveTo(pc[0], pc[1]); x.lineTo(pc[2], pc[3]); x.stroke();
        if (u < 1 && !TT[3]) { var hs = glowSprite(lc.c); x.drawImage(hs, pc[2] - 14, pc[3] - 14, 28, 28); }
      });
    }
    x.globalAlpha = 1;
    // 星の 光(火が ともるように 明るい星から 順に)
    var ig = seg(t, 3.4, 6.2), base = Math.min(W, Hh) / 375, nO = MV.order.length, spk = spikeSprite();
    MV.order.forEach(function (k, r) {
      var p = P[k]; if (!p) return;
      var st = o.c.stars[k], tOn = MV.tOn[k], u = t >= END ? 9 : (t - tOn) / 0.7;
      var pre = (sy.ign === 5 ? 0.08 : 0.35) * fade;   // ともる前も うっすら 見える(流れ星の ときは ほとんど 見えない)
      var lv = u <= 0 ? pre : u < 1 ? pre + (1 - pre) * u : 1, pop = u > 0 && u < 2 ? 1 + (sy.ign === 4 ? 1.7 : 0.9) * Math.exp(-u * 2.2) * Math.min(1, u * 4) : 1;
      if (sy.ign === 5 && t < END && t > tOn - 0.6 && t < tOn + 0.1) {   // 流れ星が 飛んできて 星になる
        var fu = Math.min(1, (t - tOn + 0.6) / 0.6), dd = 150 * base, th2 = 0.55 + Math.abs(sy.dir) * 0.35, ddx = Math.cos(th2) * dd * (sy.dir < 0 ? 1 : -1), ddy = -Math.sin(th2) * dd;
        var hx = p[0] + ddx * (1 - fu), hy = p[1] + ddy * (1 - fu), tl = 0.35;
        var gl = x.createLinearGradient(hx + ddx * tl, hy + ddy * tl, hx, hy); gl.addColorStop(0, rgb(lc.c, 0)); gl.addColorStop(1, rgb(lc.c, 0.85));
        x.globalAlpha = 1; x.strokeStyle = gl; x.lineWidth = 1.6 * base; x.beginPath(); x.moveTo(hx + ddx * tl, hy + ddy * tl); x.lineTo(hx, hy); x.stroke();
        x.drawImage(glowSprite(lc.c), hx - 9, hy - 9, 18, 18);
      }
      var dsc = cam.orb > 0.01 ? Math.max(0.6, Math.min(1.8, MV.rp * (1 + 0.5 * cam.orb) / p[2])) : 1;
      var c = bvRGB(st[4]), sp = glowSprite(c), sz = Math.max(14, Math.min(66, 58 - st[3] * 9)) * base * pop * dsc * (0.85 + 0.15 * Math.sin(t * 2.3 + k));
      x.globalAlpha = lv; x.drawImage(sp, p[0] - sz / 2, p[1] - sz / 2, sz, sz);
      if ((st[3] < 2.6 || (sy.ign === 4 && pop > 1.3)) && lv > 0.5) {   // 明るい星には 光の すじ(きらめく 演出では ともる 瞬間に どの星も)
        var Ls = sz * (2.2 - st[3] * 0.35) * 1.6;
        x.globalAlpha = (lv - 0.5) * 2 * 0.7; x.drawImage(spk, p[0] - Ls / 2, p[1] - Ls * 0.04, Ls, Ls * 0.08);
        x.save(); x.translate(p[0], p[1]); x.rotate(Math.PI / 2); x.drawImage(spk, -Ls / 2, -Ls * 0.04, Ls, Ls * 0.08); x.restore();
      }
      x.globalAlpha = lv; x.fillStyle = '#fffdf6'; x.beginPath(); x.arc(p[0], p[1], Math.max(0.9, 2.3 - st[3] * 0.3) * base * dsc, 0, 6.283); x.fill();
    });
    x.globalAlpha = 1; x.globalCompositeOperation = 'source-over';
    // 星の 名前(線が つながったら 出て、最後まで 消えない)。動いている 間は 名前だけ。止まる ころに 遠さも そえる
    // (2027-01-01 ノブさん「説明は 速くて 読めない。名前だけなら いい。終わったら 全部 消えるのが 気になる」)
    var la = t >= END ? 1 : ease(seg(t, 9.3, 10.3)), ld = t >= END ? 1 : ease(seg(t, 16.0, 17.0));   // 16秒で 星は 止まる
    MV.lab = [];
    if (la > 0.02) labels(P, la, base, ld);
    // 映画の 黒い 帯
    var bar = Hh * 0.075 * (1 - ease(seg(t, 14.8, 16.6)) * 0.6);
    x.fillStyle = '#000'; x.fillRect(0, 0, W, bar); x.fillRect(0, Hh - bar, W, bar);
    x.fillStyle = 'rgba(216,180,90,.35)'; x.fillRect(0, bar, W, 0.6); x.fillRect(0, Hh - bar - 0.6, W, 0.6);
    // はじめの 文字
    var a1 = seg(t, 0.4, 1.4) * (1 - seg(t, 3.0, 4.0));
    if (a1 > 0) { x.globalAlpha = a1; textC('第 ' + (MV.oi + 1) + ' の 星座', cx, Hh * 0.2, 15 * base, '#c9b07a', 0.42); x.globalAlpha = 1; }
    // 金の 粒が 舞う(題の ところ)
    var a4 = t >= END ? 0 : seg(t, 14.2, 15.2) * (1 - seg(t, 16.4, 17.2));
    if (sy.ttl === 2 && t < END && t > 13.6) gather(t, base, lc);
    else if (a4 > 0) {
      x.globalCompositeOperation = 'lighter'; var gp = glowSprite(sy.lc === 0 ? [255, 210, 120] : lc.c);
      for (var q = 0; q < 46; q++) { var ph = q * 2.399, life = ((t - 14.2) * 0.35 + q * 0.137) % 1, px = W * (0.1 + 0.8 * ((q * 0.618) % 1)) + Math.sin(t * 0.8 + ph) * 14, py = Hh * (0.36 - life * 0.3), sz2 = (6 + (q % 5) * 3) * base * (0.6 + 0.4 * Math.sin(t * 5 + ph));
        x.globalAlpha = a4 * Math.sin(life * Math.PI) * 0.9; x.drawImage(gp, px - sz2 / 2, py - sz2 / 2, sz2, sz2); }
      x.globalAlpha = 1; x.globalCompositeOperation = 'source-over';
    }
    // 題(金の 文字)
    var a3 = t >= END ? 1 : seg(t, 14.6, 16.0);
    if (a3 > 0) title(a3, t, base);
  }
  /* ── 飾り ── */
  function meteors(t, fade, lc) {   // 流れ星(同じ 向きに ときどき)
    var x = MV.x, W = MV.W, Hh = MV.H, r = rnd(MV.sty.seed + 21), dir = MV.sty.dir, base = Math.min(W, Hh) / 375;
    for (var k = 0; k < 8; k++) {
      var t0 = 1.2 + k * 1.9 + r() * 0.8, sx = W * (0.1 + r() * 0.8), sy = Hh * (0.06 + r() * 0.45), L = (90 + r() * 90) * base;
      var u = (t - t0) / 0.9; if (u <= 0 || u >= 1 || t >= 13.8) continue;
      var th = 0.42 + Math.abs(dir) * 0.45, dx = Math.cos(th) * (dir < 0 ? -1 : 1), dy = Math.sin(th), hx = sx + dx * L * 1.6 * u, hy = sy + dy * L * 1.6 * u;
      var g = x.createLinearGradient(hx - dx * L, hy - dy * L, hx, hy); g.addColorStop(0, rgb(lc.c, 0)); g.addColorStop(1, rgb(lc.c, 0.8));
      x.globalAlpha = fade * Math.sin(u * Math.PI); x.strokeStyle = g; x.lineWidth = 1.4 * base; x.beginPath(); x.moveTo(hx - dx * L, hy - dy * L); x.lineTo(hx, hy); x.stroke();
      x.drawImage(glowSprite(lc.c), hx - 7, hy - 7, 14, 14);
    }
    x.globalAlpha = 1;
  }
  function dust(t, fade, lc) {   // 光の ちり(ゆっくり ただよう)
    var x = MV.x, W = MV.W, Hh = MV.H, r = rnd(MV.sty.seed + 5), sp = glowSprite(lc.c), base = Math.min(W, Hh) / 375;
    for (var k = 0; k < 70; k++) {
      var x0 = r() * W, y0 = r() * Hh, vx = (r() - 0.5) * 9, vy = -4 - r() * 10, ph = r() * 6.28, sz = (5 + r() * 8) * base;
      var px = ((x0 + vx * t) % W + W) % W, py = ((y0 + vy * t) % Hh + Hh) % Hh;
      x.globalAlpha = fade * (0.4 + 0.35 * Math.sin(t * 1.3 + ph)); if (x.globalAlpha <= 0) continue;
      x.drawImage(sp, px - sz / 2, py - sz / 2, sz, sz);
    }
    x.globalAlpha = 1;
  }
  function grid(projD, fade, lc) {   // 天球の 線(赤経・赤緯の うすい あみ目)
    var x = MV.x, W = MV.W, Hh = MV.H;
    x.strokeStyle = rgb(lc.c, 0.2 * fade); x.lineWidth = 0.7;
    function line(fn, n) {
      x.beginPath(); var on = false;
      for (var i = 0; i <= n; i++) { var p = projD(fn(i / n)); if (!p || p[0] < -W || p[0] > 2 * W || p[1] < -Hh || p[1] > 2 * Hh) { on = false; continue; } if (on) x.lineTo(p[0], p[1]); else x.moveTo(p[0], p[1]); on = true; }
      x.stroke();
    }
    for (var ra = 0; ra < 360; ra += 15) line(function (u) { return vec(ra, -80 + 160 * u); }, 40);
    for (var de = -80; de <= 80; de += 10) line(function (u) { return vec(360 * u, de); }, 90);
  }
  function aurora(t, fade, pal) {   // 光の 帯(オーロラのように ゆれる)
    var x = MV.x, W = MV.W, Hh = MV.H;
    for (var k = 0; k < 3; k++) {
      var c = pal.nb[k % 2], y0 = Hh * (0.16 + 0.07 * k), hh = Hh * (0.16 - 0.03 * k);
      var g = x.createLinearGradient(0, y0 - hh, 0, y0 + hh * 0.15); g.addColorStop(0, rgb(c, 0)); g.addColorStop(0.75, rgb(c, 0.17)); g.addColorStop(1, rgb(c, 0));
      x.fillStyle = g; x.globalAlpha = fade * (0.75 + 0.25 * Math.sin(t * 0.7 + k));
      x.beginPath(); x.moveTo(0, y0 - hh * 1.2);
      for (var xx = 0; xx <= W + 12; xx += 12) x.lineTo(xx, y0 - hh * (0.8 + 0.4 * Math.sin(xx * 0.02 + t * 0.8 + k * 2)) + Math.sin(xx * 0.011 + t * 0.5 + k) * Hh * 0.035);
      for (var xx2 = W + 12; xx2 >= 0; xx2 -= 12) x.lineTo(xx2, y0 + Math.sin(xx2 * 0.011 + t * 0.5 + k) * Hh * 0.035);
      x.closePath(); x.fill();
    }
    x.globalAlpha = 1;
  }
  function gather(t, base, lc) {   // ちりが 集まって 題に なる
    var x = MV.x, W = MV.W, Hh = MV.H, r = rnd(MV.sty.seed + 9), gp = glowSprite(MV.sty.lc === 0 ? [255, 210, 120] : lc.c), y = Hh * 0.115 + 12;
    var u = ease(seg(t, 13.6, 15.2)), out = 1 - seg(t, 15.6, 16.6);
    x.globalCompositeOperation = 'lighter';
    for (var q = 0; q < 54; q++) {
      var sx = r() * W, sy = Hh * (0.2 + r() * 0.7), tx = W / 2 + (r() - 0.5) * W * 0.62, ty = y + (r() - 0.5) * 30 * base, sz = (5 + r() * 8) * base;
      var px = sx + (tx - sx) * u + Math.sin(t * 3 + q) * 4 * (1 - u), py = sy + (ty - sy) * u;
      x.globalAlpha = Math.min(1, seg(t, 13.6, 14.2)) * out * 0.9; x.drawImage(gp, px - sz / 2, py - sz / 2, sz, sz);
    }
    x.globalAlpha = 1; x.globalCompositeOperation = 'source-over';
  }
  function textC(s, x0, y0, size, col, sp) {
    var x = MV.x; x.font = '600 ' + Math.round(size) + 'px ' + MIN; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = col;
    if (sp && x.letterSpacing !== undefined) { x.letterSpacing = Math.round(size * sp) + 'px'; x.fillText(s, x0 + size * sp / 2, y0); x.letterSpacing = '0px'; }
    else x.fillText(s, x0, y0);
  }
  function labFonts(base) { return ['600 ' + Math.round(14.5 * base) + 'px ' + MIN, '600 ' + Math.round(12.5 * base) + 'px ' + MIN]; }
  function labBounds(base) {   // 止まった 画面で 札を 置いて よい 上と 下(題の 下 〜 ボタンの 上)
    var size = Math.min(40 * base, MV.W * 0.8 / Math.max(3, MV.o.ja.length));
    return [MV.H * 0.115 + 12 + size * 1.75 + 13 * base, (MV.endTop > 0 ? MV.endTop : MV.H - 150) - 8];
  }
  /* 止まった 画面での 札の 置き場所。星や 線を かくさない 所を さがして、星からの ずれを 覚える(1回だけ 計算) */
  function finPlace(P, base) {
    var x = MV.x, o = MV.o, W = MV.W, used = [], out = {}, g = 11 * base, h = 42 * base, f = labFonts(base), yb = labBounds(base);
    var pts = [];
    P.forEach(function (p, k) { if (p) pts.push([p[0], p[1], 10, k]); });
    MV.segs.forEach(function (sg) { var a = P[sg[0]], b = P[sg[1]]; if (!a || !b) return; [0.2, 0.35, 0.5, 0.65, 0.8].forEach(function (u) { pts.push([a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, 3, -1]); }); });
    MV.named.forEach(function (k) {
      var p = P[k], t1 = starName(o, k); if (!p || !t1) return;
      x.font = f[0]; var w = x.measureText(t1).width; x.font = f[1]; w = Math.max(w, x.measureText(lyText(o.c.stars[k][2])).width) + 12;
      var c = [[p[0] + g, p[1] - h / 2], [p[0] - g - w, p[1] - h / 2], [p[0] - w / 2, p[1] + g], [p[0] - w / 2, p[1] - g - h],
        [p[0] + g * 0.7, p[1] + g * 0.7], [p[0] + g * 0.7, p[1] - g * 0.7 - h], [p[0] - g * 0.7 - w, p[1] + g * 0.7], [p[0] - g * 0.7 - w, p[1] - g * 0.7 - h],
        [p[0] + g, p[1] + g * 2.2], [p[0] + g, p[1] - g * 2.2 - h], [p[0] - g - w, p[1] + g * 2.2], [p[0] - g - w, p[1] - g * 2.2 - h]];
      var best = null, bs = 1e9;
      c.forEach(function (q, ci) {
        var lx = Math.max(6, Math.min(W - 6 - w, q[0])), ly = q[1];
        if (ly < yb[0] || ly + h > yb[1]) return;
        for (var i = 0; i < used.length; i++) { var u = used[i]; if (lx < u[0] + u[2] + 3 && lx + w + 3 > u[0] && ly < u[1] + u[3] + 3 && ly + h + 3 > u[1]) return; }
        var sc = ci * 0.6 + Math.abs(lx - q[0]) * 0.5;
        pts.forEach(function (pt) { if (pt[3] === k) { if (pt[0] > lx - 2 && pt[0] < lx + w + 2 && pt[1] > ly - 2 && pt[1] < ly + h + 2) sc += 40; return; } if (pt[0] > lx - 4 && pt[0] < lx + w + 4 && pt[1] > ly - 4 && pt[1] < ly + h + 4) sc += pt[2]; });
        if (sc < bs) { bs = sc; best = [lx, ly]; }
      });
      if (!best) {   // どこも だめなら: 右に 置いて、上下に よける
        var lx2 = Math.max(6, Math.min(W - 6 - w, p[0] + g)), ly2 = Math.max(yb[0], Math.min(yb[1] - h, p[1] - h / 2)), n = 0;
        var hit = function () { for (var i = 0; i < used.length; i++) { var u = used[i]; if (lx2 < u[0] + u[2] && lx2 + w > u[0] && ly2 < u[1] + u[3] && ly2 + h > u[1]) return u; } return null; }, u2;
        while ((u2 = hit()) && n++ < 30) ly2 = u2[1] + u2[3] + 2;
        if (ly2 + h > yb[1]) { ly2 = yb[1] - h; n = 0; while ((u2 = hit()) && n++ < 30) ly2 = u2[1] - h - 2; }
        best = [lx2, ly2];
      }
      used.push([best[0], best[1], w, h]);
      out[k] = [best[0] - p[0], best[1] - p[1]];
    });
    return out;
  }
  function labels(P, a, base, det) {   // det: 0 = 名前だけ(動いている 間) / 1 = 名前 + 遠さ(止まった 画面)
    var x = MV.x, o = MV.o, used = MV.lab || [], f = labFonts(base);
    var h1 = 25 * base, h = h1 + 17 * base * det, yb = labBounds(base);
    var fin = det > 0 ? (MV.fin || (MV.fin = finPlace(P, base))) : null, free = !fin || MV.user;   // free: 札どうしが 重なったら よける
    x.textBaseline = 'middle'; x.textAlign = 'left';
    MV.named.forEach(function (k) {
      var p = P[k]; if (!p) return;
      var st = o.c.stars[k], t1 = starName(o, k), t2 = lyText(st[2]); if (!t1) return;
      x.font = f[0]; var w1 = x.measureText(t1).width; x.font = f[1]; var w2 = x.measureText(t2).width;
      var w = w1 + Math.max(0, w2 - w1) * det + 12;
      var lx = p[0] + 14 * base, ly2 = p[1] - h / 2;
      if (lx + w > MV.W - 6) lx = p[0] - 14 * base - w;
      if (fin && fin[k]) { lx += (p[0] + fin[k][0] - lx) * det; ly2 += (p[1] + fin[k][1] - ly2) * det; }
      lx = Math.max(6, Math.min(MV.W - 6 - w, lx));
      if (free) {
        var hit = function () { for (var i = 0; i < used.length; i++) { var u = used[i]; if (lx < u[0] + u[2] && lx + w > u[0] && ly2 < u[1] + u[3] && ly2 + h > u[1]) return u; } return null; }, u, g = 0;
        while ((u = hit()) && g++ < 30) ly2 = u[1] + u[3] + 2;
        if (fin && ly2 + h > yb[1]) { ly2 = yb[1] - h; g = 0; while ((u = hit()) && g++ < 30) ly2 = u[1] - h - 2; }   // 下の ボタンに かぶらないように 上へ よける
      }
      used.push([lx, ly2, w, h]);
      x.globalAlpha = a;
      var nx = Math.max(lx, Math.min(lx + w, p[0])), ny = Math.max(ly2, Math.min(ly2 + h, p[1]));
      x.strokeStyle = 'rgba(216,180,90,.7)'; x.lineWidth = 0.8; x.beginPath(); x.moveTo(p[0], p[1]); x.lineTo(nx, ny); x.stroke();
      x.fillStyle = 'rgba(3,5,16,.66)'; x.fillRect(lx, ly2, w, h);
      x.font = f[0]; x.fillStyle = '#f6dc92'; x.fillText(t1, lx + 6, ly2 + h1 * 0.52);
      if (det > 0.02) { x.globalAlpha = a * det; x.font = f[1]; x.fillStyle = '#e8dcbc'; x.fillText(t2, lx + 6, ly2 + h1 + 6.5 * base * det); }
    });
    x.globalAlpha = 1;
  }
  function fitText(s, x0, y0, size, col, maxW) {
    var x = MV.x; x.font = '600 ' + Math.round(size) + 'px ' + MIN; var w = x.measureText(s).width;
    if (w > maxW) { size = size * maxW / w; x.font = '600 ' + Math.round(size) + 'px ' + MIN; }
    x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = col; x.fillText(s, x0, y0);
  }
  function title(a, t, base) {
    var x = MV.x, W = MV.W, Hh = MV.H, o = MV.o, y = Hh * 0.115 + 12, size = Math.min(40 * base, W * 0.8 / Math.max(3, o.ja.length));
    var e = ease(a);
    x.globalAlpha = e;
    x.font = '600 ' + Math.round(size) + 'px ' + MIN; x.textAlign = 'center'; x.textBaseline = 'middle';
    var tw = x.measureText(o.ja).width, sw = (t - 15.2) / 1.6, g = x.createLinearGradient(W / 2 - tw / 2, 0, W / 2 + tw / 2, 0), ttl = MV.sty.ttl;
    var p = Math.max(0, Math.min(1, sw));
    if (ttl !== 0) p = 1;   // 光が はしるのは 1つめの 出方だけ
    g.addColorStop(0, '#d9a94a'); g.addColorStop(Math.max(0, p - 0.18), '#e8bd5c'); g.addColorStop(p, '#fff7d6'); g.addColorStop(Math.min(1, p + 0.18), '#e8bd5c'); g.addColorStop(1, '#c08f33');
    x.shadowColor = 'rgba(255,200,90,.55)'; x.shadowBlur = 18 * base;
    x.fillStyle = g;
    if (ttl === 1 && t < END) {   // 1字ずつ 下から 浮かぶ
      x.globalAlpha = 1; x.textAlign = 'left'; var cs = o.ja.split(''), xx = W / 2 - tw / 2;
      cs.forEach(function (ch, i) { var cu = ease(Math.max(0, Math.min(1, (t - 14.6 - i * 0.12) / 0.7))); x.globalAlpha = cu; x.fillText(ch, xx, y + (1 - cu) * 26 * base); xx += x.measureText(ch).width; });
      x.textAlign = 'center'; x.globalAlpha = e;
    } else x.fillText(o.ja, W / 2, y + (ttl === 2 ? 0 : (1 - e) * 10));
    x.shadowBlur = 0;
    textC(o.en.toUpperCase(), W / 2, y + size * 0.85, 12 * base, '#cdb57c', 0.4);
    var lw = Math.min(W * 0.6, tw + 40) * e;
    x.strokeStyle = 'rgba(216,180,90,.75)'; x.lineWidth = 0.8;
    x.beginPath(); x.moveTo(W / 2 - lw / 2, y + size * 1.25); x.lineTo(W / 2 - 8, y + size * 1.25); x.moveTo(W / 2 + 8, y + size * 1.25); x.lineTo(W / 2 + lw / 2, y + size * 1.25); x.stroke();
    x.fillStyle = '#f0d27e'; x.save(); x.translate(W / 2, y + size * 1.25); x.rotate(Math.PI / 4); x.fillRect(-3, -3, 6, 6); x.restore();
    var h = H && H[o.id];
    var sub = h && h.catch ? h.catch : '星 ' + o.n + 'こ  ・  ' + (MV.oi + 1) + ' / ' + O.length;
    fitText(sub, W / 2, y + size * 1.75, 13.5 * base, '#e9dcb5', W - 40);
    x.globalAlpha = 1;
  }

  /* ── お話の ページ ── */
  function storyDom() {
    var d = document.getElementById('szStory'); if (d) return d;
    d = el('div', 'sz-story'); d.id = 'szStory'; d.setAttribute('role', 'dialog');
    d.innerHTML = '<div class="sbar"><button type="button" class="pill" data-x>← もどる</button><b id="szStT"></b><span style="width:56px"></span></div><div class="sbody"><div class="sin" id="szStB"></div></div>';
    document.body.appendChild(d);
    d.querySelector('[data-x]').onclick = function () { api.sound('tap'); closeStory(); };
    return d;
  }
  function paras(t, first) {
    return String(t || '').split(/\n\s*\n/).map(function (p, i) { p = p.trim(); if (!p) return ''; if (/^■\s*/.test(p)) return '<h3>' + esc(p.replace(/^■\s*/, '')) + '</h3>'; return '<p' + (first && i === 0 ? ' class="first"' : '') + '>' + esc(p).replace(/\n/g, '<br>') + '</p>'; }).join('');
  }
  function openStory(oi) {
    css(); var d = storyDom(), o = O[oi];
    d.querySelector('#szStT').textContent = o.ja;
    d.querySelector('#szStB').innerHTML = '<div class="sz-msg">よんでいます…</div>';
    d.classList.add('on'); d.querySelector('.sbody').scrollTop = 0;
    hanashi(function () {
      var h = H[o.id] || null, s = '<div class="sz-read">';
      s += '<div style="text-align:center;margin:-4px 0 14px">' + miniSvg(o, 180, 130).replace('<svg ', '<svg style="width:62%;max-width:240px" ') + '<div style="font-size:13px;letter-spacing:.3em;color:#bfae80">' + esc(o.en) + '</div></div>';
      if (h && h.catch) s += '<div class="catch">' + esc(h.catch) + '</div>';
      var kan = h && h.kantan ? kantanHtml(h.kantan) : '';
      s += kan;
      if (!h || !(h.shinwa || h.mame || h.mitsukekata)) s += '<div class="yet">この 星座の お話は じゅんびちゅうです。<br>もうすこし まってね。</div>';
      if (h && h.shinwa) s += '<h3>ギリシャ神話</h3>' + paras(h.shinwa, true);
      if (h && h.mame && h.mame.length) s += '<h3>知らなかった 話</h3><ul>' + h.mame.map(function (m) { return '<li>' + esc(m) + '</li>'; }).join('') + '</ul>';
      if (h && h.mitsukekata) s += '<h3>見つけ方</h3>' + paras(h.mitsukekata);
      s += hoshiHtml(o, h);
      s += hikariHtml(o, h);
      if (h && h.wamei) s += '<h3>日本での よび名</h3>' + paras(h.wamei);
      if (h && h.sources && h.sources.length) s += '<div class="src">出典: ' + h.sources.map(srcText).join(' / ') + '</div>';
      s += '<div class="src">星の 位置・遠さ・色: HYG Database v4.1(CC BY-SA 4.0)。遠さは 測りかたで かわるので「およそ」です。</div></div>';
      d.querySelector('#szStB').innerHTML = s;
    });
  }
  /* かんたんに いうと(ここだけ 読めば 分かる まとめ) */
  function kantanHtml(k) {
    function furi(v) { return esc(v).replace(/\{([^|{}]+)\|([^|{}]+)\}/g, '<ruby>$1<rt>$2</rt></ruby>').replace(/\n/g, '<br>'); }   // {漢字|よみ} は ふりがな
    function row(t, v) { return v ? '<div class="kr"><span>' + t + '</span><p>' + furi(v) + '</p></div>' : ''; }
    return '<div class="sz-kan"><b class="kt">かんたんに いうと</b>' + row('どんな 星座?', k.nani) + row('どんな お話?', k.hanashi) + row('いつ 見える?', k.itsu) + '</div>' +
      '<div class="sz-more"><i></i><b>ここから くわしい お話</b><i></i></div><div class="sz-more2">もっと 知りたい 人は、このまま 下へ どうぞ</div>';
  }
  function srcText(x) {
    var t = typeof x === 'string' ? x : (x && (x.title || x.name || x.url)) || '';
    if (/^https?:\/\//.test(t)) { try { t = decodeURIComponent(t); } catch (e) {} t = t.replace(/^https?:\/\//, '').replace(/^ja\.wikipedia\.org\/wiki\//, 'ウィキペディア「').replace(/^en\.wikipedia\.org\/wiki\//, 'Wikipedia(英語)「'); if (/「/.test(t)) t = t.replace(/_/g, ' ') + '」'; }
    return esc(t);
  }
  function hipIndex(o, hip) { for (var k = 0; k < o.c.stars.length; k++) if (+o.c.stars[k][6] === +hip) return k; return -1; }
  function mainStars(o, h) {
    var out = [];
    if (h && h.hoshi && h.hoshi.length) h.hoshi.forEach(function (x) { var k = hipIndex(o, x.hip); out.push({ k: k, name: x.name || (k >= 0 ? starName(o, k) : ''), text: x.text || '' }); });
    else o.seat.slice(0, 4).forEach(function (k) { if (starName(o, k)) out.push({ k: k, name: starName(o, k), text: '' }); });
    return out;
  }
  function hoshiHtml(o, h) {
    var list = mainStars(o, h); if (!list.length) return '';
    return '<h3>主な 星</h3>' + list.map(function (m) {
      var st = m.k >= 0 ? o.c.stars[m.k] : null, c = st ? bvRGB(st[4]) : [240, 220, 170];
      var info = st ? (st[3] < 1.5 ? 'とても 明るい' : st[3] < 3 ? '明るい' : 'ひかえめな') + ' ' + colorName(st[4]) + '星(' + st[3].toFixed(1) + '等)' + (st[2] > 0 ? '  ・  ' + lyText(st[2]) : '') : '';
      return '<div class="star"><b><span class="sz-dot" style="background:' + rgb(c) + ';color:' + rgb(c) + '"></span>' + esc(m.name) + '</b>' + (info ? '<small>' + info + '</small>' : '') + (m.text ? '<p>' + esc(m.text) + '</p>' : '') + '</div>';
    }).join('');
  }
  function hikariHtml(o, h) {
    var list = mainStars(o, h).filter(function (m) { return m.k >= 0 && o.c.stars[m.k][2] > 0; });
    if (!list.length) return '';
    list.sort(function (a, b) { return o.c.stars[a.k][2] - o.c.stars[b.k][2]; });
    return '<h3>光の 旅</h3><p>星の 光は、宇宙を 旅して やっと 目に とどきます。光の 速さでも、1年で 進めるのは 1光年。<br>だから 夜空の 星は「むかしの 姿」なのです。</p>' +
      list.map(function (m) { var st = o.c.stars[m.k], c = bvRGB(st[4]); return '<div class="star"><b><span class="sz-dot" style="background:' + rgb(c) + ';color:' + rgb(c) + '"></span>' + esc(m.name) + '  <span style="font-size:14px;color:#bfae80;font-weight:400">' + lyText(st[2]) + '</span></b><p>' + esc(hikariText(st[2])) + '</p></div>'; }).join('');
  }
  function closeStory() { var d = document.getElementById('szStory'); if (d) d.classList.remove('on'); }

  /* ── 一覧から えらんだとき ── */
  function openSheet(oi) {
    css(); var d = document.getElementById('szSheet');
    if (!d) { d = el('div', 'sz-sheet'); d.id = 'szSheet'; document.body.appendChild(d);
      d.onclick = function (e) { if (e.target === d) { closeSheet(); return; } var b = e.target.closest('[data-a]'); if (!b) return; api.sound('tap'); var a = b.getAttribute('data-a'), i = +d.getAttribute('data-o'); closeSheet(); if (a === 'mv') openMovie(i, {}); else if (a === 'st') openStory(i); }; }
    var o = O[oi]; d.setAttribute('data-o', oi);
    d.innerHTML = '<div class="in"><div style="width:60%;margin:0 auto 6px">' + miniSvg(o, 160, 110) + '</div><b>' + esc(o.ja) + '</b><small>' + esc(o.en) + '  ・  星 ' + o.n + 'こ</small>' +
      '<button type="button" class="sz-btn gold" data-a="mv">✦ 完成の 演出を 見る</button><button type="button" class="sz-btn" data-a="st">📖 お話を 読む</button><button type="button" class="sz-btn" data-a="x">とじる</button></div>';
    d.classList.add('on');
  }
  function closeSheet() { var d = document.getElementById('szSheet'); if (d) d.classList.remove('on'); }

  /* ── スペシャルカード(88星座 全部で) ── */
  var cardUrl = null;
  function cardFront() {
    if (cardUrl) return cardUrl;
    var W = 600, Hh = 840, c = document.createElement('canvas'); c.width = W; c.height = Hh; var x = c.getContext('2d'), r = rnd(2027);
    // 金箔
    var g = x.createLinearGradient(0, 0, W, Hh);
    [[0, '#f8e49a'], [0.18, '#c4922f'], [0.36, '#fff1bd'], [0.52, '#b07a1e'], [0.7, '#f3d47c'], [0.86, '#a36d17'], [1, '#f1d27a']].forEach(function (s) { g.addColorStop(s[0], s[1]); });
    x.fillStyle = g; x.fillRect(0, 0, W, Hh);
    for (var i = 0; i < 2600; i++) { var a = r(); x.fillStyle = a > 0.5 ? 'rgba(255,250,220,' + (r() * 0.35).toFixed(2) + ')' : 'rgba(90,55,5,' + (r() * 0.18).toFixed(2) + ')'; x.fillRect(r() * W, r() * Hh, 1 + r() * 2.2, 1 + r() * 2.2); }
    for (var k = 0; k < 14; k++) { x.strokeStyle = 'rgba(255,248,215,' + (0.05 + r() * 0.08).toFixed(2) + ')'; x.lineWidth = 6 + r() * 30; x.beginPath(); var yy = r() * Hh * 1.4 - Hh * 0.2; x.moveTo(-20, yy); x.lineTo(W + 20, yy - W * 0.5); x.stroke(); }
    // 内側の 紺の 板
    var m = 40, iw = W - m * 2, ih = Hh - m * 2;
    x.fillStyle = '#3b2a07'; x.fillRect(m - 6, m - 6, iw + 12, ih + 12);
    x.fillStyle = '#e8c86e'; x.fillRect(m - 3, m - 3, iw + 6, ih + 6);
    var gi = x.createRadialGradient(W / 2, Hh * 0.42, 20, W / 2, Hh * 0.45, Hh * 0.62); gi.addColorStop(0, '#1d2a5e'); gi.addColorStop(0.55, '#0b1131'); gi.addColorStop(1, '#03050f');
    x.fillStyle = gi; x.fillRect(m, m, iw, ih);
    for (var s2 = 0; s2 < 260; s2++) { x.fillStyle = 'rgba(255,240,210,' + (r() * 0.5).toFixed(2) + ')'; x.fillRect(m + r() * iw, m + r() * ih, r() < 0.9 ? 1 : 2, r() < 0.9 ? 1 : 2); }
    // 題
    x.textAlign = 'center'; x.textBaseline = 'middle';
    var tg = x.createLinearGradient(0, m + 30, 0, m + 80); tg.addColorStop(0, '#fff4c6'); tg.addColorStop(0.5, '#e3b552'); tg.addColorStop(1, '#a87623');
    x.fillStyle = tg; x.font = '600 40px ' + MIN; x.fillText((T && T.title) || '星座の 書', W / 2, m + 50);
    x.fillStyle = '#c9a858'; x.font = '600 15px ' + MIN; x.fillText('全天 八十八星座 ・ すべて 完成', W / 2, m + 86);
    x.strokeStyle = 'rgba(216,180,90,.8)'; x.lineWidth = 1; x.beginPath(); x.moveTo(m + 40, m + 104); x.lineTo(W - m - 40, m + 104); x.stroke();
    // 88星座
    var cols = 8, rows = 11, gx = m + 14, gy = m + 116, cw = (iw - 28) / cols, ch = (ih - 116 - 66) / rows;
    O.forEach(function (o, i) {
      var P = fit2d(o, cw, ch, 5), ox = gx + (i % cols) * cw, oy = gy + Math.floor(i / cols) * ch;
      x.strokeStyle = 'rgba(226,190,100,.85)'; x.lineWidth = 0.8; x.beginPath();
      o.c.lines.forEach(function (l) { l.forEach(function (k, j) { var p = P[k]; if (j) x.lineTo(ox + p[0], oy + p[1]); else x.moveTo(ox + p[0], oy + p[1]); }); });
      x.stroke();
      o.c.stars.forEach(function (st, k) { x.fillStyle = rgb(bvRGB(st[4])); x.beginPath(); x.arc(ox + P[k][0], oy + P[k][1], Math.max(0.7, 1.8 - st[3] * 0.25), 0, 7); x.fill(); });
    });
    // 下の 札
    x.fillStyle = '#c9a858'; x.font = '600 16px ' + MIN; x.fillText('星座めぐり  達成 記念', W / 2, Hh - m - 34);
    x.font = '600 12px ' + MIN; x.fillStyle = '#9d8650'; x.fillText('715 STARS ・ 88 CONSTELLATIONS', W / 2, Hh - m - 14);
    // 四すみの 飾り
    [[m, m, 1, 1], [W - m, m, -1, 1], [m, Hh - m, 1, -1], [W - m, Hh - m, -1, -1]].forEach(function (q) {
      x.save(); x.translate(q[0], q[1]); x.scale(q[2], q[3]);
      x.strokeStyle = '#f0d27e'; x.lineWidth = 1.6; x.beginPath(); x.moveTo(6, 52); x.quadraticCurveTo(6, 6, 52, 6); x.stroke();
      x.beginPath(); x.moveTo(12, 34); x.quadraticCurveTo(12, 12, 34, 12); x.stroke();
      x.fillStyle = '#fff1c0'; x.beginPath(); x.arc(16, 16, 3, 0, 7); x.fill();
      x.restore();
    });
    try { cardUrl = c.toDataURL('image/jpeg', 0.9); } catch (e) { cardUrl = ''; }
    return cardUrl;
  }
  function cardBox(fresh) {
    var box = root && root.querySelector('#szCardBox'); if (!box) return;
    var s = z(), own = api.stars() >= TOTAL && s.seen >= O.length;
    tokubetsu(function () {
      if (!alive) return;
      var t = T || {}, front = cardFront();
      var h = '<div class="sz-cardwrap' + (own ? '' : ' sz-lockcard') + (fresh ? ' sz-new' : '') + '"><div class="sz-card" id="szCard"><div class="sz-face sz-front"><img src="' + front + '" alt="スペシャルカード"></div>' +
        '<div class="sz-face sz-back"><div class="sz-back-in"><div class="o">✦ ✦ ✦</div><h3>' + esc(t.title || '星座の 書') + '</h3><p>' + (own ? esc(t.lead || 'ここに 文が 入ります(じゅんびちゅう)') : '') + '</p><small>タップで 表に もどる</small></div></div></div>' +
        (own ? '' : '<div class="sz-lockmsg"><b>スペシャルカード</b>88の 星座が 全部 そろうと<br>もらえます<br><span style="font-size:14px;color:#cdbb8a">あと ' + (O.length - doneCount(Math.min(api.stars(), s.shown))) + ' 星座</span></div>') + '</div>';
      if (own) {
        h += '<div class="sz-tap">カードを タップすると うらがえります</div>';
        h += t.body ? '<div class="sz-read">' + paras(t.body, true) + (t.sources && t.sources.length ? '<div class="src">出典: ' + t.sources.map(srcText).join(' / ') + '</div>' : '') + '</div>'
          : '<div class="sz-read"><div class="yet">カードの 文は じゅんびちゅうです。</div></div>';
      }
      box.innerHTML = h;
      var cd = box.querySelector('#szCard');
      if (own) cd.onclick = function () { api.sound('tap'); cd.classList.toggle('flip'); };
    });
  }

  /* 確かめ用(試しの スクリプトから 使う) */
  function _seek(t) { if (!MV) return false; MV.seek = t; if (MV.raf) cancelAnimationFrame(MV.raf); MV.raf = 0; frame(performance.now()); return true; }

  return {
    ready: ready, texts: texts, open: open, hide: hide, gain: gain, consAt: consAt, doneCount: doneCount, leftClears: leftClears,
    openMovie: openMovie, closeMovie: closeMovie, openStory: openStory, hikariText: hikariText, eraOf: eraOf, _seek: _seek, _lab: function () { return MV && MV.lab ? MV.lab : []; }, _style: function (i) { return styleOf(O[i]); },
    order: function () { return O; }, total: function () { return TOTAL; }, busy: function () { return busy; }, movieOn: function () { return !!MV; }
  };
})();
