import { api } from './api.js';
import { escapeHtml, formatPrice, priceOf, readLocal, writeLocal, safeImage } from './cart.js';

/* --------------------------------------------------------------------------
   Univers Shoes, design de base (Arena)
   Module partagé par index.html (accueil) et checkout.html.
   -------------------------------------------------------------------------- */

const ICONS = {
  'tag': '<path d="M12.586 2.586A2 2 0 0 0 11.172 2H4a2 2 0 0 0-2 2v7.172a2 2 0 0 0 .586 1.414l8.704 8.704a2.426 2.426 0 0 0 3.42 0l6.58-6.58a2.426 2.426 0 0 0 0-3.42z"/><circle cx="7.5" cy="7.5" r=".5" fill="currentColor"/>',
  'x': '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
  'map-pin': '<path d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0"/><circle cx="12" cy="10" r="3"/>',
  'phone': '<path d="M13.832 16.568a1 1 0 0 0 1.213-.303l.355-.465A2 2 0 0 1 17 15h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2A18 18 0 0 1 2 4a2 2 0 0 1 2-2h3a2 2 0 0 1 2 2v3a2 2 0 0 1-.8 1.6l-.468.351a1 1 0 0 0-.292 1.233 14 14 0 0 0 6.392 6.384"/>',
  'shopping-bag': '<path d="M16 10a4 4 0 0 1-8 0"/><path d="M3.103 6.034h17.794"/><path d="M3.4 5.467a2 2 0 0 0-.4 1.2V20a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6.667a2 2 0 0 0-.4-1.2l-2-2.667A2 2 0 0 0 17 2H7a2 2 0 0 0-1.6.8z"/>',
  'menu': '<path d="M4 5h16"/><path d="M4 12h16"/><path d="M4 19h16"/>',
  'package': '<path d="M11 21.73a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73z"/><path d="M12 22V12"/><polyline points="3.29 7 12 12 20.71 7"/><path d="m7.5 4.27 9 5.15"/>',
  'chevron-down': '<path d="m6 9 6 6 6-6"/>',
  'minus': '<path d="M5 12h14"/>',
  'plus': '<path d="M5 12h14"/><path d="M12 5v14"/>',
  'trash-2': '<path d="M10 11v6"/><path d="M14 11v6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M3 6h18"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>',
  'arrow-right': '<path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>',
  'arrow-left': '<path d="m12 19-7-7 7-7"/><path d="M19 12H5"/>',
  'truck': '<path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2"/><path d="M15 18H9"/><path d="M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.624l-3.48-4.35A1 1 0 0 0 17.52 8H14"/><circle cx="17" cy="18" r="2"/><circle cx="7" cy="18" r="2"/>',
  'shield': '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/>',
  'shield-check': '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="m9 12 2 2 4-4"/>',
  'rotate-ccw': '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/>',
  'star': '<path d="M11.525 2.295a.53.53 0 0 1 .95 0l2.31 4.679a2.123 2.123 0 0 0 1.595 1.16l5.166.756a.53.53 0 0 1 .294.904l-3.736 3.638a2.123 2.123 0 0 0-.611 1.878l.882 5.14a.53.53 0 0 1-.771.56l-4.618-2.428a2.122 2.122 0 0 0-1.973 0L6.396 21.01a.53.53 0 0 1-.77-.56l.881-5.139a2.122 2.122 0 0 0-.611-1.879L2.16 9.795a.53.53 0 0 1 .294-.906l5.165-.755a2.122 2.122 0 0 0 1.597-1.16z"/>',
  'search': '<path d="m21 21-4.34-4.34"/><circle cx="11" cy="11" r="8"/>',
  'sliders': '<path d="M10 5H3"/><path d="M12 19H3"/><path d="M14 3v4"/><path d="M16 17v4"/><path d="M21 12h-9"/><path d="M21 19h-5"/><path d="M21 5h-7"/><path d="M8 10v4"/><path d="M8 12H3"/>',
  'user': '<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
  'credit-card': '<rect width="20" height="14" x="2" y="5" rx="2"/><line x1="2" x2="22" y1="10" y2="10"/>',
  'banknote': '<rect width="20" height="12" x="2" y="6" rx="2"/><circle cx="12" cy="12" r="2"/><path d="M6 12h.01M18 12h.01"/>',
  'smartphone': '<rect width="14" height="20" x="5" y="2" rx="2"/><path d="M12 18h.01"/>',
  'clock': '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
  'check': '<path d="M20 6 9 17l-5-5"/>',
  'message-circle': '<path d="M2.992 16.342a2 2 0 0 1 .094 1.167l-1.065 3.29a1 1 0 0 0 1.236 1.168l3.413-.998a2 2 0 0 1 1.099.092 10 10 0 1 0-4.777-4.719"/>',
  'lock': '<rect width="18" height="11" x="3" y="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
  'mail': '<rect width="20" height="16" x="2" y="4" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/>',
  'info': '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/>',
  'bell': '<path d="M10.268 21a2 2 0 0 0 3.464 0"/><path d="M3.262 15.326A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.673C19.41 13.956 18 12.499 18 8A6 6 0 0 0 6 8c0 4.499-1.411 5.956-2.738 7.326"/>'
};

export const icon = (name, size = 16, cls = '') =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"${cls ? ` class="${cls}"` : ''} aria-hidden="true">${ICONS[name] ?? ''}</svg>`;

export const cartKey = 'univers-shoes.cart.v2';
const requestKey = 'univers-shoes.request-id';
const promoKey = 'univers-shoes.promo-closed';
const bubbleKey = 'univers-shoes.wa-bubble';

const DEFAULT_SETTINGS = {
  nom_boutique: 'Univers Shoes', telephone_admin: '+221767486627', email_admin: 'ibrahima21102002@gmail.com',
  adresse: 'Marché de Colobane, Dakar, Sénégal', frais_livraison: 0, livraison_gratuite: 0,
  wave_active: true, orange_money_active: true, maintenance: false,
  promo_texte: 'PROMO DU MOIS : Jusqu\'à -20% sur une sélection de chaussures.', promo_code: 'UNIVERS20'
};

export const shop = {
  page: document.body.dataset.page || 'home',
  settings: { ...DEFAULT_SETTINGS },
  products: [], categories: [], cart: [], offline: false,
  ui: { openSize: null, added: null }
};

/* ------------------------------------------------------------------ helpers */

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
    wave_active: bool(merged.wave_active), orange_money_active: bool(merged.orange_money_active),
    maintenance: bool(merged.maintenance),
    promo_texte: String(merged.promo_texte || ''), promo_code: String(merged.promo_code || '')
  };
}

export const digits = value => String(value ?? '').replace(/\D/g, '');
export const telHref = phone => 'tel:' + (String(phone).trim().startsWith('+') ? '+' : '') + digits(phone);
export const waHref = (phone, text = '') => 'https://wa.me/' + digits(phone) + (text ? '?text=' + encodeURIComponent(text) : '');

export function formatPhone(phone) {
  const raw = String(phone ?? '').trim();
  const d = digits(raw);
  if (d.length === 12 && d.startsWith('221')) return '+221 ' + d.slice(3, 5) + ' ' + d.slice(5, 8) + ' ' + d.slice(8, 10) + ' ' + d.slice(10, 12);
  return raw;
}

export const paymentLabel = mode => ({ livraison: 'Paiement à la livraison', wave: 'Wave', orange_money: 'Orange Money' }[mode] ?? mode);

export function paymentMethods(settings = shop.settings) {
  const list = [{ id: 'livraison', label: 'Paiement à la livraison (Cash)', short: 'À la livraison', icon: 'banknote' }];
  if (settings.wave_active) list.push({ id: 'wave', label: 'Wave', short: 'Wave', icon: 'smartphone' });
  if (settings.orange_money_active) list.push({ id: 'orange_money', label: 'Orange Money', short: 'Orange Money', icon: 'smartphone' });
  return list;
}

/* -------------------------------------------------------------------- cart */

export function loadCart() {
  const stored = readLocal(cartKey, []);
  const list = Array.isArray(stored) ? stored : [];
  const next = [];
  for (const item of list) {
    const product = shop.products.find(entry => entry.id === item?.product?.id);
    if (!product || product.stock <= 0) continue;
    const taille = String(item.taille ?? '');
    if (!Array.isArray(product.tailles) || !product.tailles.includes(taille)) continue;
    const couleur = Array.isArray(product.couleurs) && product.couleurs.length ? (product.couleurs.includes(item.couleur) ? item.couleur : product.couleurs[0]) : '';
    const quantite = Math.min(Math.max(1, Number(item.quantite) || 1), product.stock);
    const existing = next.find(entry => entry.product.id === product.id && entry.taille === taille && entry.couleur === couleur);
    if (existing) existing.quantite = Math.min(existing.quantite + quantite, product.stock);
    else next.push({ product, taille, couleur, quantite });
  }
  shop.cart = next;
  return next;
}

export function saveCart() {
  writeLocal(cartKey, shop.cart.map(({ product, taille, couleur, quantite }) => ({ product, taille, couleur, quantite })));
  renderCartBadge();
}

export const itemKey = item => [item.product.id, item.taille, item.couleur].join('|');
export const cartCount = () => shop.cart.reduce((sum, item) => sum + item.quantite, 0);
export const cartSubtotal = () => shop.cart.reduce((sum, item) => sum + priceOf(item.product) * item.quantite, 0);
export function deliveryOf(subtotal) {
  const { frais_livraison: fee, livraison_gratuite: threshold } = shop.settings;
  if (fee <= 0) return 0;
  return threshold > 0 && subtotal >= threshold ? 0 : fee;
}
export function cartTotals() {
  const subtotal = cartSubtotal();
  const delivery = deliveryOf(subtotal);
  return { subtotal, delivery, total: subtotal + delivery };
}

export function addToCart(product, taille) {
  if (!product || product.stock <= 0) return 'unavailable';
  const couleur = Array.isArray(product.couleurs) && product.couleurs.length ? product.couleurs[0] : '';
  const existing = shop.cart.find(item => item.product.id === product.id && item.taille === taille && item.couleur === couleur);
  if (existing) {
    if (existing.quantite >= product.stock) return 'max';
    existing.quantite += 1;
  } else {
    shop.cart.push({ product, taille, couleur, quantite: 1 });
  }
  saveCart();
  notifyCartChange();
  return 'added';
}

export function changeQuantity(key, delta) {
  const item = shop.cart.find(entry => itemKey(entry) === key);
  if (!item) return;
  const fresh = shop.products.find(product => product.id === item.product.id);
  const max = Math.max(1, fresh?.stock ?? item.product.stock ?? 1);
  item.quantite = Math.min(max, Math.max(1, item.quantite + delta));
  saveCart();
  notifyCartChange();
}

export function removeFromCart(key) {
  shop.cart = shop.cart.filter(entry => itemKey(entry) !== key);
  saveCart();
  notifyCartChange();
}

export function notifyCartChange() {
  renderDrawer();
  document.dispatchEvent(new CustomEvent('shop:cart-change'));
}

export function clearCart() {
  shop.cart = [];
  saveCart();
  renderDrawer();
}

/* ------------------------------------------------------------ request id */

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

/* ------------------------------------------------------------------ chrome */

function navLink(href, label, active) {
  return `<a class="text-sm font-medium ${active ? 'text-amber-500' : 'text-gray-700'} hover:text-amber-500 transition-colors tracking-wide relative group" href="${href}"${active ? ' aria-current="page"' : ''}>${label}<span class="absolute -bottom-1 left-0 ${active ? 'w-full' : 'w-0'} h-0.5 bg-amber-500 transition-all duration-300 group-hover:w-full"></span></a>`;
}

function promoHtml() {
  const { promo_texte: text, promo_code: code } = shop.settings;
  if (!text && !code) return '';
  const closed = sessionStorage.getItem(promoKey) === '1';
  let body = '';
  if (text) {
    const cut = text.indexOf(':');
    const head = (cut > 0 ? text.slice(0, cut) : text).replace(/[:\s]+$/, '');
    const tail = cut > 0 ? text.slice(cut + 1).trim() : '';
    body = `<span class="text-amber-400 font-bold">${escapeHtml(head)}</span>${tail ? ' : ' + escapeHtml(tail).replace(/(-?\d+\s*%)/g, '<span class="text-amber-400 font-bold">$1</span>') : ''}`;
  }
  if (code) body += `${body ? ' ' : ''}Code : <span class="bg-amber-400 text-black font-bold px-1.5 py-0.5 rounded text-[11px] tracking-wider whitespace-nowrap">${escapeHtml(code)}</span>`;
  return `<div id="promo-bar" class="bg-gradient-to-r from-black via-gray-900 to-black text-white relative overflow-hidden"${closed ? ' hidden' : ''}>
    <div class="relative max-w-7xl mx-auto px-4 py-2.5 flex items-center justify-center gap-3">
      ${icon('tag', 13, 'text-amber-400 shrink-0')}
      <p class="text-xs sm:text-sm text-center pr-6 sm:pr-0">${body}</p>
      <button type="button" data-action="close-promo" class="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400 hover:text-white transition-colors" aria-label="Fermer la bannière promotionnelle">${icon('x', 14)}</button>
    </div>
  </div>`;
}

function topBarHtml() {
  const phone = shop.settings.telephone_admin;
  return `<div class="bg-amber-500 text-black text-center py-2 px-4 text-xs sm:text-sm font-medium">
    <span class="flex items-center justify-center gap-2 flex-wrap">
      ${icon('map-pin', 13, 'shrink-0')}
      <span>Livraison gratuite sur tout Dakar. Paiement à la réception à Colobane ou via nos livreurs.</span>
      ${phone ? `${icon('phone', 13, 'shrink-0 ml-2')}<a href="${telHref(phone)}" class="underline font-semibold whitespace-nowrap">${escapeHtml(formatPhone(phone))}</a>` : ''}
    </span>
  </div>`;
}

function headerHtml() {
  const path = location.pathname.replace(/\/+$/, '') || '/';
  const count = cartCount();
  const links = [
    ['/', 'Catalogue', path === '/'], ['/marques', 'Nos Marques', path === '/marques'],
    ['/promotions', 'Promotions', path === '/promotions'], ['/contact', 'Contact', path === '/contact']
  ];
  return `<header class="sticky top-0 z-50 transition-all duration-300 bg-white shadow-sm">
    <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
      <div class="flex items-center justify-between h-16 sm:h-20">
        <a class="flex flex-col leading-none group" href="/" aria-label="Univers Shoes, accueil">
          <span class="text-xl sm:text-2xl font-bold tracking-wider text-black group-hover:text-amber-600 transition-colors font-display">UNIVERS</span>
          <span class="text-[10px] sm:text-xs tracking-[0.3em] text-amber-500 font-medium uppercase">Shoes</span>
        </a>
        <nav class="hidden md:flex items-center gap-8" aria-label="Navigation principale">${links.map(([href, label, active]) => navLink(href, label, active)).join('')}</nav>
        <div class="flex items-center gap-3">
          <button type="button" data-action="open-cart" class="relative flex items-center gap-2 bg-black text-white px-4 py-2.5 rounded-full text-sm font-medium hover:bg-amber-500 hover:text-black transition-all duration-300 group" aria-label="Ouvrir le panier">
            ${icon('shopping-bag', 18)}
            <span class="hidden sm:inline">Panier</span>
            <span id="cart-badge" class="absolute -top-2 -right-2 bg-amber-500 group-hover:bg-black text-black group-hover:text-amber-500 text-xs font-bold w-5 h-5 rounded-full flex items-center justify-center transition-colors"${count ? '' : ' hidden'}>${count}</span>
          </button>
          <button type="button" id="menu-toggle" class="md:hidden p-2 text-gray-700 hover:text-amber-500 transition-colors" aria-label="Ouvrir le menu" aria-expanded="false" aria-controls="mobile-nav">${icon('menu', 22)}</button>
        </div>
      </div>
    </div>
    <div id="mobile-nav" class="md:hidden overflow-hidden transition-all duration-300 ease-in-out max-h-0 opacity-0">
      <nav class="bg-white border-t border-gray-100 px-4 py-4 space-y-1" aria-label="Navigation mobile">
        ${links.map(([href, label]) => `<a class="block py-3 px-4 text-gray-700 font-medium hover:bg-amber-50 hover:text-amber-600 rounded-lg transition-colors" href="${href}">${label}</a>`).join('')}
      </nav>
    </div>
  </header>`;
}

function whatsappHtml() {
  const phone = shop.settings.telephone_admin || DEFAULT_SETTINGS.telephone_admin;
  const message = 'Bonjour Univers Shoes ! Je souhaite commander une paire de chaussures. Pouvez-vous m\'aider ?';
  const bubbleHidden = sessionStorage.getItem(bubbleKey) === '1';
  return `<div class="fixed bottom-6 right-4 sm:right-6 z-40 flex flex-col items-end gap-3">
    <div id="wa-bubble" class="relative bg-white text-gray-800 shadow-xl rounded-2xl px-4 py-3 text-sm font-medium max-w-52 border border-gray-100"${bubbleHidden ? ' hidden' : ''}>
      <button type="button" data-action="close-bubble" class="absolute -top-2 -right-2 w-5 h-5 bg-gray-200 rounded-full flex items-center justify-center text-gray-500 hover:bg-gray-300 transition-colors" aria-label="Fermer le message d'aide">${icon('x', 10)}</button>
      <p class="text-xs leading-snug">💬 Une question ? Écrivez-nous sur <strong>WhatsApp</strong>, réponse rapide !</p>
    </div>
    <a href="${waHref(phone, message)}" target="_blank" rel="noopener noreferrer" class="w-14 h-14 bg-green-500 hover:bg-green-600 text-white rounded-full flex items-center justify-center shadow-xl hover:shadow-green-300 transition-all duration-300 hover:scale-110" aria-label="Commander via WhatsApp">${icon('message-circle', 26)}</a>
  </div>`;
}

const INFO = {
  retour: {
    title: 'Politique de retour',
    html: `<p>Vous avez reçu une pointure qui ne convient pas ? Contactez-nous sur WhatsApp dans les 48 heures suivant la livraison pour organiser un échange.</p>
      <h3>Conditions</h3>
      <ul><li>La paire doit être non portée et dans son état d'origine.</li><li>L'emballage d'origine doit être conservé.</li><li>L'échange se fait à la boutique de Colobane ou via notre livreur.</li></ul>
      <p>Pour toute question, écrivez-nous sur WhatsApp au ${escapeHtml(formatPhone(shop.settings.telephone_admin))}.</p>`
  },
  pointures: {
    title: 'Guide des pointures',
    html: `<p>Nos chaussures sont proposées des pointures 40 à 45 selon les modèles. La pointure disponible est indiquée sur chaque fiche produit.</p>
      <h3>Bien choisir</h3>
      <ul><li>Mesurez votre pied en fin de journée, debout, du talon à l'orteil le plus long.</li><li>Entre deux pointures, choisissez la plus grande.</li><li>Un doute ? Demandez conseil sur WhatsApp avant de commander.</li></ul>`
  },
  faq: {
    title: 'Questions fréquentes',
    html: `<h3>La livraison est-elle payante ?</h3><p>Non, la livraison est gratuite sur tout Dakar. Comptez 24 à 72 heures selon votre quartier.</p>
      <h3>Comment payer ma commande ?</h3><p>Le paiement à la livraison en espèces est proposé en priorité. Wave et Orange Money sont disponibles selon les indications affichées au moment de la commande.</p>
      <h3>Comment passer commande ?</h3><p>Choisissez une pointure, ajoutez la paire au panier, puis confirmez votre commande. Le vendeur reçoit aussitôt votre demande et vous contacte sur WhatsApp.</p>
      <h3>Puis-je échanger une pointure ?</h3><p>Oui, consultez notre politique de retour ou écrivez-nous sur WhatsApp.</p>`
  },
  conditions: {
    title: 'Conditions de vente',
    html: `<p>Les commandes passées sur le site Univers Shoes sont préparées après confirmation par notre équipe. Le vendeur vous contacte sur WhatsApp pour valider les détails de la livraison.</p>
      <ul><li>Les prix sont indiqués en francs CFA, toutes taxes comprises.</li><li>La livraison est gratuite sur tout Dakar.</li><li>Le paiement à la livraison est effectué en espèces à la réception de la commande.</li><li>Les produits sont soumis à disponibilité du stock.</li></ul>
      <p>Pour toute demande, contactez-nous au ${escapeHtml(formatPhone(shop.settings.telephone_admin))} ou par e-mail à ${escapeHtml(shop.settings.email_admin)}.</p>`
  },
  social: {
    title: 'Suivez Univers Shoes',
    html: `<p>Retrouvez nos nouveautés et nos offres directement sur WhatsApp et par e-mail.</p>
      <ul><li>WhatsApp : ${escapeHtml(formatPhone(shop.settings.telephone_admin))}</li><li>E-mail : ${escapeHtml(shop.settings.email_admin)}</li><li>Boutique : ${escapeHtml(shop.settings.adresse)}</li></ul>`
  }
};

function footerHtml() {
  const s = shop.settings;
  const phone = s.telephone_admin;
  const year = new Date().getFullYear();
  const infoLinks = [['retour', 'Politique de retour'], ['pointures', 'Guide des pointures'], ['faq', 'FAQ'], ['conditions', 'Conditions de vente']];
  return `<footer id="contact" class="bg-black text-white">
    <div class="h-1 bg-gradient-to-r from-transparent via-amber-400 to-transparent"></div>
    <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-10">
        <div class="space-y-4 sm:col-span-2 lg:col-span-1">
          <div>
            <p class="text-2xl font-bold text-white tracking-wider font-display">UNIVERS</p>
            <p class="text-amber-400 text-xs tracking-[0.3em] font-medium uppercase">Shoes</p>
          </div>
          <p class="text-gray-400 text-sm leading-relaxed">Votre destination pour les chaussures homme à Dakar. Sneakers, derbies, richelieux, mocassins et boots : qualité, style et élégance à portée de main.</p>
          <div class="flex items-center gap-3">
            <button type="button" data-info="social" aria-label="Instagram" class="w-9 h-9 rounded-full border border-white/20 flex items-center justify-center text-gray-400 hover:text-amber-400 hover:border-amber-400 transition-colors text-xs font-bold">I</button>
            <button type="button" data-info="social" aria-label="Facebook" class="w-9 h-9 rounded-full border border-white/20 flex items-center justify-center text-gray-400 hover:text-amber-400 hover:border-amber-400 transition-colors text-xs font-bold">F</button>
            <button type="button" data-info="social" aria-label="TikTok" class="w-9 h-9 rounded-full border border-white/20 flex items-center justify-center text-gray-400 hover:text-amber-400 hover:border-amber-400 transition-colors text-xs font-bold">T</button>
          </div>
        </div>
        <div>
          <h4 class="font-semibold text-white mb-5 text-sm uppercase tracking-widest">Navigation</h4>
          <ul class="space-y-3">
            ${[['/', 'Catalogue'], ['/promotions', 'Promotions'], ['/?tri=new#catalogue', 'Nouveautés'], ['/checkout', 'Passer commande']].map(([href, label]) => `<li><a class="text-gray-400 hover:text-amber-400 text-sm transition-colors flex items-center gap-2 group" href="${href}"><span class="w-0 h-0.5 bg-amber-400 transition-all duration-300 group-hover:w-3"></span>${label}</a></li>`).join('')}
          </ul>
        </div>
        <div>
          <h4 class="font-semibold text-white mb-5 text-sm uppercase tracking-widest">Informations</h4>
          <ul class="space-y-3">
            ${infoLinks.map(([key, label]) => `<li><button type="button" data-info="${key}" class="text-gray-400 hover:text-amber-400 text-sm transition-colors flex items-center gap-2 group"><span class="w-0 h-0.5 bg-amber-400 transition-all duration-300 group-hover:w-3"></span>${label}</button></li>`).join('')}
          </ul>
        </div>
        <div>
          <h4 class="font-semibold text-white mb-5 text-sm uppercase tracking-widest">Nous trouver</h4>
          <ul class="space-y-4">
            <li class="flex items-start gap-3">${icon('map-pin', 16, 'text-amber-400 shrink-0 mt-0.5')}<div><p class="text-white text-sm font-medium">Boutique Colobane</p><p class="text-gray-400 text-xs mt-0.5 leading-relaxed">${escapeHtml(s.adresse)}</p></div></li>
            ${phone ? `<li class="flex items-center gap-3">${icon('phone', 16, 'text-amber-400 shrink-0')}<div><a href="${telHref(phone)}" class="text-white text-sm hover:text-amber-400 transition-colors">${escapeHtml(formatPhone(phone))}</a><p class="text-gray-400 text-xs mt-0.5">WhatsApp disponible</p></div></li>` : ''}
            ${s.email_admin ? `<li class="flex items-center gap-3">${icon('mail', 16, 'text-amber-400 shrink-0')}<div><a href="mailto:${escapeHtml(s.email_admin)}" class="text-white text-sm hover:text-amber-400 transition-colors break-all">${escapeHtml(s.email_admin)}</a><p class="text-gray-400 text-xs mt-0.5">Réponse sous 24h</p></div></li>` : ''}
            <li class="flex items-start gap-3">${icon('clock', 16, 'text-amber-400 shrink-0 mt-0.5')}<div><p class="text-white text-sm font-medium">Horaires</p><p class="text-gray-400 text-xs mt-0.5">Lun - Sam : 8h - 21h</p><p class="text-gray-400 text-xs">Dim : 10h - 18h</p></div></li>
          </ul>
        </div>
      </div>
      <div class="mt-12 bg-amber-500/10 border border-amber-500/30 rounded-2xl p-5 text-center">
        <p class="text-amber-400 font-semibold text-sm sm:text-base">🚚 Livraison gratuite sur tout Dakar. Paiement à la réception à Colobane ou via nos livreurs.</p>
      </div>
      <div class="mt-10 pt-6 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-4">
        <p class="text-gray-500 text-xs text-center sm:text-left">© ${year} Univers Shoes. Colobane, Dakar. Tous droits réservés.</p>
        <p class="text-gray-600 text-xs">Fait avec ❤️ au Sénégal</p>
      </div>
    </div>
  </footer>
  <dialog id="info-dialog" class="info-dialog" aria-labelledby="info-dialog-title">
    <div class="info-dialog-panel">
      <button type="button" data-action="close-info" class="absolute top-4 right-4 p-2 rounded-full text-gray-400 hover:text-gray-900 hover:bg-gray-100 transition-colors" aria-label="Fermer">${icon('x', 16)}</button>
      <h2 id="info-dialog-title"></h2>
      <div id="info-dialog-body" class="info-dialog-body"></div>
    </div>
  </dialog>`;
}

function renderChrome() {
  const top = document.querySelector('#site-top');
  const bottom = document.querySelector('#site-footer');
  if (top) top.innerHTML = promoHtml() + topBarHtml() + headerHtml() + `<div id="cart-overlay" class="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 transition-opacity duration-300 opacity-0 pointer-events-none"></div><aside id="cart-drawer" class="fixed top-0 right-0 h-full w-full sm:w-[420px] bg-white z-50 shadow-2xl transform transition-transform duration-500 ease-in-out flex flex-col translate-x-full" role="dialog" aria-modal="true" aria-label="Mon panier" aria-hidden="true"></aside>` + whatsappHtml();
  if (bottom) bottom.innerHTML = footerHtml();
  renderDrawer();
}

export function renderCartBadge() {
  const count = cartCount();
  const badge = document.querySelector('#cart-badge');
  if (badge) { badge.textContent = count; badge.hidden = !count; }
}

export function renderDrawer() {
  const drawer = document.querySelector('#cart-drawer');
  if (!drawer) return;
  const count = cartCount();
  const { subtotal, delivery, total } = cartTotals();
  const methods = paymentMethods().map(method => method.short).join(', ');
  const head = `<div class="flex items-center justify-between px-6 py-5 border-b border-gray-100 bg-black text-white">
      <div class="flex items-center gap-3">${icon('shopping-bag', 20, 'text-amber-400')}<span class="font-semibold text-base font-display">Mon Panier</span>${count ? `<span class="bg-amber-500 text-black text-xs font-bold px-2 py-0.5 rounded-full">${count} article${count > 1 ? 's' : ''}</span>` : ''}</div>
      <button type="button" data-action="close-cart" class="p-2 rounded-full hover:bg-white/10 transition-colors text-gray-300 hover:text-white" aria-label="Fermer le panier">${icon('x', 20)}</button>
    </div>
    <div class="bg-amber-50 border-b border-amber-100 px-6 py-3 flex items-center gap-2">
      ${icon('package', 14, 'text-amber-600 shrink-0')}
      <p class="text-xs text-amber-800 font-medium">Livraison gratuite sur tout Dakar. Paiement à la réception.</p>
    </div>`;
  if (!count) {
    drawer.innerHTML = head + `<div class="flex-1 overflow-y-auto px-4 py-4">
      <div class="flex flex-col items-center justify-center h-full text-center gap-5 py-16">
        <div class="w-20 h-20 bg-gray-100 rounded-full flex items-center justify-center">${icon('shopping-bag', 32, 'text-gray-400')}</div>
        <div><p class="font-semibold text-gray-800 text-lg font-display">Votre panier est vide</p><p class="text-sm text-gray-500 mt-1">Découvrez notre sélection de chaussures</p></div>
        <a href="/#catalogue" data-action="close-cart" class="inline-flex items-center justify-center bg-black text-white px-6 py-3 rounded-full text-sm font-medium hover:bg-amber-500 hover:text-black transition-colors">Voir le catalogue</a>
      </div>
    </div>`;
    return;
  }
  const items = shop.cart.map(item => {
    const key = escapeHtml(itemKey(item));
    const product = item.product;
    return `<div class="flex gap-4 p-3 bg-gray-50 rounded-xl border border-gray-100 hover:border-amber-200 transition-colors">
      <div class="w-20 h-20 rounded-lg overflow-hidden bg-white shrink-0"><img alt="${escapeHtml(product.nom)}" class="w-full h-full object-cover" src="${escapeHtml(safeImage(product.images?.[0]))}" loading="lazy"></div>
      <div class="flex-1 min-w-0">
        <p class="text-sm font-semibold text-gray-900 truncate font-display">${escapeHtml(product.nom)}</p>
        <p class="text-xs text-amber-600 font-medium mt-0.5">Pointure : ${escapeHtml(item.taille)}${item.couleur ? ' · ' + escapeHtml(item.couleur) : ''}</p>
        <p class="text-sm font-bold text-black mt-1">${formatPrice(priceOf(product) * item.quantite)}</p>
        <div class="flex items-center gap-3 mt-2">
          <div class="flex items-center gap-2 bg-white rounded-lg border border-gray-200 p-1">
            <button type="button" data-cart-action="dec" data-key="${key}" class="w-6 h-6 flex items-center justify-center text-gray-600 hover:text-amber-600 hover:bg-amber-50 rounded-md transition-colors" aria-label="Diminuer la quantité"${item.quantite <= 1 ? ' disabled' : ''}>${icon('minus', 13)}</button>
            <span class="text-sm font-semibold text-gray-800 w-5 text-center">${item.quantite}</span>
            <button type="button" data-cart-action="inc" data-key="${key}" class="w-6 h-6 flex items-center justify-center text-gray-600 hover:text-amber-600 hover:bg-amber-50 rounded-md transition-colors" aria-label="Augmenter la quantité"${item.quantite >= product.stock ? ' disabled' : ''}>${icon('plus', 13)}</button>
          </div>
          <button type="button" data-cart-action="remove" data-key="${key}" class="text-gray-400 hover:text-red-500 transition-colors p-1" aria-label="Retirer ${escapeHtml(product.nom)} du panier">${icon('trash-2', 15)}</button>
        </div>
      </div>
    </div>`;
  }).join('');
  const onCheckout = shop.page === 'checkout';
  const cta = onCheckout
    ? `<button type="button" data-action="checkout-here" class="w-full flex items-center justify-center gap-2 bg-amber-500 hover:bg-amber-600 text-black font-bold py-4 rounded-xl transition-all duration-300 hover:shadow-lg hover:shadow-amber-200 text-sm">Finaliser ma commande${icon('arrow-right', 16)}</button>`
    : `<a href="/checkout" data-action="close-cart" class="w-full flex items-center justify-center gap-2 bg-amber-500 hover:bg-amber-600 text-black font-bold py-4 rounded-xl transition-all duration-300 hover:shadow-lg hover:shadow-amber-200 text-sm">Commander maintenant${icon('arrow-right', 16)}</a>`;
  drawer.innerHTML = head + `<div class="flex-1 overflow-y-auto px-4 py-4 space-y-3">${items}</div>
    <div class="border-t border-gray-100 px-6 py-5 space-y-4 bg-white">
      <div class="space-y-2">
        <div class="flex items-center justify-between text-sm text-gray-500"><span>Sous-total (${count} article${count > 1 ? 's' : ''})</span><span>${formatPrice(subtotal)}</span></div>
        <div class="flex items-center justify-between text-sm text-green-600 font-medium"><span>Livraison</span><span>${delivery === 0 ? 'Gratuite' : formatPrice(delivery)}</span></div>
        <div class="flex items-center justify-between border-t border-gray-100 pt-2"><span class="font-bold text-gray-900">Total</span><span class="font-bold text-xl text-black">${formatPrice(total)}</span></div>
      </div>
      ${cta}
      <p class="text-center text-xs text-gray-400">Paiement : ${escapeHtml(methods)}</p>
    </div>`;
}

/* ----------------------------------------------------------- interactions */

let lastFocus = null;

export function openDrawer() {
  const drawer = document.querySelector('#cart-drawer');
  const overlay = document.querySelector('#cart-overlay');
  if (!drawer || !overlay) return;
  lastFocus = document.activeElement;
  overlay.classList.remove('opacity-0', 'pointer-events-none');
  drawer.classList.remove('translate-x-full');
  drawer.setAttribute('aria-hidden', 'false');
  document.body.classList.add('cart-open');
  const closer = drawer.querySelector('[data-action="close-cart"]');
  if (closer) closer.focus({ preventScroll: true });
}

export function closeDrawer() {
  const drawer = document.querySelector('#cart-drawer');
  const overlay = document.querySelector('#cart-overlay');
  if (!drawer || !overlay) return;
  overlay.classList.add('opacity-0', 'pointer-events-none');
  drawer.classList.add('translate-x-full');
  drawer.setAttribute('aria-hidden', 'true');
  document.body.classList.remove('cart-open');
  if (lastFocus && typeof lastFocus.focus === 'function' && document.contains(lastFocus)) lastFocus.focus({ preventScroll: true });
}

export function openInfo(key) {
  const entry = INFO[key];
  const dialog = document.querySelector('#info-dialog');
  if (!entry || !dialog) return;
  dialog.querySelector('#info-dialog-title').textContent = entry.title;
  dialog.querySelector('#info-dialog-body').innerHTML = entry.html;
  if (!dialog.open) dialog.showModal();
}

function toggleMobileMenu(force) {
  const nav = document.querySelector('#mobile-nav');
  const toggle = document.querySelector('#menu-toggle');
  if (!nav || !toggle) return;
  const open = force ?? nav.classList.contains('max-h-0');
  nav.classList.toggle('max-h-0', !open);
  nav.classList.toggle('opacity-0', !open);
  nav.classList.toggle('max-h-96', open);
  nav.classList.toggle('opacity-100', open);
  toggle.setAttribute('aria-expanded', String(open));
  toggle.setAttribute('aria-label', open ? 'Fermer le menu' : 'Ouvrir le menu');
}

function bindChrome() {
  document.addEventListener('click', event => {
    const actionEl = event.target.closest('[data-action]');
    const action = actionEl?.dataset.action;
    if (action === 'open-cart') { openDrawer(); return; }
    if (action === 'close-cart') {
      // Les boutons ferment le panier, les liens (vers /checkout ou le catalogue) continuent leur navigation.
      if (actionEl.tagName !== 'A') event.preventDefault();
      closeDrawer();
      return;
    }
    if (action === 'checkout-here') {
      closeDrawer();
      document.querySelector('#checkout-form')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    }
    if (action === 'close-promo') {
      const bar = document.querySelector('#promo-bar');
      if (bar) bar.hidden = true;
      sessionStorage.setItem(promoKey, '1');
      return;
    }
    if (action === 'close-bubble') {
      const bubble = document.querySelector('#wa-bubble');
      if (bubble) bubble.hidden = true;
      sessionStorage.setItem(bubbleKey, '1');
      return;
    }
    if (action === 'close-info') {
      document.querySelector('#info-dialog')?.close();
      return;
    }
    const infoEl = event.target.closest('[data-info]');
    if (infoEl) { openInfo(infoEl.dataset.info); return; }
    if (event.target.closest('#cart-overlay')) { closeDrawer(); return; }
    if (event.target.closest('#menu-toggle')) { toggleMobileMenu(); return; }
    if (event.target.closest('#mobile-nav a')) { toggleMobileMenu(false); return; }
    const cartBtn = event.target.closest('[data-cart-action]');
    if (cartBtn) {
      const key = cartBtn.dataset.key;
      const type = cartBtn.dataset.cartAction;
      if (type === 'inc') changeQuantity(key, 1);
      else if (type === 'dec') changeQuantity(key, -1);
      else if (type === 'remove') removeFromCart(key);
    }
  });
  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape') return;
    const drawer = document.querySelector('#cart-drawer');
    if (drawer && !drawer.classList.contains('translate-x-full')) closeDrawer();
    toggleMobileMenu(false);
  });
  const infoDialog = document.querySelector('#info-dialog');
  if (infoDialog) {
    infoDialog.addEventListener('click', event => { if (event.target === infoDialog) infoDialog.close(); });
  }
  const overlay = document.querySelector('#cart-overlay');
  if (overlay) overlay.addEventListener('click', closeDrawer);
}

/* -------------------------------------------------------------------- boot */

export async function initShop() {
  const [settingsResult, productsResult, categoriesResult] = await Promise.allSettled([
    api('/settings'), api('/products?limit=500'), api('/categories')
  ]);
  if (settingsResult.status === 'fulfilled') shop.settings = normalizeSettings(settingsResult.value);
  if (productsResult.status === 'fulfilled' && Array.isArray(productsResult.value)) {
    shop.products = productsResult.value;
  } else {
    shop.offline = true;
  }
  if (categoriesResult.status === 'fulfilled' && Array.isArray(categoriesResult.value)) shop.categories = categoriesResult.value;
  loadCart();
  renderChrome();
  bindChrome();
  return shop;
}
