import { api } from './api.js';
import { DEMO } from './config.js';
import { categories as demoCategories, products as demoProducts, settings as demoSettings } from './demo-data.js';
import { escapeHtml as h, formatPrice as money, safeImage, openDialog, readLocal, writeLocal } from './cart.js';

const app = document.querySelector('#admin-app');
const page = document.body.dataset.page;
const dialog = document.querySelector('#admin-dialog');
const tokenKey = 'univers-shoes.admin-token.v1';
const labels = {
  nouveau: 'Nouveau', confirme: 'Confirmé', en_preparation: 'En préparation',
  en_route: 'En route', livre: 'Livré', annule: 'Annulé'
};
const payments = { livraison: 'À la livraison', wave: 'Wave', orange_money: 'Orange Money' };
const sections = {
  dashboard: 'Tableau de bord', orders: 'Commandes', products: 'Produits', edit: 'Ajouter un produit',
  categories: 'Catégories', clients: 'Clients', settings: 'Paramètres', logs: 'Journal d’activité'
};
const icons = {
  bag: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 7h14l2 14H3L5 7Z"/><path d="M9 9V6a3 3 0 1 1 6 0v3"/></svg>',
  wallet: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6h16a2 2 0 0 1 2 2v10H3Z"/><path d="M3 6V5a1 1 0 0 1 1-1h13"/><path d="M16 12h5"/></svg>',
  clock: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
  box: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 3 9 5v8l-9 5-9-5V8l9-5Z"/><path d="m3 8 9 5 9-5M12 13v8"/></svg>',
  eye: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg>'
};
const image = value => h('../../' + safeImage(value)).replace(/^\.\.\/\.\.\/(https:\/\/)/, '$1');
const date = value => new Intl.DateTimeFormat('fr-SN', { dateStyle: 'short', timeStyle: 'short', timeZone: 'Africa/Dakar' }).format(new Date(value));
const logo = '<a class="wordmark" href="../../">UNIVERS<span>SHOES</span></a>';
const whatsapp = phone => 'https://wa.me/' + String(phone).replace(/\D/g, '');
const options = (entries, current) => entries.map(([key,label]) =>
  `<option value="${h(key)}" ${key === current ? 'selected' : ''}>${h(label)}</option>`).join('');
const table = (columns, rows) => rows.length
  ? `<div class="table-wrap"><table><thead><tr>${columns.map(text => '<th scope="col">' + h(text) + '</th>').join('')}</tr></thead><tbody>${rows.join('')}</tbody></table></div>`
  : '<p class="empty-state">Aucun résultat pour le moment.</p>';
const statusPill = value => `<span class="status-pill status-${h(value)}">${h(labels[value] ?? value)}</span>`;
const state = {
  section: 'dashboard', orderFilter: '', products: [], categories: [], orders: [],
  profile: null, badge: 0, productEdit: null, formSizes: [], formColors: []
};
let toastTimer;
let numberFormat;

function toast(message, duration = 3500) {
  const node = document.querySelector('#toast');
  if (!node) return;
  node.textContent = message;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { node.textContent = ''; }, duration);
}

/* Alertes nouvelles commandes (sondage du tableau de bord) */
let alertTimer = null;
let knownOrderIds = null;
let audioContext = null;
const ALERT_POLL_MS = 15000;

function unlockAudio() {
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    audioContext ??= new Ctx();
    if (audioContext.state === 'suspended') audioContext.resume();
  } catch { /* audio indisponible */ }
}

function beep() {
  try {
    unlockAudio();
    if (!audioContext) return;
    const now = audioContext.currentTime;
    [0, 0.22].forEach((offset, index) => {
      const oscillator = audioContext.createOscillator();
      const gain = audioContext.createGain();
      oscillator.type = 'sine';
      oscillator.frequency.value = index ? 1175 : 880;
      gain.gain.setValueAtTime(0.0001, now + offset);
      gain.gain.exponentialRampToValueAtTime(0.18, now + offset + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + offset + 0.18);
      oscillator.connect(gain);
      gain.connect(audioContext.destination);
      oscillator.start(now + offset);
      oscillator.stop(now + offset + 0.2);
    });
  } catch { /* audio indisponible */ }
}

function setupAlertsButton() {
  const button = document.querySelector('#enable-alerts');
  if (!button) return;
  // Le bouton n'apparaît que si le navigateur peut encore accorder l'autorisation.
  if (!('Notification' in window) || Notification.permission !== 'default') { button.hidden = true; return; }
  button.hidden = false;
  button.disabled = false;
  button.textContent = 'Activer les alertes';
}

function notifyNewOrder(order) {
  const title = 'Nouvelle commande ' + order.reference;
  const body = `${order.client_prenom} ${order.client_nom} · ${money(order.total)} · ${payments[order.mode_paiement] ?? ''}`;
  toast(title + ' : ' + body, 8000);
  beep();
  if ('Notification' in window && Notification.permission === 'granted') {
    try {
      const notification = new Notification(title, { body, tag: 'univers-shoes-' + order.id });
      notification.onclick = () => { window.focus(); notification.close(); };
    } catch { /* notification non affichable */ }
  }
}

async function pollOrders() {
  if (!state.profile || document.hidden) return;
  try {
    const recent = await request('/admin/dashboard');
    updateBadge(recent.nouveaux);
    const list = recent.recentes ?? [];
    let fresh = [];
    if (knownOrderIds) {
      fresh = list.filter(order => !knownOrderIds.has(order.id)).reverse();
      fresh.forEach(notifyNewOrder);
    }
    knownOrderIds = new Set([...list.map(order => order.id), ...(knownOrderIds ?? [])]);
    if (fresh.length) {
      if (state.section === 'dashboard' || state.section === 'orders') await go(state.section);
      else if (state.section === 'clients') await go('clients');
    }
  } catch { /* le sondage réessaiera au prochain cycle */ }
}

function startPolling() {
  setupAlertsButton();
  if (DEMO) return;
  document.addEventListener('pointerdown', unlockAudio, { once: true });
  clearInterval(alertTimer);
  pollOrders();
  alertTimer = setInterval(pollOrders, ALERT_POLL_MS);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) pollOrders(); });
}

function animateNumbers(root = document) {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  numberFormat ??= new Intl.NumberFormat('fr-SN');
  root.querySelectorAll('[data-counter]').forEach(node => {
    const target = Number(node.dataset.counter);
    if (!Number.isFinite(target)) return;
    const asMoney = node.dataset.format === 'money';
    const start = performance.now();
    const duration = 950;
    const step = now => {
      const progress = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      const value = Math.round(target * eased);
      node.textContent = asMoney ? money(value) : numberFormat.format(value);
      if (progress < 1) requestAnimationFrame(step);
    };
    node.textContent = asMoney ? money(0) : '0';
    requestAnimationFrame(step);
  });
}

function confirmAction(message) {
  return new Promise(resolve => {
    const node = document.createElement('dialog');
    node.className = 'confirm-dialog';
    node.innerHTML = `<div class="dialog-shell"><h2>Confirmation</h2><p>${h(message)}</p>
      <div class="confirm-actions"><button class="button outline" type="button" data-no>Annuler</button>
      <button class="button black" type="button" data-yes>Confirmer</button></div></div>`;
    document.body.append(node);
    const finish = value => {
      if (node.open) node.close();
      node.remove();
      resolve(value);
    };
    node.addEventListener('click', event => {
      if (event.target === node) return finish(false);
      const button = event.target.closest('button');
      if (!button) return;
      if ('yes' in button.dataset) finish(true);
      if ('no' in button.dataset) finish(false);
    });
    node.addEventListener('cancel', event => { event.preventDefault(); finish(false); });
    node.showModal();
  });
}

function demoRecords() {
  const defaults = {
    categories: demoCategories, products: demoProducts.map(p => ({ ...p, categorie_nom: demoCategories.find(c => c.slug === p.categorie_slug)?.nom })),
    settings: demoSettings, logs: [],
    orders: [
      { id: 'sample-1', reference: 'DEMO-001', client_prenom: 'Awa', client_nom: 'Exemple', client_telephone: '000000000', adresse: 'Adresse fictive', quartier: 'Médina', ville: 'Dakar', total: 35000, frais_livraison: 0, sous_total: 35000, mode_paiement: 'wave', paiement_statut: 'paye', statut: 'livre', created_at: new Date(Date.now()-86400000).toISOString(),
        items: [{ product_nom: 'Oxford Classique Noir', taille: '42', couleur: 'Noir', quantite: 1, sous_total: 35000 }] },
      { id: 'sample-2', reference: 'DEMO-002', client_prenom: 'Moussa', client_nom: 'Exemple', client_telephone: '000000001', adresse: 'Adresse fictive', quartier: 'Colobane', ville: 'Dakar', total: 39000, frais_livraison: 1000, sous_total: 38000, mode_paiement: 'livraison', paiement_statut: 'en_attente', statut: 'nouveau', created_at: new Date().toISOString(),
        items: [{ product_nom: 'Derby Brun Caramel', taille: '43', couleur: 'Caramel', quantite: 1, sous_total: 38000 }] }
    ]
  };
  const stored = readLocal('univers-shoes.demo-admin.v2', {});
  return { ...defaults, ...stored, orders: [...defaults.orders.filter(o => !(stored.orders ?? []).some(item => item.id === o.id)), ...(stored.orders ?? [])] };
}

function demoRequest(route, { method = 'GET', body } = {}) {
  const data = demoRecords();
  const save = (action, result) => {
    data.logs.unshift({ admin: 'Démo Univers Shoes', action, entite: result?.id || '', created_at: new Date().toISOString(), ip: '-' });
    writeLocal('univers-shoes.demo-admin.v2', data);
    return result;
  };
  if (route === '/auth/me') return { nom: 'Démo Univers Shoes', email: 'demo@example.invalid' };
  if (route === '/auth/password') throw new Error('Le changement de mot de passe est réservé à la version connectée.');
  if (route === '/settings/all') return data.settings;
  if (route === '/settings') { data.settings = body; return save('boutique.parametres',body); }
  if (route === '/products/all') return data.products;
  if (route === '/categories/all') return data.categories;
  if (route === '/admin/logs') return data.logs;
  if (route === '/admin/clients') return data.orders.map(o => ({ ...o, commandes: 1, depense: o.paiement_statut === 'paye' ? o.total : 0 }));
  if (route === '/admin/dashboard') {
    const paid = data.orders.filter(o => o.statut !== 'annule' && o.paiement_statut === 'paye');
    const ca = paid.reduce((sum,o) => sum + Number(o.total),0);
    const ventes = Array.from({ length: 7 }, (_, index) => {
      const jour = new Date(Date.now() - (6-index)*86400000).toISOString().slice(0,10);
      return { jour,total: paid.filter(o => o.created_at.startsWith(jour)).reduce((sum,o) => sum + Number(o.total),0) };
    });
    return { total: data.orders.length, nouveaux: data.orders.filter(o => o.statut === 'nouveau').length, ca, ca_mois: ca,
      publies: data.products.filter(p => p.actif).length, recentes: [...data.orders].reverse().slice(0,5),
      vues: [...data.products].sort((a,b) => b.vues-a.vues).slice(0,5), ventes, boutique: data.settings };
  }
  if (route.startsWith('/orders')) {
    const url = new URL(route,'https://example.invalid');
    const id = url.pathname.split('/')[2];
    if (!id) return data.orders.filter(o => !url.searchParams.has('statut') || o.statut === url.searchParams.get('statut'));
    const order = data.orders.find(o => o.id === id);
    if (!order) throw new Error('Commande introuvable.');
    if (method === 'PATCH') { Object.assign(order,body); return save('commande.statut',order); }
    return order;
  }
  for (const resource of ['products','categories']) {
    if (!route.startsWith('/' + resource)) continue;
    const id = route.split('/')[2];
    const row = data[resource].find(item => item.id === id);
    if (method === 'DELETE' && row) { row.actif = false; return save(resource + '.masquage',row); }
    if (method === 'PUT' && row) { Object.assign(row,body); return save(resource + '.modification',row); }
    if (method === 'POST') {
      const created = { ...body,id: crypto.randomUUID(),vues: 0 };
      data[resource].push(created);
      return save(resource + '.creation',created);
    }
  }
  throw new Error('Cette action est indisponible dans l’aperçu.');
}

async function request(route, options = {}) {
  if (DEMO) return demoRequest(route, options);
  const authenticated = !['/auth/login','/auth/setup'].includes(route);
  try { return await api(route, { ...options, token: authenticated ? localStorage.getItem(tokenKey) : undefined }); }
  catch (error) {
    if (authenticated && error.status === 401 && route !== '/auth/password') {
      localStorage.removeItem(tokenKey);
      location.replace('login.html');
    }
    throw error;
  }
}

function loginScreen() {
  const setup = page === 'setup';
  app.innerHTML = `<div class="login-shell">
    <aside class="login-brand">
      ${logo}
      <div>
        <div class="eyebrow">ESPACE VENDEUR</div>
        <h2>Chaque paire<br><em>compte.</em></h2>
        <p>Pilote ton catalogue, suis tes commandes et réponds à tes clients depuis un seul endroit.</p>
        <ul class="brand-points">
          <li><span>✓</span> Catalogue et pointures en temps réel</li>
          <li><span>✓</span> Commandes, stocks et paiements</li>
          <li><span>✓</span> Relance WhatsApp et export CSV</li>
        </ul>
      </div>
      <div class="login-foot">Univers Shoes · Colobane, Dakar</div>
    </aside>
    <section class="login-panel">
      <div class="login-head">
        <div class="eyebrow">${setup ? 'PREMIÈRE INSTALLATION' : 'CONNEXION'}</div>
        <h1>${setup ? 'Créer le compte vendeur' : 'Bon retour.'}</h1>
        <p>${setup ? 'À réaliser une seule fois, avec la clé d’installation du fichier .env.' : 'Connecte-toi pour gérer la boutique et tes commandes.'}</p>
      </div>
      ${DEMO ? '<p class="data-note">Aperçu interactif avec des exemples fictifs. Les modifications restent dans ce navigateur.</p><a class="button gold" href="dashboard.html">Ouvrir le tableau de bord</a>' :
      `<form class="form-admin" id="login-form">
        ${setup ? '<label>Nom<input name="nom" required maxlength="100" autocomplete="name"></label>' : ''}
        <label>Adresse e-mail<input name="email" type="email" maxlength="150" required autocomplete="username"></label>
        <label>Mot de passe<input name="password" type="password" minlength="8" maxlength="72" required autocomplete="${setup ? 'new-password' : 'current-password'}"></label>
        ${setup ? '<label>Clé d’installation<input name="setup_key" type="password" maxlength="200" required></label>' : ''}
        <p class="form-message" role="status" id="login-message"></p>
        <button class="button gold">${setup ? 'Créer le compte' : 'Se connecter'}</button>
      </form>
      <a href="${setup ? 'login.html' : 'setup.html'}">${setup ? 'Retour à la connexion' : 'Première installation'}</a>`}
    </section>
  </div>`;
  const form = document.querySelector('#login-form');
  if (setup && !DEMO) request('/auth/setup').then(result => {
    if (!result.available) {
      form.querySelectorAll('input,button').forEach(node => { node.disabled = true; });
      document.querySelector('#login-message').textContent = 'Installation indisponible. Vérifie la configuration ou connecte-toi.';
    }
  }).catch(error => { document.querySelector('#login-message').textContent = error.message; });
}

function shell() {
  app.innerHTML = `<div class="admin-grid">
    <aside class="side">
      ${logo}
      <div class="side-label">Espace vendeur</div>
      <nav aria-label="Espace vendeur">
        ${Object.entries(sections).map(([key,label]) => `<button data-section="${key}">${label}${key === 'orders' ? '<span class="new-count" hidden></span>' : ''}</button>`).join('')}
      </nav>
      <div class="side-profile">
        <b>${h(state.profile.nom)}</b>
        <small>${h(state.profile.email)}</small>
        <a href="../../" target="_blank" rel="noopener">Voir la boutique ↗</a>
      </div>
      <button class="text-btn" id="logout">${DEMO ? 'Quitter la démo' : 'Déconnexion'}</button>
    </aside>
    <section class="main-admin">
      ${DEMO ? '<p class="data-note">Aperçu · Données fictives · Les modifications restent dans ce navigateur.</p>' : ''}
      <header class="topbar">
        <div>
          <div class="eyebrow">Espace vendeur</div>
          <h1 id="section-title"></h1>
        </div>
        <div class="topbar-actions">
          <button class="button outline small" id="enable-alerts" type="button" hidden>Activer les alertes</button>
          <a href="../../" target="_blank" rel="noopener">Voir la boutique ↗</a>
          <button class="button outline small" id="logout-top">${DEMO ? 'Quitter' : 'Déconnexion'}</button>
        </div>
      </header>
      <div id="section-body"></div>
    </section>
  </div>`;
}

function updateBadge(count) {
  state.badge = count;
  const badge = document.querySelector('.new-count');
  if (badge) { badge.hidden = !count; badge.textContent = count; }
}

function renderStats(data) {
  updateBadge(data.nouveaux);
  const stats = [
    { label: 'Commandes', value: data.total, format: 'number', note: 'Toutes les commandes', icon: 'bag', tone: 'gold' },
    { label: 'Chiffre d’affaires', value: Number(data.ca), format: 'money', note: 'Ce mois : ' + money(data.ca_mois), icon: 'wallet', tone: 'dark' },
    { label: 'À traiter', value: data.nouveaux, format: 'number', note: 'Nouvelles commandes', icon: 'clock' },
    { label: 'Produits publiés', value: data.publies, format: 'number', note: 'Catalogue en ligne', icon: 'box' }
  ];
  const maximum = Math.max(1, ...data.ventes.map(day => Number(day.total)));
  const weekday = new Intl.DateTimeFormat('fr-SN', { weekday: 'short' });
  const compact = value => value >= 1000 ? Math.round(value / 1000) + 'k' : String(value);
  const chart = `<div class="bar-chart">${data.ventes.map(day => {
    const total = Number(day.total);
    const height = Math.max(total ? 6 : 2, total / maximum * 100);
    return `<div class="bar" title="${h(day.jour + ' : ' + money(total))}">
      <div class="bar-track"><span class="bar-fill" data-height="${height}"></span></div>
      <small>${h(weekday.format(new Date(day.jour + 'T12:00:00')))}</small>
      <b>${compact(total)}</b>
    </div>`;
  }).join('')}</div>`;
  return `<div class="stats">${stats.map(stat => `<article class="adm-card stat ${stat.tone ?? ''}">
      <div class="stat-head"><span>${h(stat.label)}</span><span class="stat-icon">${icons[stat.icon]}</span></div>
      <strong data-counter="${stat.value}" data-format="${stat.format}">${stat.format === 'money' ? money(stat.value) : stat.value}</strong>
      <small>${h(stat.note)}</small>
    </article>`).join('')}</div>
    <div class="dashboard-columns">
      <article class="adm-card"><h2>Ventes sur 7 jours</h2>${chart}</article>
      <article class="adm-card"><h2>Produits les plus vus</h2>${table(['Produit','Vues'], data.vues.map(p => `<tr><td>${h(p.nom)}</td><td>${p.vues}</td></tr>`))}</article>
    </div>
    ${sellerCard(data.boutique ?? {})}
    <article class="adm-card"><h2>Commandes récentes</h2>${table(['Référence','Client','Total','Statut'], data.recentes.map(o => `<tr>
      <td><button class="small-action" data-order="${h(o.id)}">${h(o.reference)}</button></td>
      <td>${h(o.client_prenom + ' ' + o.client_nom)}</td>
      <td>${money(o.total)}</td>
      <td>${statusPill(o.statut)}</td></tr>`))}</article>`;
}

function sellerCard(boutique) {
  const phone = boutique.telephone_admin ? String(boutique.telephone_admin) : '';
  const email = boutique.email_admin ? String(boutique.email_admin) : '';
  return `<article class="adm-card seller-card">
    <h2>Coordonnées du vendeur</h2>
    <p class="seller-hint">Visible par le client pour vous joindre. Chaque nouvelle commande déclenche une alerte ici (toutes les 15 secondes).</p>
    <div class="seller-contact">
      <div><span>Téléphone / WhatsApp</span><strong>${phone ? `<a href="${whatsapp(phone)}" target="_blank" rel="noopener noreferrer">${h(phone)}</a>` : 'Non renseigné'}</strong></div>
      <div><span>E-mail</span><strong>${email ? `<a href="mailto:${h(email)}">${h(email)}</a>` : 'Non renseigné'}</strong></div>
      <div><span>Adresse de la boutique</span><strong>${h(boutique.adresse || 'Non renseignée')}</strong></div>
    </div>
  </article>`;
}

function renderOrders(orders) {
  return `<div class="adm-card"><div class="table-toolbar">
      <label>Statut<select id="order-filter">${options([['','Toutes'],...Object.entries(labels)],state.orderFilter)}</select></label>
      <button class="button black" id="export-orders">Exporter en CSV</button>
    </div>
    ${table(['Référence','Client','Téléphone','Total','Paiement','Statut','Date','Actions'], orders.map(o => `<tr>
      <td><b>${h(o.reference)}</b><br>${statusPill(o.statut)}</td>
      <td>${h(o.client_prenom + ' ' + o.client_nom)}</td>
      <td>${h(o.client_telephone)}</td>
      <td>${money(o.total)}</td>
      <td>${payments[o.mode_paiement]}<br><select data-payment="${h(o.id)}" aria-label="Paiement de ${h(o.reference)}">
        ${options([['en_attente','En attente'],['paye','Payé']],o.paiement_statut)}</select></td>
      <td><select data-status="${h(o.id)}" aria-label="Statut de ${h(o.reference)}">${options(Object.entries(labels),o.statut)}</select></td>
      <td>${date(o.created_at)}</td>
      <td><button class="small-action" data-order="${h(o.id)}">Voir</button>
      ${!DEMO ? `<a class="small-action" href="${whatsapp(o.client_telephone)}" target="_blank" rel="noopener noreferrer">WhatsApp</a>` : ''}</td></tr>`))}</div>`;
}

function renderProducts(products) {
  return `<div class="adm-card"><div class="table-toolbar">
      <div><h2 class="table-title">Catalogue</h2><p class="subtle small-note">${products.length} produit${products.length > 1 ? 's' : ''} au total</p></div>
      <button class="button gold" data-section="edit">Ajouter un produit</button>
    </div>
    ${table(['Photo','Produit','Marque','Catégorie','Prix','Stock','Visibilité','Actions'], products.map(p => `<tr>
      <td><img src="${image(p.images?.[0])}" alt=""></td>
      <td><b>${h(p.nom)}</b><br><span class="subtle tiny-note">${(p.tailles ?? []).length} pointure${(p.tailles ?? []).length > 1 ? 's' : ''}</span></td>
      <td>${h(p.marque)}</td>
      <td>${h(p.categorie_nom ?? state.categories.find(c => c.id === p.categorie_id)?.nom ?? 'Sans cat?gorie')}</td>
      <td>${money(p.prix_promo || p.prix)}${p.prix_promo ? `<br><del class="subtle tiny-note">${money(p.prix)}</del>` : ''}</td>
      <td class="${p.stock <= 3 ? 'warning' : ''}">${p.stock}</td>
      <td>${p.actif ? '<span class="status-pill status-confirme">Publié</span>' : '<span class="status-pill status-annule">Masqué</span>'}</td>
      <td><button class="small-action" data-edit="${h(p.id)}">Modifier</button>
      ${p.actif ? `<button class="small-action" data-hide="${h(p.id)}">Masquer</button>` : ''}</td></tr>`))}</div>`;
}

const field = (label,name,value = '',attributes = '') => `<label>${label}<input name="${name}" value="${h(value)}" ${attributes}></label>`;
const toggle = (label,name,value) => `<label><input type="checkbox" name="${name}" ${value ? 'checked' : ''}> ${label}</label>`;

function tagField(label, kind, placeholder) {
  return `<div class="tag-field">
    <label>${label}</label>
    <div class="tags" id="tags-${kind}"></div>
    <div class="tag-input">
      <input data-tag-input="${kind}" placeholder="${placeholder}" aria-label="Ajouter ${label.toLowerCase()}">
      <button type="button" data-tag-add="${kind}">Ajouter</button>
    </div>
  </div>`;
}

function renderTags() {
  for (const [kind, list] of [['tailles', state.formSizes], ['couleurs', state.formColors]]) {
    const node = document.querySelector('#tags-' + kind);
    if (!node) continue;
    node.innerHTML = list.length
      ? list.map((value, index) => `<span class="tag">${h(value)}<button type="button" data-tag-remove="${kind}" data-tag-index="${index}" aria-label="Retirer ${h(value)}">×</button></span>`).join('')
      : '<span class="subtle small-note">Aucune valeur pour le moment.</span>';
  }
  updatePreview();
}

function renderEdit(p = {}) {
  state.formSizes = [...(p.tailles ?? [])];
  state.formColors = [...(p.couleurs ?? [])];
  return `<form class="product-form" id="product-form">
    <div class="form-main">
      <div class="adm-card">
        <h2>Informations</h2>
        <div class="form-columns">
          ${field('Nom du produit','nom',p.nom,'required maxlength="200"')}
          ${field('Marque','marque',p.marque,'required maxlength="100"')}
          <label>Catégorie<select name="categorie_id">${options([['','Sans catégorie'],...state.categories.map(c => [c.id,c.nom])],p.categorie_id ?? '')}</select></label>
          <label>Badge<select name="badge">${options([['','Sans badge'],['new','Nouveau'],['sale','Promotion'],['hot','Populaire'],['exclu','Exclusif']],p.badge ?? '')}</select></label>
          <label class="full">Description<textarea name="description" maxlength="5000">${h(p.description)}</textarea></label>
        </div>
      </div>
      <div class="adm-card">
        <h2>Prix et stock</h2>
        <div class="form-columns">
          ${field('Prix (F CFA)','prix',p.prix,'type="number" required min="1" max="10000000"')}
          ${field('Prix promotionnel (F CFA)','prix_promo',p.prix_promo,'type="number" min="1" max="10000000"')}
          ${field('Stock','stock',p.stock ?? 0,'type="number" min="0" max="100000" required')}
        </div>
      </div>
      <div class="adm-card">
        <h2>Pointures et couleurs</h2>
        <div class="form-columns">
          ${tagField('Pointures','tailles','40, 41, 42…')}
          ${tagField('Couleurs','couleurs','Noir, Cognac…')}
        </div>
        <p class="preview-note spaced">Les pointures saisies ici sont exactement celles affichées au client, sous forme de boutons.</p>
      </div>
      <div class="adm-card">
        <h2>Images</h2>
        ${field('URL HTTPS ou chemin assets/ séparés par des virgules','images',p.images?.join(', '),'placeholder="assets/oxford-classique-noir.jpg"')}
      </div>
      <div class="adm-card">
        <h2>Publication</h2>
        <div class="form-columns">
          ${toggle('En vedette','en_vedette',p.en_vedette)}
          ${toggle('Publié','actif',p.actif ?? true)}
        </div>
        <p class="form-message" role="status"></p>
        <button class="button gold">Enregistrer le produit</button>
      </div>
    </div>
    <aside class="form-side">
      <div class="adm-card">
        <h2>Aperçu</h2>
        <div id="product-preview"></div>
      </div>
    </aside>
  </form>`;
}

function updatePreview() {
  const form = document.querySelector('#product-form');
  const preview = document.querySelector('#product-preview');
  if (!form || !preview) return;
  const data = Object.fromEntries(new FormData(form));
  const price = Number(data.prix_promo || data.prix || 0);
  const category = state.categories.find(c => c.id === data.categorie_id)?.nom ?? 'Sans catégorie';
  preview.innerHTML = `<div class="preview-card">
    <img src="${image(data.images?.split(',')[0]?.trim())}" alt="">
    <div class="preview-body">
      <div class="product-cat">${h(category)}</div>
      <h3>${h(data.nom || 'Nom du produit')}</h3>
      <div class="preview-price">${money(price)}${data.prix_promo && data.prix ? `<del>${money(Number(data.prix))}</del>` : ''}</div>
      <div class="preview-sizes">${state.formSizes.map(size => `<span>${h(size)}</span>`).join('') || '<span>Aucune</span>'}</div>
      <p class="preview-note">${h(data.marque || 'Marque')} · Stock ${h(data.stock || 0)}</p>
    </div>
  </div>`;
}

function renderCategories(categories) {
  return `<div class="adm-card"><form id="category-form" class="form-admin"><h2 id="category-title">Ajouter une catégorie</h2><input type="hidden" name="id">
    <div class="form-columns">${field('Nom','nom','','required maxlength="100"')}${field('Ordre','ordre',0,'type="number" min="0" required')}
    ${field('Identifiant (facultatif)','slug','','maxlength="100" placeholder="richelieu"')}${toggle('Visible','actif',true)}</div>
    <p class="form-message" role="status"></p><button class="button gold">Enregistrer</button><button class="small-action" id="reset-category" type="reset">Nouvelle catégorie</button></form></div>
    <div class="adm-card">${table(['Catégorie','Identifiant','Ordre','Visibilité','Actions'],categories.map(c => `<tr><td><b>${h(c.nom)}</b></td><td>${h(c.slug)}</td><td>${c.ordre}</td><td>${c.actif ? '<span class="status-pill status-confirme">Visible</span>' : '<span class="status-pill status-annule">Masquée</span>'}</td><td><button class="small-action" data-category-edit="${h(c.id)}">Modifier</button></td></tr>`))}</div>`;
}

function renderSettings(s) {
  return `<div class="adm-card"><h2>Boutique</h2><form class="form-admin" id="settings-form"><div class="form-columns">
    ${field('Nom de la boutique','nom_boutique',s.nom_boutique,'required maxlength="100"')}
    ${field('Téléphone WhatsApp du vendeur','telephone_admin',s.telephone_admin,'type="tel" maxlength="30"')}
    ${field('E-mail du vendeur (notifications)','email_admin',s.email_admin ?? '','type="email" maxlength="150" autocomplete="email"')}
    ${field('Adresse','adresse',s.adresse,'required maxlength="300"')}
    ${field('Frais de livraison (0 = livraison gratuite)','frais_livraison',s.frais_livraison,'type="number" min="0" required')}
    ${field('Seuil de livraison gratuite (0 = toujours gratuite)','livraison_gratuite',s.livraison_gratuite,'type="number" min="0" required')}
    ${field('Texte de la barre promotionnelle','promo_texte',s.promo_texte,'maxlength="250"')}
    ${field('Code promotionnel à afficher','promo_code',s.promo_code,'maxlength="30"')}
    </div>
    <div class="form-columns">${toggle('Wave','wave_active',s.wave_active)}${toggle('Orange Money','orange_money_active',s.orange_money_active)}${toggle('Mode maintenance','maintenance',s.maintenance)}</div>
    <p class="form-message" role="status"></p><button class="button gold">Sauvegarder</button></form></div>
    ${DEMO ? '' : `<div class="adm-card"><form class="form-admin" id="password-form"><h2>Changer le mot de passe</h2>
    <div class="form-columns">${field('Mot de passe actuel','actuel','','type="password" required minlength="8" maxlength="72" autocomplete="current-password"')}
    ${field('Nouveau mot de passe','nouveau','','type="password" required minlength="8" maxlength="72" autocomplete="new-password"')}</div>
    <p class="form-message" role="status"></p><button class="button black">Modifier le mot de passe</button></form></div>`}`;
}

let renderVersion = 0;
async function go(section, preserveEdit = false) {
  const version = ++renderVersion;
  state.section = section;
  if (section === 'edit' && !preserveEdit) state.productEdit = null;
  document.querySelectorAll('.side nav button').forEach(button => {
    if (button.dataset.section === section) button.setAttribute('aria-current','page');
    else button.removeAttribute('aria-current');
  });
  const title = document.querySelector('#section-title');
  const body = document.querySelector('#section-body');
  title.textContent = section === 'edit' && state.productEdit ? 'Modifier le produit' : sections[section];
  body.innerHTML = '<p class="admin-loading">Chargement…</p>';
  try {
    let content;
    if (section === 'dashboard') content = renderStats(await request('/admin/dashboard'));
    if (section === 'orders') {
      state.orders = await request('/orders' + (state.orderFilter ? '?statut=' + state.orderFilter : ''));
      content = renderOrders(state.orders);
    }
    if (section === 'products') {
      [state.products,state.categories] = await Promise.all([request('/products/all'),request('/categories/all')]);
      content = renderProducts(state.products);
    }
    if (section === 'edit' || section === 'categories') {
      state.categories = await request('/categories/all');
      content = section === 'edit' ? renderEdit(state.productEdit ?? {}) : renderCategories(state.categories);
    }
    if (section === 'settings') content = renderSettings(await request('/settings/all'));
    if (section === 'clients') {
      const rows = await request('/admin/clients');
      content = `<div class="adm-card">${table(['Client','Téléphone','Adresse','Commandes','Total dépensé','Contact'],rows.map(c => `<tr>
        <td><b>${h(c.client_prenom + ' ' + c.client_nom)}</b></td><td>${h(c.client_telephone)}</td>
        <td>${h([c.adresse,c.quartier,c.ville].filter(Boolean).join(', '))}</td><td>${h(c.commandes)}</td><td>${money(c.depense)}</td>
        <td>${DEMO ? 'Indisponible' : `<a class="small-action" href="${whatsapp(c.client_telephone)}" target="_blank" rel="noopener noreferrer">WhatsApp</a>`}</td></tr>`))}</div>`;
    }
    if (section === 'logs') {
      const rows = await request('/admin/logs');
      content = `<div class="adm-card">${table(['Date','Administrateur','Action','Objet','IP'],rows.map(l => `<tr><td>${date(l.created_at)}</td><td>${h(l.admin)}</td><td>${h(l.action)}</td><td>${h(l.entite)}</td><td>${h(l.ip)}</td></tr>`))}</div>`;
    }
    if (version === renderVersion) {
      body.innerHTML = content;
      body.querySelectorAll('.bar-fill[data-height]').forEach(el => { el.style.height = el.dataset.height + '%'; });
      if (section === 'edit') renderTags();
      animateNumbers(body);
    }
  } catch (error) {
    if (version === renderVersion) body.innerHTML = `<p class="admin-loading">${h(error.message)}</p>`;
  }
}

async function showOrder(id) {
  const o = await request('/orders/' + id);
  dialog.innerHTML = `<div class="dialog-shell"><button class="close" data-close aria-label="Fermer">×</button><h2>${h(o.reference)}</h2>
  <div class="details-list"><div><b>Client</b> ${h(o.client_prenom + ' ' + o.client_nom)} · ${h(o.client_telephone)} ${h(o.client_email)}</div>
  <div><b>Livraison</b> ${h([o.adresse,o.quartier,o.ville].filter(Boolean).join(', '))}</div>
  <div><b>Note</b> ${h(o.note_livraison || 'Aucune')}</div><div><b>Statut</b> ${statusPill(o.statut)} · ${payments[o.mode_paiement]}</div></div>
  ${table(['Produit','Pointure','Couleur','Qté','Sous-total'],o.items.map(i => `<tr><td>${h(i.product_nom)}</td><td>${h(i.taille)}</td><td>${h(i.couleur)}</td><td>${i.quantite}</td><td>${money(i.sous_total)}</td></tr>`))}
  <p>Livraison ${money(o.frais_livraison)} · Total <strong>${money(o.total)}</strong></p>
  ${DEMO ? '' : `<a class="button black" href="${whatsapp(o.client_telephone)}" target="_blank" rel="noopener noreferrer">Contacter sur WhatsApp</a>`}</div>`;
  openDialog(dialog);
}

async function exportOrders() {
  const orders = await request('/orders');
  const cell = value => {
    const text = String(value ?? '');
    return '"' + (/^[\s]*[=+@\-\t\r]/.test(text) ? "'" : '') + text.replace(/"/g,'""') + '"';
  };
  const rows = [['Référence','Prénom','Nom','Téléphone','Adresse','Quartier','Ville','Total','Paiement','Statut','Date'],
    ...orders.map(o => [o.reference,o.client_prenom,o.client_nom,o.client_telephone,o.adresse,o.quartier,o.ville,o.total,payments[o.mode_paiement],labels[o.statut],date(o.created_at)])];
  const url = URL.createObjectURL(new Blob(['\uFEFF' + rows.map(row => row.map(cell).join(';')).join('\r\n')],{ type:'text/csv;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url; a.download = 'univers-shoes-commandes.csv'; a.click();
  setTimeout(() => URL.revokeObjectURL(url),1000);
}

document.addEventListener('click', async event => {
  const button = event.target.closest('button');
  if (!button) return;
  const d = button.dataset;
  try {
    if ('close' in d) dialog.close();
    if (button.id === 'enable-alerts') {
      unlockAudio();
      if ('Notification' in window && Notification.permission === 'default') {
        const permission = await Notification.requestPermission();
        setupAlertsButton();
        if (permission === 'granted') { toast('Alertes activées pour les nouvelles commandes.'); beep(); }
      }
      return;
    }
    if (d.section) await go(d.section);
    if (button.id === 'logout' || button.id === 'logout-top') { localStorage.removeItem(tokenKey); location.href = DEMO ? '../../' : 'login.html'; }
    if (d.order) await showOrder(d.order);
    if (d.edit) { state.productEdit = state.products.find(p => p.id === d.edit); await go('edit',true); }
    if (d.hide && await confirmAction('Masquer ce produit du catalogue ? Il restera modifiable dans l’espace vendeur.')) {
      await request('/products/' + d.hide, { method:'DELETE' }); toast('Produit masqué.'); await go('products');
    }
    if (d.categoryEdit) {
      const c = state.categories.find(category => category.id === d.categoryEdit);
      const form = document.querySelector('#category-form');
      for (const key of ['id','nom','slug','ordre']) form.elements[key].value = c[key];
      form.elements.actif.checked = c.actif;
      document.querySelector('#category-title').textContent = 'Modifier la catégorie';
      form.scrollIntoView({ behavior:'smooth' });
    }
    if (button.id === 'reset-category') document.querySelector('#category-title').textContent = 'Ajouter une catégorie';
    if (button.id === 'export-orders') await exportOrders();
    if (d.tagAdd) {
      const input = document.querySelector(`[data-tag-input="${d.tagAdd}"]`);
      addTags(d.tagAdd, input.value);
      input.value = '';
      input.focus();
    }
    if (d.tagRemove) {
      const list = d.tagRemove === 'tailles' ? state.formSizes : state.formColors;
      list.splice(Number(d.tagIndex), 1);
      renderTags();
    }
  } catch (error) { toast(error.message); }
});

function addTags(kind, raw) {
  const list = kind === 'tailles' ? state.formSizes : state.formColors;
  const values = String(raw).split(',').map(value => value.trim()).filter(Boolean);
  for (const value of values) if (!list.includes(value)) list.push(value);
  renderTags();
}

document.addEventListener('keydown', event => {
  const input = event.target.closest?.('[data-tag-input]');
  if (!input) return;
  if (event.key === 'Enter' || event.key === ',') {
    event.preventDefault();
    addTags(input.dataset.tagInput, input.value);
    input.value = '';
  }
});

document.addEventListener('input', event => {
  if (event.target.closest('#product-form')) updatePreview();
});

document.addEventListener('change', async event => {
  const el = event.target;
  if (el.id === 'order-filter') { state.orderFilter = el.value; await go('orders'); return; }
  const id = el.dataset.status || el.dataset.payment;
  if (!id) return;
  const key = el.dataset.status ? 'statut' : 'paiement_statut';
  const order = state.orders.find(o => o.id === id);
  if (el.value === 'annule' && !(await confirmAction('Annuler cette commande et restituer le stock ?'))) {
    el.value = order[key];
    return;
  }
  el.disabled = true;
  try {
    await request('/orders/' + id + '/status',{ method:'PATCH',body:{ [key]:el.value } });
    toast('Commande mise à jour.');
    updateBadge((await request('/admin/dashboard')).nouveaux);
    if (state.section === 'orders') await go('orders');
  } catch (error) { toast(error.message); el.value = order[key]; el.disabled = false; }
});

const csvArray = value => [...new Set(String(value ?? '').split(',').map(x => x.trim()).filter(Boolean))];
document.addEventListener('submit', async event => {
  const form = event.target;
  if (!form.id) return;
  event.preventDefault();
  const data = Object.fromEntries(new FormData(form));
  const button = form.querySelector('button:not([type]),button[type=submit]');
  const message = form.querySelector('.form-message');
  if (button) button.disabled = true;
  if (message) message.textContent = '';
  try {
    if (form.id === 'login-form') {
      const result = await request(page === 'setup' ? '/auth/setup' : '/auth/login',{ method:'POST',body:data });
      localStorage.setItem(tokenKey,result.token);
      location.replace('dashboard.html');
    }
    if (form.id === 'product-form') {
      const id = state.productEdit?.id;
      const body = { ...data, prix:Number(data.prix), prix_promo:data.prix_promo ? Number(data.prix_promo) : null,
        stock:Number(data.stock), categorie_id:data.categorie_id || null, badge:data.badge || null,
        images:csvArray(data.images), tailles:state.formSizes, couleurs:state.formColors,
        en_vedette:!!data.en_vedette, actif:!!data.actif };
      await request('/products' + (id ? '/' + id : ''),{ method:id ? 'PUT' : 'POST',body });
      toast('Produit enregistré.');
      await go('products');
    }
    if (form.id === 'category-form') {
      const { id,nom,slug,ordre,actif } = data;
      await request('/categories' + (id ? '/' + id : ''),{ method:id ? 'PUT' : 'POST',
        body:{ nom,slug:slug || undefined,ordre:Number(ordre),actif:!!actif } });
      toast('Catégorie enregistrée.');
      await go('categories');
    }
    if (form.id === 'settings-form') {
      await request('/settings',{ method:'PUT',body:{ ...data, frais_livraison:Number(data.frais_livraison),
        livraison_gratuite:Number(data.livraison_gratuite),wave_active:!!data.wave_active,
        orange_money_active:!!data.orange_money_active,maintenance:!!data.maintenance } });
      toast('Paramètres enregistrés.');
    }
    if (form.id === 'password-form') {
      const result = await request('/auth/password',{ method:'PUT',body:data });
      localStorage.setItem(tokenKey,result.token);
      toast('Mot de passe modifié.');
      form.reset();
    }
  } catch (error) { if (message) message.textContent = error.message; }
  finally { if (button) button.disabled = false; }
});

if (page !== 'dashboard') loginScreen();
else {
  try {
    state.profile = await request('/auth/me');
    shell();
    await go('dashboard');
    startPolling();
  } catch (error) { app.innerHTML = `<p class="admin-loading">${h(error.message)}</p>`; }
}
