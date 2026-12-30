BEGIN;
CREATE TABLE IF NOT EXISTS admins (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  nom varchar(100) NOT NULL, email varchar(150) UNIQUE NOT NULL, password_hash varchar(255) NOT NULL,
  role varchar(50) NOT NULL DEFAULT 'admin' CHECK (role IN ('admin','super_admin')),
  actif boolean NOT NULL DEFAULT true, derniere_connexion timestamptz,
  token_version integer NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), nom varchar(100) NOT NULL,
  slug varchar(100) UNIQUE NOT NULL, ordre integer NOT NULL DEFAULT 0, actif boolean NOT NULL DEFAULT true
);
CREATE TABLE IF NOT EXISTS products (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), nom varchar(200) NOT NULL, slug varchar(200) UNIQUE NOT NULL,
  description text NOT NULL DEFAULT '', marque varchar(100) NOT NULL,
  prix numeric(10,2) NOT NULL CHECK (prix > 0), prix_promo numeric(10,2) CHECK (prix_promo > 0 AND prix_promo < prix),
  stock integer NOT NULL DEFAULT 0 CHECK (stock >= 0), categorie_id uuid REFERENCES categories(id),
  images text[] NOT NULL DEFAULT '{}', tailles text[] NOT NULL DEFAULT '{}', couleurs text[] NOT NULL DEFAULT '{}',
  badge varchar(50) CHECK (badge IN ('new','sale','hot','exclu')), actif boolean NOT NULL DEFAULT true,
  en_vedette boolean NOT NULL DEFAULT false, vues integer NOT NULL DEFAULT 0, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE SEQUENCE IF NOT EXISTS order_references;
CREATE TABLE IF NOT EXISTS promo_codes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code varchar(30) UNIQUE NOT NULL,
  description varchar(150) NOT NULL DEFAULT '',
  type varchar(10) NOT NULL CHECK (type IN ('percent','fixed')),
  valeur numeric(10,2) NOT NULL CHECK (valeur > 0),
  minimum numeric(12,2) NOT NULL DEFAULT 0 CHECK (minimum >= 0),
  actif boolean NOT NULL DEFAULT true,
  expire_le timestamptz,
  utilisation_max integer CHECK (utilisation_max IS NULL OR utilisation_max > 0),
  utilisations integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), request_id uuid NOT NULL UNIQUE, reference varchar(50) UNIQUE NOT NULL,
  client_prenom varchar(100) NOT NULL, client_nom varchar(100) NOT NULL, client_telephone varchar(30) NOT NULL,
  client_email varchar(150), adresse text NOT NULL, quartier varchar(100), ville varchar(100) NOT NULL DEFAULT 'Dakar',
  note_livraison text, sous_total numeric(12,2) NOT NULL, frais_livraison numeric(10,2) NOT NULL, total numeric(12,2) NOT NULL,
  mode_paiement varchar(50) NOT NULL CHECK (mode_paiement IN ('livraison','wave','orange_money')),
  paiement_statut varchar(50) NOT NULL DEFAULT 'en_attente' CHECK (paiement_statut IN ('en_attente','paye')),
  statut varchar(50) NOT NULL DEFAULT 'nouveau' CHECK (statut IN ('nouveau','confirme','en_preparation','en_route','livre','annule')),
  relance_envoyee boolean NOT NULL DEFAULT false, created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE orders ADD COLUMN IF NOT EXISTS code_promo varchar(30);
ALTER TABLE orders ADD COLUMN IF NOT EXISTS remise numeric(12,2) NOT NULL DEFAULT 0;
CREATE TABLE IF NOT EXISTS order_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), order_id uuid NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  product_id uuid REFERENCES products(id) ON DELETE SET NULL, product_nom varchar(200) NOT NULL,
  product_prix numeric(10,2) NOT NULL, taille varchar(20) NOT NULL, couleur varchar(50),
  quantite integer NOT NULL CHECK (quantite > 0), sous_total numeric(12,2) NOT NULL
);
CREATE TABLE IF NOT EXISTS abandoned_carts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), request_id uuid NOT NULL UNIQUE, telephone varchar(30) NOT NULL,
  prenom varchar(100), items jsonb NOT NULL, total_estime numeric(12,2) NOT NULL, relance_count integer NOT NULL DEFAULT 0,
  consentement boolean NOT NULL DEFAULT false, converti boolean NOT NULL DEFAULT false,
  updated_at timestamptz NOT NULL DEFAULT now(), relance_verrou_jusqua timestamptz
);
CREATE TABLE IF NOT EXISTS site_settings (cle varchar(100) PRIMARY KEY, valeur jsonb NOT NULL);
CREATE TABLE IF NOT EXISTS activity_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), admin_id uuid REFERENCES admins(id),
  action varchar(100) NOT NULL, entite varchar(150), ip varchar(100), created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS uploads (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), mime varchar(40) NOT NULL,
  donnee bytea NOT NULL, taille integer NOT NULL, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS boosts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), product_id uuid NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  budget integer NOT NULL DEFAULT 5000 CHECK (budget >= 0), jours integer NOT NULL DEFAULT 3 CHECK (jours >= 1 AND jours <= 30),
  canal varchar(20) NOT NULL DEFAULT 'facebook' CHECK (canal IN ('facebook','instagram','both')),
  legende text NOT NULL DEFAULT '', statut varchar(20) NOT NULL DEFAULT 'prepare' CHECK (statut IN ('prepare','publie')),
  external_id varchar(250), clics integer NOT NULL DEFAULT 0, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_boosts_product ON boosts(product_id);
CREATE INDEX IF NOT EXISTS idx_boosts_created ON boosts(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_products_categorie ON products(categorie_id);
CREATE INDEX IF NOT EXISTS idx_products_actif ON products(actif);
CREATE INDEX IF NOT EXISTS idx_orders_statut ON orders(statut);
CREATE INDEX IF NOT EXISTS idx_orders_telephone ON orders(client_telephone);
CREATE INDEX IF NOT EXISTS idx_orders_reference ON orders(reference);
CREATE INDEX IF NOT EXISTS idx_order_items_order ON order_items(order_id);
CREATE INDEX IF NOT EXISTS idx_abandoned_ready ON abandoned_carts(updated_at) WHERE consentement AND NOT converti AND relance_count = 0;

UPDATE categories SET nom='Baskets',slug='baskets',ordre=4
  WHERE slug='sneaker' AND NOT EXISTS (SELECT 1 FROM categories WHERE slug='baskets');
INSERT INTO categories (nom,slug,ordre) VALUES
  ('Richelieu','richelieu',1),('Derby','derby',2),('Mocassin','mocassin',3),('Baskets','baskets',4),
  ('Sport','sport',5),('Ville','ville',6),('Boots','boots',7),('Sandales','sandales',8),
  ('Chaussons','chaussons',9),('Autres','autres',10)
ON CONFLICT (slug) DO UPDATE SET ordre=EXCLUDED.ordre;
INSERT INTO site_settings (cle,valeur) VALUES
  ('nom_boutique','"Univers Shoes"'),('telephone_admin','""'),('email_admin','""'),
  ('adresse','"Marché de Colobane, Dakar, Sénégal"'),('frais_livraison','0'),
  ('livraison_gratuite','0'),('wave_active','true'),('orange_money_active','true'),
  ('wave_lien','""'),('wave_marchand','""'),('orange_money_lien','""'),('orange_money_marchand','""'),
  ('maintenance','false'),('promo_texte','""'),
  ('facebook_page_url','""'),('instagram_url','""'),('tiktok_url','""'),
  ('portfolio_nom','"Ibrahima"'),('portfolio_url','"https://ibsory.github.io/mon-portfolio/"')
ON CONFLICT (cle) DO NOTHING;
UPDATE site_settings SET valeur='"Ibrahima"'::jsonb
  WHERE cle='portfolio_nom' AND valeur='"Ibrahima Sory Diallo"'::jsonb
  AND NOT EXISTS (SELECT 1 FROM site_settings WHERE cle='portfolio_nom_short_migration');
INSERT INTO site_settings (cle,valeur) VALUES ('portfolio_nom_short_migration','true')
ON CONFLICT (cle) DO NOTHING;
INSERT INTO promo_codes (code,description,type,valeur,minimum) VALUES
  ('UNIVERS20','20% de remise sur votre commande','percent',20,0)
ON CONFLICT (code) DO NOTHING;
COMMIT;
