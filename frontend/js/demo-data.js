export const categories = [
  ['richelieu', 'Richelieu'], ['derby', 'Derby'], ['mocassin', 'Mocassin'],
  ['sneaker', 'Sneaker'], ['boots', 'Boots']
].map(([slug, nom], ordre) => ({ id: slug, slug, nom, ordre, actif: true }));

export const settings = {
  nom_boutique: 'Univers Shoes',
  telephone_admin: '+221767486627',
  email_admin: 'ibrahima21102002@gmail.com',
  adresse: 'Marché de Colobane, Dakar, Sénégal',
  frais_livraison: 0,
  livraison_gratuite: 0,
  wave_active: true,
  orange_money_active: true,
  maintenance: false,
  promo_texte: 'PROMO DU MOIS : Jusqu\'à -20% sur une sélection de chaussures.',
  promo_code: 'UNIVERS20'
};

export const products = [
  {
    slug: 'oxford-classique-noir', nom: 'Oxford Classique Noir', categorie_slug: 'richelieu',
    description: 'Cuir véritable, semelle en caoutchouc, idéal pour les occasions formelles.',
    prix: 42000, prix_promo: 35000, stock: 12, badge: 'sale',
    image: 'oxford-classique-noir', couleur: 'Noir', tailles: ['40', '41', '42', '43', '44', '45']
  },
  {
    slug: 'derby-brun-caramel', nom: 'Derby Brun Caramel', categorie_slug: 'derby',
    description: 'Cuir pleine fleur brun, doublure en tissu respirant, confort premium.',
    prix: 38000, prix_promo: null, stock: 9, badge: 'new',
    image: 'derby-brun-caramel', couleur: 'Caramel', tailles: ['40', '41', '42', '43', '44']
  },
  {
    slug: 'mocassin-noir-premium', nom: 'Mocassin Noir Premium', categorie_slug: 'mocassin',
    description: 'Mocassin élégant en cuir lisse, parfait pour le bureau ou les sorties.',
    prix: 29000, prix_promo: null, stock: 8, badge: 'hot',
    image: 'mocassin-noir-premium', couleur: 'Noir', tailles: ['40', '41', '42', '43', '44', '45']
  },
  {
    slug: 'sneaker-cuir-blanc', nom: 'Sneaker Cuir Blanc', categorie_slug: 'sneaker',
    description: 'Sneaker tendance en cuir blanc, semelle épaisse, look urbain chic.',
    prix: 36000, prix_promo: 32000, stock: 17, badge: 'sale',
    image: 'sneaker-cuir-blanc', couleur: 'Blanc', tailles: ['41', '42', '43', '44', '45']
  },
  {
    slug: 'richelieu-marron-selle', nom: 'Richelieu Marron Selle', categorie_slug: 'richelieu',
    description: 'Cuir selle tanné végétal, finition à la main, pièce de collection.',
    prix: 45000, prix_promo: null, stock: 6, badge: 'exclu',
    image: 'richelieu-marron-selle', couleur: 'Marron', tailles: ['40', '41', '42', '43', '44']
  },
  {
    slug: 'boots-chelsea-noir', nom: 'Boots Chelsea Noir', categorie_slug: 'boots',
    description: 'Chelsea boots en cuir véritable, élastiques latéraux, semelle Goodyear.',
    prix: 42000, prix_promo: null, stock: 7, badge: 'new',
    image: 'boots-chelsea-noir', couleur: 'Noir', tailles: ['40', '41', '42', '43', '44', '45']
  },
  {
    slug: 'loafer-cognac', nom: 'Loafer Cognac', categorie_slug: 'mocassin',
    description: 'Penny loafer en cuir cognac, finition cousue Blake, ultra confortable.',
    prix: 38000, prix_promo: 33000, stock: 10, badge: 'sale',
    image: 'loafer-cognac', couleur: 'Cognac', tailles: ['40', '41', '42', '43', '44']
  },
  {
    slug: 'oxford-bicolore', nom: 'Oxford Bicolore', categorie_slug: 'richelieu',
    description: 'Oxford spectateur bicolore, cuir premium, idéal pour les événements.',
    prix: 48000, prix_promo: null, stock: 5, badge: 'exclu',
    image: 'oxford-bicolore', couleur: 'Bicolore', tailles: ['41', '42', '43', '44']
  }
].map((p, index) => ({
  ...p,
  id: p.slug,
  categorie_id: p.categorie_slug,
  marque: 'Univers Shoes',
  images: [`assets/${p.image}.jpg`],
  couleurs: [p.couleur],
  actif: true,
  en_vedette: true,
  vues: [84, 62, 45, 36, 28, 22, 18, 12][index],
  created_at: `2026-12-${String(8 - index).padStart(2, '0')}`
}));
