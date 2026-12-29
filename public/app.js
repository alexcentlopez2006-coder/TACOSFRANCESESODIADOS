import * as store from './store.js';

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
const when = t => new Date(t).toLocaleString('es-ES', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const crown = () => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), u = document.createElementNS(s.namespaceURI, 'use'); s.setAttribute('class', 'crown'); s.setAttribute('aria-hidden', 'true'); u.setAttribute('href', '#crown'); s.append(u); return s; };

// Color y siglas de cada uno.
const LOOK = { CENT: ['C', '#ff7a9c'], S3: ['S3', '#ffd35c'], FERGS: ['F', '#6fe3ea'], HUGO: ['H', '#93e672'], ENRIQUE: ['E', '#c0a6ff'] };
const avatar = slot => { const a = el('span', 'av', LOOK[slot][0]); a.style.setProperty('--c', LOOK[slot][1]); a.setAttribute('aria-hidden', 'true'); return a; };

let db, picked = null, period = 'all', shown = 12, img = null, reading = 0, sending = false;

function since(p) {
  const n = new Date(), d = new Date(n.getFullYear(), n.getMonth(), n.getDate());
  if (p === 'week') { d.setDate(d.getDate() - (d.getDay() + 6) % 7); return +d; }
  if (p === 'month') return +new Date(n.getFullYear(), n.getMonth(), 1);
  if (p === 'year') return +new Date(n.getFullYear(), 0, 1);
  return -Infinity;
}
const table = list => store.SLOTS.map(slot => ({ slot, n: list.filter(t => t.slot === slot).length })).sort((a, b) => b.n - a.n);

// Las fotos se piden solo al acercarse a la pantalla.
const seen = new IntersectionObserver(es => es.forEach(e => {
  if (!e.isIntersecting) return;
  seen.unobserve(e.target); load(e.target, e.target.dataset.id);
}), { rootMargin: '300px' });
async function load(node, id) {
  node.dataset.id = id;
  try { const src = await store.photo(id); if (node.dataset.id === id && src?.startsWith('data:image/jpeg')) node.src = src; } catch { /* queda el hueco oscuro */ }
}
const tiles = new Map();
function tile(t, withName) {
  const key = t.id + withName;
  if (!tiles.has(key)) {
    const b = el('button', 'tile'), i = el('img'), cap = el('span', 'cap');
    b.type = 'button'; i.alt = ''; i.src = BLANK; i.dataset.id = t.id;
    cap.append(el('b', '', withName ? t.slot : nameOf(t.taco)), el('span', '', withName ? nameOf(t.taco) : when(t.at)));
    b.append(i, cap); b.onclick = () => openPhoto(t); seen.observe(i); tiles.set(key, b);
  }
  return tiles.get(key);
}
const newest = list => [...list].sort((a, b) => b.at - a.at);

function openPhoto(t) {
  const i = $('#big'), txt = $('#big-txt'); i.src = BLANK; i.alt = `${nameOf(t.taco)} de ${t.slot}`; load(i, t.id);
  txt.replaceChildren(el('h2', '', nameOf(t.taco)), el('p', '', `${t.slot}, ${when(t.at)}`));
  if (t.note) txt.append(el('p', 'note', t.note));
  $('#dlg-photo').showModal();
}
function openProfile(slot) {
  const mine = newest(db.tacos.filter(t => t.slot === slot)), c = {};
  mine.forEach(t => c[t.taco] = (c[t.taco] || 0) + 1);
  const best = Math.max(0, ...Object.values(c)), fav = MENU.filter(m => c[m.id] === best && best).map(m => m.name).join(' y ');
  $('#t-profile').textContent = slot; $('#prof-av').replaceChildren(avatar(slot));
  $('#facts').replaceChildren(...[['Tacos', mine.length], ['Favorito', fav || 'Aún ninguno'], ['Se ha gastado', eur(mine.reduce((s, t) => s + t.price, 0))]].map(([k, v]) => { const d = el('div'); d.append(el('dt', '', k), el('dd', '', v)); return d; }));
  $('#pwall').replaceChildren(...(mine.length ? mine.map(t => tile(t, false)) : [el('p', 'empty', 'Sin pruebas todavía.')]));
  $('#dlg-profile').showModal();
}

function renderPick() {
  $('#pick').hidden = !!picked; $('#f-pin').hidden = !picked;
  $('#pick-help').textContent = store.shared ? '' : 'Modo prueba: solo se guarda en este móvil.';
  $('#slots').replaceChildren(...store.SLOTS.map(s => {
    const b = el('button'); b.type = 'button';
    b.append(avatar(s), el('span', '', s)); if (!db.taken.includes(s)) b.append(el('small', '', 'Sin estrenar'));
    b.onclick = () => { picked = s; $('#f-pin').reset(); $('#pin-err').textContent = ''; renderPick(); $('#f-pin').pin.focus(); }; return b;
  }));
  if (!picked) return;
  const first = !db.taken.includes(picked), g = $('#f-pin');
  $('#pin-av').replaceChildren(avatar(picked)); $('#pin-title').textContent = picked;
  $('#pin-help').textContent = first ? 'Primera vez: inventa tu PIN. Lo necesitarás para entrar.' : 'Mete tu PIN para entrar.';
  g.querySelectorAll('.first').forEach(l => { l.hidden = l.querySelector('input').disabled = !first || (l.id === 'code-row' && !store.shared); });
  $('#pin-go').textContent = first ? 'Crear mi PIN' : 'Entrar';
}

function render() {
  document.body.dataset.status = db.status;
  $('#account').hidden = db.status !== 'ready';
  if (db.status === 'choose') renderPick(); else picked = null;
  if (db.status !== 'ready') return;
  const all = table(db.tacos), mine = all.find(r => r.slot === db.me).n, rival = Math.max(...all.filter(r => r.slot !== db.me).map(r => r.n));
  $('#me').textContent = `Tacos de ${db.me}`;
  $('#account').replaceChildren(avatar(db.me)); $('#account').setAttribute('aria-label', `Tu cuenta: ${db.me}`);
  $('#menu-av').replaceChildren(avatar(db.me)); $('#menu-name').textContent = db.me; $('#menu-n').textContent = tacos(mine);
  $('#count').textContent = mine; $('#count').setAttribute('aria-label', tacos(mine));
  const lead = all.filter(r => r.n === rival && r.slot !== db.me).map(r => r.slot);
  $('#gap').textContent = !mine && !rival ? 'Nadie ha empezado. Estrena tú el marcador.' : mine > rival ? `Vas primero, con ${mine - rival} de ventaja` : mine === rival ? `Empate en cabeza con ${lead.join(' y ')}` : `A ${tacos(rival - mine)} de ${lead.join(' y ')}`;

  document.querySelectorAll('#period button').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === period));
  const from = since(period), rows = table(db.tacos.filter(t => t.at >= from)), max = rows[0].n;
  $('#rank').replaceChildren(...rows.map(r => {
    const top = max && r.n === max, li = el('li', top ? 'top' : ''), b = el('button'), name = el('span', 'name', r.slot), bar = el('span', 'bar'), fill = el('i');
    if (top) name.append(crown());
    b.type = 'button'; b.onclick = () => openProfile(r.slot); fill.style.width = max ? r.n / max * 100 + '%' : 0; bar.append(fill);
    b.append(avatar(r.slot), name, el('span', 'n', r.n), bar); li.append(b); return li;
  }));
  const list = newest(db.tacos);
  $('#wall').replaceChildren(...(list.length ? list.slice(0, shown).map(t => tile(t, true)) : [el('p', 'empty', 'Aquí saldrán las fotos. Sin foto no hay taco.')]));
  $('#more').hidden = list.length <= shown;
  $('#mode').textContent = store.shared ? '' : 'Modo prueba: solo se guarda en este móvil.';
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
MENU.forEach(m => {
  const l = el('label'), i = el('input'), t = el('span', 'item');
  Object.assign(i, { type: 'radio', name: 'taco', value: m.id, required: true });
  t.append(el('b', '', m.name), el('span', '', m.what)); l.append(i, t, el('span', 'price', m.price ? eur(m.price) : '')); $('#menu').append(l);
});
const sync = () => { $('#price-row').hidden = f.price.disabled = f.taco.value !== 'otro'; };
f.addEventListener('change', sync);
function setPhoto(url, text) { img = url; const p = $('#preview'); p.hidden = !url; if (url) p.src = url; else p.removeAttribute('src'); $('#shot-txt').textContent = text; }
$('#add').onclick = () => { if (!sending) { f.reset(); reading++; setPhoto(null, 'Haz o elige una foto del taco'); $('#taco-err').textContent = ''; sync(); } $('#dlg-taco').showModal(); $('#dlg-taco').scrollTop = 0; };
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
    await store.addTaco({ taco: m.id, price: m.price ?? Number(f.price.value), note: f.note.value.trim(), img });
    $('#dlg-taco').close(); navigator.vibrate?.(60); toast('Taco sumado');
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
$('#mine').onclick = () => { $('#menu-me').hidePopover(); openProfile(db.me); };
$('#back').onclick = () => { picked = null; renderPick(); };
$('#retry').onclick = () => location.reload();
$('#more').onclick = () => { shown += 12; render(); };
$('#period').onclick = e => { if (e.target.dataset.v) { period = e.target.dataset.v; render(); } };
document.querySelectorAll('[data-close]').forEach(b => b.onclick = () => b.closest('dialog').close());
document.querySelectorAll('dialog').forEach(d => d.addEventListener('click', e => { if (e.target === d) d.close(); }));
document.addEventListener('visibilitychange', () => { if (!document.hidden && db) render(); });
store.start(s => { db = s; render(); });
