# WoodBuilder 0.1.0 — Alpha

Première fondation locale d'un atelier de conception de meubles. Interface en français, responsive, sans compte ni serveur distant. **Ce n'est pas encore une application Android ni un plan de fabrication structurellement validé.**

## Démarrer sous Windows (sans Codex)

1. Installer Node.js 22 LTS ou plus récent si nécessaire (https://nodejs.org/).
2. Extraire entièrement le ZIP dans un dossier de travail.
3. Double-cliquer sur `Lancer-WoodBuilder.cmd` (ou lancer `npm start` depuis PowerShell dans le dossier).
4. Ouvrir `http://127.0.0.1:4173` dans un navigateur moderne. Garder la fenêtre de commande ouverte. `Ctrl+C` arrête le serveur.

La distribution `dist/` est déjà compilée : aucun `npm install` n'est nécessaire pour l'essayer. Aucun port n'est exposé sur le réseau par défaut. Si le port est occupé, dans PowerShell : `$env:PORT=4174; npm start`, puis ouvrir l'adresse indiquée. Changer de port change l'origine du stockage local : les projets précédents ne sont pas supprimés, mais ne sont pas visibles sur la nouvelle origine.

## Démonstrateur GitHub Pages

Dans Settings > Pages, sélectionner GitHub Actions comme source. Le workflow compile et teste les sources sur Node.js 22, puis publie `dist/` si les tests réussissent. URL prévue : https://tbrassart.github.io/WoodBuilder/. Les projets sont stockés localement dans le navigateur, séparément de la version localhost.

## Développer

```powershell
npm install
npm test
npm start
```

`npm test` compile TypeScript et exécute les tests du moteur. `npm run build` compile le projet seul. `npm run dev` compile puis démarre le serveur (sans hot reload). Le dossier ne contient ni clé ni compte externe. Le dépôt de référence est https://github.com/TBrassart/WoodBuilder.

## Fonctionnalités

- Bibliothèque, bureau, banc paramétriques ; largeur, hauteur, profondeur, épaisseur, tablettes pour la bibliothèque, fond rapporté 6 mm optionnel.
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

- Les dimensions sont nominales, sans jeux d'assemblage, épaisseur des chants, trait de scie, quincaillerie, ni calcul de résistance. Le fond rapporté ajoute 6 mm à la profondeur totale. Les meubles hauts nécessitent notamment une vérification du risque de basculement ; le banc n'est pas certifié porteur.
- Les finitions sont des couleurs, pas une bibliothèque de matériaux physiques.
- La projection Canvas utilise un tri des faces par profondeur moyenne : des recouvrements visuels peuvent apparaître sous certains angles. Pas de pincement multitouch, cotations sur la géométrie ni export 3D dans cette alpha.
- Les données sont stockées dans localStorage du navigateur pour l'origine locale ; effacer les données du site les supprime. Aucun export de sauvegarde intégrale pour l'instant.
- Optimisation des coupes, PDF, assemblages détaillés, coûts, Android et monétisation ne sont pas encore implémentés.
- Compilation et 13 tests unitaires réussis lors de la livraison. Le test Chromium a été bloqué à la navigation locale par une politique administrateur de l'environnement ; le rendu et les interactions n'ont donc pas été qualifiés graphiquement.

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

V0.2 : enrichissement du moteur et du catalogue, paramètres de construction plus fins, cotations, contrôle géométrique, puis optimisation de découpe. Ne pas élargir le périmètre avant la qualification du socle.
