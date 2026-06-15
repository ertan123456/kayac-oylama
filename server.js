// KAYAC - Gorsel yukleme ve canli oylama sunucusu
// Takim: Scorpions 7672
// Node.js + Express + SQLite (better-sqlite3)

const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const express = require('express');
const cookieParser = require('cookie-parser');
const multer = require('multer');
const Database = require('better-sqlite3');

const PORT = process.env.PORT || 3000;
const ROOT = __dirname;
// Depolama yollari env ile degistirilebilir (Render kalici diski icin).
const UPLOAD_DIR = process.env.UPLOAD_DIR || path.join(ROOT, 'uploads');
const DATA_DIR = process.env.DATA_DIR || path.join(ROOT, 'data');
const COOKIE_SECRET = process.env.COOKIE_SECRET || 'kayac-scorpions-7672-secret-change-me';

// Klasorleri garanti altina al
for (const dir of [UPLOAD_DIR, DATA_DIR]) {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
}

// ---------- Veritabani ----------
const db = new Database(path.join(DATA_DIR, 'kayac.db'));
db.pragma('journal_mode = WAL');

db.exec(`
  CREATE TABLE IF NOT EXISTS images (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    name        TEXT NOT NULL,
    school      TEXT NOT NULL,
    filename    TEXT NOT NULL,
    created_at  INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS votes (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    voter_id    TEXT NOT NULL UNIQUE,
    image_id    INTEGER NOT NULL,
    created_at  INTEGER NOT NULL,
    FOREIGN KEY (image_id) REFERENCES images(id) ON DELETE CASCADE
  );
  CREATE INDEX IF NOT EXISTS idx_votes_image ON votes(image_id);
`);

// Hazirlanmis sorgular
const qInsertImage = db.prepare(
  'INSERT INTO images (name, school, filename, created_at) VALUES (?, ?, ?, ?)'
);
const qGetImage = db.prepare('SELECT * FROM images WHERE id = ?');
const qListImages = db.prepare(`
  SELECT i.id, i.name, i.school, i.filename, i.created_at,
         COUNT(v.id) AS votes
  FROM images i
  LEFT JOIN votes v ON v.image_id = i.id
  GROUP BY i.id
  ORDER BY votes DESC, i.created_at ASC
`);
const qGetVoteByVoter = db.prepare('SELECT image_id FROM votes WHERE voter_id = ?');
const qInsertVote = db.prepare(
  'INSERT INTO votes (voter_id, image_id, created_at) VALUES (?, ?, ?)'
);
const qTotalVotes = db.prepare('SELECT COUNT(*) AS c FROM votes');

function listImages() {
  return qListImages.all();
}

// ---------- Uygulama ----------
const app = express();
app.use(cookieParser(COOKIE_SECRET));
app.use(express.json());

// Her ziyaretciye sabit bir cihaz kimligi (imzali cookie) ver
app.use((req, res, next) => {
  let voterId = req.signedCookies && req.signedCookies.kayac_voter;
  if (!voterId) {
    voterId = crypto.randomUUID();
    res.cookie('kayac_voter', voterId, {
      httpOnly: true,
      sameSite: 'lax',
      signed: true,
      maxAge: 1000 * 60 * 60 * 24 * 365, // 1 yil
    });
  }
  req.voterId = voterId;
  next();
});

// Statik dosyalar
app.use('/uploads', express.static(UPLOAD_DIR, { maxAge: '7d' }));
app.use(express.static(path.join(ROOT, 'public')));

// ---------- Yukleme (multer) ----------
const ALLOWED = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif']);
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOAD_DIR),
  filename: (req, file, cb) => {
    const ext = (path.extname(file.originalname || '') || '.jpg').toLowerCase().slice(0, 6);
    cb(null, `${Date.now()}-${crypto.randomBytes(6).toString('hex')}${ext}`);
  },
});
const upload = multer({
  storage,
  limits: { fileSize: 8 * 1024 * 1024 }, // 8 MB
  fileFilter: (req, file, cb) => {
    if (ALLOWED.has(file.mimetype)) return cb(null, true);
    cb(new Error('Yalnizca JPG, PNG, WEBP veya GIF gorseller yuklenebilir.'));
  },
});

// ---------- SSE (canli siralama) ----------
const clients = new Set();

function broadcastState() {
  const payload = `data: ${JSON.stringify({ images: listImages() })}\n\n`;
  for (const res of clients) {
    res.write(payload);
  }
}

app.get('/api/events', (req, res) => {
  res.set({
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no', // proxy/CDN ara belleklemesini kapat (canli akis)
  });
  res.flushHeaders();
  res.write(`data: ${JSON.stringify({ images: listImages() })}\n\n`);
  clients.add(res);
  const ping = setInterval(() => res.write(': ping\n\n'), 25000);
  req.on('close', () => {
    clearInterval(ping);
    clients.delete(res);
  });
});

// ---------- API ----------
// Mevcut durum + bu cihazin oy bilgisi
app.get('/api/state', (req, res) => {
  const vote = qGetVoteByVoter.get(req.voterId);
  res.json({
    images: listImages(),
    totalVotes: qTotalVotes.get().c,
    hasVoted: !!vote,
    votedFor: vote ? vote.image_id : null,
  });
});

// Gorsel yukle
app.post('/api/upload', (req, res) => {
  upload.single('image')(req, res, (err) => {
    if (err) {
      return res.status(400).json({ error: err.message });
    }
    const name = String(req.body.name || '').trim();
    const school = String(req.body.school || '').trim();

    if (!req.file) {
      return res.status(400).json({ error: 'Lutfen bir gorsel secin.' });
    }
    if (name.length < 2 || name.length > 60) {
      fs.unlink(req.file.path, () => {});
      return res.status(400).json({ error: 'Isim 2-60 karakter olmali.' });
    }
    if (school.length < 2 || school.length > 80) {
      fs.unlink(req.file.path, () => {});
      return res.status(400).json({ error: 'Okul adi 2-80 karakter olmali.' });
    }

    const info = qInsertImage.run(name, school, req.file.filename, Date.now());
    broadcastState();
    res.json({ ok: true, id: info.lastInsertRowid });
  });
});

// Oy ver (cihaz basina yalnizca 1 kez)
app.post('/api/vote', (req, res) => {
  const imageId = parseInt(req.body.imageId, 10);
  if (!Number.isInteger(imageId)) {
    return res.status(400).json({ error: 'Gecersiz gorsel.' });
  }
  if (!qGetImage.get(imageId)) {
    return res.status(404).json({ error: 'Gorsel bulunamadi.' });
  }
  const existing = qGetVoteByVoter.get(req.voterId);
  if (existing) {
    return res.status(409).json({
      error: 'Bu cihazdan zaten oy kullanildi.',
      votedFor: existing.image_id,
    });
  }
  try {
    qInsertVote.run(req.voterId, imageId, Date.now());
  } catch (e) {
    // UNIQUE ihlali = yaris durumu, yine de tek oy
    return res.status(409).json({ error: 'Bu cihazdan zaten oy kullanildi.' });
  }
  broadcastState();
  res.json({ ok: true, votedFor: imageId });
});

// Ana sayfa
app.get('/', (req, res) => {
  res.sendFile(path.join(ROOT, 'public', 'index.html'));
});

app.listen(PORT, () => {
  console.log(`KAYAC oylama sitesi calisiyor:  http://localhost:${PORT}`);
});
