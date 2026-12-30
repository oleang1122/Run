// บัญชี การซิงก์ กลุ่ม และหน้าผู้ดูแล สิทธิ์จริงบังคับที่ firestore.rules หน้านี้แค่แสดงผล
{
const A = window.App, $ = i => document.getElementById(i), esc = A.esc, POLICY = 1, MAX = 50;
const denied = e => e?.code === 'permission-denied';
let who = null, sess = 0, offs = [], status = 'wait', consent = 0;
const alive = s => s === sess;
const flag = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch { } return null; };
const btn = (t, d, c = '') => `<button class="${c}" ${Object.entries(d).map(([k, v]) => `data-${k}="${esc(v)}"`).join(' ')}>${esc(t)}</button>`;

// ---------- ประตูก่อนเข้าใช้ ----------
function gate(html, on = {}) {
  $('gate').innerHTML = html; $('gate').hidden = false; $('shell').hidden = $('bar').hidden = $('who').hidden = true;
  for (const id in on) $(id).onclick = on[id];
}
const outBtn = '<button id="gout">ออกจากระบบ</button>';
// บอกสาเหตุจริงพร้อมรหัส เพื่อให้แก้ได้ตรงจุด
function loginError(e) {
  const c = String(e?.code || '').replace('auth/', '');
  return ({
    'popup-blocked': 'เบราว์เซอร์บล็อกหน้าต่างล็อกอิน กดปุ่มอีกครั้ง ถ้ายังไม่ได้ ให้ปิดตัวบล็อกป๊อปอัปในการตั้งค่าเบราว์เซอร์',
    'popup-closed-by-user': 'หน้าต่างล็อกอินปิดก่อนเสร็จ กดใหม่แล้วเลือกบัญชีจนหน้าต่างปิดเอง',
    'cancelled-popup-request': 'มีหน้าต่างล็อกอินเปิดอยู่แล้ว ปิดแล้วลองใหม่',
    'unauthorized-domain': 'ยังไม่ได้เพิ่มเว็บนี้ใน Authorized domains ของ Firebase แจ้งผู้ดูแล',
    'network-request-failed': 'เชื่อมต่อ Google ไม่ได้ ตรวจอินเทอร์เน็ตหรือปิดตัวบล็อกโฆษณา แล้วลองใหม่',
    'web-storage-unsupported': 'เบราว์เซอร์ปิดการเก็บข้อมูลของเว็บ เปิดคุกกี้หรือออกจากโหมดส่วนตัวแล้วลองใหม่',
    'google-access_denied': 'ยกเลิกการล็อกอิน กดใหม่เมื่อพร้อม',
    'login-expired': 'การล็อกอินหมดอายุ กดใหม่อีกครั้ง',
    'login-mismatch': 'ข้อมูลที่ Google ส่งกลับไม่ตรงกับคำขอ กดใหม่อีกครั้ง',
    'user-disabled': 'บัญชีนี้ถูกปิดใช้งาน ติดต่อผู้ดูแล'
  }[c] || 'เข้าสู่ระบบไม่สำเร็จ ลองอีกครั้ง') + ` (รหัส: ${c || e?.name || 'unknown'}${!c && e?.message ? ' ' + String(e.message).slice(0, 120) : ''})`;
}
function gateOut(msg = '') {
  gate(`<h2>วางแผนซ้อมวิ่ง และดูความก้าวหน้าไปด้วยกัน</h2><p>ตั้งเป้าหมาย รับตารางซ้อมรายสัปดาห์ บันทึกผล แล้วสร้างกลุ่มไว้ดูของกันและกัน ข้อมูลของแต่ละคนแยกกัน คนอื่นเห็นเฉพาะเมื่ออยู่กลุ่มเดียวกัน</p>
<div class="row"><button class="go" id="gin">เข้าสู่ระบบด้วย Google</button>${msg && Cloud.canRedirect && !Cloud.noPopup ? '<button id="gin2">เข้าแบบไม่ใช้หน้าต่างเด้ง</button>' : ''}</div><p class="mute sm">ถ้าเปิดจากใน LINE ให้เปิดลิงก์ใน Safari หรือ Chrome</p><p class="err" role="alert">${esc(msg)}</p>`,
    { gin: () => {
      $('gin').disabled = true;
      Cloud.login().catch(e => { if (!who) gateOut(loginError(e)); }); // ถ้าล็อกอินสำเร็จไปแล้ว ไม่แสดงข้อผิดพลาดที่ตามมาทีหลัง
    } });
  if ($('gin2')) $('gin2').onclick = () => Cloud.redirect().catch(e => gateOut(loginError(e)));
}
const consentHtml = `<label class="chk"><input type="checkbox" id="gc"><span>ฉันอ่าน <a href="privacy.html" target="_blank">นโยบายความเป็นส่วนตัว</a> แล้ว และยินยอมให้เก็บข้อมูลการวิ่งและข้อมูลสุขภาพที่ฉันกรอก เช่น อายุ ชีพจร และอาการเจ็บ เพื่อจัดแผนและวิเคราะห์ผล ถ้าอายุต่ำกว่า 20 ปี ผู้ปกครองรับทราบและยินยอมแล้ว</span></label><p class="err" id="gerr" role="alert"></p>`;
function needConsent() { if ($('gc').checked) return true; $('gerr').textContent = 'ติ๊กยินยอมก่อนจึงจะใช้งานได้'; return false; }

async function check(s) {
  const id = who.uid, okKey = 'run2-ok-' + id;
  gate('<p>กำลังตรวจสิทธิ์…</p>');
  try {
    A.admin = await Cloud.get('admin/me').then(() => true, e => { if (denied(e)) return false; throw e; });
    const acc = A.admin ? { name: who.displayName } : await Cloud.get('access/' + id); if (!alive(s)) return;
    if (acc) { flag(okKey, '1'); return enter(s, acc); }
    flag(okKey, null); const req = await Cloud.get('signups/' + id); if (!alive(s)) return;
    req ? gatePending(s) : gateJoin(s);
  } catch (e) {
    if (!alive(s)) return;
    if (!denied(e) && flag(okKey)) return enter(s, null);
    gate(`<h2>ยังเชื่อมต่อไม่ได้</h2><p>${denied(e) ? 'ฐานข้อมูลปฏิเสธการเข้าใช้ ผู้ดูแลอาจยังไม่ได้อัปเดตกฎ' : 'ตรวจอินเทอร์เน็ตแล้วลองใหม่'}</p><div class="row"><button class="go" id="gre">ลองใหม่</button>${outBtn}</div>`, { gre: () => check(s), gout: logout });
  }
}
function gateJoin(s) {
  gate(`<h2>ขอใช้งาน</h2><p>ช่วงนี้เปิดเฉพาะคนที่ผู้ดูแลอนุญาต ผู้ดูแลจะเห็นชื่อและอีเมล ${esc(who.email)}</p><div><label for="gn">ชื่อที่แสดง</label><input id="gn" maxlength="16" value="${esc((who.displayName || '').split(' ')[0].slice(0, 16))}"></div>${consentHtml}<div class="row"><button class="go" id="gask">ส่งคำขอ</button>${outBtn}</div>`,
    { gout: logout, gask: async () => {
      if (!needConsent()) return; const name = $('gn').value.trim(); if (!name) { $('gerr').textContent = 'ใส่ชื่อที่แสดง'; return; }
      $('gask').disabled = true; try { await Cloud.set('signups/' + who.uid, { email: who.email, name, at: Date.now(), consent: POLICY }); if (alive(s)) gatePending(s); } catch { $('gask').disabled = false; $('gerr').textContent = 'ส่งคำขอไม่สำเร็จ ลองใหม่'; }
    } });
}
function gatePending(s) {
  gate(`<h2>ส่งคำขอแล้ว รอผู้ดูแลอนุญาต</h2><p>คุณเข้าด้วย ${esc(who.email)}</p><div class="row"><button class="go" id="gre">ตรวจอีกครั้ง</button><button id="gcan">ยกเลิกคำขอ</button>${outBtn}</div>`,
    { gre: () => check(s), gout: logout, gcan: async () => { try { await Cloud.del('signups/' + who.uid); } catch { } check(s); } });
}

// ---------- ข้อมูลส่วนตัว ----------
const parse = d => { try { const y = JSON.parse(d.json); return { ...y, runs: y.runs || {} }; } catch { return null; } };
async function enter(s, acc) {
  const id = who.uid; A.open(id, (acc?.name || who.displayName || 'ฉัน').split(' ')[0].slice(0, 16) || 'ฉัน'); status = 'wait'; seen = null;
  if (acc) {
    let d; try { d = await Cloud.get('users/' + id); } catch { d = undefined; } if (!alive(s)) return;
    if (d !== undefined) {
      consent = d?.consent || acc.consent || 0; const y = d && parse(d); if (y) { A.receive(y); seen = A.canon(y); }
      if (!consent) return gate(`<h2>ก่อนเริ่มใช้งาน</h2>${consentHtml}<div class="row"><button class="go" id="gyes">ยินยอมและเริ่มใช้</button>${outBtn}</div>`, { gout: logout, gyes: () => { if (needConsent()) { consent = POLICY; claim(s, d); } } });
      return claim(s, d);
    }
  }
  consent = consent || POLICY; open(s);
}
// ย้ายข้อมูลจากรุ่นที่ใช้ร่วมกันสองคน
async function claim(s, d) {
  if (d || A.used(A.me())) return open(s);
  const mine = [null, null], here = A.old(); let cloudOld = false;
  try { for (const i of [0, 1]) { const o = await Cloud.get('shared/p' + i); cloudOld = true; if (o) mine[i] = parse(o); } } catch { } if (!alive(s)) return;
  const L = [0, 1].map(i => { const a = A.valid(here[i]) ? { ...here[i], runs: here[i].runs || {} } : null, b = A.valid(mine[i]) ? mine[i] : null; return a && b ? A.mergeU(b, a) : b || a; }).map((y, i) => y && { ...y, s: { ...y.s, color: i } });
  if (!L.some(y => y && (y.at || Object.keys(y.runs).length))) return open(s);
  gate(`<h2>ข้อมูลเดิมอันไหนเป็นของคุณ</h2><p>เลือกแล้วข้อมูลจะย้ายเข้าบัญชีนี้ ต่อไปคนอื่นจะเห็นเฉพาะเมื่ออยู่กลุ่มเดียวกัน</p><div class="row">${L.map((y, i) => y ? `<button class="go" id="gk${i}">${esc(y.s.name)} (ผลวิ่ง ${A.runs(y).length} ครั้ง)</button>` : '').join('')}<button id="gnone">ไม่ใช่ทั้งสอง เริ่มใหม่</button></div>`,
    { ...Object.fromEntries(L.map((y, i) => y && ['gk' + i, () => { A.receive({ ...y, at: Math.max(1, y.at || 0) }); if (cloudOld) A.forgetOld(); open(s); }]).filter(Boolean)), gnone: () => open(s) });
}
function open(s) {
  $('gate').innerHTML = ''; $('gate').hidden = true; $('shell').hidden = $('bar').hidden = $('who').hidden = false; $('utab').hidden = !A.admin;
  A.render(); A.tab(); where(); fillShare();
  offs.push(Cloud.listen('users/' + who.uid, (d, cached) => {
    if (!alive(s)) return; const y = d && parse(d); if (y) { seen = A.canon(y); A.receive(y); }
    if (!cached) { if (!busy) status = 'ok'; push(); } where();
  }, e => { if (!alive(s)) return; status = denied(e) ? 'denied' : 'lost'; where(); }));
  push(); loadGroups().then(pushShares); if (A.admin) loadUsers();
}

let seen = null, busy = false, again = false;
const dirty = () => A.used(A.me()) && seen !== A.canon(A.me());
async function push() {
  if (!who || !dirty()) return; if (busy) { again = true; return; }
  busy = true; status = 'send'; const s = sess, x = A.me(), c = A.canon(x);
  for (let k = 0; k < 2; k++) {
    seen = c; // ตั้งก่อนส่ง เพื่อไม่ทับค่าที่ใหม่กว่าซึ่งเข้ามาระหว่างรอ
    try { await Cloud.set('users/' + who.uid, { json: JSON.stringify(x), at: Date.now(), consent: consent || POLICY }); if (alive(s)) status = 'ok'; break; }
    catch (e) { if (!alive(s)) break; seen = null; status = denied(e) ? 'denied' : 'fail'; if (e?.code !== 'unavailable') break; await new Promise(r => setTimeout(r, 1500 + Math.random() * 1500)); }
  }
  busy = false; if (alive(s)) { where(); if (again) { again = false; push(); } } else again = false;
}
let st; A.onStore = () => { push(); where(); clearTimeout(st); st = setTimeout(pushShares, 1200); if (G.open) drawGroup(); };
function where() {
  if (!who) return; $('where').textContent = `เข้าสู่ระบบด้วย ${who.email} ` + {
    wait: 'กำลังเชื่อมข้อมูล', send: 'กำลังส่งขึ้นระบบ บันทึกในเครื่องนี้แล้ว', ok: 'ข้อมูลเก็บในบัญชีนี้แล้ว เปิดจากเครื่องไหนก็เห็นเหมือนกัน', fail: 'บันทึกในเครื่องนี้แล้ว แต่ยังส่งขึ้นระบบไม่ได้ จะลองใหม่เมื่อบันทึกครั้งถัดไป',
    denied: 'บัญชีนี้ไม่มีสิทธิ์บันทึกขึ้นระบบแล้ว ติดต่อผู้ดูแล', lost: 'ขาดการเชื่อมต่อ โหลดหน้าใหม่เพื่อเชื่อมอีกครั้ง' }[status] + (A.saved() ? '' : ' เบราว์เซอร์นี้เก็บสำเนาไม่ได้');
}
async function logout() {
  if (who && $('gate').hidden && (busy || dirty()) && !confirm('มีข้อมูลที่ยังไม่ได้ส่งขึ้นระบบ ถ้าออกตอนนี้ข้อมูลส่วนนั้นจะหาย ออกเลยไหม')) return;
  if (who) A.close(true); try { await Cloud.logout(); } catch { alert('ออกจากระบบไม่สำเร็จ ปิดแท็บอื่นของเว็บนี้แล้วลองอีกครั้ง'); location.reload(); }
}
$('logout').onclick = logout;

// ---------- กลุ่ม ----------
const G = { list: [], open: null, shares: [], members: [], reqs: [], off: null, sent: {} };
const ABC = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
const rnd = n => Array.from(crypto.getRandomValues(new Uint8Array(n)), b => ABC[b % 32]).join('');
const say = t => { $('gmsg').textContent = t; };
const nice = c => c.slice(0, 4) + '-' + c.slice(4);
const cleanName = () => A.me().s.name.slice(0, 40) || 'ฉัน';

async function loadGroups() {
  const s = sess, id = who.uid; let L;
  try {
    L = await Promise.all((await Cloud.list(`users/${id}/groups`)).map(async l => {
      const g = { gid: l.id, name: l.name, role: 'gone' };
      if (await Cloud.get(`groups/${l.id}/members/${id}`)) { const d = await Cloud.get('groups/' + l.id).catch(() => null); if (d) Object.assign(g, { name: d.name, code: d.code, role: d.owner === id ? 'owner' : 'member' }); }
      else if (await Cloud.get(`groups/${l.id}/requests/${id}`)) g.role = 'pending';
      if (g.role === 'owner') g.wait = (await Cloud.list(`groups/${l.id}/requests`)).length;
      return g;
    }));
  } catch { if (alive(s)) say('โหลดกลุ่มไม่สำเร็จ ลองเปิดหน้านี้ใหม่'); return; }
  if (!alive(s)) return; G.list = L.sort((a, b) => a.name.localeCompare(b.name, 'th')); drawList();
}
function drawList() {
  const n = G.list.reduce((a, g) => a + (g.wait || 0), 0); $('gb').hidden = !n; $('gb').textContent = n;
  $('glist').innerHTML = G.list.length ? G.list.map(g => `<div class="gi"><div><b>${esc(g.name)}</b><br><span class="mute sm">${{ owner: 'เจ้าของกลุ่ม', member: 'สมาชิก', pending: 'รอเจ้าของกลุ่มอนุมัติ', gone: 'กลุ่มถูกลบ คำขอไม่ผ่าน หรือคุณไม่ได้อยู่แล้ว' }[g.role]}${g.wait ? ` มีคำขอใหม่ ${g.wait} คน` : ''}</span></div>${g.role === 'owner' || g.role === 'member' ? btn('เปิดกลุ่ม', { g: 'open', id: g.gid }, 'go') : btn(g.role === 'pending' ? 'ยกเลิกคำขอ' : 'เอาออกจากรายการ', { g: 'drop', id: g.gid })}</div>`).join('') : '<p class="mute">ยังไม่มีกลุ่ม สร้างกลุ่มใหม่ หรือขอเข้าด้วยรหัสจากเพื่อน</p>';
}
$('gnew').onsubmit = async e => {
  e.preventDefault(); const name = $('gname').value.trim(), id = who.uid, gid = rnd(20), code = rnd(8), b = e.submitter; if (!name) return say('ใส่ชื่อกลุ่มก่อน');
  if (b) b.disabled = true; say('กำลังสร้าง…');
  try {
    await Cloud.set('groups/' + gid, { name, owner: id, code, at: Date.now() }); await Cloud.set(`groups/${gid}/members/${id}`, { name: cleanName(), at: Date.now() });
    await Cloud.set(`users/${id}/groups/${gid}`, { name, at: Date.now() }); await Cloud.set('codes/' + code, { gid, name });
    $('gname').value = ''; say(''); await loadGroups(); pushShares(); openGroup(gid);
  } catch { say('สร้างกลุ่มไม่สำเร็จ ลองใหม่'); }
  if (b) b.disabled = false;
};
$('gjoin').onsubmit = async e => {
  e.preventDefault(); const code = $('gcode').value.toUpperCase().replace(/[^A-Z0-9]/g, ''), id = who.uid, b = e.submitter; if (code.length !== 8) return say('รหัสเชิญมี 8 ตัว');
  if (b) b.disabled = true; say('กำลังส่งคำขอ…');
  try {
    const c = await Cloud.get('codes/' + code);
    if (!c) say('ไม่พบรหัสนี้ ตรวจกับเจ้าของกลุ่มอีกครั้ง');
    else if (G.list.some(g => g.gid === c.gid && g.role !== 'gone')) say('คุณอยู่ในกลุ่มนี้หรือส่งคำขอไว้แล้ว');
    else { await Cloud.set(`groups/${c.gid}/requests/${id}`, { name: cleanName(), code, at: Date.now() }); await Cloud.set(`users/${id}/groups/${c.gid}`, { name: c.name, at: Date.now() }); $('gcode').value = ''; await loadGroups(); say(`ส่งคำขอเข้ากลุ่ม ${c.name} แล้ว รอเจ้าของกลุ่มอนุมัติ`); }
  } catch { say('ส่งคำขอไม่สำเร็จ ลองใหม่'); }
  if (b) b.disabled = false;
};

// สำเนาที่กลุ่มเห็น สร้างจากรายการที่อนุญาตเท่านั้น ไม่ใช่คัดลอกทั้งก้อนแล้วลบออก
const X = { hr: 'xhr', age: 'xage', pain: 'xpain', health: 'xhealth', note: 'xnote' };
const prefs = () => A.me().share || {};
function fillShare() { for (const k in X) $(X[k]).checked = !!prefs()[k]; }
$('gshare').onchange = () => { A.setShare(Object.fromEntries(Object.keys(X).map(k => [k, $(X[k]).checked]))); };
function shareCopy() {
  const u = A.me(), p = prefs(), s = { name: u.s.name, dist: u.s.dist, goal: u.s.goal, race: u.s.race, color: u.s.color || 0 };
  if (p.age) s.age = u.s.age; if (p.health) { s.hurt = !!u.s.hurt; s.heart = !!u.s.heart; }
  const over = {}; for (const k in u.plan.over) { const o = u.plan.over[k]; over[k] = { type: o.type, km: o.km }; if (o.mv) over[k].mv = 1; if (p.note && o.text) over[k].text = o.text; }
  const keys = ['date', 'km', 'sec', 'feel', 'cad', 'elev', 'wx', 'surf', 'sp', 'at'].concat(p.hr ? ['hr', 'max'] : [], p.pain ? ['pain'] : [], p.note ? ['note'] : []);
  return JSON.stringify({ v: 1, s, plan: { p: u.plan.p, start: u.plan.start, from: u.plan.from, over }, runs: Object.fromEntries(A.runs(u).slice(0, 120).map(r => [r.id, Object.fromEntries(keys.filter(k => r[k]).map(k => [k, r[k]]))])) });
}
async function pushShares() {
  if (!who || !A.used(A.me())) return; const s = sess, id = who.uid, json = shareCopy();
  for (const g of G.list.filter(g => g.role === 'owner' || g.role === 'member')) {
    const p = `groups/${g.gid}/shares/${id}`;
    try { if (G.sent[g.gid] === undefined) G.sent[g.gid] = (await Cloud.get(p))?.json || ''; if (!alive(s)) return; if (G.sent[g.gid] !== json) { await Cloud.set(p, { json, at: Date.now() }); G.sent[g.gid] = json; } }
    catch { if (alive(s)) { delete G.sent[g.gid]; if (!$('groups').hidden) say(`ส่งข้อมูลล่าสุดให้กลุ่ม ${g.name} ไม่สำเร็จ`); } }
  }
}

function closeGroup() { if (G.off) G.off(); Object.assign(G, { open: null, off: null, shares: [], members: [], reqs: [] }); $('gview').hidden = true; $('ghome').hidden = false; }
async function openGroup(gid) {
  closeGroup(); const g = G.list.find(x => x.gid === gid); if (!g) return; const s = sess; G.open = g; $('ghome').hidden = true; $('gview').hidden = false; $('gview').innerHTML = '<p>กำลังเปิดกลุ่ม…</p>'; scrollTo(0, 0);
  try {
    const [m, r] = await Promise.all([Cloud.list(`groups/${gid}/members`), g.role === 'owner' ? Cloud.list(`groups/${gid}/requests`) : []]); if (!alive(s) || G.open !== g) return;
    G.members = m; G.reqs = r; g.wait = r.length;
    G.off = Cloud.listenList(`groups/${gid}/shares`, L => { if (alive(s) && G.open === g) { G.shares = L; drawGroup(); } }, () => { if (alive(s) && G.open === g) { closeGroup(); loadGroups(); say('เปิดกลุ่มนี้ไม่ได้แล้ว'); } });
    drawList(); drawGroup();
  } catch { if (alive(s)) { closeGroup(); await loadGroups(); say('เปิดกลุ่มนี้ไม่ได้ อาจถูกลบหรือคุณไม่ได้อยู่แล้ว'); } }
}
// ข้อมูลจากคนอื่นไม่น่าเชื่อถือ ตรวจรูปแบบก่อนแสดง
function readShare(d) {
  const y = parse(d); if (!A.valid(y) || !(y.s.goal > 0) || !A.okDate(y.plan.from || '')) return null;
  y.runs = Object.fromEntries(Object.entries(y.runs).filter(([, r]) => A.validRun(r) && r.km > 0 && r.sec > 0).map(([k, r]) => [k, { ...r, km: +r.km, sec: +r.sec }]));
  y.plan.over = Object.fromEntries(Object.entries(y.plan.over || {}).filter(([k, o]) => A.okDate(k) && A.TN[o?.type]).map(([k, o]) => [k, { ...o, km: +o.km || 0 }])); return y;
}
const openCards = new Set();
function card(m) {
  const id = who.uid, d = G.shares.find(x => x.id === m.id), y = d && readShare(d), kick = G.open.role === 'owner' && m.id !== id ? btn('เอาออกจากกลุ่ม', { g: 'kick', id: m.id }) : '';
  if (!y) return `<div class="card"><h3>${esc(m.name)}</h3><p class="mute">ยังไม่มีข้อมูลให้ดู จะขึ้นเมื่อเขาตั้งเป้าหมายและเปิดเว็บหลังเข้ากลุ่ม</p><div class="row">${kick}</div></div>`;
  const t = A.today(), S = A.sessions(y), R = A.runs(y), k0 = A.mon(t), wk = Array.from({ length: 7 }, (_, i) => A.add(k0, i)), sum = a => a.reduce((x, n) => x + n, 0), left = A.diff(t, y.s.race);
  const real = sum(R.filter(r => r.date >= k0 && r.date <= t).map(r => r.km)), plan = sum(wk.map(k => S[k]?.km || 0)), x = t >= y.plan.from && S[t], done = R.some(r => r.date === t);
  const more = [y.s.age ? `อายุ ${+y.s.age}` : '', y.s.hurt ? 'มีอาการบาดเจ็บหรือเพิ่งหาย' : '', y.s.heart ? 'มีโรคหรืออาการที่ต้องระวังตอนออกแรง' : ''].filter(Boolean).join(' • ');
  const days = wk.concat(Array.from({ length: 21 }, (_, i) => A.add(k0, 7 + i))).filter(k => S[k] && k <= y.s.race);
  return `<div class="card"><h3>${esc(y.s.name)}${m.id === id ? ' (ฉัน)' : ''}</h3><p>${esc(A.DN[y.s.dist])} ใน ${A.clock(y.s.goal)} วันที่ ${A.th(y.s.race)}${left > 0 ? ` อีก ${left} วัน` : ''}</p>${more ? `<p class="sm">${esc(more)}</p>` : ''}
<div class="kv"><div>สัปดาห์นี้<b>${A.f1(real)} / ${A.f1(plan)} กม.</b></div><div>วันนี้<b>${done ? 'วิ่งแล้ว ✓' : x ? esc(A.TN[x.type]) : 'พัก'}</b></div><div>วิ่งล่าสุด<b>${R[0] ? A.f1(R[0].km) + ' กม.' : '–'}</b>${R[0] ? A.th(R[0].date) : ''}</div></div>
<details data-c="p${esc(m.id)}"${openCards.has('p' + m.id) ? ' open' : ''}><summary>แผน 4 สัปดาห์</summary><ul>${days.map(k => `<li>${A.WD[A.dow(k)]} ${A.th(k)} <b>${esc(A.TN[S[k].type])}${S[k].km ? ' ' + A.f1(S[k].km) + ' กม.' : ''}</b> <span class="mute">${esc(A.detail(S[k], y))}</span></li>`).join('')}</ul></details>
<details data-c="r${esc(m.id)}"${openCards.has('r' + m.id) ? ' open' : ''}><summary>ผลวิ่ง ${R.length} ครั้ง</summary><ul>${R.slice(0, 30).map(r => `<li>${A.th(r.date)} <b>${Math.round(r.km * 100) / 100} กม. ใน ${A.clock(r.sec)}</b> เพซ ${A.clock(r.sec / r.km)}${+r.hr ? ' ชีพจร ' + (+r.hr) : ''} ${A.FEEL[r.feel] || ''} ${esc(r.note || '')} <span class="mute">${esc(A.extra(r).join(' • '))}</span></li>`).join('')}</ul></details><div class="row">${kick}</div></div>`;
}
function drawGroup() {
  const g = G.open; if (!g) return; const me = who.uid, ms = [...G.members].sort((a, b) => (b.id === me) - (a.id === me) || a.at - b.at);
  $('gview').innerHTML = `<div style="display:grid;gap:18px"><div class="row">${btn('← กลุ่มทั้งหมด', { g: 'back' })}</div><h2>${esc(g.name)}</h2><p class="mute">สมาชิก ${ms.length} คน ดูของกันได้อย่างเดียว แก้ไขแทนกันไม่ได้</p>
<div class="row"><span class="gc">${esc(nice(g.code || ''))}</span>${btn('คัดลอกรหัสเชิญ', { g: 'copy' })}${g.role === 'owner' ? btn('เปลี่ยนรหัส', { g: 'code' }) : ''}<span id="gvm" role="status"></span></div>
${G.reqs.length ? `<div class="warn"><h3>ขอเข้ากลุ่ม</h3>${G.reqs.map(r => `<div class="gi"><b>${esc(r.name)}</b><div class="row">${btn('อนุมัติ', { g: 'yes', id: r.id }, 'go')}${btn('ไม่รับ', { g: 'no', id: r.id })}</div></div>`).join('')}</div>` : ''}
<div class="gl">${ms.map(card).join('')}</div><div class="row">${g.role === 'owner' ? btn('ลบกลุ่มนี้', { g: 'del' }) : btn('ออกจากกลุ่ม', { g: 'leave' })}</div></div>`;
}
document.addEventListener('toggle', e => { const k = e.target.dataset?.c; if (k) e.target.open ? openCards.add(k) : openCards.delete(k); }, true);

const leave = async gid => { const id = who.uid; await Cloud.del(`groups/${gid}/shares/${id}`); await Cloud.del(`groups/${gid}/requests/${id}`); await Cloud.del(`groups/${gid}/members/${id}`); await Cloud.del(`users/${id}/groups/${gid}`); delete G.sent[gid]; };
async function removeGroup(g) {
  const id = who.uid, p = 'groups/' + g.gid; await Cloud.del('codes/' + g.code).catch(e => { if (!denied(e)) throw e; });
  for (const c of ['requests', 'shares', 'members']) for (const d of await Cloud.list(`${p}/${c}`)) if (c !== 'members' || d.id !== id) await Cloud.del(`${p}/${c}/${d.id}`);
  await Cloud.del(`${p}/members/${id}`); await Cloud.del(p); await Cloud.del(`users/${id}/groups/${g.gid}`); delete G.sent[g.gid];
}
const acts = {
  open: id => openGroup(id), back: () => { closeGroup(); return loadGroups(); },
  drop: async id => { await leave(id); await loadGroups(); },
  copy: () => navigator.clipboard.writeText(`เข้ากลุ่ม ${G.open.name} ในแผนซ้อมวิ่งด้วยรหัส ${nice(G.open.code)} ที่ ${location.origin + location.pathname}`).then(() => { $('gvm').textContent = 'คัดลอกแล้ว'; }, () => { $('gvm').textContent = 'คัดลอกอัตโนมัติไม่ได้ เลือกรหัสแล้วคัดลอกเอง'; }),
  yes: async id => { const g = G.open, r = G.reqs.find(x => x.id === id); if (G.members.length >= MAX) { $('gvm').textContent = `กลุ่มหนึ่งมีได้ ${MAX} คน`; return; } await Cloud.set(`groups/${g.gid}/members/${id}`, { name: r.name, at: Date.now() }); await Cloud.del(`groups/${g.gid}/requests/${id}`); await openGroup(g.gid); },
  no: async id => { const g = G.open; await Cloud.del(`groups/${g.gid}/requests/${id}`); await openGroup(g.gid); },
  kick: async id => { const g = G.open, m = G.members.find(x => x.id === id); if (!confirm(`เอา ${m.name} ออกจากกลุ่มไหม`)) return; await Cloud.del(`groups/${g.gid}/members/${id}`); await Cloud.del(`groups/${g.gid}/shares/${id}`); await openGroup(g.gid); },
  code: async () => { const g = G.open, code = rnd(8), old = g.code; if (!confirm('รหัสเดิมจะใช้ไม่ได้ เปลี่ยนไหม')) return; const d = await Cloud.get('groups/' + g.gid); await Cloud.set('codes/' + code, { gid: g.gid, name: g.name }); await Cloud.set('groups/' + g.gid, { ...d, code }); await Cloud.del('codes/' + old); g.code = code; drawGroup(); },
  leave: async () => { const g = G.open; if (!confirm(`ออกจากกลุ่ม ${g.name} ไหม คนในกลุ่มจะไม่เห็นข้อมูลของคุณอีก`)) return; closeGroup(); await leave(g.gid); await loadGroups(); say('ออกจากกลุ่มแล้ว'); },
  del: async () => { const g = G.open; if (!confirm(`ลบกลุ่ม ${g.name} ไหม สมาชิกทุกคนจะออกจากกลุ่ม และย้อนกลับไม่ได้`)) return; closeGroup(); await removeGroup(g); await loadGroups(); say('ลบกลุ่มแล้ว'); },
  allow: async id => { const r = U.wait.find(x => x.id === id); await Cloud.set('access/' + id, { email: r.email, name: r.name, at: Date.now(), consent: r.consent || 0 }); await Cloud.del('signups/' + id); await loadUsers(); },
  refuse: async id => { await Cloud.del('signups/' + id); await loadUsers(); },
  revoke: async id => { const r = U.ok.find(x => x.id === id); if (!confirm(`ยกเลิกสิทธิ์ของ ${r.name} ไหม`)) return; await Cloud.del('access/' + id); await loadUsers(); }
};
document.addEventListener('click', async e => {
  const b = e.target.closest('[data-g]'); if (!b || b.disabled) return; b.disabled = true;
  try { await acts[b.dataset.g](b.dataset.id); } catch { const t = 'ทำรายการไม่สำเร็จ ตรวจอินเทอร์เน็ตแล้วลองใหม่'; ($('users').hidden ? $('gvm') || $('gmsg') : $('umsg')).textContent = t; }
  b.disabled = false;
});

// ---------- ผู้ดูแล ----------
const U = { wait: [], ok: [] };
async function loadUsers() {
  const s = sess; const S = window.SITE || {}; $('usite').hidden = !!(S.owner && S.contact);
  try { const [w, o] = await Promise.all([Cloud.list('signups'), Cloud.list('access')]); if (!alive(s)) return; U.wait = w; U.ok = o; $('umsg').textContent = ''; } catch { if (alive(s)) $('umsg').textContent = 'โหลดรายชื่อไม่สำเร็จ'; return; }
  const row = (r, x) => `<div class="gi"><div><b>${esc(r.name)}</b><br><span class="mute sm">${esc(r.email)}</span></div><div class="row">${x}</div></div>`;
  $('ub').hidden = !U.wait.length; $('ub').textContent = U.wait.length;
  $('uwait').innerHTML = U.wait.map(r => row(r, btn('อนุญาต', { g: 'allow', id: r.id }, 'go') + btn('ไม่อนุญาต', { g: 'refuse', id: r.id }))).join('') || '<p class="mute">ไม่มีคำขอ</p>';
  $('uok').innerHTML = U.ok.map(r => row(r, btn('ยกเลิกสิทธิ์', { g: 'revoke', id: r.id }))).join('') || '<p class="mute">ยังไม่มีคนอื่น</p>';
}
let shown = 0;
A.onTab = h => { if (!who || $('shell').hidden) return; if (h === 'groups') { fillShare(); if (Date.now() - shown > 20000 && !G.open) { shown = Date.now(); loadGroups().then(pushShares); } } else if (G.open) closeGroup(); if (h === 'users' && A.admin) loadUsers(); };

// ---------- ลบบัญชี ----------
$('wipe').onclick = async () => {
  const w = $('wmsg'); if (!confirm('ลบเป้าหมาย แผน ผลวิ่ง กลุ่มที่คุณเป็นเจ้าของ และบัญชีนี้ทั้งหมด ย้อนกลับไม่ได้ ลบไหม')) return;
  const id = who.uid; let u;
  if (Cloud.noPopup && !Cloud.fresh()) { w.textContent = 'ยังไม่ได้ลบ เพื่อยืนยันว่าเป็นคุณ ให้ออกจากระบบ เข้าใหม่ แล้วกดลบภายใน 4 นาที'; return; }
  if (!Cloud.fresh()) w.textContent = 'ยืนยันตัวตนอีกครั้งในหน้าต่างของ Google'; try { if (!Cloud.fresh()) u = (await Cloud.reauth())?.user; } catch { w.textContent = 'ยังไม่ได้ลบ เพราะยืนยันตัวตนไม่สำเร็จ'; return; }
  if (u && u.uid !== id) { w.textContent = 'ยังไม่ได้ลบ เพราะเลือกคนละบัญชี'; return; }
  w.textContent = 'กำลังลบ อย่าปิดหน้านี้';
  try {
    offs.forEach(f => f()); offs = []; closeGroup(); clearTimeout(st); await loadGroups();
    for (const g of G.list) g.role === 'owner' ? await removeGroup(g) : await leave(g.gid);
    await Cloud.del('users/' + id); await Cloud.del('signups/' + id); await Cloud.del('access/' + id); flag('run2-ok-' + id, null); A.close(true); await Cloud.deleteUser();
  } catch { w.textContent = 'ลบได้ไม่ครบ โหลดหน้าใหม่แล้วกดลบอีกครั้ง'; }
};

function start() {
  if (!window.Cloud) return gate('<h2>เปิดระบบไม่สำเร็จ</h2><p>โหลด Firebase ไม่ได้ ตรวจอินเทอร์เน็ตหรือปิดตัวบล็อกโฆษณา แล้วโหลดหน้าใหม่</p>');
  Cloud.watch(u => {
    const s = ++sess; offs.forEach(f => f()); offs = []; closeGroup(); clearTimeout(st); Object.assign(G, { list: [], sent: {} }); Object.assign(U, { wait: [], ok: [] }); openCards.clear();
    ['glist', 'uwait', 'uok'].forEach(i => { $(i).innerHTML = ''; }); ['gmsg', 'wmsg', 'umsg'].forEach(i => { $(i).textContent = ''; }); $('gb').hidden = $('ub').hidden = true;
    if (who && who.uid !== u?.uid) A.close(false); A.admin = false; consent = 0; seen = null; shown = 0; who = u; const le = Cloud.takeError(); u ? check(s) : gateOut(le ? loginError(le) : '');
  });
}
window.Cloud === undefined ? addEventListener('cloud-ready', start, { once: true }) : start();
}
