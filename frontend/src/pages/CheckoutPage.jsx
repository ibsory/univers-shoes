import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  FiArrowLeft, FiArrowRight, FiCheck, FiCopy, FiExternalLink, FiLock, FiMapPin, FiPhone, FiShoppingBag,
  FiSmartphone, FiTag, FiTruck, FiUser, FiX
} from 'react-icons/fi';
import { FaWhatsapp } from 'react-icons/fa';
import { useShop } from '../context/ShopContext.jsx';
import { api } from '../lib/api.js';
import {
  applyPageMeta, assetUrl, digits, formatPhone, formatPrice, getRequestId, normalizePhone,
  paymentLabel, paymentMethods, priceOf, promoRemise, promoStorageKey, resetRequestId, waHref
} from '../lib/shop.js';

function readStoredPromo() {
  try {
    const stored = JSON.parse(sessionStorage.getItem(promoStorageKey));
    return stored && typeof stored.code === 'string' && stored.code ? stored : null;
  } catch { return null; }
}

const quartiers = [
  'Colobane', 'Medina', 'Plateau', 'Grand Dakar', 'Fann-Point E', 'Liberté', 'HLM',
  'Parcelles Assainies', 'Ouakam', 'Ngor', 'Yoff', 'Almadies', 'Sacré-Cœur', 'Mermoz',
  'Sicap', 'Pikine', 'Guédiawaye', 'Rufisque', 'Thiaroye', 'Autre quartier'
];

const emptyForm = { fullName: '', phone: '', quartier: '', address: '', notes: '', consent: false };
const mobileLabels = { wave: 'Wave', orange_money: 'Orange Money' };

function paymentLink(id, settings) {
  const raw = id === 'wave' ? settings.wave_lien : id === 'orange_money' ? settings.orange_money_lien : '';
  const value = String(raw || '').trim();
  return /^https:\/\//i.test(value) ? value : '';
}

function paymentMerchant(id, settings) {
  if (!mobileLabels[id]) return '';
  const raw = id === 'wave' ? settings.wave_marchand : settings.orange_money_marchand;
  return String(raw || '').trim() || String(settings.telephone_admin || '').trim();
}

function displayMerchant(value) {
  const raw = String(value || '').trim();
  return raw && /^[+\d\s().-]+$/.test(raw) && digits(raw).length >= 9 ? formatPhone(raw) : raw;
}

function paymentDescription(id, settings, label) {
  if (id === 'livraison') return 'Payez en espèces lors de la réception de votre colis. Le livreur vous remettra votre commande contre paiement.';
  if (paymentLink(id, settings)) return `Après validation, vous serez redirigé vers ${label} pour faire le paiement direct sur le code marchand du vendeur.`;
  return `Après validation, vous paierez directement par ${label} sur le code marchand du vendeur.`;
}

export default function CheckoutPage() {
  const {
    cart, cartCount, totals, settings, promoCodes, clearCart, refreshCatalog, showToast
  } = useShop();
  const [form, setForm] = useState(emptyForm);
  const [errors, setErrors] = useState({});
  const [payment, setPayment] = useState('livraison');
  const [pending, setPending] = useState(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [lastOrder, setLastOrder] = useState(null);
  const [formMessage, setFormMessage] = useState('');
  const [promoInput, setPromoInput] = useState('');
  const [promo, setPromo] = useState(readStoredPromo);
  const [promoError, setPromoError] = useState('');
  const [promoBusy, setPromoBusy] = useState(false);
  const [copied, setCopied] = useState('');
  const dialogRef = useRef(null);
  const lastOrderRef = useRef(null);
  const formRef = useRef(form);
  const copyTimer = useRef(null);
  lastOrderRef.current = lastOrder;
  formRef.current = form;

  useEffect(() => () => clearTimeout(copyTimer.current), []);

  async function copyMerchant(value) {
    if (!value) return;
    let done = false;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(value);
        done = true;
      }
    } catch { done = false; }
    if (!done) {
      try {
        const area = document.createElement('textarea');
        area.value = value;
        area.setAttribute('readonly', '');
        area.className = 'sr-only';
        document.body.appendChild(area);
        area.select();
        done = document.execCommand('copy');
        area.remove();
      } catch { done = false; }
    }
    if (!done) {
      showToast('Copie impossible. Notez le code marchand affiché.');
      return;
    }
    setCopied(value);
    clearTimeout(copyTimer.current);
    copyTimer.current = setTimeout(() => setCopied(''), 2200);
    showToast('Code marchand copié.');
  }

  const methods = useMemo(() => paymentMethods(settings), [settings]);

  useEffect(() => {
    if (!methods.some(method => method.id === payment)) setPayment('livraison');
  }, [methods, payment]);

  useEffect(() => {
    applyPageMeta({
      title: lastOrder ? 'Commande confirmée | Univers Shoes' : 'Finaliser ma commande | Univers Shoes',
      description: 'Finalisez votre commande Univers Shoes : livraison gratuite sur tout Dakar, paiement à la livraison, Wave ou Orange Money.',
      url: window.location.origin + '/checkout',
      type: 'website'
    });
  }, [lastOrder]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (dialogOpen && !dialog.open) dialog.showModal();
    if (!dialogOpen && dialog.open) dialog.close();
  }, [dialogOpen]);

  const { subtotal, delivery } = totals;
  // Estimation affichée en direct ; le serveur recalcule et verrouille la remise réelle à l'enregistrement.
  const remise = promo ? promoRemise(promo, subtotal) : 0;
  const total = Math.max(0, subtotal + delivery - remise);
  const availableCodes = promoCodes.filter(item => item.code !== promo?.code).slice(0, 4);
  const deliveryText = value => {
    if (value === 0) return Number(settings.frais_livraison) <= 0 ? 'Gratuite' : 'Offerte';
    return formatPrice(value);
  };

  function storePromo(next) {
    setPromo(next);
    try {
      if (next) sessionStorage.setItem(promoStorageKey, JSON.stringify(next));
      else sessionStorage.removeItem(promoStorageKey);
    } catch { /* stockage indisponible */ }
  }

  useEffect(() => {
    if (!promo) return;
    if (!promo.code || subtotal < Number(promo.minimum || 0)) {
      storePromo(null);
      setPromoError(promo.code && Number(promo.minimum) > 0
        ? "Ce code promo n'est plus applicable : minimum d'achat de " + formatPrice(promo.minimum) + '.'
        : '');
    }
  }, [promo, subtotal]);

  async function applyPromoCode(raw) {
    const code = String(raw ?? '').trim().toUpperCase().replace(/\s+/g, '');
    if (!code) { setPromoError('Saisissez un code promo.'); return; }
    if (!subtotal) { setPromoError("Ajoutez un article avant d'appliquer un code promo."); return; }
    if (promoBusy) return;
    setPromoBusy(true);
    setPromoError('');
    try {
      const result = await api('/promo-codes/valider', { method: 'POST', body: { code, sous_total: subtotal } });
      storePromo(result);
      setPromoInput('');
      showToast('Code promo ' + result.code + ' appliqué.');
    } catch (error) {
      storePromo(null);
      setPromoError(error?.message || "Ce code promo n'est pas valide.");
    } finally {
      setPromoBusy(false);
    }
  }

  function removePromo() {
    storePromo(null);
    setPromoError('');
    setPromoInput('');
  }

  function updateField(name, value) {
    setForm(current => ({ ...current, [name]: value }));
    if (errors[name]) setErrors(current => ({ ...current, [name]: '' }));
  }

  function cartItems() {
    return cart.map(item => ({
      product_id: item.product.id,
      taille: item.taille,
      couleur: item.couleur || '',
      quantite: item.quantite
    }));
  }

  async function syncAbandoned(consent) {
    if (lastOrderRef.current) return;
    const current = formRef.current;
    const telephone = normalizePhone(current.phone);
    if (!telephone || !cart.length) return;
    try {
      await api('/abandoned-carts', {
        method: 'POST',
        body: {
          request_id: getRequestId(),
          telephone,
          prenom: current.fullName.trim().split(/\s+/)[0] || '',
          consentement: Boolean(consent),
          items: cartItems()
        }
      });
    } catch { /* service facultatif : on n'interrompt pas la commande */ }
  }

  function validate() {
    setErrors({});
    const nextErrors = {};
    const order = ['fullName', 'phone', 'quartier', 'address'];
    const rawName = form.fullName.trim().replace(/\s+/g, ' ');
    const parts = rawName.split(' ').filter(Boolean);
    if (parts.length < 2) nextErrors.fullName = 'Indiquez votre prénom et votre nom.';
    else if (rawName.length > 200) nextErrors.fullName = 'Le nom est trop long.';

    const phone = normalizePhone(form.phone);
    if (!phone) nextErrors.phone = 'Numéro sénégalais invalide. Exemple : 77 123 45 67.';

    const quartier = form.quartier;
    if (!quartier) nextErrors.quartier = 'Sélectionnez votre quartier.';

    const address = form.address.trim();
    if (quartier === 'Autre quartier' && address.length < 3) nextErrors.address = 'Précisez votre quartier et un point de repère.';

    const firstInvalid = order.find(field => nextErrors[field]);
    if (firstInvalid) {
      setErrors(nextErrors);
      setFormMessage('Veuillez corriger les champs indiqués avant de continuer.');
      setTimeout(() => document.getElementById(firstInvalid)?.focus(), 0);
      return null;
    }
    setFormMessage('');
    return {
      request_id: getRequestId(),
      client_prenom: parts[0].slice(0, 100),
      client_nom: parts.slice(1).join(' ').slice(0, 100),
      client_telephone: phone,
      adresse: (address || quartier).slice(0, 500),
      quartier,
      ville: 'Dakar',
      note_livraison: form.notes.trim().slice(0, 500),
      mode_paiement: payment,
      code_promo: promo?.code || '',
      items: cartItems()
    };
  }

  function handleSubmit(event) {
    event.preventDefault();
    if (submitting) return;
    const payload = validate();
    if (!payload) return;
    setPending(payload);
    setDialogOpen(true);
  }

  function closeConfirm() {
    if (submitting) return;
    setDialogOpen(false);
    setPending(null);
  }

  async function confirmOrder() {
    if (submitting || !pending) return;
    setSubmitting(true);
    setFormMessage('');
    try {
      const result = await api('/orders', { method: 'POST', body: pending });
      setDialogOpen(false);
      setPending(null);
      setLastOrder({ ...result, payload: pending });
      resetRequestId();
      clearCart();
      storePromo(null);
      setPromoError('');
      window.scrollTo({ top: 0, behavior: 'auto' });
    } catch (error) {
      setDialogOpen(false);
      setPending(null);
      setFormMessage(error?.message || "La commande n'a pas pu être envoyée. Réessayez.");
      if (error?.status === 400 && promo) {
        storePromo(null);
        setPromoError(error?.message || "Le code promo n'a pas pu être appliqué.");
      }
      if (error?.status === 409 || error?.status === 400) {
        try { await refreshCatalog(); } catch { /* le message d'erreur initial reste affiché */ }
      }
      setTimeout(() => document.getElementById('submit-order')?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 50);
    } finally {
      setSubmitting(false);
    }
  }

  if (lastOrder) {
    const payload = lastOrder.payload;
    const prenom = payload.client_prenom;
    let note = 'Vous réglerez en espèces à la réception de votre colis.';
    let wallet = null;
    if (mobileLabels[payload.mode_paiement]) {
      const label = mobileLabels[payload.mode_paiement];
      const link = paymentLink(payload.mode_paiement, settings);
      const merchantRaw = paymentMerchant(payload.mode_paiement, settings);
      const merchant = displayMerchant(merchantRaw);
      note = link
        ? `Vous allez être redirigé vers ${label} pour payer directement ${formatPrice(lastOrder.total)} sur le code marchand du vendeur.`
        : merchant
          ? `Ouvrez votre application ${label} et payez directement ${formatPrice(lastOrder.total)} sur le code marchand du vendeur ci-dessous.`
          : `Ouvrez votre application ${label} et payez directement ${formatPrice(lastOrder.total)} sur le code marchand du vendeur.`;
      wallet = { label, link, merchantRaw, merchant };
    }
    const fallback = waHref(settings.telephone_admin, `Bonjour Univers Shoes, je viens de passer la commande ${lastOrder.reference} au nom de ${prenom} ${payload.client_nom}.`);
    const successRemise = Number(lastOrder.remise || 0);
    const rows = [
      ['Référence', lastOrder.reference],
      ...(successRemise > 0 ? [
        ['Sous-total', formatPrice(lastOrder.sous_total ?? subtotal)],
        ['Remise' + (lastOrder.code_promo ? ' (' + lastOrder.code_promo + ')' : ''), '-' + formatPrice(successRemise)]
      ] : []),
      ['Total', formatPrice(lastOrder.total)],
      ['Paiement', paymentLabel(payload.mode_paiement)],
      ['Livraison', `Gratuite, ${payload.quartier}`],
      ['Téléphone', formatPhone(payload.client_telephone)]
    ];
    return (
      <main className="min-h-screen bg-gray-50">
        <div className="max-w-6xl mx-auto px-4 py-8 sm:py-12">
          <div className="flex items-center gap-2 mb-8">
            <Link className="flex items-center gap-1 text-sm text-gray-500 hover:text-amber-600 transition-colors" to="/catalogue"><FiArrowLeft size={14} /> Catalogue</Link>
            <span className="text-gray-300">/</span>
            <span id="breadcrumb-current" className="text-sm font-medium text-gray-800">Commande confirmée</span>
          </div>
          <h1 id="checkout-title" className="font-display text-2xl sm:text-3xl font-bold text-gray-900 mb-8">Merci pour votre commande</h1>
          <div id="checkout-success" className="max-w-2xl mx-auto">
            <div className="bg-white rounded-3xl shadow-sm border border-gray-100 p-8 sm:p-10 text-center">
              <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-5 text-green-600">
                <FiCheck size={30} strokeWidth={2.5} />
              </div>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-gray-900">Commande envoyée !</h2>
              <p id="success-text" className="text-sm text-gray-500 mt-3 leading-relaxed">
                Merci {prenom} ! Votre commande {lastOrder.reference} a bien été enregistrée et transmise au vendeur. Il vous contactera pour organiser la livraison gratuite.
              </p>
              <div id="success-recap" className="mt-6 bg-gray-50 rounded-2xl p-5 text-left space-y-2.5">
                {rows.map(([label, value]) => (
                  <div key={label} className="flex items-center justify-between gap-4 text-sm">
                    <span className="text-gray-500">{label}</span>
                    <span className="font-semibold text-gray-900 text-right">{value}</span>
                  </div>
                ))}
              </div>
              <p id="success-payment-note" className="text-xs text-gray-500 mt-4 leading-relaxed text-left bg-amber-50 border border-amber-100 rounded-xl p-4">{note}</p>
              {wallet && (wallet.link || wallet.merchant) && (
                <div className="success-payment-box">
                  {wallet.link ? (
                    <>
                      <a id="success-pay-link" href={wallet.link} target="_blank" rel="noopener noreferrer" className="success-pay-btn">
                        Payer maintenant avec {wallet.label} <FiExternalLink size={15} />
                      </a>
                      {wallet.merchant && (
                        <p className="success-merchant-note">Code marchand : <strong>{wallet.merchant}</strong></p>
                      )}
                    </>
                  ) : (
                    <>
                      <p className="success-merchant-label">Code marchand {wallet.label}</p>
                      <div className="success-merchant-row">
                        <strong id="success-merchant-code">{wallet.merchant}</strong>
                        <button type="button" id="copy-merchant" onClick={() => copyMerchant(wallet.merchantRaw)} className="success-copy-btn">
                          {copied === wallet.merchantRaw ? <FiCheck size={14} /> : <FiCopy size={14} />}
                          {copied === wallet.merchantRaw ? 'Copié' : 'Copier le code'}
                        </button>
                      </div>
                    </>
                  )}
                </div>
              )}
              <div className="mt-6 flex flex-col sm:flex-row gap-3 justify-center">
                <a id="success-whatsapp" href={lastOrder.whatsapp_url || fallback} target="_blank" rel="noopener noreferrer" className="inline-flex items-center justify-center gap-2 bg-green-500 hover:bg-green-600 text-white font-semibold px-6 py-3.5 rounded-xl text-sm transition-colors">
                  <FaWhatsapp size={18} /> Envoyer le récapitulatif sur WhatsApp
                </a>
                <Link to="/" className="inline-flex items-center justify-center gap-2 bg-black hover:bg-amber-500 hover:text-black text-white font-semibold px-6 py-3.5 rounded-xl text-sm transition-colors">Continuer mes achats</Link>
              </div>
              <p className="text-xs text-gray-400 mt-5 leading-relaxed">Le vendeur a reçu votre commande. Il vous contactera pour organiser la livraison gratuite.</p>
            </div>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-gray-50">
      <div className="max-w-6xl mx-auto px-4 py-8 sm:py-12">
        <div className="flex items-center gap-2 mb-8">
          <Link className="flex items-center gap-1 text-sm text-gray-500 hover:text-amber-600 transition-colors" to="/catalogue"><FiArrowLeft size={14} /> Catalogue</Link>
          <span className="text-gray-300">/</span>
          <span id="breadcrumb-current" className="text-sm font-medium text-gray-800">Finaliser ma commande</span>
        </div>
        <h1 id="checkout-title" className="font-display text-2xl sm:text-3xl font-bold text-gray-900 mb-8">Votre commande</h1>

        {!cart.length ? (
          <div id="checkout-empty" className="bg-white rounded-3xl shadow-sm border border-gray-100 p-8 sm:p-12 text-center">
            <div className="w-20 h-20 bg-amber-50 rounded-full flex items-center justify-center mx-auto mb-5 text-amber-500">
              <FiShoppingBag size={34} />
            </div>
            <h2 className="font-display text-2xl font-bold text-gray-900">Votre panier est vide</h2>
            <p className="text-sm text-gray-500 mt-2 max-w-md mx-auto leading-relaxed">Ajoutez une paire à votre panier pour passer commande. La livraison est gratuite sur tout Dakar.</p>
            <Link to="/catalogue" className="mt-6 inline-flex items-center justify-center gap-2 bg-black text-white px-6 py-3.5 rounded-full text-sm font-medium hover:bg-amber-500 hover:text-black transition-colors">
              Voir le catalogue <FiArrowRight size={16} />
            </Link>
          </div>
        ) : (
          <div id="checkout-content" className="grid grid-cols-1 lg:grid-cols-5 gap-8">
            <div className="lg:col-span-3">
              <form id="checkout-form" className="space-y-6" noValidate onSubmit={handleSubmit}>
                <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 space-y-5">
                  <div className="flex items-center gap-3 mb-2">
                    <div className="w-8 h-8 bg-black rounded-full flex items-center justify-center text-amber-400 text-sm font-bold shrink-0">1</div>
                    <h2 className="font-semibold text-gray-900 text-lg">Vos informations</h2>
                  </div>
                  <div>
                    <label htmlFor="fullName" className="block text-sm font-medium text-gray-700 mb-1.5">Nom complet *</label>
                    <div className="relative">
                      <FiUser size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                      <input id="fullName" name="fullName" type="text" maxLength="200" autoComplete="name" required placeholder="Ex : Moussa Diallo"
                        value={form.fullName} onChange={event => updateField('fullName', event.target.value)}
                        aria-invalid={Boolean(errors.fullName)}
                        className={'w-full pl-10 pr-4 py-3 border rounded-xl text-sm focus:outline-none focus:ring-2 transition-colors ' + (errors.fullName ? 'border-red-400 focus:ring-red-100' : 'border-gray-200 focus:ring-amber-200 focus:border-amber-400')} />
                    </div>
                    {errors.fullName && <p id="err-fullName" className="text-xs text-red-600 mt-1.5" role="alert">{errors.fullName}</p>}
                  </div>
                  <div>
                    <label htmlFor="phone" className="block text-sm font-medium text-gray-700 mb-1.5">Numéro de téléphone * <span className="text-gray-400 font-normal">(Sénégal)</span></label>
                    <div className="relative">
                      <div className="absolute left-3 top-1/2 -translate-y-1/2 flex items-center gap-1 pointer-events-none">
                        <span className="text-base" aria-hidden="true">🇸🇳</span>
                        <FiPhone size={14} className="text-gray-400" />
                      </div>
                      <input id="phone" name="phone" type="tel" inputMode="tel" maxLength="20" autoComplete="tel" required placeholder="77 123 45 67"
                        value={form.phone} onChange={event => updateField('phone', event.target.value)}
                        onBlur={() => { if (form.consent) syncAbandoned(true); }}
                        aria-invalid={Boolean(errors.phone)}
                        className={'w-full pl-14 pr-4 py-3 border rounded-xl text-sm focus:outline-none focus:ring-2 transition-colors ' + (errors.phone ? 'border-red-400 focus:ring-red-100' : 'border-gray-200 focus:ring-amber-200 focus:border-amber-400')} />
                    </div>
                    {errors.phone && <p id="err-phone" className="text-xs text-red-600 mt-1.5" role="alert">{errors.phone}</p>}
                  </div>
                  <label className="flex items-start gap-3 p-3.5 bg-gray-50 rounded-xl border border-gray-100 cursor-pointer hover:border-amber-200 transition-colors">
                    <input id="abandoned-consent" type="checkbox" checked={form.consent}
                      onChange={event => { updateField('consent', event.target.checked); syncAbandoned(event.target.checked); }}
                      className="mt-0.5 w-4 h-4 accent-amber-500 shrink-0" />
                    <span className="text-xs text-gray-600 leading-relaxed"><strong className="font-semibold text-gray-800">Me prévenir sur WhatsApp</strong> si je n'ai pas terminé ma commande. Facultatif, uniquement pour cette commande.</span>
                  </label>
                </div>

                <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 space-y-5">
                  <div className="flex items-center gap-3 mb-2">
                    <div className="w-8 h-8 bg-black rounded-full flex items-center justify-center text-amber-400 text-sm font-bold shrink-0">2</div>
                    <h2 className="font-semibold text-gray-900 text-lg">Adresse de livraison</h2>
                  </div>
                  <div>
                    <label htmlFor="quartier" className="block text-sm font-medium text-gray-700 mb-1.5">Quartier / Zone * <span className="text-gray-400 font-normal">(Dakar)</span></label>
                    <div className="relative">
                      <FiMapPin size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
                      <select id="quartier" name="quartier" required value={form.quartier} onChange={event => updateField('quartier', event.target.value)}
                        aria-invalid={Boolean(errors.quartier)}
                        className={'w-full pl-10 pr-4 py-3 border rounded-xl text-sm focus:outline-none focus:ring-2 transition-colors appearance-none bg-white ' + (errors.quartier ? 'border-red-400 focus:ring-red-100' : 'border-gray-200 focus:ring-200 focus:border-amber-400')}>
                        <option value="">Sélectionner votre quartier</option>
                        {quartiers.map(name => <option key={name} value={name}>{name}</option>)}
                      </select>
                    </div>
                    {errors.quartier && <p id="err-quartier" className="text-xs text-red-600 mt-1.5" role="alert">{errors.quartier}</p>}
                  </div>
                  <div>
                    <label htmlFor="address" className="block text-sm font-medium text-gray-700 mb-1.5">Adresse précise <span className="text-gray-400 font-normal">(facultatif)</span></label>
                    <textarea id="address" name="address" rows="3" maxLength="400" placeholder="Ex : Rue 12, Villa 8, près de la mosquée..."
                      value={form.address} onChange={event => updateField('address', event.target.value)}
                      aria-invalid={Boolean(errors.address)}
                      className={'w-full px-4 py-3 border rounded-xl text-sm focus:outline-none focus:ring-2 focus:border-amber-400 resize-none transition-colors ' + (errors.address ? 'border-red-400 focus:ring-red-100' : 'border-gray-200 focus:ring-amber-200')}></textarea>
                    {errors.address && <p id="err-address" className="text-xs text-red-600 mt-1.5" role="alert">{errors.address}</p>}
                  </div>
                  <div>
                    <label htmlFor="notes" className="block text-sm font-medium text-gray-700 mb-1.5">Notes <span className="text-gray-400 font-normal">(facultatif)</span></label>
                    <textarea id="notes" name="notes" rows="2" maxLength="400" placeholder="Horaires préférés, instructions spéciales..."
                      value={form.notes} onChange={event => updateField('notes', event.target.value)}
                      className="w-full px-4 py-3 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-amber-200 focus:border-amber-400 resize-none transition-colors"></textarea>
                  </div>
                </div>

                <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
                  <div className="flex items-center gap-3 mb-5">
                    <div className="w-8 h-8 bg-black rounded-full flex items-center justify-center text-amber-400 text-sm font-bold shrink-0">3</div>
                    <h2 className="font-semibold text-gray-900 text-lg">Mode de paiement</h2>
                  </div>
                  <div id="payment-options" className="space-y-3" role="radiogroup" aria-label="Mode de paiement">
                    {methods.map(method => {
                      const selected = method.id === payment;
                      const badge = method.id === 'livraison'
                        ? <span className="bg-green-100 text-green-700 text-[10px] font-bold px-2 py-0.5 rounded-full uppercase">Disponible</span>
                        : <span className="bg-amber-100 text-amber-800 text-[10px] font-bold px-2 py-0.5 rounded-full uppercase">Mobile Money</span>;
                      const points = method.id === 'livraison'
                        ? ['Aucun risque', 'Sans frais cachés', 'Vérifiez avant de payer']
                        : ['Paiement mobile', 'Code marchand du vendeur', 'Commande préparée dès réception'];
                      return (
                        <label key={method.id} className={'payment-option flex items-start gap-4 p-4 border-2 rounded-xl cursor-pointer transition-colors ' + (selected ? 'border-amber-400 bg-amber-50' : 'border-gray-200 bg-white hover:border-amber-300')}>
                          <input type="radio" name="mode_paiement" value={method.id} className="sr-only" checked={selected} onChange={() => setPayment(method.id)} />
                          <span className="w-5 h-5 rounded-full border-2 border-amber-500 flex items-center justify-center mt-0.5 shrink-0" aria-hidden="true">
                            {selected && <span className="w-2.5 h-2.5 rounded-full bg-amber-500"></span>}
                          </span>
                          <span className="flex-1 block">
                            <span className="flex items-center gap-2 flex-wrap">
                              {method.icon === 'banknote' ? <FiShoppingBag size={16} className="text-amber-600" /> : <FiSmartphone size={16} className="text-amber-600" />}
                              <span className="font-semibold text-gray-900 text-sm">{method.label}</span>
                              {badge}
                            </span>
                            <span className="block text-xs text-gray-500 mt-1.5 leading-relaxed">{paymentDescription(method.id, settings, method.label)}</span>
                            <span className="mt-2 flex items-center gap-3 flex-wrap text-[11px] text-gray-600">
                              {points.map(point => <span key={point} className="inline-flex items-center gap-1"><FiCheck size={11} className="text-green-600" />{point}</span>)}
                            </span>
                          </span>
                        </label>
                      );
                    })}
                  </div>
                  <p className="text-xs text-gray-400 mt-4 flex items-start gap-1.5">
                    <FiLock size={13} className="mt-0.5 shrink-0" />
                    Vous choisissez votre mode de paiement, puis vous confirmez votre commande.
                  </p>
                </div>

                {formMessage && <p id="form-message" className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-xl px-4 py-3" role="alert">{formMessage}</p>}
                <button type="submit" id="submit-order" disabled={submitting} className="w-full flex items-center justify-center gap-3 bg-amber-500 hover:bg-amber-600 disabled:bg-amber-300 text-black font-bold py-4 rounded-xl transition-all duration-300 hover:shadow-xl hover:shadow-amber-200 text-base">
                  <FiTruck size={18} />
                  <span id="submit-label">Vérifier ma commande : {formatPrice(total)}</span>
                </button>
                <p className="text-center text-xs text-gray-400 flex items-center justify-center gap-1.5">
                  <FiLock size={13} /> Vos données sont protégées et ne seront jamais partagées.
                </p>
              </form>
            </div>

            <div className="lg:col-span-2">
              <div id="summary-card" className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 lg:sticky lg:top-28">
                <h3 className="font-semibold text-gray-900 text-lg mb-5 font-display">Récapitulatif ({cartCount} article{cartCount > 1 ? 's' : ''})</h3>
                <div className="space-y-4 max-h-80 overflow-y-auto pr-1">
                  {cart.map(item => {
                    const product = item.product;
                    return (
                      <div key={[product.id, item.taille, item.couleur].join('|')} className="flex gap-3">
                        <div className="w-16 h-16 rounded-lg overflow-hidden bg-gray-50 shrink-0">
                          <img alt={product.nom} className="w-full h-full object-cover" src={assetUrl(product.images?.[0])} loading="lazy" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium text-gray-900 truncate">{product.nom}</p>
                          <p className="text-xs text-gray-500">Pointure {item.taille}{item.couleur ? ' · ' + item.couleur : ''} × {item.quantite}</p>
                          <p className="text-sm font-bold text-black mt-0.5">{formatPrice(priceOf(product) * item.quantite)}</p>
                        </div>
                      </div>
                    );
                  })}
                </div>
                <div className="promo-box">
                  <p className="promo-box-title"><FiTag size={13} className="text-amber-500" /> Code promo</p>
                  {promo ? (
                    <div className="promo-applied">
                      <div>
                        <strong>{promo.code}</strong>
                        <small>{remise > 0 ? 'Remise de ' + formatPrice(remise) + ' appliquée' : 'Code promo appliqué'}</small>
                      </div>
                      <button type="button" onClick={removePromo} className="promo-remove" aria-label={'Retirer le code promo ' + promo.code}>
                        <FiX size={13} /> Retirer
                      </button>
                    </div>
                  ) : (
                    <>
                      <div className="promo-form">
                        <input
                          id="promo-code"
                          value={promoInput}
                          onChange={event => { setPromoInput(event.target.value.toUpperCase()); if (promoError) setPromoError(''); }}
                          onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); applyPromoCode(promoInput); } }}
                          placeholder="Ex : UNIVERS20"
                          maxLength={30}
                          autoComplete="off"
                          autoCapitalize="characters"
                          spellCheck={false}
                          aria-label="Code promo"
                          aria-invalid={Boolean(promoError)}
                          className="promo-input"
                        />
                        <button type="button" onClick={() => applyPromoCode(promoInput)} disabled={promoBusy || !promoInput.trim()} className="promo-apply">
                          {promoBusy ? 'Vérification...' : 'Appliquer'}
                        </button>
                      </div>
                      {promoError && <p className="promo-error" role="alert">{promoError}</p>}
                      {availableCodes.length > 0 && (
                        <div className="promo-available">
                          <span>Codes actifs :</span>
                          {availableCodes.map(item => (
                            <button key={item.code} type="button" className="promo-chip" onClick={() => applyPromoCode(item.code)}>{item.code}</button>
                          ))}
                        </div>
                      )}
                    </>
                  )}
                </div>
                <div className="border-t border-gray-100 mt-5 pt-4 space-y-3">
                  <div className="flex justify-between text-sm text-gray-500"><span>Sous-total</span><span>{formatPrice(subtotal)}</span></div>
                  {remise > 0 && (
                    <div className="flex justify-between text-sm text-green-600 font-medium"><span>Remise ({promo?.code})</span><span>-{formatPrice(remise)}</span></div>
                  )}
                  <div className="flex justify-between text-sm text-green-600 font-medium"><span>Livraison</span><span>{deliveryText(delivery)}</span></div>
                  <div className="flex justify-between font-bold text-lg border-t border-gray-100 pt-3"><span>Total</span><span className="text-black">{formatPrice(total)}</span></div>
                </div>
                <div className="mt-5 bg-gray-50 rounded-xl p-4 space-y-2">
                  <p className="text-xs font-semibold text-gray-700 flex items-center gap-1"><FiTruck size={13} className="text-amber-500" />Livraison gratuite</p>
                  <p className="text-xs text-gray-500">Sur tout Dakar, le plus vite possible. Paiement à la réception ou Mobile Money.</p>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      <dialog
        id="confirm-dialog"
        ref={dialogRef}
        className="info-dialog confirm-dialog"
        aria-labelledby="confirm-title"
        onCancel={event => { event.preventDefault(); closeConfirm(); }}
        onClick={event => { if (event.target === dialogRef.current) closeConfirm(); }}
      >
        <div className="info-dialog-panel">
          <button type="button" id="confirm-close" onClick={closeConfirm} className="absolute top-4 right-4 p-2 rounded-full text-gray-400 hover:text-gray-900 hover:bg-gray-100 transition-colors" aria-label="Fermer">
            <FiX size={16} />
          </button>
          <h2 id="confirm-title">Confirmer votre commande</h2>
          <p className="text-sm text-gray-500 mb-4">Vérifiez les informations ci-dessous. La commande sera envoyée au vendeur uniquement après votre confirmation.</p>
          <div id="confirm-body" className="confirm-body">
            {pending && (
              <>
                <ul className="confirm-items">
                  {cart.map(item => (
                    <li key={[item.product.id, item.taille, item.couleur].join('|')}>
                      <span>{item.quantite} × {item.product.nom} <span className="text-gray-400">(pointure {item.taille}{item.couleur ? ', ' + item.couleur : ''})</span></span>
                      <span className="font-medium text-gray-800 whitespace-nowrap">{formatPrice(priceOf(item.product) * item.quantite)}</span>
                    </li>
                  ))}
                </ul>
                <div className="confirm-rows">
                  <div><span>Client</span><strong>{pending.client_prenom} {pending.client_nom}</strong></div>
                  <div><span>Téléphone</span><strong>{formatPhone(pending.client_telephone)}</strong></div>
                  <div><span>Livraison</span><strong>{[pending.adresse, pending.quartier, pending.ville].filter((value, index, list) => value && list.indexOf(value) === index).join(', ')}</strong></div>
                  <div><span>Paiement</span><strong>{paymentLabel(pending.mode_paiement)}</strong></div>
                  <div><span>Sous-total ({cartCount} article{cartCount > 1 ? 's' : ''})</span><strong>{formatPrice(subtotal)}</strong></div>
                  {remise > 0 && (
                    <div><span>Remise{promo?.code ? ' (' + promo.code + ')' : ''}</span><strong className="text-green-600">-{formatPrice(remise)}</strong></div>
                  )}
                  <div><span>Livraison</span><strong className="text-green-600">{deliveryText(delivery)}</strong></div>
                  <div className="confirm-total"><span>Total à régler</span><strong>{formatPrice(total)}</strong></div>
                </div>
                {mobileLabels[pending.mode_paiement] && (
                  <p id="confirm-payment-note" className="confirm-payment-note">
                    {paymentLink(pending.mode_paiement, settings)
                      ? `Après confirmation, vous serez redirigé vers ${mobileLabels[pending.mode_paiement]} pour payer directement le montant sur le code marchand du vendeur.`
                      : `Après confirmation, le code marchand ${mobileLabels[pending.mode_paiement]} s'affichera pour payer directement le montant.`}
                  </p>
                )}
              </>
            )}
          </div>
          <div className="confirm-actions">
            <button type="button" id="confirm-back" onClick={closeConfirm} disabled={submitting} className="inline-flex items-center justify-center gap-2 border border-gray-300 bg-white hover:bg-gray-50 text-gray-800 font-semibold px-5 py-3.5 rounded-xl text-sm transition-colors">Modifier</button>
            <button type="button" id="confirm-send" onClick={confirmOrder} disabled={submitting} className="inline-flex items-center justify-center gap-2 bg-amber-500 hover:bg-amber-600 disabled:bg-amber-300 text-black font-bold px-5 py-3.5 rounded-xl text-sm transition-colors">
              {submitting ? 'Envoi en cours...' : 'Confirmer et envoyer la commande'}
            </button>
          </div>
        </div>
      </dialog>
    </main>
  );
}
