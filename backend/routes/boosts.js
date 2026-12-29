import { randomUUID } from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import { db } from '../config/database.js';
import { audit, HttpError, ok, text, uuid } from '../http.js';
import { auth } from './auth.js';

const router = Router();
const canals = ['facebook', 'instagram', 'both'];
const originOf = req => (process.env.PUBLIC_URL || `${req.protocol}://${req.get('host')}`).replace(/\/+$/, '');
const price = product => Number(product.prix_promo || product.prix);
const money = value => new Intl.NumberFormat('fr-SN').format(Number(value)) + ' F CFA';

function defaultCaption(product, tracked) {
  const lines = [
    `Nouveau chez Univers Shoes : ${product.nom}`,
    product.description || '',
    `Prix : ${money(price(product))}`,
    'Livraison gratuite sur tout Dakar',
    'Paiement à la livraison, Wave ou Orange Money',
    '',
    `Commande ici : ${tracked}`,
    '',
    '#UniversShoes #Dakar #Chaussures'
  ];
  return lines.filter((line, index, list) => line !== '' || list[index - 1] !== '').join('\n').trim().slice(0, 1900);
}

function shape(row, origin) {
  return { ...row, tracked_url: origin + '/b/' + row.id, public_url: origin + '/produit/' + row.product_slug };
}

const selection = `SELECT b.*,p.nom AS product_nom,p.slug AS product_slug,p.images AS product_images,
  p.prix,p.prix_promo,c.nom AS categorie_nom FROM boosts b JOIN products p ON p.id=b.product_id
  LEFT JOIN categories c ON c.id=p.categorie_id`;

router.get('/', auth, async (req, res) => {
  const { rows } = await db.query(`${selection} ORDER BY b.created_at DESC LIMIT 100`);
  ok(res, rows.map(row => shape(row, originOf(req))));
});

router.post('/', auth, async (req, res) => {
  const input = z.object({
    product_id: uuid,
    budget: z.number().int().min(0).max(10_000_000).default(5000),
    jours: z.number().int().min(1).max(30).default(3),
    canal: z.enum(canals).default('facebook'),
    legende: text(2000).default('')
  }).parse(req.body);
  const { rows: [product] } = await db.query(`SELECT p.*,c.nom AS categorie_nom FROM products p
    LEFT JOIN categories c ON c.id=p.categorie_id WHERE p.id=$1 AND p.actif`, [input.product_id]);
  if (!product) throw new HttpError(404, 'Produit introuvable ou masqué.');
  const id = randomUUID();
  const tracked = originOf(req) + '/b/' + id;
  let legende = input.legende.trim();
  if (!legende) legende = defaultCaption(product, tracked);
  else if (legende.includes('{{lien}}')) legende = legende.split('{{lien}}').join(tracked);
  else if (!/https?:\/\//i.test(legende)) legende += '\n\n' + tracked;
  legende = legende.slice(0, 2000);
  const { rows: [row] } = await db.query(`INSERT INTO boosts(id,product_id,budget,jours,canal,legende)
    VALUES($1,$2,$3,$4,$5,$6) RETURNING *`, [id, input.product_id, input.budget, input.jours, input.canal, legende]);
  await audit(db, req, 'boost.creation', id);
  ok(res, shape({ ...row, product_nom: product.nom, product_slug: product.slug, product_images: product.images,
    prix: product.prix, prix_promo: product.prix_promo, categorie_nom: product.categorie_nom }, originOf(req)), 'Lien de boost créé.', 201);
});

router.post('/:id/publier', auth, async (req, res) => {
  const id = uuid.parse(req.params.id);
  const { rows: [boost] } = await db.query(`${selection} WHERE b.id=$1`, [id]);
  if (!boost) throw new HttpError(404, 'Boost introuvable.');
  const origin = originOf(req);
  if (boost.statut === 'publie') return ok(res, shape(boost, origin), 'Publication déjà effectuée.');
  const pageId = (process.env.FACEBOOK_PAGE_ID || '').trim();
  const token = (process.env.FACEBOOK_PAGE_ACCESS_TOKEN || '').trim();
  if (!pageId || !token) {
    throw new HttpError(503, "Publication automatique non configurée. Ajoutez FACEBOOK_PAGE_ID et FACEBOOK_PAGE_ACCESS_TOKEN dans backend/.env, ou partagez le lien sur votre page Facebook.", true);
  }
  const version = process.env.FACEBOOK_GRAPH_VERSION || 'v21.0';
  const tracked = origin + '/b/' + boost.id;
  let response;
  try {
    response = await fetch(`https://graph.facebook.com/${version}/${encodeURIComponent(pageId)}/feed`, {
      method: 'POST', redirect: 'error', signal: AbortSignal.timeout(10000),
      headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: boost.legende, link: tracked })
    });
  } catch {
    throw new HttpError(502, 'Impossible de joindre Facebook pour le moment. Réessayez ou publiez le lien manuellement.');
  }
  const result = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new HttpError(502, result?.error?.message ? 'Facebook : ' + result.error.message : 'Facebook a refusé la publication.');
  }
  const { rows: [updated] } = await db.query(`UPDATE boosts SET statut='publie',external_id=$2 WHERE id=$1 RETURNING *`,
    [id, String(result.id || '').slice(0, 250) || null]);
  await audit(db, req, 'boost.publication', id);
  ok(res, shape({ ...updated, product_nom: boost.product_nom, product_slug: boost.product_slug,
    product_images: boost.product_images, prix: boost.prix, prix_promo: boost.prix_promo,
    categorie_nom: boost.categorie_nom }, origin), 'Publication envoyée sur la page Facebook.');
});

export { router as boostRouter };

export async function trackBoost(req, res) {
  const origin = originOf(req);
  const parsed = uuid.safeParse(req.params.id);
  if (!parsed.success) return res.redirect(302, origin + '/');
  const { rows: [row] } = await db.query(`UPDATE boosts b SET clics=clics+1 FROM products p
    WHERE b.id=$1 AND p.id=b.product_id RETURNING p.slug,b.canal`, [parsed.data]);
  if (!row) return res.redirect(302, origin + '/');
  const source = row.canal === 'instagram' ? 'instagram' : 'facebook';
  res.redirect(302, `${origin}/produit/${encodeURIComponent(row.slug)}?utm_source=${source}&utm_medium=social&utm_campaign=boost&boost=${parsed.data}`);
}
