// วิเคราะห์ผลซ้อมด้วยกฎ ไม่แตะหน้าเว็บ แก้เกณฑ์ได้ที่นี่
var Analyze = (function () {
  var HARD = { tempo: 1, interval: 1, race: 1 };
  function mean(a) { return a.reduce(function (x, y) { return x + y; }, 0) / a.length; }
  function pct(x) { return Math.round(Math.abs(x) * 100) + '%'; }

  // d = {today, add, diff, clock, setup, plan, sessions, runs(ใหม่สุดก่อน), raceTime, vdot, levelOf, km}
  return function (d) {
    var t = d.today, R = d.runs, S = d.sessions, out = [], s = d.setup;
    var since = function (n) { return R.filter(function (r) { return r.date > d.add(t, -n) && r.date <= t; }); };
    var say = function (tone, title, text) { out.push({ tone: tone, title: title, text: text }); };
    var Z = d.zones; // ขอบล่างโซน 1-5 และค่าสูงสุด หรือ null ถ้าไม่ควรใช้ตัวเลขจากสูตร
    var two = since(14), pain = two.filter(function (r) { return +r.pain; }), at2 = two.findIndex(function (r) { return +r.pain === 2; }), bad = at2 >= 0 && at2 < 2; // วิ่งแบบไม่เจ็บมาแล้ว 2 ครั้งถือว่าผ่าน
    var act = null, head;

    if (s.heart) say('warn', 'สุขภาพ', 'ตั้งค่าไว้ว่ามีโรคหรืออาการที่ต้องระวังตอนออกแรง ควรถามแพทย์เรื่องวันที่วิ่งเร็วก่อน เว็บนี้ประเมินแทนแพทย์ไม่ได้');
    if (pain.length) say('warn', 'อาการเจ็บ', '14 วันล่าสุดมีบันทึกอาการเจ็บ ' + pain.length + ' ครั้ง ถ้าเจ็บเฉพาะจุด บวม หรือลงน้ำหนักไม่ได้ ให้หยุดวิ่งและพบแพทย์');

    // ความสม่ำเสมอ 14 วัน (ไม่นับวันนี้)
    var due = Object.keys(S).filter(function (k) { return k >= d.add(t, -14) && k < t && k >= d.plan.from && S[k].km; });
    var did = R.filter(function (r) { return r.date >= d.add(t, -14) && r.date < t && r.date >= d.plan.from; });
    var rate = due.length ? did.length / due.length : null;
    if (due.length >= 2) say(rate >= 0.8 ? 'good' : 'warn', 'ความสม่ำเสมอ', 'ซ้อม ' + did.length + ' ครั้ง จากแผน ' + due.length + ' ครั้งใน 14 วันล่าสุด' + (rate >= 0.8 ? '' : ' ถ้าวันที่ตั้งไว้ไม่สะดวก ลองเปลี่ยนวันซ้อม'));

    // ระยะเพิ่มเร็วไปหรือไม่: 7 วันล่าสุดเทียบเฉลี่ยรายสัปดาห์ของ 21 วันก่อนหน้า
    var sum = function (a) { return a.reduce(function (x, r) { return x + r.km; }, 0); };
    var w1 = sum(since(7)), prev = since(28).filter(function (r) { return r.date <= d.add(t, -7); }), w3 = sum(prev) / 3;
    var oldest = R.length ? R[R.length - 1].date : t, jump = d.diff(oldest, t) >= 21 && w3 > 0 && w1 > w3 * 1.3 && w1 - w3 >= 5;
    if (jump) say('warn', 'ระยะเพิ่มเร็ว', '7 วันล่าสุดวิ่ง ' + d.km(w1) + ' กม. มากกว่าค่าเฉลี่ยก่อนหน้า (' + d.km(w3) + ' กม.) ถึง ' + pct(w1 / w3 - 1));

    // วันเบาหนักเกินไปหรือไม่
    var isEasy = function (r) { var x = S[r.date]; return !x || !(HARD[x.type] || x.type === 'goal'); };
    var ez = two.filter(function (r) { return Z && r.hr && r.feel !== 4 && isEasy(r); }), hot = ez.filter(function (r) { return r.hr >= Z[2] + 5; }); // เผื่อ 5 ครั้งจากอากาศและความคลาดเคลื่อน
    if (ez.length >= 2 && hot.length * 2 >= ez.length) say('warn', 'วันเบายังหนักไป', hot.length + ' จาก ' + ez.length + ' ครั้ง ชีพจรเฉลี่ยสูงกว่าโซน 2 (' + Z[1] + '–' + (Z[2] - 1) + ') ลองวิ่งช้าลงหรือเดินสลับ ให้พูดเป็นประโยคได้');
    else if (ez.length >= 2) say('good', 'คุมโซนวันเบา', (ez.length - hot.length) + ' จาก ' + ez.length + ' ครั้ง ชีพจรเฉลี่ยอยู่ในหรือใกล้โซน 2 ใน 14 วันล่าสุด');
    var over = Z ? R.slice(0, 20).filter(function (r) { return +r.max > Z[5]; }) : [];
    if (over.length >= 2) say('info', 'ค่าโซนอาจต่ำไป', 'บันทึกชีพจรสูงสุดเกิน ' + Z[5] + ' ที่ตั้งไว้ ' + over.length + ' ครั้ง ตรวจว่านาฬิกาวัดแม่นไหม ถ้าแม่นให้ปรับโซนในหน้าตั้งเป้าหมาย');
    var last4 = since(21).slice(0, 4), tired = last4.length >= 3 && last4.filter(function (r) { return r.feel === 3 && isEasy(r); }).length >= 3;
    if (tired) say('warn', 'ความล้าสะสม', 'รู้สึกหนักในวันเบาหลายครั้งติดกัน ตรวจการนอน อาหาร และความเครียดด้วย');

    // แนวโน้มความฟิต: เฉพาะครั้งที่สภาพใกล้กัน
    var fair = R.filter(function (r) { return r.hr && r.feel !== 4 && r.wx !== 3 && r.surf !== 3 && !(r.elev > r.km * 15); });
    var eff = function (r) { return r.km * 1000 / (r.sec / 60 * r.hr); }, trend = null;
    if (fair.length >= 6) {
      trend = mean(fair.slice(0, 3).map(eff)) / mean(fair.slice(3, 6).map(eff)) - 1;
      say(trend > 0.03 ? 'good' : trend < -0.03 ? 'warn' : 'info', 'ความฟิตจากชีพจร', Math.abs(trend) < 0.03 ? 'ใกล้เคียงเดิม เป็นเรื่องปกติในช่วงไม่กี่สัปดาห์' : 'ชีพจรเท่าเดิมแต่วิ่งได้ระยะ' + (trend > 0 ? 'มากขึ้น ' : 'น้อยลง ') + pct(trend) + (trend < 0 ? ' อาจมาจากความล้า นอนน้อย หรืออากาศ' : ''));
    } else say('info', 'ความฟิตจากชีพจร', 'ต้องมีผลวิ่งที่ใส่ชีพจรและสภาพใกล้กัน 6 ครั้ง ตอนนี้มี ' + fair.length + ' ครั้ง');

    // การคุมเพซ
    var fades = R.slice(0, 6).filter(function (r) { return (r.sp || []).length >= 4 && isEasy(r); }).slice(0, 3).map(function (r) { var k = Math.floor(r.sp.length / 2); return mean(r.sp.slice(-k)) - mean(r.sp.slice(0, k)); });
    if (fades.length >= 2) { var f = mean(fades); say(f > 15 ? 'warn' : 'good', 'การคุมเพซ', f > 15 ? 'ครึ่งหลังช้าลงเฉลี่ย ' + Math.round(f) + ' วิ/กม. ลองออกตัวช้ากว่าเดิมใน 1–2 กม. แรก' : 'คุมเพซได้ดี ครึ่งหลังไม่ช้าลงมาก'); }

    // รอบขา เทียบเฉพาะเพซใกล้กัน
    var cad = R.filter(function (r) { return r.cad; });
    if (cad.length >= 6) {
      var p0 = cad[0].sec / cad[0].km, near = cad.filter(function (r) { return Math.abs(r.sec / r.km - p0) <= 20; });
      if (near.length >= 6) { var dc = Math.round(mean(near.slice(0, 3).map(function (r) { return r.cad; })) - mean(near.slice(3, 6).map(function (r) { return r.cad; }))); say('info', 'รอบขา', Math.abs(dc) < 3 ? 'คงที่เมื่อเทียบที่เพซใกล้กัน' : 'ที่เพซใกล้กัน รอบขา' + (dc > 0 ? 'เพิ่ม ' : 'ลด ') + Math.abs(dc) + ' ก้าว/นาที' + (dc < 0 ? ' อาจเป็นสัญญาณของความล้า' : '')); }
    }

    // เวลาที่คาดว่าจะทำได้
    var test = R.filter(function (r) { return r.feel === 4 && r.km >= 1.5; })[0], base = test || { km: s.rkm, sec: s.rsec };
    var est = d.raceTime(d.vdot(base.km, base.sec)), gap = est - s.goal, stale = !test || d.diff(test.date, t) > 35;
    say(gap <= 0 ? 'good' : 'info', 'เทียบเป้าหมาย', 'ตอนนี้คาดว่าทำได้ราว ' + d.clock(est) + (gap <= 0 ? ' ถึงเป้าหมายแล้วบนกระดาษ' : ' ยังห่างเป้าหมาย ' + d.clock(gap)) + (stale && !jump && !tired && !pain.length && !s.heart && !s.hurt ? ' ผลวัดความฟิตเก่าแล้ว วันที่สดชื่นลองวิ่งเต็มแรง 3–5 กม.' : ''));

    // สรุปและข้อเสนอ เรียงตามความปลอดภัยก่อน
    var recent = d.plan.did && d.diff(d.plan.did.date, t) < 7;
    var idle = due.filter(function (k) { return k >= d.add(t, -7); }).length > 1 && !since(8).length;
    var newer = test && (!d.plan.did || test.date > d.plan.did.date) && d.levelOf(d.vdot(test.km, test.sec)) !== d.levelOf(d.vdot(s.rkm, s.rsec));
    if (t < d.plan.from) head = 'แผนยังไม่เริ่ม';
    else if (bad) { head = 'พักก่อน ยังไม่ควรซ้อมต่อ'; act = { kind: 'rest', text: 'พัก 3 วัน แล้วเปลี่ยนวันวิ่งเร็วใน 14 วันข้างหน้าเป็นวิ่งเบา พร้อมลดระยะ 30%' }; }
    else if (pain.length > 1 || jump || tired) { head = 'ควรผ่อนลงหนึ่งสัปดาห์'; act = { kind: 'ease', text: 'ลดระยะ 7 วันข้างหน้าลง 30% และเปลี่ยนวันวิ่งเร็วเป็นวิ่งเบา' }; }
    else if (idle || (rate !== null && due.length >= 4 && rate < 0.5)) { head = 'ควรคำนวณแผนใหม่ตามที่ซ้อมได้จริง'; act = { kind: 'redo', text: 'เริ่มแผนใหม่วันนี้ โดยอิงระยะที่วิ่งจริงใน 2 สัปดาห์ล่าสุด' }; }
    else if (newer && !pain.length) { head = 'มีผลวัดความฟิตใหม่ ควรปรับเพซ'; act = { kind: 'redo', text: 'คำนวณเพซและแผนใหม่จากผลวิ่งเต็มแรงล่าสุด' }; }
    else if (R.length < 3) head = 'ยังมีข้อมูลน้อย บันทึกผลให้ครบ 3 ครั้งก่อน';
    else if (pain.length || hot.length * 2 >= ez.length && ez.length >= 2) head = 'ซ้อมต่อได้ แต่ให้เบาลง';
    else head = 'ไปได้ดี ซ้อมตามแผนต่อ';
    if (act && recent) { act = null; head += ' (ปรับแผนไปแล้ว)'; }
    return { head: head, items: out, act: act };
  };
})();
if (typeof module !== 'undefined') module.exports = Analyze;
