import { Router } from 'express';
import { z } from 'zod';
import { db } from '../config/database.js';
import { HttpError, ok, text } from '../http.js';
import { limiter } from '../middleware/security.js';
import { applyPromo, loadPromo, normalizeCode, publicPromo } from '../promos.js';

export const promoRouter = Router();
const validateLimit = limiter(15 * 60_000, 80);

// Codes actifs, non expirés et encore disponibles (affichés dans la bannière et les promotions).
promoRouter.get('/', async (_req, res) => {
  const { rows } = await db.query(`SELECT * FROM promo_codes
    WHERE actif AND (expire_le IS NULL OR expire_le > now())
      AND (utilisation_max IS NULL OR utilisations < utilisation_max)
    ORDER BY created_at DESC, code`);
  ok(res, rows.map(publicPromo));
});

promoRouter.post('/valider', validateLimit, async (req, res) => {
  const input = z.object({
    code: text(30),
    sous_total: z.number().int().min(0).max(100_000_000)
  }).parse(req.body);
  const code = normalizeCode(input.code);
  if (!code) throw new HttpError(400, 'Saisissez un code promo.');
  const promo = await loadPromo(db, code);
  const remise = applyPromo(promo, input.sous_total);
  ok(res, { ...publicPromo(promo), sous_total: input.sous_total, remise });
});
