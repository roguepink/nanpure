/* BGM(うしろで 小さく ながれる 音楽)。2026-12-31 ノブさん「じゃまにならない ポップな曲を たくさん・場面に 合わせて・流す/流さないの ボタン」
   曲は Flow Music で作り、media/bgm/ に 置く(大きいので オフラインの 覚えには 入れない。流すときに 1曲ずつ 読む)。
   場面ごとに 曲の 組があり、組の中から ランダムに 流す。1曲 終わると 同じ組の ちがう曲へ。
   はじめは「流さない」。オンにした人だけ 流れる(電車の中などで 急に 鳴らないように)。
   この ファイルが 読めなくても ゲームは そのまま 動く(BGM の ボタンが 出ないだけ)。 */
var Bgm = (function () {
  // 組: home(はじめ・ステージ)/ play(あそぶ)/ niwa(庭・花)/ tabi(絵はがき)/ event(季節)/ seiza(星座めぐり)
  var LIST = {
    home: ['whisker-puzzle', 'kitty-count', 'whisker-swing'],
    play: ['gentle-puzzle', 'quiet-focus', 'gentle-numbers', 'morning-sudoku', 'music-box-puzzle', 'sunny-numbers', 'number-garden'],
    niwa: ['garden-blooms', 'spring-garden', 'blooming-garden'],
    tabi: ['postcard-memories', 'postcard-waltz', 'ancient-roads'],
    event: [],                                   // 季節の 曲が ない ときは あそぶ曲から
    seiza: [],                                   // 星座めぐり(ケース・一覧・お話・カード・演出)。空の ときは 今までどおり はじめの 曲
    'ev-shogatsu2027': ['new-year-dawn'],         // 季節の イベントは その季節の 曲だけ(S.ev.id で えらぶ)
    'ev-setsubun2027': ['bean-festival', 'lucky-ogre-hop', 'lucky-ogre-hop-b']
  };
  var SCENE = { home: 'home', map: 'home', play: 'play', niwa: 'niwa', hana: 'niwa', tabi: 'tabi', event: 'event', seiza: 'seiza' };
  var VOL = 0.32;        // じゃまに ならない 大きさ
  var a = null, on = false, group = '', track = '', fadeT = 0, want = '', hidden = false, held = false;

  function pickFrom(g) {
    var l = LIST[g] && LIST[g].length ? LIST[g] : (LIST.play.length ? LIST.play : []);
    if (!l.length) return '';
    if (l.length === 1) return l[0];
    var t; do { t = l[Math.floor(Math.random() * l.length)]; } while (t === track);
    return t;
  }
  function fade(to, ms, done) {
    clearInterval(fadeT);
    if (!a) { if (done) done(); return; }
    var from = a.volume, steps = Math.max(1, Math.round(ms / 50)), k = 0;
    fadeT = setInterval(function () {
      k++; try { a.volume = Math.max(0, Math.min(1, from + (to - from) * k / steps)); } catch (e) {}
      if (k >= steps) { clearInterval(fadeT); if (done) done(); }
    }, 50);
  }
  function start(t) {
    if (!t) return;
    if (!a) {
      a = new Audio(); a.preload = 'auto';
      a.addEventListener('ended', function () { if (on) start(pickFrom(group)); });
      a.addEventListener('error', function () { if (on) setTimeout(function () { if (on) start(pickFrom(group)); }, 4000); });
    }
    track = t;
    a.src = 'media/bgm/' + t + '.m4a';
    try { a.volume = 0; } catch (e) {}
    var pr; try { pr = a.play(); } catch (e) {}
    if (pr && pr.then) pr.then(function () { fade(VOL, 1200); }, function () { held = true; });
    else fade(VOL, 1200);
  }
  function stop(ms) {
    if (!a) return;
    fade(0, ms || 500, function () { try { a.pause(); } catch (e) {} });
  }
  /* 場面が かわった */
  function scene(id) {
    want = SCENE[id] || 'home';
    if (want === 'seiza' && !LIST.seiza.length) want = 'home';
    if (want === 'event') { var eid = window.S && S.ev && S.ev.id; if (eid && LIST['ev-' + eid] && LIST['ev-' + eid].length) want = 'ev-' + eid; }
    if (!on || hidden) return;
    if (want === group && a && !a.paused) return;     // 同じ組なら そのまま 流しつづける
    var g = want;
    if (a && !a.paused) fade(0, 600, function () { group = g; start(pickFrom(g)); });
    else { group = g; start(pickFrom(g)); }
  }
  function set(v) {
    on = !!v;
    if (on) { group = ''; scene(want || 'home'); } else stop(400);
  }
  /* ほかの 音楽(テーマソング・MV)が 流れる間は 止める */
  function pause() { if (a && !a.paused) stop(300); }
  function resume() { if (on && !hidden) { group = ''; scene(want); } }
  // 画面を 閉じたら 止める。もどったら つづきから
  document.addEventListener('visibilitychange', function () {
    hidden = document.hidden;
    if (!on) return;
    if (hidden) { if (a) try { a.pause(); } catch (e) {} }
    else if (a && track) { var p; try { p = a.play(); } catch (e) {} if (p && p.catch) p.catch(function () { held = true; }); }
  });
  // スマホは さわるまで 音を 出せない → 最初に さわったときに 流しはじめる
  document.addEventListener('pointerdown', function () {
    if (held && on) { held = false; if (a && track) { try { a.play(); fade(VOL, 800); } catch (e) {} } }
  }, true);
  function count() { var n = 0; for (var g in LIST) n += LIST[g].length; return n; }
  return { set: set, scene: scene, pause: pause, resume: resume, count: count, LIST: LIST, isOn: function () { return on; }, now: function () { return track; } };
})();
