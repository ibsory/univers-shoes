import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { FiArrowRight, FiHeart, FiTrash2 } from 'react-icons/fi';
import ProductCard from '../components/ProductCard.jsx';
import { useShop } from '../context/ShopContext.jsx';
import { applyPageMeta } from '../lib/shop.js';

export default function FavoritesPage() {
  const { favoriteProducts, favorites, removeAllFavorites, products, loading } = useShop();

  useEffect(() => {
    applyPageMeta({
      title: 'Mes favoris | Univers Shoes',
      description: 'Retrouvez les chaussures Univers Shoes que vous avez mises de côté.',
      url: window.location.origin + '/favoris',
      type: 'website'
    });
  }, []);

  const featured = products.filter(product => product.en_vedette && !favorites.includes(product.id)).slice(0, 4);

  return (
    <main className="bg-gray-50 min-h-[60vh]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <div className="flex items-center gap-2 mb-3">
              <div className="w-10 h-0.5 bg-amber-400"></div>
              <span className="text-amber-500 text-xs font-bold tracking-[0.25em] uppercase">Ma sélection</span>
            </div>
            <h1 className="font-display text-3xl sm:text-4xl font-bold text-gray-900">Mes favoris</h1>
            <p className="text-gray-500 mt-2 text-sm sm:text-base">
              {favoriteProducts.length
                ? `${favoriteProducts.length} chaussure${favoriteProducts.length > 1 ? 's' : ''} mise${favoriteProducts.length > 1 ? 's' : ''} de côté sur cet appareil.`
                : 'Mettez de côté les paires qui vous plaisent pour les retrouver ici.'}
            </p>
          </div>
          {favoriteProducts.length > 0 && (
            <button type="button" onClick={removeAllFavorites} className="inline-flex items-center justify-center gap-2 border border-gray-300 bg-white hover:bg-gray-100 text-gray-700 font-medium px-5 py-2.5 rounded-full text-sm transition-colors self-start sm:self-auto">
              <FiTrash2 size={15} /> Vider mes favoris
            </button>
          )}
        </div>

        {loading ? (
          <p className="text-center text-sm text-gray-500 py-16">Chargement de vos favoris...</p>
        ) : favoriteProducts.length ? (
          <div id="favorites-grid" className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-6">
            {favoriteProducts.map(product => <ProductCard key={product.id} product={product} />)}
          </div>
        ) : (
          <div id="favorites-empty" className="bg-white rounded-3xl border border-gray-100 shadow-sm p-8 sm:p-12 text-center">
            <div className="w-20 h-20 bg-amber-50 rounded-full flex items-center justify-center mx-auto mb-5 text-amber-500">
              <FiHeart size={34} />
            </div>
            <h2 className="font-display text-2xl font-bold text-gray-900">Aucun favori pour le moment</h2>
            <p className="text-sm text-gray-500 mt-2 max-w-md mx-auto leading-relaxed">Touchez le coeur sur une chaussure du catalogue pour la retrouver ici, même après avoir fermé votre navigateur.</p>
            <Link to="/#catalogue" className="mt-6 inline-flex items-center justify-center gap-2 bg-black text-white px-6 py-3.5 rounded-full text-sm font-medium hover:bg-amber-500 hover:text-black transition-colors">
              Découvrir le catalogue <FiArrowRight size={16} />
            </Link>
          </div>
        )}

        {featured.length > 0 && (
          <section className="mt-14">
            <div className="flex items-end justify-between gap-4 mb-6">
              <div>
                <p className="text-amber-500 text-xs font-bold tracking-[0.25em] uppercase">Sélection du vendeur</p>
                <h2 className="font-display text-2xl sm:text-3xl font-bold text-gray-900 mt-1">Nos coups de coeur</h2>
              </div>
            </div>
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-6">
              {featured.map(product => <ProductCard key={product.id} product={product} />)}
            </div>
          </section>
        )}
      </div>
    </main>
  );
}
