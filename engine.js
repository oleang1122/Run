// ตรรกะแผนซ้อม (ไม่แตะหน้าเว็บ)
var Engine = (function () {
  var DIST = [5, 10, 21.0975, 42.195];
  var LEVELS = [12, 14, 16, 18, 20, 23, 26, 29, 32, 35, 38, 41, 44, 47, 50, 54, 58];
  var VOL = [8, 15, 25, 35, 50];
  var RACEW = 24, MAXW = 105; // แผนเตรียมแข่งยาวสุด 24 สัปดาห์ ก่อนหน้านั้นเป็นช่วงสร้างพื้นฐาน

  function bits(mask) { var o = []; for (var i = 0; i < 7; i++) if (mask >> i & 1) o.push(i); return o; }
  function half(x) { return Math.round(x * 2) / 2; }
  function clamp(x, a, b) { return Math.max(a, Math.min(b, x)); }

  // สูตร Daniels-Gilbert: ความฟิตจากผลวิ่ง
  function vo2(v) { return -4.6 + 0.182258 * v + 0.000104 * v * v; }
  function share(t) { return 0.8 + 0.1894393 * Math.exp(-0.012778 * t) + 0.2989558 * Math.exp(-0.1932605 * t); }
  function vdot(km, sec) { var t = sec / 60; return vo2(km * 1000 / t) / share(t); }
  function raceTime(vd, km) {
    var a = km * 100, b = km * 900;
    for (var i = 0; i < 50; i++) { var x = (a + b) / 2; if (vdot(km, x) > vd) a = x; else b = x; }
    return b;
  }
  function paceAt(vd, pct) {
    var y = vd * pct + 4.6;
    return 60000 / ((-0.182258 + Math.sqrt(0.182258 * 0.182258 + 4 * 0.000104 * y)) / (2 * 0.000104));
  }
  function levelOf(vd) { var r = 0; for (var i = 0; i < LEVELS.length; i++) if (LEVELS[i] <= vd) r = i; return r; }
  function volOf(km) { var r = 0; for (var i = 0; i < VOL.length; i++) if (VOL[i] <= km) r = i; return r; }
  function paces(p) {
    var v = LEVELS[p.level];
    return { easy: [paceAt(v, 0.7), paceAt(v, 0.62)], tempo: paceAt(v, 0.88), interval: paceAt(v, 0.975), race: raceTime(v, DIST[p.dist]) / DIST[p.dist] };
  }

  function baseWeeks(p) { return Math.max(0, p.weeks - RACEW); }

  // p = {dist, level, vol, mask, weeks} -> [สัปดาห์][0=จันทร์..6]
  function build(p) {
    var base = baseWeeks(p), race = p.weeks - base;
    var days = bits(p.mask), n = days.length, d = p.dist;
    var taper = Math.min(race, [1, 1, 2, 3][d]), lead = race - taper;
    var cut = [[0.5], [0.5], [0.65, 0.4], [0.75, 0.55, 0.35]][d].slice(-taper);
    var peak = Math.max(VOL[p.vol], Math.min([30, 40, 50, 65][d], n * [8, 9, 11, 14][d]));
    var longDay = days.indexOf(6) >= 0 ? 6 : days.indexOf(5) >= 0 ? 5 : days[n - 1];
    function gap(a, b) { var g = Math.abs(a - b); return Math.min(g, 7 - g); }
    function far(from) {
      return days.filter(function (x) { return from.indexOf(x) < 0; }).sort(function (a, b) {
        function s(x) { return Math.min.apply(null, from.map(function (f) { return gap(x, f); })); }
        return s(b) - s(a) || a - b;
      })[0];
    }
    var hard = [far([longDay])];
    if (n >= 4) hard.push(far([longDay, hard[0]]));
    var easyPace = paces(p).easy[1], longCap = Math.min([10, 14, 19, 32][d], (d === 3 ? 180 : 150) * 60 / easyPace);
    var out = [], v = VOL[p.vol];
    for (var w = 0; w < p.weeks; w++) {
      var i = w - base, isBase = i < 0;
      var wk = [null, null, null, null, null, null, null], isTaper = i >= lead, km;
      if (isBase) { if (w > 0) v = Math.min(v * 1.03, Math.max(VOL[p.vol], peak * 0.7)); km = w % 4 === 3 ? v * 0.8 : v; }
      else if (isTaper) km = v * cut[i - lead];
      else { if (i > 0) v = Math.min(v * 1.08, peak); km = i % 4 === 3 ? v * 0.8 : v; }
      var long = Math.max(2, Math.min(km * (n === 2 ? 0.6 : n === 3 ? 0.45 : n === 4 ? 0.38 : 0.32), longCap));
      var q = clamp(km * (hard.length > 1 ? 0.2 : 0.28), 2.5, 12), left = km - long;
      wk[longDay] = { type: 'long', km: half(long) };
      var phase = lead ? i / lead : 1;
      hard.forEach(function (day, j) {
        var t = isBase ? (j || w < 3 ? 'easy' : 'strides') : isTaper ? (i === race - 1 ? 'easy' : 'race') : phase < 1 / 3 ? (j ? 'easy' : 'strides')
          : phase < 2 / 3 ? ((i + j) % 2 ? 'interval' : 'tempo') : ((i + j) % 2 ? (d < 2 ? 'interval' : 'tempo') : 'race');
        wk[day] = { type: t, km: half(q) }; left -= q;
      });
      var rest = days.filter(function (x) { return !wk[x]; });
      rest.forEach(function (x) { wk[x] = { type: 'easy', km: half(Math.max(2, left / rest.length)) }; });
      out.push(wk);
    }
    return out;
  }

  function validPlan(p) {
    return !!p && !!DIST[p.dist] && p.weeks >= 1 && p.weeks <= MAXW && LEVELS[p.level] > 0 && VOL[p.vol] > 0 && bits(p.mask).length >= 2 && bits(p.mask).length <= 6;
  }

  return { DIST: DIST, LEVELS: LEVELS, VOL: VOL, MAXW: MAXW, bits: bits, vdot: vdot, raceTime: raceTime, levelOf: levelOf, volOf: volOf, paces: paces, build: build, baseWeeks: baseWeeks,
    validPlan: validPlan };
})();
if (typeof module !== 'undefined') module.exports = Engine;
