# WoodBuilder 0.4.1 — Materials & Hardware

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

## Prochaine version

V0.3 : amélioration du visualiseur, manipulation des assemblages et ergonomie de personnalisation. Optimisation des découpes après qualification de la géométrie.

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
