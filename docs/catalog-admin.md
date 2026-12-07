# Catalog Admin Studio — 0.8.2

Outil d'administration **local** séparé de GitHub Pages. Aucun compte distant, serveur, planificateur ou contrôle d'accès cloud. L'accès est celui de la session Windows ; ne pas distribuer les données privées ou les références d'autorisation. Le code est public, les données restent sur le poste.

## Windows
1. Télécharger le ZIP du dépôt, l'extraire entièrement.
2. Installer Python 3.10+ avec Tcl/Tk (installateur standard python.org), si absent.
3. Double-cliquer sur `CatalogAdmin.cmd`. Aucun npm nécessaire.
4. Ajouter les URL exactes des fiches ; elles restent désactivées tant que vous n'avez pas renseigné une autorisation et coché Activer. Les importations n'activent pas les nouvelles sources.
5. Pour une fiche HTML dont vous avez les droits, saisir l'enseigne et l'URL, puis Analyser un HTML local ; renseigner la date réelle du relevé.
6. Pour les sources autorisées, Lancer la collecte autorisée (1 à 20 fiches). Les protections V0.8.1 restent en place. Aucun accès marchand acquis.
7. Sessions et erreurs : sélectionner une session, lire le résultat et exporter son JSON. Les fichiers restent dans %LOCALAPPDATA%/Plankeo/CatalogAdmin/sessions.
8. Dans Plankeo : Bibliothèques > Enseignes & offres > Produits collectés à vérifier. Importer le relevé, vérifier et associer chaque candidat. Les doublons potentiels (URL, SKU ou EAN pour la même enseigne) sont signalés ; une mise à jour nécessite confirmation et revue complète. Un prix absent ou ancien n'est jamais appliqué automatiquement.

Le studio enregistre les sources et les sessions localement. Les offres et la file de revue restent dans le stockage du navigateur ; exporter les offres JSON pour les sauvegarder. La file accepte 500 candidats, le registre 500 URL. Pas de découverte de catégories, de collecte périodique ni de catalogue partagé. Tests synthétiques uniquement, aucune requête marchande en CI. Interface Tkinter et navigateur à qualifier visuellement sur Windows.
