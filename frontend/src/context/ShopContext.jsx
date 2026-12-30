import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { api } from '../lib/api.js';
import {
  DEFAULT_SETTINGS, cartKey, cleanCart, favoritesKey, itemKey, normalizeSettings,
  priceOf, readLocal, writeLocal
} from '../lib/shop.js';

const ShopContext = createContext(null);

const wait = ms => new Promise(resolve => setTimeout(resolve, ms));

// Charge le catalogue, les réglages et les codes promo actifs.
// Sur Render, le service peut démarrer lentement après une mise en veille : on retente avant d'afficher l'erreur.
async function fetchCatalog() {
  const requests = () => Promise.allSettled([
    api('/settings', { timeout: 15000 }),
    api('/products?limit=500', { timeout: 15000 }),
    api('/categories', { timeout: 15000 }),
    api('/promo-codes', { timeout: 15000 })
  ]);
  let results = await requests();
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const products = results[1];
    const starting = products.status === 'rejected' && (products.reason?.offline || products.reason?.status === 503);
    if (!starting) break;
    await wait(2500 * (attempt + 1));
    results = await requests();
  }
  return results;
}

export function ShopProvider({ children }) {
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [promoCodes, setPromoCodes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [offline, setOffline] = useState(false);
  const [cart, setCart] = useState([]);
  const [favorites, setFavorites] = useState(() => {
    const stored = readLocal(favoritesKey, []);
    return Array.isArray(stored) ? stored.filter(id => typeof id === 'string') : [];
  });
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [infoKey, setInfoKey] = useState(null);
  const [toast, setToast] = useState({ id: 0, message: '' });
  const toastTimer = useRef(null);
  const loaded = useRef(false);

  const showToast = useCallback((message, duration = 2800) => {
    setToast({ id: Date.now(), message });
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(current => ({ ...current, message: '' })), duration);
  }, []);

  const applyCatalog = useCallback((list, rawSettings, rawCategories, rawPromoCodes) => {
    if (rawSettings) setSettings(normalizeSettings(rawSettings));
    if (Array.isArray(rawCategories)) setCategories(rawCategories);
    if (Array.isArray(rawPromoCodes)) setPromoCodes(rawPromoCodes);
    if (Array.isArray(list)) {
      setProducts(list);
      setOffline(false);
      setCart(current => {
        const cleaned = cleanCart(current.length ? current : readLocal(cartKey, []), list);
        writeLocal(cartKey, cleaned);
        return cleaned;
      });
      setFavorites(current => {
        const next = current.filter(id => list.some(product => product.id === id));
        return next.length === current.length ? current : next;
      });
    } else {
      setOffline(true);
    }
  }, []);

  const applyResults = useCallback(results => {
    const [settingsResult, productsResult, categoriesResult, promosResult] = results;
    applyCatalog(
      productsResult.status === 'fulfilled' && Array.isArray(productsResult.value) ? productsResult.value : null,
      settingsResult.status === 'fulfilled' ? settingsResult.value : null,
      categoriesResult.status === 'fulfilled' && Array.isArray(categoriesResult.value) ? categoriesResult.value : null,
      promosResult.status === 'fulfilled' && Array.isArray(promosResult.value) ? promosResult.value : null
    );
    return productsResult.status === 'fulfilled';
  }, [applyCatalog]);

  const loadCatalog = useCallback(async () => applyResults(await fetchCatalog()), [applyResults]);

  useEffect(() => {
    if (loaded.current) return;
    loaded.current = true;
    loadCatalog().finally(() => setLoading(false));
  }, [loadCatalog]);

  useEffect(() => {
    writeLocal(favoritesKey, favorites);
  }, [favorites]);

  useEffect(() => {
    document.body.classList.toggle('cart-open', drawerOpen);
    return () => document.body.classList.remove('cart-open');
  }, [drawerOpen]);

  useEffect(() => () => clearTimeout(toastTimer.current), []);

  const persistCart = useCallback(next => {
    setCart(next);
    writeLocal(cartKey, next);
  }, []);

  const addToCart = useCallback((product, taille, couleur, quantite = 1) => {
    if (!product || product.stock <= 0) return 'unavailable';
    const tailles = Array.isArray(product.tailles) ? product.tailles : [];
    const size = String(taille ?? '');
    if (!tailles.includes(size)) return 'size';
    const couleurs = Array.isArray(product.couleurs) ? product.couleurs : [];
    const color = couleurs.length ? (couleurs.includes(couleur) ? couleur : couleurs[0]) : '';
    const existing = cart.find(item => item.product.id === product.id && item.taille === size && item.couleur === color);
    const amount = Math.max(1, Number(quantite) || 1);
    if (existing) {
      if (existing.quantite >= product.stock) return 'max';
      const next = cart.map(item => item === existing
        ? { ...item, quantite: Math.min(product.stock, existing.quantite + amount) }
        : item);
      persistCart(next);
    } else {
      if (amount > product.stock) return 'max';
      persistCart([...cart, { product, taille: size, couleur: color, quantite: Math.min(amount, product.stock) }]);
    }
    return 'added';
  }, [cart, persistCart]);

  const changeQuantity = useCallback((key, delta) => {
    const next = cart.map(item => {
      if (itemKey(item) !== key) return item;
      const fresh = products.find(product => product.id === item.product.id);
      const max = Math.max(1, fresh?.stock ?? item.product.stock ?? 1);
      return { ...item, quantite: Math.min(max, Math.max(1, item.quantite + delta)) };
    });
    persistCart(next);
  }, [cart, products, persistCart]);

  const removeFromCart = useCallback(key => {
    persistCart(cart.filter(item => itemKey(item) !== key));
  }, [cart, persistCart]);

  const clearCart = useCallback(() => persistCart([]), [persistCart]);

  const toggleFavorite = useCallback((id, name = '') => {
    const exists = favorites.includes(id);
    const next = exists ? favorites.filter(value => value !== id) : [...favorites, id];
    setFavorites(next);
    showToast(exists
      ? (name ? name + ' retiré des favoris.' : 'Retiré des favoris.')
      : (name ? name + ' ajouté aux favoris.' : 'Ajouté aux favoris.'));
    return !exists;
  }, [favorites, showToast]);

  const removeAllFavorites = useCallback(() => {
    setFavorites([]);
    showToast('Favoris vidés.');
  }, [showToast]);

  const refreshCatalog = useCallback(async () => {
    applyResults(await fetchCatalog());
  }, [applyResults]);

  const value = useMemo(() => {
    const subtotal = cart.reduce((sum, item) => sum + priceOf(item.product) * item.quantite, 0);
    const fee = Number(settings.frais_livraison) || 0;
    const threshold = Number(settings.livraison_gratuite) || 0;
    const delivery = fee <= 0 ? 0 : (threshold > 0 && subtotal >= threshold ? 0 : fee);
    return {
      settings, products, categories, promoCodes, loading, offline, cart, favorites,
      favoriteProducts: products.filter(product => favorites.includes(product.id)),
      cartCount: cart.reduce((sum, item) => sum + item.quantite, 0),
      totals: { subtotal, delivery, total: subtotal + delivery },
      drawerOpen, setDrawerOpen, infoKey, setInfoKey, toast, showToast,
      addToCart, changeQuantity, removeFromCart, clearCart, toggleFavorite, removeAllFavorites,
      refreshCatalog, loadCatalog
    };
  }, [
    settings, products, categories, promoCodes, loading, offline, cart, favorites, drawerOpen, infoKey, toast,
    showToast, addToCart, changeQuantity, removeFromCart, clearCart, toggleFavorite, removeAllFavorites,
    refreshCatalog, loadCatalog
  ]);

  return <ShopContext.Provider value={value}>{children}</ShopContext.Provider>;
}

export function useShop() {
  const context = useContext(ShopContext);
  if (!context) throw new Error('useShop doit être utilisé dans ShopProvider.');
  return context;
}
