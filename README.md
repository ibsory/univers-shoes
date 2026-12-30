# Univers Shoes

Boutique de chaussures homme au marché de Colobane, Dakar. Le projet réunit une vitrine React (Vite), un espace vendeur React, une API Node.js/Express et une base PostgreSQL. La vitrine présente le catalogue, les fiches produit détaillées, les favoris et les coups de coeur. L'espace vendeur gère les produits, les photos multiples, les coloris et pointures, les commandes, les catégories, les codes promo, les clients, les paramètres, le journal d'activité et le partage suivi sur Facebook. Les nouvelles commandes déclenchent un bandeau, un son et une notification dans le navigateur, et peuvent aussi être envoyées par e-mail (Resend) et par Telegram.

## Lancer sur son ordinateur

Prérequis : Node.js 20 ou supérieur et PostgreSQL 15 ou supérieur.

1. Dans le dossier du projet, crée une base PostgreSQL dédiée. Pour démarrer PostgreSQL avec Docker Compose, définis un mot de passe local dans le terminal, puis lance le service.

   ```bash
   export POSTGRES_PASSWORD='un-mot-de-passe-local-a-remplacer'
   docker compose up -d postgres
   ```

2. Configure et démarre le serveur depuis le dossier backend.

   ```bash
   cd backend
   npm ci
   cp .env.example .env
   node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
   ```

   Renseigne la valeur générée dans `JWT_SECRET`. Exécute la dernière commande une deuxième fois pour générer une valeur indépendante à placer dans `SETUP_KEY`. Dans `DATABASE_URL`, indique la connexion à ta base avec son vrai mot de passe. Encode les caractères spéciaux du mot de passe si nécessaire.

   ```bash
   npm run db:init
   npm run db:demo    # Facultatif, pour importer les 13 produits de démonstration
   npm start
   ```

3. Construis la vitrine React et l'espace vendeur. Depuis un autre terminal, à la racine du projet :

   ```bash
   cd frontend
   npm ci
   npm run build
   ```

   Le serveur Express sert automatiquement le dossier `frontend/dist`, les visuels locaux et les routes de l'application. Sans build, la vitrine répond par un message invitant à lancer `npm run build` dans `frontend`. Pour développer avec rechargement immédiat, lance `npm run dev` dans `frontend` : Vite écoute sur le port 5173 et redirige `/api` vers le serveur Express du port 5000.

4. Ouvre <http://localhost:5000> pour la boutique et <http://localhost:5000/admin/setup> pour créer le compte vendeur. La page de création demande la clé d'installation et se ferme dès que le premier compte existe. La connexion se fait ensuite sur <http://localhost:5000/admin/login>.

   Les adresses de la vitrine sont `/` (catalogue), `/produit/:slug` (fiche produit), `/favoris`, `/checkout`, `/marques`, `/promotions` et `/contact`. L'espace vendeur est servi sur `/admin`. Les anciennes adresses `/pages/admin/*.html` redirigent vers les nouvelles routes.

## Mettre en ligne

### Tout héberger sur Railway

1. Crée une base sur Neon ; le schéma `database/schema.sql` est appliqué automatiquement au démarrage du serveur (ou exécute-le dans l'éditeur SQL de Neon).
2. Relie le dépôt du projet à Railway. `railway.toml` installe le backend et le frontend, construit la vitrine React puis démarre `backend/server.js`, qui sert le site et l'API sur le même domaine.
3. Configure `DATABASE_URL` avec TLS, `JWT_SECRET`, `SETUP_KEY`, `NODE_ENV=production`, `FRONTEND_URL` avec le domaine final et, selon la topologie, `TRUST_PROXY_HOPS` avec le nombre de proxies de confiance. Ajoute `PUBLIC_URL` avec le domaine public final pour les liens de partage, le sitemap et les balises Open Graph. Vérifie `/api/health` sur le domaine du serveur.
4. Crée le compte vendeur via `/admin/setup`, puis retire `SETUP_KEY` du déploiement. Dans **Paramètres**, renseigne le vrai numéro WhatsApp, l'adresse e-mail du vendeur, l'adresse de la boutique, les frais de livraison (0 pour une livraison gratuite), les modes de paiement, l'annonce promotionnelle, les réseaux sociaux et la signature du site. Dans **Produits**, publie les vraies références avec leurs photos, pointures, coloris, prix et stocks.

### Vitrine sur Netlify et API sur Railway

`netlify.toml` construit `frontend` et publie `frontend/dist`. Le fichier `frontend/public/_redirects` est copié dans le build et renvoie toutes les routes vers `index.html`. Définis la variable `VITE_API_URL` sur Netlify avec l'adresse HTTPS de l'API Railway suivie de `/api`, par exemple `https://ton-api.up.railway.app/api`. Côté API, ajoute l'origine Netlify dans `FRONTEND_URL`.

Dans ce mode séparé, Express sert aussi le site complet sur son propre domaine : les liens suivis `/b/:id`, le sitemap et les aperçus de partage privilégiés par les robots utilisent `PUBLIC_URL` et le domaine Express. Les images envoyées par le vendeur restent stockées dans PostgreSQL et sont servies par l'API.

### Vitrine sur Vercel et API sur Render

- **API et base** : sur Render, crée un service Web depuis le dépôt (build `npm ci --prefix backend && npm ci --prefix frontend && npm run build --prefix frontend`, démarrage `node backend/server.js`, santé `/api/health`) et une base PostgreSQL dans la même région. Renseigne `DATABASE_URL` avec l'URL interne de la base, `JWT_SECRET`, `SETUP_KEY`, `NODE_ENV=production`, `PUBLIC_URL` avec l'adresse Render et `FRONTEND_URL` avec les origines Vercel et Render séparées par une virgule. Au démarrage, le serveur applique automatiquement `database/schema.sql` (idempotent) : les tables, colonnes et réglages manquants sont créés, y compris le code `UNIVERS20`. Pour désactiver cette migration automatique, mets `AUTO_MIGRATE=0` ; pour l'appliquer à la main, exécute `npm run db:init` depuis `backend/`. Le service Render sert aussi le site complet, ce qui donne un site de secours si Vercel est indisponible.
- **Vitrine** : sur Vercel, importe le dépôt avec `frontend` comme répertoire racine (framework Vite, build `npm run build`, sortie `dist`). Définis `VITE_API_URL=https://ton-service.onrender.com/api`, puis redéploie après tout changement de cette variable, car Vite l'intègre au build. Le fichier `frontend/vercel.json` renvoie les routes de l'application (`/admin`, `/produit/:slug`, `/marques`, `/promotions`, `/contact`, `/favoris`, `/checkout`) vers `index.html`, et relaie `/sitemap.xml` et `/b/:id` vers l'API. Si le domaine de l'API change, mets à jour ces deux destinations dans `frontend/vercel.json`.
- **Alertes vendeur** : ajoute `RESEND_API_KEY` (compte Resend créé avec l'adresse e-mail du vendeur, ou domaine vérifié avec `RESEND_FROM`) et `TELEGRAM_BOT_TOKEN` + `TELEGRAM_CHAT_ID` (bot créé avec @BotFather, puis un message envoyé au bot) dans les variables d'environnement du service API. Aucune clé n'est nécessaire pour le bandeau, le son et les notifications du navigateur. Le bouton **Tester les alertes** dans **Paramètres** vérifie les canaux configurés.

### Changer d'hébergeur plus tard

Toute l'application reste portable : Express sert la vitrine compilée et l'API sur un seul domaine, la base est décrite par `database/schema.sql` et toutes les adresses passent par des variables d'environnement. Pour migrer, exporte la base PostgreSQL (`pg_dump`), recrée-la chez le nouvel hébergeur, importe le dump, renseigne les mêmes variables (`DATABASE_URL`, `JWT_SECRET`, `FRONTEND_URL`, `PUBLIC_URL`, `RESEND_API_KEY`, `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID`), puis pointe le domaine vers le nouveau service. Si la vitrine reste séparée, change seulement `VITE_API_URL` et les deux destinations de `frontend/vercel.json`. Les fichiers `netlify.toml`, `frontend/vercel.json`, `railway.toml`, `compose.yaml` et `frontend/public/_redirects` cohabitent sans gêner les autres hébergeurs.

## Fonctionnalités de la vitrine

- La vitrine propose un accueil dédié (hero centré avec image visible et animation d'entrée, avantages, section **Nos coups de coeur**) et des pages distinctes pour le catalogue complet (`/catalogue`), les marques, les promotions et le contact, avec une transition à chaque changement de page, un retour automatique en haut et un bouton flottant pour remonter en un clic.
- Le thème Arena est conservé : noir, blanc et ambre, cartes arrondies, boutons en pilule et icônes React (`react-icons`). La police Poppins est chargée depuis Google Fonts. Les textes visibles n'utilisent pas de tirets longs. Tous les visuels sont locaux et aucune statistique n'est inventée.
- Le catalogue de démonstration comprend 13 produits répartis dans 10 catégories : Richelieu, Derby, Mocassin, Baskets, Sport, Ville, Boots, Sandales, Chaussons et Autres. La page `/catalogue` réunit tous les produits avec la recherche, les filtres par catégorie et par marque, le tri par prix ou nouveautés, le compteur de résultats et la réinitialisation des filtres. Les filtres sont aussi conservés dans l'adresse (`/catalogue?categorie=...&marque=...&tri=...`) pour partager un lien.
- Chaque chaussure ouvre sa fiche complète sur `/produit/:slug` : galerie de photos avec miniatures, flèches et compteur, choix de la couleur et de la pointure, prix et promotion, stock, produits associés, favoris, partage Facebook et WhatsApp, copie du lien et commande directe sur WhatsApp.
- Le serveur Express injecte sur chaque fiche les balises SEO, Open Graph, Twitter et prix produit. Le fichier `/sitemap.xml` liste les pages publiques et les fiches actives.
- Un client peut ajouter des chaussures à ses favoris, conservés dans le navigateur (`univers-shoes.favorites.v1`), puis les retrouver sur `/favoris`. Les produits marqués **Coup de coeur** (`en_vedette`) alimentent la section **Nos coups de coeur** de l'accueil (4 produits maximum) avec un bouton vers `/catalogue` et affichent un badge dédié.
- La livraison est gratuite par défaut sur tout Dakar et les textes suivent les réglages enregistrés dans **Paramètres**.
- Un client peut cocher l'option **Me prévenir sur WhatsApp** avant de valider pour être relancé s'il quitte la commande sans l'envoyer.
- Le pied de page affiche la signature **Fait par Ibrahima** avec un lien vers le portfolio, modifiables dans **Paramètres** (valeur par défaut : Ibrahima et <https://ibsory.github.io/mon-portfolio/>).

## Commandes et paiement

- Le serveur valide stock, pointure et couleur, recalcule les prix et réserve le stock dans une transaction PostgreSQL. Une requête renvoyée avec le même identifiant n'est enregistrée qu'une seule fois. Une annulation depuis le tableau de bord restitue le stock une seule fois. Les prix et noms d'origine restent dans l'historique.
- Le client choisit son mode de paiement : **paiement à la livraison en espèces** par défaut, **Wave** et **Orange Money** si ces options sont activées dans **Paramètres**. Avant l'envoi, une fenêtre récapitule les articles, le client, l'adresse, le mode de paiement et le total ; la commande n'est transmise qu'après confirmation explicite.
- À la confirmation, le client voit sa référence et peut ouvrir le message WhatsApp prérempli vers le numéro du vendeur, puis l'envoyer lui-même. Si l'API est inaccessible et que le numéro a été chargé, une demande WhatsApp reste possible. Le vendeur doit vérifier cette demande avant de la traiter.
- Le vendeur est prévenu directement de chaque nouvelle commande : l'espace vendeur vérifie l'API toutes les 5 secondes, affiche un grand bandeau **Nouvelle commande** avec le nom du client et le montant, émet un son et met à jour le badge des commandes à traiter. Le bandeau reste visible jusqu'à ce que le vendeur ouvre la commande ou choisisse **Plus tard**. Le son peut être coupé ou réactivé depuis la barre du haut. Le bouton **Activer les alertes** demande l'autorisation des notifications du navigateur ; sans cette autorisation, le bandeau et le son restent actifs.
- En complément, si `RESEND_API_KEY` est renseigné, un e-mail récapitulatif part vers l'adresse `email_admin` du vendeur ; si `TELEGRAM_BOT_TOKEN` et `TELEGRAM_CHAT_ID` sont renseignés, un message Telegram instantané part vers le chat configuré. Ces envois se font après l'enregistrement de la commande : une panne d'e-mail ou de Telegram ne bloque jamais une commande. Le bouton **Tester les alertes** dans **Paramètres** permet de vérifier chaque canal.
- Si `WHATSAPP_API_URL` (endpoint messages de WhatsApp Cloud API) et `WHATSAPP_API_TOKEN` sont renseignés dans `backend/.env`, le serveur envoie aussi un message texte WhatsApp au numéro du vendeur ; le destinataire doit avoir une conversation ouverte depuis moins de 24 heures pour recevoir un message libre. Ce canal reste facultatif.
- Wave et Orange Money se règlent directement sur le code marchand du vendeur. Dans **Paramètres**, le vendeur renseigne pour chaque moyen un lien de paiement (fourni par Wave Business ou Orange Money Marchand) et un code marchand. Si un lien est présent, le client voit un bouton **Payer maintenant** qui ouvre le lien dans un nouvel onglet après l'enregistrement de la commande. Sinon, le code marchand (ou à défaut le numéro du vendeur) s'affiche avec un bouton **Copier le code**. Aucune capture d'écran ni envoi WhatsApp n'est demandé pour ces paiements. Le vendeur marque ensuite la commande payée dans le tableau de bord.
- **Codes promo** : le client saisit un code à l'étape de la commande (champ **Code promo** du récapitulatif), ou clique sur un code actif proposé. Le serveur valide le code, le minimum d'achat, la date d'expiration et la limite d'utilisation, puis recalcule la remise sur le sous-total. La remise ne s'applique jamais à la livraison et ne rend jamais le total négatif. Le code `UNIVERS20` (20 % de remise) est créé par défaut ; le vendeur crée, modifie, désactive ou supprime les codes dans l'onglet **Codes promo** de l'espace vendeur. La remise et le code apparaissent dans la confirmation client, le récapitulatif WhatsApp, la fiche commande et l'export CSV. Une commande annulée libère l'utilisation du code. Les promotions par produit (`prix_promo`) restent automatiques et se cumulent avec le code promo.
- Les relances de paniers sont facultatives et nécessitent l'accord du client. Configure `WHATSAPP_API_URL`, `WHATSAPP_API_TOKEN`, `WHATSAPP_TEMPLATE_NAME` (modèle approuvé sans paramètres) et `WHATSAPP_TEMPLATE_LANGUAGE`. Planifie `node remind.js` depuis `backend/` toutes les 15 minutes. Le script traite les paniers consentis laissés au moins deux heures. Une tentative externe au résultat ambigu est à vérifier dans les logs avant tout renvoi.

## Espace vendeur

- **Tableau de bord** : commandes, chiffre d'affaires encaissé, commandes à traiter, produits publiés, graphique des sept derniers jours et produits les plus consultés.
- **Commandes** : recherche et filtres, détail complet, changement de statut et de paiement, export CSV. Une annulation restitue le stock après confirmation et libère l'utilisation du code promo.
- **Codes promo** : création et modification d'un code (pourcentage ou montant fixe, minimum d'achat, date d'expiration, limite d'utilisation, actif ou inactif), suivi des utilisations et suppression. Le premier code actif s'affiche automatiquement dans la bannière promotionnelle de la vitrine et sur la page Promotions.
- **Produits** : création et modification avec aperçu en direct. Le vendeur ajoute jusqu'à 12 photos par chaussure depuis son téléphone ou son ordinateur : les images sont redimensionnées et compressées dans le navigateur, envoyées à l'API puis stockées dans PostgreSQL (`uploads`) et servies sur `/api/uploads/:id`. Il peut aussi ajouter une photo par lien, réordonner les photos, choisir la photo principale et en retirer. Les pointures et coloris sont illimités dans la limite de 30 entrées chacun. Les options **Coup de coeur** et **Publié** contrôlent la visibilité et la mise en avant.
- **Catégories** : ajout, modification, ordre d'affichage et visibilité des 10 catégories.
- **Clients** : coordonnées, nombre de commandes, total encaissé et contact WhatsApp.
- **Journal d'activité** : historique des connexions, créations, envois de photos, modifications de commandes et paramètres.
- **Paramètres** : boutique, livraison, activation de Wave et Orange Money, liens de paiement et codes marchands Wave et Orange Money, texte de la bannière promotionnelle, réseaux sociaux, signature **Fait par**, changement de mot de passe, état des canaux d'alerte et bouton **Tester les alertes**. Le lien **Voir la boutique** ouvre la vitrine dans le même onglet ; une fois connecté, un lien discret **Espace vendeur** reste visible dans l'en-tête de la vitrine pour revenir sans se reconnecter.
- **Partage et boost** : création d'un lien suivi `/b/:id` pour une chaussure, avec budget indicatif, durée et canal. Le studio remplit une légende prête à publier, propose le partage Facebook, WhatsApp et la copie de la légende, puis compte chaque clic avant de rediriger le visiteur vers la fiche du produit avec les paramètres de campagne. La publication automatique sur une Page Facebook est disponible si `FACEBOOK_PAGE_ID` et `FACEBOOK_PAGE_ACCESS_TOKEN` sont renseignés (éventuellement `FACEBOOK_GRAPH_VERSION`, `v21.0` par défaut). Sans ces valeurs, le bouton affiche un message explicite et le partage manuel reste disponible. Le budget et la durée servent à préparer et suivre le boost ; les publicités payantes se règlent dans le gestionnaire de publicités Meta.

## Variables d'environnement du backend

| Variable | Rôle |
| --- | --- |
| `DATABASE_URL` | Connexion PostgreSQL, avec TLS en production |
| `JWT_SECRET` | Secret de signature des sessions vendeur (32 caractères minimum) |
| `JWT_EXPIRES_IN` | Durée des sessions, `7d` par défaut |
| `SETUP_KEY` | Clé de création du premier compte vendeur |
| `FRONTEND_URL` | Origines autorisées pour les appels API (séparées par des virgules) |
| `PUBLIC_URL` | Origine publique utilisée pour les liens suivis, le sitemap et les balises de partage |
| `TRUST_PROXY_HOPS` | Nombre de proxies de confiance derrière lesquels tourne l'API |
| `AUTO_MIGRATE` | Applique `database/schema.sql` au démarrage, `1` par défaut, `0` pour désactiver |
| `RESEND_API_KEY` | Clé API Resend pour les alertes e-mail de nouvelle commande, facultative |
| `RESEND_FROM` | Expéditeur vérifié chez Resend, `Univers Shoes <onboarding@resend.dev>` par défaut |
| `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID` | Jeton du bot Telegram et identifiant du chat vendeur pour les alertes instantanées, facultatifs |
| `WHATSAPP_API_URL`, `WHATSAPP_API_TOKEN`, `WHATSAPP_TEMPLATE_NAME`, `WHATSAPP_TEMPLATE_LANGUAGE` | Notifications et relances WhatsApp Cloud API, facultatifs |
| `FACEBOOK_PAGE_ID`, `FACEBOOK_PAGE_ACCESS_TOKEN`, `FACEBOOK_GRAPH_VERSION` | Publication automatique sur une Page Facebook, facultatifs |

## Fichiers

| Dossier ou fichier | Contenu |
| --- | --- |
| `frontend/src/` | Application React de la vitrine et de l'espace vendeur |
| `frontend/public/assets/` | Visuels locaux et favicon |
| `frontend/public/_redirects` | Repli des routes pour Netlify |
| `frontend/vercel.json` | Repli des routes pour Vercel et renvoi du sitemap et des liens suivis vers l'API |
| `frontend/dist/` | Build de production servi par Express |
| `backend/` | API Express, authentification, validation, commandes, photos, boosts et relances |
| `backend/notify.js` | Alertes vendeur par e-mail (Resend), Telegram et WhatsApp Cloud API facultatif |
| `backend/promos.js` | Validation et calcul des codes promo |
| `backend/routes/promos.js` | Routes publiques des codes promo (liste active, validation au panier) |
| `backend/routes/uploads.js` | Envoi et lecture des photos stockées dans PostgreSQL |
| `backend/routes/boosts.js` | Liens suivis, statistiques de clics et publication Facebook |
| `database/schema.sql` | Schéma PostgreSQL, catégories et réglages initiaux |

Les visuels inclus, les modèles, les prix et les stocks de démonstration sont illustratifs. La vitrine et l'espace vendeur utilisent l'API Express et PostgreSQL ; les données de démonstration ne sont chargées que par `npm run db:demo`.
