import { formatAmount } from './promos.js';

const paymentLabel = { livraison: 'À la livraison', wave: 'Wave', orange_money: 'Orange Money' };
const DEFAULT_FROM = 'Univers Shoes <onboarding@resend.dev>';

const trim = (value, max) => {
  const clean = String(value ?? '').replace(/\s+/g, ' ').trim();
  return clean.length > max ? clean.slice(0, max - 3) + '...' : clean;
};

function alertConfig() {
  return {
    resendKey: String(process.env.RESEND_API_KEY || '').trim(),
    from: String(process.env.RESEND_FROM || DEFAULT_FROM).trim() || DEFAULT_FROM,
    botToken: String(process.env.TELEGRAM_BOT_TOKEN || '').trim(),
    chatId: String(process.env.TELEGRAM_CHAT_ID || '').trim()
  };
}

export function alertsStatus(settings = {}) {
  const config = alertConfig();
  return {
    email: { configured: Boolean(config.resendKey), from: config.from, to: String(settings.email_admin || '').trim() },
    telegram: { configured: Boolean(config.botToken && config.chatId) }
  };
}

// Récapitulatif texte partagé par WhatsApp, l'e-mail et Telegram.
export function orderRecap(order, lines, settings, { greeting = false, alert = false } = {}) {
  const shop = settings?.nom_boutique || 'Univers Shoes';
  const subtotal = Number(order.sous_total ?? lines.reduce((sum, line) => sum + Number(line.sous_total || 0), 0));
  const delivery = Number(order.frais_livraison ?? 0);
  const remise = Number(order.remise ?? 0);
  const address = [order.adresse, order.quartier, order.ville].filter(Boolean).join(', ');
  return [
    ...(greeting ? ['Bonjour ' + shop + ','] : []),
    ...(alert ? ['Nouvelle commande ' + shop, 'Référence : ' + order.reference] : ['Commande ' + order.reference]),
    ...lines.map(line => `• ${line.quantite} × ${line.product_nom} (${line.taille}${line.couleur ? ', ' + line.couleur : ''})`),
    'Sous-total : ' + formatAmount(subtotal),
    ...(remise > 0 ? ['Remise' + (order.code_promo ? ' (' + order.code_promo + ')' : '') + ' : -' + formatAmount(remise)] : []),
    'Livraison : ' + (delivery === 0 ? 'gratuite' : formatAmount(delivery)),
    'Total : ' + formatAmount(order.total),
    'Client : ' + order.client_prenom + ' ' + order.client_nom + ' (' + order.client_telephone + ')',
    ...(order.client_email ? ['E-mail : ' + order.client_email] : []),
    'Adresse : ' + (address || 'Non renseignée'),
    ...(order.note_livraison ? ['Note : ' + order.note_livraison] : []),
    'Paiement : ' + (paymentLabel[order.mode_paiement] || order.mode_paiement)
  ].join('\n');
}

export async function sendEmailAlert(order, lines, settings) {
  const config = alertConfig();
  if (!config.resendKey) return { ok: false, skipped: true, detail: 'RESEND_API_KEY manquante.' };
  const to = String(settings?.email_admin || '').trim();
  if (!to) return { ok: false, detail: "Renseignez l'e-mail du vendeur dans les paramètres." };
  const test = String(order.reference || '').startsWith('TEST');
  const subject = (test ? '[Test] ' : '') + 'Nouvelle commande ' + order.reference + ' - ' + formatAmount(order.total);
  try {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      redirect: 'error',
      signal: AbortSignal.timeout(8000),
      headers: { Authorization: 'Bearer ' + config.resendKey, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: config.from, to: [to], subject, text: orderRecap(order, lines, settings, { alert: true }) })
    });
    const payload = await response.json().catch(() => null);
    if (!response.ok) {
      return { ok: false, detail: trim(payload?.message || ('Resend a répondu HTTP ' + response.status), 200) };
    }
    return { ok: true, detail: 'E-mail envoyé à ' + to + '.' };
  } catch {
    return { ok: false, detail: 'Service e-mail injoignable.' };
  }
}

export async function sendTelegramAlert(order, lines, settings) {
  const config = alertConfig();
  if (!config.botToken || !config.chatId) {
    return { ok: false, skipped: true, detail: 'TELEGRAM_BOT_TOKEN ou TELEGRAM_CHAT_ID manquant.' };
  }
  try {
    const response = await fetch('https://api.telegram.org/bot' + config.botToken + '/sendMessage', {
      method: 'POST',
      redirect: 'error',
      signal: AbortSignal.timeout(8000),
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: config.chatId,
        text: trim(orderRecap(order, lines, settings, { alert: true }), 4000),
        disable_web_page_preview: true
      })
    });
    const payload = await response.json().catch(() => null);
    if (!response.ok || !payload?.ok) {
      return { ok: false, detail: trim(payload?.description || ('Telegram a répondu HTTP ' + response.status), 200) };
    }
    return { ok: true, detail: 'Message Telegram envoyé.' };
  } catch {
    return { ok: false, detail: 'Service Telegram injoignable.' };
  }
}

// Notification facultative par WhatsApp Cloud API (variables d'environnement requises).
async function sendWhatsAppCloud(order, lines, settings) {
  const url = process.env.WHATSAPP_API_URL;
  const token = process.env.WHATSAPP_API_TOKEN;
  const phoneNumber = String(settings?.telephone_admin ?? '').replace(/\D/g, '');
  if (!url || !token || !phoneNumber || !/^https:\/\/graph\.facebook\.com\//.test(url)) return;
  try {
    const response = await fetch(url, {
      method: 'POST', redirect: 'error', signal: AbortSignal.timeout(8000),
      headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        messaging_product: 'whatsapp', to: phoneNumber, type: 'text',
        text: { body: orderRecap(order, lines, settings, { alert: true }) }
      })
    });
    if (!response.ok) console.warn('Notification vendeur WhatsApp : HTTP ' + response.status);
  } catch {
    console.warn('Notification vendeur WhatsApp indisponible.');
  }
}

// Envoi non bloquant : une panne e-mail ou Telegram ne doit jamais empêcher une commande.
export async function notifyNewOrder(order, lines, settings) {
  const config = alertConfig();
  const tasks = [sendWhatsAppCloud(order, lines, settings)];
  if (config.resendKey) {
    tasks.push(sendEmailAlert(order, lines, settings).then(result => {
      if (!result.ok) console.warn('Alerte e-mail : ' + result.detail);
    }));
  }
  if (config.botToken && config.chatId) {
    tasks.push(sendTelegramAlert(order, lines, settings).then(result => {
      if (!result.ok) console.warn('Alerte Telegram : ' + result.detail);
    }));
  }
  await Promise.allSettled(tasks);
}

// Envoi d'une commande fictive pour vérifier la configuration depuis l'espace vendeur.
export async function testAlerts(settings) {
  const order = {
    reference: 'TEST-' + new Date().toISOString().slice(0, 10).replace(/-/g, ''),
    client_prenom: 'Test', client_nom: 'Alerte', client_telephone: '+221 77 000 00 00',
    adresse: 'Commande de test', quartier: '', ville: 'Dakar', note_livraison: '',
    sous_total: 25000, frais_livraison: 0, remise: 0, code_promo: null, total: 25000, mode_paiement: 'livraison'
  };
  const lines = [{ quantite: 1, product_nom: 'Chaussure de test', taille: '42', couleur: 'Noir', sous_total: 25000 }];
  const [email, telegram] = await Promise.all([
    sendEmailAlert(order, lines, settings),
    sendTelegramAlert(order, lines, settings)
  ]);
  return { email, telegram };
}
