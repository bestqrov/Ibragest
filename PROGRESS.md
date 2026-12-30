# IbraGest — avancement (comparé à DOCUMENTATION.md de Gesfots)

Dernière mise à jour : 2026-12-30

## Fait le 2026-12-30
- **Caisse, touche Entrée** (champ code-barres vide ou recherche F7) : 1 fois = quantité de la ligne sélectionnée (avant : 2 fois) ; 2 fois de suite (moins de 0,6 s) = valide la vente, comme ✓. Touche gardée enfoncée et double Entrée envoyé par une douchette : ignorés. Texte en cours de recherche dans F7 : Entrée ne touche pas au bon.

## Fait le 2026-12-23
- **« Nouveau produit » (articles et caisse)** : bouton + à côté du code-barres pour ajouter d'autres codes-barres au même article (une couleur = un code ; même nom, prix et stock). ✕ pour en retirer un.
- **iPhone** : icône d'écran d'accueil (apple-touch-icon, appleWebApp) ; la fenêtre d'installation explique Partager en haut à droite dans Chrome iOS, en bas dans Safari.
- Vérifié : tsc, eslint. Pas vérifié sur un vrai téléphone.

## Fait le 2026-12-22
### Photos des articles
- **Caisse** : petite photo devant chaque article de la liste (carré gris si pas de photo). Les photos ne sont plus chargées avec la liste : seulement « a une photo ? », l'image vient de `/api/products/[id]/image?v=…` (cache navigateur long, `v` change à chaque modification). Hors ligne : carré gris.
- **Liste des articles** : photo aussi en vue Liste (avant : seulement en vue Fiches).
- **« Nouveau produit » (code-barres inconnu, caisse / achat comptoir / scan)** : case photo, réduite à 400 px comme la fiche article.
- Le test « a une photo ? » de la caisse utilise une projection avec expression : MongoDB 4.4 ou plus.

### Caisse
- **Clic droit sur un article › Supprimer**, avec confirmation (droit « Créer / modifier les articles », vérifié aussi côté serveur). Refusé si l'article est composant d'un autre ; les ventes passées gardent le nom.
- **« Nouveau produit »** : ancienne mise en page gardée (le client a refusé le nouveau design), seul l'en-tête passe en bleu (couleurs de l'application `#0b1324` → `#16456b`).

### Articles
- **« Ajouter produit »** (`/articles/new`, composant `NewProductForm.tsx`) : mêmes champs et même mise en page que « Nouveau produit » de la caisse (libellés à gauche, ✕ / ✓ à droite, photo), en-tête bleu. Stock suivi d'office. Unité, cartons, jours de signal, favori, poids, tarifs, composants et codes-barres en plus : dans la fiche d'édition.
- Fiche d'édition (`ProductForm.tsx`, aussi ouverte depuis la caisse) : ancienne mise en page, en-tête de page bleu.

### Téléphone et Recette
- **Recette** (`/recette`) : en haut, recette et bénéfice du jour ; puis bénéfices **semaine** (depuis lundi), **mois** et **année** avec ventes et nombre de ventes. Bénéfice = ventes − prix d'achat des articles vendus (comme Statistiques, dépenses non déduites), visible seulement avec le droit « voir les prix d'achat ».
- Accueil téléphone : les cartes recette / bénéfice retirées (déplacées dans Recette).

## Fait le 2026-12-21
### Caisse : bouton Impression ON / OFF
- À côté d'Encaisser. ON : la page du ticket / de la facture / du BL s'ouvre après la validation. OFF : rien ne s'ouvre, la vente est enregistrée normalement et le lien d'impression reste dans le message. Choix gardé sur chaque PC (comme « Ajout auto »).

### Remise à zéro des ventes et statistiques (base en ligne, à la demande du propriétaire)
- Sauvegarde avant suppression (JSON, sur le Mac, hors dépôt) : `../sauvegarde-avant-remise-a-zero-2026-12-21/` — ventes, règlements, dépenses, devis, mouvements de stock, compteurs, tiers, quantités des produits.
- Supprimés : 1849 ventes (1824 reprises de Gesfots G-…, 25 d'essai T- / R-), 2 règlements, 4 dépenses, 1 devis, 47 mouvements de stock.
- Compteurs remis à zéro : ventes (prochaine T-000001), règlements, devis, factures.
- Stock : quantités retirées par les ventes d'essai rendues (20 articles), aucun stock négatif.
- Soldes clients d'essai remis à 0 (MAITRE AMAL, TEMA SOL). Gardé : « مجموعة مدارس ايت بلا اوسعيد » −614 DH (venu de Gesfots, sans vente ni règlement).
- Non touchés : produits, clients, fournisseurs, paramètres, utilisateurs, clé IA.

## Fait du 2026-12-13 au 2026-12-19
### Achats
- **Scan facture / BL fournisseur** (`/achats/scan`) : lecture gratuite dans le navigateur (PP-OCRv6, fichiers dans `public/scan/`), photo ou PDF ; bouton « Lecture IA » payant avec boîte de dialogue du coût, l'administrateur confirme avant de créer le bon de réception. Supprimer un achat remet son scan « en attente ».
- **Clé API Anthropic dans Paramètres › Intelligence artificielle** : enregistrée chiffrée (AES-256-GCM, collection `app_secrets`, hors sauvegardes), testée à l'enregistrement, message détaillé si refusée. Le client n'a pas besoin de Coolify.
- Bon de réception imprimé : pas de HT / TVA / TTC quand la TVA est à 0.

### Ventes et caisse
- BL client sans HT / TVA / TTC.
- Double-clic sur une case du bon (Qté, désignation, prix, remise) : modification sur place ; « Sans désignation » si le nom est vide.
- Code-barres inconnu : la fenêtre « nouvel article » s'ouvre seule dès qu'aucun article ne **commence** par le texte tapé (nom, référence ou code-barres). Avant, « contient » : la fenêtre ne s'ouvrait jamais avec 6409 articles. Une lettre qui commence un article existant (ex. C) attend la 2e / 3e lettre.
- **Champ N°** : pavé tactile comme Gesfots (touches jaunes, CE, retour arrière, ✓ / ✗, clavier du PC accepté). « 18 » retrouve T-000018, sinon G-…18 (ventes reprises de Gesfots). Le bon s'ouvre dans la caisse comme « Modifier en caisse » (droit « annuler les ventes »), confirmation si un bon est en cours.
- **Impression** : après validation, toujours la page d'aperçu (80 / 58 / 50 mm, A5, A4) puis bouton Imprimer ; plus de fenêtre d'impression automatique (caisse, achat comptoir, nouvelle facture). Le réglage « Aperçu » ne joue plus que sur les ventes faites hors ligne.

### Hors ligne (service worker, ajouté le 2026-12-16)
- La page « Pas de connexion internet » apparaissait au démarrage du PC alors qu'internet marchait : délai de 6 s trop court. Pages autres que la caisse : attente jusqu'à 30 s ; la page hors ligne réessaie seule toutes les 5 s et s'ouvre au retour du site ; boutons alignés.

### Non testé
Pas de vraie vente / impression dans l'application complète, pas d'essai sur le PC Windows 7 du client, pas de lecture IA avec une clé valide ni de vraies factures fournisseur (10 à 15 exemples utiles).

## Fait le 2026-12-12
### Couleurs sous Windows 7 (en ligne)
- Problème : chez un client sous Windows 7, icônes, tuiles et dégradés sans couleur. Cause probable : Chrome s'y arrête à la version 109, alors que Tailwind 4 écrit ses couleurs en `oklch` / `color-mix` / `in oklab` (Chrome 111+).
- Correction : `postcss-legacy-colors.cjs` (branché dans `postcss.config.mjs`) convertit ces couleurs en hexadécimal au build. Aucun changement de design prévu.
- Vérifié dans le CSS du site en ligne (plus aucun `oklch`). À confirmer sur le PC du client, après Ctrl + F5.
- Déploiement Coolify : un premier essai a échoué (cause inconnue, journal tronqué), le suivant est passé.

## Fait le 2026-12-11
### Mode hors ligne (PC Windows)
- L'application tourne sur le PC avec une base MongoDB locale ; `tools/sync-agent.mjs` envoie les changements vers Atlas dès qu'internet revient. Pastille d'état dans la barre (`SYNC_ENABLED=1`).
- Paquet d'installation : `windows/build.sh` → `dist/IbraGest-Windows` (contient les identifiants Atlas, ne pas partager).
- Synchronisation testée sur Mac (en ligne, hors ligne, reprise). **Installation jamais testée sur un vrai Windows.**
- **Windows 10 / 11 uniquement** : Node 20, MongoDB 8 et le script PowerShell ne conviennent pas à Windows 7.
- Sens unique PC → Atlas : une fois installé, ne plus saisir sur le site en ligne (modifications écrasées).
- Reconstruire le paquet avant toute installation : celui du 2026-12-11 n'a pas la correction des couleurs.

## Décision du 2026-12-16
- Le propriétaire veut **toute l'application hors ligne, de Windows 7 à Windows 11**, avec synchronisation au retour d'internet (pas seulement la caisse).
- Conséquence : le serveur doit tourner sur le PC du magasin. Sous Windows 7 c'est impossible en direct (Next.js 15 exige Node 18+, qui ne démarre pas sous Windows 7 ; MongoDB récent non plus).
- Piste retenue : sous Windows 7, faire tourner le serveur dans une machine virtuelle Linux (VirtualBox 6.1, dernière version qui accepte Windows 7) ; sous Windows 10 / 11, l'installation actuelle. Exige un Windows 7 **64 bits**, la virtualisation (VT-x / AMD-V) et environ 4 Go de RAM. Sinon : un petit PC séparé dans le magasin qui sert l'application au PC Windows 7 par le réseau local.
- Aucune requête n'utilise d'opérateur MongoDB 5+ : MongoDB 4.4 (processeurs sans AVX) reste possible.
- Étape en cours : `windows/diagnostic-pc.cmd` à lancer sur le PC du client pour connaître 32 / 64 bits, processeur et RAM.
- PC du client (dit par le propriétaire) : bureau Core 2 Duo, 4 Go de RAM. Pas d'AVX (MongoDB 4.4 au plus) ; VT-x selon le modèle exact ; 4 Go partagés entre Windows 7, Chrome et la machine virtuelle = juste. Modèle exact du processeur et 32 / 64 bits encore à connaître. Conseil donné : un PC d'occasion sous Windows 10 avec l'installation hors ligne actuelle.

### Caisse hors ligne dans Chrome (fait le 2026-12-16)
- Sur le site en ligne, sans rien installer : si internet ne répond pas (6 à 15 s), la caisse cherche dans une copie locale (IndexedDB) des articles, clients et réglages, garde la vente sur le PC avec un numéro provisoire `HL-XXXX-0001`, imprime le ticket dans la page, puis envoie les ventes une par une au retour d'internet (`/api/offline/sale`, même clé d'idempotence = pas de doublon).
- Envoi tolérant (`checkout(..., offline)`) : date réelle de la vente, stock négatif accepté, limite de crédit et contrôle des prix non bloquants, article supprimé = ligne libre ; la note du bon garde `Vente hors ligne HL-…` (recherche possible dans la liste des ventes).
- Sans internet, indisponibles : bons en attente, modification d'un bon validé, menu client, création / correction d'article, facture et BL (ticket seulement).
- `public/sw.js` garde la page `/caisse` et les fichiers du site ; autres pages sans réseau → `public/offline.html`.
- tsc, eslint et `next build` OK. **Pas encore testé dans un navigateur** (ni coupure réelle, ni impression, ni envoi au retour).
- Fichiers : `src/app/(app)/caisse/offline.ts`, `OfflinePanel.tsx`, `Pos.tsx`, `src/app/api/offline/*`, `src/lib/offlineTypes.ts`, `src/lib/sales.ts`, `src/middleware.ts` (API sans session = 401 JSON).

### Nouvelle info du 2026-12-16
- Le PC du client est finalement un **i5 avec 12 Go de RAM** ; le propriétaire y fait installer **Windows 10 64 bits**. Solution retenue : le mode hors ligne complet existant (MongoDB local + agent de synchro, icône sur le bureau).
- `windows/install.ps1` rendu « standard » : refuse un Windows qui n'est pas 10 / 11 64 bits (message clair) ; détecte l'AVX du processeur (`IsProcessorFeaturePresent(39)`) et installe MongoDB 8.0.4 avec AVX, sinon **4.4.29** (version minimale du pilote mongodb 7 de l'application ; le code et l'agent de synchro n'utilisent rien de plus récent). Le choix ne se fait qu'à la première installation. Fichier réenregistré en UTF-8 avec BOM (accents lisibles dans PowerShell 5.1). Analyse du script OK et détection AVX testée sur un PC Windows 10 ; installation complète toujours jamais faite sur le PC du client.
- `windows/build.ps1` : même paquet que `build.sh`, depuis Windows sans bash ; option `-Db` pour viser une autre base Atlas. Testé avec un faux `.env.local` : paquet complet, serveur démarré (`/offline.html` 200, `/api/offline/ping` 401 sans session, `/caisse` → connexion). Paquet de test supprimé ensuite.
- `tools/copy-db.mjs <source> <cible> [--force]` : copie une base Atlas vers une base d'essai du même cluster (source jamais modifiée). Pas encore lancé (pas d'identifiants Atlas ici).
- **Danger pour les essais** : l'agent rend Atlas identique au PC (resynchronisation complète = suppression sur Atlas de ce qui n'est pas sur le PC). Un essai d'installation sur un autre PC avec la vraie base effacerait les ventes faites depuis sur le site en ligne. Toujours essayer avec `-Db ibragest_test`.
### Installation sur PC depuis le site (fait le 2026-12-16)
- Accueil, administrateur, site en ligne, PC Windows : encadré « Installer IbraGest sur ce PC ? » (« Plus tard » mémorisé par PC). Le bouton télécharge `IbraGest-Installation.cmd` (adresse du site + jeton de 2 h, usage unique). Le .cmd demande les droits administrateur, télécharge `install.ps1` (`/api/install/script`), qui télécharge l'application en .tar.gz (`/api/install/bundle`, archive écrite à la volée par `src/lib/tarStream.ts`, extraite par le `tar.exe` de Windows), puis la configuration `.env` (`/api/install/env`, consomme le jeton et enregistre le PC).
- **Un seul PC par magasin** (collection Atlas `_sync_installs`, ignorée par la synchro) : un autre PC est refusé (409) ; même nom de PC = réinstallation acceptée. Encadré vert « installé sur le PC X » avec « Libérer… » ; bandeau rouge pour tous sur le site en ligne : ne rien saisir.
- Dockerfile : l'image contient maintenant `sync-agent.mjs`, `start-app.mjs`, `rs-init.mjs` et `windows/install.ps1`.
- Vérifié : tsc, eslint, `next build` ; archive de l'application (2 884 fichiers, 40 Mo, chemins longs en PAX) extraite sans erreur par tar.exe de Windows, fichiers identiques ; routes sans jeton / sans session refusées (403 / 401). **Pas vérifié** : création et consommation du jeton avec une vraie base, le .cmd et l'installation complète, sur le site déployé.
- Prochaines étapes : `bash windows/build.sh` (ou `windows\build.ps1`) sur le poste qui a `.env.local`, copie de `dist/IbraGest-Windows` sur le PC, `installer.cmd` en administrateur (internet requis une fois), puis essai coupure / reprise.

## En attente de décision (ne rien développer avant accord)
- **Client sous Windows 7, coupures internet** : il utilise le site en ligne et ne peut pas vendre sans connexion. Deux options, à choisir après discussion avec lui :
  1. Passer le PC à Windows 10 (64 bits) et installer le mode hors ligne complet.
  2. Développer une caisse hors ligne dans le navigateur : ventes gardées en attente sur le PC, envoyées au retour d'internet. Caisse seulement, numéro de ticket provisoire, stock affiché = dernière connexion, ventes en attente perdues si les données de Chrome sont effacées.
- À demander au client : durée des coupures, caisse seule ou aussi factures et achats, RAM et 32 / 64 bits.
- **Travail à distance** (synchronisation dans les deux sens) : reporté.

## Fait le 2026-12-09
### Statistiques (`/statistiques`)
- Écran copié de Gesfots : Du / Au (aujourd'hui par défaut), onglets Liste Bon, Retour de vente, Sortie de stock, Achat, Retour d'achat, Entrée de stock, Générale.
- Tableau à en-tête teal (Liste Bon : Numéro, Date, Remise, Total, Versement, Rendu, Reste, Bénéfice), ligne **Somme**, puis 4 cadres : Chiffre d'affaire (bleu), Bénéfices (vert), Charges (rouge), Bénéfice net (violet).
- Bénéfice net = Bénéfices − Charges. Bénéfice / Bénéfices / Bénéfice net masqués sans le droit « prix d'achat ».
- Colonnes des autres onglets provisoires (pas de photo Gesfots) : à ajuster.

### Ventes
- `/ventes` = écran d'accueil façon Gesfots : 6 compteurs (ventes du jour, total du jour, clients, factures, devis, commandes), panneau « Vente » (clients, débiteurs, dettes, dernière vente), blocs **Client** (bleu) et **Vente** (rouge).
- L'ancienne liste des bons est à `/ventes/liste` (icône historique de la caisse, « Voir tout » du tableau de bord).
- **Modifier un bon validé** : crayon dans la liste ou « Modifier en caisse » sur le bon → le bon s'ouvre dans la caisse. Même numéro, stock et solde client recalculés. Droit : annulation des ventes. Pas pour les retours ni les bons annulés.
- Accueil : le cercle Vente ouvre `/ventes`, le cercle Caisse ouvre `/caisse` (liens inversés corrigés).

### Caisse
- Double-clic sur la désignation d'une ligne : nouveau nom pour ce bon seulement (droit prix). Le nom du bon est gardé quand on le rouvre.
- **Clic droit sur une ligne du panier** : quantité, prix, remise, désignation, fiche article, supprimer la ligne.
- Clic droit sur le champ client = menu client.
- Suppression d'une ligne (clic droit ou corbeille) et d'un client : **boîte de dialogue IbraGest** (`AppDialog`) avec Confirmer / Annuler.

### Clients / Fournisseurs
- Liste compacte : en-tête + indicateurs sur une bande (`ListHead`, `Kpi`), filtres dans la carte, en-tête de tableau fixe, Somme + pagination en pied.
- **Clic droit sur une ligne** : Modifier / Supprimer (boîte de dialogue ; refus expliqué si le client a des opérations, versements ou solde).
- Fiche (nouveau / modifier) : 3 blocs à bandeau — Identité (bleu), Crédit et tarif (rouge), Fiscalités (violet).

### Articles
- Même mise en page compacte que les clients (indicateurs, filtres dans la carte, tableau à en-tête fixe).

### Devis / commandes (`/ventes/documents/new`)
- Mise en page façon facture : blocs Client (bleu) et Document (rouge), lignes numérotées, cartes de totaux.
- **Client libre** sur un devis : nom, ICE, adresse, téléphone, tous facultatifs, imprimés sur le devis. Un devis à client libre ne peut pas devenir commande (la commande exige un client enregistré).
- Totaux : nombre d'articles, total remise, **Total H.T, TVA, Total TTC** (prix saisis TTC ; H.T = TTC / (1 + taux)).

### Factures (`/factures/new`)
- Même principe en indigo / bleu : blocs Client et Facture, Bons non facturés, Ajouter des articles, Articles de la facture.
- **Client libre** possible (articles ajoutés seulement, pas de bons) ; ses coordonnées s'impriment sur la facture. `Invoice.clientId` peut être vide.
- Totaux H.T / TVA / TTC calculés automatiquement.

### Dépenses
- En-tête compact (total et nombre du mois), blocs ① Type de charge, ② Montant et paiement, et **Dernières dépenses** (8, clic = modifier).

### À savoir
- Le taux de TVA vient de Paramètres (0 par défaut) : mettre **20** pour avoir TVA 20 % à l'écran et à l'impression.
- L'application reste en français (arabe masqué, choix du propriétaire).
- Ces changements ont passé tsc et eslint mais n'ont pas été vérifiés dans le navigateur.

## Fait le 2026-12-05
### Caisse
- Choix Ticket / Facture / BL : appliqué à la vente en cours (le document s'ouvre à la validation) ; panier vide = historique des documents du client.
- Bouton **Qté** (et Prix / Remise) : fenêtre de saisie avec pavé numérique quand rien n'est tapé sur le pavé.
- **Clic droit sur un article** de la liste : « Modifier le prix de vente » (fiche produit) ou « Modifier la quantité en stock » (mouvement « Correction caisse »). Droits : Créer / modifier les articles, Entrées / sorties de stock.
- **Menu « … » du client** (comme Gesfots) : Ajouter (le nouveau client est choisi au retour), Modifier, Supprimer (seulement sans ventes / versements / solde), Liste, Liste des bons, Versements, Crée une facture, Liste des factures.
- Listes déroulantes lisibles sous Windows (fond et texte des options explicites).

### Factures groupées
- `/factures/new` : client, bons non facturés à cocher, lignes ajoutées (douchette ou nom / référence), aperçu « Articles de la facture », numéro F{année}-xxxx à l'enregistrement.
- Depuis la caisse, « Crée une facture » envoie les articles du panier comme lignes modifiables (le panier est vidé).
- Les bons repris sont marqués (`invoiceId`) et ne reviennent plus ; les lignes ajoutées sortent du stock (motif « Facture N° … »), le solde client ne change pas.
- `/factures` : liste (par client ou toutes) ; impression `/imprimer-facture/[id]`.

### Impression A4 / A5 (facture, BL, avoir, bon de vente, devis)
- Noir et blanc, sans aplats (économie d'encre) ; logo et société en haut, titre + N° à droite.
- Infos sans cadre : Date, ICE Client (fiche client), Caissier sur le bon de vente.
- Tableau quadrillé ; Total H.T / TVA / Total TTC dans le même tableau, alignés sous P.U. et Montant ; montant en lettres dessous.
- Différences BL : « Livré à », N° BL, nombre d'articles, signatures livreur / client. Bloc Règlement / RIB retiré.
- Pied sur une ligne : Adresse | ICE | Téléphone.

### Utilisateurs et sécurité
- Permissions détaillées (groupes Caisse, Ventes et clients, Articles et stock, Gestion) : accès caisse, prix, remise, retour, ventes, annulation, clients, articles, stock, journal… appliquées au menu, au tableau de bord, aux pages (contrôle dans le layout) et aux actions serveur. Comptes existants : aucun accès retiré.
- Page **Changer mon mot de passe** (icône clé dans la barre du haut) pour chaque utilisateur.
- Compte administrateur renommé `bibliopro` (mot de passe communiqué au propriétaire, non stocké ici).

### Paramètres
- Taux de TVA libre (0 à 100 %) pour les factures (Paramètres › Impression › Facture).

### Interface
- Filtres compacts sur toutes les listes (composant `DateRange`) ; `.input` / `.btn` passés en `@layer components` pour que les classes utilitaires s'appliquent.
- Tableau de bord : logo Biblio Pro animé, compteurs centrés à largeur fixe.

### Déploiement
- Les commits sont poussés sur `ibragest-v1` et `main` ; le site se met à jour depuis `main` (Redeploy si besoin).

### En attente
- Remplacer produits / clients / fournisseurs / ventes par la sauvegarde Gesfots `sauv du 2026_12_05.rar` : l'archive doit d'abord être extraite (The Unarchiver ou `unrar`) ; sauvegarde de la base avant suppression.

## Fait le 2026-12-04
- Tiers : champs fiscaux séparés (RC, ICE, IF/AI, NIS, RIB), **Limite solde** (bloque le crédit en caisse), **Délai de paiement** (jours).
- **Journal de caisse** (`/journal`) : Caisse Total, entrées/sorties, filtre par période et type, impression.
- **Devis → Commande → Livraison (vente) → BL / Facture** (`/ventes/documents`) : le stock ne bouge qu'à la livraison.
- **Inventaire** (`/inventaire`) : brouillon puis validation qui corrige le stock (motif « Inventaire »).
- **Bon de réception** : prix HT, TVA du document (taux par défaut = paramètres), droit de timbre (0,25 % proposé en espèces, modifiable), mode de règlement ; le solde fournisseur reçoit le net à payer.
- **Commandes fournisseur** (`/achats/commandes`) : BCF- sans mouvement de stock, statuts en cours / réceptionnée / annulée ; « Réceptionner » pré-remplit le bon de réception et clôt la commande (transaction).
- **Fiche produit** : unité, TVA (%), prix du colis, quantité carton + « Calculer nbr Carton », signalisation (jours), image produit (réduite à 400 px).
- **Liste des produits** comme Gesfots : vues Liste / Fiches (image), colonnes Réf · CodeBarre · Libellé · Localisation · Qté · Prix d'achat · Valeur_Achat · Prix de vente · Valeur_Vente, filtres Stock disponible et Famille, recherche Par Nom / Code-barre / Référence, Imprimer, Modifier / Supprimer par ligne.
- **Fiche produit — onglet Informations** dans l'ordre de Gesfots : prix d'achat (fond jaune), prix de vente (fond vert), marge %, Famille en liste + ✖ (+ nouvelle famille), Qté par colis, Fournisseur.
- **Types de tarif** : onglet Tarif de la fiche produit (prix par type, création d'un type), Type de tarif sur le tiers, prix appliqué automatiquement en caisse et accepté sur devis / commandes (contrôle serveur).
- **Tiers** : liste en table comme Gesfots (Nom · Solde · Adresse · Téléphone · AjoutéPar · ModifiéPar, Somme, filtre Activité) ; case Fidélité.
- **Fidélité** : Paramètres « Solde Fidélité » / « Bonus Fidélité » ; un client fidèle gagne le bonus à chaque tranche achetée en caisse ; sur sa fiche : progression, bonus disponible, « Utiliser le bonus » = avoir sur le compte (versement « loyalty », exclu du journal de caisse).
- **Base de donnée** (onglet des Paramètres) : liste « sauv du AAAA_MM_JJ », Sauvegarder, Aperçu l'archive, Télécharger, Récupérer (sauvegarde de sécurité avant), Supprimer ; ☑ Sauvegarde automatique (1 par jour, 14 gardées). Stockage GridFS « backups ».
- **Paramètres** : RC, NIF/ICE, AI, NIS, RIB de la société (ligne fiscale des tickets / factures composée automatiquement), champ de recherche par défaut de la caisse (Code-barre / Désignation), papier ticket 50 mm (A5 et copies existaient déjà).
- **Règlements** (`/reglements`, bouton dans Clients / Fournisseurs) : Nom · Date · Montant · Mode · AjoutéPar · ModifiéPar · Date de modification ; totaux Standard / Retour (rendus sur ventes Retour) / Total ; filtres période et recherche.
- **Bon de réception** : impression A4 (N° · Désignation · Qté · Prix · Total, HT / TVA / TTC / timbre, payé / reste) ; modification (admin, même numéro, stock et solde corrigés de la différence) ; suppression (admin) qui retire le stock, corrige le solde fournisseur et rouvre la commande liée.
- **Achat comptoir** (`/achats/comptoir`) : écran caisse côté fournisseur (scan, pavé, Qte / Prix, ➕ / 🗑️, F1 / F11 / OFF) ; ☐ Retour = retour fournisseur (n° RF-, stock retiré, solde fournisseur réduit, remboursement en entrée de caisse ; statistiques et journal en tiennent compte).
- **Table des achats** : Numéro · Date · Fournisseur · Total · Versement · Reste · Bénéfice (attendu) + Somme ; filtres Fournisseur, Du/Au, Retour.
- **Types de tarif** : gestion dans Paramètres › Caisse et stock (ajouter, renommer, supprimer).
- **Paramètres** : onglets comme Gesfots — Paramètrage (société, affichage, caisse, fidélité, types de tarif), Impression (☐ Aperçu), Importation, Base de donnée.
- **Échéances** (`/echeances`) : FIFO des versements, en retard / bientôt (nbr de jours à signaler).

## Reste à faire (dans l'ordre)
(rien — toute la liste initiale est faite)

- **Type Document en achat comptoir** : Bon de réception / Bon d'achat, ouvert à l'impression après F1 (Bon de retour si Retour).
- **Import Gesfots** : `tools/gesfots_export.py` lit les .fic (produits, clients, fournisseurs, codes-barres en plus, historique des ventes) ; données chargées dans `ibragest` le 2026-12-04.

- **Format d'impression des tables** (Paramètres › Impression : A4 / Ticket) appliqué aux listes imprimées (Produits, Journal de caisse).
- **Papier à en-tête** sur tous les documents A4/A5 (vagues bleues, logo, pied adresse / tél / email).

## Écarts avec Gesfots (comparaison du 2026-12-04, à corriger)
- Achats : colonnes Remise / Rendu / Tarif non reprises (sans objet sur un achat).
- Gestion des lots : volontairement non construite — `Lot.fic` vide depuis l'installation (2021-07-07), jamais utilisée par la boutique (lots avec date d'expiration).

## Non testé
Build et TypeScript OK ; les nouveaux écrans n'ont pas encore été testés dans le navigateur.
