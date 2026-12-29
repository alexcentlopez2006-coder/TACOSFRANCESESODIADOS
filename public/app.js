import * as store from './store.js';
import SEASON from './season.js';

// Carta sacada del vídeo del local. Los ids también están en firestore.rules.
const MENU = [
  { id: 'rabat', name: 'Rabat', price: 9, what: 'Carne picada, pollo, almendras, miel' },
  { id: 'tartuffo', name: 'Tartuffo', price: 10.5, what: 'Carne picada, pollo, trufa, parmesano' },
  { id: 'bigboss', name: 'Big Boss', price: 11, what: 'Pollo, carne picada, cordon bleu, cebolla crunchy' },
  { id: 'casablanca', name: 'Casablanca', price: 9, what: 'Pollo, salsa BBQ, cebolla caramelizada, miel' },
  { id: 'healthy', name: 'Healthy', price: 9, what: 'Pollo a la plancha' },
  { id: 'otro', name: 'A mi gusto', price: null, what: 'Montado por ti' },
];
const $ = s => document.querySelector(s);
const BLANK = 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==';
const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
const eur = n => n.toLocaleString('es-ES', { style: 'currency', currency: 'EUR', minimumFractionDigits: n % 1 ? 2 : 0 });
const tacos = n => `${n} ${n === 1 ? 'taco' : 'tacos'}`;
const nameOf = id => MENU.find(m => m.id === id)?.name ?? 'Taco';
const when = t => new Date(t).toLocaleString('es-ES', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
const icon = (id, cls = 'ico') => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), u = document.createElementNS(s.namespaceURI, 'use'); s.setAttribute('class', cls); s.setAttribute('aria-hidden', 'true'); u.setAttribute('href', '#' + id); s.append(u); return s; };

// Color y siglas de cada uno.
const LOOK = { CENT: 'C', S3: 'S3', FERGS: 'F', HUGO: 'H', ENRIQUE: 'E' };
// Marca un texto con la firma (el color) de cada uno.
const sign = (n, slot) => { if (slot) n.dataset.p = slot; else delete n.dataset.p; return n; };
const avatar = slot => { const a = sign(el('span', 'av', LOOK[slot]), slot); a.setAttribute('aria-hidden', 'true'); return a; };

let db, picked = null, shown = 10, img = null, reading = 0, sending = false;

const inSeason = () => db.tacos.filter(t => t.at >= +SEASON.start && t.at < +SEASON.end);
const table = list => store.SLOTS.map(slot => ({ slot, n: list.filter(t => t.slot === slot).length })).sort((a, b) => b.n - a.n);
const newest = list => [...list].sort((a, b) => b.at - a.at);
const join = l => l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + (/^i/i.test(l.at(-1)) ? ' e ' : ' y ') + l.at(-1);
const withWho = t => { const l = [...(t.company ?? []), ...(t.guest ? [t.guest] : [])]; return l.length ? 'Con ' + join(l) : ''; };

// Las fotos se piden solo al acercarse a la pantalla.
const seen = new IntersectionObserver(es => es.forEach(e => {
  if (!e.isIntersecting) return;
  seen.unobserve(e.target); load(e.target, e.target.dataset.id);
}), { rootMargin: '300px' });
async function load(node, id) {
  node.dataset.id = id;
  try { const src = await store.photo(id); if (node.dataset.id === id && src?.startsWith('data:image/jpeg')) node.src = src; } catch { /* queda el hueco oscuro */ }
}
const photoOf = (t, alt = '') => { const i = el('img', 'ph'); i.alt = alt; i.src = BLANK; i.dataset.id = t.id; seen.observe(i); return i; };
const attempt = p => p.catch(e => { console.error(e); toast('No se ha podido guardar. Mira tu internet.'); });

// Cada publicación se crea una vez y luego solo se actualiza, para no borrar lo que estás escribiendo.
const posts = new Map();
function post(t) {
  if (!posts.has(t.id)) {
    const n = el('article', 'post'), head = el('button', 'phead'), like = el('button', 'like'), cap = el('div', 'pcap'), form = el('form', 'cform'), inp = el('input'), send = el('button', '', 'Publicar');
    head.type = like.type = 'button'; head.append(avatar(t.slot), sign(el('span', '', t.slot), t.slot)); head.onclick = () => openPlayer(t.slot);
    like.onclick = () => attempt(store.like(t.id, like.getAttribute('aria-pressed') !== 'true'));
    const bio = el('p'); bio.append(el('b', '', nameOf(t.taco)), t.note ? ` ${t.note}` : '');
    cap.append(bio); if (withWho(t)) cap.append(el('p', 'soft', withWho(t))); cap.append(el('p', 'soft', when(t.at)));
    inp.maxLength = 200; inp.placeholder = 'Añade un comentario…'; inp.setAttribute('aria-label', `Comentar el taco de ${t.slot}`); inp.autocomplete = 'off'; inp.enterKeyHint = 'send';
    form.append(inp, send);
    form.onsubmit = e => { e.preventDefault(); const text = inp.value.trim(); if (!text) return; inp.value = ''; attempt(store.comment(t.id, text)); };
    n.append(head, photoOf(t, `${nameOf(t.taco)} de ${t.slot}`), like, cap, el('ul', 'comments'), form);
    posts.set(t.id, n);
  }
  const n = posts.get(t.id), like = n.querySelector('.like'), who = db.likes.filter(l => l.taco === t.id).map(l => l.slot), mine = who.includes(db.me);
  like.replaceChildren(icon(mine ? 'i-si' : 'i-no'), who.length ? `Le gusta a ${join(who)}` : 'Me gusta');
  like.setAttribute('aria-pressed', mine);
  n.querySelector('.comments').replaceChildren(...db.comments.filter(c => c.taco === t.id).sort((a, b) => a.at - b.at).map(c => {
    const li = el('li'), p = el('p'); p.append(el('b', '', c.slot), ' ' + c.text); li.append(p);
    if (c.slot === db.me) { const x = el('button', 'x', '×'); x.type = 'button'; x.setAttribute('aria-label', 'Borrar tu comentario'); x.onclick = () => attempt(store.uncomment(c.id)); li.append(x); }
    return li;
  }));
  return n;
}
function renderFeed() {
  const list = newest(db.tacos), show = list.slice(0, shown).map(post), box = $('#feed');
  [...box.children].forEach(c => { if (!show.includes(c)) c.remove(); });
  show.forEach((n, i) => { if (box.children[i] !== n) box.insertBefore(n, box.children[i] ?? null); });
  $('#no-feed').hidden = !!list.length; $('#more').hidden = list.length <= shown;
}

// Lista de tacos con foto: la usan el ranking (un jugador) y el calendario (un día).
function openList(slot, title, sub, list) {
  $('#list-av').replaceChildren(avatar(slot)); sign($('#t-list'), title === slot && slot).textContent = title; $('#list-sub').textContent = sub;
  $('#list').replaceChildren(...list.map(t => {
    const a = el('article', 'entry'); a.append(photoOf(t, `${nameOf(t.taco)} de ${t.slot}`), el('h3', '', nameOf(t.taco)), el('p', 'soft', when(t.at)));
    if (withWho(t)) a.append(el('p', 'soft', withWho(t)));
    if (t.note) a.append(el('p', '', t.note)); return a;
  }));
  if (!$('#dlg-list').open) $('#dlg-list').showModal(); $('#dlg-list').scrollTop = 0;
}
function openPlayer(slot) {
  const l = newest(inSeason().filter(t => t.slot === slot));
  openList(slot, slot, l.length ? `${tacos(l.length)} en la ${SEASON.name}, ${eur(l.reduce((s, t) => s + t.price, 0))}` : `Sin tacos en la ${SEASON.name}. De momento.`, l);
}

function renderLeague(season) {
  const rows = table(season), max = rows[0].n, hr = el('tr'), th = (c, s) => { const h = el('th', c); h.scope = 'col'; h.append(el('span', '', s)); return h; };
  hr.append(th('pl', 'Jugador'), ...MENU.map(m => th('tc', m.name)), th('tc tot', 'Total')); $('#lhead').replaceChildren(hr);
  $('#lbody').replaceChildren(...rows.map(r => {
    const tr = el('tr'), h = el('th', 'pl'), b = el('button', '', ''), pos = 1 + rows.filter(o => o.n > r.n).length; h.scope = 'row'; b.type = 'button';
    b.append(el('span', 'pos', pos), sign(el('span', 'name', r.slot), r.slot)); if (max && r.n === max) { tr.className = 'top'; b.querySelector('.name').append(icon('crown', 'crown')); }
    h.append(b); tr.onclick = () => openPlayer(r.slot);
    tr.append(h, ...MENU.map(m => { const n = season.filter(t => t.slot === r.slot && t.taco === m.id).length; return el('td', n ? '' : 'zero', n); }), el('td', 'tot', r.n)); return tr;
  }));
}

const key = d => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
let calKey = '';
function renderCalendar(mine) {
  const by = {}; mine.forEach(t => (by[key(new Date(t.at))] ??= []).push(t));
  const today = key(new Date()), sig = today + db.me + mine.map(t => t.id).join(); if (sig === calKey) return; calKey = sig;
  const cal = $('#cal'), keep = cal.scrollLeft, first = !cal.children.length, months = [];
  for (let m = new Date(SEASON.start.getFullYear(), SEASON.start.getMonth(), 1); m < SEASON.end; m = new Date(m.getFullYear(), m.getMonth() + 1, 1)) {
    const box = el('div', 'month'), grid = el('div', 'days'), title = m.toLocaleDateString('es-ES', { month: 'long', year: 'numeric' });
    box.append(el('h3', '', title[0].toUpperCase() + title.slice(1)), grid); box.dataset.m = `${m.getFullYear()}-${m.getMonth()}`;
    'LMXJVSD'.split('').forEach(d => grid.append(el('span', 'dow', d)));
    for (let d = new Date(m); d.getMonth() === m.getMonth(); d = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1)) {
      const l = by[key(d)], c = el(l ? 'button' : 'span', l ? 'day has' : 'day', d.getDate());
      if (d.getDate() === 1) c.style.gridColumnStart = (d.getDay() + 6) % 7 + 1;
      if (key(d) === today) c.classList.add('today');
      if (l) {
        const full = d.toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
        const mark = el('span', 'mark'); mark.append(icon('i-taco'), l.length > 1 ? `x${l.length}` : ''); mark.setAttribute('aria-hidden', 'true');
        c.type = 'button'; c.setAttribute('aria-label', `${full}: ${tacos(l.length)}`); c.append(mark);
        c.onclick = () => openList(db.me, full[0].toUpperCase() + full.slice(1), tacos(l.length), newest(l));
      }
      grid.append(c);
    }
    months.push(box);
  }
  cal.replaceChildren(...months); if (first) calToday = true; else cal.scrollLeft = keep;
}
let calToday = true; // al abrir la pestaña por primera vez, ir al mes de hoy
const step = n => { const c = $('#cal'); c.scrollTo({ left: (Math.round(c.scrollLeft / c.clientWidth) + n) * c.clientWidth, behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }); };

const TABS = ['inicio', 'ranking', 'mis-datos'];
function showTab() {
  const tab = TABS.includes(location.hash.slice(1)) ? location.hash.slice(1) : TABS[0], moved = document.body.dataset.tab !== tab;
  document.body.dataset.tab = tab;
  document.querySelectorAll('main [data-tab]').forEach(s => { s.hidden = s.dataset.tab !== tab; });
  document.querySelectorAll('nav a').forEach(a => { if (a.hash === '#' + tab) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
  if (moved) scrollTo(0, 0);
  if (tab === 'mis-datos' && calToday && db?.status === 'ready') {
    const n = new Date(), i = [...$('#cal').children].findIndex(m => m.dataset.m === `${n.getFullYear()}-${n.getMonth()}`);
    $('#cal').scrollLeft = Math.max(0, i) * $('#cal').clientWidth; calToday = false;
  }
}

function renderPick() {
  $('#pick').hidden = !!picked; $('#f-pin').hidden = !picked;
  $('#pick-help').textContent = store.shared ? '' : 'Modo prueba: solo se guarda en este móvil.';
  $('#slots').replaceChildren(...store.SLOTS.map(s => {
    const b = el('button'); b.type = 'button';
    b.append(avatar(s), sign(el('span', '', s), s)); if (!db.taken.includes(s)) b.append(el('small', '', 'Sin estrenar'));
    b.onclick = () => { picked = s; $('#f-pin').reset(); $('#pin-err').textContent = ''; renderPick(); $('#f-pin').pin.focus(); }; return b;
  }));
  if (!picked) return;
  const first = !db.taken.includes(picked), g = $('#f-pin');
  $('#pin-av').replaceChildren(avatar(picked)); sign($('#pin-title'), picked).textContent = picked;
  $('#pin-help').textContent = first ? 'Primera vez: inventa tu PIN. Lo necesitarás para entrar.' : 'Mete tu PIN para entrar.';
  g.querySelectorAll('.first').forEach(l => { l.hidden = l.querySelector('input').disabled = !first || (l.id === 'code-row' && !store.shared); });
  $('#pin-go').textContent = first ? 'Crear mi PIN' : 'Entrar';
}

function render() {
  document.body.dataset.status = db.status;
  $('#account').hidden = db.status !== 'ready';
  if (db.status === 'choose') renderPick(); else picked = null;
  if (db.status !== 'ready') return;
  const season = inSeason(), all = table(season), own = newest(season.filter(t => t.slot === db.me)), mine = own.length;
  const others = all.filter(r => r.slot !== db.me), rival = others[0].n, lead = join(others.filter(r => r.n === rival).map(r => r.slot));
  $('#account').replaceChildren(avatar(db.me)); $('#account').setAttribute('aria-label', `Tu cuenta: ${db.me}`);
  $('#menu-av').replaceChildren(avatar(db.me)); sign($('#menu-name'), db.me).textContent = db.me; $('#menu-n').textContent = tacos(mine);
  $('#gap').textContent = !mine && !rival ? `Nadie ha empezado la ${SEASON.name}. Estrénala tú.` : `Llevas ${mine}. ` + (mine > rival ? `Vas primero, con ${mine - rival} de ventaja.` : mine === rival ? `Empate en cabeza con ${lead}.` : `Te faltan ${rival - mine} para pillar a ${lead}.`);
  renderFeed();
  $('#season').textContent = SEASON.name; renderLeague(season);
  $('#me').textContent = `Tacos de ${db.me}`; $('#count').textContent = mine; $('#count').setAttribute('aria-label', tacos(mine));
  $('#place').textContent = `Vas ${1 + all.filter(r => r.n > mine).length}.º de ${all.length} en la ${SEASON.name}`;
  const counts = MENU.map(m => ({ m, n: own.filter(t => t.taco === m.id).length })).sort((a, b) => b.n - a.n);
  $('#own').replaceChildren(...counts.map(({ m, n }) => {
    const tr = el('tr'), h = el('th', '', m.name), td = el('td', n ? '' : 'zero', n); h.scope = 'row';
    const tag = !mine || counts[0].n === counts.at(-1).n ? '' : n === counts[0].n ? 'El que más' : n === counts.at(-1).n && counts.at(-2).n > n ? 'El que menos' : '';
    if (tag) h.append(el('small', '', tag)); tr.append(h, td); return tr;
  }));
  renderCalendar(own);
  $('#mode').textContent = store.shared ? '' : 'Modo prueba: solo se guarda en este móvil.';
  showTab();
}

let timer;
function toast(m) { const t = $('#toast'); t.textContent = m; t.classList.add('on'); clearTimeout(timer); timer = setTimeout(() => t.classList.remove('on'), 4000); }

async function shrink(file) {
  const bmp = await createImageBitmap(file), c = el('canvas');
  try {
    for (const [side, q] of [[1100, .75], [900, .65], [700, .55], [500, .5]]) {
      const k = Math.min(1, side / Math.max(bmp.width, bmp.height));
      c.width = Math.max(1, Math.round(bmp.width * k)); c.height = Math.max(1, Math.round(bmp.height * k)); c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
      const url = c.toDataURL('image/jpeg', q); if (url.length < 350000) return url;
    }
  } finally { bmp.close(); }
  throw new Error('foto demasiado grande');
}

const f = $('#f-taco');
const drawCompany = () => $('#company').replaceChildren(...store.SLOTS.filter(s => s !== db.me).map(s => { const l = el('label'), i = el('input'); Object.assign(i, { type: 'checkbox', name: 'company', value: s }); l.append(i, sign(el('span', '', s), s)); return l; }));
MENU.forEach(m => {
  const l = el('label'), i = el('input'), t = el('span', 'item');
  Object.assign(i, { type: 'radio', name: 'taco', value: m.id, required: true });
  t.append(el('b', '', m.name), el('span', '', m.what)); l.append(i, t, el('span', 'price', m.price ? eur(m.price) : '')); $('#menu').append(l);
});
const sync = () => { $('#price-row').hidden = f.price.disabled = f.taco.value !== 'otro'; };
f.addEventListener('change', sync);
function setPhoto(url, text) { img = url; const p = $('#preview'); p.hidden = !url; if (url) p.src = url; else p.removeAttribute('src'); $('#shot-txt').textContent = text; }
$('#add').onclick = () => { if (!sending) { f.reset(); drawCompany(); reading++; setPhoto(null, 'Haz o elige una foto del taco'); $('#taco-err').textContent = ''; sync(); } $('#dlg-taco').showModal(); $('#dlg-taco').scrollTop = 0; };
$('#file').onchange = async e => {
  const file = e.target.files[0]; if (!file) return;
  const n = ++reading; $('#taco-err').textContent = ''; setPhoto(null, 'Preparando la foto…');
  try { const url = await shrink(file); if (n === reading) setPhoto(url, 'Cambiar foto'); }
  catch { if (n === reading) { setPhoto(null, 'Haz o elige una foto del taco'); $('#taco-err').textContent = 'No se puede leer esa foto. Prueba con otra.'; } }
};
f.onsubmit = async e => {
  e.preventDefault(); if (sending) return;
  const err = $('#taco-err'), m = MENU.find(m => m.id === f.taco.value);
  if (!img) { err.textContent = 'Falta la foto. Sin prueba no hay taco.'; return $('#file').focus(); }
  if (store.shared && !navigator.onLine) { err.textContent = 'No tienes internet. Vuelve a probar cuando tengas.'; return; }
  sending = true; $('#send').disabled = true; $('#send').textContent = 'Subiendo…'; err.textContent = '';
  try {
    await store.addTaco({ taco: m.id, price: m.price ?? Number(f.price.value), note: f.note.value.trim(), company: new FormData(f).getAll('company'), guest: f.guest.value.trim(), img });
    $('#dlg-taco').close(); location.hash = 'inicio'; scrollTo(0, 0); navigator.vibrate?.(60); toast('Taco sumado');
  } catch (x) { console.error(x); err.textContent = store.shared ? 'No se ha podido subir. Vuelve a intentarlo.' : 'No cabe en este móvil. El modo prueba guarda pocas fotos.'; }
  finally { sending = false; $('#send').disabled = false; $('#send').textContent = 'Sumar taco'; }
};

let entering = false;
$('#f-pin').onsubmit = async e => {
  e.preventDefault(); if (entering) return;
  const g = e.target, err = $('#pin-err'), first = !db.taken.includes(picked), pin = g.pin.value;
  err.textContent = '';
  if (first && pin !== g.pin2.value) { err.textContent = 'Los dos PIN no coinciden.'; g.pin2.value = ''; return g.pin2.focus(); }
  entering = $('#pin-go').disabled = true;
  try { await (first ? store.join(picked, pin, g.code.value.trim()) : store.enter(picked, pin)); g.reset(); }
  catch (x) {
    err.textContent = { 'permission-denied': 'Código del grupo incorrecto.', 'auth/invalid-credential': 'PIN incorrecto.', 'auth/wrong-password': 'PIN incorrecto.', 'auth/too-many-requests': 'Demasiados intentos. Espera unos minutos.' }[x.code] ?? 'No se ha podido entrar. Mira tu internet y prueba otra vez.';
    if (!first) { g.pin.value = ''; g.pin.focus(); }
  } finally { entering = $('#pin-go').disabled = false; }
};
$('#f-pin').pin.oninput = e => { if (db.taken.includes(picked) && /^\d{6}$/.test(e.target.value)) $('#f-pin').requestSubmit(); };
$('#logout').onclick = () => { $('#menu-me').hidePopover(); picked = null; store.logout(); };
$('#mine').onclick = () => { $('#menu-me').hidePopover(); location.hash = 'mis-datos'; };
$('#back').onclick = () => { picked = null; renderPick(); };
$('#retry').onclick = () => location.reload();
$('#more').onclick = () => { shown += 10; render(); };
$('#prev').onclick = () => step(-1);
$('#next').onclick = () => step(1);
addEventListener('hashchange', () => db && showTab());
document.querySelectorAll('[data-close]').forEach(b => b.onclick = () => b.closest('dialog').close());
document.querySelectorAll('dialog').forEach(d => d.addEventListener('click', e => { if (e.target === d) d.close(); }));
document.addEventListener('visibilitychange', () => { if (!document.hidden && db) render(); });
store.start(s => { db = s; render(); });
