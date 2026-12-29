// Guardado de datos. Con Firebase configurado se comparte entre todos; si no, modo prueba local.
import config from './firebase-config.js';
export const SLOTS = ['CENT', 'S3', 'FERGS', 'HUGO', 'ENRIQUE'];
export const shared = !!config;

let state = { status: 'loading', me: null, taken: [], tacos: [] }, emit = () => {};
const set = p => { state = { ...state, ...p }; emit(state); };
export const start = f => { emit = f; emit(state); return impl.start(); };

function local() {
  const KEY = 'tacos-odiados-v3';
  const read = () => { try { const d = JSON.parse(localStorage.getItem(KEY)); if (Array.isArray(d?.tacos)) return d; } catch { /* sin datos */ } return { me: null, tacos: [], photos: {} }; };
  const show = () => { const d = read(); set({ status: d.me ? 'ready' : 'choose', me: d.me, taken: Object.keys(d.pins ?? {}), tacos: d.tacos }); };
  const save = d => { localStorage.setItem(KEY, JSON.stringify(d)); show(); };
  return {
    start: async () => { show(); addEventListener('storage', show); },
    enter: async (slot, pin) => { const d = read(); if (d.pins?.[slot] !== pin) throw { code: 'auth/invalid-credential' }; save({ ...d, me: slot }); },
    join: async (slot, pin) => { const d = read(); save({ ...d, me: slot, pins: { ...d.pins, [slot]: pin } }); },
    addTaco: async ({ img, ...t }) => { const d = read(), id = crypto.randomUUID(); d.tacos.push({ ...t, id, slot: d.me, at: Date.now() }); d.photos[id] = img; save(d); },
    photo: async id => read().photos[id],
    logout: async () => save({ ...read(), me: null }),
  };
}

function remote() {
  let fb, auth, db, uid, joining = false, emails = {}, stops = [];
  const cache = new Map(), stop = () => { stops.forEach(f => f()); stops = []; };
  const fail = e => { console.error(e); set({ status: 'error' }); };
  function open(slot) {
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
          if (joining) return;
          stop(); uid = user?.uid;
          if (!user) {
            set({ status: 'loading', me: null, tacos: [] });
            stops.push(fb.onSnapshot(fb.collection(db, 'profiles'), s => {
              const own = s.docs.filter(d => !d.metadata.hasPendingWrites);
              emails = Object.fromEntries(own.map(d => [d.id, d.data().email]));
              set({ status: 'choose', taken: own.map(d => d.id) });
            }, fail));
            return;
          }
          try {
            const claim = await fb.getDoc(fb.doc(db, 'claims', user.uid));
            if (uid !== user.uid) return;
            if (claim.exists()) open(claim.data().slot); else await fb.signOut(auth);
          } catch (e) { fail(e); }
        });
      } catch (e) { fail(e); }
    },
    enter: (slot, pin) => fb.signInWithEmailAndPassword(auth, emails[slot], pin),
    // Primera vez: crea la cuenta interna y la liga al perfil. El correo lleva una parte al azar
    // para que nadie sin el código del grupo pueda ocupar el nombre de otro.
    async join(slot, pin, code) {
      joining = true;
      try {
        const email = `${slot.toLowerCase()}-${crypto.randomUUID()}@example.com`;
        const { user } = await fb.createUserWithEmailAndPassword(auth, email, pin);
        try {
          const b = fb.writeBatch(db);
          b.set(fb.doc(db, 'claims', user.uid), { slot, code }); b.set(fb.doc(db, 'profiles', slot), { uid: user.uid, email });
          await b.commit();
        } catch (e) { await fb.deleteUser(user).catch(() => fb.signOut(auth)); throw e; }
        uid = user.uid; open(slot);
      } finally { joining = false; }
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
export const { enter, join, addTaco, photo, logout } = impl;
