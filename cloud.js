// ชั้นเชื่อม Firebase: ที่เหลือของเว็บเรียกผ่าน window.Cloud เท่านั้น
const V = 'https://www.gstatic.com/firebasejs/13.5.1/';
const c = window.FIREBASE_CONFIG || {}, CID = window.GOOGLE_CLIENT_ID || '', HOME = location.origin + location.pathname.replace(/index\.html$/, '');
// ล็อกอินแบบไม่ใช้หน้าต่างเด้ง: ไปหน้า Google ในแท็บเดิม แล้ว Google ส่งโทเคนกลับมาหลังเครื่องหมาย #
const rand = () => Array.from(crypto.getRandomValues(new Uint8Array(24)), b => b.toString(16).padStart(2, '0')).join('');
function goGoogle() {
  const s = { state: rand(), nonce: rand() }; sessionStorage.setItem('run2-login', JSON.stringify(s));
  location.assign('https://accounts.google.com/o/oauth2/v2/auth?' + new URLSearchParams({ client_id: CID, redirect_uri: HOME, response_type: 'id_token', scope: 'openid email profile', prompt: 'select_account', ...s }));
}
function backFromGoogle() {
  const q = new URLSearchParams(location.hash.slice(1)); if (!q.has('state') || !(q.has('id_token') || q.has('error'))) return null;
  history.replaceState(null, '', HOME); // ลบโทเคนออกจากที่อยู่เว็บทันที
  let s = null; try { s = JSON.parse(sessionStorage.getItem('run2-login')); sessionStorage.removeItem('run2-login'); } catch { }
  const fail = code => ({ error: { code } }); if (q.has('error')) return fail('google-' + q.get('error')); if (!s || s.state !== q.get('state')) return fail('login-expired');
  try { const p = JSON.parse(atob(q.get('id_token').split('.')[1].replace(/-/g, '+').replace(/_/g, '/')).replace(/[\x80-\uffff]/g, '?')); if (p.nonce !== s.nonce || p.aud !== CID) throw 0; } catch { return fail('login-mismatch'); }
  return { token: q.get('id_token') };
}
const back = backFromGoogle();
try {
  if (!c.apiKey || !c.projectId) throw 0;
  const [A, U, F] = await Promise.all(['app', 'auth', 'firestore'].map(n => import(`${V}firebase-${n}.js`)));
  const app = A.initializeApp(c), auth = U.getAuth(app), db = F.getFirestore(app);
  const doc = p => F.doc(db, p), col = p => F.collection(db, p), google = () => { const g = new U.GoogleAuthProvider(); g.setCustomParameters?.({ prompt: 'select_account' }); return g; };
  // iPhone และ iPad ใช้แบบไม่เด้งหน้าต่างเสมอ เครื่องอื่นใช้ได้เมื่อแบบเดิมไม่สำเร็จ
  const apple = /iPad|iPhone|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
  let loginError = back?.error || null;
  if (back?.token) try { await U.signInWithCredential(auth, U.GoogleAuthProvider.credential(back.token)); } catch (e) { loginError = e; }
  window.Cloud = {
    canRedirect: !!CID, redirect: async () => goGoogle(), takeError: () => { const e = loginError; loginError = null; return e; },
    // ล็อกอินไม่เกิน 4 นาทีถือว่าเพิ่งยืนยันตัวตน
    fresh: () => Date.now() - Date.parse(auth.currentUser?.metadata?.lastSignInTime || 0) < 240000, noPopup: !!CID && apple,
    watch: f => U.onAuthStateChanged(auth, f),
    login: async () => CID && apple ? goGoogle() : U.signInWithPopup(auth, google()),
    logout: () => U.signOut(auth),
    reauth: () => U.reauthenticateWithPopup(auth.currentUser, google()),
    deleteUser: () => U.deleteUser(auth.currentUser),
    get: async p => { const s = await F.getDocFromServer(doc(p)); return s.exists() ? s.data() : null; },
    list: async p => (await F.getDocsFromServer(col(p))).docs.map(d => ({ id: d.id, ...d.data() })),
    set: (p, data) => F.setDoc(doc(p), data),
    del: p => F.deleteDoc(doc(p)),
    listen: (p, f, e) => F.onSnapshot(doc(p), { includeMetadataChanges: true }, s => f(s.exists() ? s.data() : null, s.metadata.fromCache), e),
    listenList: (p, f, e) => F.onSnapshot(col(p), s => f(s.docs.map(d => ({ id: d.id, ...d.data() }))), e)
  };
} catch { window.Cloud = null; }
window.dispatchEvent(new Event('cloud-ready'));
