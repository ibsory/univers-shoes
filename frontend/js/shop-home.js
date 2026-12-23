import { escapeHtml, formatPrice, priceOf, safeImage } from './cart.js';
import { shop, initShop, icon, addToCart, openDrawer } from './shop.js';

const grid = document.querySelector('#catalog-grid');
const pills = document.querySelector('#category-pills');
const empty = document.querySelector('#catalog-empty');
const searchInput = document.querySelector('#catalog-search');
const sortSelect = document.querySelector('#catalog-sort');
const eyebrow = document.querySelector('#catalog-eyebrow');
const title = document.querySelector('#catalog-title');
const subtitle = document.querySelector('#catalog-subtitle');
const brandsSection = document.querySelector('#brands-section');
const brandPills = document.querySelector('#brand-pills');
const path = location.pathname.replace(/\/+$/, '') || '/';
const params = new URLSearchParams(location.search);

const view = {
  mode: (path === '/promotions' || params.get('promo') === '1') ? 'promotions' : 'all',
  search: '', category: '', brand: '', sort: 'default'
};
if (['price-asc', 'price-desc', 'new'].includes(params.get('tri'))) view.sort = params.get('tri');
if (sortSelect) sortSelect.value = view.sort;
if (view.mode === 'promotions') document.title = 'Promotions | Univers Shoes';
else if (path === '/marques') document.title = 'Nos marques | Univers Shoes';
else if (path === '/contact') document.title = 'Contact | Univers Shoes';

const selectedSizes = new Map();
let searchTimer;
let addedTimer;

const categoryName = product => product.categorie_nom || 'Chaussure';
const categorySlug = product => product.categorie_slug || String(product.categorie_nom || '').toLowerCase();
const isPromo = product => Number(product.prix_promo) > 0 && Number(product.prix_promo) < Number(product.prix);
const badgeRank = { new: 0, sale: 1, hot: 2, exclu: 3 };

function badgeHtml(product) {
  const map = {
    sale: ['Promo', 'bg-red-500 text-white'],
    new: ['Nouveau', 'bg-amber-500 text-black'],
    hot: ['Populaire', 'bg-amber-500 text-black'],
    exclu: ['Exclusif', 'bg-black text-amber-400']
  };
  const entry = map[product.badge];
  if (!entry) return '';
  return `<span class="absolute top-3 left-3 text-xs font-bold px-3 py-1 rounded-full uppercase tracking-wide ${entry[1]}">${entry[0]}</span>`;
}

function discountHtml(product) {
  if (!isPromo(product)) return '';
  const pct = Math.round((1 - Number(product.prix_promo) / Number(product.prix)) * 100);
  if (pct <= 0) return '';
  return `<span class="absolute top-3 right-3 bg-red-500 text-white text-xs font-bold px-2 py-1 rounded-full">-${pct}%</span>`;
}

function scopeProducts() {
  let list = shop.products.slice();
  if (view.mode === 'promotions') list = list.filter(isPromo);
  if (view.brand) list = list.filter(product => product.marque === view.brand);
  return list;
}

function filteredProducts() {
  let list = scopeProducts();
  if (view.category) list = list.filter(product => categorySlug(product) === view.category);
  const terms = view.search.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (terms.length) {
    list = list.filter(product => {
      const haystack = [product.nom, product.description, product.marque, product.categorie_nom, ...(product.couleurs ?? [])].join(' ').toLowerCase();
      return terms.every(term => haystack.includes(term));
    });
  }
  if (view.sort === 'price-asc') list.sort((a, b) => priceOf(a) - priceOf(b));
  else if (view.sort === 'price-desc') list.sort((a, b) => priceOf(b) - priceOf(a));
  else if (view.sort === 'new') {
    const indexed = list.map((product, index) => ({ product, index }));
    indexed.sort((a, b) => (badgeRank[a.product.badge] ?? 9) - (badgeRank[b.product.badge] ?? 9) || a.index - b.index);
    list = indexed.map(entry => entry.product);
  }
  return list;
}

function cardHtml(product) {
  const id = escapeHtml(product.id);
  const sizes = Array.isArray(product.tailles) ? product.tailles : [];
  const size = selectedSizes.get(product.id) ?? '';
  const open = shop.ui.openSize === product.id;
  const added = shop.ui.added === product.id;
  const out = product.stock <= 0;
  const inCart = size ? shop.cart.find(item => item.product.id === product.id && item.taille === size) : null;
  const atMax = Boolean(inCart && inCart.quantite >= product.stock);
  const promo = isPromo(product);

  let cta;
  if (out) {
    cta = `<button type="button" disabled class="w-full flex items-center justify-center gap-2 py-3 rounded-xl font-semibold text-sm bg-gray-200 text-gray-500 cursor-not-allowed">${icon('shopping-bag', 16)}Rupture de stock</button>`;
  } else if (added) {
    cta = `<button type="button" class="w-full flex items-center justify-center gap-2 py-3 rounded-xl font-semibold text-sm transition-all duration-300 bg-green-600 text-white">${icon('check', 16)}Ajouté !</button>`;
  } else if (!size) {
    cta = `<button type="button" data-action="need-size" data-id="${id}" class="w-full flex items-center justify-center gap-2 py-3 rounded-xl font-semibold text-sm transition-all duration-300 bg-black text-white hover:bg-amber-500 hover:text-black">${icon('shopping-bag', 16)}Sélectionner la pointure</button>`;
  } else if (atMax) {
    cta = `<button type="button" disabled class="w-full flex items-center justify-center gap-2 py-3 rounded-xl font-semibold text-sm bg-gray-200 text-gray-500 cursor-not-allowed">${icon('shopping-bag', 16)}Stock maximum dans le panier</button>`;
  } else {
    cta = `<button type="button" data-action="add" data-id="${id}" class="w-full flex items-center justify-center gap-2 py-3 rounded-xl font-semibold text-sm transition-all duration-300 bg-amber-500 text-black hover:bg-amber-600">${icon('shopping-bag', 16)}Ajouter au panier</button>`;
  }

  const chips = sizes.map(value => {
    const active = value === size;
    return `<button type="button" data-action="pick-size" data-id="${id}" data-size="${escapeHtml(value)}" aria-pressed="${active}" class="text-xs py-1.5 rounded-md font-medium transition-all duration-200 border ${active ? 'bg-black text-amber-400 border-black' : 'border-gray-200 text-gray-600 hover:border-amber-400 hover:text-amber-600'}">${escapeHtml(value)}</button>`;
  }).join('');

  return `<article class="group bg-white rounded-2xl overflow-hidden shadow-sm hover:shadow-xl transition-all duration-500 flex flex-col border border-gray-100 hover:border-amber-200">
    <div class="relative overflow-hidden bg-gray-50 aspect-square">
      <img alt="${escapeHtml(product.nom)}" class="w-full h-full object-cover transition-transform duration-700 group-hover:scale-110" loading="lazy" src="${escapeHtml(safeImage(product.images?.[0]))}">
      <div class="absolute inset-0 bg-black/0 group-hover:bg-black/10 transition-all duration-300"></div>
      ${badgeHtml(product)}
      ${discountHtml(product)}
    </div>
    <div class="p-4 flex flex-col flex-1 gap-3">
      <p class="text-[11px] text-amber-500 font-semibold uppercase tracking-widest">${escapeHtml(categoryName(product))}</p>
      <h3 class="text-base font-semibold text-gray-900 leading-tight line-clamp-2 font-display">${escapeHtml(product.nom)}</h3>
      <p class="text-xs text-gray-500 leading-relaxed line-clamp-2">${escapeHtml(product.description || '')}</p>
      <div class="flex items-center gap-2 mt-auto flex-wrap">
        <span class="text-lg font-bold text-black">${formatPrice(priceOf(product))}</span>
        ${promo ? `<span class="text-sm text-gray-400 line-through">${formatPrice(product.prix)}</span>` : ''}
      </div>
      <div>
        <button type="button" data-action="toggle-sizes" data-id="${id}" aria-expanded="${open}" class="w-full flex items-center justify-between text-xs font-medium text-gray-600 border border-gray-200 rounded-lg px-3 py-2 hover:border-amber-400 transition-colors${open ? ' border-amber-400 text-gray-900' : ''}">
          <span>${size ? 'Pointure ' + escapeHtml(size) : 'Choisir une pointure'}</span>
          ${icon('chevron-down', 14, 'transition-transform duration-200' + (open ? ' rotate-180' : ''))}
        </button>
        <div class="overflow-hidden transition-all duration-300 ${open ? 'max-h-40 opacity-100 mt-2' : 'max-h-0 opacity-0'}">
          <div class="grid grid-cols-6 gap-1">${chips || '<span class="text-xs text-gray-400 col-span-full">Pointures indisponibles</span>'}</div>
        </div>
      </div>
      ${cta}
    </div>
  </article>`;
}

function renderPills() {
  const scope = scopeProducts();
  const counts = new Map();
  for (const product of scope) counts.set(categorySlug(product), (counts.get(categorySlug(product)) ?? 0) + 1);
  const entries = shop.categories
    .filter(category => counts.has(category.slug))
    .map(category => [category.slug, category.nom, counts.get(category.slug)]);
  for (const [slug, count] of counts) {
    if (!entries.some(entry => entry[0] === slug)) {
      const sample = scope.find(product => categorySlug(product) === slug);
      entries.push([slug, categoryName(sample), count]);
    }
  }
  if (view.category && !counts.has(view.category)) view.category = '';
  if (pills) {
    pills.innerHTML = `<button type="button" data-category="" class="shrink-0 px-4 py-2 rounded-full text-xs sm:text-sm font-medium transition-all duration-300 border ${view.category === '' ? 'bg-black text-amber-400 border-black shadow-md' : 'bg-white text-gray-600 border-gray-200 hover:border-amber-300 hover:text-amber-600'}">Tous<span class="ml-1.5 text-[10px] opacity-60">(${scope.length})</span></button>` +
      entries.map(([slug, name, count]) => `<button type="button" data-category="${escapeHtml(slug)}" class="shrink-0 px-4 py-2 rounded-full text-xs sm:text-sm font-medium transition-all duration-300 border ${view.category === slug ? 'bg-black text-amber-400 border-black shadow-md' : 'bg-white text-gray-600 border-gray-200 hover:border-amber-300 hover:text-amber-600'}">${escapeHtml(name)}<span class="ml-1.5 text-[10px] opacity-60">(${count})</span></button>`).join('');
  }
}

function renderBrands() {
  if (!brandsSection || !brandPills) return;
  if (path !== '/marques') { brandsSection.hidden = true; return; }
  brandsSection.hidden = false;
  const brands = [...new Set(shop.products.map(product => product.marque).filter(Boolean))];
  const counts = new Map();
  for (const product of shop.products) counts.set(product.marque, (counts.get(product.marque) ?? 0) + 1);
  brandPills.innerHTML = brands.map(brand => {
    const active = view.brand === brand;
    return `<button type="button" data-brand="${escapeHtml(brand)}" aria-pressed="${active}" class="px-5 py-2.5 rounded-full text-sm font-semibold transition-all duration-300 border ${active ? 'bg-black text-amber-400 border-black shadow-md' : 'bg-white text-gray-700 border-gray-200 hover:border-amber-300 hover:text-amber-600'}">${escapeHtml(brand)}<span class="ml-1.5 text-[11px] opacity-60">(${counts.get(brand)})</span></button>`;
  }).join('');
}

function renderHeadings() {
  const total = shop.products.length;
  if (view.mode === 'promotions') {
    const promos = shop.products.filter(isPromo).length;
    if (eyebrow) eyebrow.textContent = 'Offres du moment';
    if (title) title.textContent = 'Promotions';
    if (subtitle) subtitle.textContent = `${promos} paire${promos > 1 ? 's' : ''} en promotion, livraison gratuite sur tout Dakar`;
  } else {
    if (eyebrow) eyebrow.textContent = 'Notre sélection';
    if (title) title.textContent = 'Catalogue Homme';
    if (subtitle) subtitle.textContent = `${total} paire${total > 1 ? 's' : ''} disponible${total > 1 ? 's' : ''}, livraison gratuite sur tout Dakar`;
  }
}

function renderCatalog() {
  if (!grid) return;
  if (shop.offline) {
    renderHeadings();
    if (subtitle) subtitle.textContent = 'Catalogue momentanément indisponible.';
    if (pills) pills.innerHTML = '';
    if (empty) empty.hidden = true;
    grid.innerHTML = `<div class="col-span-full flex flex-col items-center gap-4 py-16 text-center">
      <p class="text-sm text-gray-500">Impossible de charger le catalogue pour le moment.</p>
      <button type="button" data-action="retry" class="bg-black text-white px-6 py-3 rounded-full text-sm font-medium hover:bg-amber-500 hover:text-black transition-colors">Réessayer</button>
    </div>`;
    return;
  }
  renderHeadings();
  renderPills();
  renderBrands();
  const list = filteredProducts();
  grid.innerHTML = list.map(cardHtml).join('');
  if (empty) empty.hidden = list.length > 0;
}

function resetFilters() {
  view.search = ''; view.category = ''; view.brand = ''; view.sort = 'default';
  if (searchInput) searchInput.value = '';
  if (sortSelect) sortSelect.value = 'default';
  renderCatalog();
}

if (grid) {
  grid.addEventListener('click', event => {
    const target = event.target.closest('[data-action]');
    if (!target) return;
    const action = target.dataset.action;
    if (action === 'retry') { location.reload(); return; }
    const product = shop.products.find(entry => entry.id === target.dataset.id);
    if (!product) return;
    if (action === 'toggle-sizes') {
      shop.ui.openSize = shop.ui.openSize === product.id ? null : product.id;
      renderCatalog();
      return;
    }
    if (action === 'pick-size') {
      selectedSizes.set(product.id, target.dataset.size);
      shop.ui.openSize = null;
      shop.ui.added = null;
      renderCatalog();
      return;
    }
    if (action === 'need-size') {
      shop.ui.openSize = product.id;
      renderCatalog();
      return;
    }
    if (action === 'add') {
      const size = selectedSizes.get(product.id);
      if (!size) { shop.ui.openSize = product.id; renderCatalog(); return; }
      const result = addToCart(product, size);
      if (result === 'added') {
        shop.ui.added = product.id;
        renderCatalog();
        clearTimeout(addedTimer);
        addedTimer = setTimeout(() => {
          if (shop.ui.added === product.id) { shop.ui.added = null; renderCatalog(); }
        }, 1500);
        setTimeout(openDrawer, 350);
      } else {
        renderCatalog();
      }
    }
  });
}

if (pills) {
  pills.addEventListener('click', event => {
    const button = event.target.closest('[data-category]');
    if (!button) return;
    view.category = button.dataset.category || '';
    renderCatalog();
  });
}

if (brandPills) {
  brandPills.addEventListener('click', event => {
    const button = event.target.closest('[data-brand]');
    if (!button) return;
    view.brand = view.brand === button.dataset.brand ? '' : button.dataset.brand;
    renderCatalog();
    document.querySelector('#catalogue')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
}

if (searchInput) {
  searchInput.addEventListener('input', () => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => { view.search = searchInput.value; renderCatalog(); }, 120);
  });
}

if (sortSelect) {
  sortSelect.addEventListener('change', () => { view.sort = sortSelect.value; renderCatalog(); });
}

document.querySelector('#catalog-reset')?.addEventListener('click', resetFilters);
document.addEventListener('shop:cart-change', () => renderCatalog());

(async function start() {
  await initShop();
  if (shop.offline) { renderCatalog(); return; }
  renderCatalog();
  if (path === '/contact') {
    requestAnimationFrame(() => document.querySelector('#contact')?.scrollIntoView({ block: 'start' }));
  } else if (path === '/marques') {
    requestAnimationFrame(() => brandsSection?.scrollIntoView({ block: 'start' }));
  }
})();
