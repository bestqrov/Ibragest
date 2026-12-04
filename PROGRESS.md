# IbraGest — avancement (comparé à DOCUMENTATION.md de Gesfots)

Dernière mise à jour : 2026-12-04

## Fait dans cette session
- Tiers : champs fiscaux séparés (RC, ICE, IF/AI, NIS, RIB), **Limite solde** (bloque le crédit en caisse), **Délai de paiement** (jours).
- **Journal de caisse** (`/journal`) : Caisse Total, entrées/sorties, filtre par période et type, impression.
- **Devis → Commande → Livraison (vente) → BL / Facture** (`/ventes/documents`) : le stock ne bouge qu'à la livraison.
- **Inventaire** (`/inventaire`) : brouillon puis validation qui corrige le stock (motif « Inventaire »).
- **Bon de réception** : prix HT, TVA du document (taux par défaut = paramètres), droit de timbre (0,25 % proposé en espèces, modifiable), mode de règlement ; le solde fournisseur reçoit le net à payer.
- **Commandes fournisseur** (`/achats/commandes`) : BCF- sans mouvement de stock, statuts en cours / réceptionnée / annulée ; « Réceptionner » pré-remplit le bon de réception et clôt la commande (transaction).
- **Fiche produit** : unité, TVA (%), prix du colis, quantité carton + « Calculer nbr Carton », signalisation (jours), image produit (réduite à 400 px).
- **Liste des produits** comme Gesfots : vues Liste / Fiches (image), colonnes Réf · CodeBarre · Libellé · Localisation · Qté · Prix d'achat · Valeur_Achat · Prix de vente · Valeur_Vente, filtres Stock disponible et Famille, recherche Par Nom / Code-barre / Référence, Imprimer, Modifier / Supprimer par ligne.
- **Fiche produit — onglet Informations** dans l'ordre de Gesfots : prix d'achat (fond jaune), prix de vente (fond vert), marge %, Famille en liste + ✖ (+ nouvelle famille), Qté par colis, Fournisseur.
- **Échéances** (`/echeances`) : FIFO des versements, en retard / bientôt (nbr de jours à signaler).

## Reste à faire (dans l'ordre)
1. Types de tarif (grilles de prix liées au client).
2. Fidélité (points, solde, bonus).
3. Sauvegarde / restauration de la base + sauvegarde automatique.
4. Paramètres : RC/ICE/AI/NIS/RIB de la société, champ de recherche par défaut, formats A5 / 50 mm, nombre de copies.

## Écarts avec Gesfots (comparaison du 2026-12-04, à corriger)
- Tiers : Type de tarif et ☐ Fidélité absents ; colonnes AjoutéPar / ModifiéPar et Somme des soldes en pied de liste.
- Règlements : pas de table globale des versements (Nom · Date · Montant · AjoutéPar · ModifiéPar, totaux Standard / Retour / Total).
- Achats : pas d'« Achat comptoir » (écran caisse côté fournisseur) ni de retour fournisseur ; table des achats sans Remise / Rendu / Bénéfice / Tarif ; Bon de réception ni modifiable ni supprimable, pas d'impression.
- Paramètres : onglets différents de Gesfots (Paramètrage, Impression, Importation, Base de donnée) ; manquent RC/NIF-ICE/AI/NIS/RIB société, champ de recherche par défaut, Solde/Bonus fidélité, gestion des lots, formats 80/50 mm et A5 des documents, format des tables.
- Sauvegarde de la base : absente.

## Non testé
Build et TypeScript OK ; les nouveaux écrans n'ont pas encore été testés dans le navigateur.
