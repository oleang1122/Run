// ความเห็นโค้ชรายครั้งด้วยกฎ ไม่แตะหน้าเว็บ แก้เกณฑ์ได้ที่นี่
var Coach = (function () {
  var EASY = { easy: 1, long: 1, strides: 1 }, HARD = { tempo: 1, interval: 1, race: 1 };
  function mean(a) { return a.reduce(function (x, y) { return x + y; }, 0) / a.length; }
  // อ่านอาการจากโน้ต โดยตัดประโยคปฏิเสธออกก่อน
  function symptoms(note) {
    var t = String(note || '').replace(/(ไม่|หาย|เลิก)(ค่อย|ได้|มี)?(อาการ|รู้สึก)?\s*(เจ็บ|ปวด|แน่น|หน้ามืด|วูบ|เป็นลม)(หน้าอก|อก)?/g, ' ');
    return { red: /(เจ็บ|แน่น|ปวด)\s*(ที่|ตรง)?\s*(หน้า)?อก|หน้ามืด|วูบ|เป็นลม|หายใจไม่ออก|ใจสั่น/.test(t), sore: /เจ็บ|ปวด/.test(t) };
  }

  // d = {run(sp เป็นอาเรย์), x(การซ้อมตามแผน หรือ null ถ้าไม่รู้), dayKm, zones, target, easyPace, heart, goal, dist, next, latest, km, clock, name}
  return function (d) {
    var r = d.run, x = d.x, type = x ? x.type : '', Z = d.zones, hr = +r.hr || 0, max = +r.max || 0, feel = +r.feel, pace = r.sec / r.km;
    var good = [], fix = [], more = [], parts = [], tip = '';
    var sy = symptoms(r.note), pain = Math.max(+r.pain || 0, sy.sore ? 1 : 0), easy = !!EASY[type], hard = !!HARD[type], race = type === 'goal', plan = easy || hard;
    var hot = +r.wx === 3, hilly = +r.elev > r.km * 15, sp = r.sp || [];
    var part = function (name, w, v) { parts.push({ name: name, w: w, v: v }); };
    var out = function (head, score, next) { return { head: head, score: score, good: good, fix: fix, next: next, more: more }; };

    // ความปลอดภัยมาก่อนคะแนน
    if (sy.red) {
      fix.push('อาการที่จดไว้ต้องดูก่อนเรื่องซ้อม ให้หยุดวิ่งและไปพบแพทย์ ถ้ายังเจ็บหรือแน่นหน้าอก หายใจไม่ออก หรือหน้ามืดอยู่ ให้โทร 1669 ทันที');
      good.push('จดอาการไว้ชัดเจน นำไปบอกแพทย์ได้');
      return out('วันนี้สุขภาพสำคัญกว่าผลวิ่ง', null, 'ยังไม่ควรซ้อมต่อจนกว่าแพทย์จะบอกว่าวิ่งได้');
    }
    if (pain === 2) {
      good.push('บอกอาการตรงๆ ช่วยให้ปรับแผนได้ทัน');
      fix.push('เจ็บจนต้องหยุดหรือวิ่งผิดท่า อย่าฝืนวิ่งต่อ ถ้าบวม เจ็บเฉพาะจุด ลงน้ำหนักไม่ได้ หรือพักแล้วไม่ดีขึ้น ให้แพทย์หรือนักกายภาพดู');
      return out('วันนี้ร่างกายขอพัก ไม่ให้คะแนน', null, d.latest ? 'พักจนเดินได้ไม่เจ็บก่อน แล้วเปิดหน้าวิเคราะห์เพื่อปรับแผนให้เบาลง' : '');
    }

    // ระยะเทียบแผน
    if (plan && x.km > 0) {
      var q = d.dayKm / x.km, a = d.km(d.dayKm), b = d.km(x.km);
      if (q >= .9 && q <= 1.1) { good.push('วิ่งครบระยะ ' + a + ' จากแผน ' + b + ' กม.'); part('ระยะ', 3, 1); }
      else if (q < .9 && pain) { good.push('หยุดก่อนครบระยะเพราะเจ็บ เป็นการตัดสินใจที่ถูก'); }
      else if (q < .9) { fix.push('วิ่ง ' + a + ' จากแผน ' + b + ' กม. ' + (q < .7 ? 'ถ้าหมดแรงก่อน ให้เริ่มช้าลง ถ้าเวลาไม่พอ ให้จัดวันซ้อมใหม่' : 'ขาดไปเล็กน้อย ไม่ต้องวิ่งชดเชย')); part('ระยะ', 3, q < .7 ? .2 : .75); }
      else { fix.push('วิ่ง ' + a + ' กม. เกินแผนที่ตั้งไว้ ' + b + ' กม. ครั้งหน้าหยุดตามแผน เพื่อเก็บแรงไว้ซ้อมครั้งต่อไป'); part('ระยะ', 3, q > 1.3 ? .4 : .75); }
    }

    // ความหนัก: โซนก่อน ถ้าไม่มีชีพจรใช้เพซและความรู้สึก
    var over = false;
    if (easy || !plan && !race && feel !== 4) {
      if (Z && hr) {
        var top = Z[2] - 1, gap = hr - top, cause = hot ? ' อากาศร้อนทำให้ชีพจรสูงขึ้นได้' : hilly ? ' ทางชันทำให้ชีพจรสูงขึ้นได้' : '', soft = cause ? .15 : 0;
        if (gap <= 0) { good.push('คุมชีพจรเฉลี่ย ' + hr + ' ไม่เกินโซน 2' + (hot ? ' ทั้งที่อากาศร้อน' : '')); if (plan) part('โซนหัวใจ', 4, 1); }
        else if (gap <= 5) { more.push('ชีพจรเฉลี่ย ' + hr + ' เกินขอบบนโซน 2 (' + top + ') เล็กน้อย ยังรับได้' + cause); if (plan) part('โซนหัวใจ', 4, .85); }
        else {
          over = true; fix.push('ชีพจรเฉลี่ย ' + hr + ' สูงกว่าโซน 2 (' + Z[1] + '–' + top + ')' + cause + (plan ? ' วันเบาควรเบาจริง เพื่อให้ฟื้นทัน' : ''));
          tip = 'เริ่มช้ากว่าครั้งนี้ราว 20–30 วิ/กม. ถ้าชีพจรยังเกิน ' + top + ' ให้เดินสลับ'; if (plan) part('โซนหัวใจ', 4, (hr >= Z[3] ? .25 : .55) + soft);
        }
      } else if (easy && d.easyPace && !hilly && !(+r.surf === 2 || +r.surf === 3)) {
        if (pace < d.easyPace - 10) { over = true; fix.push('เพซ ' + d.clock(pace) + ' เร็วกว่าช่วงวิ่งเบา (ช้ากว่า ' + d.clock(d.easyPace) + ')'); tip = 'วิ่งช้าลงจนพูดเป็นประโยคได้'; part('เพซวันเบา', 3, pace < d.easyPace - 40 ? .35 : .6); }
        else { good.push('คุมเพซ ' + d.clock(pace) + ' ไม่เร็วเกินช่วงวิ่งเบา'); part('เพซวันเบา', 3, 1); }
      }
      if (!hr && !d.heart) more.push('ครั้งหน้าใส่ชีพจรเฉลี่ยด้วย โค้ชจะดูโซนให้ได้แม่นขึ้น');
    } else if (hard) {
      var T = d.target, lo = T && Z ? Z[T.r[0] - 1] : 0, peak = Math.max(max, hr);
      if (lo && max) {
        if (peak >= lo) { good.push('ชีพจรสูงสุด ' + max + ' ขึ้นถึง' + T.label + ' ตามเป้าของวันนี้'); part('โซนหัวใจ', 4, hr >= Z[4] ? .6 : 1); }
        else { part('โซนหัวใจ', 4, .6); if (d.heart || pain) more.push('ชีพจรสูงสุด ' + max + ' ยังไม่ถึง' + T.label + ' ไม่ต้องฝืนเร่ง'); else { fix.push('ชีพจรสูงสุด ' + max + ' ยังไม่ถึง' + T.label + ' (เริ่มที่ ' + lo + ') ช่วงหลักอาจเบาไป'); tip = 'วอร์มอัปให้พอ แล้วเร่งช่วงหลักขึ้นทีละน้อยจนพูดได้ไม่กี่คำ'; } }
      } else if (lo && hr >= lo) { good.push('ชีพจรเฉลี่ย ' + hr + ' อยู่ในระดับหนักตามเป้า'); part('โซนหัวใจ', 4, hr >= Z[4] ? .6 : 1); }
      else if (!d.heart) more.push((hr ? 'ค่าเฉลี่ยรวมช่วงวอร์มและพัก จึงยังบอกไม่ได้ว่าช่วงหลักถึง' + (T ? T.label : 'โซนเป้าหมาย') + ' ไหม ' : '') + 'ใส่ชีพจรสูงสุดด้วย โค้ชจะดูช่วงหลักให้ได้');
      if (Z && hr >= Z[4]) { over = true; fix.push('ชีพจรเฉลี่ย ' + hr + ' ถึงโซน 5 ทั้งครั้ง หนักเกินจุดประสงค์ของวันนี้'); tip = 'ผ่อนช่วงหลักลง และจ็อกพักให้หายใจทันก่อนเริ่มเที่ยวใหม่'; }
    }
    if (Z && max > Z[5]) more.push('ชีพจรสูงสุด ' + max + ' เกินค่าที่ตั้งไว้ ' + Z[5] + ' ตรวจว่านาฬิกาใส่กระชับไหม ถ้าเกิดซ้ำให้ปรับค่าโซน');

    // ความรู้สึกต้องเข้ากับชนิดของวัน
    if (easy) {
      if (feel === 4) { over = true; fix.push('วิ่งเต็มแรงในวันที่แผนให้เบา เก็บแรงไว้ใช้ในวันหนักดีกว่า'); part('ความรู้สึก', 2, 0); tip = tip || 'ให้จบแบบยังรู้สึกว่าวิ่งต่อได้'; }
      else if (feel === 3) { fix.push('วันเบาแต่รู้สึกหนัก อาจล้าสะสม นอนน้อย หรืออากาศร้อน'); part('ความรู้สึก', 2, .4); tip = tip || 'นอนให้พอ และเริ่มให้ช้ากว่าเดิม'; }
      else { good.push(feel === 1 ? 'วิ่งจบแบบสบาย ตรงกับจุดประสงค์ของวันเบา' : 'ความเหนื่อยกำลังพอดีกับวันเบา'); part('ความรู้สึก', 2, 1); }
    } else if (hard) {
      if (feel === 4) { fix.push('ใช้แรงหมดในวันซ้อม ควรเหลือแรงไว้อีกเล็กน้อย'); part('ความรู้สึก', 2, .5); tip = tip || 'คุมเที่ยวแรกให้เบากว่าที่อยากวิ่ง เพื่อให้เที่ยวท้ายยังแรงเท่ากัน'; }
      else { good.push(feel === 3 ? 'ผ่านวันหนักมาได้ รู้สึกหนักเป็นเรื่องปกติของวันแบบนี้' : 'ผ่านวันหนักโดยยังมีแรงเหลือ'); part('ความรู้สึก', 2, 1); }
    }

    // การคุมเพซ ดูเฉพาะวันที่ควรวิ่งสม่ำเสมอ
    if (sp.length >= 4 && !hard) {
      var k = Math.floor(sp.length / 2), f = Math.round(mean(sp.slice(-k)) - mean(sp.slice(0, k)));
      if (hilly) more.push('ทางชันทำให้เพซแกว่ง จึงไม่นำเพซราย กม. มาตัดสิน');
      else if (f > 15) { fix.push('ครึ่งหลังช้าลง ' + f + ' วิ/กม. น่าจะออกตัวเร็วไป'); if (plan) part('คุมเพซ', 2, f > 40 ? .3 : .6); tip = tip || 'วิ่ง 1–2 กม. แรกให้ช้ากว่าที่อยากวิ่ง'; }
      else { good.push(f < -5 ? 'ครึ่งหลังเร็วขึ้น ' + -f + ' วิ/กม. ออกตัวได้ดี' : 'คุมเพซสม่ำเสมอทั้งครึ่งแรกและครึ่งหลัง'); if (plan) part('คุมเพซ', 2, 1); }
    }
    if (pain) { fix.unshift('มีอาการเจ็บ สังเกตอาการ 24 ชั่วโมง ถ้าเจ็บมากขึ้นหรือเดินแล้วเจ็บ ให้พัก'); }

    // คะแนนเฉพาะการซ้อมที่มีแผนให้เทียบ
    var score = null, head, blind = false;
    if (plan && parts.length) {
      var w = parts.reduce(function (n, p) { return n + p.w; }, 0);
      score = Math.max(1, Math.min(10, Math.round(parts.reduce(function (n, p) { return n + p.w * p.v; }, 0) / w * 10)));
      if (score === 10 && fix.length) score = 9;
      blind = !d.heart && !parts.some(function (p) { return /โซน|เพซวันเบา/.test(p.name); }); if (blind) { score = Math.min(8, score); more.push('ยังไม่มีข้อมูลความหนัก คะแนนจึงให้สูงสุด 8'); }
      more.push('คะแนนเทียบกับแผน ไม่ได้วัดว่าวิ่งเร็วแค่ไหน คิดจาก ' + parts.map(function (p) { return p.name + ' ' + Math.round(p.v * 100) + '%'; }).join(', '));
    }
    if (race) {
      var full = r.km >= d.dist * .97, hit = full && r.sec * Math.min(1, d.dist / r.km) <= d.goal;
      head = !full ? 'วันแข่งจบแล้ว ขอบคุณที่ตั้งใจซ้อมมา' : hit ? 'ทำได้ตามเป้าหมาย ยอดเยี่ยมมาก' : 'จบระยะเป้าหมายแล้ว น่าภูมิใจมาก';
      if (full) good.push('จบ ' + d.km(r.km) + ' กม. ใน ' + d.clock(r.sec) + ' เป้าหมายคือ ' + d.clock(d.goal)); if (full && !hit) more.push('ช้ากว่าเป้าหมาย ' + d.clock(r.sec * Math.min(1, d.dist / r.km) - d.goal) + ' ใช้ผลนี้ตั้งเป้าหมายรอบใหม่ได้');
    } else if (type === 'rest') { head = 'วันนี้ในแผนเป็นวันพัก จึงไม่ให้คะแนน'; fix.push('วันพักช่วยให้ร่างกายแข็งแรงขึ้น ถ้าตั้งใจย้ายวันซ้อม ให้กดจัดวันสัปดาห์นี้ในหน้าวันนี้'); }
    else if (score === null) head = 'ครั้งนี้ไม่มีแผนให้เทียบ จึงไม่ให้คะแนน';
    else if (pain) head = 'ซ้อมได้ แต่ต้องดูอาการเจ็บก่อน';
    else if (blind && score === 8) head = 'ซ้อมได้ดี แต่ยังดูความหนักให้ไม่ได้';
    else head = score >= 9 ? 'ตรงตามแผน ทำได้ดีมาก' : score >= 7 ? 'ทำได้ดี มีจุดให้ปรับอีกนิด' : score >= 5 ? 'ได้ซ้อมแล้ว แต่ยังไม่ตรงจุดประสงค์ของวันนี้' : 'วันนี้ต่างจากแผนมาก ครั้งหน้าเริ่มใหม่ได้';
    if (!good.length) good.push('ออกไปวิ่งและบันทึกผลไว้ ช่วยให้เห็นพัฒนาการของตัวเอง');

    // ครั้งหน้า
    var next = '', N = d.next;
    if (pain) next = d.latest ? 'ถ้าหายเจ็บแล้วค่อยกลับมาวิ่งเบาสั้นๆ' + (N && !EASY[N.type] ? ' ยังไม่ต้องทำ' + N.name + 'วัน' + N.when : '') : 'กลับมาวิ่งเมื่อไม่เจ็บ';
    else if (race) next = 'พักหรือเดินเบาๆ สองสามวัน แล้วค่อยตั้งเป้าหมายใหม่';
    else {
      if (d.latest && N) next = 'วัน' + N.when + ' ' + N.name + (N.km ? ' ' + d.km(N.km) + ' กม.' : '') + (N.zone ? ' ' + N.zone : '');
      if (d.latest && N && HARD[N.type] && N.gap <= 1 && (over || feel >= 3)) next += (next ? ' ' : '') + 'ถ้ายังล้าอยู่ ให้เปลี่ยนเป็นวิ่งเบา';
      if (tip) next += (next ? ' • ' : '') + tip;
      if (!next && d.latest) next = 'วิ่งเบาให้พูดเป็นประโยคได้ และเว้นวันพักไว้บ้าง';
    }
    return out(head, score, next);
  };
})();
if (typeof module !== 'undefined') module.exports = Coach;
