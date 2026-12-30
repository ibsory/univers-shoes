import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  FiArrowLeft, FiCheck, FiChevronLeft, FiChevronRight, FiHeart, FiImage, FiLink,
  FiMinus, FiPlus, FiRefreshCw, FiShare2, FiShield, FiShoppingBag, FiTruck
} from 'react-icons/fi';
import { FaFacebookF, FaTelegramPlane, FaTwitter, FaWhatsapp } from 'react-icons/fa';
import ProductCard from '../components/ProductCard.jsx';
import { useShop } from '../context/ShopContext.jsx';
import { api } from '../lib/api.js';
import {
  applyPageMeta, assetUrl, categoryName, categorySlug, colorTone, copyText, discountPct,
  formatPrice, isPromo, priceOf, productUrl, shareLinks, waHref
} from '../lib/shop.js';

const defaultDescription = 'Univers Shoes, boutique de chaussures à Colobane, Dakar. Livraison gratuite sur tout Dakar, paiement à la livraison.';

export default function ProductPage() {
  const { slug } = useParams();
  const {
    products, settings, addToCart, favorites, toggleFavorite, showToast
  } = useShop();
  const initial = products.find(entry => entry.slug === slug) || null;
  const [product, setProduct] = useState(initial);
  const [status, setStatus] = useState(initial ? 'ready' : 'loading');
  const [activeImage, setActiveImage] = useState(0);
  const [selectedColor, setSelectedColor] = useState('');
  const [selectedSize, setSelectedSize] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [added, setAdded] = useState(false);
  const [sizeError, setSizeError] = useState('');
  const [canNativeShare, setCanNativeShare] = useState(false);
  const addedTimer = useRef(null);

  useEffect(() => {
    let cancelled = false;
    const fromList = products.find(entry => entry.slug === slug) || null;
    if (fromList) {
      setProduct(fromList);
      setStatus('ready');
    } else {
      setProduct(null);
      setStatus('loading');
    }
    setActiveImage(0);
    setSelectedSize('');
    setQuantity(1);
    setAdded(false);
    setSizeError('');
    api('/products/' + encodeURIComponent(slug))
      .then(result => {
        if (cancelled) return;
        setProduct(result);
        setStatus('ready');
      })
      .catch(error => {
        if (cancelled) return;
        if (error?.status === 404) {
          setProduct(null);
          setStatus('notfound');
        } else if (fromList) {
          setProduct(fromList);
          setStatus('ready');
        } else {
          setProduct(null);
          setStatus('error');
        }
      });
    return () => { cancelled = true; };
    // Le chargement est déclenché uniquement par le slug de l'adresse.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slug]);

  const colors = Array.isArray(product?.couleurs) ? product.couleurs : [];
  const sizes = Array.isArray(product?.tailles) ? product.tailles : [];
  const images = Array.isArray(product?.images) && product.images.length ? product.images : ['/assets/oxford.webp'];

  useEffect(() => {
    if (!product) return;
    setSelectedColor(current => (colors.includes(current) ? current : (colors[0] || '')));
    setActiveImage(index => (index < images.length ? index : 0));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [product?.id]);

  useEffect(() => {
    setCanNativeShare(typeof navigator !== 'undefined' && typeof navigator.share === 'function');
    return () => clearTimeout(addedTimer.current);
  }, []);

  useEffect(() => {
    if (product) {
      const origin = window.location.origin;
      const price = priceOf(product);
      const image = /^https?:\/\//i.test(assetUrl(images[0])) ? assetUrl(images[0]) : origin + assetUrl(images[0]);
      applyPageMeta({
        title: `${product.nom} | ${formatPrice(price)} | Univers Shoes`,
        description: `${product.description || product.nom} Livraison gratuite sur tout Dakar, paiement à la livraison, Wave ou Orange Money.`.replace(/\s+/g, ' ').slice(0, 300),
        url: productUrl(product, origin),
        image,
        type: 'product'
      });
    } else if (status === 'notfound') {
      applyPageMeta({
        title: 'Chaussure introuvable | Univers Shoes',
        description: "Cette chaussure n'est plus disponible. Découvrez les autres modèles du catalogue Univers Shoes.",
        url: window.location.origin + '/produit/' + slug,
        type: 'website'
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [product?.id, product?.nom, status, slug]);

  const related = useMemo(() => {
    if (!product) return [];
    const others = products.filter(entry => entry.id !== product.id);
    const same = others.filter(entry => categorySlug(entry) === categorySlug(product));
    const rest = others.filter(entry => categorySlug(entry) !== categorySlug(product));
    return [...same, ...rest].slice(0, 4);
  }, [products, product]);

  if (status === 'loading') {
    return (
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14">
        <div className="product-loading" role="status">Chargement de la chaussure...</div>
      </main>
    );
  }

  if (status === 'notfound' || status === 'error' || !product) {
    return (
      <main className="max-w-3xl mx-auto px-4 sm:px-6 py-20 text-center">
        <div className="w-20 h-20 mx-auto rounded-full bg-amber-50 text-amber-500 flex items-center justify-center mb-6">
          <FiShoppingBag size={32} />
        </div>
        <h1 className="font-display text-3xl sm:text-4xl font-bold text-gray-900">
          {status === 'notfound' ? 'Chaussure introuvable' : 'Catalogue momentanément indisponible'}
        </h1>
        <p className="text-sm text-gray-500 mt-3 max-w-md mx-auto leading-relaxed">
          {status === 'notfound'
            ? "Cette chaussure n'est plus disponible ou a été retirée du catalogue. Découvrez les autres modèles de la boutique."
            : 'Impossible de charger les informations de ce produit pour le moment. Réessayez dans un instant.'}
        </p>
        <Link to="/catalogue" className="mt-6 inline-flex items-center justify-center gap-2 bg-black text-white px-6 py-3.5 rounded-full text-sm font-medium hover:bg-amber-500 hover:text-black transition-colors">
          <FiArrowLeft size={16} /> Retour au catalogue
        </Link>
      </main>
    );
  }

  const out = Number(product.stock) <= 0;
  const stock = Number(product.stock) || 0;
  const favorite = favorites.includes(product.id);
  const promo = isPromo(product);
  const pct = discountPct(product);
  const url = productUrl(product);
  const links = shareLinks(product, url);
  const phone = settings.telephone_admin;
  const waMessage = `Bonjour Univers Shoes, je suis intéressé(e) par ${product.nom} (${formatPrice(priceOf(product))}). Pointure : ${selectedSize || 'à confirmer'}, couleur : ${selectedColor || 'à confirmer'}. Lien : ${url}`;
  const waLink = waHref(phone, waMessage);
  const imageAlt = product.nom + ' vue ' + (activeImage + 1);

  function chooseSize(value) {
    setSelectedSize(value);
    setSizeError('');
    setAdded(false);
  }

  function handleAdd() {
    if (out) return;
    if (!selectedSize) {
      setSizeError('Choisissez votre pointure avant d\'ajouter au panier.');
      showToast('Choisissez une pointure pour continuer.');
      return;
    }
    const result = addToCart(product, selectedSize, selectedColor, quantity);
    if (result === 'added') {
      setAdded(true);
      clearTimeout(addedTimer.current);
      addedTimer.current = setTimeout(() => setAdded(false), 1800);
      // Le panier ne s'ouvre plus tout seul : le toast, le badge et le bouton "Ajouté au panier !" suffisent.
      showToast(product.nom + ' (pointure ' + selectedSize + ') ajouté au panier.');
    } else if (result === 'max') {
      showToast('Stock maximum déjà atteint dans le panier pour cette variante.');
    } else if (result === 'unavailable') {
      showToast('Cette paire est momentanément indisponible.');
    }
  }

  async function handleCopy() {
    const done = await copyText(url);
    showToast(done ? 'Lien du produit copié.' : 'Copie impossible. Sélectionnez le lien manuellement.');
  }

  async function handleNativeShare() {
    try {
      await navigator.share({ title: product.nom + ' | Univers Shoes', text: `${product.nom} à ${formatPrice(priceOf(product))} chez Univers Shoes.`, url });
    } catch { /* partage annulé par le visiteur */ }
  }

  return (
    <main className="bg-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10">
        <nav className="flex items-center flex-wrap gap-2 text-sm text-gray-500 mb-6 sm:mb-8" aria-label="Fil d'Ariane">
          <Link to="/" className="inline-flex items-center gap-1 hover:text-amber-600 transition-colors"><FiArrowLeft size={14} /> Catalogue</Link>
          <span className="text-gray-300">/</span>
          <Link to={'/catalogue?categorie=' + categorySlug(product)} className="hover:text-amber-600 transition-colors">{categoryName(product)}</Link>
          <span className="text-gray-300">/</span>
          <span className="text-gray-800 font-medium">{product.nom}</span>
        </nav>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-12">
          <div className="product-gallery">
            <div className="product-main-image">
              <img key={url + '-' + activeImage} src={assetUrl(images[activeImage])} alt={imageAlt} className="product-main-img" />
              {promo && pct > 0 && <span className="discount-pill product-main-discount">-{pct}%</span>}
              <button
                type="button"
                className={'product-favorite-btn' + (favorite ? ' is-active' : '')}
                onClick={() => toggleFavorite(product.id, product.nom)}
                aria-pressed={favorite}
                aria-label={favorite ? 'Retirer des favoris' : 'Ajouter aux favoris'}
              >
                <FiHeart size={20} fill={favorite ? 'currentColor' : 'none'} />
                <span>{favorite ? 'Dans mes favoris' : 'Ajouter aux favoris'}</span>
              </button>
              {images.length > 1 && (
                <>
                  <button type="button" onClick={() => setActiveImage(index => (index - 1 + images.length) % images.length)} className="gallery-arrow gallery-arrow-left" aria-label="Photo précédente"><FiChevronLeft size={22} /></button>
                  <button type="button" onClick={() => setActiveImage(index => (index + 1) % images.length)} className="gallery-arrow gallery-arrow-right" aria-label="Photo suivante"><FiChevronRight size={22} /></button>
                  <span className="gallery-counter"><FiImage size={12} /> {activeImage + 1} / {images.length}</span>
                </>
              )}
            </div>
            {images.length > 1 && (
              <div className="product-thumbs" role="tablist" aria-label="Photos du produit">
                {images.map((image, index) => (
                  <button
                    key={image + index}
                    type="button"
                    role="tab"
                    aria-selected={index === activeImage}
                    aria-label={'Afficher la photo ' + (index + 1)}
                    onClick={() => setActiveImage(index)}
                    className={'product-thumb' + (index === activeImage ? ' is-active' : '')}
                  >
                    <img src={assetUrl(image)} alt={product.nom + ' miniature ' + (index + 1)} loading="lazy" />
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="product-info">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="product-info-cat">{categoryName(product)}</span>
              {product.en_vedette && <span className="coupe-de-coeur"><FiHeart size={12} fill="currentColor" /> Coup de coeur</span>}
            </div>
            <h1 className="font-display text-3xl sm:text-4xl font-bold text-gray-900 mt-3 leading-tight">{product.nom}</h1>
            <p className="text-xs text-gray-500 mt-2">Marque : <span className="font-medium text-gray-700">{product.marque || 'Univers Shoes'}</span></p>

            <div className="flex items-end gap-3 flex-wrap mt-5">
              <span className="text-3xl font-bold text-black">{formatPrice(priceOf(product))}</span>
              {promo && <span className="text-lg text-gray-400 line-through">{formatPrice(product.prix)}</span>}
              {promo && pct > 0 && <span className="bg-red-50 text-red-600 text-xs font-bold px-2.5 py-1 rounded-full">Économisez {formatPrice(Number(product.prix) - Number(product.prix_promo))}</span>}
            </div>
            <p className={'product-stock ' + (out ? 'is-out' : stock <= 3 ? 'is-low' : 'is-ok')}>
              {out ? 'Rupture de stock' : stock <= 3 ? 'Dernières pièces : ' + stock + ' en stock' : 'En stock (' + stock + ' disponibles)'}
            </p>

            <p className="text-sm text-gray-600 leading-relaxed mt-5 whitespace-pre-line">{product.description || 'Une paire sélectionnée par Univers Shoes pour accompagner votre quotidien.'}</p>

            {colors.length > 0 && (
              <div className="mt-6">
                <p className="product-option-label">Couleur : <strong>{selectedColor}</strong></p>
                <div className="flex flex-wrap gap-2 mt-2">
                  {colors.map(color => (
                    <button key={color} type="button" onClick={() => { setSelectedColor(color); setAdded(false); }} aria-pressed={color === selectedColor}
                      className={'color-choice' + (color === selectedColor ? ' is-active' : '')}>
                      <span className={'color-dot tone-' + colorTone(color)} />
                      {color}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="mt-6">
              <div className="flex items-center justify-between gap-3">
                <p className="product-option-label">Pointure</p>
                <button type="button" onClick={() => showToast('Repères : mesurez votre pied en fin de journée. Entre deux pointures, choisissez la plus grande.')} className="text-xs text-amber-600 hover:text-amber-700 font-medium">Guide des pointures</button>
              </div>
              <div className="grid grid-cols-4 sm:grid-cols-6 gap-2 mt-2">
                {sizes.length ? sizes.map(value => (
                  <button key={value} type="button" onClick={() => chooseSize(value)} disabled={out} aria-pressed={value === selectedSize}
                    className={'product-size' + (value === selectedSize ? ' is-active' : '')}>
                    {value}
                  </button>
                )) : <span className="text-xs text-gray-400 col-span-full">Pointures indisponibles pour ce modèle.</span>}
              </div>
              {sizeError && <p className="text-xs text-red-600 mt-2" role="alert">{sizeError}</p>}
            </div>

            <div className="mt-6 flex items-center gap-3">
              <span className="product-option-label m-0">Quantité</span>
              <div className="qty-stepper">
                <button type="button" onClick={() => setQuantity(value => Math.max(1, value - 1))} disabled={quantity <= 1 || out} aria-label="Diminuer la quantité"><FiMinus size={14} /></button>
                <span aria-live="polite">{quantity}</span>
                <button type="button" onClick={() => setQuantity(value => Math.min(stock || 1, value + 1))} disabled={out || quantity >= stock} aria-label="Augmenter la quantité"><FiPlus size={14} /></button>
              </div>
            </div>

            <div className="mt-6 flex flex-col sm:flex-row gap-3">
              <button
                type="button"
                id="product-add-to-cart"
                onClick={handleAdd}
                disabled={out}
                className={'product-add-btn ' + (added ? 'is-added' : out ? 'is-disabled' : '')}
              >
                {out ? <FiShoppingBag size={18} /> : added ? <FiCheck size={18} /> : <FiShoppingBag size={18} />}
                {out ? 'Rupture de stock' : added ? 'Ajouté au panier !' : 'Ajouter au panier : ' + formatPrice(priceOf(product) * quantity)}
              </button>
              {phone && (
                <a href={waLink} target="_blank" rel="noopener noreferrer" className="product-wa-btn">
                  <FaWhatsapp size={19} /> Commander sur WhatsApp
                </a>
              )}
            </div>

            <div className="product-reassurance">
              <div><FiTruck size={18} /><span><strong>Livraison gratuite</strong> sur tout Dakar</span></div>
              <div><FiShield size={18} /><span><strong>Paiement à la livraison</strong> ou Mobile Money</span></div>
              <div><FiRefreshCw size={18} /><span><strong>Échange facilité</strong> après réception</span></div>
            </div>

            <div className="product-share">
              <p className="product-option-label m-0">Partager cette paire</p>
              <div className="flex flex-wrap gap-2 mt-3">
                <a href={links.facebook} target="_blank" rel="noopener noreferrer" className="share-btn share-facebook" aria-label="Partager sur Facebook"><FaFacebookF size={14} /> Facebook</a>
                <a href={links.whatsapp} target="_blank" rel="noopener noreferrer" className="share-btn share-whatsapp" aria-label="Partager sur WhatsApp"><FaWhatsapp size={16} /> WhatsApp</a>
                <a href={links.telegram} target="_blank" rel="noopener noreferrer" className="share-btn share-telegram" aria-label="Partager sur Telegram"><FaTelegramPlane size={15} /> Telegram</a>
                <a href={links.x} target="_blank" rel="noopener noreferrer" className="share-btn share-x" aria-label="Partager sur X"><FaTwitter size={14} /> X</a>
                <button type="button" onClick={handleCopy} className="share-btn share-copy"><FiLink size={14} /> Copier le lien</button>
                {canNativeShare && <button type="button" onClick={handleNativeShare} className="share-btn share-copy"><FiShare2 size={14} /> Autres applications</button>}
              </div>
            </div>
          </div>
        </div>

        {related.length > 0 && (
          <section className="mt-16 sm:mt-24">
            <div className="flex items-end justify-between gap-4 mb-6">
              <div>
                <p className="text-amber-500 text-xs font-bold tracking-[0.25em] uppercase">À découvrir aussi</p>
                <h2 className="font-display text-2xl sm:text-3xl font-bold text-gray-900 mt-1">Vous aimerez aussi</h2>
              </div>
              <Link to="/catalogue" className="text-sm font-medium text-gray-700 hover:text-amber-600 transition-colors whitespace-nowrap">Tout le catalogue</Link>
            </div>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 sm:gap-6">
              {related.map(entry => <ProductCard key={entry.id} product={entry} />)}
            </div>
          </section>
        )}
      </div>
    </main>
  );
}
