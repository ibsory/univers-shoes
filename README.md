# Univers Shoes

Boutique de chaussures homme au marché de Colobane, Dakar. Le projet comprend une vitrine HTML/CSS/JavaScript (accueil, marques, promotions, contact et commande), un espace vendeur et une API Node.js/Express reliée à PostgreSQL.

## Lancer sur son ordinateur

Prérequis · Node.js 20 ou supérieur et PostgreSQL 15 ou supérieur.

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
   npm run db:demo    # Facultatif, pour importer les huit produits du catalogue de démonstration
   npm start
   ```

3. Ouvre <http://localhost:5000> pour la boutique et <http://localhost:5000/pages/admin/setup.html> pour créer le compte vendeur. La page de création nécessite la clé d’installation et se ferme dès que le premier compte est créé. Le tableau de bord est accessible ensuite via <http://localhost:5000/pages/admin/login.html>.

   Les adresses de la vitrine sont `/` (catalogue), `/marques`, `/promotions`, `/contact` et `/checkout` (finaliser la commande). Le serveur Express les sert directement.

## Mettre en ligne avec Neon, Railway et Netlify

1. Crée une base sur Neon et exécute `database/schema.sql` dans son éditeur SQL.
2. Relie le dépôt du projet à Railway à sa racine. Les commandes sont dans `railway.toml`. Configure `DATABASE_URL` avec TLS, `JWT_SECRET`, `SETUP_KEY`, `NODE_ENV=production`, `FRONTEND_URL` avec le domaine final de la vitrine et, selon la topologie du déploiement, `TRUST_PROXY_HOPS` avec le nombre de proxies de confiance. Vérifie `/api/health` sur le domaine du serveur.
3. Le serveur Express peut servir la vitrine depuis le même domaine. Pour séparer l’hébergement selon le cahier des charges, remplace `API_URL` dans `frontend/js/config.js` par l’URL HTTPS de Railway suivie de `/api`, puis relie le dépôt à Netlify. `netlify.toml` indique quel dossier publier. Le fichier `frontend/_redirects` reproduit les adresses `/checkout`, `/marques`, `/promotions` et `/contact`. Utilise l’origine Netlify finale dans `FRONTEND_URL` côté API.
4. Crée le compte vendeur via `/pages/admin/setup.html` sur la vitrine, puis retire `SETUP_KEY` du déploiement. Dans **Paramètres**, renseigne le vrai numéro WhatsApp, l’adresse e-mail du vendeur, l’adresse de la boutique, les frais de livraison (0 pour une livraison gratuite), les modes de paiement et l’annonce promotionnelle. Dans **Produits**, publie les vraies références du magasin avec leurs photos, pointures, prix et stocks.

## Vitrine

- Le thème de base est conservé : noir, blanc et ambre, cartes arrondies, boutons en pilule et icônes. La police Poppins est chargée depuis Google Fonts sur toutes les pages. Les textes visibles n’utilisent pas de tirets longs.
- Le catalogue présente huit produits avec des visuels locaux, la recherche, les filtres par catégorie et par marque, le tri, la sélection de la pointure et le panier latéral.
- La livraison est gratuite par défaut sur tout Dakar. Les textes de livraison suivent les réglages enregistrés dans **Paramètres**.
- Un client peut cocher l’option **Me prévenir sur WhatsApp** avant de valider pour être relancé s’il quitte la commande sans l’envoyer.

## Commandes et paiement

- Le serveur valide stock, pointure et couleur, recalcule les prix et réserve le stock dans une transaction PostgreSQL. Une requête renvoyée avec le même identifiant n’est enregistrée qu’une seule fois. Une annulation depuis le tableau de bord restitue le stock une seule fois. Les prix et noms d’origine restent dans l’historique.
- Le client choisit son mode de paiement : **paiement à la livraison en espèces** par défaut, **Wave** et **Orange Money** si ces options sont activées dans **Paramètres**. Avant l’envoi, une fenêtre récapitule les articles, le client, l’adresse, le mode de paiement et le total ; la commande n’est transmise qu’après confirmation explicite.
- À la confirmation, le client voit sa référence et peut ouvrir le message WhatsApp prérempli vers le numéro du vendeur, puis l’envoyer lui-même. Si l’API est inaccessible et que le numéro a été chargé, une demande WhatsApp reste possible. Le vendeur doit vérifier cette demande avant de la traiter.
- Le vendeur est prévenu directement de chaque nouvelle commande : le tableau de bord interroge l’API toutes les 15 secondes, affiche une alerte, émet un bip et met à jour le badge des nouvelles commandes. Le bouton **Activer les alertes** demande l’autorisation des notifications du navigateur. Si `WHATSAPP_API_URL` (endpoint messages de WhatsApp Cloud API) et `WHATSAPP_API_TOKEN` sont renseignés dans `backend/.env`, le serveur envoie aussi un message texte WhatsApp au numéro du vendeur ; le destinataire doit avoir une conversation ouverte depuis moins de 24 heures pour recevoir un message libre.
- Wave et Orange Money sont des modes de règlement manuel. Les instructions s’affichent pendant la commande et sur l’écran de confirmation : le client envoie le montant au numéro du vendeur, transmet la capture sur WhatsApp, puis le vendeur marque la commande payée dans le tableau de bord. Le code promotionnel est une annonce à copier. Les remises appliquées à la commande proviennent des prix promotionnels des articles.
- Les relances de paniers sont facultatives et nécessitent l’accord du client. Configure `WHATSAPP_API_URL` (l’endpoint messages de WhatsApp Cloud API), `WHATSAPP_API_TOKEN`, `WHATSAPP_TEMPLATE_NAME` (modèle approuvé sans paramètres) et `WHATSAPP_TEMPLATE_LANGUAGE`. Planifie `node remind.js` depuis `backend/` toutes les 15 minutes. Le script traite les paniers consentis laissés au moins deux heures. Une tentative externe au résultat ambigu est à vérifier dans les logs avant tout renvoi.

## Fichiers

| Dossier | Contenu |
| --- | --- |
| `frontend/` | Vitrine, console vendeur et visuels locaux (`frontend/assets/`) |
| `frontend/_redirects` | Adresses des pages pour un hébergement Netlify |
| `backend/` | API, validation, authentification, commandes et relances |
| `database/schema.sql` | Schéma PostgreSQL et catégories initiales |

Les visuels inclus, les modèles, les prix et les stocks de démonstration sont illustratifs. Dans ce projet, le mode démo est désactivé par défaut (`DEMO = false` dans `frontend/js/config.js`) : la vitrine et l’espace vendeur utilisent l’API Express et PostgreSQL.
