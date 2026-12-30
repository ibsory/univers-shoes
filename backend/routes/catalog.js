import { randomUUID } from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import { db, transaction } from '../config/database.js';
import { audit, HttpError, ok, requiredText, slugify, text, uuid, phone } from '../http.js';
import { auth } from './auth.js';

const productRouter = Router();
const categoryRouter = Router();
const settingsRouter = Router();
const money = z.number().int().nonnegative().max(10_000_000);
const publicProduct = 'p.*,c.nom AS categorie_nom,c.slug AS categorie_slug';
const visible = 'p.actif AND (c.id IS NULL OR c.actif)';
const image = text(1500).refine(value => /^\/?assets\/[a-z0-9._-]+$/i.test(value)
  || /^\/api\/uploads\/[0-9a-f-]{36}$/i.test(value)
  || URL.canParse(value) && new URL(value).protocol === 'https:', 'URL HTTPS, image locale ou photo envoyée attendue.');
const product = z.object({
  nom: requiredText(200), marque: requiredText(100), description: text(5000).default(''),
  prix: money.positive(), prix_promo: money.positive().nullable().default(null),
  stock: z.number().int().min(0).max(100000).default(0), categorie_id: uuid.nullable().default(null),
  images: z.array(image).max(12).default([]), tailles: z.array(requiredText(20)).max(30).default([]),
  couleurs: z.array(requiredText(50)).max(30).default([]),
  badge: z.enum(['new','sale','hot','exclu']).nullable().default(null),
  actif: z.boolean().default(true), en_vedette: z.boolean().default(false)
}).refine(p => p.prix_promo === null || p.prix_promo < p.prix, 'Le prix promo doit être inférieur au prix normal.');

const join = ' FROM products p LEFT JOIN categories c ON c.id=p.categorie_id ';
const sortSql = { asc: 'COALESCE(p.prix_promo,p.prix) ASC', desc: 'COALESCE(p.prix_promo,p.prix) DESC', recent: 'p.created_at DESC', default: 'p.en_vedette DESC,p.created_at DESC' };
const query = z.object({
  categorie: text(100).default(''), search: text(200).default(''), sort: z.enum(['asc','desc','recent','default']).default('default'),
  limit: z.coerce.number().int().min(1).max(500).default(500), offset: z.coerce.number().int().min(0).max(100000).default(0)
});

productRouter.get('/', async (req, res) => {
  const q = query.parse(req.query);
  const { rows } = await db.query(`SELECT ${publicProduct}${join}WHERE ${visible}
    AND ($1='' OR c.slug=$1) AND ($2='' OR position(lower($2) IN lower(concat_ws(' ',p.nom,p.description,p.marque,c.nom)))>0)
    ORDER BY ${sortSql[q.sort]},p.id LIMIT $3 OFFSET $4`, [q.categorie,q.search,q.limit,q.offset]);
  ok(res, rows);
});
productRouter.get('/featured', async (_req, res) => {
  const { rows } = await db.query(`SELECT ${publicProduct}${join}WHERE ${visible} AND p.en_vedette ORDER BY p.created_at DESC LIMIT 12`);
  ok(res, rows);
});
productRouter.get('/all', auth, async (_req, res) => {
  const { rows } = await db.query(`SELECT ${publicProduct}${join}ORDER BY p.created_at DESC`);
  ok(res, rows);
});
productRouter.get('/stats', auth, async (_req, res) => {
  const { rows: [stats] } = await db.query('SELECT count(*)::int AS total,count(*) FILTER(WHERE actif)::int AS publies,count(*) FILTER(WHERE actif AND stock<=3)::int AS stock_bas FROM products');
  ok(res, stats);
});
productRouter.get('/:id', async (req, res) => {
  const id = requiredText(200).parse(req.params.id);
  const { rows: [row] } = await db.query(`WITH viewed AS (
    UPDATE products p SET vues=p.vues+1 WHERE (p.id::text=$1 OR p.slug=$1) AND p.actif
    AND (p.categorie_id IS NULL OR EXISTS(SELECT 1 FROM categories c WHERE c.id=p.categorie_id AND c.actif))
    RETURNING p.*
  ) SELECT ${publicProduct} FROM viewed p LEFT JOIN categories c ON c.id=p.categorie_id`, [id]);
  if (!row) throw new HttpError(404, 'Produit introuvable.');
  ok(res, row);
});
const productFields = ['nom','slug','description','marque','prix','prix_promo','stock','categorie_id','images','tailles','couleurs','badge','actif','en_vedette'];
async function saveProduct(req, res, id) {
  const p = product.parse(req.body);
  const result = await transaction(async client => {
    let row;
    if (id) {
      const columns = productFields.filter(field => field !== 'slug');
      const assignments = columns.map((field, index) => field + '=$' + (index + 1));
      ({ rows: [row] } = await client.query(`UPDATE products SET ${assignments.join(',')} WHERE id=$${columns.length+1} RETURNING *`, [...columns.map(field => p[field]),id]));
    } else {
      p.slug = (slugify(p.nom).slice(0,185) || 'produit') + '-' + randomUUID().slice(0,8);
      const values = productFields.map((_, index) => '$' + (index + 1));
      ({ rows: [row] } = await client.query(`INSERT INTO products(${productFields.join(',')}) VALUES(${values.join(',')}) RETURNING *`, productFields.map(field => p[field])));
    }
    if (!row) throw new HttpError(404, 'Produit introuvable.');
    await audit(client, req, id ? 'produit.modification' : 'produit.creation', row.id);
    return row;
  });
  ok(res, result, 'Produit enregistré.', id ? 200 : 201);
}
productRouter.post('/', auth, (req,res) => saveProduct(req,res));
productRouter.put('/:id', auth, (req,res) => saveProduct(req,res,uuid.parse(req.params.id)));
productRouter.delete('/:id', auth, async (req, res) => {
  const id = uuid.parse(req.params.id);
  await transaction(async client => {
    const result = await client.query('UPDATE products SET actif=false WHERE id=$1', [id]);
    if (!result.rowCount) throw new HttpError(404, 'Produit introuvable.');
    await audit(client, req, 'produit.masquage', id);
  });
  ok(res, null, 'Produit masqué.');
});

const category = z.object({
  nom: requiredText(100), slug: z.string().max(100).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).optional(),
  ordre: z.number().int().min(0).max(10000).default(0), actif: z.boolean().default(true)
});
async function categories(_req, res, all) {
  const { rows } = await db.query(`SELECT c.*,count(p.id)::int AS produits FROM categories c
    LEFT JOIN products p ON p.categorie_id=c.id AND p.actif WHERE ($1 OR c.actif) GROUP BY c.id ORDER BY c.ordre,c.nom`, [all]);
  ok(res, rows);
}
categoryRouter.get('/', (req,res) => categories(req,res,false));
categoryRouter.get('/all', auth, (req,res) => categories(req,res,true));
async function saveCategory(req, res, id) {
  const input = category.parse(req.body);
  const slug = input.slug || slugify(input.nom);
  if (!slug) throw new HttpError(400, 'Renseigne un identifiant de catégorie.');
  const values = [input.nom,slug,input.ordre,input.actif];
  const row = await transaction(async client => {
    const result = id
      ? await client.query('UPDATE categories SET nom=$1,slug=$2,ordre=$3,actif=$4 WHERE id=$5 RETURNING *', [...values,id])
      : await client.query('INSERT INTO categories(nom,slug,ordre,actif) VALUES($1,$2,$3,$4) RETURNING *', values);
    if (!result.rowCount) throw new HttpError(404, 'Catégorie introuvable.');
    await audit(client, req, id ? 'categorie.modification' : 'categorie.creation', result.rows[0].id);
    return result.rows[0];
  });
  ok(res, row, 'Catégorie enregistrée.', id ? 200 : 201);
}
categoryRouter.post('/', auth, (req,res) => saveCategory(req,res));
categoryRouter.put('/:id', auth, (req,res) => saveCategory(req,res,uuid.parse(req.params.id)));

const socialUrl = (hosts, label) => z.union([
  z.literal(''),
  z.string().trim().max(300).url().refine(value => hosts.test(new URL(value).hostname), 'Lien ' + label + ' HTTPS attendu.')
]);
const paymentUrl = label => z.union([
  z.literal(''),
  z.string().trim().max(500).url().refine(value => /^https:\/\//i.test(value), 'Lien de paiement ' + label + ' HTTPS attendu.')
]);
const settingsSchema = z.object({
  nom_boutique: requiredText(100), telephone_admin: z.union([z.literal(''),phone]),
  email_admin: z.union([z.literal(''),z.string().trim().max(150).email()]), adresse: requiredText(300),
  frais_livraison: money, livraison_gratuite: money, wave_active: z.boolean(), orange_money_active: z.boolean(),
  wave_lien: paymentUrl('Wave'), wave_marchand: text(60),
  orange_money_lien: paymentUrl('Orange Money'), orange_money_marchand: text(60),
  maintenance: z.boolean(), promo_texte: text(250),
  facebook_page_url: socialUrl(/^(?:www\.|m\.|web\.)?facebook\.com$/i, 'Facebook'),
  instagram_url: socialUrl(/^(?:www\.)?instagram\.com$/i, 'Instagram'),
  tiktok_url: socialUrl(/^(?:www\.)?tiktok\.com$/i, 'TikTok'),
  portfolio_nom: text(100),
  portfolio_url: z.union([z.literal(''), z.string().trim().max(300).url().refine(value => value.startsWith('https://'), 'Lien portfolio HTTPS attendu.')])
});
export async function getSettings(client = db) {
  const { rows } = await client.query('SELECT cle,valeur FROM site_settings');
  const settings = Object.fromEntries(rows.map(row => [row.cle,row.valeur]));
  delete settings.promo_code; // Ancien réglage décoratif, remplacé par la table promo_codes.
  delete settings.portfolio_nom_short_migration; // Marqueur interne de migration du schéma.
  if (!settings.telephone_admin && process.env.OWNER_PHONE) {
    const owner = phone.safeParse(process.env.OWNER_PHONE);
    if (owner.success) settings.telephone_admin = owner.data;
  }
  return settings;
}
settingsRouter.get('/', async (_req, res) => ok(res, await getSettings()));
settingsRouter.get('/all', auth, async (_req, res) => ok(res, await getSettings()));
settingsRouter.put('/', auth, async (req, res) => {
  const settings = settingsSchema.partial().strict().parse(req.body);
  await transaction(async client => {
    for (const [key,value] of Object.entries(settings)) {
      await client.query('INSERT INTO site_settings(cle,valeur) VALUES($1,$2) ON CONFLICT(cle) DO UPDATE SET valeur=EXCLUDED.valeur', [key,JSON.stringify(value)]);
    }
    await audit(client, req, 'boutique.parametres', Object.keys(settings).join(',').slice(0,150));
  });
  ok(res, await getSettings(), 'Paramètres enregistrés.');
});

export { productRouter, categoryRouter, settingsRouter };
