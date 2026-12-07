# V0.8.2.1 — Web Admin Studio

Interface GitHub Pages : catalog-admin.html, lien Administration sous Bibliothèques. Le backend n'est pas provisionné par ce commit. Ne pas utiliser une base Kadence ou autre projet existant.

## Provisionnement
1. Créer un projet Supabase dédié Plankeo, région UE, confirmer les frais éventuels.
2. Appliquer supabase/catalog-schema.sql une seule fois dans le SQL Editor. Les tables utilisent RLS, rôles admin/collector attribués par le propriétaire uniquement. Les comptes non membres n'ont aucune permission d'administration.
3. Dans Authentication > Users, créer/inviter le compte administrateur. Désactiver les inscriptions ouvertes si inutiles. Copier son UUID et exécuter dans le SQL Editor : `insert into public.plankeo_members(user_id,role) values ('UUID_ADMIN','admin');`. Ne pas partager le mot de passe dans le dépôt ou le chat.
4. Mettre l'URL de projet et la clé **sb_publishable_** dans public/catalog-config.json (ce sont des données publiques, jamais une clé secrète/service_role). On peut aussi les saisir temporairement dans la page. La publication du fichier rend le catalogue public accessible aux autres appareils.
5. Tester avec trois comptes : anonyme (offres publiées uniquement), authentifié non membre (aucune administration), admin (sources, relevés, publication). Tester collector séparément (sources actives en lecture et insertion de sessions live, aucun droit d'écriture sur les offres).
6. La session administrateur est en mémoire, expiration et déconnexion ; se reconnecter après rechargement. L'écran n'est pas un mécanisme de sécurité : les politiques RLS font foi.

## Utilisation
Sources : URL exactes et référence d'autorisation, désactivées par défaut. Sessions : importer un JSON du collecteur ; consulter les erreurs et transférer les candidats dans la file de revue locale. Revenir aux bibliothèques pour vérifier et associer. Dans Administration, publier explicitement les offres locales validées ; les retirer si nécessaire. Les offres publiques peuvent être importées dans le catalogue local sans écrasement des conflits. Les notes des offres publiées sont publiques ; ne pas y mettre de données privées.

Le backend et les politiques n'ont pas encore été exécutés/qualifiés sur Supabase. Le lancement distant n'est pas activé avant provisionnement du compte collecteur et des secrets GitHub Actions. Aucun accès marchand ni collecte réelle acquis. Pas de compte administrateur créé par cette version.

## Collecte distante manuelle
Le workflow Catalog — collecte manuelle est fourni sans planification et sans secrets configurés. Créer un deuxième utilisateur Auth réservé au collecteur et lui attribuer le rôle `collector` dans `plankeo_members`. Configurer les secrets GitHub PLANKEO_SUPABASE_URL, PLANKEO_SUPABASE_PUBLISHABLE_KEY, PLANKEO_COLLECTOR_EMAIL et PLANKEO_COLLECTOR_PASSWORD. Le worker refuse les clés service_role/secret et les comptes qui ne sont pas collecteurs. Lancer depuis Actions après activation de 1 à 20 fiches réellement autorisées. Les résultats restent dans la table privée des sessions ; aucun artefact public et aucun prix publié automatiquement. Le journal public affiche uniquement les compteurs ou une erreur générique. Aucun déclenchement direct depuis Pages (il nécessitera un endpoint autorisé), aucune planification.
