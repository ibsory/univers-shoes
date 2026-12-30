import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  FiActivity, FiArrowRight, FiBarChart2, FiBell, FiCheck, FiChevronLeft, FiChevronRight, FiClock,
  FiCopy, FiEdit2, FiExternalLink, FiEye, FiFolder, FiGrid, FiHeart, FiImage, FiLink, FiList,
  FiLock, FiLogOut, FiMail, FiMapPin, FiPackage, FiPhone, FiPlus, FiRefreshCw, FiSave, FiSend,
  FiSettings, FiShare2, FiShoppingBag, FiStar, FiTag, FiTrash2, FiUploadCloud, FiUsers, FiVolume2, FiVolumeX, FiX
} from 'react-icons/fi';
import { FaFacebookF, FaWhatsapp } from 'react-icons/fa';
import { api } from '../lib/api.js';
import {
  assetUrl, colorTone, copyText, DEFAULT_SETTINGS, formatPrice, isPromo, normalizeSettings,
  priceOf, tokenKey, waHref
} from '../lib/shop.js';

const statusLabels = {
  nouveau: 'Nouveau', confirme: 'Confirmé', en_preparation: 'En préparation',
  en_route: 'En route', livre: 'Livré', annule: 'Annulé'
};
const paymentShort = { livraison: 'À la livraison', wave: 'Wave', orange_money: 'Orange Money' };
const SOUND_KEY = 'univers-shoes.admin.sound';
// Contexte audio partagé entre la connexion et le tableau de bord pour que le son soit prêt dès la première commande.
let sharedAudio = null;

function primeAudio() {
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    sharedAudio = sharedAudio || new Ctx();
    if (sharedAudio.state === 'suspended') sharedAudio.resume();
  } catch { /* audio indisponible */ }
}
const paymentFull = { livraison: 'Paiement à la livraison', wave: 'Wave', orange_money: 'Orange Money' };
const channels = { facebook: 'Facebook', instagram: 'Instagram', both: 'Facebook et Instagram' };
const sectionTitles = {
  dashboard: 'Tableau de bord', orders: 'Commandes', promos: 'Codes promo', products: 'Produits', edit: 'Ajouter un produit',
  boosts: 'Partage & boost', categories: 'Catégories', clients: 'Clients', settings: 'Paramètres', logs: "Journal d'activité"
};
const navItems = [
  ['dashboard', 'Tableau de bord', <FiGrid size={17} key="i" />],
  ['orders', 'Commandes', <FiShoppingBag size={17} key="i" />],
  ['promos', 'Codes promo', <FiTag size={17} key="i" />],
  ['products', 'Produits', <FiPackage size={17} key="i" />],
  ['boosts', 'Partage & boost', <FiShare2 size={17} key="i" />],
  ['edit', 'Ajouter un produit', <FiPlus size={17} key="i" />],
  ['categories', 'Catégories', <FiFolder size={17} key="i" />],
  ['clients', 'Clients', <FiUsers size={17} key="i" />],
  ['settings', 'Paramètres', <FiSettings size={17} key="i" />],
  ['logs', "Journal d'activité", <FiList size={17} key="i" />]
];

function formatDate(value) {
  try {
    return new Intl.DateTimeFormat('fr-SN', { dateStyle: 'short', timeStyle: 'short', timeZone: 'Africa/Dakar' }).format(new Date(value));
  } catch { return String(value ?? ''); }
}

function csvCell(value) {
  const text = String(value ?? '');
  return '"' + (/^[\s]*[=+@\-\t\r]/.test(text) ? "'" : '') + text.replace(/"/g, '""') + '"';
}

function compressImage(file) {
  return new Promise((resolve, reject) => {
    if (!/^image\/(jpeg|png|webp)$/i.test(file.type)) {
      reject(new Error('Formats acceptés : JPEG, PNG ou WebP.'));
      return;
    }
    if (file.size > 15 * 1024 * 1024) {
      reject(new Error('Photo trop lourde (15 Mo maximum avant compression).'));
      return;
    }
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      try {
        const maxSide = 1400;
        const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const context = canvas.getContext('2d');
        context.fillStyle = '#ffffff';
        context.fillRect(0, 0, canvas.width, canvas.height);
        context.drawImage(img, 0, 0, canvas.width, canvas.height);
        let data = canvas.toDataURL('image/jpeg', 0.84);
        if (data.length > 7_500_000) data = canvas.toDataURL('image/jpeg', 0.7);
        if (data.length > 7_500_000) data = canvas.toDataURL('image/jpeg', 0.55);
        if (data.length > 7_800_000) throw new Error('Photo trop lourde après compression. Choisissez une image plus légère.');
        resolve(data);
      } catch (error) { reject(error); }
    };
    img.onerror = () => { URL.revokeObjectURL(objectUrl); reject(new Error("Cette photo n'a pas pu être lue.")); };
    img.src = objectUrl;
  });
}

function AdminLoading() {
  return <div className="adm-card adm-loading">Chargement...</div>;
}

function ErrorBox({ message, onRetry }) {
  return (
    <div className="adm-card adm-error-box">
      <p>{message || 'Une erreur est survenue.'}</p>
      {onRetry && <button type="button" className="adm-btn adm-btn-dark" onClick={onRetry}><FiRefreshCw size={15} /> Réessayer</button>}
    </div>
  );
}

function StatusPill({ value }) {
  return <span className={'adm-status status-' + value}><span className="adm-status-dot" />{statusLabels[value] ?? value}</span>;
}

function Field({ label, hint, children, full = false }) {
  return (
    <label className={'adm-field' + (full ? ' full' : '')}>
      <span>{label}</span>
      {children}
      {hint && <small>{hint}</small>}
    </label>
  );
}

function Toggle({ label, checked, onChange, hint }) {
  return (
    <label className="adm-check">
      <input type="checkbox" checked={Boolean(checked)} onChange={event => onChange(event.target.checked)} />
      <span><strong>{label}</strong>{hint && <small>{hint}</small>}</span>
    </label>
  );
}

/* ------------------------------------------------------------------ connexion */

function AdminAuth({ mode, request, navigate }) {
  const setup = mode === 'setup';
  const [form, setForm] = useState({ nom: '', email: '', password: '', setup_key: '' });
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [available, setAvailable] = useState(setup ? null : true);
  const [checking, setChecking] = useState(setup);

  useEffect(() => {
    const unlock = () => primeAudio();
    document.addEventListener('pointerdown', unlock, { passive: true });
    document.addEventListener('keydown', unlock);
    return () => {
      document.removeEventListener('pointerdown', unlock);
      document.removeEventListener('keydown', unlock);
    };
  }, []);

  useEffect(() => {
    if (!setup) return;
    let cancelled = false;
    request('/auth/setup', { public: true })
      .then(result => {
        if (cancelled) return;
        setAvailable(Boolean(result.available));
        if (!result.available) setMessage("Installation indisponible. Le compte vendeur existe déjà ou la clé d'installation n'est pas configurée.");
      })
      .catch(error => { if (!cancelled) setMessage(error.message); })
      .finally(() => { if (!cancelled) setChecking(false); });
    return () => { cancelled = true; };
  }, [setup, request]);

  function update(name, value) { setForm(current => ({ ...current, [name]: value })); }

  async function handleSubmit(event) {
    event.preventDefault();
    if (submitting) return;
    primeAudio();
    setSubmitting(true);
    setMessage('');
    try {
      const body = setup
        ? { nom: form.nom, email: form.email, password: form.password, setup_key: form.setup_key }
        : { email: form.email, password: form.password };
      const result = await request(setup ? '/auth/setup' : '/auth/login', { method: 'POST', body, public: true });
      localStorage.setItem(tokenKey, result.token);
      navigate('/admin', { replace: true });
    } catch (error) {
      setMessage(error.message || 'Connexion impossible.');
    } finally {
      setSubmitting(false);
    }
  }

  const disabled = submitting || (setup && (checking || !available));

  return (
    <div className="adm-login-shell">
      <aside className="adm-login-brand">
        <Link className="adm-wordmark" to="/">UNIVERS<span>SHOES</span></Link>
        <div>
          <div className="adm-eyebrow">ESPACE VENDEUR</div>
          <h2>Chaque paire<br /><em>compte.</em></h2>
          <p>Pilotez votre catalogue, suivez vos commandes, partagez vos chaussures sur Facebook et répondez à vos clients depuis un seul endroit.</p>
          <ul className="adm-brand-points">
            <li><FiCheck size={14} /> Catalogue, photos, coloris et pointures en temps réel</li>
            <li><FiCheck size={14} /> Commandes, stocks et paiements</li>
            <li><FiCheck size={14} /> Liens de partage et boosts Facebook suivis</li>
          </ul>
        </div>
        <div className="adm-login-foot">Univers Shoes</div>
      </aside>
      <section className="adm-login-panel">
        <div className="adm-login-head">
          <div className="adm-eyebrow">{setup ? 'PREMIÈRE INSTALLATION' : 'CONNEXION'}</div>
          <h1>{setup ? 'Créer le compte vendeur' : 'Bon retour.'}</h1>
          <p>{setup ? "À réaliser une seule fois, avec la clé d'installation du fichier .env." : 'Connectez-vous pour gérer la boutique et vos commandes.'}</p>
        </div>
        <form className="adm-form" onSubmit={handleSubmit}>
          {setup && (
            <label>Nom
              <input value={form.nom} onChange={event => update('nom', event.target.value)} required maxLength={100} autoComplete="name" />
            </label>
          )}
          <label>Adresse e-mail
            <input type="email" value={form.email} onChange={event => update('email', event.target.value)} maxLength={150} required autoComplete="username" />
          </label>
          <label>Mot de passe
            <input type="password" value={form.password} onChange={event => update('password', event.target.value)} minLength={8} maxLength={72} required autoComplete={setup ? 'new-password' : 'current-password'} />
          </label>
          {setup && (
            <label>Clé d'installation
              <input type="password" value={form.setup_key} onChange={event => update('setup_key', event.target.value)} maxLength={200} required autoComplete="off" />
            </label>
          )}
          {message && <p className="adm-form-message" role="status">{message}</p>}
          <button type="submit" className="adm-btn adm-btn-gold" disabled={disabled}>
            {submitting ? 'Veuillez patienter...' : setup ? 'Créer le compte' : 'Se connecter'}
          </button>
        </form>
        <Link className="adm-auth-switch" to={setup ? '/admin/login' : '/admin/setup'}>
          {setup ? 'Retour à la connexion' : 'Première installation'}
        </Link>
        <Link className="adm-auth-back" to="/"><FiChevronLeft size={14} /> Retour à la boutique</Link>
      </section>
    </div>
  );
}

/* ------------------------------------------------------------------ tableau de bord */

function DashboardSection({ data, onOpenOrder }) {
  const stats = [
    { label: 'Commandes', value: data.total, note: 'Toutes les commandes', tone: 'gold', icon: <FiShoppingBag size={18} /> },
    { label: "Chiffre d'affaires", value: formatPrice(data.ca), note: 'Ce mois : ' + formatPrice(data.ca_mois), tone: 'dark', icon: <FiBarChart2 size={18} /> },
    { label: 'À traiter', value: data.nouveaux, note: 'Nouvelles commandes', tone: '', icon: <FiClock size={18} /> },
    { label: 'Produits publiés', value: data.publies, note: 'Catalogue en ligne', tone: '', icon: <FiPackage size={18} /> }
  ];
  const sales = data.ventes ?? [];
  const max = Math.max(1, ...sales.map(day => Number(day.total)));
  const weekday = new Intl.DateTimeFormat('fr-SN', { weekday: 'short' });
  const compact = value => (value >= 1000 ? Math.round(value / 1000) + 'k' : String(value));
  const boutique = data.boutique ?? {};
  const phone = boutique.telephone_admin ? String(boutique.telephone_admin) : '';
  const email = boutique.email_admin ? String(boutique.email_admin) : '';
  const recent = data.recentes ?? [];

  return (
    <>
      <div className="adm-stats">
        {stats.map(stat => (
          <article key={stat.label} className={'adm-card adm-stat ' + stat.tone}>
            <div className="adm-stat-head"><span>{stat.label}</span><span className="adm-stat-icon">{stat.icon}</span></div>
            <strong>{stat.value}</strong>
            <small>{stat.note}</small>
          </article>
        ))}
      </div>
      <div className="adm-columns-2">
        <article className="adm-card">
          <h2>Ventes sur 7 jours</h2>
          <div className="adm-chart" role="img" aria-label="Ventes des sept derniers jours">
            {sales.map(day => {
              const value = Number(day.total);
              const height = Math.max(value ? 5 : 2, Math.round((value / max * 100) / 5) * 5);
              return (
                <div key={day.jour} className="adm-bar" title={day.jour + ' : ' + formatPrice(value)}>
                  <div className="adm-bar-track"><span className={'adm-bar-fill bar-h-' + height} /></div>
                  <small>{weekday.format(new Date(day.jour + 'T12:00:00'))}</small>
                  <b>{compact(value)}</b>
                </div>
              );
            })}
          </div>
        </article>
        <article className="adm-card">
          <h2>Produits les plus vus</h2>
          <div className="adm-table-wrap">
            <table className="adm-table">
              <thead><tr><th>Produit</th><th>Vues</th></tr></thead>
              <tbody>
                {(data.vues ?? []).map(product => <tr key={product.id}><td>{product.nom}</td><td>{product.vues}</td></tr>)}
              </tbody>
            </table>
          </div>
        </article>
      </div>
      <article className="adm-card">
        <h2>Coordonnées du vendeur</h2>
        <p className="adm-muted adm-mb">Ces coordonnées sont visibles par le client pour vous joindre. Toute nouvelle commande déclenche un bandeau, un son et une alerte dans le navigateur, vérifiée toutes les 5 secondes, ainsi qu'un e-mail et un message Telegram si ces canaux sont configurés.</p>
        <div className="adm-seller-grid">
          <div><span>Téléphone / WhatsApp</span><strong>{phone ? <a href={waHref(phone)} target="_blank" rel="noopener noreferrer">{phone}</a> : 'Non renseigné'}</strong></div>
          <div><span>E-mail</span><strong>{email ? <a href={'mailto:' + email}>{email}</a> : 'Non renseigné'}</strong></div>
          <div><span>Adresse de la boutique</span><strong>{boutique.adresse || 'Non renseignée'}</strong></div>
        </div>
      </article>
      <article className="adm-card">
        <h2>Commandes récentes</h2>
        <div className="adm-table-wrap">
          <table className="adm-table">
            <thead><tr><th>Référence</th><th>Client</th><th>Total</th><th>Statut</th></tr></thead>
            <tbody>
              {recent.length ? recent.map(order => (
                <tr key={order.id}>
                  <td><button type="button" className="adm-link-btn" onClick={() => onOpenOrder(order.id)}>{order.reference}</button></td>
                  <td>{order.client_prenom} {order.client_nom}</td>
                  <td>{formatPrice(order.total)}</td>
                  <td><StatusPill value={order.statut} /></td>
                </tr>
              )) : <tr><td colSpan={4} className="adm-empty-row">Aucune commande pour le moment.</td></tr>}
            </tbody>
          </table>
        </div>
      </article>
    </>
  );
}

/* ------------------------------------------------------------------ commandes */

function OrdersSection({ orders, filter, onFilter, onChangeStatus, onOpenOrder, onExport }) {
  return (
    <div className="adm-card">
      <div className="adm-toolbar">
        <label className="adm-inline-field">Statut
          <select value={filter} onChange={event => onFilter(event.target.value)}>
            <option value="">Toutes</option>
            {Object.entries(statusLabels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
          </select>
        </label>
        <button type="button" className="adm-btn adm-btn-dark" onClick={onExport}><FiSave size={15} /> Exporter en CSV</button>
      </div>
      <div className="adm-table-wrap">
        <table className="adm-table">
          <thead><tr><th>Référence</th><th>Client</th><th>Téléphone</th><th>Total</th><th>Paiement</th><th>Statut</th><th>Date</th><th>Actions</th></tr></thead>
          <tbody>
            {orders.length ? orders.map(order => (
              <tr key={order.id}>
                <td><strong>{order.reference}</strong><br /><StatusPill value={order.statut} /></td>
                <td>{order.client_prenom} {order.client_nom}</td>
                <td>{order.client_telephone}</td>
                <td>
                  {formatPrice(order.total)}
                  {Number(order.remise || 0) > 0 && (
                    <><br /><span className="adm-muted adm-tiny">Remise{order.code_promo ? ' ' + order.code_promo : ''} : -{formatPrice(order.remise)}</span></>
                  )}
                </td>
                <td>
                  {paymentShort[order.mode_paiement] ?? order.mode_paiement}<br />
                  <select className="adm-select-sm" value={order.paiement_statut} onChange={event => onChangeStatus(order, 'paiement_statut', event.target.value)} aria-label={'Paiement de ' + order.reference}>
                    <option value="en_attente">En attente</option>
                    <option value="paye">Payé</option>
                  </select>
                </td>
                <td>
                  <select className="adm-select-sm" value={order.statut} onChange={event => onChangeStatus(order, 'statut', event.target.value)} aria-label={'Statut de ' + order.reference}>
                    {Object.entries(statusLabels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
                  </select>
                </td>
                <td>{formatDate(order.created_at)}</td>
                <td>
                  <div className="adm-row-actions">
                    <button type="button" className="adm-mini-btn" onClick={() => onOpenOrder(order.id)}>Voir</button>
                    <a className="adm-mini-btn" href={waHref(order.client_telephone)} target="_blank" rel="noopener noreferrer">WhatsApp</a>
                  </div>
                </td>
              </tr>
            )) : <tr><td colSpan={8} className="adm-empty-row">Aucune commande pour ce filtre.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ produits */

function ProductsSection({ products, categories, onAdd, onEdit, onHide }) {
  const categoryName = product => product.categorie_nom ?? categories.find(category => category.id === product.categorie_id)?.nom ?? 'Sans catégorie';
  return (
    <div className="adm-card">
      <div className="adm-toolbar">
        <div>
          <h2 className="adm-toolbar-title">Catalogue</h2>
          <p className="adm-muted">{products.length} produit{products.length > 1 ? 's' : ''} au total</p>
        </div>
        <button type="button" className="adm-btn adm-btn-gold" onClick={onAdd}><FiPlus size={15} /> Ajouter un produit</button>
      </div>
      <div className="adm-table-wrap">
        <table className="adm-table">
          <thead><tr><th>Photo</th><th>Produit</th><th>Marque</th><th>Catégorie</th><th>Prix</th><th>Stock</th><th>Visibilité</th><th>Coup de coeur</th><th>Actions</th></tr></thead>
          <tbody>
            {products.length ? products.map(product => (
              <tr key={product.id}>
                <td><img className="adm-thumb" src={assetUrl(product.images?.[0])} alt="" /></td>
                <td>
                  <strong>{product.nom}</strong><br />
                  <span className="adm-muted adm-tiny">{(product.tailles ?? []).length} pointure{(product.tailles ?? []).length > 1 ? 's' : ''} · {(product.couleurs ?? []).length} coloris · {(product.images ?? []).length} photo{(product.images ?? []).length > 1 ? 's' : ''}</span>
                </td>
                <td>{product.marque}</td>
                <td>{categoryName(product)}</td>
                <td>{formatPrice(Number(product.prix_promo || product.prix))}{product.prix_promo && <><br /><del className="adm-muted adm-tiny">{formatPrice(product.prix)}</del></>}</td>
                <td className={product.stock <= 3 ? 'adm-warning' : ''}>{product.stock}</td>
                <td>{product.actif ? <span className="adm-status status-confirme"><span className="adm-status-dot" />Publié</span> : <span className="adm-status status-annule"><span className="adm-status-dot" />Masqué</span>}</td>
                <td>{product.en_vedette ? <span className="adm-vedette"><FiHeart size={12} fill="currentColor" /> Oui</span> : <span className="adm-muted">Non</span>}</td>
                <td>
                  <div className="adm-row-actions">
                    <button type="button" className="adm-mini-btn" onClick={() => onEdit(product)}><FiEdit2 size={12} /> Modifier</button>
                    {product.actif && <button type="button" className="adm-mini-btn adm-mini-danger" onClick={() => onHide(product)}>Masquer</button>}
                  </div>
                </td>
              </tr>
            )) : <tr><td colSpan={9} className="adm-empty-row">Aucun produit pour le moment.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function TagEditor({ label, kind, values, onChange, placeholder, max = 30, tone = false, notify }) {
  const [draft, setDraft] = useState('');

  function add(raw) {
    const parts = String(raw).split(/[,;\n]+/).map(value => value.trim()).filter(Boolean);
    if (!parts.length) return;
    const next = [...values];
    for (const part of parts) {
      if (next.length >= max) { notify(`${max} ${label.toLowerCase()} maximum.`); break; }
      if (part.length > 50) { notify('Valeur trop longue (50 caractères maximum).'); continue; }
      if (!next.some(value => value.toLowerCase() === part.toLowerCase())) next.push(part);
    }
    onChange(next);
    setDraft('');
  }

  return (
    <div className="adm-tag-field">
      <label>{label}</label>
      <div className="adm-tags">
        {values.length ? values.map((value, index) => (
          <span key={value} className="adm-tag">
            {tone && <span className={'color-dot tone-' + colorTone(value)} />}
            {value}
            <button type="button" onClick={() => onChange(values.filter((_, position) => position !== index))} aria-label={'Retirer ' + value}><FiX size={11} /></button>
          </span>
        )) : <span className="adm-muted adm-tiny">Aucune valeur pour le moment.</span>}
      </div>
      <div className="adm-tag-input">
        <input
          value={draft}
          onChange={event => setDraft(event.target.value)}
          onKeyDown={event => {
            if (event.key === 'Enter' || event.key === ',') { event.preventDefault(); add(draft); }
          }}
          placeholder={placeholder}
          aria-label={'Ajouter ' + label.toLowerCase()}
        />
        <button type="button" onClick={() => add(draft)}><FiPlus size={14} /> Ajouter</button>
      </div>
      <small className="adm-hint">Validez avec Entrée ou une virgule. {values.length}/{max}</small>
    </div>
  );
}

function ProductEditor({ product, categories, request, notify, onSaved, onCancel }) {
  const editing = Boolean(product?.id);
  const [form, setForm] = useState({
    nom: product?.nom ?? '',
    marque: product?.marque ?? 'Univers Shoes',
    description: product?.description ?? '',
    prix: product?.prix ?? '',
    prix_promo: product?.prix_promo ?? '',
    stock: product?.stock ?? 0,
    categorie_id: product?.categorie_id ?? '',
    badge: product?.badge ?? '',
    actif: product?.actif ?? true,
    en_vedette: product?.en_vedette ?? false
  });
  const [images, setImages] = useState(Array.isArray(product?.images) ? [...product.images] : []);
  const [sizes, setSizes] = useState(Array.isArray(product?.tailles) ? [...product.tailles] : []);
  const [colors, setColors] = useState(Array.isArray(product?.couleurs) ? [...product.couleurs] : []);
  const [imageUrl, setImageUrl] = useState('');
  const [uploading, setUploading] = useState(false);
  const [uploadNote, setUploadNote] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [dragging, setDragging] = useState(false);

  function update(name, value) { setForm(current => ({ ...current, [name]: value })); }

  async function handleFiles(fileList) {
    const files = [...(fileList || [])];
    if (!files.length) return;
    const room = 12 - images.length;
    if (room <= 0) { setUploadNote('12 photos maximum par produit.'); return; }
    const accepted = files.slice(0, room);
    if (files.length > room) setUploadNote('Seules les ' + room + ' premières photos ont été ajoutées (12 maximum).');
    else setUploadNote('');
    setUploading(true);
    setError('');
    let uploaded = 0;
    try {
      for (const file of accepted) {
        try {
          const dataUrl = await compressImage(file);
          const result = await request('/uploads', { method: 'POST', body: { data: dataUrl }, timeout: 45000 });
          setImages(current => (current.length < 12 && !current.includes(result.url) ? [...current, result.url] : current));
          uploaded += 1;
        } catch (fileError) {
          setUploadNote(fileError.message || "Cette photo n'a pas pu être envoyée.");
        }
      }
      if (uploaded > 0) notify(uploaded + ' photo' + (uploaded > 1 ? 's' : '') + ' ajoutée' + (uploaded > 1 ? 's' : '') + '.');
    } finally {
      setUploading(false);
    }
  }

  function addImageUrl() {
    const value = imageUrl.trim();
    if (!value) return;
    if (images.length >= 12) { setUploadNote('12 photos maximum par produit.'); return; }
    const valid = /^\/?assets\/[a-z0-9._-]+$/i.test(value) || /^\/api\/uploads\/[0-9a-f-]{36}$/i.test(value) || /^https:\/\/[^\s]+$/i.test(value);
    if (!valid) { setUploadNote('Lien refusé. Utilisez un lien HTTPS ou un chemin local de type assets/photo.jpg.'); return; }
    if (images.includes(value)) { setUploadNote('Cette photo est déjà dans la liste.'); return; }
    setImages(current => [...current, value]);
    setImageUrl('');
    setUploadNote('');
  }

  function moveImage(index, delta) {
    const target = index + delta;
    if (target < 0 || target >= images.length) return;
    const next = [...images];
    [next[index], next[target]] = [next[target], next[index]];
    setImages(next);
  }

  function makeMain(index) {
    if (index <= 0) return;
    setImages(current => [current[index], ...current.filter((_, position) => position !== index)]);
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (saving) return;
    setError('');
    const nom = form.nom.trim();
    const marque = form.marque.trim();
    const prix = Number(form.prix);
    const promo = form.prix_promo === '' || form.prix_promo === null ? null : Number(form.prix_promo);
    const stock = Number(form.stock);
    if (!nom) { setError('Renseignez le nom du produit.'); return; }
    if (!marque) { setError('Renseignez la marque.'); return; }
    if (!Number.isInteger(prix) || prix < 1 || prix > 10_000_000) { setError('Le prix doit être un nombre entier en F CFA (1 à 10 000 000).'); return; }
    if (promo !== null && (!Number.isInteger(promo) || promo < 1 || promo >= prix)) { setError('Le prix promotionnel doit être un entier inférieur au prix normal.'); return; }
    if (!Number.isInteger(stock) || stock < 0 || stock > 100_000) { setError('Le stock doit être un entier positif ou nul.'); return; }
    if (images.length > 12) { setError('12 photos maximum par produit.'); return; }
    if (sizes.length > 30 || colors.length > 30) { setError('30 pointures et 30 coloris maximum.'); return; }
    const body = {
      nom, marque, description: form.description.trim(), prix, prix_promo: promo, stock,
      categorie_id: form.categorie_id || null, images, tailles: sizes, couleurs: colors,
      badge: form.badge || null, actif: Boolean(form.actif), en_vedette: Boolean(form.en_vedette)
    };
    setSaving(true);
    try {
      await request('/products' + (editing ? '/' + product.id : ''), { method: editing ? 'PUT' : 'POST', body });
      notify('Produit enregistré.');
      onSaved();
    } catch (saveError) {
      setError(saveError.message || "Le produit n'a pas pu être enregistré.");
    } finally {
      setSaving(false);
    }
  }

  const categoryLabel = categories.find(category => category.id === form.categorie_id)?.nom ?? 'Sans catégorie';
  const previewPrice = Number(form.prix_promo || form.prix || 0);
  const previewOld = form.prix_promo && Number(form.prix) > Number(form.prix_promo) ? Number(form.prix) : 0;

  return (
    <form className="adm-editor" onSubmit={handleSubmit} noValidate>
      <div className="adm-editor-main">
        <section className="adm-card">
          <h2>Informations</h2>
          <div className="adm-form-grid">
            <Field label="Nom du produit"><input value={form.nom} onChange={event => update('nom', event.target.value)} required maxLength={200} /></Field>
            <Field label="Marque"><input value={form.marque} onChange={event => update('marque', event.target.value)} required maxLength={100} /></Field>
            <Field label="Catégorie">
              <select value={form.categorie_id} onChange={event => update('categorie_id', event.target.value)}>
                <option value="">Sans catégorie</option>
                {categories.map(category => <option key={category.id} value={category.id}>{category.nom}</option>)}
              </select>
            </Field>
            <Field label="Badge">
              <select value={form.badge} onChange={event => update('badge', event.target.value)}>
                <option value="">Sans badge</option>
                <option value="new">Nouveau</option>
                <option value="sale">Promotion</option>
                <option value="hot">Populaire</option>
                <option value="exclu">Exclusif</option>
              </select>
            </Field>
            <Field label="Description" full><textarea value={form.description} onChange={event => update('description', event.target.value)} maxLength={5000} rows={4} /></Field>
          </div>
        </section>

        <section className="adm-card">
          <h2>Prix et stock</h2>
          <div className="adm-form-grid three">
            <Field label="Prix (F CFA)"><input type="number" value={form.prix} onChange={event => update('prix', event.target.value)} required min={1} max={10000000} /></Field>
            <Field label="Prix promotionnel (F CFA)" hint="Laissez vide si pas de promotion."><input type="number" value={form.prix_promo} onChange={event => update('prix_promo', event.target.value)} min={1} max={10000000} /></Field>
            <Field label="Stock"><input type="number" value={form.stock} onChange={event => update('stock', event.target.value)} min={0} max={100000} required /></Field>
          </div>
        </section>

        <section className="adm-card">
          <h2>Pointures et coloris</h2>
          <div className="adm-form-grid">
            <TagEditor label="Pointures" kind="tailles" values={sizes} onChange={setSizes} placeholder="40, 41, 42..." notify={notify} />
            <TagEditor label="Couleurs" kind="couleurs" values={colors} onChange={setColors} placeholder="Noir, Cognac, Marine..." tone notify={notify} />
          </div>
          <p className="adm-muted adm-small adm-mt">Ajoutez autant de coloris et de pointures que nécessaire. Le client choisit sa couleur et sa pointure sur la fiche du produit.</p>
        </section>

        <section className="adm-card">
          <div className="adm-toolbar">
            <div>
              <h2 className="adm-toolbar-title">Photos du produit</h2>
              <p className="adm-muted">Plusieurs photos par chaussure : la première sert de visuel principal et d'aperçu sur Facebook.</p>
            </div>
            <span className="adm-photo-count"><FiImage size={14} /> {images.length} / 12</span>
          </div>
          <div
            className={'adm-dropzone' + (dragging ? ' is-dragging' : '') + (uploading ? ' is-uploading' : '')}
            onDragOver={event => { event.preventDefault(); setDragging(true); }}
            onDragLeave={() => setDragging(false)}
            onDrop={event => { event.preventDefault(); setDragging(false); if (!uploading) handleFiles(event.dataTransfer.files); }}
          >
            <FiUploadCloud size={26} />
            <div>
              <strong>{uploading ? 'Envoi des photos en cours...' : 'Ajoutez vos photos depuis votre téléphone ou votre ordinateur'}</strong>
              <small>JPEG, PNG ou WebP. Les photos sont redimensionnées puis compressées automatiquement. 12 photos maximum.</small>
            </div>
            <label className={'adm-btn adm-btn-dark' + (uploading ? ' is-disabled' : '')}>
              <FiUploadCloud size={15} /> Choisir des photos
              <input type="file" accept="image/jpeg,image/png,image/webp" multiple className="sr-only" disabled={uploading}
                onChange={event => { handleFiles(event.target.files); event.target.value = ''; }} />
            </label>
          </div>
          <div className="adm-image-url">
            <label htmlFor="product-image-url">Ou ajouter une photo par lien</label>
            <div>
              <input id="product-image-url" value={imageUrl} onChange={event => setImageUrl(event.target.value)} placeholder="https://... ou assets/ma-photo.jpg"
                onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); addImageUrl(); } }} />
              <button type="button" className="adm-btn adm-btn-outline" onClick={addImageUrl}><FiLink size={14} /> Ajouter le lien</button>
            </div>
          </div>
          {uploadNote && <p className="adm-form-note" role="status">{uploadNote}</p>}
          {images.length ? (
            <div className="adm-image-list">
              {images.map((image, index) => (
                <div key={image + index} className={'adm-image-item' + (index === 0 ? ' is-main' : '')}>
                  <img src={assetUrl(image)} alt={'Photo ' + (index + 1)} />
                  <div className="adm-image-meta">
                    <strong>{index === 0 ? 'Photo principale' : 'Photo ' + (index + 1)}</strong>
                    <span>{image}</span>
                  </div>
                  <div className="adm-image-actions">
                    <button type="button" onClick={() => moveImage(index, -1)} disabled={index === 0} aria-label="Déplacer la photo vers la gauche" title="Déplacer vers la gauche"><FiChevronLeft size={16} /></button>
                    <button type="button" onClick={() => moveImage(index, 1)} disabled={index === images.length - 1} aria-label="Déplacer la photo vers la droite" title="Déplacer vers la droite"><FiChevronRight size={16} /></button>
                    {index > 0 && <button type="button" className="adm-main-photo-btn" onClick={() => makeMain(index)}>Mettre en principale</button>}
                    <button type="button" className="adm-danger-icon" onClick={() => setImages(current => current.filter((_, position) => position !== index))} aria-label="Retirer la photo" title="Retirer"><FiTrash2 size={15} /></button>
                  </div>
                </div>
              ))}
            </div>
          ) : <p className="adm-empty-inline">Aucune photo pour le moment. Ajoutez au moins une photo pour que le produit soit attractif.</p>}
        </section>

        <section className="adm-card">
          <h2>Publication</h2>
          <div className="adm-checks">
            <Toggle label="Coup de coeur" checked={form.en_vedette} onChange={value => update('en_vedette', value)} hint="Mis en avant dans la boutique et sur la page Favoris." />
            <Toggle label="Publié" checked={form.actif} onChange={value => update('actif', value)} hint="Visible par les clients sur la vitrine." />
          </div>
          {error && <p className="adm-form-message" role="alert">{error}</p>}
          <div className="adm-editor-actions">
            <button type="submit" className="adm-btn adm-btn-gold" disabled={saving || uploading}><FiSave size={15} /> {saving ? 'Enregistrement...' : editing ? 'Enregistrer les modifications' : 'Enregistrer le produit'}</button>
            <button type="button" className="adm-btn adm-btn-outline" onClick={onCancel}>Annuler</button>
          </div>
        </section>
      </div>

      <aside className="adm-editor-side">
        <div className="adm-card">
          <h2>Aperçu</h2>
          <div className="adm-preview-card">
            <div className="adm-preview-media">
              <img src={assetUrl(images[0])} alt="" />
              {form.en_vedette && <span className="adm-preview-love"><FiHeart size={11} fill="currentColor" /> Coup de coeur</span>}
            </div>
            <div className="adm-preview-body">
              <div className="adm-preview-cat">{categoryLabel}</div>
              <h3>{form.nom || 'Nom du produit'}</h3>
              <div className="adm-preview-price">{formatPrice(previewPrice)}{previewOld > 0 && <del>{formatPrice(previewOld)}</del>}</div>
              <div className="adm-preview-sizes">{sizes.length ? sizes.map(size => <span key={size}>{size}</span>) : <span>Aucune pointure</span>}</div>
              <div className="adm-preview-colors">{colors.length ? colors.map(color => <span key={color} className={'color-dot tone-' + colorTone(color)} title={color} />) : <small>Aucun coloris</small>}</div>
              <p className="adm-muted adm-tiny">{form.marque || 'Marque'} · Stock {form.stock || 0} · {images.length} photo{images.length > 1 ? 's' : ''}</p>
            </div>
          </div>
          <p className="adm-muted adm-small adm-mt">L'aperçu se met à jour au fur et à mesure de votre saisie.</p>
        </div>
      </aside>
    </form>
  );
}

/* ------------------------------------------------------------------ catégories */

function CategoriesSection({ categories, onSave, notify }) {
  const emptyForm = { id: '', nom: '', slug: '', ordre: 0, actif: true };
  const [form, setForm] = useState(emptyForm);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  function update(name, value) { setForm(current => ({ ...current, [name]: value })); }

  function edit(category) {
    setForm({ id: category.id, nom: category.nom, slug: category.slug, ordre: category.ordre, actif: category.actif });
    setError('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function reset() { setForm(emptyForm); setError(''); }

  async function handleSubmit(event) {
    event.preventDefault();
    if (saving) return;
    setError('');
    const nom = form.nom.trim();
    const ordre = Number(form.ordre);
    const slug = form.slug.trim().toLowerCase();
    if (!nom) { setError('Renseignez le nom de la catégorie.'); return; }
    if (!Number.isInteger(ordre) || ordre < 0) { setError("L'ordre doit être un entier positif ou nul."); return; }
    if (slug && !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) { setError('Identifiant invalide : lettres minuscules, chiffres et tirets uniquement.'); return; }
    setSaving(true);
    try {
      const saved = await onSave({ nom, slug: slug || undefined, ordre, actif: Boolean(form.actif) }, form.id || null);
      if (saved) reset();
    } catch (saveError) {
      setError(saveError.message || "La catégorie n'a pas pu être enregistrée.");
      notify(saveError.message || "La catégorie n'a pas pu être enregistrée.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <div className="adm-card">
        <h2>{form.id ? 'Modifier la catégorie' : 'Ajouter une catégorie'}</h2>
        <form className="adm-form" onSubmit={handleSubmit} noValidate>
          <div className="adm-form-grid">
            <Field label="Nom"><input value={form.nom} onChange={event => update('nom', event.target.value)} required maxLength={100} placeholder="Ex : Chaussons" /></Field>
            <Field label="Ordre d'affichage"><input type="number" value={form.ordre} onChange={event => update('ordre', event.target.value)} min={0} required /></Field>
            <Field label="Identifiant (facultatif)" hint="Généré depuis le nom s'il est vide."><input value={form.slug} onChange={event => update('slug', event.target.value)} maxLength={100} placeholder="chaussons" /></Field>
            <div className="adm-field adm-field-check">
              <span>Visibilité</span>
              <Toggle label="Catégorie visible" checked={form.actif} onChange={value => update('actif', value)} />
            </div>
          </div>
          {error && <p className="adm-form-message" role="alert">{error}</p>}
          <div className="adm-editor-actions">
            <button type="submit" className="adm-btn adm-btn-gold" disabled={saving}>{saving ? 'Enregistrement...' : 'Enregistrer la catégorie'}</button>
            {form.id && <button type="button" className="adm-btn adm-btn-outline" onClick={reset}>Nouvelle catégorie</button>}
          </div>
        </form>
      </div>
      <div className="adm-card">
        <div className="adm-table-wrap">
          <table className="adm-table">
            <thead><tr><th>Catégorie</th><th>Identifiant</th><th>Ordre</th><th>Produits</th><th>Visibilité</th><th>Actions</th></tr></thead>
            <tbody>
              {categories.map(category => (
                <tr key={category.id}>
                  <td><strong>{category.nom}</strong></td>
                  <td>{category.slug}</td>
                  <td>{category.ordre}</td>
                  <td>{category.produits ?? 0}</td>
                  <td>{category.actif ? <span className="adm-status status-confirme"><span className="adm-status-dot" />Visible</span> : <span className="adm-status status-annule"><span className="adm-status-dot" />Masquée</span>}</td>
                  <td><button type="button" className="adm-mini-btn" onClick={() => edit(category)}><FiEdit2 size={12} /> Modifier</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}

/* ------------------------------------------------------------------ clients et journal */

function ClientsSection({ clients }) {
  return (
    <div className="adm-card">
      <div className="adm-table-wrap">
        <table className="adm-table">
          <thead><tr><th>Client</th><th>Téléphone</th><th>Adresse</th><th>Commandes</th><th>Total dépensé</th><th>Contact</th></tr></thead>
          <tbody>
            {clients.length ? clients.map(client => (
              <tr key={client.client_telephone}>
                <td><strong>{client.client_prenom} {client.client_nom}</strong></td>
                <td>{client.client_telephone}</td>
                <td>{[client.adresse, client.quartier, client.ville].filter(Boolean).join(', ')}</td>
                <td>{client.commandes}</td>
                <td>{formatPrice(client.depense)}</td>
                <td><a className="adm-mini-btn" href={waHref(client.client_telephone)} target="_blank" rel="noopener noreferrer">WhatsApp</a></td>
              </tr>
            )) : <tr><td colSpan={6} className="adm-empty-row">Aucun client pour le moment.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function LogsSection({ logs }) {
  return (
    <div className="adm-card">
      <div className="adm-table-wrap">
        <table className="adm-table">
          <thead><tr><th>Date</th><th>Administrateur</th><th>Action</th><th>Objet</th><th>IP</th></tr></thead>
          <tbody>
            {logs.length ? logs.map(log => (
              <tr key={log.id}>
                <td>{formatDate(log.created_at)}</td>
                <td>{log.admin || 'Système'}</td>
                <td>{log.action}</td>
                <td className="adm-break">{log.entite}</td>
                <td>{log.ip}</td>
              </tr>
            )) : <tr><td colSpan={5} className="adm-empty-row">Aucune activité enregistrée.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ codes promo */

const emptyPromoForm = {
  code: '', description: '', type: 'percent', valeur: '', minimum: '0',
  actif: true, expire_le: '', utilisation_max: ''
};

function promoStatus(promo) {
  if (!promo.actif) return ['Inactif', 'off'];
  if (promo.expire_le && new Date(promo.expire_le).getTime() <= Date.now()) return ['Expiré', 'off'];
  if (promo.utilisation_max != null && Number(promo.utilisations) >= Number(promo.utilisation_max)) return ['Épuisé', 'off'];
  return ['Actif', 'on'];
}

function promoValueLabel(promo) {
  if (!promo) return '';
  return promo.type === 'percent'
    ? '-' + Number(promo.valeur) + ' %'
    : '-' + formatPrice(Number(promo.valeur));
}

function PromosSection({ promos, request, notify, askConfirm, onReload }) {
  const [form, setForm] = useState(emptyPromoForm);
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');

  function update(name, value) { setForm(current => ({ ...current, [name]: value })); }

  function resetForm() {
    setForm(emptyPromoForm);
    setEditing(null);
    setMessage('');
  }

  function editPromo(promo) {
    setEditing(promo);
    setMessage('');
    setForm({
      code: promo.code || '',
      description: promo.description || '',
      type: promo.type === 'fixed' ? 'fixed' : 'percent',
      valeur: String(promo.valeur ?? ''),
      minimum: String(promo.minimum ?? 0),
      actif: Boolean(promo.actif),
      expire_le: promo.expire_le ? new Date(promo.expire_le).toISOString().slice(0, 10) : '',
      utilisation_max: promo.utilisation_max != null ? String(promo.utilisation_max) : ''
    });
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    setMessage('');
    try {
      const body = {
        code: form.code.trim().toUpperCase(),
        description: form.description.trim(),
        type: form.type,
        valeur: Number(form.valeur),
        minimum: Number(form.minimum) || 0,
        actif: Boolean(form.actif),
        expire_le: form.expire_le || '',
        utilisation_max: form.utilisation_max === '' ? null : Number(form.utilisation_max)
      };
      await request('/admin/promo-codes' + (editing ? '/' + editing.id : ''), { method: editing ? 'PUT' : 'POST', body });
      notify(editing ? 'Code promo mis à jour.' : 'Code promo créé.');
      resetForm();
      await onReload();
    } catch (error) {
      setMessage(error.message || "Le code promo n'a pas pu être enregistré.");
    } finally {
      setSaving(false);
    }
  }

  async function removePromo(promo) {
    const confirmed = await askConfirm('Supprimer le code promo ' + promo.code + ' ? Les commandes déjà passées gardent leur remise.');
    if (!confirmed) return;
    try {
      await request('/admin/promo-codes/' + promo.id, { method: 'DELETE' });
      notify('Code promo supprimé.');
      if (editing?.id === promo.id) resetForm();
      await onReload();
    } catch (error) {
      notify(error.message || 'Suppression impossible.');
    }
  }

  const percent = form.type === 'percent';

  return (
    <>
      <form className="adm-card adm-form" onSubmit={handleSubmit} noValidate>
        <div>
          <h2>{editing ? 'Modifier le code ' + editing.code : 'Nouveau code promo'}</h2>
          <p className="adm-muted adm-small">Le client saisit le code à l'étape de la commande. La remise est calculée et vérifiée par le serveur, puis déduite du sous-total. Les promotions par produit restent automatiques.</p>
        </div>
        <div className="adm-form-grid">
          <Field label="Code" hint="3 à 30 caractères : lettres, chiffres, tirets ou underscores. Sans espace.">
            <input value={form.code} onChange={event => update('code', event.target.value.toUpperCase().replace(/\s+/g, ''))} required maxLength={30} placeholder="Ex : UNIVERS20" autoComplete="off" spellCheck={false} />
          </Field>
          <Field label="Description (facultative)" hint="Affichée sur la page Promotions.">
            <input value={form.description} onChange={event => update('description', event.target.value)} maxLength={150} placeholder="Ex : 20 % sur votre commande" />
          </Field>
          <Field label="Type de remise">
            <select value={form.type} onChange={event => update('type', event.target.value)}>
              <option value="percent">Pourcentage (%)</option>
              <option value="fixed">Montant fixe (F CFA)</option>
            </select>
          </Field>
          <Field label={percent ? 'Remise (%)' : 'Remise (F CFA)'} hint={percent ? 'Entre 1 et 100.' : 'Montant déduit du sous-total.'}>
            <input type="number" value={form.valeur} onChange={event => update('valeur', event.target.value)} min={1} max={percent ? 100 : 10000000} step={1} required />
          </Field>
          <Field label="Minimum d'achat (F CFA)" hint="0 pour aucun minimum.">
            <input type="number" value={form.minimum} onChange={event => update('minimum', event.target.value)} min={0} step={1} required />
          </Field>
          <Field label="Date d'expiration (facultative)" hint="Valable jusqu'à la fin de cette journée. Vide = sans expiration.">
            <input type="date" value={form.expire_le} onChange={event => update('expire_le', event.target.value)} />
          </Field>
          <Field label="Limite d'utilisation (facultative)" hint="Nombre total de commandes avec ce code. Vide = illimité.">
            <input type="number" value={form.utilisation_max} onChange={event => update('utilisation_max', event.target.value)} min={1} step={1} placeholder="Illimité" />
          </Field>
          <div className="adm-field adm-field-check">
            <span>Disponibilité</span>
            <Toggle label="Code actif" checked={form.actif} onChange={value => update('actif', value)} hint="Désactivez pour suspendre le code sans le supprimer." />
          </div>
        </div>
        {message && <p className="adm-form-message" role="status">{message}</p>}
        <div className="adm-editor-actions">
          <button type="submit" className="adm-btn adm-btn-gold" disabled={saving}><FiSave size={15} /> {saving ? 'Enregistrement...' : editing ? 'Mettre à jour' : 'Créer le code'}</button>
          {editing && <button type="button" className="adm-btn adm-btn-outline" onClick={resetForm}>Annuler</button>}
        </div>
      </form>

      <div className="adm-card">
        <h2>Codes promo existants</h2>
        <div className="adm-table-wrap">
          <table className="adm-table">
            <thead><tr><th>Code</th><th>Remise</th><th>Minimum</th><th>Statut</th><th>Utilisations</th><th>Expiration</th><th>Actions</th></tr></thead>
            <tbody>
              {promos.length ? promos.map(promo => {
                const [label, tone] = promoStatus(promo);
                return (
                  <tr key={promo.id}>
                    <td><strong>{promo.code}</strong>{promo.description && <><br /><span className="adm-muted adm-tiny">{promo.description}</span></>}</td>
                    <td>{promoValueLabel(promo)}</td>
                    <td>{Number(promo.minimum) > 0 ? formatPrice(promo.minimum) : 'Aucun'}</td>
                    <td><span className={'adm-promo-pill ' + tone}>{label}</span></td>
                    <td>{promo.utilisations}{promo.utilisation_max != null ? ' / ' + promo.utilisation_max : ''}</td>
                    <td>{promo.expire_le ? formatDate(promo.expire_le) : 'Jamais'}</td>
                    <td>
                      <div className="adm-row-actions">
                        <button type="button" className="adm-mini-btn" onClick={() => editPromo(promo)}><FiEdit2 size={11} /> Modifier</button>
                        <button type="button" className="adm-mini-btn adm-mini-danger" onClick={() => removePromo(promo)}><FiTrash2 size={11} /> Supprimer</button>
                      </div>
                    </td>
                  </tr>
                );
              }) : <tr><td colSpan={7} className="adm-empty-row">Aucun code promo pour le moment.</td></tr>}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}

/* ------------------------------------------------------------------ alertes vendeur */

function AlertsCard({ request, notify }) {
  const [status, setStatus] = useState(null);
  const [testing, setTesting] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    request('/admin/alerts/status')
      .then(data => { if (!cancelled) setStatus(data); })
      .catch(() => { if (!cancelled) setStatus(null); });
    return () => { cancelled = true; };
  }, [request]);

  async function runTest() {
    if (testing) return;
    setTesting(true);
    setResult(null);
    setError('');
    try {
      const data = await request('/admin/alerts/test', { method: 'POST', timeout: 25000 });
      setResult(data);
      notify('Test des alertes terminé.', 4200);
    } catch (err) {
      setError(err.message || "Le test des alertes a échoué.");
    } finally {
      setTesting(false);
    }
  }

  const email = status?.email;
  const telegram = status?.telegram;
  const anyConfigured = Boolean(email?.configured || telegram?.configured);

  const channelLine = (label, info, configured, hint) => (
    <div className="adm-alert-channel">
      <span className={'adm-promo-pill ' + (configured ? 'on' : 'off')}>{configured ? 'Configuré' : 'Non configuré'}</span>
      <div><strong>{label}</strong><small>{configured ? info : hint}</small></div>
    </div>
  );

  return (
    <div className="adm-card adm-form">
      <div>
        <h2>Alertes par e-mail et Telegram</h2>
        <p className="adm-muted adm-small">En plus du bandeau, du son et des notifications du navigateur, chaque nouvelle commande peut vous être envoyée par e-mail (Resend) et par message Telegram. Une panne d'alerte ne bloque jamais l'enregistrement d'une commande.</p>
      </div>
      {status ? (
        <div className="adm-alert-channels">
          {channelLine('E-mail (Resend)', 'Envoyé à ' + (email.to || "l'e-mail du vendeur"), email?.configured, "Ajoutez RESEND_API_KEY dans les variables d'environnement de l'hébergeur.")}
          {channelLine('Telegram', 'Message instantané au chat configuré', telegram?.configured, "Ajoutez TELEGRAM_BOT_TOKEN et TELEGRAM_CHAT_ID dans les variables d'environnement de l'hébergeur.")}
        </div>
      ) : <p className="adm-muted adm-small">Vérification de la configuration...</p>}
      {error && <p className="adm-form-message" role="alert">{error}</p>}
      {result && (
        <div className="adm-alert-results" role="status">
          {['email', 'telegram'].map(key => result[key] && (
            <p key={key} className={result[key].ok ? 'is-ok' : 'is-ko'}>
              <strong>{key === 'email' ? 'E-mail' : 'Telegram'} : </strong>{result[key].detail}
            </p>
          ))}
        </div>
      )}
      <div className="adm-editor-actions">
        <button type="button" className="adm-btn adm-btn-dark" onClick={runTest} disabled={testing || !anyConfigured}>
          <FiSend size={14} /> {testing ? 'Envoi du test...' : 'Tester les alertes'}
        </button>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ paramètres */

function SettingsSection({ shopSettings, request, notify, onSaved }) {
  const [form, setForm] = useState(() => normalizeSettings(shopSettings));
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);
  const [password, setPassword] = useState({ actuel: '', nouveau: '' });
  const [passwordMessage, setPasswordMessage] = useState('');
  const [passwordSaving, setPasswordSaving] = useState(false);

  useEffect(() => { setForm(normalizeSettings(shopSettings)); }, [shopSettings]);

  function update(name, value) { setForm(current => ({ ...current, [name]: value })); }

  async function handleSubmit(event) {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    setMessage('');
    try {
      const body = {
        nom_boutique: form.nom_boutique.trim(), telephone_admin: form.telephone_admin.trim(), email_admin: form.email_admin.trim(),
        adresse: form.adresse.trim(), frais_livraison: Number(form.frais_livraison) || 0, livraison_gratuite: Number(form.livraison_gratuite) || 0,
        wave_active: Boolean(form.wave_active), orange_money_active: Boolean(form.orange_money_active), maintenance: Boolean(form.maintenance),
        wave_lien: form.wave_lien.trim(), wave_marchand: form.wave_marchand.trim(),
        orange_money_lien: form.orange_money_lien.trim(), orange_money_marchand: form.orange_money_marchand.trim(),
        promo_texte: form.promo_texte.trim(),
        facebook_page_url: form.facebook_page_url.trim(), instagram_url: form.instagram_url.trim(), tiktok_url: form.tiktok_url.trim(),
        portfolio_nom: form.portfolio_nom.trim(), portfolio_url: form.portfolio_url.trim()
      };
      const saved = await request('/settings', { method: 'PUT', body });
      setForm(normalizeSettings(saved));
      if (onSaved) onSaved(saved);
      notify('Paramètres enregistrés.');
      setMessage('Paramètres enregistrés.');
    } catch (error) {
      setMessage(error.message || "Les paramètres n'ont pas pu être enregistrés.");
      notify(error.message || "Les paramètres n'ont pas pu être enregistrés.");
    } finally {
      setSaving(false);
    }
  }

  async function handlePassword(event) {
    event.preventDefault();
    if (passwordSaving) return;
    setPasswordSaving(true);
    setPasswordMessage('');
    try {
      const result = await request('/auth/password', { method: 'PUT', body: password });
      localStorage.setItem(tokenKey, result.token);
      notify('Mot de passe modifié.');
      setPasswordMessage('Mot de passe modifié.');
      setPassword({ actuel: '', nouveau: '' });
    } catch (error) {
      setPasswordMessage(error.message || 'Modification impossible.');
    } finally {
      setPasswordSaving(false);
    }
  }

  const portfolioUrl = /^https:\/\//i.test(form.portfolio_url || '') ? form.portfolio_url : '';
  const portfolioName = form.portfolio_nom || 'Ibrahima';

  return (
    <>
      <form className="adm-card adm-form" onSubmit={handleSubmit} noValidate>
        <h2>Boutique</h2>
        <div className="adm-form-grid">
          <Field label="Nom de la boutique"><input value={form.nom_boutique} onChange={event => update('nom_boutique', event.target.value)} required maxLength={100} /></Field>
          <Field label="Téléphone WhatsApp du vendeur"><input type="tel" value={form.telephone_admin} onChange={event => update('telephone_admin', event.target.value)} maxLength={30} placeholder="+221 76 748 66 27" /></Field>
          <Field label="E-mail du vendeur"><input type="email" value={form.email_admin} onChange={event => update('email_admin', event.target.value)} maxLength={150} autoComplete="email" /></Field>
          <Field label="Adresse de la boutique"><input value={form.adresse} onChange={event => update('adresse', event.target.value)} required maxLength={300} /></Field>
        </div>

        <h2 className="adm-subtitle">Livraison et paiement</h2>
        <div className="adm-form-grid">
          <Field label="Frais de livraison (F CFA)" hint="0 pour une livraison gratuite."><input type="number" value={form.frais_livraison} onChange={event => update('frais_livraison', event.target.value)} min={0} required /></Field>
          <Field label="Seuil de livraison gratuite (F CFA)" hint="0 pour une livraison toujours gratuite."><input type="number" value={form.livraison_gratuite} onChange={event => update('livraison_gratuite', event.target.value)} min={0} required /></Field>
        </div>
        <div className="adm-checks">
          <Toggle label="Wave" checked={form.wave_active} onChange={value => update('wave_active', value)} />
          <Toggle label="Orange Money" checked={form.orange_money_active} onChange={value => update('orange_money_active', value)} />
          <Toggle label="Mode maintenance" checked={form.maintenance} onChange={value => update('maintenance', value)} hint="Bloque l'envoi de nouvelles commandes." />
        </div>

        <h2 className="adm-subtitle">Liens de paiement Wave et Orange Money</h2>
        <p className="adm-muted adm-small adm-mb">Renseignez les liens de paiement ou les codes marchands fournis par Wave Business et Orange Money Marchand. Si un lien est renseigné, le client voit un bouton pour payer directement après sa commande. Sinon, le code marchand s'affiche avec un bouton pour le copier. Sans code marchand, le numéro du vendeur est utilisé.</p>
        <div className="adm-form-grid">
          <Field label="Lien de paiement Wave" hint="Lien HTTPS fourni par Wave Business, par exemple https://pay.wave.com/m/..."><input type="url" value={form.wave_lien} onChange={event => update('wave_lien', event.target.value)} maxLength={500} placeholder="https://..." /></Field>
          <Field label="Code marchand Wave" hint="Numéro ou code affiché au client si aucun lien n'est renseigné."><input value={form.wave_marchand} onChange={event => update('wave_marchand', event.target.value)} maxLength={60} placeholder="Ex : +221 76 748 66 27" /></Field>
          <Field label="Lien de paiement Orange Money" hint="Lien HTTPS fourni par Orange Money Marchand."><input type="url" value={form.orange_money_lien} onChange={event => update('orange_money_lien', event.target.value)} maxLength={500} placeholder="https://..." /></Field>
          <Field label="Code marchand Orange Money" hint="Numéro ou code affiché au client si aucun lien n'est renseigné."><input value={form.orange_money_marchand} onChange={event => update('orange_money_marchand', event.target.value)} maxLength={60} placeholder="Ex : +221 76 748 66 27" /></Field>
        </div>

        <h2 className="adm-subtitle">Bannière promotionnelle</h2>
        <div className="adm-form-grid">
          <Field label="Texte de la barre promotionnelle" hint="Ex : PROMO DU MOIS : Jusqu'à -20% sur une sélection."><input value={form.promo_texte} onChange={event => update('promo_texte', event.target.value)} maxLength={250} /></Field>
        </div>
        <p className="adm-muted adm-small">Le premier code actif de l'onglet Codes promo s'affiche automatiquement dans cette barre. Pour retirer le code de la bannière, désactivez-le ou supprimez-le dans cet onglet.</p>

        <h2 className="adm-subtitle">Réseaux sociaux</h2>
        <p className="adm-muted adm-small adm-mb">Ces liens alimentent les boutons du pied de page. Laissez vide pour afficher une fenêtre d'information à la place.</p>
        <div className="adm-form-grid">
          <Field label="Page Facebook" hint="https://www.facebook.com/votre-page"><input type="url" value={form.facebook_page_url} onChange={event => update('facebook_page_url', event.target.value)} maxLength={300} placeholder="https://www.facebook.com/..." /></Field>
          <Field label="Compte Instagram"><input type="url" value={form.instagram_url} onChange={event => update('instagram_url', event.target.value)} maxLength={300} placeholder="https://www.instagram.com/..." /></Field>
          <Field label="Compte TikTok"><input type="url" value={form.tiktok_url} onChange={event => update('tiktok_url', event.target.value)} maxLength={300} placeholder="https://www.tiktok.com/@..." /></Field>
        </div>

        <h2 className="adm-subtitle">Signature du site</h2>
        <div className="adm-form-grid">
          <Field label="Nom du créateur (Fait par)"><input value={form.portfolio_nom} onChange={event => update('portfolio_nom', event.target.value)} maxLength={100} /></Field>
          <Field label="Lien du portfolio" hint="Lien HTTPS ouvert quand le visiteur clique sur la signature."><input type="url" value={form.portfolio_url} onChange={event => update('portfolio_url', event.target.value)} maxLength={300} placeholder="https://..." /></Field>
        </div>
        <div className="adm-credit-preview">
          <span>Aperçu du pied de page :</span>
          <strong>Fait par {portfolioUrl ? <a href={portfolioUrl} target="_blank" rel="noopener noreferrer">{portfolioName} <FiExternalLink size={11} /></a> : portfolioName}</strong>
        </div>

        {message && <p className="adm-form-message" role="status">{message}</p>}
        <div className="adm-editor-actions">
          <button type="submit" className="adm-btn adm-btn-gold" disabled={saving}><FiSave size={15} /> {saving ? 'Enregistrement...' : 'Sauvegarder'}</button>
        </div>
      </form>

      <form className="adm-card adm-form" onSubmit={handlePassword} noValidate>
        <h2>Changer le mot de passe</h2>
        <div className="adm-form-grid">
          <Field label="Mot de passe actuel"><input type="password" value={password.actuel} onChange={event => setPassword(current => ({ ...current, actuel: event.target.value }))} required minLength={8} maxLength={72} autoComplete="current-password" /></Field>
          <Field label="Nouveau mot de passe"><input type="password" value={password.nouveau} onChange={event => setPassword(current => ({ ...current, nouveau: event.target.value }))} required minLength={8} maxLength={72} autoComplete="new-password" /></Field>
        </div>
        {passwordMessage && <p className="adm-form-message" role="status">{passwordMessage}</p>}
        <div className="adm-editor-actions">
          <button type="submit" className="adm-btn adm-btn-dark" disabled={passwordSaving}>{passwordSaving ? 'Modification...' : 'Modifier le mot de passe'}</button>
        </div>
      </form>

      <AlertsCard request={request} notify={notify} />
    </>
  );
}

/* ------------------------------------------------------------------ partage et boost */

function BoostsSection({ boosts, products, settings, request, notify, onReload }) {
  const activeProducts = useMemo(() => products.filter(product => product.actif), [products]);
  const [form, setForm] = useState({ product_id: activeProducts[0]?.id || '', budget: 5000, jours: 3, canal: 'facebook', legende: '' });
  const [creating, setCreating] = useState(false);
  const [message, setMessage] = useState('');
  const [busyId, setBusyId] = useState('');

  useEffect(() => {
    if (!form.product_id && activeProducts.length) setForm(current => ({ ...current, product_id: activeProducts[0].id }));
  }, [activeProducts, form.product_id]);

  const selected = activeProducts.find(product => product.id === form.product_id);

  function update(name, value) { setForm(current => ({ ...current, [name]: value })); }

  function fillCaption() {
    if (!selected) return;
    const lines = [
      `Nouveau chez Univers Shoes : ${selected.nom}`,
      selected.description || '',
      `Prix : ${formatPrice(priceOf(selected))}`,
      'Livraison gratuite sur tout Dakar',
      'Paiement à la livraison, Wave ou Orange Money',
      '',
      'Commande ici : {{lien}}',
      '',
      '#UniversShoes #Dakar #Chaussures'
    ];
    update('legende', lines.filter((line, index, list) => line !== '' || list[index - 1] !== '').join('\n'));
  }

  async function createBoost(event) {
    event.preventDefault();
    if (creating) return;
    setMessage('');
    if (!form.product_id) { setMessage("Choisissez d'abord un produit."); return; }
    const budget = Number(form.budget);
    const jours = Number(form.jours);
    if (!Number.isInteger(budget) || budget < 0 || budget > 10_000_000) { setMessage('Le budget doit être un entier positif (F CFA).'); return; }
    if (!Number.isInteger(jours) || jours < 1 || jours > 30) { setMessage('La durée doit être comprise entre 1 et 30 jours.'); return; }
    setCreating(true);
    try {
      await request('/boosts', {
        method: 'POST',
        body: { product_id: form.product_id, budget, jours, canal: form.canal, legende: form.legende.trim() }
      });
      notify('Lien de boost créé.');
      setForm(current => ({ ...current, legende: '' }));
      await onReload();
    } catch (error) {
      setMessage(error.message || "Le boost n'a pas pu être créé.");
      notify(error.message || "Le boost n'a pas pu être créé.");
    } finally {
      setCreating(false);
    }
  }

  async function copy(value, label) {
    const done = await copyText(value);
    notify(done ? label + ' copié.' : 'Copie impossible. Sélectionnez le texte manuellement.');
  }

  async function publishBoost(boost) {
    if (busyId) return;
    setBusyId(boost.id);
    setMessage('');
    try {
      await request('/boosts/' + boost.id + '/publier', { method: 'POST', timeout: 20000 });
      notify('Publication envoyée sur la page Facebook.');
      await onReload();
    } catch (error) {
      setMessage(error.message || 'Publication impossible.');
      notify(error.message || 'Publication impossible.');
    } finally {
      setBusyId('');
    }
  }

  return (
    <>
      <div className="adm-card adm-boost-intro">
        <div>
          <h2>Partagez vos chaussures et suivez les clics</h2>
          <p className="adm-muted">Créez un lien suivi pour une chaussure, copiez une légende prête à publier, puis partagez sur votre page Facebook, dans vos groupes, sur WhatsApp ou par message. Chaque clic est compté et le visiteur arrive directement sur la fiche du produit, avec son aperçu photo.</p>
        </div>
        <div className="adm-boost-steps">
          <div><span>1</span><strong>Créez le lien</strong><small>Choisissez le produit, le canal et la légende.</small></div>
          <div><span>2</span><strong>Partagez</strong><small>Facebook, WhatsApp, e-mail ou copie du lien.</small></div>
          <div><span>3</span><strong>Suivez</strong><small>Les clics s'affichent dans la liste ci-dessous.</small></div>
        </div>
      </div>

      <div className="adm-boost-layout">
        <form className="adm-card adm-form" onSubmit={createBoost} noValidate>
          <h2>Créer un lien de boost</h2>
          <Field label="Chaussure à mettre en avant">
            <select value={form.product_id} onChange={event => update('product_id', event.target.value)}>
              {activeProducts.length ? activeProducts.map(product => <option key={product.id} value={product.id}>{product.nom} · {formatPrice(priceOf(product))}</option>) : <option value="">Aucun produit publié</option>}
            </select>
          </Field>
          <div className="adm-form-grid three">
            <Field label="Budget indicatif (F CFA)"><input type="number" value={form.budget} onChange={event => update('budget', event.target.value)} min={0} max={10000000} /></Field>
            <Field label="Durée (jours)"><input type="number" value={form.jours} onChange={event => update('jours', event.target.value)} min={1} max={30} /></Field>
            <Field label="Canal">
              <select value={form.canal} onChange={event => update('canal', event.target.value)}>
                <option value="facebook">Facebook</option>
                <option value="instagram">Instagram</option>
                <option value="both">Facebook et Instagram</option>
              </select>
            </Field>
          </div>
          <Field label="Légende du post" hint="Utilisez {{lien}} pour placer le lien suivi. Laissez vide pour générer une légende automatique complète.">
            <textarea rows={7} value={form.legende} onChange={event => update('legende', event.target.value)} maxLength={2000} placeholder="Laissez vide pour une légende automatique, ou cliquez sur Remplir la légende." />
          </Field>
          <div className="adm-editor-actions">
            <button type="submit" className="adm-btn adm-btn-gold" disabled={creating || !activeProducts.length}><FiShare2 size={15} /> {creating ? 'Création...' : 'Créer le lien de boost'}</button>
            <button type="button" className="adm-btn adm-btn-outline" onClick={fillCaption} disabled={!selected}>Remplir la légende</button>
          </div>
          {message && <p className="adm-form-message" role="alert">{message}</p>}
        </form>

        <aside className="adm-card adm-boost-help">
          <h2>Publication et publicité</h2>
          <div className="adm-help-block">
            <strong><FaFacebookF size={13} /> Page Facebook</strong>
            {settings.facebook_page_url ? (
              <p>Votre page est enregistrée dans les paramètres. <a href={settings.facebook_page_url} target="_blank" rel="noopener noreferrer">Ouvrir la page <FiExternalLink size={11} /></a></p>
            ) : (
              <p>Ajoutez l'adresse de votre page dans <strong>Paramètres &gt; Réseaux sociaux</strong> pour l'afficher dans le pied de page.</p>
            )}
          </div>
          <div className="adm-help-block">
            <strong><FiSend size={13} /> Publication automatique</strong>
            <p>Le bouton <em>Publier sur la Page</em> envoie la légende et le lien suivi directement sur votre page Facebook. Il nécessite les variables <code>FACEBOOK_PAGE_ID</code> et <code>FACEBOOK_PAGE_ACCESS_TOKEN</code> dans le fichier <code>backend/.env</code>, avec les droits de publication sur la page.</p>
          </div>
          <div className="adm-help-block">
            <strong><FiBarChart2 size={13} /> Publicité payante</strong>
            <p>Le budget et la durée enregistrés servent à préparer votre campagne. La dépense publicitaire se règle dans Meta Ads Manager, avec le compte publicitaire lié à votre page Facebook. Utilisez le lien suivi comme adresse de destination pour compter les clics.</p>
            <a className="adm-btn adm-btn-outline adm-btn-sm" href="https://www.facebook.com/adsmanager" target="_blank" rel="noopener noreferrer">Ouvrir Meta Ads Manager <FiExternalLink size={13} /></a>
          </div>
        </aside>
      </div>

      <div className="adm-boost-list-head">
        <div>
          <h2>Liens de boost créés</h2>
          <p className="adm-muted">{boosts.length} lien{boosts.length > 1 ? 's' : ''} de partage suivi{boosts.length > 1 ? 's' : ''}.</p>
        </div>
      </div>

      {boosts.length ? (
        <div className="adm-boost-list">
          {boosts.map(boost => {
            const publishUrl = 'https://www.facebook.com/sharer/sharer.php?u=' + encodeURIComponent(boost.tracked_url);
            const waShare = 'https://wa.me/?text=' + encodeURIComponent(boost.legende || (boost.product_nom + ' : ' + boost.tracked_url));
            return (
              <article key={boost.id} className="adm-card adm-boost-card">
                <div className="adm-boost-product">
                  <img src={assetUrl(boost.product_images?.[0])} alt="" />
                  <div>
                    <p className="adm-muted adm-tiny">{boost.categorie_nom || 'Chaussure'} · {formatPrice(Number(boost.prix_promo || boost.prix))}</p>
                    <h3>{boost.product_nom}</h3>
                    <div className="adm-boost-meta">
                      <span className={'adm-status ' + (boost.statut === 'publie' ? 'status-confirme' : 'status-nouveau')}><span className="adm-status-dot" />{boost.statut === 'publie' ? 'Publié sur la Page' : 'Prêt à partager'}</span>
                      <span>{channels[boost.canal] || boost.canal}</span>
                      <span>{formatPrice(boost.budget)} · {boost.jours} jour{boost.jours > 1 ? 's' : ''}</span>
                      <span>Créé le {formatDate(boost.created_at)}</span>
                    </div>
                  </div>
                  <div className="adm-boost-clicks">
                    <strong>{boost.clics}</strong>
                    <span>clic{boost.clics > 1 ? 's' : ''} suivi{boost.clics > 1 ? 's' : ''}</span>
                  </div>
                </div>

                <div className="adm-boost-link">
                  <label htmlFor={'tracked-' + boost.id}>Lien suivi</label>
                  <div>
                    <input id={'tracked-' + boost.id} readOnly value={boost.tracked_url} onFocus={event => event.target.select()} />
                    <button type="button" className="adm-btn adm-btn-outline adm-btn-sm" onClick={() => copy(boost.tracked_url, 'Lien suivi')}><FiCopy size={14} /> Copier</button>
                  </div>
                </div>

                <div className="adm-boost-caption">
                  <span>Légende</span>
                  <p>{boost.legende}</p>
                </div>

                <div className="adm-boost-actions">
                  <a className="adm-btn adm-btn-facebook adm-btn-sm" href={publishUrl} target="_blank" rel="noopener noreferrer"><FaFacebookF size={13} /> Partager sur Facebook</a>
                  <a className="adm-btn adm-btn-whatsapp adm-btn-sm" href={waShare} target="_blank" rel="noopener noreferrer"><FaWhatsapp size={15} /> WhatsApp</a>
                  <button type="button" className="adm-btn adm-btn-outline adm-btn-sm" onClick={() => copy(boost.legende, 'Légende')}><FiCopy size={14} /> Copier la légende</button>
                  <button type="button" className="adm-btn adm-btn-gold adm-btn-sm" onClick={() => publishBoost(boost)} disabled={boost.statut === 'publie' || busyId === boost.id}>
                    <FiSend size={13} /> {boost.statut === 'publie' ? 'Publié sur la Page' : busyId === boost.id ? 'Publication...' : 'Publier sur la Page'}
                  </button>
                  <Link className="adm-btn adm-btn-ghost adm-btn-sm" to={'/produit/' + encodeURIComponent(boost.product_slug)} target="_blank"><FiEye size={14} /> Voir le produit</Link>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="adm-card adm-empty-state">
          <FiShare2 size={28} />
          <strong>Aucun lien de boost pour le moment</strong>
          <p>Créez votre premier lien ci-dessus pour partager une chaussure sur Facebook et suivre les clics.</p>
        </div>
      )}
    </>
  );
}

/* ------------------------------------------------------------------ application */

export default function AdminApp({ mode = 'dashboard' }) {
  const navigate = useNavigate();
  const [profile, setProfile] = useState(null);
  const [booting, setBooting] = useState(mode === 'dashboard');
  const [section, setSection] = useState('dashboard');
  const [view, setView] = useState({ loading: true, data: null, error: '' });
  const [productEdit, setProductEdit] = useState(null);
  const [badge, setBadge] = useState(0);
  const [toast, setToast] = useState({ id: 0, message: '' });
  const [orderFilter, setOrderFilter] = useState('');
  const [orderDetail, setOrderDetail] = useState(null);
  const [confirmMessage, setConfirmMessage] = useState('');
  const [notifPermission, setNotifPermission] = useState(() => (typeof Notification !== 'undefined' ? Notification.permission : 'unsupported'));
  const [newOrders, setNewOrders] = useState([]);
  const [alertSound, setAlertSound] = useState(() => {
    try { return localStorage.getItem(SOUND_KEY) !== '0'; } catch { return true; }
  });
  const toastTimer = useRef(null);
  const knownOrders = useRef(null);
  const versionRef = useRef(0);
  const sectionRef = useRef('dashboard');
  const orderFilterRef = useRef('');
  const confirmResolver = useRef(null);
  const profileRef = useRef(null);
  const alertSoundRef = useRef(alertSound);
  profileRef.current = profile;
  alertSoundRef.current = alertSound;

  const hasNewOrders = newOrders.length > 0;

  useEffect(() => () => clearTimeout(toastTimer.current), []);

  const notify = useCallback((message, duration = 3600) => {
    setToast({ id: Date.now(), message });
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(current => ({ ...current, message: '' })), duration);
  }, []);

  const handleUnauthorized = useCallback(() => {
    localStorage.removeItem(tokenKey);
    knownOrders.current = null;
    setNewOrders([]);
    setBadge(0);
    setProfile(null);
    navigate('/admin/login', { replace: true });
  }, [navigate]);

  const request = useCallback(async (route, options = {}) => {
    const token = localStorage.getItem(tokenKey);
    try {
      return await api(route, {
        method: options.method || 'GET',
        body: options.body,
        timeout: options.timeout || 15000,
        token: options.public ? undefined : token
      });
    } catch (error) {
      if (!options.public && error?.status === 401 && route !== '/auth/password') handleUnauthorized();
      throw error;
    }
  }, [handleUnauthorized]);

  const unlockAudio = useCallback(() => primeAudio(), []);

  const beep = useCallback(() => {
    try {
      unlockAudio();
      const context = sharedAudio;
      if (!context) return;
      if (context.state === 'suspended') context.resume();
      const now = context.currentTime;
      [0, 0.2, 0.4, 0.6].forEach((offset, index) => {
        const oscillator = context.createOscillator();
        const gain = context.createGain();
        oscillator.type = 'triangle';
        oscillator.frequency.setValueAtTime(index % 2 ? 1046.5 : 783.99, now + offset);
        gain.gain.setValueAtTime(0.0001, now + offset);
        gain.gain.exponentialRampToValueAtTime(0.2, now + offset + 0.025);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + offset + 0.16);
        oscillator.connect(gain);
        gain.connect(context.destination);
        oscillator.start(now + offset);
        oscillator.stop(now + offset + 0.18);
      });
    } catch { /* audio indisponible */ }
  }, [unlockAudio]);

  const notifyNewOrder = useCallback(order => {
    const title = 'Nouvelle commande ' + order.reference;
    const body = `${order.client_prenom} ${order.client_nom} · ${formatPrice(order.total)} · ${paymentShort[order.mode_paiement] ?? ''}`;
    setNewOrders(current => (current.some(item => item.id === order.id) ? current : [order, ...current]));
    notify(title + ' : ' + body, 8000);
    if (alertSoundRef.current) beep();
    if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
      try {
        const notification = new Notification(title, { body, tag: 'univers-shoes-' + order.id });
        notification.onclick = () => { window.focus(); notification.close(); };
      } catch { /* notification non affichable */ }
    }
  }, [notify, beep]);

  const loadSection = useCallback(async (name, edit) => {
    const version = ++versionRef.current;
    setSection(name);
    sectionRef.current = name;
    if (name === 'edit') setProductEdit(edit ?? null);
    setView({ loading: true, data: null, error: '' });
    try {
      let data;
      if (name === 'dashboard') {
        data = await request('/admin/dashboard');
        if (!knownOrders.current) knownOrders.current = new Set((data.recentes ?? []).map(order => order.id));
      } else if (name === 'orders') {
        data = await request('/orders' + (orderFilterRef.current ? '?statut=' + encodeURIComponent(orderFilterRef.current) : ''));
      } else if (name === 'promos') {
        data = { promos: await request('/admin/promo-codes') };
      } else if (name === 'products') {
        const [products, categories] = await Promise.all([request('/products/all'), request('/categories/all')]);
        data = { products, categories };
      } else if (name === 'edit') {
        data = { categories: await request('/categories/all') };
      } else if (name === 'categories') {
        data = { categories: await request('/categories/all') };
      } else if (name === 'clients') {
        data = { clients: await request('/admin/clients') };
      } else if (name === 'settings') {
        data = { settings: await request('/settings/all') };
      } else if (name === 'logs') {
        data = { logs: await request('/admin/logs') };
      } else if (name === 'boosts') {
        const [boosts, products, settings] = await Promise.all([request('/boosts'), request('/products/all'), request('/settings/all')]);
        data = { boosts, products, settings: normalizeSettings(settings) };
      }
      if (version !== versionRef.current) return;
      if (name === 'dashboard') setBadge(data.nouveaux ?? 0);
      setView({ loading: false, data, error: '' });
    } catch (error) {
      if (version !== versionRef.current) return;
      setView({ loading: false, data: null, error: error.message || 'Chargement impossible.' });
      if (error?.status !== 401) notify(error.message || 'Chargement impossible.');
    }
  }, [request, notify]);

  useEffect(() => {
    if (mode !== 'dashboard') {
      setBooting(false);
      setProfile(null);
      return;
    }
    let cancelled = false;
    const token = localStorage.getItem(tokenKey);
    if (!token) {
      navigate('/admin/login', { replace: true });
      return () => { cancelled = true; };
    }
    setBooting(true);
    request('/auth/me')
      .then(result => {
        if (cancelled) return;
        setProfile(result);
        loadSection('dashboard');
      })
      .catch(() => { if (!cancelled) setProfile(null); })
      .finally(() => { if (!cancelled) setBooting(false); });
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode]);

  useEffect(() => {
    if (!profile) return undefined;
    const checkOrders = async () => {
      if (!profileRef.current) return;
      try {
        const recent = await request('/admin/dashboard');
        setBadge(recent.nouveaux ?? 0);
        const list = recent.recentes ?? [];
        let fresh = [];
        if (knownOrders.current) fresh = list.filter(order => !knownOrders.current.has(order.id)).reverse();
        knownOrders.current = new Set([...list.map(order => order.id), ...(knownOrders.current ?? [])]);
        if (fresh.length) {
          fresh.forEach(notifyNewOrder);
          const current = sectionRef.current;
          if (current === 'dashboard' || current === 'orders' || current === 'clients' || current === 'promos') loadSection(current);
        }
      } catch { /* le sondage réessaiera au prochain cycle */ }
    };
    const interval = setInterval(checkOrders, 5000);
    const onVisibility = () => { if (!document.hidden) checkOrders(); };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('focus', checkOrders);
    return () => {
      clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('focus', checkOrders);
    };
  }, [profile, request, loadSection, notifyNewOrder]);

  useEffect(() => {
    if (!hasNewOrders) return undefined;
    const base = 'Espace vendeur | Univers Shoes';
    let showAlert = true;
    document.title = 'Nouvelle commande ! | Univers Shoes';
    const timer = setInterval(() => {
      showAlert = !showAlert;
      document.title = showAlert ? 'Nouvelle commande ! | Univers Shoes' : base;
    }, 1200);
    return () => {
      clearInterval(timer);
      document.title = base;
    };
  }, [hasNewOrders]);

  useEffect(() => {
    const unlock = () => unlockAudio();
    document.addEventListener('pointerdown', unlock, { passive: true });
    document.addEventListener('keydown', unlock);
    return () => {
      document.removeEventListener('pointerdown', unlock);
      document.removeEventListener('keydown', unlock);
    };
  }, [unlockAudio]);

  function askConfirm(message) {
    return new Promise(resolve => {
      confirmResolver.current = resolve;
      setConfirmMessage(message);
    });
  }

  function answerConfirm(value) {
    const resolve = confirmResolver.current;
    confirmResolver.current = null;
    setConfirmMessage('');
    if (resolve) resolve(value);
  }

  function logout() {
    localStorage.removeItem(tokenKey);
    knownOrders.current = null;
    setNewOrders([]);
    setBadge(0);
    setProfile(null);
    navigate('/admin/login', { replace: true });
  }

  function dismissNewOrder(id) {
    setNewOrders(current => current.filter(order => order.id !== id));
  }

  async function openNewOrder(order) {
    dismissNewOrder(order.id);
    orderFilterRef.current = '';
    setOrderFilter('');
    await loadSection('orders');
    openOrder(order.id);
  }

  function showPendingOrders() {
    orderFilterRef.current = 'nouveau';
    setOrderFilter('nouveau');
    loadSection('orders');
  }

  function toggleSound() {
    const next = !alertSound;
    setAlertSound(next);
    try { localStorage.setItem(SOUND_KEY, next ? '1' : '0'); } catch { /* stockage indisponible */ }
    if (next) {
      unlockAudio();
      beep();
      notify('Son des nouvelles commandes activé.');
    } else {
      notify('Son des nouvelles commandes coupé.');
    }
  }

  async function requestAlerts() {
    unlockAudio();
    if (typeof Notification === 'undefined') {
      notify('Notifications du navigateur indisponibles. Le bandeau et le son restent actifs.', 5000);
      return;
    }
    try {
      const permission = await Notification.requestPermission();
      setNotifPermission(permission);
      if (permission === 'granted') { notify('Alertes activées pour les nouvelles commandes.'); beep(); }
      else if (permission === 'denied') notify('Notifications refusées par le navigateur. Le bandeau et le son restent actifs.', 5000);
    } catch { /* autorisation refusée */ }
  }

  async function handleFilter(value) {
    setOrderFilter(value);
    orderFilterRef.current = value;
    await loadSection('orders');
  }

  async function changeOrderStatus(order, key, value) {
    if (key === 'statut' && value === 'annule') {
      const confirmed = await askConfirm('Annuler cette commande et restituer le stock ?');
      if (!confirmed) return;
    }
    try {
      await request('/orders/' + order.id + '/status', { method: 'PATCH', body: { [key]: value } });
      notify('Commande mise à jour.');
      request('/admin/dashboard').then(recent => setBadge(recent.nouveaux ?? 0)).catch(() => {});
      await loadSection('orders');
    } catch (error) {
      notify(error.message || 'Mise à jour impossible.');
    }
  }

  async function openOrder(id) {
    try {
      const order = await request('/orders/' + id);
      setOrderDetail(order);
    } catch (error) {
      notify(error.message || 'Commande introuvable.');
    }
  }

  async function exportOrders() {
    try {
      const orders = await request('/orders');
      const rows = [
        ['Référence', 'Prénom', 'Nom', 'Téléphone', 'Adresse', 'Quartier', 'Ville', 'Sous-total', 'Code promo', 'Remise', 'Total', 'Paiement', 'Statut', 'Date'],
        ...orders.map(order => [order.reference, order.client_prenom, order.client_nom, order.client_telephone, order.adresse, order.quartier, order.ville, order.sous_total, order.code_promo || '', order.remise || 0, order.total, paymentShort[order.mode_paiement], statusLabels[order.statut], formatDate(order.created_at)])
      ];
      const url = URL.createObjectURL(new Blob(['\uFEFF' + rows.map(row => row.map(csvCell).join(';')).join('\r\n')], { type: 'text/csv;charset=utf-8' }));
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = 'univers-shoes-commandes.csv';
      anchor.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (error) {
      notify(error.message || 'Export impossible.');
    }
  }

  async function hideProduct(product) {
    const confirmed = await askConfirm('Masquer ce produit du catalogue ? Il restera modifiable dans l’espace vendeur.');
    if (!confirmed) return;
    try {
      await request('/products/' + product.id, { method: 'DELETE' });
      notify('Produit masqué.');
      await loadSection('products');
    } catch (error) { notify(error.message || 'Action impossible.'); }
  }

  async function saveCategory(body, id) {
    await request('/categories' + (id ? '/' + id : ''), { method: id ? 'PUT' : 'POST', body });
    notify('Catégorie enregistrée.');
    await loadSection('categories');
    return true;
  }

  if (mode === 'login' || mode === 'setup') {
    return <AdminAuth key={mode} mode={mode} request={request} navigate={navigate} />;
  }

  if (booting && !profile) {
    return <div className="adm adm-boot"><div className="adm-card"><div className="adm-wordmark dark">UNIVERS<span>SHOES</span></div><p>Chargement de l'espace vendeur...</p></div></div>;
  }

  if (!profile) {
    return (
      <div className="adm adm-boot">
        <div className="adm-card">
          <h2>Session requise</h2>
          <p className="adm-muted adm-mb">Connectez-vous pour accéder à l'espace vendeur.</p>
          <Link className="adm-btn adm-btn-gold" to="/admin/login">Se connecter</Link>
        </div>
      </div>
    );
  }

  const renderSection = () => {
    const data = view.data;
    if (section === 'dashboard') return <DashboardSection data={data} onOpenOrder={openOrder} />;
    if (section === 'orders') return <OrdersSection orders={data} filter={orderFilter} onFilter={handleFilter} onChangeStatus={changeOrderStatus} onOpenOrder={openOrder} onExport={exportOrders} />;
    if (section === 'promos') return <PromosSection promos={data.promos} request={request} notify={notify} askConfirm={askConfirm} onReload={() => loadSection('promos')} />;
    if (section === 'products') return <ProductsSection products={data.products} categories={data.categories} onAdd={() => loadSection('edit', null)} onEdit={product => loadSection('edit', product)} onHide={hideProduct} />;
    if (section === 'edit') return <ProductEditor key={productEdit?.id || 'new'} product={productEdit} categories={data.categories} request={request} notify={notify} onSaved={() => loadSection('products')} onCancel={() => loadSection('products')} />;
    if (section === 'categories') return <CategoriesSection categories={data.categories} onSave={saveCategory} notify={notify} />;
    if (section === 'clients') return <ClientsSection clients={data.clients} />;
    if (section === 'logs') return <LogsSection logs={data.logs} />;
    if (section === 'boosts') return <BoostsSection boosts={data.boosts} products={data.products} settings={data.settings} request={request} notify={notify} onReload={() => loadSection('boosts')} />;
    if (section === 'settings') return <SettingsSection shopSettings={data.settings} request={request} notify={notify} onSaved={saved => setView(current => ({ ...current, data: { ...current.data, settings: saved } }))} />;
    return null;
  };

  const title = section === 'edit' && productEdit?.id ? 'Modifier le produit' : sectionTitles[section] || sectionTitles.dashboard;

  return (
    <div className="adm">
      {newOrders.length > 0 && (
        <div className="adm-order-alert-stack" role="alert" aria-live="assertive">
          {newOrders.slice(0, 3).map(order => (
            <div key={order.id} className="adm-order-alert">
              <div className="adm-order-alert-icon"><FiBell size={22} /></div>
              <div className="adm-order-alert-body">
                <span>Nouvelle commande</span>
                <strong>{order.reference} · {formatPrice(order.total)}</strong>
                <p>{order.client_prenom} {order.client_nom} · {paymentShort[order.mode_paiement] ?? order.mode_paiement}</p>
              </div>
              <div className="adm-order-alert-actions">
                <button type="button" className="adm-btn adm-btn-gold adm-btn-sm" onClick={() => openNewOrder(order)}><FiEye size={15} /> Voir la commande</button>
                <button type="button" className="adm-btn adm-btn-outline adm-btn-sm" onClick={() => dismissNewOrder(order.id)}>Plus tard</button>
              </div>
            </div>
          ))}
          {newOrders.length > 3 && <div className="adm-order-alert-more">+ {newOrders.length - 3} autre(s) nouvelle(s) commande(s)</div>}
        </div>
      )}
      <aside className="adm-side">
        <Link className="adm-wordmark" to="/">UNIVERS<span>SHOES</span></Link>
        <div className="adm-side-label">Espace vendeur</div>
        <nav aria-label="Espace vendeur">
          {navItems.map(([key, label, icon]) => (
            <button key={key} type="button" onClick={() => loadSection(key, null)} aria-current={section === key ? 'page' : undefined} className={section === key ? 'is-active' : ''}>
              {icon}<span>{label}</span>
              {key === 'orders' && badge > 0 && <span className="adm-new-count">{badge}</span>}
            </button>
          ))}
        </nav>
        <div className="adm-side-profile">
          <strong>{profile.nom}</strong>
          <small>{profile.email}</small>
          <Link to="/">Voir la boutique <FiEye size={12} /></Link>
        </div>
        <button type="button" className="adm-side-logout" onClick={logout}><FiLogOut size={15} /> Déconnexion</button>
      </aside>

      <div className="adm-main">
        <header className="adm-topbar">
          <div>
            <div className="adm-eyebrow">Espace vendeur</div>
            <h1>{title}</h1>
          </div>
          <div className="adm-topbar-actions">
            {badge > 0 && (
              <button type="button" className="adm-btn adm-btn-gold adm-btn-sm" onClick={showPendingOrders}>
                <FiBell size={14} /> {badge} commande{badge > 1 ? 's' : ''} à traiter
              </button>
            )}
            <button
              type="button"
              className={'adm-btn adm-btn-outline adm-btn-sm' + (alertSound ? '' : ' adm-sound-off')}
              onClick={toggleSound}
              aria-pressed={alertSound}
              title={alertSound ? 'Couper le son des nouvelles commandes' : 'Activer le son des nouvelles commandes'}
            >
              {alertSound ? <FiVolume2 size={14} /> : <FiVolumeX size={14} />}
              <span className="adm-sound-label">Son {alertSound ? 'activé' : 'coupé'}</span>
            </button>
            {notifPermission === 'default' && <button type="button" className="adm-btn adm-btn-outline adm-btn-sm" onClick={requestAlerts}><FiBell size={14} /> Activer les alertes</button>}
            <Link className="adm-topbar-link" to="/">Voir la boutique <FiEye size={13} /></Link>
            <button type="button" className="adm-btn adm-btn-outline adm-btn-sm" onClick={logout}><FiLogOut size={14} /> Déconnexion</button>
          </div>
        </header>
        <main className="adm-body">
          {view.loading ? <AdminLoading /> : view.error ? <ErrorBox message={view.error} onRetry={() => loadSection(section, productEdit)} /> : renderSection()}
        </main>
      </div>

      {orderDetail && (
        <div className="adm-modal-backdrop" role="presentation" onClick={event => { if (event.target === event.currentTarget) setOrderDetail(null); }}>
          <div className="adm-modal" role="dialog" aria-modal="true" aria-labelledby="order-detail-title">
            <button type="button" className="adm-modal-close" onClick={() => setOrderDetail(null)} aria-label="Fermer"><FiX size={18} /></button>
            <h2 id="order-detail-title">{orderDetail.reference}</h2>
            <div className="adm-details-list">
              <div><b>Client</b> {orderDetail.client_prenom} {orderDetail.client_nom} · {orderDetail.client_telephone} {orderDetail.client_email || ''}</div>
              <div><b>Livraison</b> {[orderDetail.adresse, orderDetail.quartier, orderDetail.ville].filter(Boolean).join(', ')}</div>
              <div><b>Note</b> {orderDetail.note_livraison || 'Aucune'}</div>
              <div><b>Statut</b> <StatusPill value={orderDetail.statut} /> · {paymentShort[orderDetail.mode_paiement]}</div>
              {orderDetail.code_promo && (
                <div><b>Code promo</b> {orderDetail.code_promo} · remise de {formatPrice(orderDetail.remise || 0)}</div>
              )}
            </div>
            <div className="adm-table-wrap">
              <table className="adm-table">
                <thead><tr><th>Produit</th><th>Pointure</th><th>Couleur</th><th>Qté</th><th>Sous-total</th></tr></thead>
                <tbody>
                  {(orderDetail.items ?? []).map((item, index) => (
                    <tr key={index}><td>{item.product_nom}</td><td>{item.taille}</td><td>{item.couleur}</td><td>{item.quantite}</td><td>{formatPrice(item.sous_total)}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="adm-modal-total">
              Sous-total {formatPrice(orderDetail.sous_total)}
              {Number(orderDetail.remise || 0) > 0 && <> · Remise{orderDetail.code_promo ? ' (' + orderDetail.code_promo + ')' : ''} -{formatPrice(orderDetail.remise)}</>}
              {' '}· Livraison {formatPrice(orderDetail.frais_livraison)} · Total <strong>{formatPrice(orderDetail.total)}</strong>
            </p>
            <div className="adm-editor-actions">
              <a className="adm-btn adm-btn-whatsapp" href={waHref(orderDetail.client_telephone)} target="_blank" rel="noopener noreferrer"><FaWhatsapp size={16} /> Contacter sur WhatsApp</a>
              <button type="button" className="adm-btn adm-btn-outline" onClick={() => setOrderDetail(null)}>Fermer</button>
            </div>
          </div>
        </div>
      )}

      {confirmMessage && (
        <div className="adm-modal-backdrop" role="presentation" onClick={event => { if (event.target === event.currentTarget) answerConfirm(false); }}>
          <div className="adm-modal adm-confirm" role="alertdialog" aria-modal="true" aria-labelledby="confirm-action-title">
            <h2 id="confirm-action-title">Confirmation</h2>
            <p>{confirmMessage}</p>
            <div className="adm-editor-actions">
              <button type="button" className="adm-btn adm-btn-outline" onClick={() => answerConfirm(false)}>Annuler</button>
              <button type="button" className="adm-btn adm-btn-dark" onClick={() => answerConfirm(true)}>Confirmer</button>
            </div>
          </div>
        </div>
      )}

      {toast.message && <div className="adm-toast" role="status" aria-live="polite">{toast.message}</div>}
    </div>
  );
}
