require('dotenv').config();
const express = require('express');
const sqlite3 = require('sqlite3').verbose();
const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const multer = require('multer');
const sharp = require('sharp');
const axios = require('axios');
const rateLimit = require('express-rate-limit'); // Nuevo: Escudo Anti-Fuerza Bruta

const app = express();
const port = process.env.PORT || 3000;

app.use(express.json());
app.use(express.static('public'));

// --- PROTECCIÓN CONTRA ATAQUES (Rate Limiting) ---
const loginLimiter = rateLimit({
  windowMs: 10 * 60 * 1000, // 10 minutos
  max: 5, // Bloquea tras 5 intentos fallidos
  message: { error: 'Demasiados intentos de acceso. Evasión táctica activada. Intenta en 10 minutos.' }
});

// Asegurar existencia de carpeta
const dirUploads = './public/uploads';
if (!fs.existsSync(dirUploads)) fs.mkdirSync(dirUploads, { recursive: true });

// --- INICIALIZACIÓN DE SQLITE ---
const db = new sqlite3.Database('./logros.db');

db.serialize(() => {
  db.run("PRAGMA foreign_keys = ON");

  db.run(`CREATE TABLE IF NOT EXISTS usuarios (
    id INTEGER PRIMARY KEY AUTOINCREMENT, usuario TEXT UNIQUE, password_hash TEXT, rol TEXT
  )`);

  // NUEVO: Columna 'unidad'
  db.run(`CREATE TABLE IF NOT EXISTS miembros (
    id INTEGER PRIMARY KEY AUTOINCREMENT, nombre TEXT, rango TEXT, unidad TEXT, foto_url TEXT
  )`);

  // NUEVO: Columna 'categoria'
  db.run(`CREATE TABLE IF NOT EXISTS medallas (
    id INTEGER PRIMARY KEY AUTOINCREMENT, nombre TEXT, categoria TEXT, imagen_thumb TEXT, 
    imagen_full TEXT, marco TEXT, efecto TEXT, tier TEXT
  )`);

db.run(`CREATE TABLE IF NOT EXISTS logros (
    id INTEGER PRIMARY KEY AUTOINCREMENT, miembro_id INTEGER, medalla_id INTEGER, 
    otorgado_por_usuario_id INTEGER, motivo TEXT, fecha DATE DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(miembro_id) REFERENCES miembros(id) ON DELETE CASCADE,
    FOREIGN KEY(medalla_id) REFERENCES medallas(id) ON DELETE CASCADE,
    FOREIGN KEY(otorgado_por_usuario_id) REFERENCES usuarios(id)
  )`);

  // NUEVO: Tabla de Auditoría
  db.run(`CREATE TABLE IF NOT EXISTS auditoria (
    id INTEGER PRIMARY KEY AUTOINCREMENT, usuario_id INTEGER, accion TEXT, detalles TEXT, 
    fecha DATE DEFAULT CURRENT_TIMESTAMP, FOREIGN KEY(usuario_id) REFERENCES usuarios(id)
  )`);

  // Sembrar usuarios
  db.get("SELECT COUNT(*) as count FROM usuarios", async (err, row) => {
    if (!err && row.count === 0) {
      const hashOwner = await bcrypt.hash("OwnerArma3_2026!", 10);
      const hashOficial = await bcrypt.hash("OficialArma3_2026!", 10);
      db.run("INSERT INTO usuarios (usuario, password_hash, rol) VALUES (?, ?, ?)", ['owner', hashOwner, 'owner']);
      db.run("INSERT INTO usuarios (usuario, password_hash, rol) VALUES (?, ?, ?)", ['oficial1', hashOficial, 'oficial']);
    }
  });
});

// --- FUNCIÓN DE AUDITORÍA ---
function registrarAuditoria(usuario_id, accion, detalles) {
    db.run("INSERT INTO auditoria (usuario_id, accion, detalles) VALUES (?, ?, ?)", [usuario_id, accion, detalles]);
}

// Configuración de Multer
const storage = multer.memoryStorage();
const upload = multer({ storage: storage, limits: { fileSize: 5 * 1024 * 1024 } });

// --- MIDDLEWARES ---
const verificarToken = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  if (!authHeader) return res.status(401).json({ error: 'Acceso denegado.' });
  try {
    req.usuario = jwt.verify(authHeader.replace('Bearer ', ''), process.env.JWT_SECRET || 'ClaveSecretaTacticaMilitar2026');
    next();
  } catch (err) { res.status(400).json({ error: 'Token inválido.' }); }
};

const soloOwner = (req, res, next) => {
  if (req.usuario.rol !== 'owner') return res.status(403).json({ error: 'Exclusivo para Owner.' });
  next();
};

// --- RUTAS API ---

app.post('/api/login', loginLimiter, (req, res) => {
  const { usuario, password, remember } = req.body;
  db.get("SELECT * FROM usuarios WHERE usuario = ?", [usuario], async (err, user) => {
    if (err || !user || !(await bcrypt.compare(password, user.password_hash))) {
      return res.status(401).json({ error: 'Credenciales inválidas.' });
    }
    // Si elige "Recuérdame" dura 30 días, si no, 8 horas.
    const tiempoExpiracion = remember ? '30d' : '8h';
    const token = jwt.sign({ id: user.id, usuario: user.usuario, rol: user.rol }, process.env.JWT_SECRET || 'ClaveSecretaTacticaMilitar2026', { expiresIn: tiempoExpiracion });
    
    registrarAuditoria(user.id, 'LOGIN', 'Inicio de sesión exitoso');
    res.json({ token, rol: user.rol, usuario: user.usuario });
  });
});

// NUEVO: Búsqueda de Miembros (Con cálculo de medalla más rara)
app.get('/api/miembros', (req, res) => {
  const { q, page = 1, limit = 20 } = req.query;
  const offset = (page - 1) * limit;
  
  let query = `
    SELECT m.*, 
           COUNT(l.id) as total_medallas,
           MAX(med.tier) as medalla_rara
    FROM miembros m 
    LEFT JOIN logros l ON m.id = l.miembro_id 
    LEFT JOIN medallas med ON l.medalla_id = med.id
  `;
  let params = [];

  if (q) {
      query += ` WHERE m.nombre LIKE ? OR m.unidad LIKE ?`;
      params.push(`%${q}%`, `%${q}%`);
  }
  
  query += ` GROUP BY m.id ORDER BY medalla_rara DESC, total_medallas DESC LIMIT ? OFFSET ?`;
  params.push(limit, offset);

  db.all(query, params, (err, rows) => {
    if (err) return res.status(500).json({ error: 'Error al buscar tropas.' });
    res.json(rows);
  });
});

// REGISTRAR MIEMBRO CON SUBIDA DE FOTO PROCESADA POR SHARP
app.post('/api/miembros', verificarToken, soloOwner, upload.single('foto'), async (req, res) => {
  const { nombre, rango, unidad } = req.body;
  
  // Foto por defecto si no se sube ninguna
  let foto_url = 'https://via.placeholder.com/150';

  if (req.file) {
    const suffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    const filename = `miembro-${suffix}.png`;

    try {
      await sharp(req.file.buffer)
        .resize(150, 150, { fit: 'cover' })
        .toFormat('png')
        .toFile(`./public/uploads/${filename}`);

      foto_url = `/uploads/${filename}`;
    } catch (error) {
      return res.status(500).json({ error: 'Error al procesar la foto de perfil.' });
    }
  }

  const sql = "INSERT INTO miembros (nombre, rango, unidad, foto_url) VALUES (?, ?, ?, ?)";
  db.run(sql, [nombre, rango, unidad, foto_url], function(err) {
    if (err) return res.status(500).json({ error: 'Error al registrar miembro.' });
    registrarAuditoria(req.usuario.id, 'ALTA_MIEMBRO', `Registrado: ${nombre} (${unidad})`);
    res.json({ id: this.lastID, nombre, foto_url });
  });
});

// NUEVO: Editar Datos del Soldado (Nombre, Rango, Unidad)
app.put('/api/miembros/:id', verificarToken, (req, res) => {
  const { nombre, rango, unidad } = req.body;
  db.run("UPDATE miembros SET nombre = ?, rango = ?, unidad = ? WHERE id = ?", [nombre, rango, unidad, req.params.id], function(err) {
    if (err) return res.status(500).json({ error: 'Error al actualizar datos.' });
    registrarAuditoria(req.usuario.id, 'EDICION_MIEMBRO', `ID: ${req.params.id} -> ${nombre}, ${rango}, ${unidad}`);
    res.json({ mensaje: 'Expediente actualizado.' });
  });
});

// NUEVO: Retirar Medalla del Expediente
app.delete('/api/logros/:id', verificarToken, (req, res) => {
  db.run("DELETE FROM logros WHERE id = ?", [req.params.id], function(err) {
    if (err) return res.status(500).json({ error: 'Error al retirar medalla.' });
    registrarAuditoria(req.usuario.id, 'RETIRO_MEDALLA', `Logro ID: ${req.params.id} eliminado`);
    res.json({ mensaje: 'Medalla retirada.' });
  });
});

// ELIMINAR MIEMBRO Y BORRAR SU FOTO FÍSICA
app.delete('/api/miembros/:id', verificarToken, soloOwner, (req, res) => {
  db.get("SELECT foto_url FROM miembros WHERE id = ?", [req.params.id], (err, row) => {
    if (row && row.foto_url && row.foto_url.startsWith('/uploads/')) {
      try { 
        fs.unlinkSync(path.join(__dirname, 'public', row.foto_url));
      } catch (e) { console.log('Foto de perfil no encontrada, omitiendo...'); }
    }
    db.run("DELETE FROM miembros WHERE id = ?", [req.params.id], function(err) {
      if (err) return res.status(500).json({ error: 'Error al eliminar.' });
      registrarAuditoria(req.usuario.id, 'BAJA_MIEMBRO', `Miembro ID: ${req.params.id} eliminado`);
      res.json({ mensaje: 'Miembro eliminado' });
    });
  });
});

// NUEVO: Carga de Medallas con Categoría
app.post('/api/medallas', verificarToken, soloOwner, upload.single('imagen'), async (req, res) => {
  const { nombre, categoria, marco, efecto, tier } = req.body;
  if (!req.file) return res.status(400).json({ error: 'Imagen requerida.' });

  const suffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
  const thumb = `medalla-thumb-${suffix}.png`, full = `medalla-full-${suffix}.png`;

  try {
    await sharp(req.file.buffer).resize(150, 150, { fit: 'cover' }).toFormat('png').toFile(`./public/uploads/${thumb}`);
    await sharp(req.file.buffer).resize(500, 500, { fit: 'inside' }).toFormat('png').toFile(`./public/uploads/${full}`);

    const sql = "INSERT INTO medallas (nombre, categoria, imagen_thumb, imagen_full, marco, efecto, tier) VALUES (?, ?, ?, ?, ?, ?, ?)";
    db.run(sql, [nombre, categoria, `/uploads/${thumb}`, `/uploads/${full}`, marco, efecto, tier], function(err) {
      if (err) return res.status(500).json({ error: 'Error SQL.' });
      registrarAuditoria(req.usuario.id, 'FORJA_MEDALLA', `Creada: ${nombre} (${categoria})`);
      res.json({ id: this.lastID, nombre });
    });
  } catch (error) { res.status(500).json({ error: 'Error procesando imagen.' }); }
});

app.get('/api/medallas', (req, res) => {
  db.all("SELECT * FROM medallas", [], (err, rows) => {
    if (err) return res.status(500).json({ error: 'Error interno' });
    res.json(rows);
  });
});

// NUEVO: Borrado Físico de Imágenes
app.delete('/api/medallas/:id', verificarToken, soloOwner, (req, res) => {
  db.get("SELECT imagen_thumb, imagen_full FROM medallas WHERE id = ?", [req.params.id], (err, row) => {
    if (row) {
      try { // Intenta borrar archivos físicos
        fs.unlinkSync(path.join(__dirname, 'public', row.imagen_thumb));
        fs.unlinkSync(path.join(__dirname, 'public', row.imagen_full));
      } catch (e) { console.log('Archivos no encontrados, saltando...'); }
    }
    db.run("DELETE FROM medallas WHERE id = ?", [req.params.id], function(err) {
      if (err) return res.status(500).json({ error: 'Error al borrar.' });
      registrarAuditoria(req.usuario.id, 'BORRADO_MEDALLA', `Medalla ID: ${req.params.id} eliminada`);
      res.json({ mensaje: 'Medalla eliminada.' });
    });
  });
});

app.post('/api/otorgar-medalla', verificarToken, (req, res) => {
  const { miembro_id, medalla_id, motivo } = req.body;
  db.run("INSERT INTO logros (miembro_id, medalla_id, otorgado_por_usuario_id, motivo) VALUES (?, ?, ?, ?)", [miembro_id, medalla_id, req.usuario.id, motivo || 'Por valor y servicio destacado.'], function(err) {
    if (err) return res.status(500).json({ error: 'Error al otorgar.' });
    
    // Discord Webhook (Simplificado para espacio)
    db.get("SELECT m.nombre as mn, med.nombre as medn, med.tier FROM miembros m, medallas med WHERE m.id = ? AND med.id = ?", [miembro_id, medalla_id], async (err, row) => {
      if (row && process.env.DISCORD_WEBHOOK_URL) {
        axios.post(process.env.DISCORD_WEBHOOK_URL, { content: `🎖️ **${row.mn}** recibió: **${row.medn}** [Tier ${row.tier}].` }).catch(()=>{});
      }
    });

    registrarAuditoria(req.usuario.id, 'CONDECORACION', `Medalla ID ${medalla_id} a Miembro ID ${miembro_id}`);
    res.json({ mensaje: 'Otorgada.' });
  });
});

app.get('/api/miembros/:id/medallas', (req, res) => {
  db.all("SELECT m.*, l.id as logro_id, l.motivo, l.fecha FROM logros l JOIN medallas m ON l.medalla_id = m.id WHERE l.miembro_id = ?", [req.params.id], (err, rows) => {
    res.json(rows || []);
  });
});

app.use((err, req, res, next) => {
  if (err instanceof multer.MulterError) return res.status(400).json({ error: 'Imagen muy grande.' });
  res.status(500).json({ error: 'Error general de servidor.' });
});

app.listen(port, () => console.log(`Servidor blindado en puerto ${port}`));