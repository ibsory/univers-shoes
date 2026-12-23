import { Router } from 'express';
import { db } from '../config/database.js';
import { ok } from '../http.js';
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
export default router;
