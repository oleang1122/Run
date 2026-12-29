{
const E = Engine, $ = i => document.getElementById(i), KEY = 'runplan-v1';
const DN = ['5K', '10K', 'ฮาล์ฟมาราธอน', 'มาราธอน'], WD = ['จ.', 'อ.', 'พ.', 'พฤ.', 'ศ.', 'ส.', 'อา.'], FEEL = ['', 'สบาย', 'พอดี', 'หนัก', 'เต็มแรง'];
const TN = { easy: 'วิ่งเบา', long: 'วิ่งยาว', tempo: 'เทมโป', interval: 'อินเทอร์วัล', race: 'เพซแข่ง', strides: 'วิ่งเบา + เร่งสั้น', goal: 'วันแข่ง', rest: 'พัก' };
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const p2 = n => String(n).padStart(2, '0');
const iso = d => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
const dt = s => { const a = s.split('-'); return new Date(+a[0], a[1] - 1, +a[2], 12); };
const add = (s, n) => { const d = dt(s); d.setDate(d.getDate() + n); return iso(d); };
const diff = (a, b) => Math.round((dt(b) - dt(a)) / 864e5);
const dow = s => (dt(s).getDay() + 6) % 7, mon = s => add(s, -dow(s)), today = () => iso(new Date());
const th = (s, o = { day: 'numeric', month: 'short' }) => dt(s).toLocaleDateString('th-TH', o);
const clock = s => { s = Math.round(s); const h = Math.floor(s / 3600); return (h ? h + ':' + p2(Math.floor(s / 60) % 60) : Math.floor(s / 60)) + ':' + p2(s % 60); };
const num = v => { const n = parseFloat(String(v).replace(',', '.')); return isFinite(n) ? n : 0; };
const okDate = s => /^\d{4}-\d\d-\d\d$/.test(s) && iso(dt(s)) === s;
const f1 = n => String(Math.round(n * 10) / 10);

function makePlan(s, adj = {}) {
  const from = adj.begin || s.begin || today(), start = mon(from), weeks = Math.max(1, Math.min(E.MAXW, Math.round(diff(start, mon(s.race)) / 7) + 1));
  let vol = adj.vol ?? E.volOf(s.vol); if (s.hurt && adj.vol == null) vol = Math.max(0, vol - 1);
  const level = Math.max(0, Math.min(16, E.levelOf(E.vdot(s.rkm, s.rsec)) + (adj.pace || 0)));
  return { p: { dist: s.dist, level, vol, mask: s.mask, weeks }, start, from, over: adj.over || {}, note: adj.note || '' };
}
function blank(i) {
  const s = { name: i ? 'แฟน' : 'ฉัน', age: 35, dist: 1, goal: 3600, begin: today(), race: add(mon(today()), 7 * 11 + 6), mask: 74, rkm: 5, rsec: 1980, vol: 15, hurt: false, heart: false };
  return { s, plan: makePlan(s), at: 0, runs: {} };
}
let st = { who: 0, u: [blank(0), blank(1)] }, saved = false, edit = null, undoRun = null, pend = null, remote = null, prevPlan = null;
const cur = () => st.u[st.who];

// รวมข้อมูลสองชุดของคนเดียวกัน: เป้าหมายใช้ชุดใหม่กว่า ผลวิ่งรวมกันทีละรายการ ผลลัพธ์เหมือนกันไม่ว่ารวมจากเครื่องไหน
const newer = (y, x) => y.at !== x.at ? y.at > x.at : JSON.stringify(y) > JSON.stringify(x);
const head = x => ({ s: x.s, plan: x.plan, at: x.at });
function mergeU(x, y) {
  if (!y || !y.s || !y.plan) return x;
  const runs = { ...x.runs }; for (const k in y.runs || {}) if (validRun(y.runs[k]) && (!runs[k] || newer(y.runs[k], runs[k]))) runs[k] = y.runs[k];
  return { ...((y.at || 0) > 0 && newer(head(y), head(x)) && validSetup(y) ? head(y) : head(x)), runs, sent: Math.max(x.sent || 0, Number.isFinite(y.sent) ? y.sent : 0) };
}
const merge = (a, b) => Array.isArray(b?.u) ? { who: a.who, u: a.u.map((x, i) => mergeU(x, b.u[i])) } : a;
const canon = x => JSON.stringify([x.s, x.plan, x.at, Object.entries(x.runs || {}).sort((p, q) => p[0] < q[0] ? -1 : 1), x.sent || 0]);
const used = x => x.at > 0 || Object.keys(x.runs).length > 0;
const validRun = r => r && okDate(r.date || '') && isFinite(r.km) && isFinite(r.sec) && isFinite(r.at);
const validSetup = y => okDate(y.s.race || '') && okDate(y.plan.start || '') && [0, 1, 2, 3].includes(y.s.dist) && E.validPlan(y.plan.p);
try { const x = JSON.parse(localStorage.getItem(KEY)); if (x) { st = merge(st, x); st.who = x.who ? 1 : 0; } saved = true; } catch { }
const local = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); saved = true; } catch { saved = false; } };
function store() { local(); push(st.who); where(); }

// ข้อมูลร่วม: เฉพาะอีเมลใน firestore.rules ที่อ่านและเขียนได้
let status = '', busy = [false, false], again = [false, false], seen = [null, null];
async function push(i) {
  if (!remote || !used(st.u[i]) || seen[i] === canon(st.u[i])) return;
  if (busy[i]) { again[i] = true; return; }
  busy[i] = true; const x = st.u[i], c = canon(x);
  for (let k = 0; k < 2; k++) {
    seen[i] = c; // ตั้งก่อนส่ง เพื่อไม่ทับค่าที่ใหม่กว่าซึ่งเข้ามาระหว่างรอ
    try { await remote.set('p' + i, { json: JSON.stringify(x) }); status = 'ok'; break; }
    catch (e) { status = 'fail'; seen[i] = null; if (e?.code !== 'unavailable') break; await new Promise(r => setTimeout(r, 1500 + Math.random() * 1500)); }
  }
  busy[i] = false; where(); if (again[i]) { again[i] = false; push(i); }
}
function receive(snap) {
  const before = st.u.map(canon);
  for (const d of snap.docs) {
    const i = ['p0', 'p1'].indexOf(d.id); if (i < 0) continue;
    try { const y = JSON.parse(d.data().json); seen[i] = canon({ ...y, runs: y.runs || {} }); st.u[i] = mergeU(st.u[i], y); } catch { }
  }
  if (st.u.some((x, i) => canon(x) !== before[i])) { local(); render(); if ($('setup').hidden) fillSetup(); }
  if (!snap.metadata.fromCache) { status = 'ok'; push(0); push(1); }
  where();
}
let account = null, off = null;
const joinKey = () => KEY + '-joined-' + account.uid;
function join() {
  try { localStorage.setItem(joinKey(), '1'); } catch { }
  $('ask').hidden = true; remote = window.Cloud; status = 'wait'; where();
  const t = setTimeout(() => { if (status === 'wait') { status = 'slow'; where(); } }, 10000);
  off = remote.listen(s => { if (!s.metadata.fromCache) clearTimeout(t); receive(s); }, e => { clearTimeout(t); stop(e?.code === 'permission-denied' ? 'denied' : 'lost'); });
}
function stop(why) { if (off) off(); off = remote = null; seen = [null, null]; status = why; $('ask').hidden = true; where(); }
function where() {
  const on = !!window.Cloud;
  $('login').hidden = !on || !!account; $('logout').hidden = !account; $('signin').hidden = !on || !!account;
  $('where').textContent = remote ? {
    wait: 'กำลังเชื่อมข้อมูลร่วม', slow: 'ยังเชื่อมข้อมูลร่วมไม่ได้ ข้อมูลที่เห็นอาจไม่ล่าสุด', fail: 'บันทึกในเครื่องนี้แล้ว แต่ยังส่งขึ้นข้อมูลร่วมไม่ได้ จะลองใหม่เมื่อบันทึกครั้งถัดไป',
    ok: `ใช้ข้อมูลร่วมอยู่ในชื่อ ${account?.email || ''} ทั้งสองบัญชีเห็นเป้าหมาย ข้อมูลสุขภาพ และผลวิ่งเหมือนกัน` }[status]
    : status === 'denied' ? `บัญชี ${account?.email || ''} ยังไม่ได้รับสิทธิ์ เพิ่มอีเมลนี้ในกฎของ Firestore หรือเข้าด้วยบัญชีอื่น`
    : status === 'lost' ? 'ขาดการเชื่อมต่อกับข้อมูลร่วม โหลดหน้าใหม่เพื่อเชื่อมอีกครั้ง ข้อมูลที่กรอกยังอยู่ในเครื่องนี้'
    : status === 'ask' ? 'รอเลือกว่าจะรวมข้อมูลเครื่องนี้หรือไม่ ดูกล่องด้านบน'
    : status === 'nologin' ? 'เข้าสู่ระบบไม่สำเร็จ ถ้าเปิดจากใน LINE ให้เปิดลิงก์ใน Safari หรือ Chrome แล้วลองใหม่'
    : saved ? 'ข้อมูลอยู่ในเบราว์เซอร์นี้เท่านั้น ถ้าล้างข้อมูลเบราว์เซอร์หรือเปลี่ยนเครื่อง ข้อมูลจะหาย' + (on ? ' เข้าสู่ระบบเพื่อใช้ข้อมูลร่วม' : ' คัดลอกสำรองไว้ในแอปโน้ตเป็นระยะ')
      : 'เบราว์เซอร์นี้เก็บข้อมูลถาวรไม่ได้ กรุณาคัดลอกข้อมูลสำรองก่อนปิดหน้า';
}

function sessions(u = cur()) {
  const o = {}, pl = u.plan;
  E.build(pl.p).forEach((w, i) => w.forEach((x, d) => { const k = add(pl.start, i * 7 + d); if (x && k >= pl.from && k < add(u.s.race, -1)) o[k] = x; }));
  for (const k in pl.over) if (k < u.s.race) o[k] = pl.over[k];
  o[u.s.race] = { type: 'goal', km: E.DIST[u.s.dist] };
  return o;
}
function detail(x, u = cur()) {
  if (x.text) return x.text;
  const P = E.paces(u.plan.p), c = clock, ez = `${c(P.easy[0])}–${c(P.easy[1])}`;
  const mid = (pace) => { const m = Math.max(1, Math.round(x.km * 0.5 * 2) / 2), w = Math.round((x.km - m) / 2 * 100) / 100; return `วอร์ม ${w} กม. → ${m} กม. เพซ ${c(pace)} → คูลดาวน์ ${w} กม.`; };
  switch (x.type) {
    case 'tempo': return mid(P.tempo);
    case 'race': return mid(P.race);
    case 'interval': { const r = u.plan.p.dist === 0 || x.km < 5 ? 400 : 800, n = Math.max(3, Math.min(8, Math.round(x.km * 450 / r))); return `วอร์มอัป → ${n} × ${r} ม. เพซ ${c(P.interval)} จ็อกพัก 90 วิ → คูลดาวน์`; }
    case 'strides': return `เพซ ${ez} ปิดท้ายเร่ง 20 วิ 4–6 เที่ยว`;
    case 'goal': return `เป้าหมาย ${c(u.s.goal)} เพซ ${c(u.s.goal / E.DIST[u.s.dist])}`;
    case 'rest': return 'พักให้ร่างกายฟื้น';
    default: return `เพซ ${ez} พูดคุยได้สบาย เดินสลับได้`;
  }
}
// คำนวณแผนใหม่กลางทาง: เริ่มวันนี้ หรือวันเริ่มเดิมถ้ายังไม่ถึง
const later = u => u.plan.from > today() ? u.plan.from : today();
const runs = (u = cur()) => Object.entries(u.runs).filter(e => !e[1].del).map(([id, r]) => ({ id, ...r })).sort((a, b) => b.date.localeCompare(a.date) || b.at - a.at);

const WX = ['', 'เย็น', 'ปกติ', 'ร้อน'], SF = ['', 'ถนนหรือสวน', 'ลู่วิ่งไฟฟ้า', 'เทรล'], PN = ['', 'เจ็บเล็กน้อย', 'เจ็บจนต้องหยุดหรือวิ่งผิดท่า'];
const stride = r => r.cad ? r.km * 1000 / (r.sec / 60 * r.cad) : 0;
const splits = r => Array.isArray(r.sp) ? r.sp.map(Number).filter(n => n > 0) : [];
// รับ 6:20, 6.20 หรือ 620 คืน null เมื่อมีค่าที่อ่านไม่ได้
function parseSplits(t) {
  const o = [];
  for (const w of t.trim().split(/[\s,;/]+/).filter(Boolean)) {
    const m = w.match(/^(\d{1,2})[:.](\d\d)$/) || w.match(/^(\d{1,2})(\d\d)$/); if (!m || +m[2] > 59) return null;
    const s = m[1] * 60 + +m[2]; if (s < 140 || s > 1500) return null; o.push(s);
  }
  return o;
}
function halves(sp) {
  if (sp.length < 4) return ''; const k = Math.floor(sp.length / 2), av = z => z.reduce((x, y) => x + y, 0) / z.length, d = Math.round(av(sp.slice(-k)) - av(sp.slice(0, k)));
  return Math.abs(d) < 5 ? 'ครึ่งแรกกับครึ่งหลังเพซใกล้กัน' : `ครึ่งหลัง${d > 0 ? 'ช้าลง' : 'เร็วขึ้น'} ${Math.abs(d)} วิ/กม.`;
}
function extra(r) {
  const sp = splits(r);
  return [r.cad ? `รอบขา ${+r.cad} ก้าวยาว ${stride(r).toFixed(2)} ม.` : '', r.max ? `ชีพจรสูงสุด ${+r.max}` : '', r.elev ? `ความชัน ${+r.elev} ม.` : '', WX[r.wx] ? 'อากาศ' + WX[r.wx] : '', SF[r.surf] || '', PN[r.pain] || '', sp.length ? 'ราย กม. ' + sp.map(clock).join(' ') : '', halves(sp)].filter(Boolean);
}

function warnings(u) {
  const s = u.s, p = u.plan.p, out = [], now = E.vdot(s.rkm, s.rsec), need = E.vdot(E.DIST[s.dist], s.goal), wk = Math.max(0, diff(today(), s.race) / 7);
  const reach = now + Math.min(wk, 24) / 5 + Math.max(0, Math.min(wk, 104) - 24) / 10;
  if (s.heart) out.push('ควรปรึกษาแพทย์ก่อนเริ่มแผนนี้ โดยเฉพาะวันที่วิ่งเร็ว ถ้าเจ็บหน้าอก หน้ามืด หรือหายใจผิดปกติ ให้หยุดวิ่งและไปพบแพทย์ทันที');
  if (s.hurt) out.push('แผนเริ่มด้วยระยะที่เบาลงแล้ว ถ้าเจ็บขณะวิ่งให้หยุด และให้แพทย์หรือนักกายภาพดูก่อนวิ่งวันที่เป็นความเร็ว');
  if (need > reach + 0.3) out.push(`เป้าหมายนี้เร่งเกินไปสำหรับเวลาที่มี จากผลล่าสุด เวลาที่น่าจะทำได้ในวันนั้นคือราว ${clock(E.raceTime(reach, E.DIST[s.dist]))} ลองเลื่อนวันหรือปรับเวลา`);
  const lg = Math.max(...E.build(p).flat().filter(x => x && x.type === 'long').map(x => x.km));
  if (lg < [4, 8, 15, 26][s.dist]) out.push(`วิ่งยาวที่สุดในแผนได้แค่ ${f1(lg)} กม. ซึ่งน้อยสำหรับ${DN[s.dist]} ควรเลื่อนวันแข่งหรือเพิ่มวันซ้อม`);
  if (runs(u).some(r => +r.pain === 2 && r.date > add(today(), -8))) out.push('เพิ่งมีอาการเจ็บจนต้องหยุดหรือวิ่งผิดท่า ให้พักวิ่งก่อน ถ้าไม่ดีขึ้นใน 2–3 วัน หรือเจ็บเฉพาะจุดมาก บวม หรือลงน้ำหนักไม่ได้ ควรพบแพทย์');
  if (s.race < today()) out.push('วันแข่งผ่านไปแล้ว ตั้งเป้าหมายใหม่ได้ที่หน้าตั้งเป้าหมาย');
  return out;
}

// เตือนให้ส่งสรุป: ครบ 7 วันและมีผลใหม่ หรือมีเหตุที่ควรส่งก่อน
function reminder(u, S) {
  const t = today(), all = runs(u), fresh = all.filter(r => r.at > (u.sent || 0)), last = u.sent ? iso(new Date(u.sent)) : all.length ? all[all.length - 1].date : '';
  const age = last ? diff(last, t) : 0, why = [], week = Object.keys(S).filter(k => k >= add(t, -7) && k < t && k >= u.plan.from && S[k].km);
  if (fresh.some(r => +r.pain)) why.push('มีบันทึกอาการเจ็บ');
  if (fresh.some(r => r.feel === 4)) why.push('มีผลวิ่งเต็มแรงใหม่');
  if (week.length > 1 && !all.some(r => r.date >= add(t, -7)) && !(u.sent && age < 7)) why.push('ไม่ได้ซ้อมตามแผนมา 1 สัปดาห์');
  if (fresh.length && age >= 7) why.push(u.sent ? `ครบ ${age} วันจากครั้งก่อน` : 'ซ้อมมาครบ 1 สัปดาห์แล้ว');
  return { why, fresh: fresh.length, next: last && age < 7 ? add(last, 7) : '' };
}
const snoozeKey = () => KEY + '-snooze' + st.who;
function showReminder(S) {
  const u = cur(), r = reminder(u, S); let off = ''; try { off = localStorage.getItem(snoozeKey()) || ''; } catch { }
  $('remind').hidden = !r.why.length || off >= today();
  $('rwhy').textContent = `${r.why.join(' และ ')}${r.fresh ? ` มีผลวิ่งใหม่ ${r.fresh} ครั้ง` : ''}`;
  $('rnext').hidden = !!r.why.length || !r.next; $('rnext').textContent = r.next ? `ดูผลวิเคราะห์ครั้งถัดไป ${th(r.next)}` : '';
  $('csent').textContent = u.sent ? `ดูล่าสุด ${th(iso(new Date(u.sent)))} มีผลวิ่งใหม่หลังจากนั้น ${r.fresh} ครั้ง` : '';
}

let advice = null;
function analyse(S) {
  const u = cur(), D = E.DIST[u.s.dist];
  return Analyze({ today: today(), add, diff, clock, km: f1, setup: u.s, plan: u.plan, sessions: S, runs: runs(u).map(r => ({ ...r, sp: splits(r) })), raceTime: v => E.raceTime(v, D), vdot: E.vdot, levelOf: E.levelOf });
}
function showAnalysis(S) {
  const a = analyse(S); advice = a.act; $('ahead').textContent = a.head; $('act').hidden = !a.act; $('atext').textContent = a.act ? a.act.text : '';
  $('alist').innerHTML = a.items.map(x => `<div class="find"><b class="${x.tone === 'warn' ? 'warn2' : x.tone}">${esc(x.title)}</b><span>${esc(x.text)}</span></div>`).join('');
}
// ลดความหนักของวันข้างหน้าโดยไม่คำนวณแผนใหม่ทั้งหมด
function softer(S, restDays, days) {
  const t = today(), o = {};
  for (const k in S) if (S[k].type !== 'goal' && k >= t && k < add(t, days)) o[k] = k < add(t, restDays) ? { type: 'rest', km: 0 } : { type: S[k].type === 'long' ? 'long' : 'easy', km: S[k].km ? Math.max(2, Math.round(S[k].km * 1.4) / 2) : 0 };
  for (const k in o) if (!o[k].km) o[k] = { type: 'rest', km: 0 };
  return o;
}

function path(w, h, k) { const r = Math.min(w, h) / 2 - k, x = k, y = k, W = w - 2 * k, H = h - 2 * k; return `M${w / 2} ${y + H}H${x + r}A${r} ${r} 0 0 1 ${x} ${y + H - r}V${y + r}A${r} ${r} 0 0 1 ${x + r} ${y}H${x + W - r}A${r} ${r} 0 0 1 ${x + W} ${y + r}V${y + H - r}A${r} ${r} 0 0 1 ${x + W - r} ${y + H}Z`; }
function drawTrack() {
  const g = document.querySelector('#oval svg'), w = g.clientWidth, h = g.clientHeight; if (!w) return;
  const pl = cur().plan, N = pl.p.weeks, i = Math.floor(diff(pl.start, today()) / 7);
  g.innerHTML = `<path d="${path(w, h, 50)}" fill="#fff"/>` + [8, 18, 28, 38, 49].map(k => `<path d="${path(w, h, k)}" fill="none" stroke="#fff" stroke-opacity="${k > 40 ? 1 : .55}" stroke-width="1.5"/>`).join('') + `<path id="lane" d="${path(w, h, 23)}" fill="none"/>`;
  const L = g.querySelector('#lane'), len = L.getTotalLength(); let s = '';
  for (let k = 0; k < N; k++) { const q = L.getPointAtLength(len * (k + .5) / N), me = k === i; s += `<circle cx="${q.x}" cy="${q.y}" r="${me ? 15 : Math.min(7, len / N * .35)}" style="fill:${me ? '#21151a' : k < i ? '#fff' : 'var(--track)'}" stroke="#fff" stroke-width="2"/>` + (me ? `<text x="${q.x}" y="${q.y + 5}" text-anchor="middle" fill="#fff" font-size="14" font-weight="600">${k + 1}</text>` : ''); }
  g.insertAdjacentHTML('beforeend', s);
}
function render() {
  document.documentElement.dataset.who = st.who;
  const u = cur(), s = u.s, pl = u.plan, S = sessions(), t = today(), R = runs(), done = new Set(R.map(r => r.date)), wi = Math.floor(diff(pl.start, t) / 7);
  $('who').innerHTML = st.u.map((x, i) => `<button data-w="${i}" aria-pressed="${i === st.who}">${esc(x.s.name)}</button>`).join('');
  $('sample').hidden = u.at > 0;
  const wait = t < pl.from, x = wait ? null : S[t], left = diff(t, s.race);
  $('in').innerHTML = `<p>${wait ? 'ยังไม่ถึงวันเริ่มซ้อม' : wi < pl.p.weeks ? `สัปดาห์ ${wi + 1} จาก ${pl.p.weeks}` : 'จบแผนแล้ว'}${left > 0 ? ` อีก ${left} วันถึงเป้าหมาย` : ''}</p><b>${wait ? 'เริ่ม ' + th(pl.from, { day: 'numeric', month: 'short', year: '2-digit' }) : x ? esc(TN[x.type]) + (x.km ? ' ' + f1(x.km) + ' กม.' : '') : 'วันพัก'}</b><p>${x ? esc(detail(x)) : wait ? 'เปลี่ยนวันเริ่มได้ที่หน้าตั้งเป้าหมาย' : 'พักหรือเดินเบาๆ ให้ร่างกายฟื้น'}</p>${done.has(t) ? '<p>บันทึกผลวันนี้แล้ว ✓</p>' : '<button data-go="log">บันทึกผลวันนี้</button>'}`;
  const W = warnings(u); if (pl.note) W.push('หมายเหตุการปรับแผน: ' + pl.note);
  $('tips').innerHTML = W.map(m => `<p class="warn" style="margin-bottom:10px">${esc(m)}</p>`).join(''); $('tips').hidden = !W.length;
  $('week').innerHTML = WD.map((n, d) => { const k = add(mon(t), d), y = S[k]; return `<div class="day${k === t ? ' now' : ''}${done.has(k) ? ' done' : ''}"><span>${n} ${th(k)}</span><b>${y ? esc(TN[y.type]) : 'พัก'}</b><span>${y && y.km ? f1(y.km) + ' กม.' : ''}</span></div>`; }).join('');
  $('ptitle').textContent = `${DN[s.dist]} ใน ${clock(s.goal)} วันที่ ${th(s.race, { day: 'numeric', month: 'long', year: 'numeric' })}`;
  const P = E.paces(pl.p), mx = Math.round(208 - .7 * s.age);
  $('paces').innerHTML = [['วิ่งเบาและวิ่งยาว', clock(P.easy[0]) + '–' + clock(P.easy[1])], ['เพซแข่งตามความฟิตตอนนี้', clock(P.race)], ['เทมโป', clock(P.tempo)], ['อินเทอร์วัล', clock(P.interval)], ['ชีพจรวันวิ่งเบา (ประมาณ)', 'ไม่เกิน ' + Math.round(mx * .75)]].map(a => `<div>${a[0]}<b>${a[1]}</b></div>`).join('');
  const wk = weekly(S), top = Math.max(...wk.map(a => a.plan), 1);
  const bw = E.baseWeeks(pl.p);
  $('weeks').innerHTML = wk.map((a, i) => `${bw && !i ? '<h3>ช่วงสร้างพื้นฐาน</h3>' : bw && i === bw ? '<h3>ช่วงเตรียมแข่ง</h3>' : ''}<details class="${i === wi ? 'cur' : ''}"${i === wi ? ' open' : ''}><summary><span>${i + 1}. ${th(a.k)}</span><i style="width:${a.plan / top * 100}%"></i><span>${f1(a.plan)} กม.</span></summary><ul>${WD.map((n, d) => [n, S[add(a.k, d)], add(a.k, d)]).filter(z => z[1]).map(z => `<li><b>${z[0]} ${esc(TN[z[1].type])}${z[1].km ? ' ' + f1(z[1].km) + ' กม.' : ''}</b><br>${esc(detail(z[1]))}${pl.over[z[2]] ? ' <span class="mute">(ปรับแล้ว)</span>' : ''}</li>`).join('')}</ul></details>`).join('');
  $('runs').innerHTML = R.length ? R.map(r => `<div class="run"><div><b>${th(r.date, { weekday: 'short', day: 'numeric', month: 'short' })} ${f1(r.km * 10) / 10} กม. ใน ${clock(r.sec)}</b><br><span class="mute">เพซ ${clock(r.sec / r.km)}${r.hr ? ' ชีพจร ' + (+r.hr) : ''} ${FEEL[r.feel] || ''} ${esc(r.note || '')}${extra(r).map(z => '<br>' + esc(z)).join('')}</span></div><div class="row"><button data-ed="${esc(r.id)}">แก้ไข</button><button data-del="${esc(r.id)}">ลบ</button></div></div>`).join('') : '<p class="mute">ยังไม่มีผลวิ่ง บันทึกครั้งแรกด้านบนได้เลย</p>';
  const plan = Object.keys(S).filter(k => k <= t && S[k].km && k >= pl.from && (k < t || done.has(k))), hit = plan.filter(k => done.has(k)).length;
  const best = R.filter(r => r.feel === 4 && r.km >= 1.5).sort((a, b) => b.date.localeCompare(a.date))[0], vd = best ? E.vdot(best.km, best.sec) : E.vdot(s.rkm, s.rsec), est = E.raceTime(vd, E.DIST[s.dist]);
  $('fig').innerHTML = [[clock(est), `เวลาที่คาดว่าทำได้ตอนนี้ใน ${DN[s.dist]} จาก${best ? 'ผลวิ่งเต็มแรงล่าสุด' : 'ผลที่กรอกตอนตั้งค่า'}`], [est <= s.goal ? 'ถึงแล้ว' : clock(est - s.goal), 'เหลืออีกถึงเวลาเป้าหมาย'], [plan.length ? hit + ' / ' + plan.length : '–', 'วันที่ซ้อมตามแผน'], [f1(R.reduce((a, r) => a + r.km, 0)), 'กม. ที่บันทึกทั้งหมด']].map(a => `<div><b>${a[0]}</b>${a[1]}</div>`).join('');
  $('sum').value = summary(S, R, W); showReminder(S); showAnalysis(S); $('back').hidden = !prevPlan; drawTrack(); charts();
}
function weekly(S) { const u = cur(), R = runs(); return Array.from({ length: u.plan.p.weeks }, (_, i) => { const k = add(u.plan.start, i * 7), e = add(k, 7); return { k, plan: Object.keys(S).filter(d => d >= k && d < e).reduce((a, d) => a + (S[d].km || 0), 0), real: R.filter(r => r.date >= k && r.date < e).reduce((a, r) => a + r.km, 0) }; }); }
function charts() {
  const g = $('c1'), w = g.clientWidth; if (!w) return;
  const d = weekly(sessions()), top = Math.max(...d.map(a => Math.max(a.plan, a.real)), 1), b = (w - 34) / d.length, y = v => 200 - v / top * 180, ev = Math.ceil(30 / b);
  g.innerHTML = [0, top / 2, top].map(v => `<line x1="34" x2="${w}" y1="${y(v)}" y2="${y(v)}" stroke="var(--line)"/><text x="0" y="${y(v) + 4}">${Math.round(v)}</text>`).join('') + d.map((a, i) => { const x = 34 + i * b; return `<rect x="${x + b * .15}" width="${b * .7}" y="${y(a.real)}" height="${200 - y(a.real)}" fill="var(--sky)"/><line x1="${x + b * .06}" x2="${x + b * .94}" y1="${y(a.plan)}" y2="${y(a.plan)}" stroke="var(--hot)" stroke-width="3"/>` + (i % ev ? '' : `<text x="${x + b / 2}" y="220" text-anchor="middle">${i + 1}</text>`); }).join('');
  line('c2', r => r.hr ? r.km * 1000 / (r.sec / 60 * r.hr) : 0, 2, .05); line('c3', r => +r.cad || 0, 0, 3); line('c4', stride, 2, .03);
}
function line(id, f, dec, pad) {
  const c = $(id), r = runs().filter(q => f(q) > 0).reverse().slice(-30), ok = r.length > 2; $(id + 'no').hidden = ok; c.style.display = ok ? '' : 'none'; if (!ok) return;
  const w = c.clientWidth, v = r.map(f), lo = Math.min(...v) - pad, hi = Math.max(...v) + pad, X = i => 44 + i * (w - 64) / (v.length - 1), Y = q => 195 - (q - lo) / (hi - lo) * 170;
  c.innerHTML = [lo, (lo + hi) / 2, hi].map(q => `<line x1="44" x2="${w}" y1="${Y(q)}" y2="${Y(q)}" stroke="var(--line)"/><text x="0" y="${Y(q) + 4}">${q.toFixed(dec)}</text>`).join('') + `<polyline fill="none" stroke="var(--sky)" stroke-width="3" points="${v.map((q, i) => X(i) + ',' + Y(q)).join(' ')}"/>` + v.map((q, i) => `<circle cx="${X(i)}" cy="${Y(q)}" r="4" fill="var(--sky)"/>`).join('') + `<text x="44" y="220">${th(r[0].date)}</text><text x="${w}" y="220" text-anchor="end">${th(r[r.length - 1].date)}</text>`;
}
function summary(S, R, W) {
  const u = cur(), s = u.s, p = u.plan.p, t = today(), P = E.paces(p);
  return `ช่วยวิเคราะห์ความก้าวหน้าและปรับแผนวิ่งให้หน่อย ถ้าข้อมูลสำคัญไม่พอให้ถามก่อน

วันนี้: ${t}
เป้าหมาย: ${DN[s.dist]} ใน ${clock(s.goal)} วันที่ ${s.race}
อายุ ${s.age} | บาดเจ็บ: ${s.hurt ? 'มี' : 'ไม่มี'} | โรคหรืออาการที่ต้องระวังตอนออกแรง: ${s.heart ? 'มี' : 'ไม่มี'}
ผลตั้งต้น: ${s.rkm} กม. ใน ${clock(s.rsec)} | ตอนเริ่มวิ่งสัปดาห์ละ ${s.vol} กม.
วันซ้อม: ${E.bits(s.mask).map(i => WD[i]).join(' ')}
แผน: เริ่ม ${u.plan.from} รวม ${p.weeks} สัปดาห์ (สร้างพื้นฐาน ${E.baseWeeks(p)} สัปดาห์แรก) ระดับเพซ ${p.level} (0-16) ระดับระยะ ${p.vol} (0-4 = ${E.VOL.join('/')} กม.ต่อสัปดาห์)
เพซ: เบา ${clock(P.easy[0])}-${clock(P.easy[1])} เทมโป ${clock(P.tempo)} อินเทอร์วัล ${clock(P.interval)}
${W.length ? 'คำเตือนในเว็บ: ' + W.join(' / ') + '\n' : ''}
ระยะรายสัปดาห์ (จริง/แผน): ${weekly(S).filter(a => a.k <= t).map(a => f1(a.real) + '/' + f1(a.plan)).join(', ') || '-'}

แผน 14 วันข้างหน้า:
${Object.keys(S).filter(k => k >= t && k < add(t, 14)).sort().map(k => `${k} ${TN[S[k].type]} ${f1(S[k].km || 0)} กม.`).join('\n') || '-'}

ผลวิ่ง (วันที่, กม., เวลา, เพซ, ชีพจร, ความรู้สึก, โน้ต, ข้อมูลเพิ่มเติม):
${R.slice(0, 60).map(r => [r.date, r.km, clock(r.sec), clock(r.sec / r.km), r.hr || '-', FEEL[r.feel], r.note || '-', extra(r).join(' | ') || '-'].join(', ')).join('\n') || 'ยังไม่มี'}

หลังวิเคราะห์ ถ้าควรปรับแผน ให้ปิดท้ายด้วยบล็อก JSON รูปแบบนี้ (ใส่เฉพาะช่องที่เปลี่ยน):
{"runcoach":1,"paceAdjust":0,"volumeLevel":${p.vol},"note":"เหตุผลสั้นๆ","days":{"${add(t, 1)}":{"type":"easy","km":5,"text":"รายละเอียด"}}}
paceAdjust คือ -2 ถึง 2 (บวกคือเร็วขึ้น), volumeLevel คือ 0-4, type คือ easy long tempo interval race strides rest, ถ้าใส่ paceAdjust หรือ volumeLevel แผนจะคำนวณใหม่จากสัปดาห์นี้`;
}

const hms = a => num($(a + 'h').value) * 3600 + num($(a + 'm').value) * 60 + num($(a + 's').value);
const setHms = (a, s) => { $(a + 'h').value = Math.floor(s / 3600) || ''; $(a + 'm').value = Math.floor(s / 60) % 60; $(a + 's').value = p2(s % 60); };
function fillSetup() { const s = cur().s; $('sname').value = s.name; $('sage').value = s.age; $('sdist').value = s.dist; setHms('g', s.goal); $('sbegin').value = s.begin || cur().plan.from; $('srace').value = s.race; for (let i = 0; i < 7; i++) $('d' + i).checked = !!(s.mask >> i & 1); $('rkm').value = s.rkm; setHms('r', s.rsec); $('svol').value = s.vol; $('shurt').checked = s.hurt; $('sheart').checked = s.heart; $('serr').textContent = ''; }
const spHint = $('spmsg').textContent;
$('lsp').oninput = () => { const v = $('lsp').value.trim(), s = parseSplits(v); $('spmsg').textContent = !v ? spHint : !s ? 'ยังอ่านบางค่าไม่ได้ ใช้รูปแบบ 6:20 หรือ 620' : `อ่านได้ ${s.length} กม. ${halves(s)}`; };
function resetLog() { edit = null; $('lf').reset(); $('spmsg').textContent = spHint; $('ldate').value = today(); $('lsave').textContent = 'บันทึก'; $('lcancel').hidden = true; $('lerr').textContent = ''; }
$('sf').onsubmit = e => {
  e.preventDefault(); const n = { name: $('sname').value.trim() || cur().s.name, age: Math.round(num($('sage').value)), dist: +$('sdist').value, goal: hms('g'), begin: $('sbegin').value, race: $('srace').value, mask: 0, rkm: num($('rkm').value), rsec: hms('r'), vol: num($('svol').value), hurt: $('shurt').checked, heart: $('sheart').checked };
  for (let i = 0; i < 7; i++) if ($('d' + i).checked) n.mask |= 1 << i;
  const c = E.bits(n.mask).length, pg = n.goal / E.DIST[n.dist], pr = n.rsec / (n.rkm || 1);
  const er = n.age < 13 || n.age > 90 ? 'อายุต้องอยู่ระหว่าง 13–90 ปี' : pg < 150 || pg > 900 ? 'ตรวจเวลาเป้าหมายอีกครั้ง เพซที่ได้ไม่สมจริง' : !okDate(n.begin) ? 'เลือกวันเริ่มซ้อม' : !okDate(n.race) || n.race <= today() ? 'วันแข่งต้องเป็นวันหลังจากวันนี้' : diff(n.begin, n.race) < 7 ? 'วันแข่งต้องห่างจากวันเริ่มซ้อมอย่างน้อย 7 วัน' : diff(n.begin, n.race) > 728 ? 'วันแข่งต้องห่างจากวันเริ่มซ้อมไม่เกิน 2 ปี' : c < 2 || c > 6 ? 'เลือกวันซ้อม 2–6 วัน เพื่อให้มีวันพัก' : n.rkm < 1 || n.rkm > 50 ? 'ผลวิ่งล่าสุดต้องมีระยะ 1–50 กม.' : pr < 150 || pr > 900 ? 'ตรวจเวลาของผลวิ่งล่าสุดอีกครั้ง เพซที่ได้ไม่สมจริง' : '';
  $('serr').textContent = er; if (er) return;
  const u = cur(); prevPlan = null; u.s = n; u.plan = makePlan(n); u.at = Date.now(); store(); render(); location.hash = 'today';
};
$('lf').onsubmit = e => {
  e.preventDefault(); const km = num($('lkm').value), sec = hms('l'), hr = Math.round(num($('lhr').value)), date = $('ldate').value, pace = sec / (km || 1);
  const er = !okDate(date) || date > today() ? 'เลือกวันที่ที่ไม่เกินวันนี้' : km <= 0 || km > 100 ? 'ใส่ระยะเป็นกิโลเมตร เช่น 5.2' : pace < 140 || pace > 1500 ? 'ตรวจระยะและเวลาอีกครั้ง เพซที่ได้ไม่สมจริง' : hr && (hr < 50 || hr > 230) ? 'ชีพจรควรอยู่ระหว่าง 50–230' : '';
  const cad = Math.round(num($('lcad').value)), max = Math.round(num($('lmax').value)), elev = Math.round(num($('lelev').value)), sp = parseSplits($('lsp').value);
  const e2 = er || (cad && (cad < 60 || cad > 260) ? 'รอบขาควรอยู่ระหว่าง 60–260 ก้าว/นาที' : max && (max < 50 || max > 240 || max < hr) ? 'ชีพจรสูงสุดต้องไม่ต่ำกว่าชีพจรเฉลี่ย และไม่เกิน 240' : elev < 0 || elev > 9000 ? 'ตรวจความชันสะสมอีกครั้ง' : !sp ? 'เพซรายกิโลเมตรอ่านไม่ได้ ใช้รูปแบบ 6:20 6:15 6:30' : sp.length > Math.ceil(km) ? `ใส่เพซมา ${sp.length} กม. แต่ระยะวิ่งแค่ ${km} กม.` : '');
  if (e2 && !er) $('more').open = true;
  $('lerr').textContent = e2; if (e2) return;
  $('imsg').textContent = ''; const id = edit || Date.now().toString(36) + Math.random().toString(36).slice(2, 5), feel = +document.querySelector('[name=feel]:checked').value;
  cur().runs[id] = { date, km, sec: Math.round(sec), hr, feel, note: $('lnote').value.trim(), cad, max, elev, wx: +$('lwx').value, surf: +$('lsurf').value, pain: +$('lpain').value, sp, at: Date.now() }; store(); resetLog(); $('undo').hidden = true;
  $('lmsg').textContent = feel === 4 ? 'บันทึกแล้ว ถ้าอยากให้เพซซ้อมตามผลนี้ กดคำนวณแผนใหม่ในหน้าแผน' : 'บันทึกแล้ว'; render();
};
$('lcancel').onclick = resetLog;
$('undo').onclick = () => { if (undoRun) { st.u[undoRun.w].runs[undoRun.id] = { ...undoRun.r, at: Date.now() }; store(); render(); } $('undo').hidden = true; $('lmsg').textContent = ''; };
function redo() {
  const u = cur(), t = today(), back = runs().filter(r => r.date > add(t, -14)).reduce((a, r) => a + r.km, 0) / 2, b = runs().find(r => r.feel === 4 && r.km >= 1.5), s = { ...u.s, begin: later(u) };
  if (back) s.vol = Math.round(back * 10) / 10; else if (runs().length) s.vol = Math.round(s.vol * 6) / 10; // หยุดเกิน 2 สัปดาห์ กลับมาเบาลง
  if (b) { s.rkm = b.km; s.rsec = b.sec; } u.s = s; u.plan = makePlan(s);
}
const keep = () => { prevPlan = { w: st.who, s: cur().s, plan: cur().plan }; };
const done = m => { cur().at = Date.now(); store(); render(); fillSetup(); $('imsg').textContent = m; };
$('redo').onclick = () => { keep(); redo(); done('คำนวณแผนใหม่แล้ว'); };
$('apply').onclick = () => {
  if (!advice) return; const u = cur(), S = sessions(), k = advice.kind; keep();
  if (k === 'redo') redo(); else u.plan = { ...u.plan, over: { ...u.plan.over, ...(k === 'rest' ? softer(S, 3, 14) : softer(S, 0, 7)) } };
  u.plan.did = { kind: k, date: today() }; done('ปรับแผนแล้ว ดูรายละเอียดในหน้าแผน');
};
async function copy(txt, el, m) { try { await navigator.clipboard.writeText(txt); $(m).textContent = 'คัดลอกแล้ว'; } catch { if (el) { $(el).focus(); $(el).select(); } $(m).textContent = 'คัดลอกอัตโนมัติไม่ได้ เลือกข้อความแล้วคัดลอกเอง'; } }
$('copy').onclick = () => copy($('sum').value, 'sum', 'cmsg');
$('seen').onclick = () => { cur().sent = Date.now(); store(); render(); };
$('rlater').onclick = () => { try { localStorage.setItem(snoozeKey(), today()); } catch { } $('remind').hidden = true; };
$('bcopy').onclick = () => { const x = JSON.stringify({ runplan: 1, u: st.u }); $('bin').value = x; copy(x, 'bin', 'bmsg'); };
$('bload').onclick = () => { try { const x = JSON.parse($('bin').value); if (!x.runplan) throw 0; st = merge(st, x); store(); push(0); push(1); render(); fillSetup(); $('bin').value = ''; $('bmsg').textContent = 'นำเข้าแล้ว'; } catch { $('bmsg').textContent = 'ข้อมูลสำรองไม่ถูกต้อง คัดลอกมาให้ครบทั้งก้อน'; } };
function parseCoach(txt) {
  const i = txt.search(/\{\s*"runcoach"/); if (i < 0) return null; let d = 0, q = false, j = i;
  for (; j < txt.length; j++) { const c = txt[j]; if (q) { if (c === '\\') j++; else if (c === '"') q = false; } else if (c === '"') q = true; else if (c === '{') d++; else if (c === '}' && !--d) break; }
  const x = JSON.parse(txt.slice(i, j + 1)), o = { over: {} };
  if (Number.isInteger(x.paceAdjust) && Math.abs(x.paceAdjust) <= 2) o.pace = x.paceAdjust;
  if (Number.isInteger(x.volumeLevel) && x.volumeLevel >= 0 && x.volumeLevel <= 4) o.vol = x.volumeLevel;
  if (typeof x.note === 'string') o.note = x.note.slice(0, 400);
  for (const k in x.days || {}) { const y = x.days[k]; if (okDate(k) && k >= today() && k < cur().s.race && TN[y?.type] && y.type !== 'goal' && (y.type === 'rest' || y.km > 0 && y.km <= 45)) o.over[k] = { type: y.type, km: y.type === 'rest' ? 0 : +y.km, ...(typeof y.text === 'string' && y.text ? { text: y.text.slice(0, 200) } : {}) }; }
  return o;
}
$('chk').onclick = () => {
  pend = null; try { pend = parseCoach($('imp').value); } catch { } const p = cur().plan.p, n = pend ? Object.keys(pend.over).length : 0;
  if (pend) { pend.w = st.who; pend.re = !!pend.pace || pend.vol != null && pend.vol !== p.vol; }
  $('app').hidden = !pend || !(pend.re || n || pend.note);
  $('jmsg').textContent = !pend ? 'ไม่พบบล็อก JSON ที่ใช้ได้ คัดลอกคำตอบมาให้ครบ' : [pend.pace ? `ปรับเพซ${pend.pace > 0 ? 'เร็วขึ้น' : 'ช้าลง'} ${Math.abs(pend.pace)} ระดับ` : '', pend.vol != null && pend.vol !== p.vol ? `ปรับระยะเริ่มเป็น ${E.VOL[pend.vol]} กม./สัปดาห์` : '', n ? `เปลี่ยน ${n} วัน` : '', pend.note || ''].filter(Boolean).join(' • ') || 'ไม่มีอะไรเปลี่ยน';
};
$('app').onclick = () => {
  const u = cur(); if (!pend || pend.w !== st.who) return; prevPlan = { w: st.who, s: u.s, plan: u.plan };
  if (pend.re) {
    const old = u.plan, base = E.levelOf(E.vdot(u.s.rkm, u.s.rsec));
    u.s = { ...u.s, begin: later(u) };
    u.plan = makePlan(u.s, { vol: pend.vol ?? old.p.vol, pace: old.p.level - base + (pend.pace || 0) });
  }
  u.plan = { ...u.plan, over: { ...(prevPlan.plan.over), ...pend.over }, note: pend.note || '' };
  u.at = Date.now(); store(); render(); $('imp').value = ''; $('app').hidden = true; pend = null; fillSetup(); $('jmsg').textContent = 'ใช้แผนใหม่แล้ว';
};
$('back').onclick = () => { if (!prevPlan) return; const u = st.u[prevPlan.w]; u.s = prevPlan.s; u.plan = prevPlan.plan; u.at = Date.now(); prevPlan = null; store(); render(); fillSetup(); $('imsg').textContent = 'กลับไปใช้แผนเดิมแล้ว'; };
document.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
  if (d.w) { st.who = +d.w; prevPlan = pend = null; $('app').hidden = true; $('undo').hidden = true; $('lmsg').textContent = $('imsg').textContent = $('jmsg').textContent = ''; store(); resetLog(); fillSetup(); render(); }
  if (d.go) location.hash = d.go;
  if (d.del) { undoRun = { w: st.who, id: d.del, r: cur().runs[d.del] }; cur().runs[d.del] = { ...undoRun.r, del: 1, at: Date.now() }; if (edit === d.del) resetLog(); store(); render(); $('lmsg').textContent = 'ลบแล้ว'; $('undo').hidden = false; $('undo').focus(); }
  if (d.ed) { const r = cur().runs[d.ed]; edit = d.ed; $('ldate').value = r.date; $('lkm').value = r.km; setHms('l', r.sec); $('lhr').value = r.hr || ''; $('f' + (r.feel || 2)).checked = true; $('lnote').value = r.note || ''; $('lcad').value = r.cad || ''; $('lmax').value = r.max || ''; $('lelev').value = r.elev || ''; $('lwx').value = r.wx || ''; $('lsurf').value = r.surf || ''; $('lpain').value = r.pain || ''; $('lsp').value = splits(r).map(clock).join(' '); $('more').open = extra(r).length > 0; $('lsave').textContent = 'บันทึกการแก้ไข'; $('lcancel').hidden = false; $('lkm').focus(); }
});
function tab() {
  let h = location.hash.slice(1); const all = ['today', 'plan', 'log', 'stats', 'coach', 'setup']; if (!all.includes(h)) h = 'today';
  all.forEach(i => $(i).hidden = i !== h); document.querySelectorAll('#nav a').forEach(a => a.hash === '#' + h ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')); const nv = $('nav'), on = nv.querySelector('[aria-current]'); nv.scrollLeft = on.offsetLeft - nv.offsetLeft - 60; scrollTo(0, 0); drawTrack(); charts();
}
addEventListener('hashchange', tab);
let day = today(); document.addEventListener('visibilitychange', () => { if (!document.hidden && today() !== day) { if ($('ldate').value === day) $('ldate').value = today(); day = today(); render(); } });
where(); resetLog(); fillSetup(); render(); tab();
const ro = new ResizeObserver(() => { drawTrack(); charts(); }); ro.observe(document.body);
// เข้าสู่ระบบ: ถ้าเครื่องนี้มีข้อมูลเดิมและมีข้อมูลร่วมอยู่แล้ว ให้เลือกก่อน เพื่อไม่ให้ผลวิ่งไปรวมผิดคน
const login = () => window.Cloud.login().catch(() => { status = 'nologin'; where(); location.hash = 'setup'; });
$('login').onclick = $('login2').onclick = login;
$('logout').onclick = () => window.Cloud.logout();
function cloudReady() {
  where(); if (!window.Cloud) return;
  window.Cloud.watch(async who => {
    stop(''); account = who; where(); if (!who) return; const me = who;
    let joined = false; try { joined = !!localStorage.getItem(joinKey()); } catch { }
    if (joined || !st.u.some(used)) return join();
    status = 'wait'; let docs; try { docs = await window.Cloud.read(); } catch (e) { if (account === me) stop(e?.code === 'permission-denied' ? 'denied' : 'lost'); return; }
    if (account !== me) return; if (!docs.length) return join();
    status = 'ask'; where(); $('asklist').textContent = st.u.filter(used).map(x => `${x.s.name}: ผลวิ่ง ${runs(x).length} ครั้ง`).join(' • '); $('ask').hidden = false;
    $('askmerge').onclick = join;
    $('askdrop').onclick = () => { try { localStorage.setItem(KEY + '-old', JSON.stringify(st)); } catch { return; } st = { who: st.who, u: [blank(0), blank(1)] }; local(); resetLog(); render(); fillSetup(); join(); };
  });
}
addEventListener('cloud-ready', cloudReady);
}
