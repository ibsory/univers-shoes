export const categories = [
  ['richelieu', 'Richelieu', 1], ['derby', 'Derby', 2], ['mocassin', 'Mocassin', 3],
  ['baskets', 'Baskets', 4], ['sport', 'Sport', 5], ['ville', 'Ville', 6],
  ['boots', 'Boots', 7], ['sandales', 'Sandales', 8], ['chaussons', 'Chaussons', 9], ['autres', 'Autres', 10]
].map(([slug, nom, ordre]) => ({ id: slug, slug, nom, ordre, actif: true }));

export const settings = {
  nom_boutique: 'Univers Shoes',
  telephone_admin: '+221767486627',
  email_admin: 'ibrahima21102002@gmail.com',
  adresse: 'Marché de Colobane, Dakar, Sénégal',
  frais_livraison: 0,
  livraison_gratuite: 0,
  wave_active: true,
  orange_money_active: true,
  wave_lien: '',
  wave_marchand: '',
  orange_money_lien: '',
  orange_money_marchand: '',
  maintenance: false,
  promo_texte: "PROMO DU MOIS : Jusqu'à -20% sur une sélection de chaussures.",
  facebook_page_url: '',
  instagram_url: '',
  tiktok_url: '',
  portfolio_nom: 'Ibrahima',
  portfolio_url: 'https://ibsory.github.io/mon-portfolio/'
};

const base = [
  {
    slug: 'oxford-classique-noir', nom: 'Oxford Classique Noir', categorie_slug: 'richelieu',
    description: 'Cuir véritable, semelle en caoutchouc, idéal pour les occasions formelles.',
    prix: 42000, prix_promo: 35000, stock: 12, badge: 'sale', image: 'oxford-classique-noir',
    couleurs: ['Noir'], tailles: ['40', '41', '42', '43', '44', '45'], en_vedette: true, vues: 84, jour: 8
  },
  {
    slug: 'derby-brun-caramel', nom: 'Derby Brun Caramel', categorie_slug: 'derby',
    description: 'Cuir pleine fleur brun, doublure en tissu respirant, confort premium.',
    prix: 38000, prix_promo: null, stock: 9, badge: 'new', image: 'derby-brun-caramel',
    couleurs: ['Caramel'], tailles: ['40', '41', '42', '43', '44'], en_vedette: true, vues: 62, jour: 7
  },
  {
    slug: 'mocassin-noir-premium', nom: 'Mocassin Noir Premium', categorie_slug: 'mocassin',
    description: 'Mocassin élégant en cuir lisse, parfait pour le bureau ou les sorties.',
    prix: 29000, prix_promo: null, stock: 8, badge: 'hot', image: 'mocassin-noir-premium',
    couleurs: ['Noir'], tailles: ['40', '41', '42', '43', '44', '45'], en_vedette: true, vues: 45, jour: 6
  },
  {
    slug: 'sneaker-cuir-blanc', nom: 'Sneaker Cuir Blanc', categorie_slug: 'baskets',
    description: 'Sneaker tendance en cuir blanc, semelle épaisse, look urbain chic.',
    prix: 36000, prix_promo: 32000, stock: 17, badge: 'sale', image: 'sneaker-cuir-blanc',
    couleurs: ['Blanc'], tailles: ['41', '42', '43', '44', '45'], en_vedette: true, vues: 36, jour: 5
  },
  {
    slug: 'richelieu-marron-selle', nom: 'Richelieu Marron Selle', categorie_slug: 'richelieu',
    description: 'Cuir selle tanné végétal, finition à la main, pièce de collection.',
    prix: 45000, prix_promo: null, stock: 6, badge: 'exclu', image: 'richelieu-marron-selle',
    couleurs: ['Marron'], tailles: ['40', '41', '42', '43', '44'], en_vedette: true, vues: 28, jour: 4
  },
  {
    slug: 'boots-chelsea-noir', nom: 'Boots Chelsea Noir', categorie_slug: 'boots',
    description: 'Chelsea boots en cuir véritable, élastiques latéraux, semelle Goodyear.',
    prix: 42000, prix_promo: null, stock: 7, badge: 'new', image: 'boots-chelsea-noir',
    couleurs: ['Noir'], tailles: ['40', '41', '42', '43', '44', '45'], en_vedette: true, vues: 22, jour: 3
  },
  {
    slug: 'loafer-cognac', nom: 'Loafer Cognac', categorie_slug: 'mocassin',
    description: 'Penny loafer en cuir cognac, finition cousue Blake, ultra confortable.',
    prix: 38000, prix_promo: 33000, stock: 10, badge: 'sale', image: 'loafer-cognac',
    couleurs: ['Cognac'], tailles: ['40', '41', '42', '43', '44'], en_vedette: true, vues: 18, jour: 2
  },
  {
    slug: 'oxford-bicolore', nom: 'Oxford Bicolore', categorie_slug: 'richelieu',
    description: 'Oxford spectateur bicolore, cuir premium, idéal pour les événements.',
    prix: 48000, prix_promo: null, stock: 5, badge: 'exclu', image: 'oxford-bicolore',
    couleurs: ['Bicolore'], tailles: ['41', '42', '43', '44'], en_vedette: true, vues: 12, jour: 1
  },
  {
    slug: 'basket-urbaine-camel', nom: 'Basket Urbaine Camel', categorie_slug: 'baskets',
    description: 'Basket montante en toile et daim camel, semelle blanche épaisse, look streetwear polyvalent pour le sport loisir comme pour les sorties en ville.',
    prix: 34000, prix_promo: 29000, stock: 14, badge: 'sale', image: 'basket-urbaine-camel',
    couleurs: ['Camel', 'Marron', 'Blanc'], tailles: ['40', '41', '42', '43', '44', '45'], en_vedette: true, vues: 31, jour: 0
  },
  {
    slug: 'runner-rouge-flamme', nom: 'Runner Rouge Flamme', categorie_slug: 'sport',
    description: "Chaussure de running légère et respirante, tige tricotée rouge, semelle amortissante pour l'entraînement comme pour la ville.",
    prix: 39000, prix_promo: 34000, stock: 11, badge: 'new', image: 'runner-rouge-flamme',
    couleurs: ['Rouge', 'Blanc'], tailles: ['41', '42', '43', '44', '45'], en_vedette: true, vues: 27, jour: 0
  },
  {
    slug: 'basket-ville-bordeaux', nom: 'Basket Ville Bordeaux', categorie_slug: 'ville',
    description: 'Basket basse en toile bordeaux, bandes blanches et semelle vulcanisée, idéale pour un look décontracté en ville.',
    prix: 32000, prix_promo: null, stock: 9, badge: 'hot', image: 'basket-ville-bordeaux',
    couleurs: ['Bordeaux', 'Blanc'], tailles: ['40', '41', '42', '43', '44'], en_vedette: false, vues: 19, jour: 0
  },
  {
    slug: 'sandale-confort-grise', nom: 'Sandale Confort Grise', categorie_slug: 'sandales',
    description: 'Sandale à deux brides réglables, semelle liège profilée et assise confortable pour les journées ensoleillées.',
    prix: 24000, prix_promo: null, stock: 10, badge: 'new', image: 'sandale-confort-grise',
    couleurs: ['Gris'], tailles: ['40', '41', '42', '43', '44', '45'], en_vedette: false, vues: 15, jour: 0
  },
  {
    slug: 'basket-montante-pastel', nom: 'Basket Montante Pastel', categorie_slug: 'baskets',
    description: 'Basket montante aux coloris pastel en daim et toile, tige haute et semelle gomme pour un style affirmé au quotidien.',
    prix: 37000, prix_promo: null, stock: 7, badge: 'exclu', image: 'basket-montante-pastel',
    couleurs: ['Pastel', 'Multicolore'], tailles: ['40', '41', '42', '43', '44', '45'], en_vedette: false, vues: 11, jour: 0
  }
];

export const products = base.map(p => ({
  ...p,
  id: p.slug,
  categorie_id: p.categorie_slug,
  marque: 'Univers Shoes',
  images: [`assets/${p.image}.jpg`],
  actif: true,
  created_at: `2026-12-${String(Math.max(1, p.jour)).padStart(2, '0')}`
}));
