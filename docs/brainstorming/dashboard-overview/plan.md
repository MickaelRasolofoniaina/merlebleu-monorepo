# Pilotage : tableau de bord d'analyse de l'activité

Slug : `dashboard-overview`

Remplacer la page **Tableau de bord > Commandes** (volumes de commandes uniquement) par une page **Pilotage** à 4 onglets (Synthèse, Ventes, Finance, Production et stocks). Elle donne aux gérantes une vue globale de l'activité pour décider sur la production, les stocks et les flux financiers. La page **Aujourd'hui** ne change pas.

## Existant réutilisé

- Page actuelle et ses 4 widgets : [order-dashboard.html](../../../packages/merlebleu-app/src/app/features/dashboard/order/order-dashboard.html). La section « Aujourd'hui » de cette page fait doublon avec la page Aujourd'hui (supprimée).
- Service et controller du dashboard (sans `@Roles`) : [dashboard.service.ts](../../../packages/merlebleu-api/src/features/sale/dashboard/dashboard.service.ts), [dashboard.controller.ts](../../../packages/merlebleu-api/src/features/sale/dashboard/dashboard.controller.ts), module : [dashboard.module.ts](../../../packages/merlebleu-api/src/features/sale/dashboard/dashboard.module.ts).
- Plages de dates et schéma de requête : [dashboard.period.ts](../../../packages/merlebleu-api/src/features/sale/dashboard/dashboard.period.ts), [dashboard.dto.ts](../../../packages/merlebleu-shared/src/domain/sale/dashboard/dashboard.dto.ts).
- Encaissé, remboursements et dépenses payées déjà calculés par la Trésorerie (`ReceiptSummary`, mouvements) : [treasury.sql.ts](../../../packages/merlebleu-api/src/features/treasury/treasury.sql.ts), [receipt.ts](../../../packages/merlebleu-shared/src/domain/treasury/receipt.ts).
- Règles de la page Aujourd'hui (charges fixes non payées, gâteaux à préparer par forme) : `getTodayDetails` dans dashboard.service.ts.
- Rôles : `@Roles(UserRole.ADMIN, UserRole.PASTRY_CHEF)` comme [expense.controller.ts:24](../../../packages/merlebleu-api/src/features/expense/expense.controller.ts#L24).
- Composants : `StatCard` ([stat-card.ts](../../../packages/merlebleu-app/src/app/shared/components/stat-card/stat-card.ts)), `OrdersBarChart` (Chart.js piloté par le thème), `p-card`, barres horizontales de [today-dashboard.html:191-213](../../../packages/merlebleu-app/src/app/features/dashboard/today/today-dashboard.html#L191-L213).
- Menu : [app-layout.ts:63-74](../../../packages/merlebleu-app/src/app/app-layout.ts#L63-L74).
- Base : `synchronize: true`, lecture seule : aucune table ni colonne ajoutée.

## Synthèse

### Points compris
- C1 : la page Aujourd'hui reste inchangée.
- C2 : la page Commandes devient un tableau de bord de pilotage sur une période.
- C3 : usage par les gérantes, en revue hebdomadaire ou mensuelle.
- C4 : un seul sélecteur de période partagé, chargement par onglet.
- C5 : le CA est compté par date de livraison, l'encaissé par date d'encaissement (même règle que la Trésorerie).
- C6 : le résultat est global (encaissé − dépenses payées), sans marge par produit (pas de prix d'achat ni de lien recette ↔ article).
- C7 : trois axes visés : production, optimisation des stocks, flux financiers.

### Décisions
- D1 : page à onglets **Synthèse / Ventes / Finance / Production et stocks**, nommée **Pilotage**.
- D2 : Finance et Production et stocks réservés à `ADMIN` et `PASTRY_CHEF` (contrôle côté API). La caissière voit Synthèse et Ventes, sans encaissé, dépenses, résultat, reste à encaisser ni « À traiter ».
- D3 : couverture de stock = stock actuel ÷ consommation moyenne par jour sur les 30 derniers jours ; alerte sous 7 jours ; aucun nouveau champ.
- D4 : section « Aujourd'hui » supprimée de cette page.
- D5 : aucune migration, tout en lecture seule.
- D6 : un endpoint par onglet, types dans `@merlebleu/shared`. Les endpoints actuels sont conservés.
- D7 : **Facturé = commandes livrées** (statut `DELIVERED`, date de livraison dans la période). Le panier moyen = facturé ÷ nombre de ces commandes.
- D8 : **impayé = commande non annulée, livraison passée, solde > 0** ; ancienneté = jours depuis la livraison. « Reste à encaisser » utilise la même population.

### Hypothèses
- H1 : le nom de la page est « Pilotage », route `/dashboard/overview` ; `/dashboard/order` redirige vers elle.
- H2 : périodes Mois (défaut), Trimestre, Année, avec précédent/suivant ; comparaison avec la période équivalente précédente ; pas de plage libre.
- H3 : la caissière voit le facturé, le nombre de commandes, le panier moyen, la part Facebook et les répartitions des ventes. Le facturé était déjà visible par tous.
- H4 : « Gâteaux à préparer » = articles des commandes `TODO` dont la livraison tombe sur les 7 prochains jours.
- H5 : créneau chargé = livraisons par jour de la semaine et par tranche de 2 h de `deliveryStartTime` (8 h à 16 h).
- H6 : la Synthèse reprend les chiffres clés des autres onglets plus la zone « À traiter ».
- H7 : « Ingrédients à risque » = couverture < 7 j ou stock négatif ; couverture non calculable (aucune consommation) = « — », jamais « 0 j ».
- H8 : les 12 mois glissants incluent le mois courant (partiel) ; le dernier point est libellé comme tel.

### Améliorations
- Retenues : A1 top articles, formes, tailles et panier moyen ; A2 Facebook vs direct, retrait vs livraison, par boutique ; A3 jours et créneaux chargés ; A4 facturé / encaissé / dépenses / résultat sur 12 mois ; A5 dépenses par poste et fixes vs variables ; A6 impayés vieillis (0-7 j, 8-30 j, +30 j) ; A7 fournées par recette et consommation par ingrédient ; A8 couverture de stock et ingrédients à risque ; A9 charge à venir sur 7 jours ; A10 comparaison avec la période précédente ; A11 zone « À traiter » avec liens ; A12 liens vers les pages de détail.
- Rejetées : R1 annulations, remboursements, délai commande → livraison ; R2 encaissé par portefeuille et écarts de caisse ; R3 achats vs consommation ; R4 export Excel ou PDF.
- Reportée : marge par produit (nécessite prix d'achat et lien recette ↔ article).

### Points de vigilance
- V1 : nommer sans ambiguïté Facturé / Encaissé / Reste à encaisser.
- V3 : les endpoints actuels `orders-count`, `orders-amount`, `orders-by-type`, `orders-by-shape`, `order-list-summary` sont conservés (utilisés par d'autres écrans, notamment [list-order.ts](../../../packages/merlebleu-app/src/app/features/sale/order/pages/list-order/list-order.ts)).
- V4 : états vide, chargement et erreur sur chaque widget.
- V5 : commandes annulées exclues du CA ; remboursements déduits de l'encaissé, comme la Trésorerie.
- V6 : l'encaissé du Pilotage doit égaler le total de la page Recettes pour la même période (test).
- V7 : divisions par zéro (panier moyen, évolution vs période à 0) affichées « — », jamais NaN ou ∞.
- V8 : ingrédient jamais consommé : couverture « non calculable ».
- V9 : accessibilité : contrastes, valeur lisible en texte (pas seulement en couleur), mode clair et sombre.
- V10 : mobile : onglets défilables, cartes empilées, tableaux avec défilement horizontal propre.
- V11 : une requête par onglet, chargée à l'ouverture de l'onglet.
- V12 : base partagée entre worktrees : aucune colonne ni table ajoutée (un index serait un changement de schéma partagé : à éviter, les volumes sont faibles).
- V13 : commandes annulées non comptées dans le panier moyen.
- V14 : la caissière ne doit jamais recevoir de montants financiers sensibles : masquer côté API, pas seulement côté interface.
- V15 : fuseau et dates : toutes les bornes sont des chaînes `YYYY-MM-DD` sans fuseau, comme [dashboard.period.ts](../../../packages/merlebleu-api/src/features/sale/dashboard/dashboard.period.ts).

### Hors périmètre
Marge et coût de revient par produit, prix d'achat par ingrédient, seuil de stock saisi, lien recette ↔ article, export, plage de dates libre, annulations, remboursements, écarts de caisse, achats vs consommation, modification de la page Aujourd'hui.

## Maquettes finales

Écran unique « Pilotage » (4 onglets). Aperçu interactif (privé, potentiellement éphémère) : https://claude.ai/artifact/KXFnJxwMDPawcocMTX2VT2. Source : [overview.html](mockups/overview.html) (accès direct à un onglet par `#synthese`, `#ventes`, `#finance`, `#production`). Les PNG et le HTML du repo font foi.

**Synthèse** : ![synthese](mockups/overview-synthese.png)

**Ventes** : ![ventes](mockups/overview-ventes.png)

**Finance** : ![finance](mockups/overview-finance.png)

**Production et stocks** : ![production](mockups/overview-production.png)

Note : les maquettes dessinent les icônes en SVG (PrimeIcons ne peut pas se charger dans un artifact). L'implémentation utilise les icônes PrimeIcons de l'app. Une légère redondance « Ingrédients (Ingrédients) » dans la liste des postes de dépenses est à corriger : n'afficher la section que pour les postes de dépense « Courante », « Autres » et « Fixe ».

## Plan d'implémentation

### 1. `@merlebleu/shared`
Motivé par D1, D6, D7, A1 à A12, V3, V7.
- Dans `src/domain/sale/dashboard/` (à côté de [dashboard.ts](../../../packages/merlebleu-shared/src/domain/sale/dashboard/dashboard.ts)) : créer `overview.ts` et `overview.dto.ts`.
  - `OverviewPeriod` (`MONTH`, `QUARTER`, `YEAR`).
  - `OverviewComparison { current: number; previous: number }` (le front calcule le pourcentage ; division par zéro gérée côté UI).
  - Quatre réponses : `OverviewSummary`, `OverviewSales`, `OverviewFinance`, `OverviewProduction`, contenant les blocs des maquettes (KPIs, points de courbes, répartitions, impayés par tranche, lignes ingrédients avec `coverageDays: number | null`, éléments « À traiter » avec leur lien).
  - Les champs financiers de `OverviewSummary` sont `number | null` (null pour la caissière, V14).
- `overview.dto.ts` : `overviewQuerySchema` avec `period`, `year`, `month?` (1 à 12), `quarter?` (1 à 4), via `z.coerce`, comme [dashboard.dto.ts](../../../packages/merlebleu-shared/src/domain/sale/dashboard/dashboard.dto.ts). Exiger `month` pour `MONTH` et `quarter` pour `QUARTER`.
- Lancer `npm run generate:barrels`.
- Risque : ne modifier aucun type existant (rétro-compatibilité).

### 2. API (`@merlebleu/api`)
Motivé par C5, C6, D2 à D8, A1 à A12, V3 à V8, V11 à V15.
- Étendre `DashboardModule` ([dashboard.module.ts](../../../packages/merlebleu-api/src/features/sale/dashboard/dashboard.module.ts)) : ajouter les entités de production, stock et ingrédients (`ProductionSchema`, `StockEntrySchema`, `IngredientSchema`) et un `OverviewController` (`@Controller('dashboard/overview')`), plus un service par onglet (`overview-summary.service.ts`, `overview-sales.service.ts`, `overview-finance.service.ts`, `overview-production.service.ts`) pour ne pas grossir [dashboard.service.ts](../../../packages/merlebleu-api/src/features/sale/dashboard/dashboard.service.ts).
- Endpoints : `GET summary` et `GET sales` (tous les rôles authentifiés), `GET finance` et `GET production` avec `@Roles(UserRole.ADMIN, UserRole.PASTRY_CHEF)`. Validation Zod via `nestjs-zod` ; Swagger documenté.
- `summary` : pour la caissière, renvoyer `null` sur les champs financiers et omettre « À traiter » (V14). Lire le rôle depuis l'utilisateur de la requête (comme les guards existants, [auth.guard.ts](../../../packages/merlebleu-api/src/features/identity/auth/auth.guard.ts)).
- Règles de calcul :
  - Facturé = `SUM(totalAmount)` des commandes `DELIVERED` dont `deliveryDate` est dans la période (D7). Courbe journalière et hebdomadaire sur la même base.
  - Encaissé, remboursements et dépenses payées : réutiliser la logique de [treasury.sql.ts](../../../packages/merlebleu-api/src/features/treasury/treasury.sql.ts) (ne pas la dupliquer ; extraire une fonction partagée si besoin). Résultat = encaissé − dépenses payées.
  - Période précédente : même longueur (mois précédent, trimestre précédent, année précédente), calculée par une extension de `getPeriodRange` dans [dashboard.period.ts](../../../packages/merlebleu-api/src/features/sale/dashboard/dashboard.period.ts) (ajouter `QUARTER`).
  - Ventes : top articles (`order_items` groupés par type, quantité et somme), formes et tailles (commandes distinctes), origine (`isFromFacebook`), retrait vs livraison (`deliveryAddress` vide), frais de livraison, par boutique, grille jour × créneau (`EXTRACT(ISODOW)` et tranches de `deliveryStartTime`).
  - Finance : 12 mois glissants (facturé, encaissé, dépenses payées, résultat), dépenses par poste et fixes vs variables (section de catégorie, ingrédient, charge fixe), impayés par tranche (D8).
  - Production : fournées par recette, consommation par ingrédient (`production_consumptions`), achats (`stock_entries`), stock actuel, couverture sur 30 jours glissants (D3, H7), charge sur 7 jours (H4).
  - « À traiter » : ingrédients à risque, impayés de plus de 30 jours, charges fixes non payées (règle de `getTodayDetails`), charge de production.
- Risques : cohérence des dates sans fuseau (V15) ; ne pas compter deux fois les remboursements ; performance (une requête agrégée par bloc, pas de boucle N+1).
- Ordre : période étendue → services → controller → Swagger.

### 3. App (`@merlebleu/ui`)
Motivé par C2, C4, D1, D2, D4, A10 à A12, V1, V4, V7 à V10. Maquettes : ![synthese](mockups/overview-synthese.png) ![ventes](mockups/overview-ventes.png) ![finance](mockups/overview-finance.png) ![production](mockups/overview-production.png).
- Nouvelle route lazy-loaded `overview` dans [dashboard.routes.ts](../../../packages/merlebleu-app/src/app/features/dashboard/dashboard.routes.ts) ; `order` et le défaut redirigent vers `overview` ; mettre à jour la redirection de [app.routes.ts:9-13](../../../packages/merlebleu-app/src/app/app.routes.ts#L9-L13).
- Menu ([app-layout.ts:70-73](../../../packages/merlebleu-app/src/app/app-layout.ts#L70-L73)) : remplacer « Commandes » par « Pilotage » (`/dashboard/overview`).
- Page `features/dashboard/overview/` : composant conteneur avec `p-tabs` PrimeNG (nouveau pattern), sélecteur de période (`p-selectbutton` + flèches), un composant par onglet qui charge ses données à l'ouverture (signals, V11). Onglets Finance et Production masqués pour la caissière ; l'API reste la vraie protection (V14).
- Nouveaux composants de présentation (Tailwind uniquement, conformes à [angular.md](../../angular.md)) : `kpi-card` (variante de `StatCard` avec évolution ▲/▼, « — » si période précédente nulle, V7), `horizontal-bars` (extraction des barres de Aujourd'hui), `heatmap` jour × créneau, `line-chart` (calqué sur [orders-bar-chart.ts](../../../packages/merlebleu-app/src/app/features/dashboard/order/components/orders-bar-chart/orders-bar-chart.ts), couleurs selon `ThemeService`), `coverage-badge`.
- Réutiliser `DashboardService` ([dashboard.service.ts](../../../packages/merlebleu-app/src/app/features/dashboard/dashboard.service.ts)) en y ajoutant les 4 appels ; pas de `error` dans `.subscribe()` (règle `httpErrorInterceptor`).
- Supprimer `OrderDashboard` et ses composants devenus inutilisés (vérifier d'abord leurs usages, V3).
- États vide, chargement et erreur sur chaque carte (V4) ; onglets défilables et cartes empilées sur mobile (V10) ; valeurs lisibles en texte et contrastes clair/sombre (V9).
- Alertes et cartes : liens `routerLink` vers `/ingredient/summary`, `/sale/order/list`, `/expense/grid`, `/ingredient/production` (A11, A12).

### 4. Tests
- Jest (API) : un spec par service d'onglet avec jeux de données (commandes livrées, annulées, remboursées ; impayés aux 3 tranches ; ingrédient sans consommation ; stock négatif) ; spec de `getPeriodRange` pour le trimestre ; spec du schéma Zod (`month` requis pour `MONTH`, `quarter` pour `QUARTER`).
- Test de cohérence V6 : encaissé du Pilotage = total des Recettes sur la même période.
- E2E API : la caissière reçoit 403 sur `finance` et `production`, et des champs financiers `null` sur `summary`.
- Karma/Jasmine (app) : `kpi-card` (évolution, « — »), `coverage-badge` (rupture, à risque, ok, non calculable), visibilité des onglets selon le rôle, navigation de période.

### 5. Vérification
- `npm run lint`, `npm run build` (shared d'abord), `npm test`, `npm run test:e2e -w @merlebleu/api`.
- Test manuel : les 4 onglets en mode clair et sombre, sur mobile, avec chacun des 3 rôles ; comparer les chiffres du Pilotage avec Recettes (Trésorerie) et Aujourd'hui.
- Smoke test navigateur (skill `implement-feature`).

### Ordre d'exécution et dépendances
1. Shared (types, DTO, barrels) → 2. API (période, services, controller) → 3. App (service, composants, onglets, route, menu) → 4. Tests → 5. Vérification. L'API doit être livrée avant les onglets de l'app qui la consomment ; les composants de présentation (`kpi-card`, `heatmap`, `line-chart`) peuvent avancer en parallèle de l'API.

## Suite

Lancer le skill `implement-feature` avec ce plan.
