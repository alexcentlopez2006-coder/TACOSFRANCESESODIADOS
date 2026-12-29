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

let db, period = 'all', shown = 12, img = null, reading = 0, sending = false;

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
  $('#t-profile').textContent = slot;
  $('#facts').replaceChildren(...[['Tacos', mine.length], ['Favorito', fav || 'Aún ninguno'], ['Se ha gastado', eur(mine.reduce((s, t) => s + t.price, 0))]].map(([k, v]) => { const d = el('div'); d.append(el('dt', '', k), el('dd', '', v)); return d; }));
  $('#pwall').replaceChildren(...(mine.length ? mine.map(t => tile(t, false)) : [el('p', 'empty', 'Sin pruebas todavía.')]));
  $('#dlg-profile').showModal();
}

function render() {
  document.body.dataset.status = db.status;
  if (db.status === 'choose') {
    const picked = $('#f-choose').slot.value;
    $('#choose-help').textContent = store.shared ? 'Elige bien: el perfil se queda ligado a tu cuenta para siempre.' : 'Modo prueba: solo se guarda en este móvil.';
    $('#code-row').hidden = $('#code-row input').disabled = !store.shared;
    $('#slots').replaceChildren(...store.SLOTS.map(s => {
      const l = el('label'), i = el('input'), off = db.taken.includes(s);
      Object.assign(i, { type: 'radio', name: 'slot', value: s, required: true, disabled: off, checked: !off && s === picked });
      l.append(i, el('span', '', s)); if (off) l.append(el('small', '', 'Ya cogido')); return l;
    }));
  }
  if (db.status !== 'ready') return;
  const all = table(db.tacos), mine = all.find(r => r.slot === db.me).n, rival = Math.max(...all.filter(r => r.slot !== db.me).map(r => r.n));
  $('#me').textContent = db.me; $('#me').setAttribute('aria-label', `Ver el perfil de ${db.me}`);
  $('#count').textContent = mine; $('#count').setAttribute('aria-label', tacos(mine));
  const lead = all.filter(r => r.n === rival && r.slot !== db.me).map(r => r.slot);
  $('#gap').textContent = !mine && !rival ? 'Nadie ha empezado. Estrena tú el marcador.' : mine > rival ? `Vas primero, con ${mine - rival} de ventaja` : mine === rival ? `Empate en cabeza con ${lead.join(' y ')}` : `A ${tacos(rival - mine)} de ${lead.join(' y ')}`;

  document.querySelectorAll('#period button').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === period));
  const from = since(period), rows = table(db.tacos.filter(t => t.at >= from)), max = rows[0].n;
  $('#rank').replaceChildren(...rows.map(r => {
    const top = max && r.n === max, li = el('li', top ? 'top' : ''), b = el('button'), name = el('span', 'name', r.slot), bar = el('span', 'bar'), fill = el('i');
    if (top) name.append(crown());
    b.type = 'button'; b.onclick = () => openProfile(r.slot); fill.style.width = max ? r.n / max * 100 + '%' : 0; bar.append(fill);
    b.append(name, el('span', 'n', r.n), bar); li.append(b); return li;
  }));
  const list = newest(db.tacos);
  $('#wall').replaceChildren(...(list.length ? list.slice(0, shown).map(t => tile(t, true)) : [el('p', 'empty', 'Aquí saldrán las fotos. Sin foto no hay taco.')]));
  $('#more').hidden = list.length <= shown;
  $('#mode').textContent = store.shared ? '' : 'Modo prueba: solo se guarda en este móvil.';
  $('#logout').textContent = store.shared ? 'Cerrar sesión' : 'Cambiar de perfil';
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

$('#f-choose').onsubmit = async e => {
  e.preventDefault(); const g = e.target, b = g.querySelector('.cta'); $('#choose-err').textContent = ''; b.disabled = true;
  try { await store.choose(g.slot.value, g.code.value.trim()); }
  catch (x) { $('#choose-err').textContent = x.code === 'permission-denied' ? 'Código incorrecto, o alguien acaba de coger ese perfil.' : 'No se ha podido guardar. Mira tu internet.'; }
  finally { b.disabled = false; }
};
$('#login').onclick = async () => {
  $('#login-err').textContent = '';
  try { await store.login(); } catch (x) { if (!/popup-closed|cancelled-popup/.test(x.code)) $('#login-err').textContent = x.code === 'auth/popup-blocked' ? 'El navegador ha bloqueado la ventana de Google. Permítela y prueba otra vez.' : 'No se ha podido entrar. Prueba otra vez.'; }
};
$('#logout').onclick = () => store.logout();
$('#retry').onclick = () => location.reload();
$('#me').onclick = () => openProfile(db.me);
$('#more').onclick = () => { shown += 12; render(); };
$('#period').onclick = e => { if (e.target.dataset.v) { period = e.target.dataset.v; render(); } };
document.querySelectorAll('[data-close]').forEach(b => b.onclick = () => b.closest('dialog').close());
document.querySelectorAll('dialog').forEach(d => d.addEventListener('click', e => { if (e.target === d) d.close(); }));
document.addEventListener('visibilitychange', () => { if (!document.hidden && db) render(); });
store.start(s => { db = s; render(); });
