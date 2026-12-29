// เชื่อม Firebase: เข้าสู่ระบบด้วย Google และเก็บข้อมูลร่วมใน Firestore
const V = 'https://www.gstatic.com/firebasejs/13.4.0/';
const c = window.FIREBASE_CONFIG || {};
if (c.apiKey && c.projectId) {
  try {
    const [A, U, F] = await Promise.all(['app', 'auth', 'firestore'].map(n => import(`${V}firebase-${n}.js`)));
    const app = A.initializeApp(c), auth = U.getAuth(app), col = F.collection(F.getFirestore(app), 'shared');
    window.Cloud = {
      watch: f => U.onAuthStateChanged(auth, f),
      login: () => U.signInWithPopup(auth, new U.GoogleAuthProvider()),
      logout: () => U.signOut(auth),
      read: async () => (await F.getDocsFromServer(col)).docs,
      set: (id, data) => F.setDoc(F.doc(col, id), data),
      listen: (f, e) => F.onSnapshot(col, { includeMetadataChanges: true }, f, e)
    };
  } catch { window.Cloud = null; }
}
window.dispatchEvent(new Event('cloud-ready'));
