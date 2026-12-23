import { db, transaction } from './config/database.js';
import { categories, products, settings } from './demo-data.js';

try {
  await transaction(async client => {
    for (const category of categories) {
      await client.query(`INSERT INTO categories(nom,slug,ordre,actif) VALUES($1,$2,$3,true)
        ON CONFLICT (slug) DO UPDATE SET nom=EXCLUDED.nom,ordre=EXCLUDED.ordre`,
        [category.nom, category.slug, category.ordre]);
    }

    for (const p of products) {
      await client.query(`
        INSERT INTO products(nom,slug,description,marque,prix,prix_promo,stock,categorie_id,images,tailles,couleurs,badge,en_vedette,actif,vues,created_at)
        VALUES ($1,$2,$3,$4,$5,$6,$7,(SELECT id FROM categories WHERE slug=$8),$9,$10,$11,$12,$13,true,$14,$15)
        ON CONFLICT (slug) DO NOTHING`,
        [p.nom,p.slug,p.description,p.marque,p.prix,p.prix_promo,p.stock,p.categorie_slug,p.images,p.tailles,p.couleurs,p.badge,p.en_vedette,p.vues,p.created_at]);
    }

    for (const [cle, valeur] of Object.entries(settings)) {
      await client.query(
        `INSERT INTO site_settings(cle,valeur) VALUES($1,$2) ON CONFLICT(cle) DO UPDATE SET valeur=EXCLUDED.valeur`,
        [cle, JSON.stringify(valeur)]
      );
    }
  });
  console.log('Catalogue de démonstration importé (' + products.length + ' produits, ' + categories.length + ' catégories).');
} finally {
  await db.end();
}
