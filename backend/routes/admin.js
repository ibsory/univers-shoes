import { Router } from 'express';
import { z } from 'zod';
import { db, transaction } from '../config/database.js';
import { audit, HttpError, ok, text, uuid } from '../http.js';
import { alertsStatus, testAlerts } from '../notify.js';
import { normalizeCode } from '../promos.js';
import { auth } from './auth.js';
import { orderStats } from './orders.js';
import { getSettings } from './catalog.js';

const router = Router();
router.use(auth);
router.get('/dashboard', async (_req, res) => {
  const [orders, published, recent, viewed, sales, settings] = await Promise.all([
    orderStats(),
    db.query('SELECT count(*)::int AS published FROM products WHERE actif'),
    db.query('SELECT id,reference,client_prenom,client_nom,statut,mode_paiement,total,created_at FROM orders ORDER BY created_at DESC LIMIT 5'),
    db.query('SELECT id,nom,vues FROM products WHERE actif ORDER BY vues DESC,nom LIMIT 5'),
    db.query(`WITH dates AS (
      SELECT (now() AT TIME ZONE 'Africa/Dakar')::date - n AS jour FROM generate_series(0,6) n
    ) SELECT dates.jour::text,coalesce(sum(o.total),0) AS total FROM dates LEFT JOIN orders o
      ON (o.created_at AT TIME ZONE 'Africa/Dakar')::date=dates.jour AND o.paiement_statut='paye' AND o.statut<>'annule'
      GROUP BY dates.jour ORDER BY dates.jour`),
    getSettings()
  ]);
  ok(res, { ...orders, publies: published.rows[0].published, recentes: recent.rows, vues: viewed.rows, ventes: sales.rows, boutique: settings });
});
router.get('/clients', async (_req, res) => {
  const { rows } = await db.query(`SELECT DISTINCT ON (client_telephone) client_telephone,client_prenom,client_nom,adresse,quartier,ville,
    count(*) OVER w AS commandes,
    coalesce(sum(total) FILTER (WHERE statut<>'annule' AND paiement_statut='paye') OVER w,0) AS depense
    FROM orders WINDOW w AS (PARTITION BY client_telephone)
    ORDER BY client_telephone,created_at DESC,id`);
  ok(res, rows);
});
router.get('/logs', async (_req, res) => {
  const { rows } = await db.query(`SELECT l.*,a.nom AS admin FROM activity_logs l LEFT JOIN admins a ON a.id=l.admin_id
    ORDER BY l.created_at DESC LIMIT 200`);
  ok(res, rows);
});

/* ------------------------------------------------------------------ codes promo */

const codePattern = /^[A-Z0-9][A-Z0-9_-]{2,29}$/;
const dateOnly = /^\d{4}-\d{2}-\d{2}$/;
const promoInput = z.object({
  code: text(30).transform(normalizeCode)
    .refine(value => codePattern.test(value), 'Code invalide : 3 à 30 caractères, lettres, chiffres, tirets ou underscores.'),
  description: text(150).default(''),
  type: z.enum(['percent', 'fixed']),
  valeur: z.number().int().min(1).max(10_000_000),
  minimum: z.number().int().min(0).max(10_000_000).default(0),
  actif: z.boolean().default(true),
  expire_le: z.union([z.literal(''), z.string().regex(dateOnly, "Date d'expiration invalide.")]).optional().default(''),
  utilisation_max: z.number().int().min(1).max(100_000).nullable().optional().default(null)
}).superRefine((value, ctx) => {
  if (value.type === 'percent' && value.valeur > 100) {
    ctx.addIssue({ code: 'custom', path: ['valeur'], message: 'Le pourcentage doit être compris entre 1 et 100.' });
  }
  if (value.expire_le && Number.isNaN(Date.parse(value.expire_le + 'T23:59:59Z'))) {
    ctx.addIssue({ code: 'custom', path: ['expire_le'], message: "Date d'expiration invalide." });
  }
});

// La date saisie est valable jusqu'à la fin de journée (Dakar est sur UTC).
function promoValues(input) {
  return [input.code, input.description, input.type, input.valeur, input.minimum, input.actif,
    input.expire_le ? input.expire_le + 'T23:59:59Z' : null, input.utilisation_max ?? null];
}

router.get('/promo-codes', async (_req, res) => {
  const { rows } = await db.query('SELECT * FROM promo_codes ORDER BY actif DESC, created_at DESC, code');
  ok(res, rows);
});

router.post('/promo-codes', async (req, res) => {
  const input = promoInput.parse(req.body);
  const row = await transaction(async client => {
    let result;
    try {
      result = await client.query(`INSERT INTO promo_codes(code,description,type,valeur,minimum,actif,expire_le,utilisation_max)
        VALUES($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *`, promoValues(input));
    } catch (error) {
      if (error.code === '23505') throw new HttpError(409, 'Ce code promo existe déjà.');
      throw error;
    }
    await audit(client, req, 'promo.creation', input.code);
    return result.rows[0];
  });
  ok(res, row, 'Code promo créé.', 201);
});

router.put('/promo-codes/:id', async (req, res) => {
  const id = uuid.parse(req.params.id);
  const input = promoInput.parse(req.body);
  const row = await transaction(async client => {
    let result;
    try {
      result = await client.query(`UPDATE promo_codes SET code=$1,description=$2,type=$3,valeur=$4,minimum=$5,actif=$6,
        expire_le=$7,utilisation_max=$8 WHERE id=$9 RETURNING *`, [...promoValues(input), id]);
    } catch (error) {
      if (error.code === '23505') throw new HttpError(409, 'Ce code promo existe déjà.');
      throw error;
    }
    if (!result.rowCount) throw new HttpError(404, 'Code promo introuvable.');
    await audit(client, req, 'promo.modification', input.code);
    return result.rows[0];
  });
  ok(res, row, 'Code promo mis à jour.');
});

router.delete('/promo-codes/:id', async (req, res) => {
  const id = uuid.parse(req.params.id);
  await transaction(async client => {
    const result = await client.query('DELETE FROM promo_codes WHERE id=$1 RETURNING code', [id]);
    if (!result.rowCount) throw new HttpError(404, 'Code promo introuvable.');
    await audit(client, req, 'promo.suppression', result.rows[0].code);
  });
  ok(res, null, 'Code promo supprimé.');
});

/* ------------------------------------------------------------------ alertes vendeur */

router.get('/alerts/status', async (_req, res) => ok(res, alertsStatus(await getSettings())));

router.post('/alerts/test', async (_req, res) => {
  const settings = await getSettings();
  const result = await testAlerts(settings);
  ok(res, result, 'Test des alertes terminé.');
});

export default router;
