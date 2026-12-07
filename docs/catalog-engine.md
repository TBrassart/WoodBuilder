# Catalog Engine V0.8.1

Collecteur Python 3.10+ sans dépendance, indépendant de GitHub Pages. Sources pilotes : Castorama, Brico Dépôt, Leroy Merlin, ManoMano. Aucune source live activée et aucun catalogue marchand fourni. ManoMano interdit explicitement la collecte automatisée dans ses CGU ; privilégier un flux autorisé. Les autres sources nécessitent qualification de leurs conditions et droits de réutilisation. Voir docs/supplier-audit.md.

## Mode hors ligne
Après obtention licite d'une fiche HTML dont l'utilisation est autorisée :
```
python scripts/catalog_collect.py html --supplier castorama --url "https://www.castorama.fr/URL-DE-LA-FICHE" --file fiche.html --observed 2026-12-07 --out candidats.json
```
Utiliser l'URL et la date réelles. Le collecteur extrait uniquement un produit JSON-LD non ambigu et un prix EUR issu d'une offre unique. Pas de prix inventé, ni déduction de quantité, dimension, TVA, frais ou équivalence. Si la page ne contient pas les données attendues, la collecte échoue.

## Mode HTTPS
Copier scripts/catalog-sources.example.json vers un fichier local. Supprimer les entrées inutilisées, renseigner des URL de fiches exactes, une référence d'autorisation vérifiable et activer seulement les sources autorisées. Le champ permission est déclaratif et ne remplace pas l'autorisation réelle.
```
python scripts/catalog_collect.py live --manifest sources-local.json --out candidats.json
```
20 fiches maximum par exécution, domaine marchand exact, HTTPS, robots.txt requis, délai minimal 5 s par domaine, arrêt du domaine sur refus/erreur, pas de redirections, pas de connexion authentifiée, pas de proxy ni contournement. Analyse robots volontairement conservatrice ; aucun crawl de catégories ni tâche planifiée. Ne pas utiliser sur une source qui interdit l'extraction. Les sorties partielles enregistrent les erreurs sans remplacer des prix existants.

## Revue dans Plankeo
Bibliothèques > Enseignes & offres > Produits collectés à vérifier > Importer un relevé de collecte. Chaque candidat reste temporaire jusqu'à la confirmation manuelle des caractéristiques, du prix TTC du lot, du conditionnement et de la référence technique. La file est remplacée par chaque import et disparaît au rechargement. Conserver le JSON de collecte. Une offre revue garde sa provenance scrape-reviewed. Ne pas créer de doublons lors des relevés suivants : les mises à jour automatiques, l'historique et le rapprochement sont réservés aux prochains lots.

Tests : npm test ; python -m unittest discover -s tests -p catalog_collect_test.py. Fixtures synthétiques uniquement, pas de requêtes marchandes en CI.
