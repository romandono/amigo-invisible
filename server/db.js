import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';

const DB_PATH = './data/sorteos.json';

let cache = null;

async function leer() {
  if (cache) return cache;
  try {
    const raw = await readFile(DB_PATH, { encoding: 'utf-8' });
    cache = JSON.parse(raw);
  } catch {
    cache = { sorteos: [] };
  }
  return cache;
}

async function guardar() {
  const dir = DB_PATH.split('/').slice(0, -1).join('/');
  try { await mkdir(dir, { recursive: true }); } catch {}
  await writeFile(DB_PATH, JSON.stringify(cache, null, 2));
  cache = null;
}

export async function crearSorteo(participantes, publicUrl = '') {
  const db = await leer();
  const nombres = participantes.map(p => p.nombre);

  if (nombres.length < 3) {
    return { error: 'Se necesitan al menos 3 participantes' };
  }

  let shuffled, valido;
  for (let intento = 0; intento < 100; intento++) {
    shuffled = [...nombres];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    valido = true;
    for (let i = 0; i < nombres.length; i++) {
      if (nombres[i] === shuffled[i]) { valido = false; break; }
    }
    if (valido) break;
  }

  if (!valido) return { error: 'No se pudo generar el sorteo' };

  const mapaDatos = Object.fromEntries(participantes.map(p => [p.nombre, p]));
  const sorteo = {
    id: randomUUID(),
    creado: new Date().toISOString(),
    asignaciones: nombres.map((dador, i) => ({
      dador,
      receptor: shuffled[i],
      uuid: randomUUID(),
    })),
  };

  db.sorteos.push(sorteo);
  await guardar();

  const base = publicUrl.replace(/\/+$/, '');
  const links = sorteo.asignaciones.map(a => ({
    nombre: a.dador,
    receptor: a.receptor,
    url: base ? `${base}/r/${a.uuid}` : `/r/${a.uuid}`,
  }));

  return { sorteoId: sorteo.id, links };
}

export async function getAsignacionPorUUID(uuid) {
  const db = await leer();
  for (const sorteo of db.sorteos) {
    for (const a of sorteo.asignaciones) {
      if (a.uuid === uuid) return a;
    }
  }
  return null;
}

export async function resetearDatos() {
  cache = { sorteos: [] };
  await guardar();
}