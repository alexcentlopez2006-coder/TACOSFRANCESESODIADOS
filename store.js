// Único sitio que sabe dónde se guardan los datos. Ahora: este dispositivo.
// Para compartirlos entre móviles basta con reimplementar estas funciones.
const KEY = 'tacos-odiados-v1';
const listeners = new Set();
let data = read();

function read() {
  try {
    const d = JSON.parse(localStorage.getItem(KEY));
    if (Array.isArray(d?.people) && Array.isArray(d?.tacos)) return d;
  } catch { /* datos corruptos o sin permiso: empezamos vacío */ }
  return { people: [], tacos: [] };
}
function commit(next) {
  localStorage.setItem(KEY, JSON.stringify(next)); // si falla, no tocamos la memoria
  data = next;
  listeners.forEach(f => f(data));
}
const id = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

export const subscribe = f => { listeners.add(f); f(data); };
export const addPerson = name => { data = read(); commit({ ...data, people: [...data.people, { id: id(), name }] }); };
export const removePerson = pid => { data = read(); commit({ people: data.people.filter(p => p.id !== pid), tacos: data.tacos.filter(t => t.who !== pid) }); };
export const addTaco = t => { data = read(); const taco = { ...t, id: id() }; commit({ ...data, tacos: [...data.tacos, taco] }); return taco.id; };
export const removeTaco = tid => { data = read(); commit({ ...data, tacos: data.tacos.filter(t => t.id !== tid) }); };
addEventListener('storage', e => { if (e.key === KEY) { data = read(); listeners.forEach(f => f(data)); } });
