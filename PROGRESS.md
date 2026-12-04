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
