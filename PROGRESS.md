# IbraGest — avancement (comparé à DOCUMENTATION.md de Gesfots)

Dernière mise à jour : 2026-12-04

## Fait dans cette session
- Tiers : champs fiscaux séparés (RC, ICE, IF/AI, NIS, RIB), **Limite solde** (bloque le crédit en caisse), **Délai de paiement** (jours).
- **Journal de caisse** (`/journal`) : Caisse Total, entrées/sorties, filtre par période et type, impression.
- **Devis → Commande → Livraison (vente) → BL / Facture** (`/ventes/documents`) : le stock ne bouge qu'à la livraison.
- **Inventaire** (`/inventaire`) : brouillon puis validation qui corrige le stock (motif « Inventaire »).
- **Bon de réception** : prix HT, TVA du document (taux par défaut = paramètres), droit de timbre (0,25 % proposé en espèces, modifiable), mode de règlement ; le solde fournisseur reçoit le net à payer.
- **Échéances** (`/echeances`) : FIFO des versements, en retard / bientôt (nbr de jours à signaler).

## Reste à faire (dans l'ordre)
1. Commande fournisseur (sans mouvement de stock) → transformation en bon de réception.
2. Fiche produit : unité, TVA par produit, prix du colis, quantité carton, signalisation (jours), image.
3. Types de tarif (grilles de prix liées au client).
4. Fidélité (points, solde, bonus).
5. Sauvegarde / restauration de la base + sauvegarde automatique.
6. Paramètres : RC/ICE/AI/NIS/RIB de la société, champ de recherche par défaut, formats A5 / 50 mm, nombre de copies.

## Non testé
Build et TypeScript OK ; les nouveaux écrans n'ont pas encore été testés dans le navigateur.
