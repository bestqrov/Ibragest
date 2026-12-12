# IbraGest — avancement (comparé à DOCUMENTATION.md de Gesfots)

Dernière mise à jour : 2026-12-12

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
