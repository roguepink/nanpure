// ごほうびの しくみの確かめ: jsc engine.js rewards.js tests/rewards_test.js
var realNow = Date.now, ng = 0;
function at(d) { var t = new Date(d + 'T12:00:00+09:00').getTime(); Date.now = function () { return t; }; }
function ok(c, m) { print((c ? 'OK  ' : '×   ') + m); if (!c) ng++; }
var S = { ev: null, album: [] };
at('2026-12-10'); Rewards.sync(S); for (var i = 0; i < 10; i++) Rewards.evGain(S);
ok(S.ev.id === 'xmas2026' && S.ev.pts === 10, 'クリスマスで10こ');
at('2026-12-26'); var r = Rewards.sync(S);
ok(S.ev.id === 'shogatsu2027' && S.ev.pts === 10 && S.ev.from === 'クリスマス', '間に合わなかった10こを お正月に引きつぐ');
for (i = 0; i < 10; i++) Rewards.evGain(S);
ok(S.ev.done['shogatsu2027'] && S.album.length === 1, 'お正月 20こで完成・限定カード');
var g = Rewards.evGain(S); ok(!g.added, '完成後は増えない');
at('2027-01-20'); Rewards.sync(S); ok(S.ev.id === 'setsubun2027' && S.ev.pts === 0, '完成したあとの次のイベントは0から');
var S2 = { ev: null, album: [] }; at('2026-12-10'); Rewards.sync(S2); for (i = 0; i < 30; i++) Rewards.evGain(S2);
at('2026-12-26'); Rewards.sync(S2); ok(S2.ev.pts === 0, 'クリスマス完成なら お正月は0から');
var S3 = { ev: { id: 'xmas2026', pts: 24, done: {} }, album: [] }; at('2026-12-27'); Rewards.sync(S3);
ok(S3.ev.pts === 19, '引きつぎは 次の目標の1つ手前まで(24→19)');
var t = Rewards.tabi(282); ok(t.got === 47, '282面で47県');
t = Rewards.tabi(300); ok(t.chapter === 1, '300面で第2章');
var gg = Rewards.tabiGain(299, 300); ok(gg.goal, '300面目でゴール');
gg = Rewards.tabiGain(5, 6); ok(gg.newPref === 0, '6面目で北海道');
ok(Rewards.spots(Rewards.byId('xmas2026')).length === 25, 'クリスマスの置き場所25こ');
Date.now = realNow;
print(ng ? 'まちがい ' + ng : 'ぜんぶ OK');
