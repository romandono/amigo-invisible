import express from 'express';
import { readFileSync } from 'node:fs';
import { crearSorteo, getAsignacionPorUUID } from './db.js';

const app = express();
const PORT = process.env.PORT || 3000;

// ─── Parseo ───
app.use(express.json());

// ─── API: crear sorteo ───
app.post('/api/sorteo', async (req, res) => {
  const { participantes } = req.body;
  if (!Array.isArray(participantes) || participantes.length < 3) {
    return res.status(400).json({ error: 'Se necesitan al menos 3 participantes' });
  }

  const result = await crearSorteo(participantes);
  if (result.error) {
    return res.status(500).json({ error: result.error });
  }

  res.json({ sorteoId: result.sorteoId, links: result.links });
});

// ─── Ruta de revelación por UUID ───
app.get('/r/:uuid', async (req, res) => {
  const asignacion = await getAsignacionPorUUID(req.params.uuid);
  if (!asignacion) {
    return res.status(404).send(renderPagina('No encontrado', '<p>Este link no es válido o el sorteo fue reiniciado.</p>'));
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
        <p class="hint-secreto">Mostrale esto solo a vos 🤫</p>
      </div>
      <p class="footer-hint">No compartas este link con nadie 😉</p>
    </div>
  `);
  res.send(html);
});

// ─── Archivos estáticos ───
app.use(express.static('dist'));

// ─── Fallback SPA: index.html para todo lo demás ───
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
  console.log(`🎅 Amigo Invisible corriendo en http://0.0.0.0:${PORT}`);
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
<div class="container">
${body}
</div>
</body></html>`;
}