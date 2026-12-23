import { api } from './api.js';
import { escapeHtml, formatPrice, priceOf, safeImage } from './cart.js';
import {
  shop, initShop, icon, cartTotals, cartCount, paymentMethods, paymentLabel,
  formatPhone, waHref, digits, getRequestId, resetRequestId, clearCart, normalizeSettings
} from './shop.js';

const refs = {
  loading: document.querySelector('#checkout-loading'),
  empty: document.querySelector('#checkout-empty'),
  content: document.querySelector('#checkout-content'),
  success: document.querySelector('#checkout-success'),
  form: document.querySelector('#checkout-form'),
  fullName: document.querySelector('#fullName'),
  phone: document.querySelector('#phone'),
  quartier: document.querySelector('#quartier'),
  address: document.querySelector('#address'),
  notes: document.querySelector('#notes'),
  consent: document.querySelector('#abandoned-consent'),
  paymentOptions: document.querySelector('#payment-options'),
  summary: document.querySelector('#summary-card'),
  submit: document.querySelector('#submit-order'),
  submitLabel: document.querySelector('#submit-label'),
  formMessage: document.querySelector('#form-message'),
  dialog: document.querySelector('#confirm-dialog'),
  confirmBody: document.querySelector('#confirm-body'),
  confirmSend: document.querySelector('#confirm-send'),
  confirmBack: document.querySelector('#confirm-back'),
  confirmClose: document.querySelector('#confirm-close'),
  successText: document.querySelector('#success-text'),
  successRecap: document.querySelector('#success-recap'),
  successNote: document.querySelector('#success-payment-note'),
  successWhatsapp: document.querySelector('#success-whatsapp'),
  title: document.querySelector('#checkout-title'),
  crumb: document.querySelector('#breadcrumb-current')
};

let payment = 'livraison';
let pending = null;
let submitting = false;
let lastOrder = null;

/* ------------------------------------------------------------------ phone */

function normalizePhone(raw) {
  let value = digits(raw);
  if (value.startsWith('00221')) value = value.slice(2);
  if (value.length === 12 && value.startsWith('221')) value = value.slice(3);
  return /^[367][0-9]{8}$/.test(value) ? '+221' + value : '';
}

function cartItems() {
  return shop.cart.map(item => ({
    product_id: item.product.id, taille: item.taille, couleur: item.couleur || '', quantite: item.quantite
  }));
}

/* --------------------------------------------------------------- payments */

function paymentDescription(id) {
  const phone = formatPhone(shop.settings.telephone_admin);
  if (id === 'wave') return `Envoyez le montant par Wave au ${phone} (${shop.settings.nom_boutique}), puis envoyez la capture de la transaction sur WhatsApp. Votre commande est préparée dès réception du paiement.`;
  if (id === 'orange_money') return `Envoyez le montant par Orange Money au ${phone} (${shop.settings.nom_boutique}), puis envoyez la capture de la transaction sur WhatsApp. Votre commande est préparée dès réception du paiement.`;
  return 'Payez en espèces lors de la réception de votre colis. Notre livreur vous remettra votre commande contre paiement.';
}

function paymentPoints(id) {
  const points = id === 'livraison'
    ? ['Aucun risque', 'Sans frais cachés', 'Vérifiez avant de payer']
    : ['Paiement mobile', 'Instructions à la confirmation', 'Commande préparée dès réception'];
  return points.map(point => `<span class="inline-flex items-center gap-1">${icon('check', 11, 'text-green-600')}${point}</span>`).join('');
}

function renderPaymentOptions() {
  if (!refs.paymentOptions) return;
  const methods = paymentMethods();
  if (!methods.some(method => method.id === payment)) payment = 'livraison';
  refs.paymentOptions.innerHTML = methods.map(method => {
    const selected = method.id === payment;
    const badge = method.id === 'livraison'
      ? '<span class="bg-green-100 text-green-700 text-[10px] font-bold px-2 py-0.5 rounded-full uppercase">Disponible</span>'
      : '<span class="bg-amber-100 text-amber-800 text-[10px] font-bold px-2 py-0.5 rounded-full uppercase">Mobile Money</span>';
    return `<label class="payment-option flex items-start gap-4 p-4 border-2 rounded-xl cursor-pointer transition-colors ${selected ? 'border-amber-400 bg-amber-50' : 'border-gray-200 bg-white hover:border-amber-300'}">
      <input type="radio" name="mode_paiement" value="${method.id}" class="sr-only"${selected ? ' checked' : ''}>
      <span class="w-5 h-5 rounded-full border-2 border-amber-500 flex items-center justify-center mt-0.5 shrink-0" aria-hidden="true">${selected ? '<span class="w-2.5 h-2.5 rounded-full bg-amber-500"></span>' : ''}</span>
      <span class="flex-1 block">
        <span class="flex items-center gap-2 flex-wrap">${icon(method.icon, 16, 'text-amber-600')}<span class="font-semibold text-gray-900 text-sm">${escapeHtml(method.label)}</span>${badge}</span>
        <span class="block text-xs text-gray-500 mt-1.5 leading-relaxed">${escapeHtml(paymentDescription(method.id))}</span>
        <span class="mt-2 flex items-center gap-3 flex-wrap text-[11px] text-gray-600">${paymentPoints(method.id)}</span>
      </span>
    </label>`;
  }).join('');
}

/* ---------------------------------------------------------------- summary */

function deliveryText(delivery) {
  if (delivery === 0) return shop.settings.frais_livraison <= 0 ? 'Gratuite' : 'Offerte';
  return formatPrice(delivery);
}

function renderSummary() {
  if (!refs.summary) return;
  const count = cartCount();
  const { subtotal, delivery, total } = cartTotals();
  const items = shop.cart.map(item => {
    const product = item.product;
    return `<div class="flex gap-3">
      <div class="w-16 h-16 rounded-lg overflow-hidden bg-gray-50 shrink-0"><img alt="${escapeHtml(product.nom)}" class="w-full h-full object-cover" src="${escapeHtml(safeImage(product.images?.[0]))}" loading="lazy"></div>
      <div class="flex-1 min-w-0">
        <p class="text-sm font-medium text-gray-900 truncate">${escapeHtml(product.nom)}</p>
        <p class="text-xs text-gray-500">Pointure ${escapeHtml(item.taille)}${item.couleur ? ' · ' + escapeHtml(item.couleur) : ''} × ${item.quantite}</p>
        <p class="text-sm font-bold text-black mt-0.5">${formatPrice(priceOf(product) * item.quantite)}</p>
      </div>
    </div>`;
  }).join('');
  refs.summary.innerHTML = `<h3 class="font-semibold text-gray-900 text-lg mb-5 font-display">Récapitulatif (${count} article${count > 1 ? 's' : ''})</h3>
    <div class="space-y-4 max-h-80 overflow-y-auto pr-1">${items}</div>
    <div class="border-t border-gray-100 mt-5 pt-4 space-y-3">
      <div class="flex justify-between text-sm text-gray-500"><span>Sous-total</span><span>${formatPrice(subtotal)}</span></div>
      <div class="flex justify-between text-sm text-green-600 font-medium"><span>Livraison</span><span>${deliveryText(delivery)}</span></div>
      <div class="flex justify-between font-bold text-lg border-t border-gray-100 pt-3"><span>Total</span><span class="text-black">${formatPrice(total)}</span></div>
    </div>
    <div class="mt-5 bg-gray-50 rounded-xl p-4 space-y-2">
      <p class="text-xs font-semibold text-gray-700 flex items-center gap-1">${icon('truck', 13, 'text-amber-500')}Livraison disponible</p>
      <p class="text-xs text-gray-500">Sur tout Dakar, livraison gratuite. Paiement à la réception à Colobane ou via nos livreurs.</p>
      <p class="text-xs text-gray-500">Délai : 24 à 72h selon votre zone.</p>
    </div>`;
  if (refs.submitLabel) refs.submitLabel.textContent = 'Vérifier ma commande : ' + formatPrice(total);
}

function renderView() {
  if (refs.loading) refs.loading.hidden = true;
  if (lastOrder) return;
  const hasItems = shop.cart.length > 0;
  if (refs.empty) refs.empty.hidden = hasItems;
  if (refs.content) refs.content.hidden = !hasItems;
  if (hasItems) renderSummary();
}

function showMessage(message) {
  if (!refs.formMessage) return;
  refs.formMessage.textContent = message;
  refs.formMessage.hidden = !message;
}

/* ------------------------------------------------------------- validation */

function setFieldError(field, message) {
  const error = document.querySelector('#err-' + field);
  const input = refs[field];
  if (error) { error.textContent = message || ''; error.hidden = !message; }
  if (input) {
    input.classList.toggle('border-red-400', Boolean(message));
    if (message) input.setAttribute('aria-invalid', 'true'); else input.removeAttribute('aria-invalid');
  }
  if (field === 'quartier' && refs.quartier) refs.quartier.classList.toggle('border-red-400', Boolean(message));
}

function validate() {
  ['fullName', 'phone', 'quartier', 'address'].forEach(field => setFieldError(field, ''));
  let firstInvalid = null;
  const fail = (field, message) => { setFieldError(field, message); firstInvalid ??= refs[field]; };

  const rawName = refs.fullName.value.trim().replace(/\s+/g, ' ');
  const parts = rawName.split(' ').filter(Boolean);
  if (parts.length < 2) fail('fullName', 'Indiquez votre prénom et votre nom.');
  else if (rawName.length > 200) fail('fullName', 'Le nom est trop long.');

  const phone = normalizePhone(refs.phone.value);
  if (!phone) fail('phone', 'Numéro sénégalais invalide. Exemple : 77 123 45 67.');

  const quartier = refs.quartier.value;
  if (!quartier) fail('quartier', 'Sélectionnez votre quartier.');

  const address = refs.address.value.trim();
  if (quartier === 'Autre quartier' && address.length < 3) fail('address', 'Précisez votre quartier et un point de repère.');

  if (firstInvalid) {
    firstInvalid.focus({ preventScroll: false });
    showMessage('Veuillez corriger les champs indiqués avant de continuer.');
    return { ok: false };
  }
  showMessage('');
  return {
    ok: true,
    payload: {
      request_id: getRequestId(),
      client_prenom: parts[0].slice(0, 100),
      client_nom: parts.slice(1).join(' ').slice(0, 100),
      client_telephone: phone,
      client_email: '',
      adresse: (address || quartier).slice(0, 500),
      quartier,
      ville: 'Dakar',
      note_livraison: refs.notes.value.trim().slice(0, 500),
      mode_paiement: payment,
      items: cartItems()
    }
  };
}

/* ------------------------------------------------------------ confirmation */

function openConfirm(payload) {
  pending = payload;
  const { subtotal, delivery, total } = cartTotals();
  const count = cartCount();
  const lines = shop.cart.map(item => `<li class="flex items-start justify-between gap-3"><span>${item.quantite} × ${escapeHtml(item.product.nom)} <span class="text-gray-400">(pointure ${escapeHtml(item.taille)})</span></span><span class="font-medium text-gray-800 whitespace-nowrap">${formatPrice(priceOf(item.product) * item.quantite)}</span></li>`).join('');
  const address = [payload.adresse, payload.quartier, payload.ville].filter((value, index, list) => value && list.indexOf(value) === index).join(', ');
  refs.confirmBody.innerHTML = `<ul class="confirm-items">${lines}</ul>
    <div class="confirm-rows">
      <div><span>Client</span><strong>${escapeHtml(payload.client_prenom + ' ' + payload.client_nom)}</strong></div>
      <div><span>Téléphone</span><strong>${escapeHtml(formatPhone(payload.client_telephone))}</strong></div>
      <div><span>Livraison</span><strong>${escapeHtml(address)}</strong></div>
      <div><span>Paiement</span><strong>${escapeHtml(paymentLabel(payload.mode_paiement))}</strong></div>
      <div><span>Sous-total (${count} article${count > 1 ? 's' : ''})</span><strong>${formatPrice(subtotal)}</strong></div>
      <div><span>Livraison</span><strong class="text-green-600">${deliveryText(delivery)}</strong></div>
      <div class="confirm-total"><span>Total à régler</span><strong>${formatPrice(total)}</strong></div>
    </div>`;
  if (typeof refs.dialog.showModal === 'function') {
    if (!refs.dialog.open) refs.dialog.showModal();
  } else if (typeof refs.dialog.show === 'function') {
    refs.dialog.show();
  }
  refs.confirmBack?.focus({ preventScroll: true });
}

function closeConfirm() {
  if (refs.dialog.open) refs.dialog.close();
}

/* ------------------------------------------------------------------ submit */

async function submitOrder() {
  if (submitting || !pending) return;
  submitting = true;
  if (refs.confirmSend) { refs.confirmSend.disabled = true; refs.confirmSend.textContent = 'Envoi en cours...'; }
  showMessage('');
  try {
    const result = await api('/orders', { method: 'POST', body: pending });
    closeConfirm();
    showSuccess(result, pending);
    resetRequestId();
    clearCart();
  } catch (error) {
    closeConfirm();
    showMessage(error?.message || "La commande n'a pas pu être envoyée. Réessayez.");
    if (error?.status === 409 || error?.status === 400) {
      // Un stock ou un mode de paiement a changé : on rafraîchit les données disponibles.
      try {
        const [products, settings] = await Promise.all([api('/products?limit=500'), api('/settings')]);
        if (Array.isArray(products)) shop.products = products;
        if (settings) shop.settings = normalizeSettings(settings);
        renderPaymentOptions();
        renderSummary();
      } catch { /* le message d'erreur initial reste affiché */ }
    }
    refs.submit?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  } finally {
    submitting = false;
    if (refs.confirmSend) { refs.confirmSend.disabled = false; refs.confirmSend.textContent = 'Confirmer et envoyer la commande'; }
  }
}

function showSuccess(result, payload) {
  lastOrder = { ...result, payload };
  if (refs.loading) refs.loading.hidden = true;
  if (refs.content) refs.content.hidden = true;
  if (refs.empty) refs.empty.hidden = true;
  if (refs.success) refs.success.hidden = false;
  if (refs.title) refs.title.textContent = 'Merci pour votre commande';
  if (refs.crumb) refs.crumb.textContent = 'Commande confirmée';
  document.title = 'Commande confirmée | Univers Shoes';
  const prenom = payload.client_prenom;
  if (refs.successText) refs.successText.textContent = `Merci ${prenom} ! Votre commande ${result.reference} a bien été enregistrée et transmise au vendeur. Il vous contactera sur WhatsApp pour organiser la livraison gratuite.`;
  if (refs.successRecap) {
    const rows = [
      ['Référence', result.reference],
      ['Total', formatPrice(result.total)],
      ['Paiement', paymentLabel(payload.mode_paiement)],
      ['Livraison', `Gratuite, ${payload.quartier}`],
      ['Téléphone', formatPhone(payload.client_telephone)]
    ];
    refs.successRecap.innerHTML = rows.map(([label, value]) => `<div class="flex items-center justify-between gap-4 text-sm"><span class="text-gray-500">${escapeHtml(label)}</span><span class="font-semibold text-gray-900 text-right">${escapeHtml(String(value))}</span></div>`).join('');
  }
  if (refs.successNote) {
    const phone = formatPhone(shop.settings.telephone_admin);
    let note = 'Vous réglerez en espèces à la réception de votre colis.';
    if (payload.mode_paiement === 'wave') note = `Pour finaliser votre paiement Wave, envoyez ${formatPrice(result.total)} au ${phone} via l'application Wave, puis transmettez la capture de la transaction sur WhatsApp.`;
    if (payload.mode_paiement === 'orange_money') note = `Pour finaliser votre paiement Orange Money, envoyez ${formatPrice(result.total)} au ${phone} via Orange Money, puis transmettez la capture de la transaction sur WhatsApp.`;
    refs.successNote.textContent = note;
    refs.successNote.hidden = false;
  }
  if (refs.successWhatsapp) {
    const fallback = waHref(shop.settings.telephone_admin, `Bonjour Univers Shoes, je viens de passer la commande ${result.reference} au nom de ${prenom} ${payload.client_nom}.`);
    refs.successWhatsapp.href = result.whatsapp_url || fallback;
  }
  window.scrollTo({ top: 0, behavior: 'auto' });
}

/* --------------------------------------------------------------- abandoned */

async function syncAbandoned(consent) {
  if (lastOrder) return;
  const telephone = normalizePhone(refs.phone.value);
  if (!telephone || !shop.cart.length) return;
  try {
    await api('/abandoned-carts', {
      method: 'POST',
      body: {
        request_id: getRequestId(), telephone,
        prenom: refs.fullName.value.trim().split(/\s+/)[0] || '',
        consentement: Boolean(consent), items: cartItems()
      }
    });
  } catch { /* service facultatif : on n'interrompt pas la commande */ }
}

/* ------------------------------------------------------------------ events */

if (refs.paymentOptions) {
  refs.paymentOptions.addEventListener('change', event => {
    if (event.target?.name !== 'mode_paiement') return;
    payment = event.target.value;
    renderPaymentOptions();
  });
}

if (refs.form) {
  refs.form.addEventListener('submit', event => {
    event.preventDefault();
    if (submitting) return;
    const check = validate();
    if (!check.ok) return;
    openConfirm(check.payload);
  });
  ['fullName', 'phone', 'quartier', 'address'].forEach(field => {
    refs[field]?.addEventListener('input', () => setFieldError(field, ''));
    refs[field]?.addEventListener('change', () => setFieldError(field, ''));
  });
  refs.phone?.addEventListener('blur', () => { if (refs.consent?.checked) syncAbandoned(true); });
  refs.consent?.addEventListener('change', () => syncAbandoned(refs.consent.checked));
}

refs.confirmBack?.addEventListener('click', closeConfirm);
refs.confirmClose?.addEventListener('click', closeConfirm);
refs.confirmSend?.addEventListener('click', submitOrder);
refs.dialog?.addEventListener('click', event => { if (event.target === refs.dialog) closeConfirm(); });
refs.dialog?.addEventListener('cancel', () => { pending = null; });
document.addEventListener('keydown', event => { if (event.key === 'Escape' && refs.dialog?.open) pending = null; });

document.addEventListener('shop:cart-change', () => {
  if (lastOrder) return;
  if (!shop.cart.length) { pending = null; showMessage(''); }
  renderView();
});

(async function start() {
  await initShop();
  renderPaymentOptions();
  renderView();
  if (shop.settings.maintenance) showMessage('La boutique est momentanément en maintenance. Vous pouvez préparer votre commande, elle sera enregistrée dès la réouverture.');
})();
