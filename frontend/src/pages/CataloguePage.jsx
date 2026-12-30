import { useEffect, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { FiRefreshCw, FiSearch, FiSliders } from 'react-icons/fi';
import PageBanner from '../components/PageBanner.jsx';
import ProductCard from '../components/ProductCard.jsx';
import { useShop } from '../context/ShopContext.jsx';
import { applyPageMeta, categorySlug, priceOf } from '../lib/shop.js';

const badgeRank = { new: 0, sale: 1, hot: 2, exclu: 3 };
const sortValues = ['price-asc', 'price-desc', 'new'];
const pageDescription = 'Tout le catalogue Univers Shoes : chaussures homme, recherche par catégorie, marque et prix. Livraison gratuite sur tout Dakar.';

function searchTerms(value) {
  return String(value || '').trim().toLowerCase().split(/\s+/).filter(Boolean);
}

function matchesSearch(product, terms) {
  if (!terms.length) return true;
  const haystack = [product.nom, product.description, product.marque, product.categorie_nom, ...(product.couleurs ?? [])].join(' ').toLowerCase();
  return terms.every(term => haystack.includes(term));
}

function countBy(list, keyOf) {
  const map = new Map();
  for (const item of list) {
    const key = keyOf(item);
    if (key) map.set(key, (map.get(key) || 0) + 1);
  }
  return map;
}

function countLabel(count) {
  return `${count} paire${count > 1 ? 's' : ''} trouvée${count > 1 ? 's' : ''}`;
}

export default function CataloguePage() {
  const { products, categories, loading, offline, loadCatalog } = useShop();
  const [params, setParams] = useSearchParams();
  const search = params.get('q') || '';
  const category = params.get('categorie') || '';
  const brand = params.get('marque') || '';
  const requestedSort = params.get('tri') || 'default';
  const sort = sortValues.includes(requestedSort) ? requestedSort : 'default';
  const terms = useMemo(() => searchTerms(search), [search]);

  useEffect(() => {
    const origin = window.location.origin;
    applyPageMeta({
      title: 'Catalogue | Univers Shoes',
      description: pageDescription,
      url: origin + '/catalogue',
      image: origin + '/assets/hero-univers-shoes.jpg',
      type: 'website'
    });
  }, []);

  function setFilter(key, value) {
    const next = new URLSearchParams(params);
    const empty = !value || (key === 'tri' && value === 'default');
    if (empty) next.delete(key);
    else next.set(key, value);
    setParams(next, { replace: true });
  }

  function resetFilters() {
    setParams(new URLSearchParams(), { replace: true });
  }

  const brands = useMemo(() => [...new Set(products.map(product => product.marque).filter(Boolean))], [products]);

  // Compteurs par catégorie : marque et recherche actives, catégorie ignorée.
  const categoryCounts = useMemo(() => countBy(
    products.filter(product => (!brand || product.marque === brand) && matchesSearch(product, terms)),
    categorySlug
  ), [products, brand, terms]);

  // Compteurs par marque : catégorie et recherche actives, marque ignorée.
  const brandCounts = useMemo(() => countBy(
    products.filter(product => (!category || categorySlug(product) === category) && matchesSearch(product, terms)),
    product => product.marque
  ), [products, category, terms]);

  const filtered = useMemo(() => {
    let list = products.filter(product =>
      (!category || categorySlug(product) === category)
      && (!brand || product.marque === brand)
      && matchesSearch(product, terms)
    );
    if (sort === 'price-asc') list = list.slice().sort((a, b) => priceOf(a) - priceOf(b));
    else if (sort === 'price-desc') list = list.slice().sort((a, b) => priceOf(b) - priceOf(a));
    else if (sort === 'new') {
      const indexed = list.map((product, index) => ({ product, index }));
      indexed.sort((a, b) => (badgeRank[a.product.badge] ?? 9) - (badgeRank[b.product.badge] ?? 9) || a.index - b.index);
      list = indexed.map(entry => entry.product);
    }
    return list;
  }, [products, category, brand, terms, sort]);

  const hasFilters = Boolean(search.trim() || category || brand || sort !== 'default');
  const categoryBaseCount = products.filter(product => (!brand || product.marque === brand) && matchesSearch(product, terms)).length;
  const brandBaseCount = products.filter(product => (!category || categorySlug(product) === category) && matchesSearch(product, terms)).length;

  return (
    <main>
      <PageBanner mode="catalogue" />
      <section id="catalogue" className="catalog-shell">
        <div className="catalog-filter-card">
          <div className="catalog-search-row">
            <div className="catalog-search-field">
              <FiSearch size={16} aria-hidden="true" />
              <label htmlFor="catalog-search" className="sr-only">Rechercher une chaussure</label>
              <input
                id="catalog-search"
                className="catalog-search-input"
                value={search}
                onChange={event => setFilter('q', event.target.value)}
                placeholder="Rechercher une chaussure, une couleur, une marque..."
                type="search"
                autoComplete="off"
              />
            </div>
            <div className="catalog-sort-field">
              <FiSliders size={14} aria-hidden="true" />
              <label htmlFor="catalog-sort" className="sr-only">Trier les chaussures</label>
              <select id="catalog-sort" className="catalog-select" value={sort} onChange={event => setFilter('tri', event.target.value)}>
                <option value="default">Trier par défaut</option>
                <option value="price-asc">Prix croissant</option>
                <option value="price-desc">Prix décroissant</option>
                <option value="new">Nouveautés d'abord</option>
              </select>
            </div>
          </div>

          <div className="catalog-filter-row">
            <span className="catalog-filter-label">Catégorie</span>
            <div id="category-pills" className="catalog-pills">
              <button type="button" onClick={() => setFilter('categorie', '')} aria-pressed={category === ''}
                className={'catalog-pill' + (category === '' ? ' is-active' : '')}>
                Toutes<span className="catalog-pill-count">({categoryBaseCount})</span>
              </button>
              {categories.map(entry => {
                const active = category === entry.slug;
                return (
                  <button key={entry.id || entry.slug} type="button" onClick={() => setFilter('categorie', active ? '' : entry.slug)} aria-pressed={active}
                    className={'catalog-pill' + (active ? ' is-active' : '')}>
                    {entry.nom}<span className="catalog-pill-count">({categoryCounts.get(entry.slug) || 0})</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="catalog-filter-row">
            <span className="catalog-filter-label">Marque</span>
            <div id="brand-pills" className="catalog-pills">
              <button type="button" onClick={() => setFilter('marque', '')} aria-pressed={brand === ''}
                className={'catalog-pill' + (brand === '' ? ' is-active' : '')}>
                Toutes<span className="catalog-pill-count">({brandBaseCount})</span>
              </button>
              {brands.map(name => {
                const active = brand === name;
                return (
                  <button key={name} type="button" onClick={() => setFilter('marque', active ? '' : name)} aria-pressed={active}
                    className={'catalog-pill' + (active ? ' is-active' : '')}>
                    {name}<span className="catalog-pill-count">({brandCounts.get(name) || 0})</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="catalog-results-bar">
          <p id="catalog-subtitle" className="catalog-results-count" role="status" aria-live="polite">
            {loading ? 'Chargement du catalogue...' : offline ? 'Catalogue momentanément indisponible.' : countLabel(filtered.length)}
          </p>
          {hasFilters && (
            <button type="button" id="catalog-reset" onClick={resetFilters} className="catalog-reset">
              <FiRefreshCw size={13} /> Réinitialiser les filtres
            </button>
          )}
        </div>

        {offline ? (
          <div className="catalog-state">
            <p>Impossible de charger le catalogue pour le moment.</p>
            <button type="button" onClick={() => loadCatalog()} className="catalog-state-btn">Réessayer</button>
          </div>
        ) : loading ? (
          <div id="catalog-grid" className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-6">
            {[0, 1, 2, 3].map(index => <div key={index} className="catalog-skeleton" aria-hidden="true"></div>)}
            <p className="col-span-full text-center text-sm text-gray-500 py-6">Chargement des chaussures...</p>
          </div>
        ) : filtered.length ? (
          <div id="catalog-grid" className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-6">
            {filtered.map(product => <ProductCard key={product.id} product={product} />)}
          </div>
        ) : (
          <div id="catalog-empty" className="catalog-state">
            <p className="catalog-state-title">Aucune chaussure trouvée</p>
            <p>Essayez une autre recherche ou réinitialisez les filtres.</p>
            <button type="button" onClick={resetFilters} className="catalog-state-btn">Réinitialiser les filtres</button>
          </div>
        )}
      </section>
    </main>
  );
}
