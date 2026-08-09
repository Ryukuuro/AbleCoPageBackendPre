import 'dotenv/config';
import express, { Request, Response, NextFunction } from 'express';
import cors from 'cors';
import fs from 'fs';
import path from 'path';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import multer from 'multer';
import sharp from 'sharp';
import axios from 'axios';
import rateLimit from 'express-rate-limit';
import { randomUUID } from 'crypto';
import { db, run, get, all } from './db';
import { initStorage, isStorageAvailable, putObject, getObject, APP_NAME } from './storage';

const app = express();
const PORT = Number(process.env.PORT) || 8001;
const JWT_SECRET = process.env.JWT_SECRET || 'ClaveSecretaTacticaMilitar2026';

// --- Auth request typing ---
interface TokenPayload {
  id: number;
  usuario: string;
  rol: 'owner' | 'oficial';
}
interface AuthRequest extends Request {
  usuario?: TokenPayload;
}

app.use(cors());
app.use(express.json());

// Uploads live under /api/uploads so the Kubernetes ingress routes them to this backend.
const uploadsDir = path.join(__dirname, '..', 'public', 'uploads');
if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true });
// Local static serves the seeded/demo images; the fallback route below serves
// object-storage-backed uploads (which persist across deploys).
app.use('/api/uploads', express.static(uploadsDir));
app.get('/api/uploads/:name', async (req: Request, res: Response) => {
  try {
    const { data, contentType } = await getObject(`${APP_NAME}/uploads/${req.params.name}`);
    res.set('Content-Type', contentType);
    res.set('Cache-Control', 'public, max-age=86400');
    res.send(data);
  } catch {
    res.status(404).end();
  }
});

// --- Rate limiting shield for login ---
const loginLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Demasiados intentos de acceso. Evasion tactica activada. Intenta en 10 minutos.' },
});

// --- Multer (memory storage, sharp processes the buffer) ---
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024 } });

// --- Database bootstrap ---
async function initDb() {
  await run('PRAGMA foreign_keys = ON');

  await run(`CREATE TABLE IF NOT EXISTS usuarios (
    id INTEGER PRIMARY KEY AUTOINCREMENT, usuario TEXT UNIQUE, password_hash TEXT, rol TEXT
  )`);

  await run(`CREATE TABLE IF NOT EXISTS miembros (
    id INTEGER PRIMARY KEY AUTOINCREMENT, nombre TEXT, rango TEXT, unidad TEXT, foto_url TEXT
  )`);

  await run(`CREATE TABLE IF NOT EXISTS medallas (
    id INTEGER PRIMARY KEY AUTOINCREMENT, nombre TEXT, categoria TEXT, imagen_thumb TEXT,
    imagen_full TEXT, marco TEXT, efecto TEXT, tier TEXT, descripcion TEXT
  )`);

  await run(`CREATE TABLE IF NOT EXISTS logros (
    id INTEGER PRIMARY KEY AUTOINCREMENT, miembro_id INTEGER, medalla_id INTEGER,
    otorgado_por_usuario_id INTEGER, motivo TEXT, fecha DATE DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(miembro_id) REFERENCES miembros(id) ON DELETE CASCADE,
    FOREIGN KEY(medalla_id) REFERENCES medallas(id) ON DELETE CASCADE,
    FOREIGN KEY(otorgado_por_usuario_id) REFERENCES usuarios(id)
  )`);

  await run(`CREATE TABLE IF NOT EXISTS auditoria (
    id INTEGER PRIMARY KEY AUTOINCREMENT, usuario_id INTEGER, accion TEXT, detalles TEXT,
    fecha DATE DEFAULT CURRENT_TIMESTAMP, FOREIGN KEY(usuario_id) REFERENCES usuarios(id)
  )`);

  await run(`CREATE TABLE IF NOT EXISTS ajustes (
    clave TEXT PRIMARY KEY, valor TEXT
  )`);

  // Add the medal lore column for pre-existing databases (no-op if it exists).
  await run('ALTER TABLE medallas ADD COLUMN descripcion TEXT').catch(() => {});

  // Migrate legacy /uploads/ paths to /api/uploads/ so ingress routing works.
  await run("UPDATE miembros SET foto_url = '/api' || foto_url WHERE foto_url LIKE '/uploads/%'");
  await run("UPDATE medallas SET imagen_thumb = '/api' || imagen_thumb WHERE imagen_thumb LIKE '/uploads/%'");
  await run("UPDATE medallas SET imagen_full = '/api' || imagen_full WHERE imagen_full LIKE '/uploads/%'");

  // Seed users (idempotent) from env.
  const ownerUser = process.env.OWNER_USER || 'owner';
  const ownerPass = process.env.OWNER_PASSWORD || 'OwnerArma3_2026!';
  const oficialUser = process.env.OFICIAL_USER || 'oficial1';
  const oficialPass = process.env.OFICIAL_PASSWORD || 'OficialArma3_2026!';

  await upsertUser(ownerUser, ownerPass, 'owner');
  await upsertUser(oficialUser, oficialPass, 'oficial');

  await seedDemo();
}

async function seedDemo() {
  const count = await get<{ c: number }>('SELECT COUNT(*) as c FROM miembros');
  if (count && count.c > 0) return;

  const photos = [
    '/api/uploads/miembro-1785958402576-262439015.png',
    '/api/uploads/miembro-1785961356983-534023980.png',
    '/api/uploads/miembro-1785962698830-353284062.png',
  ];
  const roster: [string, string, string, string][] = [
    ['VORTEX-1', 'Capitan (O-3)', 'HQSec', photos[0]],
    ['REAPER-6', 'Teniente (O-1)', 'Alpha', photos[1]],
    ['GHOST-2', 'Sargento (E-5)', 'Bravo', photos[2]],
    ['VIPER-3', 'Cabo (E-4)', 'Charlie', ''],
    ['NOMAD-4', 'Sargento (E-6)', 'Recon', ''],
    ['RAVEN-5', 'Soldado (E-3)', 'Delta', ''],
    ['HAVOC-7', 'Cabo (E-4)', 'Soar', ''],
    ['SABER-8', 'Soldado (E-2)', 'Echo', ''],
  ];
  const memberIds: number[] = [];
  for (const [nombre, rango, unidad, foto] of roster) {
    const r = await run('INSERT INTO miembros (nombre, rango, unidad, foto_url) VALUES (?, ?, ?, ?)', [nombre, rango, unidad, foto]);
    memberIds.push(r.lastID);
  }

  const medalImgs = [
    ['/api/uploads/medalla-thumb-1785961403579-708858094.png', '/api/uploads/medalla-full-1785961403579-708858094.png'],
    ['/api/uploads/medalla-thumb-1785962683647-984501499.png', '/api/uploads/medalla-full-1785962683647-984501499.png'],
  ];
  const medals: [string, string, string, string, string, string][] = [
    ['Corazon de Combate', 'Campaña', 'Oro', 'Fuego', '4', 'Otorgada a quienes resultaron heridos en accion sin abandonar su puesto. El maximo simbolo de sacrificio de la unidad.'],
    ['Tirador de Elite', 'Tirador', 'Plata', 'Brillo', '3', 'Reconoce precision letal sostenida y disciplina de fuego bajo condiciones adversas.'],
    ['Cruz de Valor', 'Liderazgo', 'Oro', 'Brillo', '3', 'Concedida por actos de mando decisivos que cambiaron el curso de una operacion.'],
    ['Estrella de Servicio', 'Campaña', 'Bronce', 'Ninguno', '2', 'Conmemora la participacion completa en una campaña oficial de la compañia.'],
    ['Insignia de Recluta', 'Campaña', 'Bronce', 'Ninguno', '1', 'Marca la graduacion del curso basico e ingreso formal a Able Company.'],
  ];
  const medalIds: number[] = [];
  for (let i = 0; i < medals.length; i++) {
    const [nombre, categoria, marco, efecto, tier, descripcion] = medals[i];
    const [thumb, full] = medalImgs[i % medalImgs.length];
    const r = await run(
      'INSERT INTO medallas (nombre, categoria, imagen_thumb, imagen_full, marco, efecto, tier, descripcion) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      [nombre, categoria, thumb, full, marco, efecto, tier, descripcion]
    );
    medalIds.push(r.lastID);
  }

  const awards: [number, number, string][] = [
    [0, 0, 'Por liderazgo excepcional durante la Operacion Tormenta.'],
    [0, 2, 'Coordinacion tactica bajo fuego enemigo.'],
    [1, 1, 'Precision sostenida en 3 despliegues consecutivos.'],
    [1, 3, 'Servicio continuo en la campaña de invierno.'],
    [2, 1, 'Cobertura de francotirador decisiva.'],
    [3, 4, 'Finalizacion del curso de reclutamiento.'],
    [4, 2, 'Reconocimiento avanzado en territorio hostil.'],
  ];
  for (const [mi, mdi, motivo] of awards) {
    await run('INSERT INTO logros (miembro_id, medalla_id, otorgado_por_usuario_id, motivo) VALUES (?, ?, ?, ?)', [memberIds[mi], medalIds[mdi], 1, motivo]);
  }
}

async function upsertUser(usuario: string, password: string, rol: string) {
  const existing = await get<{ id: number }>('SELECT id FROM usuarios WHERE usuario = ?', [usuario]);
  const hash = await bcrypt.hash(password, 10);
  if (!existing) {
    await run('INSERT INTO usuarios (usuario, password_hash, rol) VALUES (?, ?, ?)', [usuario, hash, rol]);
  } else {
    await run('UPDATE usuarios SET password_hash = ?, rol = ? WHERE id = ?', [hash, rol, existing.id]);
  }
}

function registrarAuditoria(usuario_id: number, accion: string, detalles: string) {
  run('INSERT INTO auditoria (usuario_id, accion, detalles) VALUES (?, ?, ?)', [usuario_id, accion, detalles]).catch(() => {});
}

async function getAjuste(clave: string): Promise<string | null> {
  const row = await get<{ valor: string }>('SELECT valor FROM ajustes WHERE clave = ?', [clave]);
  return row ? row.valor : null;
}
async function setAjuste(clave: string, valor: string) {
  await run('INSERT INTO ajustes (clave, valor) VALUES (?, ?) ON CONFLICT(clave) DO UPDATE SET valor = excluded.valor', [clave, valor]);
}

const MEMBER_AGG = `
  SELECT m.*, COUNT(l.id) as total_medallas, MAX(CAST(med.tier AS INTEGER)) as medalla_rara
  FROM miembros m
  LEFT JOIN logros l ON m.id = l.miembro_id
  LEFT JOIN medallas med ON l.medalla_id = med.id`;

// --- Middlewares ---
const verificarToken = (req: AuthRequest, res: Response, next: NextFunction) => {
  const authHeader = req.headers['authorization'];
  if (!authHeader) return res.status(401).json({ error: 'Acceso denegado.' });
  try {
    req.usuario = jwt.verify(authHeader.replace('Bearer ', ''), JWT_SECRET) as TokenPayload;
    next();
  } catch {
    res.status(401).json({ error: 'Token invalido.' });
  }
};

const soloOwner = (req: AuthRequest, res: Response, next: NextFunction) => {
  if (req.usuario?.rol !== 'owner') return res.status(403).json({ error: 'Exclusivo para Owner.' });
  next();
};

// Resize with sharp, upload the PNG to object storage; fall back to local disk
// if storage is unavailable. Always returns a /api/uploads/<name> URL.
async function storeImage(
  buffer: Buffer,
  opts: { w: number; h: number; fit: keyof sharp.FitEnum }
): Promise<string> {
  const png = await sharp(buffer).resize(opts.w, opts.h, { fit: opts.fit }).toFormat('png').toBuffer();
  const name = `${randomUUID()}.png`;
  if (isStorageAvailable() || (await initStorage())) {
    try {
      await putObject(`${APP_NAME}/uploads/${name}`, png, 'image/png');
      return `/api/uploads/${name}`;
    } catch {
      /* fall through to local disk */
    }
  }
  fs.writeFileSync(path.join(uploadsDir, name), png);
  return `/api/uploads/${name}`;
}

// --- Routes ---
app.get('/api/health', (_req, res) => res.json({ status: 'ok', engine: 'node-express-ts', service: 'fenix-tactical' }));

app.post('/api/login', loginLimiter, async (req: Request, res: Response) => {
  const { usuario, password, remember } = req.body;
  try {
    const user = await get<any>('SELECT * FROM usuarios WHERE usuario = ?', [usuario]);
    if (!user || !(await bcrypt.compare(password || '', user.password_hash))) {
      return res.status(401).json({ error: 'Credenciales invalidas.' });
    }
    const expiresIn = remember ? '30d' : '8h';
    const token = jwt.sign({ id: user.id, usuario: user.usuario, rol: user.rol }, JWT_SECRET, { expiresIn });
    registrarAuditoria(user.id, 'LOGIN', 'Inicio de sesion exitoso');
    res.json({ token, rol: user.rol, usuario: user.usuario });
  } catch (error) {
    console.error('[LOGIN_ERROR]', error);
    res.status(500).json({ error: 'Error interno de autenticacion.' });
  }
});

// Verify token (used by frontend to restore session)
app.get('/api/me', verificarToken, (req: AuthRequest, res: Response) => {
  res.json({ usuario: req.usuario!.usuario, rol: req.usuario!.rol });
});

// List members with medal aggregates
app.get('/api/miembros', async (req: Request, res: Response) => {
  const q = (req.query.q as string) || '';
  const page = Number(req.query.page) || 1;
  const limit = Number(req.query.limit) || 20;
  const offset = (page - 1) * limit;

  let query = `
    SELECT m.*,
           COUNT(l.id) as total_medallas,
           MAX(CAST(med.tier AS INTEGER)) as medalla_rara
    FROM miembros m
    LEFT JOIN logros l ON m.id = l.miembro_id
    LEFT JOIN medallas med ON l.medalla_id = med.id`;
  const params: any[] = [];
  if (q) {
    query += ' WHERE m.nombre LIKE ? OR m.unidad LIKE ? OR m.rango LIKE ?';
    params.push(`%${q}%`, `%${q}%`, `%${q}%`);
  }
  query += ' GROUP BY m.id ORDER BY medalla_rara DESC, total_medallas DESC LIMIT ? OFFSET ?';
  params.push(limit, offset);

  try {
    const rows = await all(query, params);
    res.json(rows);
  } catch {
    res.status(500).json({ error: 'Error al buscar tropas.' });
  }
});

// Create member (owner)
app.post('/api/miembros', verificarToken, soloOwner, upload.single('foto'), async (req: AuthRequest, res: Response) => {
  const { nombre, rango, unidad } = req.body;
  let foto_url = '';
  try {
    if (req.file) {
      foto_url = await storeImage(req.file.buffer, { w: 200, h: 200, fit: 'cover' });
    }
    const r = await run('INSERT INTO miembros (nombre, rango, unidad, foto_url) VALUES (?, ?, ?, ?)', [nombre, rango, unidad, foto_url]);
    registrarAuditoria(req.usuario!.id, 'ALTA_MIEMBRO', `Registrado: ${nombre} (${unidad})`);
    res.json({ id: r.lastID, nombre, foto_url });
  } catch {
    res.status(500).json({ error: 'Error al registrar miembro.' });
  }
});

// Edit member (any authenticated staff)
app.put('/api/miembros/:id', verificarToken, async (req: AuthRequest, res: Response) => {
  const { nombre, rango, unidad } = req.body;
  try {
    await run('UPDATE miembros SET nombre = ?, rango = ?, unidad = ? WHERE id = ?', [nombre, rango, unidad, req.params.id]);
    registrarAuditoria(req.usuario!.id, 'EDICION_MIEMBRO', `ID: ${req.params.id} -> ${nombre}, ${rango}, ${unidad}`);
    res.json({ mensaje: 'Expediente actualizado.' });
  } catch {
    res.status(500).json({ error: 'Error al actualizar datos.' });
  }
});

// Update an existing member's profile photo (staff)
app.put('/api/miembros/:id/foto', verificarToken, upload.single('foto'), async (req: AuthRequest, res: Response) => {
  if (!req.file) return res.status(400).json({ error: 'Foto requerida.' });
  try {
    const foto_url = await storeImage(req.file.buffer, { w: 200, h: 200, fit: 'cover' });
    const r = await run('UPDATE miembros SET foto_url = ? WHERE id = ?', [foto_url, req.params.id]);
    if (r.changes === 0) return res.status(404).json({ error: 'Operativo no encontrado.' });
    registrarAuditoria(req.usuario!.id, 'EDICION_FOTO', `Miembro ID: ${req.params.id}`);
    res.json({ foto_url });
  } catch {
    res.status(500).json({ error: 'Error al actualizar la foto.' });
  }
});

// Delete member + physical photo (owner)
app.delete('/api/miembros/:id', verificarToken, soloOwner, async (req: AuthRequest, res: Response) => {
  try {
    const row = await get<{ foto_url: string }>('SELECT foto_url FROM miembros WHERE id = ?', [req.params.id]);
    if (row?.foto_url?.startsWith('/api/uploads/')) {
      try { fs.unlinkSync(path.join(uploadsDir, path.basename(row.foto_url))); } catch {}
    }
    await run('DELETE FROM miembros WHERE id = ?', [req.params.id]);
    registrarAuditoria(req.usuario!.id, 'BAJA_MIEMBRO', `Miembro ID: ${req.params.id} eliminado`);
    res.json({ mensaje: 'Miembro eliminado' });
  } catch {
    res.status(500).json({ error: 'Error al eliminar.' });
  }
});

// Medal catalog
app.get('/api/medallas', async (_req: Request, res: Response) => {
  try {
    res.json(await all('SELECT * FROM medallas'));
  } catch {
    res.status(500).json({ error: 'Error interno' });
  }
});

// Forge medal (owner)
app.post('/api/medallas', verificarToken, soloOwner, upload.single('imagen'), async (req: AuthRequest, res: Response) => {
  const { nombre, categoria, marco, efecto, tier, descripcion } = req.body;
  if (!req.file) return res.status(400).json({ error: 'Imagen requerida.' });
  try {
    const thumb = await storeImage(req.file.buffer, { w: 150, h: 150, fit: 'cover' });
    const full = await storeImage(req.file.buffer, { w: 500, h: 500, fit: 'inside' });
    const r = await run(
      'INSERT INTO medallas (nombre, categoria, imagen_thumb, imagen_full, marco, efecto, tier, descripcion) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      [nombre, categoria, thumb, full, marco, efecto, tier, descripcion || '']
    );
    registrarAuditoria(req.usuario!.id, 'FORJA_MEDALLA', `Creada: ${nombre} (${categoria})`);
    res.json({ id: r.lastID, nombre });
  } catch {
    res.status(500).json({ error: 'Error procesando imagen.' });
  }
});

// Edit medal metadata (owner): nombre, categoria, marco, efecto, tier, lore.
app.put('/api/medallas/:id', verificarToken, soloOwner, async (req: AuthRequest, res: Response) => {
  const { nombre, categoria, marco, efecto, tier, descripcion } = req.body;
  try {
    const r = await run(
      'UPDATE medallas SET nombre = ?, categoria = ?, marco = ?, efecto = ?, tier = ?, descripcion = ? WHERE id = ?',
      [nombre, categoria, marco, efecto, tier, descripcion || '', req.params.id]
    );
    if (r.changes === 0) return res.status(404).json({ error: 'Medalla no encontrada.' });
    registrarAuditoria(req.usuario!.id, 'EDICION_MEDALLA', `Medalla ID: ${req.params.id} -> ${nombre} (T${tier})`);
    res.json({ mensaje: 'Medalla actualizada.' });
  } catch {
    res.status(500).json({ error: 'Error al actualizar medalla.' });
  }
});

// Replace an already-forged medal's image (owner)
app.put('/api/medallas/:id/imagen', verificarToken, soloOwner, upload.single('imagen'), async (req: AuthRequest, res: Response) => {
  if (!req.file) return res.status(400).json({ error: 'Imagen requerida.' });
  try {
    const thumb = await storeImage(req.file.buffer, { w: 150, h: 150, fit: 'cover' });
    const full = await storeImage(req.file.buffer, { w: 500, h: 500, fit: 'inside' });
    const r = await run('UPDATE medallas SET imagen_thumb = ?, imagen_full = ? WHERE id = ?', [thumb, full, req.params.id]);
    if (r.changes === 0) return res.status(404).json({ error: 'Medalla no encontrada.' });
    registrarAuditoria(req.usuario!.id, 'CAMBIO_IMAGEN_MEDALLA', `Medalla ID: ${req.params.id}`);
    res.json({ imagen_thumb: thumb, imagen_full: full });
  } catch {
    res.status(500).json({ error: 'Error al procesar la imagen.' });
  }
});

// Delete medal + physical images (owner)
app.delete('/api/medallas/:id', verificarToken, soloOwner, async (req: AuthRequest, res: Response) => {
  try {
    const row = await get<{ imagen_thumb: string; imagen_full: string }>('SELECT imagen_thumb, imagen_full FROM medallas WHERE id = ?', [req.params.id]);
    if (row) {
      for (const p of [row.imagen_thumb, row.imagen_full]) {
        if (p?.startsWith('/api/uploads/')) { try { fs.unlinkSync(path.join(uploadsDir, path.basename(p))); } catch {} }
      }
    }
    await run('DELETE FROM medallas WHERE id = ?', [req.params.id]);
    registrarAuditoria(req.usuario!.id, 'BORRADO_MEDALLA', `Medalla ID: ${req.params.id} eliminada`);
    res.json({ mensaje: 'Medalla eliminada.' });
  } catch {
    res.status(500).json({ error: 'Error al borrar.' });
  }
});

// Award medal
app.post('/api/otorgar-medalla', verificarToken, async (req: AuthRequest, res: Response) => {
  const { miembro_id, medalla_id, motivo } = req.body;
  try {
    await run(
      'INSERT INTO logros (miembro_id, medalla_id, otorgado_por_usuario_id, motivo) VALUES (?, ?, ?, ?)',
      [miembro_id, medalla_id, req.usuario!.id, motivo || 'Por valor y servicio destacado.']
    );
    
    const row = await get<any>(
      'SELECT m.nombre as mn, med.nombre as medn, med.tier, med.imagen_full FROM miembros m, medallas med WHERE m.id = ? AND med.id = ?',
      [miembro_id, medalla_id]
    );

    // Transmisión táctica a Discord con mención y el embed visual de la medalla
    const webhookUrl = process.env.DISCORD_WEBHOOK_URL || process.env.DISCORD_MEDAL_WEBHOOK;
    if (row && webhookUrl) {
      // Si la URL de la imagen es relativa (ej: /api/uploads/...), le anteponemos el host o dominio base si es necesario, 
      // o Discord la tomará si tu app es accesible públicamente.
      const imagenMedalla = row.imagen_full.startsWith('http') 
        ? row.imagen_full 
        : `https://${req.get('host') || 'localhost:8001'}${row.imagen_full}`;

      const payload = {
        content: `El miembro **@${row.mn}** ha recibido la medalla de **${row.medn}** con honores.`,
        embeds: [
          {
            title: "🖼️ Registro Fotográfico de Condecoración",
            image: {
              url: imagenMedalla
            },
            color: 0xd4af37 // Dorado táctico
          }
        ]
      };

      axios.post(webhookUrl, payload).catch((err) => {
        console.error('[DISCORD_WEBHOOK_ERROR]', err.message);
      });
    }

    registrarAuditoria(req.usuario!.id, 'CONDECORACION', `Medalla ID ${medalla_id} a Miembro ID ${miembro_id}`);
    res.json({ mensaje: 'Otorgada.' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error al otorgar.' });
  }
});

// Member medals
app.get('/api/miembros/:id/medallas', async (req: Request, res: Response) => {
  try {
    const rows = await all(
      'SELECT m.*, l.id as logro_id, l.motivo, l.fecha FROM logros l JOIN medallas m ON l.medalla_id = m.id WHERE l.miembro_id = ? ORDER BY CAST(m.tier AS INTEGER) DESC',
      [req.params.id]
    );
    res.json(rows);
  } catch {
    res.json([]);
  }
});

// Update award reason (the endpoint the old frontend expected but server.js never had)
app.put('/api/logros/:id/motivo', verificarToken, async (req: AuthRequest, res: Response) => {
  const { motivo } = req.body;
  try {
    await run('UPDATE logros SET motivo = ? WHERE id = ?', [motivo, req.params.id]);
    registrarAuditoria(req.usuario!.id, 'EDICION_MOTIVO', `Logro ID: ${req.params.id}`);
    res.json({ mensaje: 'Motivo actualizado.' });
  } catch {
    res.status(500).json({ error: 'Error al actualizar motivo.' });
  }
});

// Remove award
app.delete('/api/logros/:id', verificarToken, async (req: AuthRequest, res: Response) => {
  try {
    await run('DELETE FROM logros WHERE id = ?', [req.params.id]);
    registrarAuditoria(req.usuario!.id, 'RETIRO_MEDALLA', `Logro ID: ${req.params.id} eliminado`);
    res.json({ mensaje: 'Medalla retirada.' });
  } catch {
    res.status(500).json({ error: 'Error al retirar medalla.' });
  }
});

// Miembro del Mes — public read (chosen by owner, else most decorated)
app.get('/api/miembro-del-mes', async (_req: Request, res: Response) => {
  try {
    const chosen = await getAjuste('motm_id');
    let row: any = null;
    if (chosen) row = await get(`${MEMBER_AGG} WHERE m.id = ? GROUP BY m.id`, [chosen]);
    if (!row) row = await get(`${MEMBER_AGG} GROUP BY m.id ORDER BY medalla_rara DESC, total_medallas DESC LIMIT 1`);
    res.json(row || null);
  } catch {
    res.status(500).json({ error: 'Error al leer Miembro del Mes.' });
  }
});

// Miembro del Mes — owner sets it (empty/0 = automatic)
app.put('/api/miembro-del-mes', verificarToken, soloOwner, async (req: AuthRequest, res: Response) => {
  try {
    const id = req.body.miembro_id;
    await setAjuste('motm_id', id ? String(id) : '');
    registrarAuditoria(req.usuario!.id, 'MIEMBRO_DEL_MES', id ? `Fijado ID: ${id}` : 'Modo automatico');
    res.json({ mensaje: 'Miembro del Mes actualizado.', motm_id: id || null });
  } catch {
    res.status(500).json({ error: 'Error al fijar Miembro del Mes.' });
  }
});

// Audit log (owner only)
app.get('/api/auditoria', verificarToken, soloOwner, async (_req: AuthRequest, res: Response) => {
  try {
    const rows = await all(
      'SELECT a.*, u.usuario FROM auditoria a LEFT JOIN usuarios u ON a.usuario_id = u.id ORDER BY a.id DESC LIMIT 100'
    );
    res.json(rows);
  } catch {
    res.status(500).json({ error: 'Error al leer auditoria.' });
  }
});

// Error handler
app.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
  if (err instanceof multer.MulterError) return res.status(400).json({ error: 'Imagen muy grande (max 5MB).' });
  res.status(500).json({ error: 'Error general de servidor.' });
});

initDb()
  .then(() => {
    initStorage()
      .then((k) => console.log(k ? '[Fenix] Object storage listo' : '[Fenix] Object storage no disponible (fallback a disco)'))
      .catch(() => {});
    app.listen(PORT, '0.0.0.0', () => console.log(`[Fenix] Motor Node/Express/TS blindado en puerto ${PORT}`));
  })
  .catch((e) => {
    console.error('Fallo al inicializar la base de datos', e);
    process.exit(1);
  });
