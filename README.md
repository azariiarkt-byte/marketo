# Marketo — Architecture microservices

Marketplace multi-vendeurs pour Madagascar : NestJS (clean architecture) + GraphQL fédéré + Redis + PostgreSQL + Next.js, images en stockage local (voir note ci-dessous).

> **Note (mise à jour)** : ce projet utilisait initialement Cloudinary pour les images. Il a été migré vers un **stockage local sur disque** (`auth-service` et `catalogue-service` écrivent les fichiers dans un volume Docker et les servent eux-mêmes sous `/uploads/*`) — voir `libs/shared-local-storage/`. Aucune clé d'API externe n'est donc nécessaire pour lancer le projet en local. Deux bugs qui empêchaient le premier lancement ont aussi été corrigés : des fins de ligne Windows (CRLF) dans `infra/postgres/init-multiple-dbs.sh` qui empêchaient la création des 6 bases Postgres, et l'absence des fichiers `.env` (seuls les `.env.example` étaient fournis).

## Structure

```
marketo/
├── docker-compose.yml
├── infra/postgres/            # script de création des 6 bases au démarrage
├── libs/
│   └── shared-local-storage/  # service de référence upload/suppression de fichiers en local (copié dans chaque service qui en a besoin)
├── services/
│   ├── gateway/                # Apollo Gateway (fédération à activer, voir plus bas)
│   ├── auth-service/            # Users, Store, KYC — Prisma + clean architecture
│   ├── catalogue-service/       # Produits, catégories, avis, signalements
│   ├── orders-service/          # Panier, commandes
│   ├── payment-service/         # Mobile Money (Orange/Mvola/Airtel), reversements
│   ├── chat-service/            # Conversations, messages temps réel
│   └── notification-service/    # Notifications in-app / push / email / sms
└── apps/
    ├── web-buyer/    (port 3000)  # vitrine + achat
    ├── web-seller/   (port 3010)  # dashboard vendeur
    └── web-admin/    (port 3011)  # back-office admin
```

Chaque microservice suit la même architecture interne (voir `src/` de n'importe quel service) :

```
src/
├── domain/          # entités + interfaces repository, zéro dépendance
├── application/     # use-cases
├── infrastructure/  # implémentations (Prisma, Redis, stockage local)
└── interfaces/      # resolvers GraphQL, controllers REST
```

## Lancer le projet en local

**Prérequis** : Docker + Docker Compose.

```bash
# 1. Copier les fichiers d'environnement (déjà fait dans cette archive : les
# .env sont fournis avec des valeurs de dev par défaut, tu peux passer direct à l'étape 2)
cp .env.example .env
for d in services/*/ apps/*/; do cp "$d/.env.example" "$d/.env" 2>/dev/null; done

# 2. Lancer toute la stack — aucune clé externe requise pour le stockage des
# images (stockage local, plus de Cloudinary). Optionnel : renseigner de vraies
# clés Mobile Money (ORANGE_MONEY_*/MVOLA_*/AIRTEL_*) dans services/payment-service/.env
# si tu veux tester un vrai paiement — sinon initiatePayment échoue proprement.
docker-compose up --build
```

Ça démarre :

- Postgres (6 bases créées automatiquement au premier démarrage par `infra/postgres/init-multiple-dbs.sh`) sur `:5432`
- Redis sur `:6379`
- Adminer (inspection DB) sur http://localhost:8080
- Les 6 microservices sur `:3001` à `:3006` (chacun avec `/health`) — les migrations Prisma de chacun s'appliquent **automatiquement** au démarrage du conteneur (`prisma migrate deploy`, voir leur `Dockerfile`), pas besoin de les lancer à la main
- La gateway sur http://localhost:4000
- Les 3 apps Next.js sur `:3000`, `:3010`, `:3011`

**Vérifier que la chaîne Postgres ↔ back fonctionne** :

```bash
# Les 6 bases doivent apparaître (sinon le script d'init a un problème)
docker-compose exec postgres psql -U marketo -c "\l"

# Chaque service doit répondre "ok"
curl http://localhost:3001/health
curl http://localhost:3002/health
# ... etc pour 3003 à 3006 et 4000 (gateway)

# Les migrations de chaque service doivent être marquées "appliquée"
docker-compose exec auth-service npx prisma migrate status
```

Si `docker-compose logs postgres` montre une erreur autour de `init-multiple-dbs.sh` au tout premier démarrage, c'est généralement un problème de fins de ligne (CRLF au lieu de LF) réintroduit par un éditeur Windows — voir `.gitattributes` à la racine, qui force le LF sur ce fichier.

## Migrations Prisma

Les migrations existent déjà dans `prisma/migrations/` de chaque service et **s'appliquent automatiquement** au démarrage de chaque conteneur (`npx prisma migrate deploy` dans le `Dockerfile` de chaque service, avant `npm run start:dev`). Tu n'as donc rien à lancer manuellement après `docker-compose up --build`.

Si tu modifies un `schema.prisma` toi-même et veux générer une nouvelle migration :

```bash
docker-compose exec auth-service npx prisma migrate dev --name ma-nouvelle-migration
# idem pour catalogue-service / orders-service / payment-service / chat-service / notification-service
```

## État actuel — ce qui est fait / ce qui reste

**Fait** :

- Schémas Prisma complets des 6 services
- Squelette NestJS bootable (health check) pour chaque service
- Service de stockage local partagé (upload, suppression — voir `libs/shared-local-storage/`)
- Docker Compose complet, une base Postgres par service (images `node:20-slim` + openssl, compatibles Prisma)
- Squelette Next.js pour les 3 apps
- **Schéma GraphQL fédéré (Apollo Federation 2, code-first)** :
  - `auth-service` : entités `User`/`Store` + `register`/`login` (bcrypt + JWT access/refresh)
  - `catalogue-service` : `Product`/`Category`, référence `seller`/`store` vers auth-service
  - `orders-service` : `Cart`/`Order`, `checkout` qui éclate le panier en une commande par vendeur
  - `payment-service` : `Payment`, `initiatePayment` (stub opérateur, à brancher), webhook en **REST** (`/webhooks/payment/:provider`)
  - `chat-service` : `Conversation`/`Message`, historique + envoi (le temps réel WebSocket reste à faire)
  - `notification-service` : `Notification`, lecture/marquage lu
  - Gateway : fédération activée (`graphql-gateway.module.ts`), compose le supergraph au démarrage
- **Guard JWT partagé (stateless, vérifié localement dans chaque service)** :
  - `src/common/auth/` dans les 6 services : `GqlAuthGuard`, `RolesGuard`, `@CurrentUser()`, `@Roles(...)`
  - La gateway forwarde le header `Authorization` du client vers chaque subgraph (`AuthForwardingDataSource` dans `graphql-gateway.module.ts`) — sans ça, les guards ne verraient jamais de token
  - `storeId` embarqué dans le JWT des vendeurs (évite un appel réseau cross-service depuis `catalogue-service`, qui n'a pas accès à la base d'`auth-service`) ; `createStore` réémet un token à jour une fois la boutique créée
  - Toutes les mutations sensibles dérivent maintenant l'utilisateur du token (`@CurrentUser()`) plutôt que de l'accepter en argument — les anciens `TODO` de sécurité sont fermés
  - Vérifications d'appartenance ajoutées : une commande, un paiement, une conversation ou une notification ne sont accessibles qu'à leurs propriétaires
- **Refresh token avec rotation** (`auth-service`) :
  - `refreshAccessToken(input: { refreshToken })` : échange un refresh token contre un nouveau couple access/refresh ; l'ancien est révoqué à chaque usage (rotation)
  - Détection de réutilisation : si un refresh token déjà révoqué est présenté (signe probable de vol), **toute la session de l'utilisateur est révoquée** par précaution
  - `logout` (déconnecte l'appareil courant) et `logoutAllDevices` (déconnecte tous les appareils, protégé par le guard)
- **Intégration Mobile Money réelle** (`payment-service/src/infrastructure/mobile-money/`) :
  - **Orange Money** : OAuth2 (`api.orange.com/oauth/v3/token`) + Web Payment (flux **redirection** — `checkoutUrl` renvoyé au client)
  - **Mvola** : OAuth2 (scope `EXT_INT_MVOLA_SCOPE`) + Merchant Payment (push **USSD direct** sur le téléphone du payeur)
  - **Airtel Money** : OAuth2 + Collection API (push USSD direct, même famille que Mvola)
  - Tokens OAuth mis en cache dans **Redis** (`MobileMoneyTokenCache`) — évite de redemander un token à chaque paiement, et reste cohérent si `payment-service` tourne en plusieurs instances
  - Chaque webhook opérateur a un format différent → `webhook-parser.ts` normalise ça avant de mettre à jour le `Payment`
  - **Important** : les identifiants (`ORANGE_MONEY_CLIENT_ID`, `MVOLA_CONSUMER_KEY`, etc.) sont des `changeme` dans `.env.example` — il faut les vraies clés du portail développeur de chaque opérateur pour tester en conditions réelles ; sans ça, `initiatePayment` échouera proprement (`Payment.status = FAILED`, `failureReason` rempli)
- **Vérification des webhooks** (`payment.service.ts` → `handleProviderWebhook`), aucun des 3 opérateurs n'ayant de signature HMAC documentée publiquement de façon fiable :
  - **Orange Money** : le webhook doit renvoyer le même `notif_token` que celui reçu à l'initiation (stocké sur `Payment.notifToken`) — sans correspondance exacte, rejet en `403`
  - **Mvola / Airtel Money** : le statut inclus dans le payload du webhook n'est **jamais** utilisé directement — il ne sert que de déclencheur ; le vrai statut est revérifié via un appel authentifié à l'API de l'opérateur (`provider.checkStatus()`), impossible à falsifier sans les clés du marchand
  - **Idempotence** : un `Payment` déjà en statut final (`SUCCEEDED`/`FAILED`) ignore les webhooks suivants (juste tracé pour audit) — évite de rejouer un traitement si l'opérateur retente l'envoi
  - **Allowlist IP optionnelle** (`WebhookIpAllowlistGuard`) : défense en profondeur, désactivée par défaut (`*_WEBHOOK_IPS` vide dans `.env.example`), à activer une fois les IP confirmées avec chaque opérateur
- **Écrans réels connectés aux vraies données** (Tailwind CSS + lucide-react, identité visuelle reprise des maquettes d'origine — palette orange, cartes arrondies) :
  - **`web-buyer`** (`/`) : page d'accueil marketplace — recherche (debounced), filtre par catégorie, grille produits, tout branché sur les vraies queries `products`/`categories`. `/login` pour se connecter (facultatif pour parcourir, nécessaire pour contacter un vendeur)
  - **`web-buyer` — parcours d'achat complet** :
    - `/produit/[id]` : galerie d'images, prix, stock, infos boutique (note, vérification), sélecteur de quantité, ajout au panier, et formulaire "Contacter le vendeur" (appelle `startConversation` de `chat-service`)
    - `/panier` : articles groupés par vendeur (aperçu de ce que `checkout` fera côté serveur), suppression d'article, total
    - `/commande` : formulaire de livraison → `checkout` (une commande par vendeur) → pour chaque commande, choix du moyen de paiement (Orange Money / Mvola / Airtel Money / paiement à la livraison) → `initiatePayment`, avec le bon message selon le résultat (redirection vers `checkoutUrl` pour Orange, "confirme sur ton téléphone" pour Mvola/Airtel, confirmation immédiate pour la livraison)
    - Contexte panier (`lib/cart/cart-context.tsx`) : badge réactif dans le header, rafraîchi après chaque ajout/suppression/checkout
    - Ajout backend nécessaire : `CartItem.seller` (référence fédérée `UserRef`, n'existait pas — seul `sellerId` brut était exposé) pour afficher le nom du vendeur dans le panier
  - **`web-buyer` — historique des commandes** :
    - `/commandes` : liste de toutes ses commandes (tous statuts), lien vers le détail
    - `/commandes/[id]` : détail complet (articles, livraison, statut de paiement) + **relance de paiement** si aucun paiement n'a été initié ou si le précédent a échoué (même sélecteur de moyen de paiement que le checkout) — couvre le cas où l'acheteur quitte la page de paiement avant de payer
    - Ajout backend nécessaire : `Order.payment` (référence fédérée vers `payment-service`, n'existait pas — seul `paymentId` brut était exposé) pour afficher le statut de paiement directement dans la même requête que la commande, sans requête séparée
  - **Chat temps réel** (`web-buyer` ET `web-seller`, écrans identiques dupliqués comme le reste du code partagé entre apps) :
    - `/messages` : liste des conversations (dernier message, horodatage, badge non-lu par conversation), mise à jour en direct via les événements `conversation:new`/`conversation:unread`
    - `/messages/[id]` : historique chargé via GraphQL (`conversation`), puis connexion WebSocket au namespace `/chat` de `chat-service` — le client rejoint la room de la conversation (`conversation:join`) et écoute `message:new`
    - Écrire un message passe **toujours par la mutation GraphQL `sendMessage`** (jamais émis directement sur le socket) : c'est elle qui persiste en base ET déclenche le broadcast WebSocket côté serveur — y compris vers son propre socket, donc pas de mise à jour optimiste nécessaire, le message apparaît via le même événement pour l'expéditeur et le destinataire
    - Ajout backend nécessaire : `markConversationAsRead` (n'existait pas — rien ne remettait `unreadCount` à zéro à l'ouverture d'une conversation)
    - **Limite assumée** : pas de badge de messages non lus dans le header (contrairement au panier, qui a son contexte réactif dédié) — voir "reste à faire"
  - **`web-seller`** (`/`) : dashboard vendeur — stats réelles (annonces actives/en attente, commandes, revenus hors commandes annulées) calculées depuis `myProducts` et `myOrders`, annonces et commandes récentes. Protégé : redirige vers `/login` si non connecté, message dédié si le compte n'a pas de boutique ou n'est pas vendeur
  - **`web-seller` — gestion des annonces** :
    - `/annonces` : liste de toutes ses annonces (tous statuts, via `myProducts`), archivage
    - `/annonces/nouvelle` : création (`createProduct`) — redirige ensuite vers l'édition pour ajouter des photos (une annonce doit exister avant qu'on puisse lui rattacher des images)
    - `/annonces/[id]` : édition (`updateProduct`, vérifie côté serveur que l'annonce appartient bien au vendeur connecté) + upload/suppression de photos
    - **Ajouts backend nécessaires** dans `catalogue-service` :
      - `updateProduct`/`archiveProduct` (n'existaient pas) — modifier une annonce déjà `ACTIVE`/`SUSPENDED` la repasse automatiquement en `PENDING` (évite qu'un vendeur modifie discrètement une annonce déjà validée par un admin) ; pas de suppression définitive, seulement un archivage (une commande passée référence toujours son produit par snapshot, mais autant garder l'annonce elle-même consultable)
      - **Upload d'images enfin branché** : le service de stockage local partagé (créé à l'origine pour Cloudinary, migré depuis vers du stockage disque — voir note en tête de README) est copié dans `catalogue-service/src/infrastructure/local-storage/` et exposé via un **controller REST** dédié (`POST/DELETE /products/:id/images`, multipart) — volontairement en dehors du schéma GraphQL fédéré, qui gère mal les fichiers binaires sans plugin supplémentaire
      - `HttpAuthGuard` : même vérification JWT que `GqlAuthGuard`, adaptée au contexte HTTP classique (l'upload ne passe pas par GraphQL donc pas par le contexte `GqlExecutionContext`)
      - Le client Next.js appelle ce endpoint **directement sur `catalogue-service`**, pas via la gateway (`NEXT_PUBLIC_CATALOGUE_SERVICE_URL`), avec la même logique de retry-sur-401 que le client GraphQL
  - **`web-admin`** (`/`) : dashboard admin — stats plateforme (utilisateurs, boutiques vérifiées, annonces, signalements) obtenues en **une seule requête GraphQL qui compose `auth-service` et `catalogue-service`** via la fédération (`adminUserStats` + `adminProductStats`, tous deux protégés `@Roles('ADMIN')`)
  - **`web-admin` — modération** :
    - `/annonces` : file des annonces `PENDING` — approuver (`ACTIVE`) ou rejeter avec un motif visible par le vendeur (`SUSPENDED` + `moderationNote`)
    - `/signalements` : signalements ouverts, avec l'option de suspendre l'annonce directement en même temps que la résolution (`alsoSuspendProduct`), ou de résoudre/ignorer sans y toucher
    - `/verifications` : deux sections — **documents KYC** (CIN recto/verso, selfie, justificatif de domicile) approuvables/rejetables individuellement avec aperçu image, et **boutiques** `UNVERIFIED`/`PENDING` vérifiables/rejetables avec motif. Les deux restent des actions manuelles séparées (voir "reste à faire")
    - **Ajouts backend nécessaires** dans `auth-service` : `VerificationDocument` n'était qu'un modèle Prisma sans aucune exposition GraphQL ni endpoint d'upload — ajout du controller REST (`POST /verification-documents`, multipart, remplace le document existant du même type plutôt que d'empiler), des queries `myVerificationDocuments`/`adminPendingDocuments`, et des mutations `approve`/`rejectVerificationDocument`. Service de stockage local et `HttpAuthGuard` copiés depuis `catalogue-service` (même pattern que pour les photos produit)
    - **Côté vendeur** (`web-seller`) : nouvel écran `/verification` pour envoyer les 4 documents, avec statut et motif de rejet affichés — "Boutique" dans la sidebar y mène désormais (c'était un lien désactivé)
  - **`web-admin` — utilisateurs, catégories, transactions** :
    - `/utilisateurs` : liste (recherche par nom/email), changement de rôle et de statut de compte (`ACTIVE`/`SUSPENDED`/`BANNED`) par menu déroulant inline, et gestion des **permissions fines** pour les comptes ADMIN (voir plus bas)
    - Garde-fou : un admin ne peut pas changer son propre rôle ni son propre statut (select désactivé) — évite de se verrouiller hors du compte par erreur
    - Suspendre/bannir un compte **révoque immédiatement toutes ses sessions actives** (`revokeAllUserTokens`, déjà en place depuis le refresh token) — sans ça, l'utilisateur sanctionné aurait pu continuer indéfiniment via son refresh token
    - `/categories` : CRUD complet (slug auto-généré depuis le nom, avec suffixe aléatoire en cas de collision) — suppression bloquée si des annonces ou sous-catégories en dépendent encore, pour ne pas casser silencieusement le catalogue
    - `/transactions` : tous les paiements de la plateforme, filtrables par statut et moyen de paiement, avec **remboursement manuel** (voir plus bas)
    - **Ajouts backend nécessaires** : `adminUsers`/`updateUserRole`/`updateUserStatus` (`auth-service`) ; `adminCategories`/`createCategory`/`updateCategory`/`deleteCategory` (`catalogue-service`, avec `productCount` résolu à la volée) ; `adminPayments` + résolution fédérée `Payment.buyer`/`Payment.seller` vers `auth-service` (`payment-service`)
  - **Permissions fines au-delà des 3 rôles fixes** (`AdminPermission` : `MANAGE_USERS`, `MODERATE_CONTENT`, `MANAGE_CATEGORIES`, `MANAGE_PAYMENTS`, `VERIFY_KYC`) :
    - Un compte ADMIN peut n'avoir aucune, certaines, ou toutes ces permissions — `@Roles('ADMIN')` reste la porte d'entrée, `@RequirePermission(...)` l'affine ensuite, dans `auth-service`, `catalogue-service` et `payment-service`
    - Les permissions voyagent dans le **JWT** (comme `storeId` pour les vendeurs) — aucun appel réseau supplémentaire pour les vérifier, mais même compromis assumé : changer les permissions de quelqu'un ne prend effet qu'à son prochain refresh (max 15 min)
    - Gérables depuis `/utilisateurs` (bouton "Permissions" sur une ligne ADMIN, cases à cocher) ; la Sidebar de `web-admin` grise les liens que l'admin connecté n'a pas le droit d'utiliser, et chaque page vérifie aussi côté serveur (la Sidebar est du confort d'UI, pas la sécurité)
    - **Faille corrigée au passage** : `register` acceptait `role: ADMIN` sans aucune restriction — n'importe qui pouvait s'auto-promouvoir administrateur à l'inscription. Bloqué désormais ; un compte ADMIN ne se crée que par promotion (`updateUserRole`, déjà réservé aux admins) ou par le script de seed pour le tout premier
    - **Script de seed** (`auth-service/prisma/seed.ts`) : résout le paradoxe de l'œuf et la poule — sans lui, impossible de créer le premier admin puisque `updateUserRole` exige déjà d'en être un
  - **Remboursements** (`payment-service`) :
    - `refundPayment(id, reason)` : uniquement sur un paiement `SUCCEEDED`, gardé par `MANAGE_PAYMENTS` — passe le paiement en `REFUNDED` et publie `payment.refunded` sur le même canal Redis que `payment.succeeded`/`payment.failed`
    - `orders-service` réagit à cet événement : commande pas encore livrée → `CANCELLED` ; déjà `DELIVERED` → `DISPUTED` plutôt qu'annulée (le produit a bien été remis, un remboursement après livraison est un litige, pas une simple annulation)
    - **Honnêteté sur la limite** : cette mutation enregistre la décision et la propage dans nos services — elle ne déclenche **aucun** reversement d'argent réel chez Orange/Mvola/Airtel. Leurs API de remboursement ne sont pas documentées de façon fiable publiquement ; le reversement effectif reste, pour l'instant, une opération manuelle côté opérateur
    - **Ajouts backend nécessaires** : `moderationNote` sur `Product` et `verificationNote` sur `Store` (n'existaient pas — sans ça, un rejet n'aurait donné aucun retour actionnable au vendeur) ; règle métier — modifier une annonce déjà approuvée la repasse en `PENDING` (déjà en place depuis `updateProduct`), donc republier après rejet suit le même chemin que n'importe quelle modification
    - Type `Report` exposé pour la première fois côté GraphQL (jusqu'ici seulement un modèle Prisma sans resolver)
  - Nouvelle query `myProducts` dans `catalogue-service` : la query publique `products` ne montre que le statut `ACTIVE`, un vendeur a besoin de voir aussi ses annonces en attente/suspendues — ajoutée spécifiquement pour ce dashboard
  - `AuthUser` (côté client) inclut désormais `store { id, name, slug }`, récupéré dans les mutations `login`/`refreshAccessToken`, pour que le dashboard vendeur sache filtrer sur sa propre boutique
  - **Limite volontaire** : dans chaque app, seul l'écran principal (`/`) est réellement construit — les autres items de navigation (Mes annonces, Signalements, KYC...) sont visibles mais désactivés (`cursor-not-allowed`, pas de lien), pour ne pas donner l'illusion d'un parcours complet qui n'existe pas encore
- **Authentification côté client (pattern BFF)** dans les 3 apps Next.js (`lib/auth/`, `lib/graphql/`, `app/api/auth/`) :
  - Le `refreshToken` (30 jours, sensible) est posé en cookie **httpOnly** par des Route Handlers Next.js (`app/api/auth/login|refresh|logout`) — jamais accessible en JS côté navigateur, donc pas volable par une injection XSS
  - L'`accessToken` (15 min) reste en mémoire React (`AuthProvider`), jamais persisté (ni `localStorage` ni cookie visible)
  - Reconnexion silencieuse au chargement de l'app via le cookie httpOnly existant (`refreshAccessToken()` appelé dans un `useEffect`)
  - `useGraphQLRequest()` : hook qui attache l'access token en `Authorization: Bearer`, détecte un `401`, rafraîchit une fois automatiquement, et rejoue la requête
  - `page.tsx` contient une démo login/déconnexion fonctionnelle qui prouve le flux de bout en bout — pas encore les vrais écrans (catalogue, dashboard...)
  - Distinction importante dans `.env` de chaque app : `NEXT_PUBLIC_GRAPHQL_GATEWAY_URL` (navigateur, `localhost:4000`) vs `GRAPHQL_GATEWAY_URL_INTERNAL` (Route Handlers, tournent dans le réseau Docker, `gateway:4000`)
  - Canal `marketo:payment-events` : `payment-service` publie `payment.succeeded` / `payment.failed` juste après avoir tranché le statut final d'un webhook (donc après vérification — voir section précédente)
  - `orders-service` s'abonne (`PaymentEventsSubscriber`, connexion Redis dédiée — ioredis impose une connexion séparée en mode subscribe) et fait passer la commande en `CONFIRMED` sur succès
  - Idempotent : une commande qui a déjà quitté `PENDING` ignore les événements suivants (rejoue de webhook, double publication...)
  - Sur échec de paiement, la commande **reste en `PENDING`** plutôt que d'être annulée automatiquement — l'acheteur doit pouvoir retenter (autre opérateur, nouvel essai) ; seul `Order.paymentId` est renseigné pour traçabilité
  - **Limite connue et assumée** : Redis pub/sub est fire-and-forget — si `orders-service` est down au moment de la publication, l'événement est perdu sans rejeu. Pour un besoin de fiabilité plus fort, passer à une queue persistante (Bull, RabbitMQ...) avec accusés de réception
- **Chat temps réel** (`chat-service/src/interfaces/ws/chat.gateway.ts`) :
  - Socket.IO sur le namespace `/chat`, connexion **directe** au service (pas via la gateway GraphQL fédérée — les subscriptions ne se fédèrent pas bien avec Apollo Gateway open-source)
  - **Adapter Redis** (`@socket.io/redis-adapter`) : les événements broadcastés circulent par Redis pub/sub, donc ça reste correct même si `chat-service` tourne un jour sur plusieurs instances
  - Auth au handshake : le client passe son access token JWT via `socket.handshake.auth.token` (ou header `Authorization`) — vérifié une fois à la connexion, pas à chaque message
  - Rooms : `conversation:{id}` (messages d'une conversation, le client doit `emit('conversation:join', conversationId)` pour la rejoindre) et `user:{id}` (rejoint automatiquement à la connexion, pour les notifs "non lu" et "nouvelle conversation")
  - Le flux reste : mutation GraphQL `sendMessage` écrit en base (source de vérité) → le resolver appelle ensuite `chatGateway.broadcastNewMessage(...)` pour notifier les clients connectés. Le WebSocket ne fait que notifier, il n'écrit jamais directement en base
  - Événements émis : `message:new` (room conversation), `conversation:unread` et `conversation:new` (room utilisateur)

**Point d'architecture à noter** : le code de `src/common/auth/` est **dupliqué** (à l'identique) dans les 6 services plutôt que partagé via un package — chaque service build dans son propre contexte Docker isolé (`./services/<nom>`), donc `/libs` n'est pas accessible au moment du build. Passer à un vrai partage (npm workspaces + contexte Docker élargi à la racine) est possible plus tard si la duplication devient gênante, mais ajoute de la complexité de build pour un gain marginal à ce stade. Note : `libs/shared-local-storage` a le même statut — copié à l'identique dans `auth-service` et `catalogue-service`, pas un vrai package partagé.

**Reste à faire (prochaines étapes)** :

- Vraies clés opérateur pour tester Mobile Money en conditions réelles (voir portails développeur Orange, Mvola, Airtel Africa) — le mécanisme de vérification des webhooks est en place, mais jamais testé contre un vrai callback opérateur (les schémas exacts de payload sont basés sur la doc publique, pas garantis à 100% identiques en prod)
- Paiement par carte (`CARD`) : aucun PSP branché, la mutation refuse explicitement ce provider pour l'instant
- Remboursement réel côté opérateur : `refundPayment` enregistre la décision et prévient `orders-service`, mais ne déclenche **aucun** reversement d'argent chez Orange/Mvola/Airtel — ces API de remboursement ne sont pas documentées de façon fiable publiquement, le reversement réel reste une opération manuelle
- Auto-vérification de boutique quand tous les documents requis sont approuvés (aujourd'hui, vérifier les documents et vérifier la boutique restent deux actions manuelles séparées)
- Accès protégé pour les documents KYC (actuellement servis en statique public comme les photos produit, via `/uploads/kyc/...` — acceptable pour le développement, mais des pièces d'identité mériteraient un accès plus contrôlé en prod, ex: route authentifiée plutôt qu'un fichier statique public)
- Badge "messages non lus" dans le header de `web-buyer` (l'icône Messages est reliée à `/messages`, mais sans compteur global — contrairement au panier qui a son contexte réactif dédié)
- Explorer le schéma : chaque service expose son sous-schéma sur `http://localhost:<port>/graphql`, la gateway compose le tout sur `http://localhost:4000/graphql`

**Créer le tout premier compte admin** (nécessaire pour accéder à `web-admin` — `updateUserRole` étant déjà réservé aux admins, personne ne peut promouvoir le premier) :

```bash
docker-compose exec auth-service npx prisma db seed
```

Crée `admin@marketo.mg` / `changeme123` avec toutes les permissions (personnalisable via `SEED_ADMIN_EMAIL`/`SEED_ADMIN_PASSWORD`/`SEED_ADMIN_PHONE` dans `.env`). À changer avant toute mise en prod, évidemment. **Note** : le `Dockerfile` d'`auth-service` lance déjà ce seed automatiquement à chaque démarrage du conteneur (`npx prisma db seed` après `migrate deploy`), donc c'est normalement déjà fait — cette commande sert surtout à re-seed manuellement si besoin (ex: après avoir vidé la base).
