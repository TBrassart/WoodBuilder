# Audit des sources commerciales — 7 décembre 2026

Objectif : accès autorisé à des données de catalogue et de prix pour un comparateur mobile indépendant, pas publication de produits en tant que vendeur.

## Priorité 1 : Awin / ManoMano
- [Programme officiel](https://www.manomano.fr/lp/programme-d-affiliation-6177), [profil Awin](https://ui.awin.com/merchant-profile/17547).
- [Accès aux flux](https://success.awin.com/articles/fr/Knowledge/How-can-I-access-a-Product-Feed), [FAQ Awin](https://www.awin.com/fr/faq), [usage mobile](https://success.awin.com/articles/fr/Knowledge/Can-I-promote-using-mobile-app).
- Ouvrir un compte éditeur, déclarer le démonstrateur et le futur Android, demander l'autorisation comparateur et vérifier le flux réel après acceptation. Vérifier GTIN, dimensions, prix TTC, stock, livraison, fréquence, conditions de réutilisation et suivi.

## Priorité 2 : Leroy Merlin, Castorama, Sobrico
- [Leroy Merlin / Affilae](https://app.affilae.com/fr/programme-affiliation-leroy-merlin-1) : réservé aux partenaires influence ; ne pas supposer l'éligibilité de Plankeo. [Ancienne piste Awin](https://www.clubaffiliation.com/programme/leroy-merlin-fr-105907.html), non confirmée.
- [Castorama / annuaire Awin](https://www.clubaffiliation.com/programme/castorama-fr-91932.html) : demander confirmation d'activité, éligibilité comparateur et flux.
- [Sobrico](https://www.sobrico.com/page/programme-daffiliation.html) : programme éditeur officiel ; demander un flux et l'autorisation mobile.

## Autres pistes
- Mirakl vendeurs : [Leroy Merlin](https://help.lengow.com/hc/fr/articles/9171492291868), [Castorama](https://help.lengow.com/hc/fr/articles/14451828599836), [Brico Dépôt](https://help.lengow.com/hc/fr/articles/22376839057564), [Bricomarché/Brico Cash/Bricorama](https://help.lengow.com/hc/fr/articles/23651979446300), [Bricoman](https://help.lengow.com/hc/fr/articles/4411830439826). Ne pas utiliser pour lire des prix sans autorisation.
- [Dispano](https://www.dispano.fr/foire-aux-questions-produit) : catalogue selon agence. Weldom, Mr.Bricolage, L'Entrepôt du Bricolage, Point.P, Bricozor, Foussier, Legallais, Häfele, Maxoutil : accès non confirmé ou à étudier.
- [Amazon Creators API](https://affiliate-program.amazon.com/creatorsapi/docs/en-us/introduction), [conditions France](https://partenaires.amazon.fr/help/operating/policies/) : autorisations mobiles et usages comparateurs à vérifier.
- [eBay Browse API](https://developer.ebay.com/api-docs/buy/buy-requirements.html) : conditions d'accès production et affiliation.

## Règles d'intégration
Aucune API publique sans compte identifiée pour les GSB françaises étudiées. Aucun partenariat, accès, taux de commission ni couverture de catalogue garanti. Ne pas scraper sans autorisation. Aucun secret sur GitHub Pages ou dans le client Android. Préférer un service serveur avec clés protégées, limites et cache conforme aux contrats, puis importer les offres normalisées. Les données manquantes restent inconnues. Vérifier l'éligibilité à la comparaison, l'affiliation et la politique de conservation avant mise en production. La V0.8.0 reste locale et manuelle.
