import { Link } from 'react-router-dom';

const pageHeaders = {
  catalogue: {
    eyebrow: 'Catalogue',
    title: 'Toutes les chaussures',
    text: 'Recherchez une paire, filtrez par catégorie ou par marque et trouvez votre pointure en quelques clics.'
  },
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

export default function PageBanner({ mode }) {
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
