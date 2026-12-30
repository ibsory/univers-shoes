import { useEffect } from 'react';
import { Link, Route, Routes, useLocation } from 'react-router-dom';
import { FiArrowLeft, FiCompass } from 'react-icons/fi';
import { SiteLayout } from './components/Chrome.jsx';
import HomePage from './pages/HomePage.jsx';
import CataloguePage from './pages/CataloguePage.jsx';
import ProductPage from './pages/ProductPage.jsx';
import FavoritesPage from './pages/FavoritesPage.jsx';
import CheckoutPage from './pages/CheckoutPage.jsx';
import AdminApp from './admin/AdminApp.jsx';
import { applyPageMeta } from './lib/shop.js';

function NotFoundPage() {
  useEffect(() => {
    applyPageMeta({
      title: 'Page introuvable | Univers Shoes',
      description: "La page demandée n'existe pas ou a été déplacée. Retrouvez le catalogue Univers Shoes.",
      url: window.location.origin + window.location.pathname,
      type: 'website'
    });
  }, []);

  return (
    <main className="max-w-2xl mx-auto px-4 sm:px-6 py-24 text-center">
      <div className="w-20 h-20 mx-auto rounded-full bg-amber-50 text-amber-500 flex items-center justify-center mb-6">
        <FiCompass size={34} />
      </div>
      <p className="text-amber-500 text-xs font-bold tracking-[0.25em] uppercase">Erreur 404</p>
      <h1 className="font-display text-3xl sm:text-4xl font-bold text-gray-900 mt-3">Cette page est introuvable</h1>
      <p className="text-gray-500 text-sm sm:text-base mt-3 leading-relaxed">
        Le lien est peut-être incomplet ou la page a été déplacée. Retrouvez toutes nos paires dans le catalogue.
      </p>
      <Link to="/" className="mt-7 inline-flex items-center justify-center gap-2 bg-black text-white px-6 py-3.5 rounded-full text-sm font-medium hover:bg-amber-500 hover:text-black transition-colors">
        <FiArrowLeft size={16} /> Retour à la boutique
      </Link>
    </main>
  );
}

function Storefront() {
  return (
    <Routes>
      <Route element={<SiteLayout />}>
        <Route index element={<HomePage mode="home" />} />
        <Route path="catalogue" element={<CataloguePage />} />
        <Route path="marques" element={<HomePage mode="brands" />} />
        <Route path="promotions" element={<HomePage mode="promotions" />} />
        <Route path="contact" element={<HomePage mode="contact" />} />
        <Route path="produit/:slug" element={<ProductPage />} />
        <Route path="favoris" element={<FavoritesPage />} />
        <Route path="checkout" element={<CheckoutPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}

export default function App() {
  const location = useLocation();
  const admin = location.pathname === '/admin' || location.pathname.startsWith('/admin/');

  if (admin) {
    let mode = 'dashboard';
    if (location.pathname === '/admin/login') mode = 'login';
    else if (location.pathname === '/admin/setup') mode = 'setup';
    return (
      <Routes>
        <Route path="/admin/login" element={<AdminApp mode="login" />} />
        <Route path="/admin/setup" element={<AdminApp mode="setup" />} />
        <Route path="/admin/*" element={<AdminApp mode="dashboard" />} />
      </Routes>
    );
  }

  return <Storefront />;
}
