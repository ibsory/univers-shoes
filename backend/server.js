import 'dotenv/config';
import express from 'express';
import morgan from 'morgan';
import { existsSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { db } from './config/database.js';
import { headers, crossOrigin, limiter } from './middleware/security.js';
import { errorHandler, ok } from './http.js';
import authRoutes from './routes/auth.js';
import { productRouter, categoryRouter, settingsRouter } from './routes/catalog.js';
import { orderRouter, abandonedRouter } from './routes/orders.js';
import { promoRouter } from './routes/promos.js';
import admin from './routes/admin.js';
import { uploadRouter, uploadGet } from './routes/uploads.js';
import { boostRouter, trackBoost } from './routes/boosts.js';

for (const name of ['JWT_SECRET','DATABASE_URL']) {
  if (!(process.env[name]?.length >= (name === 'JWT_SECRET' ? 32 : 1))) throw new Error('Variable requise : ' + name);
}
if (process.env.NODE_ENV === 'production' && !/^(require|verify-ca|verify-full)$/i.test(new URL(process.env.DATABASE_URL).searchParams.get('sslmode') ?? '')) {
  throw new Error('DATABASE_URL doit demander une connexion TLS en production.');
}

export const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);
const proxyHops = Number(process.env.TRUST_PROXY_HOPS ?? 0);
if (Number.isInteger(proxyHops) && proxyHops > 0) app.set('trust proxy', proxyHops);
app.use(headers);
if (process.env.NODE_ENV !== 'production') app.use(morgan('dev'));

// Photos envoyées par le vendeur : GET public sans limiteur, envoi JSON limité à 9 Mo.
app.get('/api/uploads/:id', uploadGet);
app.use('/api/uploads', crossOrigin, limiter(15 * 60_000, 80), express.json({ limit: '9mb' }), uploadRouter);

app.use('/api', crossOrigin, limiter(15 * 60_000, 400), express.json({ limit: '128kb' }), (_req,res,next) => {
  res.set('Cache-Control','no-store');
  next();
});
app.get('/api', (_req,res) => ok(res, { service: 'Univers Shoes' }));
app.get('/api/health', async (_req,res) => {
  await db.query('SELECT 1');
  ok(res, { database: 'ok' });
});
app.use('/api/auth',authRoutes);
app.use('/api/products',productRouter);
app.use('/api/categories',categoryRouter);
app.use('/api/orders',orderRouter);
app.use('/api/settings',settingsRouter);
app.use('/api/promo-codes', promoRouter);
app.use('/api/admin',admin);
app.use('/api/abandoned-carts',abandonedRouter);
app.use('/api/boosts',boostRouter);
app.use('/api', (_req,res) => res.status(404).json({ success: false, message: 'Route introuvable.' }));

/* ------------------------------------------------------------------ vitrine React */
const dist = fileURLToPath(new URL('../frontend/dist/', import.meta.url));
const indexFile = path.join(dist, 'index.html');
const defaultDescription = "Univers Shoes, boutique de chaussures à Colobane, Dakar. Sport, ville, baskets, mocassins, derbies, boots, sandales et chaussons. Livraison gratuite sur tout Dakar, paiement à la livraison.";
const originOf = req => (process.env.PUBLIC_URL || `${req.protocol}://${req.get('host')}`).replace(/\/+$/, '');
const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, char =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
const absolute = (origin, value) => {
  if (!value) return origin + '/assets/hero-univers-shoes.jpg';
  if (/^https?:\/\//i.test(value)) return value;
  return origin + (value.startsWith('/') ? value : '/' + value);
};
const money = value => new Intl.NumberFormat('fr-SN').format(Number(value)) + ' F CFA';

function seoBlock(seo) {
  const tags = [
    `<title>${escapeHtml(seo.title)}</title>`,
    `<meta name="description" content="${escapeHtml(seo.description)}">`,
    `<meta name="robots" content="${escapeHtml(seo.robots || 'index, follow')}">`,
    `<link rel="canonical" href="${escapeHtml(seo.url)}">`,
    `<meta property="og:type" content="${escapeHtml(seo.type || 'website')}">`,
    `<meta property="og:site_name" content="Univers Shoes">`,
    `<meta property="og:locale" content="fr_SN">`,
    `<meta property="og:title" content="${escapeHtml(seo.title)}">`,
    `<meta property="og:description" content="${escapeHtml(seo.description)}">`,
    `<meta property="og:url" content="${escapeHtml(seo.url)}">`,
    `<meta property="og:image" content="${escapeHtml(seo.image)}">`,
    `<meta property="og:image:alt" content="${escapeHtml(seo.imageAlt || seo.title)}">`,
    `<meta name="twitter:card" content="summary_large_image">`,
    `<meta name="twitter:title" content="${escapeHtml(seo.title)}">`,
    `<meta name="twitter:description" content="${escapeHtml(seo.description)}">`,
    `<meta name="twitter:image" content="${escapeHtml(seo.image)}">`
  ];
  if (seo.type === 'product') {
    tags.push(`<meta property="product:price:amount" content="${escapeHtml(seo.price)}">`);
    tags.push(`<meta property="product:price:currency" content="${escapeHtml(seo.priceCurrency || 'XOF')}">`);
  }
  return '<!-- SEO:START -->\n    ' + tags.join('\n    ') + '\n    <!-- SEO:END -->';
}

let cachedTemplate = '';
let cachedTemplateTime = 0;
function template() {
  if (!existsSync(indexFile)) return '';
  const time = statSync(indexFile).mtimeMs;
  if (!cachedTemplate || time !== cachedTemplateTime) {
    cachedTemplate = readFileSync(indexFile, 'utf8');
    cachedTemplateTime = time;
  }
  return cachedTemplate;
}

function sendApp(req, res, seo = {}, status = 200) {
  const html = template();
  if (!html) return res.status(503).type('text').send("La vitrine n'est pas encore construite. Lancez npm install puis npm run build dans le dossier frontend.");
  const origin = originOf(req);
  const url = origin + req.path;
  const full = {
    title: 'Univers Shoes | Chaussures pour tous les styles à Dakar, livraison gratuite',
    description: defaultDescription,
    url, image: absolute(origin, '/assets/hero-univers-shoes.jpg'), type: 'website', ...seo
  };
  const block = seoBlock(full);
  const next = /<!-- SEO:START -->[\s\S]*?<!-- SEO:END -->/.test(html)
    ? html.replace(/<!-- SEO:START -->[\s\S]*?<!-- SEO:END -->/, () => block)
    : html.replace('</head>', () => block + '\n</head>');
  res.status(status).set('Content-Type', 'text/html; charset=utf-8').send(next);
}

const pageSeo = (title, description = defaultDescription, robots = 'index, follow') => ({ title, description, robots });

app.get('/sitemap.xml', async (req, res, next) => {
  try {
    const origin = originOf(req);
    const { rows } = await db.query('SELECT slug FROM products WHERE actif ORDER BY created_at DESC');
    const paths = ['/', '/catalogue', '/marques', '/promotions', '/contact', ...rows.map(row => '/produit/' + encodeURIComponent(row.slug))];
    const urls = paths.map(route => `  <url><loc>${escapeHtml(origin + route)}</loc></url>`).join('\n');
    res.type('application/xml').send(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`);
  } catch (error) { next(error); }
});

app.get('/b/:id', trackBoost);

app.get('/produit/:slug', async (req, res, next) => {
  try {
    const slug = String(req.params.slug).slice(0, 200);
    const { rows: [product] } = await db.query(`SELECT p.nom,p.slug,p.description,p.prix,p.prix_promo,p.images,p.marque,p.stock,c.nom AS categorie_nom
      FROM products p LEFT JOIN categories c ON c.id=p.categorie_id
      WHERE p.slug=$1 AND p.actif AND (p.categorie_id IS NULL OR c.actif)`, [slug]);
    if (!product) {
      return sendApp(req, res, {
        title: 'Chaussure introuvable | Univers Shoes',
        description: "Cette chaussure n'est plus disponible. Découvrez les autres modèles du catalogue Univers Shoes.",
        robots: 'noindex, follow'
      }, 404);
    }
    const price = Number(product.prix_promo || product.prix);
    const origin = originOf(req);
    sendApp(req, res, {
      title: `${product.nom} | ${money(price)} | Univers Shoes`,
      description: `${product.description || product.nom} Livraison gratuite sur tout Dakar, paiement à la livraison, Wave ou Orange Money.`.replace(/\s+/g, ' ').slice(0, 300),
      url: origin + '/produit/' + product.slug,
      image: absolute(origin, product.images?.[0]),
      imageAlt: product.nom,
      type: 'product', price, priceCurrency: 'XOF'
    });
  } catch (error) { next(error); }
});

app.get('/', (req, res) => sendApp(req, res, pageSeo('Univers Shoes | Chaussures pour tous les styles à Dakar, livraison gratuite')));
app.get('/catalogue', (req, res) => sendApp(req, res, pageSeo('Catalogue | Univers Shoes', 'Tout le catalogue Univers Shoes : chaussures homme, recherche par catégorie, marque et prix. Livraison gratuite sur tout Dakar.')));
app.get('/marques', (req, res) => sendApp(req, res, pageSeo('Nos marques | Univers Shoes')));
app.get('/promotions', (req, res) => sendApp(req, res, pageSeo('Promotions | Univers Shoes')));
app.get('/contact', (req, res) => sendApp(req, res, pageSeo('Contact | Univers Shoes')));
app.get('/favoris', (req, res) => sendApp(req, res, pageSeo('Mes favoris | Univers Shoes', defaultDescription, 'noindex, follow')));
app.get('/checkout', (req, res) => sendApp(req, res, pageSeo('Finaliser ma commande | Univers Shoes', 'Finalisez votre commande Univers Shoes : livraison gratuite sur tout Dakar, paiement à la livraison, Wave ou Orange Money.', 'noindex, follow')));
for (const route of ['/admin', '/admin/login', '/admin/setup']) {
  app.get(route, (req, res) => sendApp(req, res, pageSeo('Espace vendeur | Univers Shoes', 'Espace de gestion Univers Shoes.', 'noindex, nofollow')));
}
app.get('/pages/admin/login.html', (_req, res) => res.redirect(301, '/admin/login'));
app.get('/pages/admin/setup.html', (_req, res) => res.redirect(301, '/admin/setup'));
app.get('/pages/admin/dashboard.html', (_req, res) => res.redirect(301, '/admin'));
app.get('/favicon.ico', (_req, res) => res.redirect(301, '/assets/favicon.svg'));

app.use(express.static(dist, {
  dotfiles: 'deny', index: false,
  setHeaders(res, filePath) {
    if (filePath.includes(`${path.sep}assets${path.sep}`) && /-[A-Za-z0-9_-]{8,}\.(?:js|css)$/.test(filePath)) {
      res.set('Cache-Control', 'public, max-age=31536000, immutable');
    }
  }
}));

app.use((req, res, next) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') return next();
  if (req.path.startsWith('/api') || path.extname(req.path)) return next();
  sendApp(req, res, pageSeo('Page introuvable | Univers Shoes', defaultDescription, 'noindex, follow'), 404);
});
app.use(errorHandler);

// Le schéma est idempotent : on l'applique au démarrage pour que les tables,
// colonnes et réglages manquants soient créés automatiquement après un déploiement.
async function autoMigrate() {
  if (/^(0|false|no|off)$/i.test(process.env.AUTO_MIGRATE ?? '')) return;
  let client;
  try {
    client = await db.connect();
    await client.query(readFileSync(fileURLToPath(new URL('../database/schema.sql', import.meta.url)), 'utf8'));
    console.log('Base de données à jour.');
  } catch (error) {
    if (client) await client.query('ROLLBACK').catch(() => {});
    console.error('Schéma non appliqué automatiquement :', error.message);
  } finally {
    client?.release();
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  await autoMigrate();
  const port = Number(process.env.PORT || 5000);
  const server = app.listen(port,'0.0.0.0',() => console.log('Univers Shoes écoute sur le port ' + port));
  for (const signal of ['SIGTERM','SIGINT']) {
    process.once(signal, () => server.close(async () => { await db.end(); }));
  }
}
