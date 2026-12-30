import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  FiArrowRight, FiClock, FiMail, FiMapPin, FiPhone, FiRefreshCw, FiSearch, FiShield,
  FiSliders, FiStar, FiTag, FiTruck
} from 'react-icons/fi';
import { FaWhatsapp } from 'react-icons/fa';
import ProductCard from '../components/ProductCard.jsx';
import { useShop } from '../context/ShopContext.jsx';
import {
  applyPageMeta, categoryName, categorySlug, formatPhone, formatPrice, isPromo, priceOf, telHref, waHref
} from '../lib/shop.js';

const badgeRank = { new: 0, sale: 1, hot: 2, exclu: 3 };
const defaultDescription = 'Univers Shoes, boutique de chaussures à Colobane, Dakar. Sport, ville, baskets, mocassins, derbies, boots, sandales et chaussons. Livraison gratuite sur tout Dakar, paiement à la livraison.';

const modes = {
  home: { eyebrow: 'Notre sélection', title: 'Catalogue Homme', pageTitle: 'Univers Shoes | Chaussures pour tous les styles à Dakar, livraison gratuite' },
  brands: { eyebrow: 'Catalogue', title: 'Toutes les chaussures', pageTitle: 'Nos marques | Univers Shoes' },
  promotions: { eyebrow: 'Catalogue', title: 'Toutes les promotions', pageTitle: 'Promotions | Univers Shoes' },
  contact: { eyebrow: 'Contact', title: 'Parlons chaussures', pageTitle: 'Contact | Univers Shoes' }
};

const pageHeaders = {
  brands: {
    eyebrow: 'Nos marques',
    title: 'Les marques de la boutique',
    text: 'Découvrez les marques disponibles et filtrez le catalogue en un clic.'
  },
  promotions: {
    eyebrow: 'Offres du moment',
    title: 'Promotions en cours',
    text: 'Profitez des paires à prix réduit, dans la limite des stocks disponibles.'
  },
  contact: {
    eyebrow: 'Contact',
    title: 'Parlons chaussures',
    text: 'Une question sur une pointure, une commande ou la livraison ? Le vendeur vous répond.'
  }
};

function PageBanner({ mode }) {
  const info = pageHeaders[mode];
  if (!info) return null;
  return (
    <section className="page-banner">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14">
        <nav className="page-breadcrumb" aria-label="Fil d'Ariane">
          <Link to="/">Accueil</Link>
          <span aria-hidden="true">/</span>
          <span aria-current="page">{info.eyebrow}</span>
        </nav>
        <p className="page-banner-eyebrow">{info.eyebrow}</p>
        <h1 className="page-banner-title">{info.title}</h1>
        <p className="page-banner-text">{info.text}</p>
      </div>
    </section>
  );
}

function Hero() {
  return (
    <section className="relative bg-black text-white overflow-hidden">
      <div className="absolute inset-0 z-0">
        <img alt="Sélection de chaussures Univers Shoes" className="w-full h-full object-cover opacity-30" src="/assets/hero-univers-shoes.jpg" />
        <div className="absolute inset-0 bg-gradient-to-r from-black via-black/80 to-transparent"></div>
        <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent"></div>
      </div>
      <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-transparent via-amber-400 to-transparent"></div>
      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 sm:py-28 lg:py-36">
        <div className="max-w-xl">
          <div className="flex items-center gap-2 mb-5">
            <div className="w-8 h-0.5 bg-amber-400"></div>
            <span className="text-amber-400 text-xs sm:text-sm font-semibold tracking-[0.25em] uppercase">Sélection Homme</span>
          </div>
          <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl font-bold leading-tight mb-4">L'Élégance<br /><span className="text-amber-400">à vos pieds</span></h1>
          <p className="text-gray-300 text-base sm:text-lg leading-relaxed mb-8 max-w-md">Sport, ville, baskets, mocassins, derbies, richelieux, boots, sandales et chaussons : trouvez la paire qui accompagne chaque moment de votre journée.</p>
          <div className="flex flex-wrap gap-4">
            <Link to="/#catalogue" className="flex items-center gap-2 bg-amber-500 hover:bg-amber-400 text-black font-bold px-6 py-3.5 rounded-full transition-all duration-300 hover:shadow-xl hover:shadow-amber-500/30 hover:scale-105 text-sm sm:text-base">
              Voir le catalogue <FiArrowRight size={16} />
            </Link>
            <Link to="/promotions" className="flex items-center gap-2 border border-white/30 hover:border-amber-400 text-white hover:text-amber-400 font-medium px-6 py-3.5 rounded-full transition-all duration-300 text-sm sm:text-base">
              Voir les promotions
            </Link>
          </div>
          <div className="mt-8 flex items-center gap-2 text-gray-400 text-sm">
            <FiMapPin size={14} className="text-amber-400 shrink-0" />
            <span>Boutique à <strong className="text-white">Colobane</strong></span>
          </div>
        </div>
      </div>
      <div className="relative z-10 border-t border-white/10 bg-white/5 backdrop-blur-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-0 divide-y sm:divide-y-0 sm:divide-x divide-white/10">
            {[
              [<FiTruck size={16} key="t" />, 'Livraison gratuite', 'Partout à Dakar, au plus vite'],
              [<FiShield size={16} key="s" />, 'Paiement à la livraison', 'Espèces, Wave ou Orange Money'],
              [<FiMapPin size={16} key="m" />, 'Retrait en boutique', 'Ouvert 7j/7']
            ].map(([icon, title, note]) => (
              <div key={title} className="flex items-center gap-3 sm:justify-center py-3 sm:px-6">
                <div className="w-8 h-8 rounded-full bg-amber-500/20 flex items-center justify-center shrink-0 text-amber-400">{icon}</div>
                <div>
                  <p className="text-white text-xs sm:text-sm font-medium">{title}</p>
                  <p className="text-gray-400 text-[11px]">{note}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

function Features() {
  const items = [
    [<FiShield size={22} key="q" />, 'bg-amber-50', 'text-amber-500', 'Qualité choisie', 'Chaussures et matières sélectionnées avec soin'],
    [<FiTruck size={22} key="l" />, 'bg-blue-50', 'text-blue-500', 'Livraison offerte', 'Le plus vite possible, via nos livreurs'],
    [<FiRefreshCw size={22} key="e" />, 'bg-green-50', 'text-green-500', 'Échange facile', 'Pointure incorrecte ? Échangez votre paire sans tracas'],
    [<FiStar size={22} key="c" />, 'bg-purple-50', 'text-purple-500', 'Conseil personnalisé', 'Un conseil direct sur WhatsApp pour bien choisir']
  ];
  return (
    <section className="bg-gray-50 py-12 sm:py-16 border-y border-gray-100">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
          {items.map(([icon, bg, color, title, note]) => (
            <div key={title} className="flex flex-col items-center text-center gap-3 p-5 bg-white rounded-2xl border border-gray-100 shadow-sm hover:shadow-md hover:border-amber-200 transition-all duration-300">
              <div className={'w-12 h-12 rounded-2xl flex items-center justify-center ' + bg + ' ' + color}>{icon}</div>
              <div>
                <p className="font-semibold text-gray-900 text-sm">{title}</p>
                <p className="text-gray-500 text-xs mt-1 leading-relaxed hidden sm:block">{note}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function ContactSection({ withHeader = true }) {
  const { settings } = useShop();
  const phone = settings.telephone_admin || '+221767486627';
  const message = "Bonjour Univers Shoes ! J'ai une question sur vos chaussures.";
  return (
    <section className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
      {withHeader && (
        <div className="text-center mb-10">
          <div className="flex items-center justify-center gap-3 mb-3">
            <div className="w-12 h-0.5 bg-amber-400"></div>
            <span className="text-amber-500 text-xs font-bold tracking-[0.25em] uppercase">Une question ?</span>
            <div className="w-12 h-0.5 bg-amber-400"></div>
          </div>
          <h2 className="font-display text-3xl sm:text-4xl font-bold text-gray-900">Contactez Univers Shoes</h2>
          <p className="text-gray-500 mt-2 text-sm sm:text-base max-w-xl mx-auto">Conseil pointure, disponibilité, livraison ou échange : écrivez-nous, nous vous répondons dès que possible.</p>
        </div>
      )}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-6">
        <div className="contact-card">
          <div className="contact-icon contact-icon-dark"><FiPhone size={22} /></div>
          <div>
            <h3>Téléphone</h3>
            <p>Appelez-nous pour commander ou poser une question.</p>
            <a href={telHref(phone)} className="contact-link">{formatPhone(phone)} <FiArrowRight size={14} /></a>
          </div>
        </div>
        <div className="contact-card">
          <div className="contact-icon contact-icon-amber"><FiMail size={22} /></div>
          <div>
            <h3>E-mail</h3>
            <p>Pour toute demande écrite.</p>
            {settings.email_admin && <a href={'mailto:' + settings.email_admin} className="contact-link break-all">{settings.email_admin} <FiArrowRight size={14} /></a>}
          </div>
        </div>
        <div className="contact-card">
          <div className="contact-icon contact-icon-dark"><FiMapPin size={22} /></div>
          <div>
            <h3>Notre boutique</h3>
            <p>{settings.adresse}</p>
            <p className="mt-2 text-sm text-gray-500">Venez essayer votre pointure sur place.</p>
          </div>
        </div>
        <div className="contact-card">
          <div className="contact-icon contact-icon-amber"><FiClock size={22} /></div>
          <div>
            <h3>Horaires d'ouverture</h3>
            <p>Lundi au samedi : 8h à 21h</p>
            <p>Dimanche : 10h à 18h</p>
          </div>
        </div>
      </div>
      <div className="mt-10 text-center">
        <a href={waHref(phone, message)} target="_blank" rel="noopener noreferrer" className="inline-flex items-center justify-center gap-2 bg-black text-white px-7 py-3.5 rounded-full text-sm font-semibold hover:bg-amber-500 hover:text-black transition-colors">
          <FaWhatsapp size={18} /> Discuter sur WhatsApp
        </a>
      </div>
    </section>
  );
}

export default function HomePage({ mode = 'home' }) {
  const { products, categories, promoCodes, loading, offline, loadCatalog } = useShop();
  const [params] = useSearchParams();
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [brand, setBrand] = useState('');
  const [sort, setSort] = useState('default');

  useEffect(() => {
    const tri = params.get('tri');
    if (['price-asc', 'price-desc', 'new'].includes(tri)) setSort(tri);
    setCategory(params.get('categorie') || '');
  }, [params, mode]);

  useEffect(() => {
    const meta = modes[mode] || modes.home;
    const origin = window.location.origin;
    applyPageMeta({
      title: meta.pageTitle,
      description: defaultDescription,
      url: origin + window.location.pathname,
      image: origin + '/assets/hero-univers-shoes.jpg',
      type: 'website'
    });
  }, [mode]);

  useEffect(() => {
    setSearch('');
    setBrand('');
  }, [mode]);

  const scope = useMemo(() => {
    let list = products.slice();
    if (mode === 'promotions') list = list.filter(isPromo);
    if (brand) list = list.filter(product => product.marque === brand);
    return list;
  }, [products, mode, brand]);

  const counts = useMemo(() => {
    const map = new Map();
    for (const product of scope) map.set(categorySlug(product), (map.get(categorySlug(product)) || 0) + 1);
    return map;
  }, [scope]);

  const filtered = useMemo(() => {
    let list = scope.slice();
    if (category) list = list.filter(product => categorySlug(product) === category);
    const terms = search.trim().toLowerCase().split(/\s+/).filter(Boolean);
    if (terms.length) {
      list = list.filter(product => {
        const haystack = [product.nom, product.description, product.marque, product.categorie_nom, ...(product.couleurs ?? [])].join(' ').toLowerCase();
        return terms.every(term => haystack.includes(term));
      });
    }
    if (sort === 'price-asc') list.sort((a, b) => priceOf(a) - priceOf(b));
    else if (sort === 'price-desc') list.sort((a, b) => priceOf(b) - priceOf(a));
    else if (sort === 'new') {
      const indexed = list.map((product, index) => ({ product, index }));
      indexed.sort((a, b) => (badgeRank[a.product.badge] ?? 9) - (badgeRank[b.product.badge] ?? 9) || a.index - b.index);
      list = indexed.map(entry => entry.product);
    }
    return list;
  }, [scope, category, search, sort]);

  const brands = useMemo(() => [...new Set(products.map(product => product.marque).filter(Boolean))], [products]);
  const brandCounts = useMemo(() => {
    const map = new Map();
    for (const product of products) map.set(product.marque, (map.get(product.marque) || 0) + 1);
    return map;
  }, [products]);

  const meta = modes[mode] || modes.home;
  const promoCount = products.filter(isPromo).length;
  const featured = useMemo(() => products.filter(product => product.en_vedette && product.stock > 0).slice(0, 4), [products]);
  const headingSubtitle = offline
    ? 'Catalogue momentanément indisponible.'
    : mode === 'promotions'
      ? `${promoCount} paire${promoCount > 1 ? 's' : ''} en promotion, livraison gratuite`
      : `${products.length} paire${products.length > 1 ? 's' : ''} disponible${products.length > 1 ? 's' : ''}, livraison gratuite`;

  function resetFilters() {
    setSearch('');
    setCategory('');
    setBrand('');
    setSort('default');
  }

  return (
    <main>
      {mode === 'home' ? (
        <>
          <Hero />
          <Features />
        </>
      ) : (
        <PageBanner mode={mode} />
      )}

      {mode === 'promotions' && promoCodes.length > 0 && (
        <section id="codes-promo" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 sm:pt-10">
          <div className="promo-strip">
            <div className="promo-strip-head"><FiTag size={15} /><span>Codes promo en cours</span></div>
            <div className="promo-strip-list">
              {promoCodes.map(promo => (
                <div key={promo.code} className="promo-strip-item">
                  <strong>{promo.code}</strong>
                  <span>{promo.type === 'percent' ? '-' + Number(promo.valeur) + ' %' : '-' + formatPrice(promo.valeur)}{Number(promo.minimum) > 0 ? ' dès ' + formatPrice(promo.minimum) : ''}</span>
                  {(promo.description || promo.expire_le) && (
                    <small>
                      {promo.description}
                      {promo.description && promo.expire_le ? ' · ' : ''}
                      {promo.expire_le ? "Jusqu'au " + new Date(promo.expire_le).toLocaleDateString('fr-FR', { timeZone: 'Africa/Dakar' }) : ''}
                    </small>
                  )}
                </div>
              ))}
            </div>
            <p className="promo-strip-note">Saisissez le code dans votre panier, à l'étape de la commande, pour profiter de la remise.</p>
          </div>
        </section>
      )}

      {mode === 'home' && featured.length > 0 && (
        <section id="coups-de-coeur" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-12 sm:pt-16">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-7">
            <div>
              <div className="flex items-center gap-3 mb-2">
                <div className="w-10 h-0.5 bg-amber-400"></div>
                <span className="text-amber-500 text-xs font-bold tracking-[0.25em] uppercase">Sélection du vendeur</span>
              </div>
              <h2 className="font-display text-3xl sm:text-4xl font-bold text-gray-900">Nos coups de coeur</h2>
              <p className="text-gray-500 mt-2 text-sm sm:text-base">Les paires préférées de la boutique, choisies avec soin.</p>
            </div>
            <Link to="/favoris" className="text-sm font-medium text-gray-700 hover:text-amber-600 transition-colors whitespace-nowrap self-start sm:self-auto">Voir mes favoris</Link>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-6">
            {featured.map(product => <ProductCard key={product.id} product={product} />)}
          </div>
        </section>
      )}

      {mode === 'contact' ? <ContactSection withHeader={false} /> : (
        <>
          {mode === 'brands' && (
            <section id="brands-section" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 sm:pt-12">
              <div className="text-center mb-8">
                <div className="flex items-center justify-center gap-3 mb-3">
                  <div className="w-12 h-0.5 bg-amber-400"></div>
                  <span className="text-amber-500 text-xs font-bold tracking-[0.25em] uppercase">Nos Marques</span>
                  <div className="w-12 h-0.5 bg-amber-400"></div>
                </div>
                <h2 className="font-display text-3xl sm:text-4xl font-bold text-gray-900">Choisir une marque</h2>
                <p className="text-gray-500 mt-2 text-sm sm:text-base">Sélectionnez une marque pour filtrer le catalogue.</p>
              </div>
              <div id="brand-pills" className="flex flex-wrap justify-center gap-3">
                {brands.map(name => {
                  const active = brand === name;
                  return (
                    <button key={name} type="button" data-brand={name} onClick={() => setBrand(active ? '' : name)} aria-pressed={active}
                      className={'px-5 py-2.5 rounded-full text-sm font-semibold transition-all duration-300 border ' + (active ? 'bg-black text-amber-400 border-black shadow-md' : 'bg-white text-gray-700 border-gray-200 hover:border-amber-300 hover:text-amber-600')}>
                      {name}<span className="ml-1.5 text-[11px] opacity-60">({brandCounts.get(name) || 0})</span>
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          <section id="catalogue" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14">
            <div className="text-center mb-10">
              <div className="flex items-center justify-center gap-3 mb-3">
                <div className="w-12 h-0.5 bg-amber-400"></div>
                <span id="catalog-eyebrow" className="text-amber-500 text-xs font-bold tracking-[0.25em] uppercase">{meta.eyebrow}</span>
                <div className="w-12 h-0.5 bg-amber-400"></div>
              </div>
              <h2 id="catalog-title" className="font-display text-3xl sm:text-4xl font-bold text-gray-900">{meta.title}</h2>
              <p id="catalog-subtitle" className="text-gray-500 mt-2 text-sm sm:text-base">{loading ? 'Chargement du catalogue...' : headingSubtitle}</p>
            </div>

            <div className="flex flex-col sm:flex-row gap-3 mb-6">
              <div className="relative flex-1">
                <FiSearch size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
                <label htmlFor="catalog-search" className="sr-only">Rechercher une chaussure</label>
                <input
                  id="catalog-search"
                  value={search}
                  onChange={event => setSearch(event.target.value)}
                  placeholder="Rechercher une chaussure, une couleur..."
                  className="w-full pl-10 pr-4 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-amber-200 focus:border-amber-400 transition-colors"
                  type="text"
                  autoComplete="off"
                />
              </div>
              <div className="relative">
                <FiSliders size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
                <label htmlFor="catalog-sort" className="sr-only">Trier les chaussures</label>
                <select
                  id="catalog-sort"
                  value={sort}
                  onChange={event => setSort(event.target.value)}
                  className="pl-9 pr-8 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-amber-200 focus:border-amber-400 transition-colors bg-white appearance-none"
                >
                  <option value="default">Trier par défaut</option>
                  <option value="price-asc">Prix croissant</option>
                  <option value="price-desc">Prix décroissant</option>
                  <option value="new">Nouveautés d'abord</option>
                </select>
              </div>
            </div>

            <div id="category-pills" className="flex gap-2 mb-8 overflow-x-auto pb-2 scrollbar-hide">
              <button type="button" onClick={() => setCategory('')} aria-pressed={category === ''}
                className={'shrink-0 px-4 py-2 rounded-full text-xs sm:text-sm font-medium transition-all duration-300 border ' + (category === '' ? 'bg-black text-amber-400 border-black shadow-md' : 'bg-white text-gray-600 border-gray-200 hover:border-amber-300 hover:text-amber-600')}>
                Tous<span className="ml-1.5 text-[10px] opacity-60">({scope.length})</span>
              </button>
              {categories.map(entry => {
                const active = category === entry.slug;
                return (
                  <button key={entry.id || entry.slug} type="button" onClick={() => setCategory(entry.slug)} aria-pressed={active}
                    className={'shrink-0 px-4 py-2 rounded-full text-xs sm:text-sm font-medium transition-all duration-300 border ' + (active ? 'bg-black text-amber-400 border-black shadow-md' : 'bg-white text-gray-600 border-gray-200 hover:border-amber-300 hover:text-amber-600')}>
                    {entry.nom}<span className="ml-1.5 text-[10px] opacity-60">({counts.get(entry.slug) || 0})</span>
                  </button>
                );
              })}
            </div>

            {offline ? (
              <div className="flex flex-col items-center gap-4 py-16 text-center">
                <p className="text-sm text-gray-500">Impossible de charger le catalogue pour le moment.</p>
                <button type="button" onClick={() => loadCatalog()} className="bg-black text-white px-6 py-3 rounded-full text-sm font-medium hover:bg-amber-500 hover:text-black transition-colors">Réessayer</button>
              </div>
            ) : loading ? (
              <div id="catalog-grid" className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-6">
                {[0, 1, 2, 3].map(index => <div key={index} className="catalog-skeleton" aria-hidden="true"></div>)}
                <p className="col-span-full text-center text-sm text-gray-500 py-6">Chargement des chaussures...</p>
              </div>
            ) : filtered.length ? (
              <div id="catalog-grid" className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-6">
                {filtered.map(product => <ProductCard key={product.id} product={product} />)}
              </div>
            ) : (
              <div id="catalog-empty" className="text-center py-16">
                <p className="font-semibold text-gray-800 text-lg font-display">Aucune chaussure trouvée</p>
                <p className="text-sm text-gray-500 mt-1">Essayez une autre recherche ou réinitialisez les filtres.</p>
                <button type="button" onClick={resetFilters} className="mt-5 bg-black text-white px-6 py-3 rounded-full text-sm font-medium hover:bg-amber-500 hover:text-black transition-colors">Réinitialiser les filtres</button>
              </div>
            )}
          </section>
        </>
      )}
    </main>
  );
}
