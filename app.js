import * as store from './store.js';

// Carta sacada del vídeo del local. Precios en euros.
const MENU = [
  { id: 'rabat', name: 'Rabat', price: 9, what: 'Carne picada, pollo, almendras, miel' },
  { id: 'tartuffo', name: 'Tartuffo', price: 10.5, what: 'Carne picada, pollo, trufa, parmesano' },
  { id: 'bigboss', name: 'Big Boss', price: 11, what: 'Pollo, carne picada, cordon bleu, cebolla crunchy' },
  { id: 'casablanca', name: 'Casablanca', price: 9, what: 'Pollo, salsa BBQ, cebolla caramelizada, miel' },
  { id: 'healthy', name: 'Healthy', price: 9, what: 'Pollo a la plancha. Healthy, dice' },
  { id: 'otro', name: 'A mi gusto', price: null, what: 'Te lo montas tú y pones el precio' },
];
const HATE = ['Cero remordimientos', 'Volvería a hacerlo', 'Un poco pesado', 'Mañana ensalada', 'Me lo merecía', 'No hacía falta', 'Necesito tumbarme', 'No me habléis', 'Dadme una camilla', 'No vuelvo nunca (mentira)'];
const $ = s => document.querySelector(s);
const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
const svg = (id, cls) => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), u = document.createElementNS(s.namespaceURI, 'use'); s.setAttribute('class', cls); s.setAttribute('aria-hidden', 'true'); u.setAttribute('href', '#' + id); s.append(u); return s; };
const eur = n => n.toLocaleString('es-ES', { style: 'currency', currency: 'EUR', minimumFractionDigits: n % 1 ? 2 : 0 });
const num = n => n.toLocaleString('es-ES', { maximumFractionDigits: 1 });
const plural = n => `${n} ${n === 1 ? 'taco' : 'tacos'}`;
const day = d => new Date(d.getFullYear(), d.getMonth(), d.getDate());

let db, mode = 'tacos', period = 'month', openTaco = false;

function since(p) {
  const n = day(new Date());
  if (p === 'week') { n.setDate(n.getDate() - (n.getDay() + 6) % 7); return +n; }
  if (p === 'month') return +new Date(n.getFullYear(), n.getMonth(), 1);
  if (p === 'year') return +new Date(n.getFullYear(), 0, 1);
  return -Infinity;
}

function render() {
  for (const [id, v] of [['#mode', mode], ['#period', period]])
    document.querySelectorAll(id + ' button').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === v));

  const last = db.tacos.length ? Math.max(...db.tacos.map(t => t.at)) : null;
  const shame = $('#shame'); shame.replaceChildren();
  if (last == null) shame.append('Aquí aún no ha comido nadie. Sospechoso.');
  else {
    const n = Math.max(0, Math.round((day(new Date()) - day(new Date(last))) / 864e5));
    shame.append(el('b', '', n), n === 1 ? ' día sin tacos franceses' : ' días sin tacos franceses');
  }

  const from = since(period), tacos = db.tacos.filter(t => t.at >= from);
  const rows = db.people.map(p => {
    const mine = tacos.filter(t => t.who === p.id);
    return { p, n: mine.length, hate: mine.length ? mine.reduce((s, t) => s + t.hate, 0) / mine.length : 0 };
  }).sort((a, b) => mode === 'tacos' ? b.n - a.n || b.hate - a.hate : b.hate - a.hate || b.n - a.n);
  const val = r => mode === 'tacos' ? r.n : r.hate;
  const max = Math.max(...rows.map(val), 0);
  const rank = $('#rank'); rank.replaceChildren();
  if (!rows.length) rank.append(el('li', 'empty', 'Apunta a la gente de la mesa para empezar.'));
  for (const r of rows) {
    const li = el('li', max && val(r) === max ? 'king' : ''), name = el('span', 'name', r.p.name);
    if (li.className) name.prepend(svg('crown', 'mini'));
    const bar = el('span', 'bar'), fill = el('i'); fill.style.width = max ? val(r) / max * 100 + '%' : 0; bar.append(fill);
    li.append(name, el('span', 'score', num(val(r))), bar, el('span', 'sub', mode === 'tacos' ? (r.n ? `Odio medio ${num(r.hate)}` : 'Limpio. De momento') : plural(r.n)));
    rank.append(li);
  }

  const spent = tacos.reduce((s, t) => s + t.price, 0), count = {};
  tacos.forEach(t => count[t.taco] = (count[t.taco] || 0) + 1);
  const fav = MENU.filter(m => count[m.id]).sort((a, b) => count[b.id] - count[a.id])[0];
  $('#bill').replaceChildren(...[
    ['Tacos entre todos', tacos.length], ['El más pedido', fav?.name ?? 'Ninguno'],
    ['Odio medio', tacos.length ? num(tacos.reduce((s, t) => s + t.hate, 0) / tacos.length) + ' / 10' : '0'], ['Total', eur(spent)],
  ].map(([k, v]) => { const d = el('div'); d.append(el('dt', '', k), el('dd', '', v)); return d; }));

  const feed = $('#feed'); feed.replaceChildren();
  const latest = [...db.tacos].sort((a, b) => b.at - a.at).slice(0, 30);
  if (!latest.length) feed.append(el('li', 'empty', 'El papel está limpio. El primer taco saldrá aquí.'));
  for (const t of latest) {
    const li = el('li'), who = db.people.find(p => p.id === t.who)?.name ?? '?', m = MENU.find(m => m.id === t.taco), txt = el('div');
    const line = el('p'); line.append(el('b', '', who), t.taco === 'otro' ? ' se montó uno a su gusto' : ` se comió un ${m?.name ?? 'taco'}`); txt.append(line);
    if (t.note) txt.append(el('p', 'note', `«${t.note}»`));
    txt.append(el('p', 'sub', `${new Date(t.at).toLocaleString('es-ES', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}, odio ${t.hate}/10`));
    const del = el('button', 'x', '×'); del.type = 'button'; del.setAttribute('aria-label', `Borrar el taco de ${who}`);
    del.onclick = () => attempt(() => { store.removeTaco(t.id); toast('Taco borrado', () => store.addTaco(t)); });
    li.append(txt, del); feed.append(li);
  }

  $('#plist').replaceChildren(...db.people.map(p => {
    const li = el('li', '', p.name), b = el('button', '', 'Quitar'), n = db.tacos.filter(t => t.who === p.id).length; b.type = 'button'; b.setAttribute('aria-label', 'Quitar a ' + p.name);
    b.onclick = () => { if (!n || confirm(`¿Quitar a ${p.name}? También se borra${n === 1 ? '' : 'n'} ${plural(n)}.`)) attempt(() => store.removePerson(p.id)); };
    li.append(b); return li;
  }));
}

const attempt = f => { try { f(); return true; } catch { toast('No se ha podido guardar. Mira si el navegador está en modo privado o sin espacio.'); return false; } };

let timer;
function toast(msg, undo) {
  const t = $('#toast'), b = t.querySelector('button');
  t.querySelector('span').textContent = msg; b.hidden = !undo;
  b.onclick = () => { t.classList.remove('on'); attempt(undo); };
  t.classList.add('on'); clearTimeout(timer); timer = setTimeout(() => t.classList.remove('on'), 5000);
}

const radio = (name, value, checked) => { const i = el('input'); Object.assign(i, { type: 'radio', name, value, checked, required: true }); return i; };
MENU.forEach((m, i) => {
  const l = el('label'), body = el('span', 'item'), price = el('span', 'price');
  body.append(el('span', 'mname', m.name), el('span', 'what', m.what)); price.append(svg('splat', 'splat'), el('b', '', m.price ? eur(m.price) : '? €'));
  l.append(radio('taco', m.id, !i), body, price); $('#menu').append(l);
});
const f = $('#f-taco');
function sync() {
  $('#hate-out').textContent = `${f.hate.value}: ${HATE[f.hate.value - 1]}`;
  $('#price-row').hidden = f.price.disabled = f.taco.value !== 'otro';
}
f.addEventListener('input', sync);

function openForm() {
  if (!db.people.length) { openTaco = true; return $('#dlg-people').showModal(); }
  let me = null; try { me = localStorage.getItem('tacos-yo'); } catch { /* sin almacenamiento */ }
  f.reset();
  $('#who').replaceChildren(...db.people.map(p => { const l = el('label'); l.append(radio('who', p.id, p.id === me || db.people.length === 1), el('span', '', p.name)); return l; }));
  const n = new Date(); f.at.value = f.at.max = new Date(n - n.getTimezoneOffset() * 6e4).toISOString().slice(0, 16);
  sync(); $('#dlg-taco').showModal(); $('#dlg-taco').scrollTop = 0;
}
$('#add').onclick = openForm;
$('#people').onclick = () => $('#dlg-people').showModal();
$('#dlg-people').addEventListener('close', () => { if (openTaco) { openTaco = false; if (db.people.length) openForm(); } });
document.querySelectorAll('[data-close]').forEach(b => b.onclick = () => b.closest('dialog').close());
document.querySelectorAll('dialog').forEach(d => d.addEventListener('click', e => { if (e.target === d) d.close(); }));

f.onsubmit = e => {
  e.preventDefault();
  const d = new FormData(f), m = MENU.find(m => m.id === d.get('taco')); let tid;
  if (!attempt(() => {
    tid = store.addTaco({ who: d.get('who'), taco: m.id, price: m.price ?? Number(d.get('price')), hate: Number(d.get('hate')), note: d.get('note').trim(), at: +new Date(d.get('at')) });
    localStorage.setItem('tacos-yo', d.get('who'));
  })) return;
  $('#dlg-taco').close(); navigator.vibrate?.(60);
  toast('Taco apuntado', () => store.removeTaco(tid));
};
$('#f-person').onsubmit = e => {
  e.preventDefault();
  const i = $('#pname'), name = i.value.trim(), dup = db.people.some(p => p.name.toLowerCase() === name.toLowerCase());
  $('#perr').textContent = !name ? 'Escribe un nombre.' : dup ? `${name} ya está en la mesa.` : '';
  if (name && !dup && attempt(() => store.addPerson(name))) i.value = '';
  i.focus();
};
$('#mode').onclick = e => { if (e.target.dataset.v) { mode = e.target.dataset.v; render(); } };
$('#period').onclick = e => { if (e.target.dataset.v) { period = e.target.dataset.v; render(); } };
document.addEventListener('visibilitychange', () => { if (!document.hidden) render(); });
store.subscribe(d => { db = d; render(); });
