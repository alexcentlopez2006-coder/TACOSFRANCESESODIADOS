// Guardado de datos. Con Firebase configurado se comparte entre todos; si no, modo prueba local.
import config from './firebase-config.js';
export const SLOTS = ['CENT', 'S3', 'FERGS', 'HUGO', 'ENRIQUE'];
export const shared = !!config;

let state = { status: 'loading', me: null, taken: [], tacos: [] }, emit = () => {};
const set = p => { state = { ...state, ...p }; emit(state); };
export const start = f => { emit = f; emit(state); return impl.start(); };

function local() {
  const KEY = 'tacos-odiados-v2';
  const read = () => { try { const d = JSON.parse(localStorage.getItem(KEY)); if (Array.isArray(d?.tacos)) return d; } catch { /* sin datos */ } return { me: null, tacos: [], photos: {} }; };
  const show = () => { const d = read(); set({ status: d.me ? 'ready' : 'choose', me: d.me, taken: [], tacos: d.tacos }); };
  const save = d => { localStorage.setItem(KEY, JSON.stringify(d)); show(); };
  return {
    start: async () => { show(); addEventListener('storage', show); },
    choose: async slot => save({ ...read(), me: slot }),
    addTaco: async ({ img, ...t }) => { const d = read(), id = crypto.randomUUID(); d.tacos.push({ ...t, id, slot: d.me, at: Date.now() }); d.photos[id] = img; save(d); },
    photo: async id => read().photos[id],
    logout: async () => save({ ...read(), me: null }),
  };
}

function remote() {
  let fb, auth, db, uid, stops = [];
  const cache = new Map(), stop = () => { stops.forEach(f => f()); stops = []; };
  const fail = e => { console.error(e); set({ status: 'error' }); };
  function enter(slot) {
    stop();
    stops.push(fb.onSnapshot(fb.collection(db, 'tacos'), s => set({
      status: 'ready', me: slot,
      tacos: s.docs.map(d => { const t = d.data({ serverTimestamps: 'estimate' }); return { ...t, id: d.id, at: t.at.toMillis() }; }),
    }), fail));
  }
  return {
    async start() {
      try {
        fb = await import('./vendor/firebase.js');
        const { emulator, ...cfg } = config, app = fb.initializeApp(cfg);
        auth = fb.getAuth(app);
        db = fb.initializeFirestore(app, { localCache: fb.persistentLocalCache({ tabManager: fb.persistentMultipleTabManager() }) });
        if (emulator) { fb.connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true }); fb.connectFirestoreEmulator(db, '127.0.0.1', 8080); }
        fb.onAuthStateChanged(auth, async user => {
          stop(); uid = user?.uid;
          if (!user) return set({ status: 'login', me: null, tacos: [] });
          try {
            const claim = await fb.getDoc(fb.doc(db, 'claims', user.uid));
            if (uid !== user.uid) return;
            if (claim.exists()) return enter(claim.data().slot);
            stops.push(fb.onSnapshot(fb.collection(db, 'profiles'), s => set({ status: 'choose', taken: s.docs.filter(d => !d.metadata.hasPendingWrites).map(d => d.id) }), fail));
          } catch (e) { fail(e); }
        });
      } catch (e) { fail(e); }
    },
    async login() {
      if (config.emulator) return fb.signInWithCredential(auth, fb.GoogleAuthProvider.credential(JSON.stringify({ sub: config.emulator, email: config.emulator + '@example.com', email_verified: true })));
      await fb.signInWithPopup(auth, new fb.GoogleAuthProvider());
    },
    async choose(slot, code) {
      const b = fb.writeBatch(db);
      b.set(fb.doc(db, 'claims', uid), { slot, code }); b.set(fb.doc(db, 'profiles', slot), { uid });
      await b.commit(); enter(slot);
    },
    async addTaco({ img, ...t }) {
      const ref = fb.doc(fb.collection(db, 'tacos')), b = fb.writeBatch(db);
      b.set(ref, { ...t, slot: state.me, at: fb.serverTimestamp() }); b.set(fb.doc(db, 'photos', ref.id), { img });
      await b.commit();
    },
    photo(id) {
      if (!cache.has(id)) {
        const p = fb.getDoc(fb.doc(db, 'photos', id)).then(d => d.data()?.img);
        p.catch(() => cache.delete(id)); cache.set(id, p);
      }
      return cache.get(id);
    },
    logout: () => fb.signOut(auth),
  };
}
const impl = shared ? remote() : local();
export const { login, choose, addTaco, photo, logout } = impl;
