'use strict';
/* 季節のイベントの「完成カード」(2026-12-10 ノブさんの考えから)
   - カードの中のツリーは、その人が 1つずつ 飾った ツリーそのもの(下の絵 + 飾り 25こ + 星)
   - ナンプレねこ(タマ)が こっそり 登場
   - 昔のシールのような キラキラの カード。柄は 3つから 1つだけ えらぶ
   - 「限定」の 文字は 入れない。完成した 日付だけ(2026年12月20日)
   古い iPhone でも 動くように var と function だけ。絵は canvas で その場で 作る(保存は しない) */
var EvCard = (function () {
  var W = 720, H = 1000;
  var WIN = { x: 105, y: 110, w: 510, h: 680 };     // ツリーの 窓(3:4)。下の絵は まわりを 少し 切って ツリーを 大きく
  var CROP = { x: .06, y: .015, w: .88, h: .88 };
  var STYLES = [
    { id: 'kin', shape: 'arch', night: 'warm', nightImg: 'img/event/xmas-night-warm.jpg', name: 'きんの キラキラ', bg: ['#fff6c8', '#f3c33a', '#b8860b'], frame: ['#fff7d1', '#e6b422', '#fff3b0', '#b8860b', '#ffe680'],
      dot: ['#ffffff', '#fff3a0', '#ffd23f'], mark: '✦', date: '#7a4d00', ribbon: '#fff8dc', cat: 'img/event/xmas-neko1.png' },
    { id: 'yozora', shape: 'round', night: 'color', nightImg: 'img/event/xmas-night-color.jpg', name: 'よぞらの 星', bg: ['#2b3f86', '#15214f', '#070c26'], frame: ['#e9f1ff', '#9fb7e8', '#ffffff', '#7a8fc4', '#dfe8ff'],
      dot: ['#ffffff', '#cfe0ff', '#fff6b0'], mark: '★', date: '#ffffff', ribbon: '#1b2a60', cat: 'img/event/xmas-neko2.png', aurora: true },
    { id: 'yuki', shape: 'wave', name: 'ゆきの けっしょう', bg: ['#ffffff', '#d8efff', '#9fd2f5'], frame: ['#ffd6f0', '#c8f0ff', '#fff4b8', '#d4c8ff', '#c8ffe0'],
      dot: ['#ffffff', '#e6f6ff', '#ffe9fb'], mark: '❄', date: '#2a5d8a', ribbon: '#ffffff', cat: 'img/event/xmas-neko3.png', day: 'pink' }
  ];
  var imgs = {};
  function loadImg(src, cb) {   // 同じ絵を 何回 たのまれても、読みこみ おわりを みんなに 知らせる
    if (!src) return cb(null);
    var o = imgs[src];
    if (o) { if (o.state) cb(o.state === 1 ? o.im : null); else o.wait.push(cb); return; }
    o = imgs[src] = { im: new Image(), state: 0, wait: [cb] };
    function fin(okk) { o.state = okk ? 1 : 2; var w = o.wait; o.wait = []; w.forEach(function (f) { f(okk ? o.im : null); }); }
    o.im.onload = function () { fin(true); }; o.im.onerror = function () { fin(false); };
    o.im.src = src;
  }
  function rr(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
  /* 窓の 形: arch = 上が 丸い 門 / round = 角丸 / wave = ふちが 波(雪の ふち) */
  function winPath(c, shape, x, y, w, h) {
    if (shape === 'arch') { var r = w / 2; c.beginPath(); c.moveTo(x, y + h); c.lineTo(x, y + r); c.arc(x + r, y + r, r, Math.PI, 0); c.lineTo(x + w, y + h); c.closePath(); return; }
    if (shape === 'wave') { var n = 9, a = 9; c.beginPath(); c.moveTo(x, y);
      for (var i = 0; i < n; i++) c.quadraticCurveTo(x + w * (i + .5) / n, y - a, x + w * (i + 1) / n, y);
      for (i = 0; i < 12; i++) c.quadraticCurveTo(x + w + a, y + h * (i + .5) / 12, x + w, y + h * (i + 1) / 12);
      for (i = n; i > 0; i--) c.quadraticCurveTo(x + w * (i - .5) / n, y + h + a, x + w * (i - 1) / n, y + h);
      for (i = 12; i > 0; i--) c.quadraticCurveTo(x - a, y + h * (i - .5) / 12, x, y + h * (i - 1) / 12);
      c.closePath(); return; }
    rr(c, x, y, w, h, 30);
  }
  /* 夜の へやと イルミネーション(下の絵は そのまま。暗くして 光を 足す)。x, y は 下の絵の 0〜1 */
  function nightRoom(g, kind, P, seed) {
    var r = rng(seed), x = WIN.x, y = WIN.y, w = WIN.w, h = WIN.h;
    g.globalCompositeOperation = 'multiply';
    g.fillStyle = kind === 'warm' ? 'rgb(104,92,135)' : 'rgb(78,88,150)'; g.fillRect(x, y, w, h);
    g.globalCompositeOperation = 'lighter';
    function glow(px, py, rad, col, a) { var X = P(px, py), gr = g.createRadialGradient(X[0], X[1], 0, X[0], X[1], rad);
      gr.addColorStop(0, col.replace('A', a)); gr.addColorStop(1, col.replace('A', 0)); g.fillStyle = gr; g.beginPath(); g.arc(X[0], X[1], rad, 0, 7); g.fill(); }
    glow(.07, .66, 260, 'rgba(255,130,40,A)', .7); glow(.07, .7, 90, 'rgba(255,190,90,A)', .6);                 // だんろの 火
    glow(.82, .40, 170, kind === 'warm' ? 'rgba(120,150,255,A)' : 'rgba(150,190,255,A)', .35);   // まどの 月あかり
    glow(.5, .55, 300, kind === 'warm' ? 'rgba(255,200,110,A)' : 'rgba(200,150,255,A)', .28);   // ツリーの まわりの 光
    // ツリーに まきつけた 電球(ななめの ひも 7本)
    var cols = kind === 'warm' ? ['rgba(255,236,170,A)', 'rgba(255,214,120,A)', 'rgba(255,250,220,A)'] : ['rgba(255,80,90,A)', 'rgba(90,255,120,A)', 'rgba(90,170,255,A)', 'rgba(255,230,80,A)', 'rgba(255,120,240,A)'];
    // ゆるく たれる ひもを 7本。右上がり・左上がりを 交互にし、電球は 同じ 間かくで 置く(上が つまらない)
    var n = 0, gap = kind === 'warm' ? 22 : 24;
    for (var row = 0; row < 7; row++) {
      var y0 = .15 + row * .095, dir = row % 2 ? 1 : -1, pts = [];
      for (var t = 0; t <= 1.0001; t += .01) {
        var yy = y0 + dir * (t - .5) * .05 + Math.sin(t * Math.PI) * .03, tt = (yy - .05) / .8, half = .035 + .33 * Math.max(0, tt);
        pts.push(P(.5 - half * .92 + 2 * half * .92 * t, yy));
      }
      var acc = gap / 2;
      for (var i = 1; i < pts.length; i++) {
        var dx = pts[i][0] - pts[i - 1][0], dy = pts[i][1] - pts[i - 1][1]; acc += Math.sqrt(dx * dx + dy * dy);
        if (acc < gap) continue; acc = 0;
        var X = pts[i], q = [(X[0] - WIN.x) / WIN.w * CROP.w + CROP.x, (X[1] - WIN.y) / WIN.h * CROP.h + CROP.y];
        var col = cols[(n++ + row) % cols.length];
        glow(q[0], q[1] + (r() - .5) * .004, kind === 'warm' ? 11 : 14, col, .85); glow(q[0], q[1], 3.5, 'rgba(255,255,255,A)', 1);
      }
    }
    // ひかりの つぶ(ふわっと)
    for (var i = 0; i < 40; i++) glow(.15 + r() * .7, .05 + r() * .85, 2 + r() * 3, 'rgba(255,255,255,A)', .5 + r() * .4);
    g.globalCompositeOperation = 'source-over';
  }
  /* 昼の まま、白と ピンクの 電球を ツリーに 波のように かける */
  function dayLights(g, P, seed) {
    var r = rng(seed), cols = [[255, 255, 255], [255, 150, 200], [255, 205, 228], [255, 110, 175]];
    function glow(X, rad, rgb, a) { var gr = g.createRadialGradient(X[0], X[1], 0, X[0], X[1], rad);
      gr.addColorStop(0, 'rgba(' + rgb + ',' + a + ')'); gr.addColorStop(1, 'rgba(' + rgb + ',0)'); g.fillStyle = gr; g.beginPath(); g.arc(X[0], X[1], rad, 0, 7); g.fill(); }
    // ツリーの 形に そって、ゆるく たれる ひもを 6本(右上がり・左上がりを まぜる)
    for (var row = 0; row < 6; row++) {
      var y0 = .17 + row * .11, dir = row % 2 ? 1 : -1, pts = [];
      for (var t = 0; t <= 1.0001; t += .02) {
        var yy = y0 + dir * (t - .5) * .06 + Math.sin(t * Math.PI) * .035, tt = (yy - .05) / .8, half = .03 + .36 * Math.max(0, tt);
        pts.push(P(.5 - half + 2 * half * t, yy));
      }
      g.strokeStyle = 'rgba(40,80,50,.55)'; g.lineWidth = 1.6; g.beginPath();
      pts.forEach(function (X, i) { if (i) g.lineTo(X[0], X[1]); else g.moveTo(X[0], X[1]); }); g.stroke();
      for (var i = 2; i < pts.length - 1; i += 5) {
        var X = pts[i], rgb = cols[(i / 5 + row) % cols.length | 0].join(','), big = r() < .25;
        g.globalCompositeOperation = 'source-over'; glow(X, big ? 30 : 22, rgb, rgb === '255,255,255' ? .55 : .6);
        g.fillStyle = 'rgba(' + rgb + ',1)'; g.strokeStyle = rgb === '255,255,255' ? 'rgba(220,150,190,.9)' : 'rgba(255,255,255,.9)'; g.lineWidth = 1.2;
        g.beginPath(); g.ellipse(X[0], X[1] + 3, 5.4, 7, 0, 0, 7); g.fill(); g.stroke();
        g.fillStyle = 'rgba(255,255,255,.95)'; g.beginPath(); g.arc(X[0] - 1.3, X[1] + 1.4, 1.5, 0, 7); g.fill();
      }
    }
    // ふわっと 光の つぶ(白と ピンク)
    for (var k = 0; k < 30; k++) glow(P(.15 + r() * .7, .08 + r() * .8), 3 + r() * 4, r() < .5 ? '255,255,255' : '255,170,215', .7);
  }
  /* Flow の 夜の絵に、少しだけ 暗さと キラキラを 足す */
  function nightTouch(g, kind, P, seed) {
    var r = rng(seed);
    if (kind === 'warm') { g.globalCompositeOperation = 'multiply'; g.fillStyle = 'rgb(150,140,190)'; g.fillRect(WIN.x, WIN.y, WIN.w, WIN.h); }
    g.globalCompositeOperation = 'lighter';
    function glow(px, py, rad, col, a) { var X = P(px, py), gr = g.createRadialGradient(X[0], X[1], 0, X[0], X[1], rad);
      gr.addColorStop(0, col.replace('A', a)); gr.addColorStop(1, col.replace('A', 0)); g.fillStyle = gr; g.beginPath(); g.arc(X[0], X[1], rad, 0, 7); g.fill(); }
    if (kind === 'warm') { glow(.07, .68, 200, 'rgba(255,140,50,A)', .45); glow(.5, .5, 260, 'rgba(255,210,120,A)', .22); }
    else glow(.5, .5, 260, 'rgba(190,160,255,A)', .2);
    for (var i = 0; i < 46; i++) { var t = r(), yy = .1 + t * .72, half = .04 + .36 * t, xx = .5 + (r() * 2 - 1) * half;
      glow(xx, yy, 9 + r() * 6, kind === 'warm' ? 'rgba(255,235,170,A)' : ['rgba(255,120,140,A)', 'rgba(120,255,160,A)', 'rgba(130,190,255,A)', 'rgba(255,240,120,A)'][i % 4], .5);
      glow(xx, yy, 2.2, 'rgba(255,255,255,A)', .9); }
    g.globalCompositeOperation = 'source-over';
  }
  function dateText(at) { var p = (at || '').split('-'); return p.length === 3 ? (+p[0]) + '年' + (+p[1]) + '月' + (+p[2]) + '日' : ''; }
  function rng(seed) { var s = seed >>> 0 || 1; return function () { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return ((s >>> 0) % 100000) / 100000; }; }

  /* ev = イベント, k = 柄(0〜2), at = 完成した日('2026-12-20'), cb(canvas) */
  var MODE = { flow: false };   // flow: Flow で 描いた 夜の絵を つかう / false: 昼の絵を 暗くして 光を 描く
  function draw(ev, k, at, cb) {
    var st = STYLES[k] || STYLES[0], c = document.createElement('canvas'); c.width = W; c.height = H;
    var g = c.getContext('2d'), r = rng(7 + k * 101);
    var useFlow = MODE.flow && st.nightImg;
    loadImg(useFlow ? st.nightImg : ev.base, function (base) { loadImg(st.cat, function (cat) {
      // 1. 地の色
      var bg = g.createRadialGradient(W / 2, H * 0.35, 40, W / 2, H / 2, H * 0.75);
      bg.addColorStop(0, st.bg[0]); bg.addColorStop(0.55, st.bg[1]); bg.addColorStop(1, st.bg[2]);
      rr(g, 0, 0, W, H, 44); g.fillStyle = bg; g.fill(); g.save(); g.clip();
      if (st.aurora) {           // よぞら: オーロラ
        [['rgba(90,255,180,.35)', 120], ['rgba(255,120,220,.22)', 220], ['rgba(120,200,255,.25)', 60]].forEach(function (a, i) {
          g.beginPath(); g.moveTo(-50, a[1]); g.bezierCurveTo(200, a[1] - 90, 480, a[1] + 120, W + 50, a[1] - 40);
          g.lineWidth = 70 - i * 15; g.strokeStyle = a[0]; g.stroke(); });
      }
      // 2. 光の つぶ と しるし(✦ ★ ❄)
      for (var i = 0; i < 140; i++) { g.fillStyle = st.dot[i % 3]; g.globalAlpha = 0.35 + r() * 0.6; g.beginPath(); g.arc(r() * W, r() * H, 1 + r() * 3.2, 0, 7); g.fill(); }
      g.textAlign = 'center'; g.textBaseline = 'middle';
      for (i = 0; i < 26; i++) { g.globalAlpha = 0.5 + r() * 0.5; g.fillStyle = st.dot[i % 3]; g.font = (16 + r() * 30 | 0) + 'px sans-serif'; g.fillText(st.mark, r() * W, r() * H); }
      g.globalAlpha = 1;
      var holo = g.createLinearGradient(0, H, W, 0);
      ['#ff6b9d', '#ffd36b', '#8cff9e', '#6bd9ff', '#b48cff', '#ff6b9d'].forEach(function (col, j) { holo.addColorStop(j / 5, col); });
      g.globalAlpha = k === 1 ? 0.13 : 0.22; g.fillStyle = holo; g.fillRect(0, 0, W, H); g.globalAlpha = 1;
      g.font = '54px sans-serif'; g.fillStyle = st.dot[2];
      [[62, 66], [W - 62, 66], [62, 836], [W - 62, 836]].forEach(function (q) { g.fillText(st.mark, q[0], q[1]); });
      // 3. 虹色の ふち(ホログラム)
      var fr = g.createLinearGradient(0, 0, W, H); st.frame.forEach(function (col, j) { fr.addColorStop(j / (st.frame.length - 1), col); });
      g.lineWidth = 26; g.strokeStyle = fr; rr(g, 13, 13, W - 26, H - 26, 34); g.stroke();
      g.lineWidth = 3; g.strokeStyle = 'rgba(255,255,255,.9)'; rr(g, 30, 30, W - 60, H - 60, 24); g.stroke();
      // 4. ツリーの 窓: その人が 飾った ツリー
      g.save(); g.shadowColor = 'rgba(0,0,0,.35)'; g.shadowBlur = 18; g.shadowOffsetY = 6; winPath(g, st.shape, WIN.x, WIN.y, WIN.w, WIN.h); g.fillStyle = '#fff'; g.fill(); g.restore();
      g.save(); winPath(g, st.shape, WIN.x, WIN.y, WIN.w, WIN.h); g.clip();
      if (base) g.drawImage(base, base.width * CROP.x, base.height * CROP.y, base.width * CROP.w, base.height * CROP.h, WIN.x, WIN.y, WIN.w, WIN.h); else { g.fillStyle = '#1f6b45'; g.fillRect(WIN.x, WIN.y, WIN.w, WIN.h); }
      var P = function (px, py) { return [WIN.x + WIN.w * (px - CROP.x) / CROP.w, WIN.y + WIN.h * (py - CROP.y) / CROP.h]; };
      if (st.night && !useFlow) nightRoom(g, st.night, P, 3 + k);
      if (useFlow) nightTouch(g, st.night, P, 3 + k);
      if (st.day) dayLights(g, P, 5 + k);
      var sp = Rewards.spots(ev), fs = Math.round(WIN.w * 0.08);
      for (i = 0; i < ev.goal; i++) {
        var it = i === ev.goal - 1 ? ev.topItem : ev.items[i % ev.items.length], s = i === ev.goal - 1 ? fs * 1.5 : fs;
        g.font = s + 'px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';
        g.shadowColor = 'rgba(0,0,0,.35)'; g.shadowBlur = 4; g.shadowOffsetY = 2; g.fillStyle = '#000'; g.globalAlpha = 1;   // Safari は 色つき絵文字にも fillStyle の すけ具合が かかる
        g.fillText(it, WIN.x + WIN.w * (sp[i][0] / 100 - CROP.x) / CROP.w, WIN.y + WIN.h * (sp[i][1] / 100 - CROP.y) / CROP.h);
      }
      g.shadowColor = 'transparent';
      g.restore();
      g.lineWidth = 10; g.strokeStyle = fr; winPath(g, st.shape, WIN.x, WIN.y, WIN.w, WIN.h); g.stroke();
      g.lineWidth = 2; g.strokeStyle = 'rgba(255,255,255,.95)'; winPath(g, st.shape, WIN.x - 9, WIN.y - 9, WIN.w + 18, WIN.h + 18); g.stroke();
      // 5. タマ(こっそり 右下)
      if (cat) { var ch = 330, cw = cat.width / cat.height * ch; g.drawImage(cat, WIN.x + WIN.w - cw * 0.72, WIN.y + WIN.h - ch * 0.86, cw, ch); }
      // 6. 日付
      var dt = dateText(at);
      if (dt) {
        g.fillStyle = st.ribbon; g.globalAlpha = 0.92; rr(g, W / 2 - 200, 852, 400, 80, 40); g.fill(); g.globalAlpha = 1;
        g.lineWidth = 4; g.strokeStyle = fr; g.stroke();
        g.fillStyle = st.date; g.font = '900 40px "Hiragino Maru Gothic ProN","Hiragino Sans","Noto Sans JP",sans-serif'; g.fillText(dt, W / 2, 893);
      }
      // 7. キラッと(ななめの 光の すじ)
      g.globalCompositeOperation = 'lighter';
      [[0.18, 90], [0.52, 46], [0.8, 70]].forEach(function (b) {
        var x0 = W * b[0], lg = g.createLinearGradient(x0 - b[1], 0, x0 + b[1], 0);
        lg.addColorStop(0, 'rgba(255,255,255,0)'); lg.addColorStop(0.5, 'rgba(255,255,255,.16)'); lg.addColorStop(1, 'rgba(255,255,255,0)');
        g.save(); g.translate(W / 2, H / 2); g.rotate(-0.5); g.translate(-W / 2, -H / 2); g.fillStyle = lg; g.fillRect(x0 - b[1], -300, b[1] * 2, H + 600); g.restore();
      });
      g.globalCompositeOperation = 'source-over';
      g.restore();
      cb(c);
    }); });
  }

  /* カードの 裏(トランプの 裏の ように 上下 左右 おなじ 形)。まん中に ROGUE PINK の ロゴ、まわりは クリスマスの 色 */
  function drawBack(cb) {
    var c = document.createElement('canvas'); c.width = W; c.height = H; var g = c.getContext('2d');
    loadImg('img/event/rp-logo.png', function (logo) {
      var RED = '#b3122e', DRED = '#5e0716', GRN = '#0f5a34', DGRN = '#062c1a', GOLD = '#e8c25a', LGOLD = '#fff1b8';
      g.save(); rr(g, 0, 0, W, H, 38); g.clip();
      // 地: こい みどりの グラデーション
      var bg = g.createRadialGradient(W / 2, H / 2, 60, W / 2, H / 2, H * .7); bg.addColorStop(0, '#13724a'); bg.addColorStop(1, DGRN);
      g.fillStyle = bg; g.fillRect(0, 0, W, H);
      // 外の ふち: 赤の 帯と 金の 線
      g.lineWidth = 34; g.strokeStyle = RED; rr(g, 17, 17, W - 34, H - 34, 30); g.stroke();
      g.lineWidth = 3; g.strokeStyle = GOLD; rr(g, 36, 36, W - 72, H - 72, 22); g.stroke();
      g.lineWidth = 1.5; rr(g, 6, 6, W - 12, H - 12, 34); g.stroke();
      // 赤い 帯の 中の 小さな 金の つぶ
      g.fillStyle = LGOLD;
      for (var x = 60; x < W - 40; x += 30) { g.beginPath(); g.arc(x, 17, 2.4, 0, 7); g.fill(); g.beginPath(); g.arc(x, H - 17, 2.4, 0, 7); g.fill(); }
      for (var y = 60; y < H - 40; y += 30) { g.beginPath(); g.arc(17, y, 2.4, 0, 7); g.fill(); g.beginPath(); g.arc(W - 17, y, 2.4, 0, 7); g.fill(); }
      // 内側: ひし形の 格子(赤と みどり)
      var ix = 56, iy = 56, iw = W - 112, ih = H - 112;
      g.save(); rr(g, ix, iy, iw, ih, 16); g.clip();
      var d = 44;
      for (var yy = -1; yy * d / 2 < ih + d; yy++) for (var xx = -1; xx * d < iw + d; xx++) {
        var cx = ix + xx * d + (yy % 2 ? d / 2 : 0), cy = iy + yy * d / 2 * 1.0;
        g.beginPath(); g.moveTo(cx, cy - d / 2); g.lineTo(cx + d / 2, cy); g.lineTo(cx, cy + d / 2); g.lineTo(cx - d / 2, cy); g.closePath();
        g.fillStyle = (xx + yy) % 2 ? 'rgba(179,18,46,.55)' : 'rgba(10,70,40,.55)'; g.fill();
        g.lineWidth = 1; g.strokeStyle = 'rgba(232,194,90,.45)'; g.stroke();
        g.fillStyle = 'rgba(255,241,184,.8)'; g.beginPath(); g.arc(cx, cy - d / 2, 1.6, 0, 7); g.fill();
      }
      g.restore();
      g.lineWidth = 2; g.strokeStyle = GOLD; rr(g, ix, iy, iw, ih, 16); g.stroke();
      // まん中: 金の ふちの 白い 丸の メダル
      var mx = W / 2, my = H / 2, R1 = 232;
      var halo = g.createRadialGradient(mx, my, R1 * .6, mx, my, R1 * 1.35); halo.addColorStop(0, 'rgba(255,230,150,.45)'); halo.addColorStop(1, 'rgba(255,230,150,0)');
      g.fillStyle = halo; g.beginPath(); g.arc(mx, my, R1 * 1.35, 0, 7); g.fill();
      g.fillStyle = DRED; g.beginPath(); g.arc(mx, my, R1 + 16, 0, 7); g.fill();
      // 金の 星の 輪(12こ)
      for (var i = 0; i < 24; i++) { var a = i / 24 * Math.PI * 2; star(g, mx + Math.cos(a) * (R1 + 1), my + Math.sin(a) * (R1 + 1), i % 2 ? 4 : 7, i % 2 ? LGOLD : GOLD); }
      var gd = g.createLinearGradient(mx - R1, my - R1, mx + R1, my + R1); gd.addColorStop(0, '#fff7d6'); gd.addColorStop(.5, '#d9a93a'); gd.addColorStop(1, '#fff1b0');
      g.lineWidth = 8; g.strokeStyle = gd; g.beginPath(); g.arc(mx, my, R1 - 14, 0, 7); g.stroke();
      var inner = g.createRadialGradient(mx, my - 40, 20, mx, my, R1); inner.addColorStop(0, '#26202e'); inner.addColorStop(1, '#0d0f16');
      g.fillStyle = inner; g.beginPath(); g.arc(mx, my, R1 - 19, 0, 7); g.fill();
      g.lineWidth = 2; g.strokeStyle = 'rgba(232,194,90,.7)'; g.beginPath(); g.arc(mx, my, R1 - 30, 0, 7); g.stroke();
      g.strokeStyle = 'rgba(255,46,136,.6)'; g.beginPath(); g.arc(mx, my, R1 - 36, 0, 7); g.stroke();
      if (logo) { var lw = 300, lh = logo.height / logo.width * lw; g.drawImage(logo, mx - lw / 2, my - lh / 2 + 4, lw, lh); }
      else { g.fillStyle = '#ff2e88'; g.font = '900 54px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('ROGUE PINK', mx, my); }
      // 上と 下の 小さな メダル(トランプの 裏の ように 上下 おなじ)
      [[mx, 150], [mx, H - 150]].forEach(function (q) {
        g.fillStyle = DRED; g.beginPath(); g.arc(q[0], q[1], 40, 0, 7); g.fill();
        g.lineWidth = 3; g.strokeStyle = GOLD; g.beginPath(); g.arc(q[0], q[1], 34, 0, 7); g.stroke();
        star(g, q[0], q[1], 20, LGOLD);
      });
      // 四すみの 金の 星
      [[92, 92], [W - 92, 92], [92, H - 92], [W - 92, H - 92]].forEach(function (q) { star(g, q[0], q[1], 14, GOLD); });
      // うすい 光の すじ
      var lg = g.createLinearGradient(0, 0, W, H); lg.addColorStop(.3, 'rgba(255,255,255,0)'); lg.addColorStop(.45, 'rgba(255,255,255,.12)'); lg.addColorStop(.6, 'rgba(255,255,255,0)');
      g.fillStyle = lg; g.fillRect(0, 0, W, H);
      g.restore();
      cb(c);
    });
  }
  function star(g, x, y, r, col) {
    g.fillStyle = col; g.beginPath();
    for (var i = 0; i < 10; i++) { var a = -Math.PI / 2 + i * Math.PI / 5, rad = i % 2 ? r * .45 : r; g.lineTo(x + Math.cos(a) * rad, y + Math.sin(a) * rad); }
    g.closePath(); g.fill();
  }
  function has(ev) { return !!ev && /^xmas/.test(ev.id); }   // カードが あるのは クリスマスだけ(お正月は まだ)
  return { MODE: MODE, STYLES: STYLES, has: has, draw: draw, drawBack: drawBack, dateText: dateText, W: W, H: H };
})();
