# Plankeo 0.10.0 — Smart Shopping & Affiliation

Version de développement d'un atelier de conception de meubles. Interface en français, responsive, sans compte ni serveur distant. **Ce n'est pas encore une application Android ni un plan de fabrication structurellement validé.**

## Démarrer sous Windows (sans Codex)

1. Installer Node.js 22 LTS ou plus récent si nécessaire (https://nodejs.org/).
2. Extraire entièrement le ZIP dans un dossier de travail.
3. Double-cliquer sur `Lancer-WoodBuilder.cmd` (ou lancer `npm start` depuis PowerShell dans le dossier).
4. Ouvrir `http://127.0.0.1:4173` dans un navigateur moderne. Garder la fenêtre de commande ouverte. `Ctrl+C` arrête le serveur.

Pour un clone GitHub, exécuter `npm install` puis `npm run build` avant le premier démarrage. Une distribution ZIP contenant `dist/` peut être lancée directement. Aucun port n'est exposé sur le réseau par défaut. Si le port est occupé, dans PowerShell : `$env:PORT=4174; npm start`, puis ouvrir l'adresse indiquée. Changer de port change l'origine du stockage local : les projets précédents ne sont pas supprimés, mais ne sont pas visibles sur la nouvelle origine.

## Démonstrateur GitHub Pages

Dans Settings > Pages, sélectionner GitHub Actions comme source. Le workflow compile et teste les sources sur Node.js 22, puis publie `dist/` si les tests réussissent. URL prévue : https://tbrassart.github.io/WoodBuilder/. Les projets sont stockés localement dans le navigateur, séparément de la version localhost.

## Développer

```powershell
npm install
npm test
npm start
```

`npm test` compile TypeScript et exécute les tests du moteur. `npm run build` compile le projet seul. `npm run dev` compile puis démarre le serveur (sans hot reload). Le dossier ne contient ni clé ni compte externe. Le dépôt de référence est https://github.com/TBrassart/WoodBuilder.

## V0.4.1 — ergonomie fabrication

- Quatre onglets (panneaux, matériaux, quincaillerie et courses) ; champs stylisés et tableaux adaptatifs sans défilement horizontal du module. Les listes natives restent pilotées par le système.

## Fonctionnalités

- 12 modèles paramétriques : bibliothèque, bureau, banc, meuble TV, table basse, table de chevet, meuble à chaussures, établi, étagère modulaire, placard, commode et coffre.
- Jusqu’à six colonnes et douze tablettes par colonne ; hauteur sous chaque tablette personnalisable par colonne (ex. `250,500;;-` : deux tablettes dans la première, automatique dans la deuxième, aucune dans la troisième). Fond rapporté de 3 à 25 mm pour les modèles compatibles. Tiroirs nominaux de 1 à 8.
- Cotations hors tout activables dans la vue assemblée ; dimensions issues de la géométrie. Export et import JSON avec conservation des projets existants et réattribution des identifiants en conflit.
- Visualisation de géométrie tridimensionnelle avec projection orthographique sur Canvas 2D ; rotation, zoom, vues face/côté, vue éclatée, sélection des pièces. Pas encore de rendu WebGL.
- Liste de débit groupée, surface nette, export CSV (point-virgule, BOM UTF-8).
- Création, modification, duplication, suppression et enregistrement local des projets. Quatre finitions visuelles, thème clair/sombre.
- Validation dimensionnelle, avertissements de fabrication. En cas de paramètres invalides, la dernière géométrie valide reste visible et l'export est verrouillé.

## Architecture

- `src/engine.ts` : types, catalogue, géométrie en millimètres, validation, nomenclature, sérialisation.
- `src/viewer.ts` : caméra, projection, dessin et sélection.
- `src/app.ts` : interface, événements, persistance, export.
- `public/` : HTML/CSS ; `dist/` : build prêt à lancer.
- `scripts/` : compilation et serveur statique local ; `tests/` : tests automatisés.

Le registre npm était inaccessible lors de la création de ce lot. Pour livrer un build réellement compilé, le socle utilise TypeScript natif et Canvas, sans dépendance d'exécution. React/Three.js/Capacitor envisagés initialement ne sont pas intégrés. Le moteur de calcul est indépendant du rendu afin de faciliter cette évolution. La décision de migration devra être revue avant la version Android.

## Limites importantes

- Les dimensions sont nominales, sans jeux d'assemblage, épaisseur des chants, trait de scie, quincaillerie, ni calcul de résistance. Le fond rapporté et les façades rapportées ajoutent leur épaisseur à la profondeur totale. Les tiroirs, portes et couvercles ne comprennent ni quincaillerie, ni jeux certifiés, ni animation d’ouverture. Les meubles hauts nécessitent notamment une vérification du risque de basculement ; le banc n'est pas certifié porteur.
- Les finitions sont des couleurs, pas une bibliothèque de matériaux physiques.
- La projection Canvas utilise un tampon de profondeur par pixel et masque les faces totalement couvertes en vue assemblée. Les modules compilés sont versionnés pour éviter les mélanges de versions en cache. Pas de pincement multitouch ni export 3D dans cette alpha.
- Les données sont stockées dans localStorage du navigateur pour l'origine locale ; effacer les données du site les supprime. Les sauvegardes JSON permettent de transférer les projets.
- Optimisation des coupes, PDF, assemblages détaillés, coûts, Android et monétisation ne sont pas encore implémentés.
- Compilation et 33 tests automatisés réussis lors de la livraison. Test Chromium isolé sur les modules compilés : catalogue, compartiments personnalisés, cotations, vue éclatée, commode et changement du nombre de tiroirs sans erreur JavaScript. Le test de navigation locale est bloqué par une politique administrateur ; la publication réelle et les performances mobiles restent à vérifier.

## Recette graphique V0.1

- [ ] L'application démarre, la bibliothèque initiale et ses 7 pièces s'affichent.
- [ ] Largeur 1000 mm, hauteur 1200 mm, profondeur 350 mm, épaisseur 18 mm : largeur des tablettes 964 mm.
- [ ] Une largeur invalide (0) affiche une erreur et désactive l'export ; remettre 1000 rétablit le fonctionnement.
- [ ] Activer le fond ajoute une pièce et affiche 356 mm de profondeur hors tout.
- [ ] La rotation, le zoom, les vues face/côté et la vue éclatée fonctionnent ; sélectionner une ligne surligne les pièces.
- [ ] Les finitions et le thème changent ; l'export CSV est lisible.
- [ ] Créer un bureau, le dupliquer et le supprimer ; recharger la page conserve les projets valides.
- [ ] Réduire la largeur de la fenêtre : l'interface reste utilisable.

## Roadmap commerciale et technique

Priorité : intégrer le catalogue marchand, le comparateur et les fonctions d'achat intelligent avant la publication commerciale V1.0 Android, sans rendre la conception, la fabrication ni la liste de courses dépendantes d'un service distant. Les intégrations marchandes et l'affiliation restent conditionnées aux accès et autorisations effectivement obtenus ; les solutions manuelles/importées constituent le mode de secours. La V1.0 doit inclure les trois modules fonctionnels, sans promettre de tarifs en direct ni de commissions pour les enseignes non connectées.

| Version | Lot | Périmètre |
| --- | --- | --- |
| 0.4.1 | Workshop UI | Livrée : ergonomie mobile des matériaux et de la quincaillerie |
| 0.5.0 | Cut Optimizer | Livrée : découpes par matériau, formats, trait de scie, marges, fil, chutes et coût des panneaux entiers |
| 0.5.1 | Cut Optimizer & Format Comparison | Livrée : placement compact et comparaison des formats commerciaux |
| 0.6.0 | Assembly Studio & Hardware Library | Livrée : catalogue de quincaillerie prédéfini et personnalisé, fiches techniques, recherche, affectations, assemblages et représentation 3D progressive |
| 0.7.0 | PDF & Cost Estimator | Plans, nomenclatures, instructions et devis indicatifs |
| 0.8.0 | Supplier Catalog | Catalogue d'offres distinct du catalogue technique, prix manuels/importés, enseignes, références, liens, dates de relevé et conditionnements |
| 0.8.1 | Catalog Engine | Collecteur local, sources autorisées et revue des données |
| 0.8.2 | Catalog Admin Studio | Administration locale, sessions et erreurs |
| 0.8.2.1 | Web Admin Studio | Interface et schéma préparés ; backend reporté en 0.10.1 |
| 0.8.3 | Automatic Product Matching | Suggestions locales explicables et validation manuelle |
| 0.8.4 | Price History | Historique des prix local et relevés successifs |
| 0.9.0 | Price Comparator | Connecteurs autorisés, comparaison de paniers, disponibilité et frais si accessibles, recalcul des découpes pour chaque format, optimisation mono/multi-enseigne |
| 0.9.1 | Mixed Format Optimizer | Optimisation des formats commerciaux combinés |
| 0.10.0 | Smart Shopping & Affiliation | Liens marchands, affiliation si acceptée, transparence des commissions, historique tarifaire et alertes optionnelles selon accès aux données |
| 0.10.1 | Backend, Supabase & Synchronisation | Reprise obligatoire avant V1 : projet dédié, Auth, RLS vérifiées, catalogue partagé, collecte distante autorisée, synchronisation ; qualification avant Android |
| 0.11.0 | Android | Packaging, persistance, ergonomie et qualification sur appareils, y compris les modules marchands |
| 0.12.0 | Monétisation & internationalisation | Achat Pro, traductions, conformité (dont données et liens affiliés) et préparation Google Play |
| 1.0.0-beta | Qualification finale | Tests fermés Android, non-régression, validation des parcours de conception, fabrication et comparaison |
| 1.0.0 | Google Play | Publication commerciale après qualification des lots précédents |

### Exigences Hardware Library (V0.6.0)

- Catalogue local réutilisable entre projets : vis, tourillons, confirmats, inserts filetés, boulons, écrous, rondelles, équerres, taquets, tasseaux, charnières, glissières, poignées, pieds, aimants, excentriques, lamelles et autres accessoires ; ajout/modification/duplication de références personnelles.
- Fiches par famille : dimensions, matière, finition, unité et conditionnement, prix facultatif, références fabricant et liens, paramètres de montage et de perçage lorsque documentés. Distinguer références génériques et produits réels.
- Recherche, catégories et filtres de compatibilité dimensionnelle ; affectation manuelle et suggestions modifiables selon le type de joint ou de meuble.
- Bibliothèque de géométries 3D paramétriques et placement progressif pour les familles prises en charge ; conserver séparation entre pièces de bois, accessoires et coûts.
- Liste de courses, exports et sauvegardes compatibles avec les articles de quincaillerie déjà enregistrés ; pas de migration destructive. Aucune certification de résistance ni garantie de compatibilité fabricant sans données documentées.
- Bibliothèque hors ligne, mobile-first, contrôles stylisés et aucun défilement horizontal imposé.

### Exigences comparateur (V0.8.0 à V0.10.0, avant V1.0)

- France en premier : étudier Leroy Merlin, Castorama, Brico Dépôt, ManoMano, Bricomarché, Mr.Bricolage, Weldom, Brico Cash, puis fournisseurs spécialisés (ex. Häfele) et Amazon. Aucun partenariat ni accès n'est acquis.
- Préférer API, flux d'affiliation, accords ou agrégateurs autorisés ; vérifier conditions de réutilisation, quotas, coût et couverture avant chaque intégration. Les API vendeurs ne constituent pas nécessairement des API de lecture de prix publiques. Pas de scraping non autorisé ni contournement de protections.
- Séparer caractéristiques techniques et offres marchandes : identifiant/EAN lorsque disponible, dimensions, épaisseur, qualité, unité, conditionnement, prix TTC, frais, vendeur, magasin/localité, stock si disponible, devise, URL, source et horodatage. Afficher les données manquantes ou périmées, ne jamais inventer un prix ou assimiler des produits non équivalents.
- Comparer le coût réel d'achat des panneaux entiers et des packs de quincaillerie, avec optimisation des découpes par format commercial, marges, trait de scie et fil. Comparer paniers complets auprès d'une enseigne et paniers mixtes ; distinguer livraison/retrait, nombre de magasins et frais connus ou inconnus.
- Prévoir saisie manuelle et fonctionnement local sans connexion ; éventuel service distant uniquement pour synchronisation/agrégation des tarifs, clés conservées côté serveur, cache et budget maîtrisé. Aucun secret dans GitHub Pages ou le client Android.
- Liens affiliés clairement signalés, classement indépendant des commissions ; vérifier l'éligibilité des applications mobiles et comparateurs. Les revenus, accès, stocks et actualisation ne sont pas garantis.

### 0.3.0 — Interactive 3D Studio
- Rotation horizontale corrigée, zoom tactile à deux doigts, vues haut/dos.
- Rendu WebGL natif avec profondeur matérielle et fallback Canvas.
- Isolation, ouverture illustrative des portes/tiroirs, veinage procédural, déplacement de tablette au relâchement.
- Les poses d'ouverture ne sont pas des dimensions de fabrication et les quincailleries ne sont pas calculées.

### 0.4.1 — Materials & Hardware
- Bibliothèque de dix références indicatives, références personnalisées par projet (format, épaisseur, couleur, prix, fil). Les prix sont non renseignés par défaut.
- Affectation à un panneau, à la sélection 3D ou à tous les panneaux compatibles ; les couleurs se reflètent dans les deux moteurs de rendu, le fil orienté dans WebGL. Épaisseur incompatible ignorée ou affectation retirée après modification de la géométrie.
- Quatre chants paramétrables, longueur nette et coût optionnel. Pas de modification des dimensions de coupe pour compenser les chants.
- Quincaillerie manuelle, suggestions indicatives selon le modèle, quantités et prix modifiables. Pas de placement 3D ni validation des assemblages.
- Liste de courses, coût surfacique net, borne inférieure de panneaux par surface et contrôle du format/fil. Ce n’est ni un plan de découpe ni un devis d’achat ; le nombre exact de panneaux et les chutes relèvent de la V0.5.
- Export CSV détaillé par panneau et liste de courses, données intégrées aux sauvegardes JSON.
- 50 tests automatisés (39 précédents + 11 nouveaux). Parcours Chromium isolé 1280×900 et 390×844, Canvas, stockage simulé, export intercepté ; navigation locale et WebGL bloqués dans l’environnement de test.

### 0.5.0 — Cut Optimizer
- Optimiseur local par matériau, huit essais heuristiques guillotine, trait de scie décimal, marge par bord, rotation libre et respect du fil imposé.
- Plans par panneau, séquence de coupes intérieures, pièces non affectées/non placées, surfaces et chutes réutilisables selon seuil ; pas de garantie d'optimalité globale, ni gestion du stock de chutes existant.
- Coût des panneaux entiers, total connu avec chants et quincaillerie, prix manquants explicitement signalés ; exports découpe et achats optimisés CSV.
- Réglages sauvegardés par projet, invalidation des plans après modification, interface mobile-first sans défilement horizontal du module.
- 61 tests automatisés réussis localement ; parcours Chromium isolé aux largeurs 320/390/768/1280 px, thèmes clair et sombre, exports interceptés, stockage simulé.
- Prochain lot : 0.6.0 Assembly Studio & Hardware Library.

### 0.5.1 — Cut Optimizer & Format Comparison
- 48 essais guillotine déterministes : ajout de parcours compacts par rangées/colonnes et variantes de division. Classement par pièces non placées, nombre de panneaux, encombrement des pièces, grande chute et surface réutilisable ; aucune garantie d'optimalité globale.
- Régression : 15 pièces identiques de 200 × 280 mm sur panneau 1500 × 1000 mm, marge 5 mm et trait 3 mm : cinq colonnes de trois, chute pleine hauteur 475 × 990 mm. Cas synthétique, les dimensions du signalement ne sont pas connues.
- Comparateur par matériau et épaisseur : référence actuelle et jusqu'à 30 formats alternatifs par projet, prix facultatifs par panneau entier, perte totale, perte non réutilisable, chutes, nombre de panneaux et coût. Plans incomplets non classés, prix manquants exclus du classement prix. Les essais ne mélangent pas plusieurs formats dans un même groupe.
- Visualisation et export d'un format testé sans modifier les références de matériaux ; les autres groupes conservent leur format. Formats alternatifs conservés dans le projet et les sauvegardes JSON. Tarifs manuels uniquement.
- 65 tests automatisés réussis localement, parcours Chromium isolé 320/390/768/1280 px en thèmes clair/sombre sans débordement horizontal du module ni erreur JS ; stockage simulé et exports interceptés, aucun test sur smartphone physique.

### 0.6.0 — Assembly Studio & Hardware Library
- 25 références génériques (17 familles représentées), création, duplication, modification, suppression, recherche et filtres. Bibliothèque personnelle locale réutilisable entre projets, export/import JSON séparé ; références et prix des jonctions enregistrés en instantanés. Tarifs manuels par unité, conditionnements informatifs.
- Détection géométrique des surfaces de contact entre panneaux rectangulaires. Configurations manuelles des jonctions face-chant avec vis, confirmats et tourillons, quantité et retrait, contrôles géométriques de diamètre, espacement et pénétration. Les autres familles restent ajoutables aux achats sans perçage automatique.
- Points de perçage nominaux exportables en CSV, axes XYZ et origine min. du panneau ; diamètre des avant-trous/fraisage de vis à définir selon fabricant, colle et jeux non modélisés. Aucun dimensionnement mécanique, aucune validation de résistance ni garantie de compatibilité inter-accessoires. Les repères de fixation sont projetés en rayons X dans la vue assemblée, pas des maillages détaillés.
- Quantités automatiques ajoutées aux listes de courses et au Cut Optimizer sans modifier les lignes manuelles. Les jonctions devenues incompatibles restent visibles et sont exclues des achats calculés ; les coûts sont alors partiels. Éviter la double saisie avec les lignes manuelles.
- Huit tests unitaires dédiés réussis localement avec interfaces de type isolées ; compilation et tests de l'ensemble du dépôt confiés au pipeline GitHub. Interface non qualifiée sur smartphone physique.

### 0.6.1 — Fixation Preview
- Bouton Fixations : aperçu géométrique indicatif en l’absence de jonctions enregistrées, sans mutation du projet, perçages ni achats. Repères enregistrés prioritaires, état vide/invalide explicite et accès direct aux jonctions.
- Aperçu ponctuel d’une jonction avant enregistrement ; retour à la vue assemblée et repères renforcés. Suggestions non certifiées : vérifier collisions entre fixations, résistance et documentation fabricant.

### 0.6.2 — Plankeo / General Libraries & Collision Checks
- Identité visuelle Plankeo : logo fourni, favicon et en-tête ; dépôt, URL et clés de stockage historiques conservés.
- Bibliothèques générales matériaux/quincaillerie dans la navigation sous Mes projets. Migration locale non destructive des matériaux personnalisés existants ; copies projet conservées, éditions du catalogue versionnées par nouvel identifiant. Import/export JSON distincts. Les références génériques seront reliées à des offres marchandes distinctes à partir de la V0.8.0.
- Détection conservative de collisions entre volumes nominaux de fixations (segments axis-alignés épaissis au rayon) ; repères rouges, blocage des nouvelles configurations conflictuelles et exclusion des jonctions invalides des achats et perçages. Pas de validation mécanique, ni collision avec accessoires non modélisés.
- Validation groupée des nouvelles propositions compatibles avec essais de retraits et références ; ne modifie pas les jonctions déjà enregistrées, signale les autres à traiter.

- Le catalogue des modèles de meubles rejoint les bibliothèques générales. Les articles de quincaillerie provenant du catalogue conservent `referenceId` (facultatif, rétrocompatible) pour les futurs rapprochements marchands. Les références génériques ne constituent pas encore des produits de magasins.

### 0.7.0 — Plankeo PDF & Cost Estimator
- Dossier HTML A4 autonome, impression/enregistrement PDF via le navigateur (pas de générateur PDF binaire ni de service distant). Logo embarqué si disponible, couverture, vues orthographiques cotées, perspectives et vue éclatée indicatives, nomenclature par pièce, plans et coupes guillotine, perçages validés, contacts à revoir, préparation du montage, achats et budget.
- Reprend le plan affiché, y compris l'essai commercial, ou recalcule les formats de référence avec les réglages courants. Frais de livraison, consommables et réserve sur le sous-total connu, facultatifs et non persistants. Indication explicite des plans et coûts partiels ; aucun devis certifié. Pas de garantie mécanique, pas d'instructions de montage spécifiques certifiées.
- Prochain lot : 0.8.0 Supplier Catalog.

- Lien du dossier invalidé après modification du plan (y compris changement de format alternatif), des données du projet ou des frais. Numéros des pièces dans la vue éclatée et dimensions des chutes réutilisables dans les plans.

### 0.8.0 — Supplier Catalog
- Audit des 21 enseignes et fournisseurs français, daté du 7 décembre 2026 ; statuts et sources accessibles dans Bibliothèques > Enseignes & offres. Aucun connecteur authentifié ni flux live activé. ManoMano/Awin est le premier candidat ; Leroy Merlin/Affilae est réservé à l'influence et nécessite un accord spécifique pour Plankeo. API vendeurs non assimilées à des API de lecture publique.
- Offres réelles saisies manuellement ou importées au format JSON Plankeo, distinctes des références techniques générales : lien HTTPS, identifiant, SKU/EAN, vendeur/localité, date, prix TTC par lot, conditionnement, dimensions commerciales, disponibilité et livraison déclarées. Correspondance technique manuelle et instantané conservé ; références supprimées/modifiées signalées. Aucun tarif inventé. Catalogue local (2 000 offres), import/export et validation de schéma, aucun secret client.
- Prix ramené à l’unité et fonction de coût par lots entiers, à exploiter dans la V0.9.0. Pas encore d'application des offres au Cut Optimizer, ni de comparaison de panier. Import JSON local uniquement, aucun adaptateur Awin testé. Voir docs/supplier-audit.md.

### 0.8.1 — Catalog Engine
- Collecteur Python autonome JSON-LD hors ligne ou HTTPS sur fiches autorisées, quatre domaines pilotes, manifeste désactivé par défaut, robots.txt et arrêt en cas d’erreur. Aucun catalogue réel collecté ni source activée.
- Import de candidats temporaires dans Enseignes & offres, revue manuelle avant création d’une offre, provenance de collecte conservée ; prix inconnus non inventés. Voir [documentation](docs/catalog-engine.md). Qualification des sources et collecte réelle à faire avant automatisation.

### 0.8.2 — Catalog Admin Studio
- Studio Tkinter local Windows, lancement CatalogAdmin.cmd (Python 3.10+ avec Tk), registre de sources, import désactivé, export manifeste, analyse HTML et collecte autorisée en tâche locale, historique des sessions et erreurs, export de relevés. Données dans LOCALAPPDATA, aucun serveur ni accès administrateur cloud.
- File de candidats persistante côté navigateur (500), fusion par identifiant et date, signalement de doublons potentiels URL/SKU/EAN par enseigne, revue explicite avant création ou actualisation. Aucun prix appliqué automatiquement. Voir [documentation](docs/catalog-admin.md).

### V0.8.2.1 — Web Admin Studio & Backend
- Interface d'administration GitHub Pages, connexion Supabase par compte autorisé, sources privées, sessions, transfert vers revue locale, publication/retrait des offres, import du catalogue partagé. Schéma SQL RLS à appliquer dans un projet dédié. Aucune clé secrète côté client. Version npm valide : 0.8.2-web.1.
- Backend non provisionné ; voir [procédure](docs/web-admin.md). Pas de création de compte, de collecte distante active ni de qualification RLS live dans ce commit.

- Workflow manuel de collecte distante fourni, compte collecteur distinct et secrets GitHub non configurés. Les sessions restent privées. Aucun service_role, aucun artefact public, aucune programmation de collecte.

### 0.8.3 — Automatic Product Matching
- Moteur heuristique local sans IA distante : normalisation des accents, décimales et unités, familles, essences, épaisseur, dimensions de certaines fixations, indice explicable et filtres de la file. Les incompatibilités explicites reconnues sont exclues. Une suggestion reste une piste, jamais une équivalence certifiée ou une association enregistrée automatiquement. Formats du titre proposés après sélection et à confirmer ; aucun conditionnement déduit.
- Supabase reporté au lot 0.10.1, obligatoire avant V1.0 ; menu Administration et import partagé masqués temporairement. Code, schéma SQL et workflow manuel conservés sans activation. Aucun appel réseau nécessaire pour le matching. Aucun catalogue réel collecté. Voir docs/product-matching.md.

### 0.8.4 — Price History
- Historique local par offre et contexte commercial (enseigne, vendeur, magasin, SKU/EAN, URL, référence technique, dimensions et conditionnement). Migration du prix existant à sa date réelle ; relevés nouveaux lors de l'enregistrement/import d'offres, pas de prix inventés. Une date par série, corrections explicites et prix nuls non substitués à un prix connu.
- Dernier prix connu conservé en cas de relevé ancien ou sans prix du même contexte ; aucune actualisation artificielle de date. Graphique, périodes, min/max/moyenne, variation absolue/relative, indicateur >30 jours, export CSV et import/export JSON avec refus des conflits. Les offres supprimées conservent leurs séries jusqu'à suppression explicite. Stockage local borné, sans synchronisation ni alertes automatiques. Supabase reste en V0.10.1 avant V1. Voir docs/price-history.md.

### 0.9.0 — Price Comparator
- Comparaison locale depuis le projet actif : rapprochement strict des références techniques, recalcul guillotine des formats marchands, achat de lots entiers et regroupement des besoins de quincaillerie. Paniers mono-enseigne et multi-enseignes, classement des paniers chiffrés hors livraison, sous-totaux incomplets distincts, frais de livraison renseignés non consolidés et estimation locale des chants. Filtre des tarifs >30 jours, dates futures et stock indisponible ; stock inconnu signalé ou exclu sur demande.
- Détail des achats, références produit, surplus, rendement, chutes, export CSV achats et découpes ; invalidation lors des modifications du projet/catalogue/réglages. Un format/offre par besoin, pas d'optimisation mixte de formats ni de livraison globale. Limite de 60 formats distincts par calcul. Aucun prix live et aucune modification du projet ou du plan PDF. Supabase reporté à 0.10.1 avant V1. Voir docs/price-comparator.md.

### 0.9.1 — Mixed Format Optimizer
- Recherche mixte guillotine sur offres compatibles à prix connu (48 stratégies par besoin/panier), lots entiers et coût marginal, choix du meilleur résultat face au format unique ; à coût égal, surface achetée moindre. Filtre activable, baseline et économie affichées, couverture par besoin corrigée, aperçu par panneau, CSV par offre. Limites : 24 offres et 120 pièces par matériau/panier pour la recherche mixte, fallback format unique signalé ; 60 formats distincts pour le comparateur existant. Heuristique sans garantie d'optimalité globale ; aucun mélange d'épaisseurs, aucune consolidation des livraisons. Supabase reporté à 0.10.1 avant V1. Voir docs/mixed-formats.md.

### 0.10.0 — Smart Shopping & Affiliation
- Shopping Studio : sélectionner un panier optimisé, sauvegarde locale par projet, liste groupée par enseigne/vendeur/magasin, achats cochés, dépenses réelles saisies, budget cible, retrait/livraison/mixte et frais saisis manuellement. Indications de baisse sur nouveaux relevés récents du même contexte, sans modification silencieuse du panier. Import/export JSON et CSV. Dossier A4 optionnel sur le panier, recalcul des plans par offre sans dépasser les quantités initiales ; projet modifié ou recalcul impossible bloque ce scénario. Liens directs par défaut et registre vide d'affiliation approuvée avec divulgation. Aucun programme affilié activé.
- Supabase, authentification, synchronisation et collecte distante restent obligatoires en 0.10.1 avant V1. Données locales uniquement. Voir docs/smart-shopping.md.

### 0.10.1-alpha.1 — Backend & official libraries
Projet Supabase Plankeo dédié configuré (clé publishable uniquement), schéma catalogue appliqué, bibliothèque officielle initialisée à partir des 10 matériaux et 25 références de quincaillerie existants. Lecture distante validée côté client, cache local et fallback intégré. Les références historiques restent immuables ; les nouvelles références matériau sont copiées au projet à l'affectation. Les personnalisations et projets restent locaux. Administration web et import explicite des offres réactivés. Compte admin et collecteur non créés ; historique distant et synchronisation privée restent à livrer avant V1. Voir docs/official-library.md.

### 0.10.1-alpha.2 — Authentication & User Management
- Mon compte : connexion email/mot de passe pour comptes provisionnés, profil privé, rôle utilisateur/admin/collecteur lu côté serveur, déconnexion et expiration. RLS profils propriétaire ; administration distincte. Inscription publique et récupération de mot de passe différées avant ouverture. Aucun compte créé automatiquement.
- Autorisation de correction des payloads techniques par admin pendant alpha (ID inchangé, pas de suppression). Moteur matériaux actualisé, copies dans les projets prioritaires. Versionnement avant V1. Voir docs/accounts.md.

### 0.10.1-alpha.3 — Library Admin Studio
- Gestion web des matériaux et quincaillerie officiels : recherche, filtres, formulaires, ajout, duplication, correction, export JSON, import additif avec prévisualisation. Validation PostgreSQL, révision optimiste, RLS admin, aucun effacement. 35 références existantes conservées. Compte admin provisionné séparément ; aucune inscription publique activée. Voir docs/official-library.md.

### 0.10.1-alpha.4 — Cloud Catalog & Price History
- Catalogue partagé chargé au démarrage et à l'ouverture des offres, actualisation explicite, cache local séparé. Offres partagées en lecture seule, offres personnelles conservées ; les IDs partagés priment dans le comparateur et Shopping Studio. Retraits appliqués à la prochaine actualisation réussie. Historique central par contexte/date, conservé côté serveur lors des relevés administrateur ; lecture publique du contexte publié actuel, jusqu'à 365 relevés, historique local distinct. Conservation du dernier prix connu pour relevés anciens ou incomplets, stock indisponible nouvellement signalé honoré. Publication/retour de publication et corrections avec contrôle de concurrence. Aucun catalogue réel collecté. Voir docs/cloud-catalog.md.

### 0.10.1-alpha.5 — Catalog Collection Engine
- Import privé CSV normalisé de flux autorisés, modèle CSV, revue des candidats avec liens produits et journal des erreurs, planification GitHub opt-in (variable absente par défaut). Le collecteur conserve ses droits limités et ne publie aucune offre. Voir docs/collection-engine.md.

### 0.10.1-alpha.5.1 — Advanced Scraping Engine
Extraction JSON-LD et fallback meta HTML produit, indices de dimensions/conditionnement/prix barré, contradictions, prix expirés, diagnostics HTTP, temporisation configurable, découverte bornée de pistes par sitemap ou liste HTML autorisée et import privé désactivé. Voir docs/advanced-scraping.md.

### 0.10.1-alpha.5.2 — Catalog Enrichment & Quality
- Référentiel nominal : seed additif de 690 références génériques (725 avec les 35 historiques), sans prix ni référence fabricant, aucune disponibilité réelle alléguée. Catalogue officiel paginé côté API, filtres matériaux/familles/épaisseurs, pagination des listes utilisateur et admin. Rapprochement amélioré des variantes MDF/OSB, finitions et inserts ; toujours revue manuelle. Voir docs/catalog-enrichment.md.

### 0.10.1-alpha.6 — Cloud Projects & Shopping Sync
- Demandes de collecte privées et états dans l'administration ; traitement GitHub manuel ou cron opt-in. Compte collector/secrets et sources autorisées requis. Espace privé par compte : comparaison, fusion additive explicite des projets/achats/bibliothèques, révision optimiste et export de secours. Pas de synchronisation automatique ni propagation des suppressions. Voir docs/collection-queue.md et docs/workspace-sync.md.

### 0.10.1-beta.1 — Security & Integration
- Consolidation RLS et index, validation des espaces privés, séparation logique des données locales par compte avec migration invitée explicite, résolution individuelle des conflits, durcissement des sessions et CSP. Collecte et inscriptions publiques non activées ; qualification GUI et réglages Auth à vérifier. Voir docs/beta-security.md.

### V0.10.1 — Stable (pilote privé)
- Beta.1 : recette utilisateur 24/24 ; consolidation backend sans changement des droits ni des données marchandes. Export/restauration complète des neuf clés privées, validation, contrôle des modifications intervenues et tentative de rollback. Fonctionne hors connexion. Documentation de récupération et préparation Android : docs/recovery.md et docs/android-roadmap.md. Stable du socle, pas publication publique ; collecteur non configuré, Auth public et tests multi-comptes restent à qualifier.

### V0.11.0-alpha.1 — Android Foundation
- Capacitor 8.6.3, build embarqué, SDK 36, minimum API 24, workflow APK debug et vérification de l'archive. Voir docs/android-foundation.md. Qualification sur téléphone et signature release à venir.
