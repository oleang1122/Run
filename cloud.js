// ชั้นเชื่อม Firebase: ที่เหลือของเว็บเรียกผ่าน window.Cloud เท่านั้น
const V = 'https://www.gstatic.com/firebasejs/13.4.0/';
const c = window.FIREBASE_CONFIG || {};
try {
  if (!c.apiKey || !c.projectId) throw 0;
  const [A, U, F] = await Promise.all(['app', 'auth', 'firestore'].map(n => import(`${V}firebase-${n}.js`)));
  const app = A.initializeApp(c), auth = U.getAuth(app), db = F.getFirestore(app);
  const doc = p => F.doc(db, p), col = p => F.collection(db, p), google = () => { const g = new U.GoogleAuthProvider(); g.setCustomParameters?.({ prompt: 'select_account' }); return g; };
  window.Cloud = {
    watch: f => U.onAuthStateChanged(auth, f),
    login: () => U.signInWithPopup(auth, google()),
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
