/**
 * Amigo Invisible — lógica compartida (cliente)
 * Se carga como /js/amigo.js
 */

const STORAGE_KEY = 'amigo-invisible-participantes';

window.getParticipantes = function () {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch { return []; }
};

window.guardarParticipantes = function (lista) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(lista));
};

window.agregarParticipante = function (nombre) {
  const lista = window.getParticipantes();
  const n = nombre.trim();
  if (!n) return { ok: false, error: 'Escribe un nombre' };
  if (lista.some(p => p.nombre.toLowerCase() === n.toLowerCase())) {
    return { ok: false, error: `"${n}" ya está en la lista` };
  }
  lista.push({ nombre: n });
  window.guardarParticipantes(lista);
  return { ok: true };
};

window.eliminarParticipante = function (nombre) {
  const lista = window.getParticipantes().filter(p => p.nombre !== nombre);
  window.guardarParticipantes(lista);
};

window.resetearParticipantes = function () {
  localStorage.removeItem(STORAGE_KEY);
};

// --- Sorteo ---

function shuffle(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

window.realizarSorteo = function () {
  const participantes = window.getParticipantes();
  if (participantes.length < 3) {
    return { error: 'Se necesitan al menos 3 participantes' };
  }

  const nombres = participantes.map(p => p.nombre);
  const datosMap = Object.fromEntries(participantes.map(p => [p.nombre, p]));

  for (let intento = 0; intento < 100; intento++) {
    const shuffled = shuffle([...nombres]);
    let valido = true;
    for (let i = 0; i < nombres.length; i++) {
      if (nombres[i] === shuffled[i]) { valido = false; break; }
    }
    if (valido) {
      const asignaciones = nombres.map((dador, i) => ({
        dador,
        receptor: shuffled[i],
        pista: datosMap[shuffled[i]]?.pista,
      }));
      localStorage.setItem('amigo-invisible-sorteo', JSON.stringify(asignaciones));
      localStorage.setItem('amigo-invisible-sorteo-activo', 'true');
      return { asignaciones };
    }
  }
  return { error: 'No se pudo generar el sorteo. Intenta de nuevo.' };
};

window.getSorteo = function () {
  try {
    const raw = localStorage.getItem('amigo-invisible-sorteo');
    return raw ? JSON.parse(raw) : null;
  } catch { return null; }
};

window.estaSorteado = function () {
  return localStorage.getItem('amigo-invisible-sorteo-activo') === 'true';
};

window.getAsignacion = function (persona) {
  const sorteo = window.getSorteo();
  if (!sorteo) return null;
  return sorteo.find(a => a.dador === persona);
};

window.resetearSorteo = function () {
  localStorage.removeItem('amigo-invisible-sorteo');
  localStorage.removeItem('amigo-invisible-sorteo-activo');
};