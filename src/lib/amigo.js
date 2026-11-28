/**
 * Amigo Invisible — lógica compartida
 */

const STORAGE_KEY = 'amigo-invisible-participantes';

/** @returns {{ nombre: string, pista?: string }[]} */
export function getParticipantes() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function guardarParticipantes(lista) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(lista));
}

/**
 * Agrega un participante.
 * @returns {{ ok: boolean, error?: string }}
 */
export function agregarParticipante(nombre, pista) {
  const lista = getParticipantes();
  const n = nombre.trim();
  if (!n) return { ok: false, error: 'El nombre no puede estar vacío' };
  if (lista.some(p => p.nombre.toLowerCase() === n.toLowerCase())) {
    return { ok: false, error: `"${n}" ya está en la lista` };
  }
  lista.push({ nombre: n, pista: pista ? pista.trim() : undefined });
  guardarParticipantes(lista);
  return { ok: true };
}

export function eliminarParticipante(nombre) {
  const lista = getParticipantes().filter(p => p.nombre !== nombre);
  guardarParticipantes(lista);
}

export function resetearParticipantes() {
  localStorage.removeItem(STORAGE_KEY);
}

/**
 * Fisher-Yates shuffle in-place.
 */
function shuffle(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/**
 * Realiza el sorteo.
 * @returns {{ asignaciones: { dador: string, receptor: string }[], error?: string }}
 */
export function realizarSorteo() {
  const participantes = getParticipantes();
  if (participantes.length < 3) {
    return { asignaciones: [], error: 'Se necesitan al menos 3 participantes' };
  }

  const nombres = participantes.map(p => p.nombre);
  const datosMap = Object.fromEntries(participantes.map(p => [p.nombre, p]));

  let intentos = 0;
  const maxIntentos = 100;

  while (intentos < maxIntentos) {
    const shuffled = shuffle([...nombres]);
    // Verificar que nadie se asigne a sí mismo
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
      // Guardar sorteo en localStorage
      localStorage.setItem('amigo-invisible-sorteo', JSON.stringify(asignaciones));
      localStorage.setItem('amigo-invisible-sorteo-activo', 'true');
      return { asignaciones };
    }
    intentos++;
  }

  return { asignaciones: [], error: 'No se pudo generar el sorteo. Intentá de nuevo.' };
}

export function getSorteo() {
  try {
    const raw = localStorage.getItem('amigo-invisible-sorteo');
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function estaSorteado() {
  return localStorage.getItem('amigo-invisible-sorteo-activo') === 'true';
}

export function getAsignacion(persona) {
  const sorteo = getSorteo();
  if (!sorteo) return null;
  return sorteo.find(a => a.dador === persona);
}