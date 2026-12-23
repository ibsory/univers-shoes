import { timingSafeEqual } from 'node:crypto';
import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { db, transaction } from '../config/database.js';
import { audit, HttpError, ok, requiredText } from '../http.js';
import { limiter } from '../middleware/security.js';

const router = Router();
const loginLimit = limiter(15 * 60_000, 10);
const password = z.string().min(8).max(72).refine(value => Buffer.byteLength(value) <= 72, 'Mot de passe trop long.');
const email = z.string().trim().max(150).email().transform(value => value.toLowerCase());
const credentials = z.object({ email, password });
const setupSchema = credentials.extend({ nom: requiredText(100), setup_key: requiredText(200) });
const dummyHash = await bcrypt.hash('univers-shoes-login-timing', 12);

function sign(admin) {
  return jwt.sign({ ver: admin.token_version }, process.env.JWT_SECRET, {
    algorithm: 'HS256', subject: admin.id, expiresIn: process.env.JWT_EXPIRES_IN || '7d', issuer: 'univers-shoes'
  });
}

export async function auth(req, _res, next) {
  const token = req.get('authorization')?.match(/^Bearer (\S+)$/)?.[1];
  if (!token) throw new HttpError(401, 'Connecte-toi à ton espace administrateur.');
  let payload;
  try { payload = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ['HS256'], issuer: 'univers-shoes' }); }
  catch { throw new HttpError(401, 'Session expirée ou invalide. Reconnecte-toi.'); }
  const { rows: [admin] } = await db.query(
    'SELECT id,nom,email,role,token_version,derniere_connexion FROM admins WHERE id::text=$1 AND actif', [payload.sub]);
  if (!admin || admin.token_version !== payload.ver) throw new HttpError(401, 'Session expirée ou compte désactivé.');
  req.admin = admin;
  next();
}

router.get('/setup', async (_req, res) => {
  const { rows: [row] } = await db.query('SELECT EXISTS(SELECT 1 FROM admins) AS configured');
  ok(res, { available: !row.configured && !!process.env.SETUP_KEY });
});

router.post('/setup', loginLimit, async (req, res) => {
  const input = setupSchema.parse(req.body);
  const expected = Buffer.from(process.env.SETUP_KEY ?? '');
  const given = Buffer.from(input.setup_key);
  if (expected.length < 16 || expected.length !== given.length || !timingSafeEqual(expected, given)) {
    throw new HttpError(403, 'Clé d’installation invalide.');
  }
  const hash = await bcrypt.hash(input.password, 12);
  const admin = await transaction(async client => {
    await client.query('SELECT pg_advisory_xact_lock(901732)'); 
    const { rowCount } = await client.query('SELECT 1 FROM admins LIMIT 1');
    if (rowCount) throw new HttpError(409, 'La boutique est déjà configurée.');
    const { rows: [created] } = await client.query(
      "INSERT INTO admins(nom,email,password_hash,role,derniere_connexion) VALUES($1,$2,$3,'super_admin',now()) RETURNING id,token_version",
      [input.nom, input.email, hash]);
    await audit(client, req, 'admin.setup', created.id, created.id);
    return created;
  });
  ok(res, { token: sign(admin) }, 'Compte créé.', 201);
});

router.post('/login', loginLimit, async (req, res) => {
  const input = credentials.parse(req.body);
  const { rows: [admin] } = await db.query('SELECT * FROM admins WHERE email=$1', [input.email]);
  const valid = await bcrypt.compare(input.password, admin?.password_hash ?? dummyHash);
  if (!valid || !admin?.actif) throw new HttpError(401, 'E-mail ou mot de passe incorrect.');
  await transaction(async client => {
    await client.query('UPDATE admins SET derniere_connexion=now() WHERE id=$1', [admin.id]);
    await audit(client, req, 'admin.login', admin.id, admin.id);
  });
  ok(res, { token: sign(admin) });
});

router.get('/me', auth, (req, res) => {
  const { token_version, ...profile } = req.admin;
  ok(res, profile);
});

router.put('/password', auth, loginLimit, async (req, res) => {
  const input = z.object({ actuel: password, nouveau: password }).parse(req.body);
  if (input.actuel === input.nouveau) throw new HttpError(400, 'Choisis un mot de passe différent.');
  const hash = await bcrypt.hash(input.nouveau, 12);
  const updated = await transaction(async client => {
    const { rows: [admin] } = await client.query('SELECT password_hash,token_version FROM admins WHERE id=$1 AND actif FOR UPDATE', [req.admin.id]);
    if (!admin || admin.token_version !== req.admin.token_version || !await bcrypt.compare(input.actuel, admin.password_hash)) {
      throw new HttpError(401, 'Mot de passe actuel ou session invalide.');
    }
    const { rows: [row] } = await client.query(
      'UPDATE admins SET password_hash=$1,token_version=token_version+1 WHERE id=$2 RETURNING id,token_version', [hash, req.admin.id]);
    await audit(client, req, 'admin.password', req.admin.id);
    return row;
  });
  ok(res, { token: sign(updated) }, 'Mot de passe modifié.');
});
export default router;
