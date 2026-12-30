import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import {
  FiArrowRight, FiArrowUp, FiCheck, FiClock, FiExternalLink, FiHeart, FiLock, FiMail, FiMapPin,
  FiMenu, FiMessageCircle, FiMinus, FiPackage, FiPhone, FiPlus, FiShoppingBag,
  FiTag, FiTrash2, FiTruck, FiX
} from 'react-icons/fi';
import { FaFacebookF, FaInstagram, FaTiktok, FaWhatsapp } from 'react-icons/fa';
import { useShop } from '../context/ShopContext.jsx';
import {
  DEFAULT_SETTINGS, assetUrl, bubbleKey, formatPhone, formatPrice, itemKey, paymentMethods,
  priceOf, promoKey, telHref, tokenKey, waHref
} from '../lib/shop.js';

const navLinks = [
  ['/', 'Accueil'],
  ['/catalogue', 'Catalogue'],
  ['/marques', 'Nos Marques'],
  ['/promotions', 'Promotions'],
  ['/contact', 'Contact']
];

function highlightPercents(text) {
  return String(text).split(/(-?\d+\s*%)/g).map((part, index) =>
    /^-?\d+\s*%$/.test(part) ? <span key={index} className="promo-accent">{part}</span> : part);
}

function PromoBar() {
  const { settings, promoCodes } = useShop();
  const [closed, setClosed] = useState(() => sessionStorage.getItem(promoKey) === '1');
  const text = settings.promo_texte;
  // Seuls les vrais codes actifs (table promo_codes) sont affichés dans la bannière.
  const code = promoCodes[0]?.code || '';
  if (closed || (!text && !code)) return null;
  const cut = text.indexOf(':');
  const head = (cut > 0 ? text.slice(0, cut) : text).replace(/[:\s]+$/, '');
  const tail = cut > 0 ? text.slice(cut + 1).trim() : '';
  return (
    <div id="promo-bar" className="bg-gradient-to-r from-black via-gray-900 to-black text-white relative overflow-hidden">
      <div className="relative max-w-7xl mx-auto px-4 py-2.5 flex items-center justify-center gap-3">
        <FiTag size={13} className="text-amber-400 shrink-0" />
        <p className="text-xs sm:text-sm text-center pr-6 sm:pr-0">
          {text && <><span className="text-amber-400 font-bold">{head}</span>{tail ? <> : {highlightPercents(tail)}</> : null}</>}
          {code && <>{text ? ' ' : ''}Code : <span className="bg-amber-400 text-black font-bold px-1.5 py-0.5 rounded text-[11px] tracking-wider whitespace-nowrap">{code}</span></>}
        </p>
        <button
          type="button"
          onClick={() => { sessionStorage.setItem(promoKey, '1'); setClosed(true); }}
          className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400 hover:text-white transition-colors"
          aria-label="Fermer la bannière promotionnelle"
        >
          <FiX size={14} />
        </button>
      </div>
    </div>
  );
}

function TopBar() {
  const { settings } = useShop();
  const phone = settings.telephone_admin || DEFAULT_SETTINGS.telephone_admin;
  return (
    <div className="bg-amber-500 text-black text-center py-2 px-4 text-xs sm:text-sm font-medium">
      <span className="flex items-center justify-center gap-2 flex-wrap">
        <FiMapPin size={13} className="shrink-0" />
        <span>Livraison gratuite, le plus vite possible.</span>
        {phone && (
          <>
            <FiPhone size={13} className="shrink-0 ml-2" />
            <a href={telHref(phone)} className="underline font-semibold whitespace-nowrap">{formatPhone(phone)}</a>
          </>
        )}
      </span>
    </div>
  );
}

function Header() {
  const { cartCount, favorites } = useShop();
  const [menuOpen, setMenuOpen] = useState(false);
  const [bump, setBump] = useState(false);
  const location = useLocation();
  const previousCount = useRef(cartCount);
  // Lien discret vers l'espace vendeur, visible uniquement si une session vendeur existe déjà.
  let sellerMode = false;
  try { sellerMode = Boolean(localStorage.getItem(tokenKey)); } catch { sellerMode = false; }

  useEffect(() => { setMenuOpen(false); }, [location.pathname]);

  useEffect(() => {
    if (cartCount > previousCount.current) {
      setBump(true);
      const timer = setTimeout(() => setBump(false), 450);
      previousCount.current = cartCount;
      return () => clearTimeout(timer);
    }
    previousCount.current = cartCount;
    return undefined;
  }, [cartCount]);

  return (
    <header className="sticky top-0 z-50 transition-all duration-300 bg-white shadow-sm">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16 sm:h-20 gap-3">
          <Link className="flex flex-col leading-none group shrink-0" to="/" aria-label="Univers Shoes, accueil">
            <span className="text-xl sm:text-2xl font-bold tracking-wider text-black group-hover:text-amber-600 transition-colors font-display">UNIVERS</span>
            <span className="text-[10px] sm:text-xs tracking-[0.3em] text-amber-500 font-medium uppercase">Shoes</span>
          </Link>
          <nav className="hidden md:flex items-center gap-8" aria-label="Navigation principale">
            {navLinks.map(([href, label]) => (
              <NavLink
                key={href}
                to={href}
                end={href === '/'}
                className={({ isActive }) => 'site-nav-link' + (isActive ? ' is-active' : '')}
              >
                {({ isActive }) => (
                  <>
                    {label}
                    <span className={'site-nav-underline' + (isActive ? ' is-active' : '')} />
                  </>
                )}
              </NavLink>
            ))}
          </nav>
          <div className="flex items-center gap-2 sm:gap-3">
            {sellerMode && (
              <Link to="/admin" className="seller-link" title="Accéder à l'espace vendeur">
                <FiLock size={13} /> Espace vendeur
              </Link>
            )}
            <Link to="/favoris" className="fav-pill" aria-label={'Mes favoris, ' + favorites.length + ' chaussure' + (favorites.length > 1 ? 's' : '')}>
              <FiHeart size={18} fill={favorites.length ? 'currentColor' : 'none'} />
              <span className="hidden lg:inline">Favoris</span>
              {favorites.length > 0 && <span className="fav-badge">{favorites.length}</span>}
            </Link>
            <button
              type="button"
              onClick={() => window.dispatchEvent(new CustomEvent('shop:open-cart'))}
              className="relative flex items-center gap-2 bg-black text-white px-4 py-2.5 rounded-full text-sm font-medium hover:bg-amber-500 hover:text-black transition-all duration-300 group"
              aria-label="Ouvrir le panier"
            >
              <FiShoppingBag size={18} />
              <span className="hidden sm:inline">Panier</span>
              {cartCount > 0 && (
                <span id="cart-badge" className={'absolute -top-2 -right-2 bg-amber-500 group-hover:bg-black text-black group-hover:text-amber-500 text-xs font-bold min-w-5 h-5 px-1 rounded-full flex items-center justify-center transition-colors' + (bump ? ' cart-pulse' : '')}>
                  {cartCount}
                </span>
              )}
            </button>
            <button
              type="button"
              id="menu-toggle"
              onClick={() => setMenuOpen(open => !open)}
              className="md:hidden p-2 text-gray-700 hover:text-amber-500 transition-colors"
              aria-label={menuOpen ? 'Fermer le menu' : 'Ouvrir le menu'}
              aria-expanded={menuOpen}
              aria-controls="mobile-nav"
            >
              {menuOpen ? <FiX size={22} /> : <FiMenu size={22} />}
            </button>
          </div>
        </div>
      </div>
      <div id="mobile-nav" className={'md:hidden overflow-hidden transition-all duration-300 ease-in-out ' + (menuOpen ? 'max-h-96 opacity-100' : 'max-h-0 opacity-0')}>
        <nav className="bg-white border-t border-gray-100 px-4 py-4 space-y-1" aria-label="Navigation mobile">
          {navLinks.map(([href, label]) => (
            <NavLink
              key={href}
              to={href}
              end={href === '/'}
              onClick={() => setMenuOpen(false)}
              className={({ isActive }) => 'block py-3 px-4 font-medium rounded-lg transition-colors ' + (isActive ? 'bg-amber-50 text-amber-600' : 'text-gray-700 hover:bg-amber-50 hover:text-amber-600')}
            >
              {label}
            </NavLink>
          ))}
          <Link to="/favoris" onClick={() => setMenuOpen(false)} className="flex items-center gap-2 py-3 px-4 text-gray-700 font-medium hover:bg-amber-50 hover:text-amber-600 rounded-lg transition-colors">
            <FiHeart size={16} /> Mes favoris {favorites.length > 0 ? '(' + favorites.length + ')' : ''}
          </Link>
          {sellerMode && (
            <Link to="/admin" onClick={() => setMenuOpen(false)} className="seller-link-mobile">
              <FiLock size={15} /> Espace vendeur
            </Link>
          )}
        </nav>
      </div>
    </header>
  );
}

function CartDrawer() {
  const {
    cart, settings, cartCount, totals, drawerOpen, setDrawerOpen,
    changeQuantity, removeFromCart
  } = useShop();
  const location = useLocation();
  const onCheckout = location.pathname === '/checkout';
  const methods = paymentMethods(settings).map(method => method.short).join(', ');
  const close = () => setDrawerOpen(false);
  const { subtotal, delivery, total } = totals;

  return (
    <>
      <div
        id="cart-overlay"
        onClick={close}
        className={'fixed inset-0 bg-black/60 backdrop-blur-sm z-50 transition-opacity duration-300 ' + (drawerOpen ? 'opacity-100' : 'opacity-0 pointer-events-none')}
      />
      <aside
        id="cart-drawer"
        className={'fixed top-0 right-0 h-full w-full sm:w-[420px] bg-white z-50 shadow-2xl transform transition-transform duration-500 ease-in-out flex flex-col ' + (drawerOpen ? 'translate-x-0' : 'translate-x-full')}
        role="dialog"
        aria-modal="true"
        aria-label="Mon panier"
        aria-hidden={!drawerOpen}
      >
        <div className="flex items-center justify-between px-6 py-5 border-b border-gray-100 bg-black text-white">
          <div className="flex items-center gap-3">
            <FiShoppingBag size={20} className="text-amber-400" />
            <span className="font-semibold text-base font-display">Mon Panier</span>
            {cartCount > 0 && <span className="bg-amber-500 text-black text-xs font-bold px-2 py-0.5 rounded-full">{cartCount} article{cartCount > 1 ? 's' : ''}</span>}
          </div>
          <button type="button" onClick={close} className="p-2 rounded-full hover:bg-white/10 transition-colors text-gray-300 hover:text-white" aria-label="Fermer le panier">
            <FiX size={20} />
          </button>
        </div>
        <div className="bg-amber-50 border-b border-amber-100 px-6 py-3 flex items-center gap-2">
          <FiPackage size={14} className="text-amber-600 shrink-0" />
          <p className="text-xs text-amber-800 font-medium">Livraison gratuite sur tout Dakar. Paiement à la réception.</p>
        </div>

        {!cart.length ? (
          <div className="flex-1 overflow-y-auto px-4 py-4">
            <div className="flex flex-col items-center justify-center h-full text-center gap-5 py-16">
              <div className="w-20 h-20 bg-gray-100 rounded-full flex items-center justify-center text-gray-400">
                <FiShoppingBag size={32} />
              </div>
              <div>
                <p className="font-semibold text-gray-800 text-lg font-display">Votre panier est vide</p>
                <p className="text-sm text-gray-500 mt-1">Découvrez notre sélection de chaussures</p>
              </div>
              <Link to="/catalogue" onClick={close} className="inline-flex items-center justify-center bg-black text-white px-6 py-3 rounded-full text-sm font-medium hover:bg-amber-500 hover:text-black transition-colors">Voir le catalogue</Link>
            </div>
          </div>
        ) : (
          <>
            <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3">
              {cart.map(item => {
                const key = itemKey(item);
                const product = item.product;
                return (
                  <div key={key} className="flex gap-4 p-3 bg-gray-50 rounded-xl border border-gray-100 hover:border-amber-200 transition-colors">
                    <Link to={'/produit/' + encodeURIComponent(product.slug)} onClick={close} className="w-20 h-20 rounded-lg overflow-hidden bg-white shrink-0">
                      <img alt={product.nom} className="w-full h-full object-cover" src={assetUrl(product.images?.[0])} loading="lazy" />
                    </Link>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold text-gray-900 truncate font-display">{product.nom}</p>
                      <p className="text-xs text-amber-600 font-medium mt-0.5">Pointure : {item.taille}{item.couleur ? ' · ' + item.couleur : ''}</p>
                      <p className="text-sm font-bold text-black mt-1">{formatPrice(priceOf(product) * item.quantite)}</p>
                      <div className="flex items-center gap-3 mt-2">
                        <div className="flex items-center gap-2 bg-white rounded-lg border border-gray-200 p-1">
                          <button type="button" onClick={() => changeQuantity(key, -1)} className="w-6 h-6 flex items-center justify-center text-gray-600 hover:text-amber-600 hover:bg-amber-50 rounded-md transition-colors" aria-label="Diminuer la quantité" disabled={item.quantite <= 1}>
                            <FiMinus size={13} />
                          </button>
                          <span className="text-sm font-semibold text-gray-800 w-5 text-center">{item.quantite}</span>
                          <button type="button" onClick={() => changeQuantity(key, 1)} className="w-6 h-6 flex items-center justify-center text-gray-600 hover:text-amber-600 hover:bg-amber-50 rounded-md transition-colors" aria-label="Augmenter la quantité" disabled={item.quantite >= product.stock}>
                            <FiPlus size={13} />
                          </button>
                        </div>
                        <button type="button" onClick={() => removeFromCart(key)} className="text-gray-400 hover:text-red-500 transition-colors p-1" aria-label={'Retirer ' + product.nom + ' du panier'}>
                          <FiTrash2 size={15} />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="border-t border-gray-100 px-6 py-5 space-y-4 bg-white">
              <div className="space-y-2">
                <div className="flex items-center justify-between text-sm text-gray-500"><span>Sous-total ({cartCount} article{cartCount > 1 ? 's' : ''})</span><span>{formatPrice(subtotal)}</span></div>
                <div className="flex items-center justify-between text-sm text-green-600 font-medium"><span>Livraison</span><span>{delivery === 0 ? 'Gratuite' : formatPrice(delivery)}</span></div>
                <div className="flex items-center justify-between border-t border-gray-100 pt-2"><span className="font-bold text-gray-900">Total</span><span className="font-bold text-xl text-black">{formatPrice(total)}</span></div>
              </div>
              {onCheckout ? (
                <button
                  type="button"
                  onClick={() => { close(); document.querySelector('#checkout-form')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }}
                  className="w-full flex items-center justify-center gap-2 bg-amber-500 hover:bg-amber-600 text-black font-bold py-4 rounded-xl transition-all duration-300 hover:shadow-lg hover:shadow-amber-200 text-sm"
                >
                  Finaliser ma commande <FiArrowRight size={16} />
                </button>
              ) : (
                <Link to="/checkout" onClick={close} className="w-full flex items-center justify-center gap-2 bg-amber-500 hover:bg-amber-600 text-black font-bold py-4 rounded-xl transition-all duration-300 hover:shadow-lg hover:shadow-amber-200 text-sm">
                  Commander maintenant <FiArrowRight size={16} />
                </Link>
              )}
              <p className="text-center text-xs text-gray-400">Paiement : {methods}</p>
            </div>
          </>
        )}
      </aside>
    </>
  );
}

function WhatsappBubble() {
  const { settings } = useShop();
  const [hidden, setHidden] = useState(() => sessionStorage.getItem(bubbleKey) === '1');
  const phone = settings.telephone_admin || DEFAULT_SETTINGS.telephone_admin;
  const message = "Bonjour Univers Shoes ! Je souhaite commander une paire de chaussures. Pouvez-vous m'aider ?";
  return (
    <div className="fixed bottom-6 right-4 sm:right-6 z-40 flex flex-col items-end gap-3">
      {!hidden && (
        <div id="wa-bubble" className="relative bg-white text-gray-800 shadow-xl rounded-2xl px-4 py-3 text-sm font-medium max-w-52 border border-gray-100">
          <button
            type="button"
            onClick={() => { sessionStorage.setItem(bubbleKey, '1'); setHidden(true); }}
            className="absolute -top-2 -right-2 w-5 h-5 bg-gray-200 rounded-full flex items-center justify-center text-gray-500 hover:bg-gray-300 transition-colors"
            aria-label="Fermer le message d'aide"
          >
            <FiX size={10} />
          </button>
          <p className="text-xs leading-snug">Une question ? Écrivez-nous sur <strong>WhatsApp</strong>.</p>
        </div>
      )}
      <a
        href={waHref(phone, message)}
        target="_blank"
        rel="noopener noreferrer"
        className="w-14 h-14 bg-green-500 hover:bg-green-600 text-white rounded-full flex items-center justify-center shadow-xl hover:shadow-green-300 transition-all duration-300 hover:scale-110"
        aria-label="Commander via WhatsApp"
      >
        <FiMessageCircle size={26} />
      </a>
    </div>
  );
}

function InfoDialog() {
  const { infoKey, setInfoKey, settings } = useShop();
  const dialogRef = useRef(null);
  const open = Boolean(infoKey);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  const phone = formatPhone(settings.telephone_admin);
  const contents = {
    retour: {
      title: 'Politique de retour',
      body: (
        <>
          <p>Vous avez reçu une pointure qui ne convient pas ? Contactez-nous sur WhatsApp dès réception pour organiser un échange.</p>
          <h3>Conditions</h3>
          <ul><li>La paire doit être non portée et dans son état d'origine.</li><li>L'emballage d'origine doit être conservé.</li><li>L'échange se fait à la boutique de Colobane ou via notre livreur.</li></ul>
          <p>Pour toute question, écrivez-nous sur WhatsApp au {phone}.</p>
        </>
      )
    },
    pointures: {
      title: 'Guide des pointures',
      body: (
        <>
          <p>Nos chaussures sont proposées des pointures 40 à 45 selon les modèles. La pointure disponible est indiquée sur chaque fiche produit.</p>
          <h3>Bien choisir</h3>
          <ul><li>Mesurez votre pied en fin de journée, debout, du talon à l'orteil le plus long.</li><li>Entre deux pointures, choisissez la plus grande.</li><li>Un doute ? Demandez conseil sur WhatsApp avant de commander.</li></ul>
        </>
      )
    },
    faq: {
      title: 'Questions fréquentes',
      body: (
        <>
          <h3>La livraison est-elle payante ?</h3>
          <p>Non, la livraison est gratuite sur tout Dakar. Nous livrons le plus vite possible selon votre quartier.</p>
          <h3>Comment payer ma commande ?</h3>
          <p>Le paiement à la livraison en espèces est proposé en priorité. Wave et Orange Money sont disponibles selon les indications affichées au moment de la commande.</p>
          <h3>Comment passer commande ?</h3>
          <p>Choisissez une pointure, ajoutez la paire au panier, puis confirmez votre commande. Le vendeur reçoit aussitôt votre demande et vous contacte pour organiser la livraison.</p>
          <h3>Puis-je échanger une pointure ?</h3>
          <p>Oui, consultez notre politique de retour ou écrivez-nous sur WhatsApp.</p>
        </>
      )
    },
    conditions: {
      title: 'Conditions de vente',
      body: (
        <>
          <p>Les commandes passées sur le site Univers Shoes sont préparées après confirmation par le vendeur. Le vendeur vous contacte pour valider les détails de la livraison.</p>
          <ul><li>Les prix sont indiqués en francs CFA, toutes taxes comprises.</li><li>La livraison est gratuite sur tout Dakar.</li><li>Le paiement à la livraison est effectué en espèces à la réception de la commande.</li><li>Les produits sont soumis à disponibilité du stock.</li></ul>
          <p>Pour toute demande, contactez-nous au {phone} ou par e-mail à {settings.email_admin}.</p>
        </>
      )
    },
    social: {
      title: 'Suivez Univers Shoes',
      body: (
        <>
          <p>Retrouvez nos nouveautés et nos offres sur nos réseaux, sur WhatsApp et par e-mail.</p>
          <ul>
            <li>WhatsApp : {phone}</li>
            {settings.facebook_page_url && <li>Facebook : <a href={settings.facebook_page_url} target="_blank" rel="noopener noreferrer">notre page</a></li>}
            {settings.instagram_url && <li>Instagram : <a href={settings.instagram_url} target="_blank" rel="noopener noreferrer">notre compte</a></li>}
            {settings.tiktok_url && <li>TikTok : <a href={settings.tiktok_url} target="_blank" rel="noopener noreferrer">notre compte</a></li>}
            <li>E-mail : {settings.email_admin}</li>
            <li>Boutique : {settings.adresse}</li>
          </ul>
        </>
      )
    }
  };
  const current = contents[infoKey] || { title: '', body: null };

  return (
    <dialog
      id="info-dialog"
      ref={dialogRef}
      className="info-dialog"
      aria-labelledby="info-dialog-title"
      onClose={() => setInfoKey(null)}
      onClick={event => { if (event.target === dialogRef.current) setInfoKey(null); }}
    >
      <div className="info-dialog-panel">
        <button type="button" onClick={() => setInfoKey(null)} className="absolute top-4 right-4 p-2 rounded-full text-gray-400 hover:text-gray-900 hover:bg-gray-100 transition-colors" aria-label="Fermer">
          <FiX size={16} />
        </button>
        <h2 id="info-dialog-title">{current.title}</h2>
        <div id="info-dialog-body" className="info-dialog-body">{current.body}</div>
      </div>
    </dialog>
  );
}

function Footer() {
  const { settings, setInfoKey } = useShop();
  const phone = settings.telephone_admin;
  const year = new Date().getFullYear();
  const infoLinks = [['retour', 'Politique de retour'], ['pointures', 'Guide des pointures'], ['faq', 'FAQ'], ['conditions', 'Conditions de vente']];
  const socials = [
    ['Facebook', settings.facebook_page_url, <FaFacebookF size={14} key="fb" />],
    ['Instagram', settings.instagram_url, <FaInstagram size={15} key="ig" />],
    ['TikTok', settings.tiktok_url, <FaTiktok size={14} key="tt" />]
  ];
  const portfolioUrl = /^https:\/\//i.test(settings.portfolio_url || '') ? settings.portfolio_url : '';
  const portfolioName = settings.portfolio_nom || 'Ibrahima';

  return (
    <footer id="contact" className="bg-black text-white">
      <div className="h-1 bg-gradient-to-r from-transparent via-amber-400 to-transparent"></div>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-10">
          <div className="space-y-4 sm:col-span-2 lg:col-span-1">
            <div>
              <p className="text-2xl font-bold text-white tracking-wider font-display">UNIVERS</p>
              <p className="text-amber-400 text-xs tracking-[0.3em] font-medium uppercase">Shoes</p>
            </div>
            <p className="text-gray-400 text-sm leading-relaxed">Sport, ville, baskets, mocassins, derbies, richelieux, boots, sandales et chaussons : qualité, style et confort à portée de main.</p>
            <div className="flex items-center gap-3">
              {socials.map(([label, url, icon]) => url ? (
                <a key={label} href={url} target="_blank" rel="noopener noreferrer" aria-label={label} title={label} className="w-9 h-9 rounded-full border border-white/20 flex items-center justify-center text-gray-400 hover:text-amber-400 hover:border-amber-400 transition-colors">
                  {icon}
                </a>
              ) : (
                <button key={label} type="button" onClick={() => setInfoKey('social')} aria-label={label} title={label} className="w-9 h-9 rounded-full border border-white/20 flex items-center justify-center text-gray-400 hover:text-amber-400 hover:border-amber-400 transition-colors">
                  {icon}
                </button>
              ))}
            </div>
          </div>
          <div>
            <h4 className="font-semibold text-white mb-5 text-sm uppercase tracking-widest">Navigation</h4>
            <ul className="space-y-3">
              {[['/catalogue', 'Catalogue'], ['/promotions', 'Promotions'], ['/catalogue?tri=new', 'Nouveautés'], ['/favoris', 'Mes favoris'], ['/checkout', 'Passer commande']].map(([href, label]) => (
                <li key={label}><Link className="footer-link" to={href}>{label}</Link></li>
              ))}
            </ul>
          </div>
          <div>
            <h4 className="font-semibold text-white mb-5 text-sm uppercase tracking-widest">Informations</h4>
            <ul className="space-y-3">
              {infoLinks.map(([key, label]) => (
                <li key={key}><button type="button" onClick={() => setInfoKey(key)} className="footer-link">{label}</button></li>
              ))}
            </ul>
          </div>
          <div>
            <h4 className="font-semibold text-white mb-5 text-sm uppercase tracking-widest">Nous trouver</h4>
            <ul className="space-y-4">
              <li className="flex items-start gap-3"><FiMapPin size={16} className="text-amber-400 shrink-0 mt-0.5" /><div><p className="text-white text-sm font-medium">Boutique</p><p className="text-gray-400 text-xs mt-0.5 leading-relaxed">{settings.adresse}</p></div></li>
              {phone && <li className="flex items-center gap-3"><FiPhone size={16} className="text-amber-400 shrink-0" /><div><a href={telHref(phone)} className="text-white text-sm hover:text-amber-400 transition-colors">{formatPhone(phone)}</a><p className="text-gray-400 text-xs mt-0.5">WhatsApp disponible</p></div></li>}
              {settings.email_admin && <li className="flex items-center gap-3"><FiMail size={16} className="text-amber-400 shrink-0" /><a href={'mailto:' + settings.email_admin} className="text-white text-sm hover:text-amber-400 transition-colors break-all">{settings.email_admin}</a></li>}
              <li className="flex items-start gap-3"><FiClock size={16} className="text-amber-400 shrink-0 mt-0.5" /><div><p className="text-white text-sm font-medium">Horaires</p><p className="text-gray-400 text-xs mt-0.5">Lun - Sam : 8h - 21h</p><p className="text-gray-400 text-xs">Dim : 10h - 18h</p></div></li>
            </ul>
          </div>
        </div>
        <p className="mt-10 text-sm text-gray-400">Livraison gratuite sur tout Dakar. Paiement à la réception.</p>
        <div className="mt-6 pt-6 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-4">
          <p className="text-gray-500 text-xs text-center sm:text-left">© {year} Univers Shoes. Tous droits réservés.</p>
          <div className="flex flex-col sm:flex-row items-center gap-2 sm:gap-5 text-xs">
            <span className="footer-credit">
              Fait par{' '}
              {portfolioUrl ? (
                <a href={portfolioUrl} target="_blank" rel="noopener noreferrer" className="footer-portfolio-link">
                  {portfolioName} <FiExternalLink size={12} />
                </a>
              ) : (
                <strong className="text-gray-300 font-semibold">{portfolioName}</strong>
              )}
            </span>
          </div>
        </div>
      </div>
    </footer>
  );
}

function Toast() {
  const { toast } = useShop();
  if (!toast.message) return null;
  return <div id="shop-toast" className="shop-toast" role="status" aria-live="polite">{toast.message}</div>;
}

function BackToTop() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const onScroll = () => setVisible(window.scrollY > 480);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  if (!visible) return null;
  return (
    <button
      type="button"
      className="back-to-top"
      onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
      aria-label="Revenir en haut de la page"
      title="Retour en haut"
    >
      <FiArrowUp size={20} />
    </button>
  );
}

export function SiteLayout() {
  const { setDrawerOpen, loading } = useShop();
  const location = useLocation();

  useEffect(() => {
    const open = () => setDrawerOpen(true);
    window.addEventListener('shop:open-cart', open);
    return () => window.removeEventListener('shop:open-cart', open);
  }, [setDrawerOpen]);

  useEffect(() => {
    let timer;
    if (location.hash) {
      timer = setTimeout(() => {
        const target = document.getElementById(location.hash.slice(1));
        if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 160);
    } else {
      window.scrollTo({ top: 0, behavior: 'instant' });
    }
    return () => clearTimeout(timer);
  }, [location.key, location.pathname, location.hash, loading]);

  useEffect(() => {
    const onKey = event => { if (event.key === 'Escape') setDrawerOpen(false); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [setDrawerOpen]);

  return (
    <div className="min-h-screen flex flex-col font-sans bg-white">
      <PromoBar />
      <TopBar />
      <Header />
      <CartDrawer />
      <WhatsappBubble />
      <BackToTop />
      <div key={location.pathname} className="page-enter flex-1">
        <Outlet />
      </div>
      <Footer />
      <InfoDialog />
      <Toast />
    </div>
  );
}
