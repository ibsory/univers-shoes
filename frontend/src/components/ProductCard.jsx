import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { FiCheck, FiChevronDown, FiHeart, FiImage, FiShoppingBag } from 'react-icons/fi';
import { useShop } from '../context/ShopContext.jsx';
import {
  assetUrl, categoryName, colorTone, discountPct, formatPrice, isPromo, priceOf
} from '../lib/shop.js';

const badgeMap = {
  sale: ['Promo', 'product-badge badge-sale'],
  new: ['Nouveau', 'product-badge badge-new'],
  hot: ['Populaire', 'product-badge badge-hot'],
  exclu: ['Exclusif', 'product-badge badge-exclu']
};

export default function ProductCard({ product }) {
  const { addToCart, favorites, toggleFavorite, setDrawerOpen, showToast } = useShop();
  const [size, setSize] = useState('');
  const [openSizes, setOpenSizes] = useState(false);
  const [added, setAdded] = useState(false);
  const addedTimer = useRef(null);
  const drawerTimer = useRef(null);

  useEffect(() => () => {
    clearTimeout(addedTimer.current);
    clearTimeout(drawerTimer.current);
  }, []);

  const sizes = Array.isArray(product.tailles) ? product.tailles : [];
  const colors = Array.isArray(product.couleurs) ? product.couleurs : [];
  const images = Array.isArray(product.images) ? product.images : [];
  const favorite = favorites.includes(product.id);
  const out = product.stock <= 0;
  const promo = isPromo(product);
  const pct = discountPct(product);
  const inCart = useCartLine(product.id, size);
  const atMax = Boolean(inCart && inCart.quantite >= product.stock);
  const badge = badgeMap[product.badge];

  function pickSize(value) {
    setSize(value);
    setOpenSizes(false);
    setAdded(false);
  }

  function handleAdd() {
    if (!size) {
      setOpenSizes(true);
      showToast('Choisissez une pointure pour ajouter la paire au panier.');
      return;
    }
    const result = addToCart(product, size, colors[0] ?? '', 1);
    if (result === 'added') {
      setAdded(true);
      clearTimeout(addedTimer.current);
      clearTimeout(drawerTimer.current);
      addedTimer.current = setTimeout(() => setAdded(false), 1600);
      drawerTimer.current = setTimeout(() => setDrawerOpen(true), 300);
    } else if (result === 'max') {
      showToast('Stock maximum déjà atteint dans le panier pour cette pointure.');
    } else if (result === 'unavailable') {
      showToast('Cette paire est momentanément indisponible.');
    }
  }

  let cta;
  if (out) {
    cta = (
      <button type="button" disabled className="card-cta card-cta-disabled">
        <FiShoppingBag size={16} /> Rupture de stock
      </button>
    );
  } else if (added) {
    cta = (
      <button type="button" className="card-cta card-cta-added">
        <FiCheck size={16} /> Ajouté !
      </button>
    );
  } else if (!size) {
    cta = (
      <button type="button" onClick={() => { setOpenSizes(true); showToast('Choisissez une pointure pour continuer.'); }} className="card-cta card-cta-dark">
        <FiShoppingBag size={16} /> Sélectionner la pointure
      </button>
    );
  } else if (atMax) {
    cta = (
      <button type="button" disabled className="card-cta card-cta-disabled">
        <FiShoppingBag size={16} /> Stock maximum dans le panier
      </button>
    );
  } else {
    cta = (
      <button type="button" onClick={handleAdd} className="card-cta card-cta-amber">
        <FiShoppingBag size={16} /> Ajouter au panier
      </button>
    );
  }

  return (
    <article className="product-card">
      <div className="product-card-media">
        <Link to={`/produit/${encodeURIComponent(product.slug)}`} className="product-card-link" aria-label={'Voir ' + product.nom}>
          <img src={assetUrl(images[0])} alt={product.nom} loading="lazy" className="product-card-img" />
        </Link>
        {(badge || product.en_vedette) && (
          <div className="product-badges">
            {badge && <span className={badge[1]}>{badge[0]}</span>}
            {product.en_vedette && <span className="product-badge badge-vedette"><FiHeart size={10} fill="currentColor" /> Coup de coeur</span>}
          </div>
        )}
        <div className="product-card-right">
          {promo && pct > 0 && <span className="discount-pill">-{pct}%</span>}
          <button
            type="button"
            className={'favorite-btn' + (favorite ? ' is-active' : '')}
            onClick={() => toggleFavorite(product.id, product.nom)}
            aria-label={favorite ? 'Retirer ' + product.nom + ' des favoris' : 'Ajouter ' + product.nom + ' aux favoris'}
            aria-pressed={favorite}
            title={favorite ? 'Retirer des favoris' : 'Ajouter aux favoris'}
          >
            <FiHeart size={17} fill={favorite ? 'currentColor' : 'none'} />
          </button>
        </div>
        {images.length > 1 && (
          <span className="photo-count" title={images.length + ' photos disponibles'}>
            <FiImage size={12} /> {images.length}
          </span>
        )}
      </div>
      <div className="product-card-body">
        <p className="product-card-cat">{categoryName(product)}</p>
        <h3 className="product-card-title">
          <Link to={`/produit/${encodeURIComponent(product.slug)}`}>{product.nom}</Link>
        </h3>
        <p className="product-card-desc">{product.description || ''}</p>
        {colors.length > 0 && (
          <div className="product-card-colors" aria-label="Coloris disponibles">
            <span className="color-dots">
              {colors.slice(0, 5).map(color => (
                <span key={color} className={'color-dot tone-' + colorTone(color)} title={color} />
              ))}
            </span>
            <span className="color-count">{colors.length} coloris</span>
          </div>
        )}
        <div className="product-card-price">
          <span className="price-now">{formatPrice(priceOf(product))}</span>
          {promo && <span className="price-old">{formatPrice(product.prix)}</span>}
        </div>
        <div>
          <button
            type="button"
            className={'size-toggle' + (openSizes ? ' is-open' : '')}
            onClick={() => setOpenSizes(value => !value)}
            aria-expanded={openSizes}
            aria-label={size ? 'Pointure choisie : ' + size : 'Choisir une pointure pour ' + product.nom}
          >
            <span>{size ? 'Pointure ' + size : 'Choisir une pointure'}</span>
            <FiChevronDown size={14} className={openSizes ? 'rotate-180' : ''} />
          </button>
          <div className={'size-panel' + (openSizes ? ' is-open' : '')}>
            <div className="size-grid">
              {sizes.length ? sizes.map(value => (
                <button
                  key={value}
                  type="button"
                  onClick={() => pickSize(value)}
                  aria-pressed={value === size}
                  className={'size-chip' + (value === size ? ' is-active' : '')}
                >
                  {value}
                </button>
              )) : <span className="size-empty">Pointures indisponibles</span>}
            </div>
          </div>
        </div>
        {cta}
      </div>
    </article>
  );
}

function useCartLine(productId, size) {
  const { cart } = useShop();
  return cart.find(item => item.product.id === productId && item.taille === size);
}
