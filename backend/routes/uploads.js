import { randomUUID } from 'node:crypto';
import { Router } from 'express';
import { db } from '../config/database.js';
import { audit, HttpError, ok, uuid } from '../http.js';
import { auth } from './auth.js';

const MAX_BYTES = 6 * 1024 * 1024;
const allowed = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=\s]+)$/;
const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

function signatureMatches(buffer, mime) {
  if (mime === 'image/jpeg') return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  if (mime === 'image/png') return buffer.length > 8 && buffer.subarray(0, 8).equals(PNG);
  if (mime === 'image/webp') return buffer.length > 12 && buffer.subarray(0, 4).toString('ascii') === 'RIFF' && buffer.subarray(8, 12).toString('ascii') === 'WEBP';
  return false;
}

export const uploadRouter = Router();

uploadRouter.post('/', auth, async (req, res) => {
  const raw = typeof req.body?.data === 'string' ? req.body.data.trim() : '';
  const match = raw.match(allowed);
  if (!match) throw new HttpError(400, 'Photo JPEG, PNG ou WebP attendue.');
  const mime = match[1];
  const buffer = Buffer.from(match[2].replace(/\s+/g, ''), 'base64');
  if (buffer.length < 32) throw new HttpError(400, 'Fichier image illisible.');
  if (buffer.length > MAX_BYTES) throw new HttpError(413, 'Photo trop lourde (6 Mo maximum).');
  if (!signatureMatches(buffer, mime)) throw new HttpError(400, 'Le contenu du fichier ne correspond pas à une image valide.');
  const id = randomUUID();
  await db.query('INSERT INTO uploads(id,mime,donnee,taille) VALUES($1,$2,$3,$4)', [id, mime, buffer, buffer.length]);
  await audit(db, req, 'photo.envoi', id);
  ok(res, { id, url: '/api/uploads/' + id, mime, taille: buffer.length }, 'Photo ajoutée.', 201);
});

export async function uploadGet(req, res) {
  const parsed = uuid.safeParse(req.params.id);
  if (!parsed.success) throw new HttpError(404, 'Image introuvable.');
  const { rows: [row] } = await db.query('SELECT mime,donnee FROM uploads WHERE id=$1', [parsed.data]);
  if (!row) throw new HttpError(404, 'Image introuvable.');
  res.set({
    'Content-Type': row.mime,
    'Content-Length': String(row.donnee.length),
    'Cache-Control': 'public, max-age=31536000, immutable',
    'X-Content-Type-Options': 'nosniff',
    // La vitrine peut être servie par un autre domaine (Vercel) que l'API.
    'Cross-Origin-Resource-Policy': 'cross-origin'
  });
  res.send(row.donnee);
}
