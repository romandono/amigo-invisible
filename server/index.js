import express from 'express';
import { readFileSync } from 'node:fs';
import { crearSorteo, getAsignacionPorUUID } from './db.js';

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const HOST = process.env.HOST || '127.0.0.1';
const PUBLIC_URL = process.env.PUBLIC_URL || '';

const MAX_PARTICIPANTES = 100;
const MAX_NOMBRE = 60;
const MAX_PISTA = 200;

app.set('trust proxy', 'loopback');
app.use(express.json({ limit: '20kb' }));

// ─── Rate limit (in-memory, per IP) ───
const RATE_WINDOW_MS = 15 * 60 * 1000;
const RATE_MAX = 10;
const hits = new Map();

function rateLimit(req, res, next) {
  const now = Date.now();
  const entry = hits.get(req.ip);
  if (!entry || now - entry.start > RATE_WINDOW_MS) {
    hits.set(req.ip, { start: now, count: 1 });
    return next();
  }
  entry.count++;
  if (entry.count > RATE_MAX) {
    res.set('Retry-After', String(Math.ceil((entry.start + RATE_WINDOW_MS - now) / 1000)));
    return res.status(429).json({ error: 'Demasiados sorteos seguidos. Prueba de nuevo en un rato.' });
  }
  next();
}

setInterval(() => {
  const now = Date.now();
  for (const [ip, entry] of hits) {
    if (now - entry.start > RATE_WINDOW_MS) hits.delete(ip);
  }
}, RATE_WINDOW_MS).unref();

// ─── Validation ───
function validarParticipantes(input) {
  if (!Array.isArray(input) || input.length < 3) {
    return { error: 'Se necesitan al menos 3 participantes' };
  }
  if (input.length > MAX_PARTICIPANTES) {
    return { error: `Máximo ${MAX_PARTICIPANTES} participantes` };
  }

  const vistos = new Set();
  const participantes = [];
  for (const p of input) {
    const nombre = typeof p?.nombre === 'string' ? p.nombre.trim() : '';
    if (!nombre) return { error: 'Todos los participantes necesitan un nombre' };
    if (nombre.length > MAX_NOMBRE) return { error: `Nombre demasiado largo: "${nombre.slice(0, 20)}…"` };

    const clave = nombre.toLowerCase();
    if (vistos.has(clave)) return { error: `Nombre repetido: "${nombre}"` };
    vistos.add(clave);

    participantes.push({ nombre });
  }
  return { participantes };
}

// ─── Helper: URL absoluta ───
function urlAbsoluta(ruta, req) {
  if (PUBLIC_URL) return PUBLIC_URL + ruta;
  const proto = req.headers['x-forwarded-proto'] || 'http';
  const host = req.headers['x-forwarded-host'] || req.headers['host'] || 'localhost:3000';
  return `${proto}://${host}${ruta}`;
}

// ─── API: crear sorteo ───
app.post('/api/sorteo', rateLimit, async (req, res) => {
  const { participantes, error } = validarParticipantes(req.body?.participantes);
  if (error) {
    return res.status(400).json({ error });
  }

  const result = await crearSorteo(participantes);
  if (result.error) {
    return res.status(500).json({ error: result.error });
  }

  const links = result.links.map(l => ({
    nombre: l.nombre,
    receptor: l.receptor,
    url: urlAbsoluta(l.url, req),
  }));

  res.json({ sorteoId: result.sorteoId, links });
});

// ─── Ruta de revelación por UUID ───
app.get('/r/:uuid', async (req, res) => {
  const asignacion = await getAsignacionPorUUID(req.params.uuid);
  if (!asignacion) {
    return res.status(404).send(renderPagina('No encontrado', '<p>Este enlace no es válido o el sorteo fue reiniciado.</p>'));
  }

  const html = renderPagina('Tu Amigo Invisible 🎁', `
    <div class="hero">
      <span class="hero-emoji">🎁</span>
      <h1>${escapeHtml(asignacion.dador)}, tu amigo invisible es…</h1>
    </div>
    <div class="card" style="text-align:center">
      <div class="resultado-revelacion">
        <span class="emoji">🎅</span>
        <div class="receptor">${escapeHtml(asignacion.receptor)}</div>
        <p class="hint-secreto">Muéstrale esto solo a ti 🤫</p>
      </div>
      <p class="footer-hint">No compartas este enlace con nadie 😉</p>
    </div>
  `);
  res.send(html);
});

// ─── Archivos estáticos ───
app.use(express.static('dist'));

// ─── Fallback SPA ───
app.use((req, res) => {
  if (req.method !== 'GET') return res.status(405).end();
  try {
    const content = readFileSync('dist/index.html', 'utf-8');
    res.send(content);
  } catch {
    res.status(404).send('Not found');
  }
});

// ─── Inicio ───
app.listen(PORT, () => {
  console.log(`🎅 Amigo Invisible corriendo en http://${HOST}:${PORT}`);
  if (PUBLIC_URL) console.log(`   Público: ${PUBLIC_URL}`);
});

// ─── Helpers ───
function escapeHtml(s) {
  return s ? s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;') : '';
}

function renderPagina(titulo, body) {
  return `<!DOCTYPE html>
<html lang="es"><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${escapeHtml(titulo)}</title>
<link rel="stylesheet" href="/css/global.css">
<link rel="icon" href="data:image/svg+xml,<svg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 100 100%22><text y=%22.9em%22 font-size=%2290%22>🎁</text></svg>">
</head><body>
<div id="snow"></div>
<div class="container">
${body}
</div>
<script>
(function snow(){for(var c=document.getElementById('snow'),i=0;i<40;i++){var f=document.createElement('div');f.className='snowflake';f.style.left=Math.random()*100+'%';f.style.width=f.style.height=(3+Math.random()*5)+'px';f.style.animationDuration=(6+Math.random()*10)+'s';f.style.animationDelay=Math.random()*10+'s';f.style.opacity=0.3+Math.random()*0.5;c.appendChild(f)}})();
</script>
</body></html>`;
}