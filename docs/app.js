import * as store from './store.js';
import SEASON from './season.js';
import FIRST from './descubrimiento.js';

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

const started = () => Date.now() >= +SEASON.start;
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

// Varias fotos que se pasan con el dedo o con las flechas.
function album(photos, alt) {
  const box = el('div', 'album'), strip = el('div', 'strip'), n = el('span', 'num');
  strip.tabIndex = 0; strip.setAttribute('aria-label', `${alt}: ${photos.length} fotos`);
  strip.append(...photos.map(({ src, pov }, i) => { const f = el('div'), im = el('img', 'ph'); im.src = src; im.loading = i ? 'lazy' : 'eager'; im.alt = `${alt}, POV de ${pov}`; const tag = el('p', 'pov', 'POV de '); tag.append(sign(el('b', '', pov), pov)); f.append(im, tag); return f; }));
  box.append(strip); if (photos.length < 2) return box;
  const at = () => Math.round(strip.scrollLeft / (strip.clientWidth || 1)), dots = el('div', 'dots'), arrow = (cls, txt, label, d) => { const b = el('button', 'arrow ' + cls, txt); b.type = 'button'; b.setAttribute('aria-label', label); b.onclick = () => slide(strip, d); return b; };
  const prev = arrow('prev', '‹', 'Foto anterior', -1), next = arrow('next', '›', 'Foto siguiente', 1);
  dots.setAttribute('aria-hidden', 'true'); dots.append(...photos.map(() => el('i')));
  const mark = () => { const i = at(); n.textContent = `${i + 1}/${photos.length}`; [...dots.children].forEach((d, j) => d.classList.toggle('on', i === j)); prev.hidden = !i; next.hidden = i === photos.length - 1; };
  strip.onscroll = mark; mark(); box.append(prev, next, n, dots); return box;
}

// Cada publicación se crea una vez y luego solo se actualiza, para no borrar lo que estás escribiendo.
const posts = new Map();
function post(t) {
  if (!posts.has(t.id)) {
    const n = el('article', 'post'), like = el('button', 'like'), cap = el('div', 'pcap'), form = el('form', 'cform'), inp = el('input'), send = el('button', '', 'Publicar');
    const first = t === FIRST, head = el(first ? 'div' : 'button', 'phead');
    like.type = 'button';
    if (first) { n.classList.add('first'); head.append(icon('i-taco'), el('h2', '', t.title)); }
    else { head.type = 'button'; head.append(avatar(t.slot), sign(el('span', '', t.slot), t.slot)); head.onclick = () => openPlayer(t.slot); }
    like.onclick = () => attempt(store.like(t.id, like.getAttribute('aria-pressed') !== 'true'));
    if (first) { cap.append(el('p', '', t.text)); if (t.date) cap.append(el('p', 'soft', t.date)); }
    else {
      const bio = el('p'); bio.append(el('b', '', nameOf(t.taco)), t.note ? ` ${t.note}` : '');
      cap.append(bio); if (withWho(t)) cap.append(el('p', 'soft', withWho(t))); cap.append(el('p', 'soft', when(t.at)));
    }
    inp.maxLength = 200; inp.placeholder = 'Añade un comentario…'; inp.setAttribute('aria-label', first ? 'Comentar el taco del descubrimiento' : `Comentar el taco de ${t.slot}`); inp.autocomplete = 'off'; inp.enterKeyHint = 'send';
    form.append(inp, send);
    form.onsubmit = e => { e.preventDefault(); const text = inp.value.trim(); if (!text) return; inp.value = ''; attempt(store.comment(t.id, text)); };
    n.append(head, first ? album(t.photos, t.title) : photoOf(t, `${nameOf(t.taco)} de ${t.slot}`), like, cap, el('ul', 'comments'), form);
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
  const list = newest(db.tacos), show = [...(FIRST.photos.length ? [FIRST] : []), ...list.slice(0, shown)].map(post), box = $('#feed');
  [...box.children].forEach(c => { if (!show.includes(c)) c.remove(); });
  show.forEach((n, i) => { if (box.children[i] !== n) box.insertBefore(n, box.children[i] ?? null); });
  $('#no-feed').hidden = !!show.length; $('#more').hidden = list.length <= shown;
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
  for (let m = new Date(SEASON.calendar); m < SEASON.end; m = new Date(m.getFullYear(), m.getMonth() + 1, 1)) {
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
const slide = (c, n) => { c.scrollTo({ left: (Math.round(c.scrollLeft / c.clientWidth) + n) * c.clientWidth, behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }); };
const step = n => slide($('#cal'), n);

// Cuenta atrás hasta que empieza la temporada. Al llegar a cero la app pasa sola a contar tacos.
let waiting = !started();
function countdown() {
  const left = Math.max(0, Math.ceil((+SEASON.start - Date.now()) / 1000)), on = left > 0;
  document.querySelectorAll('.countdown').forEach(box => {
    box.hidden = !on; if (!on) return;
    if (!box.children.length) {
      const g = el('div', 'clock'); g.setAttribute('role', 'timer');
      g.append(...['días', 'horas', 'min', 'seg'].map(u => { const c = el('div'); c.append(el('b'), el('span', '', u)); return c; }));
      box.append(el('h2', '', `La ${SEASON.name} empieza en`), g);
    }
    [Math.floor(left / 86400), Math.floor(left / 3600) % 24, Math.floor(left / 60) % 60, left % 60].forEach((v, i) => { const b = box.querySelectorAll('b')[i], s = i ? String(v).padStart(2, '0') : String(v); if (b.textContent !== s) b.textContent = s; });
    box.querySelector('span').textContent = left >= 86400 && left < 172800 ? 'día' : 'días';
  });
  if (waiting && !on) { waiting = false; if (db?.status === 'ready') { render(); toast(`¡Empieza la ${SEASON.name}! A comer.`); } }
}
setInterval(countdown, 1000); countdown();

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
  const pre = !started();
  $('#gap').textContent = pre ? 'Los tacos de antes salen aquí, pero no suman en el ranking.' : !mine && !rival ? `Nadie ha empezado la ${SEASON.name}. Estrénala tú.` : `Llevas ${mine}. ` + (mine > rival ? `Vas primero, con ${mine - rival} de ventaja.` : mine === rival ? `Empate en cabeza con ${lead}.` : `Te faltan ${rival - mine} para pillar a ${lead}.`);
  renderFeed();
  $('#season').textContent = SEASON.name; renderLeague(season);
  $('#me').textContent = `Tacos de ${db.me}`; $('#count').textContent = mine; $('#count').setAttribute('aria-label', tacos(mine));
  $('#pre-warn').hidden = !pre;
  $('#place').textContent = pre ? `La ${SEASON.name} empieza el ${SEASON.start.toLocaleDateString('es-ES', { day: 'numeric', month: 'long' })}` : `Vas ${1 + all.filter(r => r.n > mine).length}.º de ${all.length} en la ${SEASON.name}`;
  const counts = MENU.map(m => ({ m, n: own.filter(t => t.taco === m.id).length })).sort((a, b) => b.n - a.n);
  $('#own').replaceChildren(...counts.map(({ m, n }) => {
    const tr = el('tr'), h = el('th', '', m.name), td = el('td', n ? '' : 'zero', n); h.scope = 'row';
    const tag = !mine || counts[0].n === counts.at(-1).n ? '' : n === counts[0].n ? 'El que más' : n === counts.at(-1).n && counts.at(-2).n > n ? 'El que menos' : '';
    if (tag) h.append(el('small', '', tag)); tr.append(h, td); return tr;
  }));
  renderCalendar(db.tacos.filter(t => t.slot === db.me));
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
    $('#dlg-taco').close(); location.hash = 'inicio'; scrollTo(0, 0); navigator.vibrate?.(60); toast(started() ? 'Taco sumado' : 'Taco subido. Aún no suma.');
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
