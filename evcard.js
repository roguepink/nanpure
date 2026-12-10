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
    { id: 'kin', shape: 'arch', name: 'きんの キラキラ', bg: ['#fff6c8', '#f3c33a', '#b8860b'], frame: ['#fff7d1', '#e6b422', '#fff3b0', '#b8860b', '#ffe680'],
      dot: ['#ffffff', '#fff3a0', '#ffd23f'], mark: '✦', date: '#7a4d00', ribbon: '#fff8dc', cat: 'img/event/xmas-neko1.png' },
    { id: 'yozora', shape: 'round', name: 'よぞらの 星', bg: ['#2b3f86', '#15214f', '#070c26'], frame: ['#e9f1ff', '#9fb7e8', '#ffffff', '#7a8fc4', '#dfe8ff'],
      dot: ['#ffffff', '#cfe0ff', '#fff6b0'], mark: '★', date: '#ffffff', ribbon: '#1b2a60', cat: 'img/event/xmas-neko2.png', aurora: true },
    { id: 'yuki', shape: 'wave', name: 'ゆきの けっしょう', bg: ['#ffffff', '#d8efff', '#9fd2f5'], frame: ['#ffd6f0', '#c8f0ff', '#fff4b8', '#d4c8ff', '#c8ffe0'],
      dot: ['#ffffff', '#e6f6ff', '#ffe9fb'], mark: '❄', date: '#2a5d8a', ribbon: '#ffffff', cat: 'img/event/xmas-neko3.png' }
  ];
  var imgs = {};
  function loadImg(src, cb) {
    if (!src) return cb(null);
    if (imgs[src] !== undefined) return imgs[src] && imgs[src].complete ? cb(imgs[src].ok ? imgs[src] : null) : imgs[src].addEventListener('load', function () { cb(imgs[src]); });
    var im = new Image(); imgs[src] = im;
    im.onload = function () { im.ok = true; cb(im); }; im.onerror = function () { im.ok = false; cb(null); };
    im.src = src;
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
  function dateText(at) { var p = (at || '').split('-'); return p.length === 3 ? (+p[0]) + '年' + (+p[1]) + '月' + (+p[2]) + '日' : ''; }
  function rng(seed) { var s = seed >>> 0 || 1; return function () { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return ((s >>> 0) % 100000) / 100000; }; }

  /* ev = イベント, k = 柄(0〜2), at = 完成した日('2026-12-20'), cb(canvas) */
  function draw(ev, k, at, cb) {
    var st = STYLES[k] || STYLES[0], c = document.createElement('canvas'); c.width = W; c.height = H;
    var g = c.getContext('2d'), r = rng(7 + k * 101);
    loadImg(ev.base, function (base) { loadImg(st.cat, function (cat) {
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
      var sp = Rewards.spots(ev), fs = Math.round(WIN.w * 0.08);
      for (i = 0; i < ev.goal; i++) {
        var it = i === ev.goal - 1 ? ev.topItem : ev.items[i % ev.items.length], s = i === ev.goal - 1 ? fs * 1.5 : fs;
        g.font = s + 'px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';
        g.shadowColor = 'rgba(0,0,0,.35)'; g.shadowBlur = 4; g.shadowOffsetY = 2;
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
  return { STYLES: STYLES, draw: draw, dateText: dateText, W: W, H: H };
})();
