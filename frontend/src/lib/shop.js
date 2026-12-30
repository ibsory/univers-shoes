import { API_URL } from './api.js';

export const DEFAULT_SETTINGS = {
  nom_boutique: 'Univers Shoes',
  telephone_admin: '+221767486627',
  email_admin: 'ibrahima21102002@gmail.com',
  adresse: 'Marché de Colobane, Dakar, Sénégal',
  frais_livraison: 0,
  livraison_gratuite: 0,
  wave_active: true,
  orange_money_active: true,
  wave_lien: '',
  wave_marchand: '',
  orange_money_lien: '',
  orange_money_marchand: '',
  maintenance: false,
  promo_texte: "PROMO DU MOIS : Jusqu'à -20% sur une sélection de chaussures.",
  facebook_page_url: '',
  instagram_url: '',
  tiktok_url: '',
  portfolio_nom: 'Ibrahima',
  portfolio_url: 'https://ibsory.github.io/mon-portfolio/'
};

export const cartKey = 'univers-shoes.cart.v2';
export const favoritesKey = 'univers-shoes.favorites.v1';
export const requestKey = 'univers-shoes.request-id';
export const promoKey = 'univers-shoes.promo-closed';
export const bubbleKey = 'univers-shoes.wa-bubble';
export const tokenKey = 'univers-shoes.admin-token.v1';

export function readLocal(key, fallback) {
  try {
    const value = JSON.parse(localStorage.getItem(key));
    return value ?? fallback;
  } catch { return fallback; }
}

export function writeLocal(key, data) {
  try { localStorage.setItem(key, JSON.stringify(data)); } catch { /* stockage indisponible */ }
}

export function normalizeSettings(raw = {}) {
  const bool = value => value === true || value === 'true';
  const num = (value, fallback) => Number.isFinite(Number(value)) ? Number(value) : fallback;
  const merged = { ...DEFAULT_SETTINGS, ...raw };
  return {
    ...merged,
    nom_boutique: String(merged.nom_boutique || DEFAULT_SETTINGS.nom_boutique),
    telephone_admin: String(merged.telephone_admin || ''),
    email_admin: String(merged.email_admin || ''),
    adresse: String(merged.adresse || DEFAULT_SETTINGS.adresse),
    frais_livraison: Math.max(0, num(merged.frais_livraison, 0)),
    livraison_gratuite: Math.max(0, num(merged.livraison_gratuite, 0)),
    wave_active: bool(merged.wave_active),
    orange_money_active: bool(merged.orange_money_active),
    wave_lien: String(merged.wave_lien || ''),
    wave_marchand: String(merged.wave_marchand || ''),
    orange_money_lien: String(merged.orange_money_lien || ''),
    orange_money_marchand: String(merged.orange_money_marchand || ''),
    maintenance: bool(merged.maintenance),
    promo_texte: String(merged.promo_texte || ''),
    facebook_page_url: String(merged.facebook_page_url || ''),
    instagram_url: String(merged.instagram_url || ''),
    tiktok_url: String(merged.tiktok_url || ''),
    portfolio_nom: String(merged.portfolio_nom || ''),
    portfolio_url: String(merged.portfolio_url || '')
  };
}

/* ------------------------------------------------------------------ format */

export const priceOf = product => Number(product?.prix_promo || product?.prix || 0);
export const formatPrice = value => new Intl.NumberFormat('fr-SN').format(Number(value) || 0) + ' F CFA';
export const isPromo = product => Number(product?.prix_promo) > 0 && Number(product?.prix_promo) < Number(product?.prix);
export const discountPct = product => isPromo(product) ? Math.round((1 - Number(product.prix_promo) / Number(product.prix)) * 100) : 0;
export const categoryName = product => product?.categorie_nom || 'Chaussure';
export const categorySlug = product => product?.categorie_slug || String(product?.categorie_nom || '').toLowerCase();

export function assetUrl(value) {
  const raw = String(value ?? '').trim();
  if (/^https:\/\/[^\s]+$/i.test(raw)) return raw;
  if (/^\/api\/uploads\/[0-9a-f-]{36}$/i.test(raw)) {
    return /^https?:\/\//i.test(API_URL) ? API_URL.replace(/\/api\/?$/, '') + raw : raw;
  }
  if (/^\/?assets\/[a-z0-9._-]+$/i.test(raw)) return '/' + raw.replace(/^\/+/, '');
  return '/assets/oxford.webp';
}

export const digits = value => String(value ?? '').replace(/\D/g, '');
export const telHref = phone => 'tel:' + (String(phone).trim().startsWith('+') ? '+' : '') + digits(phone);
export const waHref = (phone, text = '') => 'https://wa.me/' + digits(phone) + (text ? '?text=' + encodeURIComponent(text) : '');

export function formatPhone(phone) {
  const raw = String(phone ?? '').trim();
  const d = digits(raw);
  if (d.length === 12 && d.startsWith('221')) {
    return '+221 ' + d.slice(3, 5) + ' ' + d.slice(5, 8) + ' ' + d.slice(8, 10) + ' ' + d.slice(10, 12);
  }
  return raw;
}

export function normalizePhone(raw) {
  let value = digits(raw);
  if (value.startsWith('00221')) value = value.slice(2);
  if (value.length === 12 && value.startsWith('221')) value = value.slice(3);
  return /^[367][0-9]{8}$/.test(value) ? '+221' + value : '';
}

export const paymentLabel = mode => ({
  livraison: 'Paiement à la livraison', wave: 'Wave', orange_money: 'Orange Money'
}[mode] ?? mode);

// Remise estimée côté affichage : le serveur recalcule toujours la remise réelle à la commande.
export function promoRemise(promo, subtotal) {
  const base = Math.max(0, Math.floor(Number(subtotal) || 0));
  if (!promo) return 0;
  if (promo.type === 'percent') return Math.min(base, Math.floor((base * Number(promo.valeur)) / 100));
  return Math.min(base, Math.max(0, Math.floor(Number(promo.valeur) || 0)));
}

export function promoLabel(promo) {
  if (!promo) return '';
  return promo.type === 'percent' ? '-' + Number(promo.valeur) + ' %' : '-' + formatPrice(promo.valeur);
}

export const promoStorageKey = 'univers-shoes.promo-code';

export function paymentMethods(settings = DEFAULT_SETTINGS) {
  const list = [{ id: 'livraison', label: 'Paiement à la livraison (Cash)', short: 'À la livraison', icon: 'banknote' }];
  if (settings.wave_active) list.push({ id: 'wave', label: 'Wave', short: 'Wave', icon: 'smartphone' });
  if (settings.orange_money_active) list.push({ id: 'orange_money', label: 'Orange Money', short: 'Orange Money', icon: 'smartphone' });
  return list;
}

export const colorTone = name => {
  const key = String(name || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const map = {
    noir: 'noir', blanc: 'blanc', gris: 'gris', camel: 'camel', marron: 'marron', caramel: 'caramel',
    cognac: 'cognac', bordeaux: 'bordeaux', marine: 'marine', bleu: 'bleu', rouge: 'rouge', orange: 'orange',
    vert: 'vert', beige: 'beige', pastel: 'pastel', multicolore: 'multicolore', bicolore: 'bicolore', jaune: 'jaune', rose: 'rose'
  };
  return map[key] || 'default';
};

export function productUrl(product, origin = window.location.origin) {
  return `${origin}/produit/${encodeURIComponent(product?.slug || '')}`;
}

export function cleanCart(raw, products) {
  const list = Array.isArray(raw) ? raw : [];
  const next = [];
  for (const item of list) {
    const product = products.find(entry => entry.id === item?.product?.id);
    if (!product || product.stock <= 0) continue;
    const taille = String(item.taille ?? '');
    if (!Array.isArray(product.tailles) || !product.tailles.includes(taille)) continue;
    const couleurs = Array.isArray(product.couleurs) ? product.couleurs : [];
    const couleur = couleurs.length ? (couleurs.includes(item.couleur) ? item.couleur : couleurs[0]) : '';
    const quantite = Math.min(Math.max(1, Number(item.quantite) || 1), product.stock);
    const existing = next.find(entry => entry.product.id === product.id && entry.taille === taille && entry.couleur === couleur);
    if (existing) existing.quantite = Math.min(existing.quantite + quantite, product.stock);
    else next.push({ product, taille, couleur, quantite });
  }
  return next;
}

export const itemKey = item => [item.product.id, item.taille, item.couleur].join('|');

export function getRequestId() {
  let id = sessionStorage.getItem(requestKey);
  if (!id || !/^[0-9a-f-]{36}$/i.test(id)) {
    id = crypto.randomUUID();
    sessionStorage.setItem(requestKey, id);
  }
  return id;
}

export function resetRequestId() {
  sessionStorage.removeItem(requestKey);
}

export function shareLinks(product, url) {
  const text = `${product.nom} sur Univers Shoes`;
  return {
    facebook: `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`,
    whatsapp: `https://wa.me/?text=${encodeURIComponent(text + ' : ' + url)}`,
    telegram: `https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(text)}`,
    x: `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}&url=${encodeURIComponent(url)}`
  };
}

export async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const area = document.createElement('textarea');
      area.value = text;
      area.setAttribute('readonly', '');
      area.classList.add('clipboard-helper');
      document.body.append(area);
      area.select();
      const done = document.execCommand('copy');
      area.remove();
      return done;
    } catch { return false; }
  }
}

export function setMeta(name, content, property = false) {
  const attr = property ? 'property' : 'name';
  let tag = document.head.querySelector(`meta[${attr}="${name}"]`);
  if (!tag) {
    tag = document.createElement('meta');
    tag.setAttribute(attr, name);
    document.head.append(tag);
  }
  tag.setAttribute('content', content);
}

export function applyPageMeta({ title, description, url, image, type = 'website' }) {
  if (title) {
    document.title = title;
    setMeta('og:title', title, true);
    setMeta('twitter:title', title);
  }
  if (description) {
    setMeta('description', description);
    setMeta('og:description', description, true);
    setMeta('twitter:description', description);
  }
  if (url) {
    setMeta('og:url', url, true);
    let canonical = document.head.querySelector('link[rel="canonical"]');
    if (!canonical) {
      canonical = document.createElement('link');
      canonical.rel = 'canonical';
      document.head.append(canonical);
    }
    canonical.href = url;
  }
  if (image) {
    setMeta('og:image', image, true);
    setMeta('twitter:image', image);
  }
  if (type) setMeta('og:type', type, true);
}
