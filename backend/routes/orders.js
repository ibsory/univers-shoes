import { Router } from 'express';
import { z } from 'zod';
import { db, transaction } from '../config/database.js';
import { audit, HttpError, ok, phone, requiredText, text, uuid } from '../http.js';
import { limiter } from '../middleware/security.js';
import { auth } from './auth.js';
import { getSettings } from './catalog.js';

export const orderRouter = Router();
export const abandonedRouter = Router();
export const statuses = ['nouveau','confirme','en_preparation','en_route','livre','annule'];
const payments = ['livraison','wave','orange_money'];
const paymentLabel = { livraison: 'À la livraison', wave: 'Wave', orange_money: 'Orange Money' };
const status = z.enum(statuses);
const paymentStatus = z.enum(['en_attente','paye']);
const items = z.array(z.object({
  product_id: uuid, taille: requiredText(20), couleur: text(50).default(''), quantite: z.number().int().min(1).max(50)
})).min(1).max(50);
const checkout = z.object({
  request_id: uuid, client_prenom: requiredText(100), client_nom: requiredText(100), client_telephone: phone,
  client_email: z.union([z.literal(''),z.string().trim().max(150).email()]).optional(),
  adresse: requiredText(500), quartier: text(100).optional(), ville: requiredText(100).default('Dakar'),
  note_livraison: text(500).optional(), mode_paiement: z.enum(payments), items
});
const orderLimit = limiter(3600_000, 20);
const captureLimit = limiter(3600_000, 40);

function quantities(lines) {
  const totals = new Map();
  for (const item of lines) totals.set(item.product_id, (totals.get(item.product_id) ?? 0) + item.quantite);
  return totals;
}

async function buildLines(client, list, { lock = false } = {}) {
  const requested = quantities(list);
  const { rows } = await client.query(`SELECT p.* FROM products p WHERE p.id=ANY($1::uuid[]) AND p.actif
    AND (p.categorie_id IS NULL OR EXISTS(SELECT 1 FROM categories c WHERE c.id=p.categorie_id AND c.actif))
    ORDER BY p.id ${lock ? 'FOR UPDATE OF p' : ''}`, [[...requested.keys()]]);
  const catalog = new Map(rows.map(row => [row.id,row]));
  return list.map(item => {
    const p = catalog.get(item.product_id);
    if (!p || !p.tailles.includes(item.taille) || (p.couleurs.length ? !p.couleurs.includes(item.couleur) : item.couleur !== '')) {
      throw new HttpError(409, 'Un article ou une variante du panier est indisponible.');
    }
    if (requested.get(p.id) > p.stock) throw new HttpError(409, 'Stock insuffisant pour ' + p.nom + '.');
    const price = Number(p.prix_promo ?? p.prix);
    return { ...item, product_nom: p.nom, product_prix: price, sous_total: price * item.quantite };
  });
}

function recap(order, lines, settings) {
  const amounts = value => new Intl.NumberFormat('fr-SN').format(value) + ' F CFA';
  return [
    'Bonjour ' + settings.nom_boutique + ',',
    'Commande ' + order.reference,
    ...lines.map(line => `• ${line.quantite} × ${line.product_nom} (${line.taille}${line.couleur ? ', ' + line.couleur : ''})`),
    'Total : ' + amounts(order.total) + ' (livraison : ' + (Number(order.frais_livraison) === 0 ? 'gratuite' : amounts(order.frais_livraison)) + ')',
    'Client : ' + order.client_prenom + ' ' + order.client_nom + ' (' + order.client_telephone + ')',
    'Adresse : ' + [order.adresse,order.quartier,order.ville].filter(Boolean).join(', '),
    ...(order.note_livraison ? ['Note : ' + order.note_livraison] : []),
    'Paiement : ' + paymentLabel[order.mode_paiement]
  ].join('\n');
}

function whatsapp(order, lines, settings) {
  if (!settings.telephone_admin) return null;
  return 'https://wa.me/' + settings.telephone_admin.replace(/\D/g,'') + '?text=' + encodeURIComponent(recap(order, lines, settings));
}

// Notification serveur facultative du vendeur via WhatsApp Cloud API (variables d'environnement requises).
async function notifySeller(order, lines, settings) {
  const url = process.env.WHATSAPP_API_URL;
  const token = process.env.WHATSAPP_API_TOKEN;
  const phoneNumber = String(settings.telephone_admin ?? '').replace(/\D/g, '');
  if (!url || !token || !phoneNumber || !/^https:\/\/graph\.facebook\.com\//.test(url)) return;
  try {
    const response = await fetch(url, {
      method: 'POST', redirect: 'error', signal: AbortSignal.timeout(8000),
      headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
      body: JSON.stringify({ messaging_product: 'whatsapp', to: phoneNumber, type: 'text', text: { body: recap(order, lines, settings) } })
    });
    if (!response.ok) console.warn('Notification vendeur WhatsApp : HTTP ' + response.status);
  } catch (error) {
    console.warn('Notification vendeur WhatsApp indisponible :', error.message);
  }
}

async function getOrderItems(client, id) {
  return (await client.query('SELECT * FROM order_items WHERE order_id=$1 ORDER BY id', [id])).rows;
}
function lockRequest(client, id) {
  return client.query("SELECT pg_advisory_xact_lock(hashtextextended($1, 41))", [id]);
}

orderRouter.post('/', orderLimit, async (req, res) => {
  const input = checkout.parse(req.body);
  const result = await transaction(async client => {
    await lockRequest(client, input.request_id);
    const settings = await getSettings(client);
    const { rows: [existing] } = await client.query('SELECT * FROM orders WHERE request_id=$1', [input.request_id]);
    if (existing) {
      if (existing.client_telephone !== input.client_telephone) throw new HttpError(409, 'Identifiant de commande déjà utilisé.');
      // A retry may recover the reference, but never disclose the original order's personal data.
      return { created: false, reference: existing.reference, total: Number(existing.total),
        whatsapp_url: whatsapp({ ...existing, ...input }, await getOrderItems(client,existing.id), settings) };
    }
    if (settings.maintenance) throw new HttpError(409, 'La boutique est momentanément en maintenance.');
    if ((input.mode_paiement === 'wave' && !settings.wave_active) || (input.mode_paiement === 'orange_money' && !settings.orange_money_active)) {
      throw new HttpError(400, 'Ce mode de paiement est indisponible.');
    }
    const lines = await buildLines(client, input.items, { lock: true });
    const subtotal = lines.reduce((sum,line) => sum + line.sous_total, 0);
    const delivery = subtotal >= settings.livraison_gratuite ? 0 : settings.frais_livraison;
    const { rows: [{ number }] } = await client.query("SELECT nextval('order_references') AS number");
    const year = new Intl.DateTimeFormat('en', { timeZone: 'Africa/Dakar', year: 'numeric' }).format(new Date());
    const ref = 'CMD-' + year + '-' + String(number).padStart(5,'0');
    const { rows: [order] } = await client.query(`INSERT INTO orders(
      request_id,reference,client_prenom,client_nom,client_telephone,client_email,adresse,quartier,ville,note_livraison,
      sous_total,frais_livraison,total,mode_paiement) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14) RETURNING *`,
      [input.request_id,ref,input.client_prenom,input.client_nom,input.client_telephone,input.client_email || null,
        input.adresse,input.quartier || null,input.ville,input.note_livraison || null,subtotal,delivery,subtotal+delivery,input.mode_paiement]);
    for (const line of lines) {
      await client.query(`INSERT INTO order_items(order_id,product_id,product_nom,product_prix,taille,couleur,quantite,sous_total)
        VALUES($1,$2,$3,$4,$5,$6,$7,$8)`,
        [order.id,line.product_id,line.product_nom,line.product_prix,line.taille,line.couleur,line.quantite,line.sous_total]);
    }
    for (const [id,quantity] of quantities(lines)) await client.query('UPDATE products SET stock=stock-$1 WHERE id=$2', [quantity,id]);
    await client.query('UPDATE abandoned_carts SET converti=true WHERE request_id=$1', [input.request_id]);
    return { created: true, reference: ref, total: subtotal + delivery, whatsapp_url: whatsapp(order,lines,settings),
      notice: { order, lines, settings } };
  });
  const { created, notice, ...data } = result;
  if (created && notice) await notifySeller(notice.order, notice.lines, notice.settings);
  ok(res, data, 'Commande enregistrée.', created ? 201 : 200);
});

orderRouter.get('/', auth, async (req, res) => {
  const filter = z.object({ statut: status.optional() }).parse(req.query);
  const { rows } = await db.query('SELECT * FROM orders WHERE ($1::text IS NULL OR statut=$1) ORDER BY created_at DESC,id', [filter.statut ?? null]);
  ok(res, rows);
});
orderRouter.get('/stats', auth, async (_req, res) => ok(res, await orderStats()));

export async function orderStats() {
  const { rows: [stats] } = await db.query(`SELECT count(*)::int AS total,
    count(*) FILTER(WHERE statut='nouveau')::int AS nouveaux,
    coalesce(sum(total) FILTER(WHERE statut<>'annule' AND paiement_statut='paye'),0) AS ca,
    coalesce(sum(total) FILTER(WHERE statut<>'annule' AND paiement_statut='paye' AND
      date_trunc('month',created_at AT TIME ZONE 'Africa/Dakar')=date_trunc('month',now() AT TIME ZONE 'Africa/Dakar')),0) AS ca_mois FROM orders`);
  return stats;
}

orderRouter.get('/:id', auth, async (req, res) => {
  const id = uuid.parse(req.params.id);
  const { rows: [order] } = await db.query('SELECT * FROM orders WHERE id=$1', [id]);
  if (!order) throw new HttpError(404, 'Commande introuvable.');
  ok(res, { ...order, items: await getOrderItems(db,id) });
});

orderRouter.patch('/:id/status', auth, async (req, res) => {
  const id = uuid.parse(req.params.id);
  const input = z.object({ statut: status.optional(), paiement_statut: paymentStatus.optional() })
    .refine(value => value.statut || value.paiement_statut, 'Renseigne un statut.').parse(req.body);
  const result = await transaction(async client => {
    const { rows: [order] } = await client.query('SELECT * FROM orders WHERE id=$1 FOR UPDATE', [id]);
    if (!order) throw new HttpError(404, 'Commande introuvable.');
    const next = input.statut ?? order.statut;
    if (order.statut === 'annule' && next !== 'annule') throw new HttpError(409, 'Une commande annulée est clôturée.');
    if (order.statut === 'livre' && next === 'annule') throw new HttpError(409, 'Une commande livrée ne peut plus être annulée.');
    if (next === 'annule' && order.statut !== 'annule') {
      await client.query(`UPDATE products SET stock=stock+line.q FROM (
        SELECT product_id,sum(quantite)::int AS q FROM order_items WHERE order_id=$1 GROUP BY product_id
        ) line WHERE products.id=line.product_id`, [id]);
    }
    const { rows: [row] } = await client.query('UPDATE orders SET statut=$1,paiement_statut=$2 WHERE id=$3 RETURNING *',
      [next,input.paiement_statut ?? order.paiement_statut,id]);
    await audit(client, req, 'commande.statut', id + ':' + next);
    return row;
  });
  ok(res, result, 'Commande mise à jour.');
});

const abandoned = z.object({ request_id: uuid, telephone: phone, prenom: text(100).default(''), consentement: z.boolean(), items });
abandonedRouter.post('/', captureLimit, async (req, res) => {
  const input = abandoned.parse(req.body);
  await transaction(async client => {
    await lockRequest(client, input.request_id);
    if (!input.consentement) {
      await client.query('DELETE FROM abandoned_carts WHERE request_id=$1 AND telephone=$2 AND NOT converti', [input.request_id,input.telephone]);
      return;
    }
    const exists = await client.query('SELECT 1 FROM orders WHERE request_id=$1', [input.request_id]);
    if (exists.rowCount) return;
    const lines = await buildLines(client,input.items);
    const total = lines.reduce((sum,line) => sum + line.sous_total, 0);
    await client.query(`INSERT INTO abandoned_carts(request_id,telephone,prenom,items,total_estime,consentement)
      VALUES($1,$2,$3,$4,$5,true) ON CONFLICT(request_id) DO UPDATE SET
      telephone=EXCLUDED.telephone,prenom=EXCLUDED.prenom,items=EXCLUDED.items,total_estime=EXCLUDED.total_estime,updated_at=now()
      WHERE NOT abandoned_carts.converti AND abandoned_carts.relance_count=0`,
      [input.request_id,input.telephone,input.prenom,JSON.stringify(lines),total]);
  });
  ok(res, null);
});
