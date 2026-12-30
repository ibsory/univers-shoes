import { HttpError } from './http.js';

export function formatAmount(value) {
  return new Intl.NumberFormat('fr-SN').format(Number(value) || 0) + ' F CFA';
}

export function normalizeCode(value) {
  return String(value ?? '').trim().toUpperCase().replace(/\s+/g, '').slice(0, 30);
}

export async function loadPromo(client, code, { lock = false } = {}) {
  const { rows: [promo] } = await client.query(
    'SELECT * FROM promo_codes WHERE code=$1' + (lock ? ' FOR UPDATE' : ''),
    [normalizeCode(code)]
  );
  return promo || null;
}

export function promoIsExpired(promo, now = new Date()) {
  return Boolean(promo?.expire_le) && new Date(promo.expire_le).getTime() <= now.getTime();
}

export function promoIsExhausted(promo) {
  return promo?.utilisation_max != null && Number(promo.utilisations) >= Number(promo.utilisation_max);
}

// Remise entière en F CFA, jamais supérieure au sous-total.
export function remiseFor(promo, subtotal) {
  const base = Math.max(0, Math.floor(Number(subtotal) || 0));
  if (!promo) return 0;
  if (promo.type === 'percent') return Math.min(base, Math.floor((base * Number(promo.valeur)) / 100));
  return Math.min(base, Math.max(0, Math.floor(Number(promo.valeur) || 0)));
}

// Valide un code pour un sous-total donné et renvoie la remise calculée côté serveur.
export function applyPromo(promo, subtotal) {
  if (!promo || !promo.actif) throw new HttpError(400, 'Code promo invalide.');
  if (promoIsExpired(promo)) throw new HttpError(400, 'Ce code promo a expiré.');
  if (promoIsExhausted(promo)) throw new HttpError(400, "Ce code promo a atteint sa limite d'utilisation.");
  const base = Math.max(0, Math.floor(Number(subtotal) || 0));
  if (base < Number(promo.minimum)) {
    throw new HttpError(400, "Ce code promo s'applique à partir de " + formatAmount(promo.minimum) + " d'achat.");
  }
  return remiseFor(promo, base);
}

// Champs publics d'un code actif, sans les compteurs internes.
export function publicPromo(promo) {
  return {
    code: promo.code,
    description: promo.description || '',
    type: promo.type,
    valeur: Number(promo.valeur),
    minimum: Number(promo.minimum),
    expire_le: promo.expire_le
  };
}
