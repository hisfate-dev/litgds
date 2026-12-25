# LitGDS

Plateforme de gestion dynamique des lits hospitaliers. **Le bon lit, au bon patient, au bon moment.**

Projet Développement Web – GDS, UM6SS, 2026–2027. SENHAJI Anas et BAYAD Abdalalim, filière Génie digital en santé. Encadrante : Pr. MAHDAOUI Mariam.
Tous les patients et toutes les données sont fictifs.

**Démonstration en ligne : https://litgds.hisfate.workers.dev**

![Plan des lits](docs/captures/plan.png)

## Lancer l'application

Il faut PHP 8.2 ou plus et MySQL (ou MariaDB). [XAMPP](https://www.apachefriends.org) contient les deux.

1. Démarrer **MySQL** dans le panneau de XAMPP.
2. Windows : double-cliquer sur `demarrer.bat`. macOS ou Linux : `./demarrer.sh`.
3. Ouvrir http://localhost:8000.

Le premier lancement crée la base `litgds` et y met dix jours d'activité fictive. Depuis un dépôt cloné, il faut aussi [Composer](https://getcomposer.org).

Si MySQL a un mot de passe, l'écrire dans `.env` (`DB_USERNAME`, `DB_PASSWORD`).

**Avant une démonstration**, lancer `demarrer.bat neuf` dans un terminal : les données sont recalculées à partir de l'heure actuelle.

## Comptes de démonstration

Mot de passe de tous les comptes : `litgds-2026`. La page de connexion les remplit en un clic.

| Compte | Métier | Peut |
|---|---|---|
| admission@litgds.test | Agent des admissions | créer ou annuler une demande, installer un patient |
| medecin@litgds.test | Médecin | créer une demande, valider un lit, demander un transfert, enregistrer une sortie |
| infirmier@litgds.test | Infirmier / cadre | valider un lit, installer, transférer, enregistrer une sortie |
| entretien@litgds.test | Agent d'entretien | commencer et terminer un nettoyage |
| admin@litgds.test | Administrateur | tout, plus la gestion des comptes |

## Technique

Laravel 12, MySQL, JavaScript sans framework ni étape de compilation.

| Dossier | Contenu |
|---|---|
| `app/Services/CycleDuLit.php` | toutes les actions sur un lit, en transaction avec verrou |
| `app/Services/AgentProposition.php` | agent orienté but : filtre et note les lits |
| `app/Services/AgentVeille.php` | agent fondé sur un modèle : alertes et prévision |
| `app/Enums/EtatLit.php` | les cinq états et les passages permis |
| `app/Http/Controllers/Api` | l'API JSON |
| `config/litgds.php` | rôles, droits, seuils et poids |
| `database/migrations`, `database/seeders` | les tables et les données fictives |
| `public/js`, `public/css` | l'interface ; `lit.js` dessine les lits |
| `tests/Feature` | les tests du parcours |
| `docs` | rapport, livrables et maquettes |

## Version en ligne

### Laravel et MySQL, par un tunnel Cloudflare

Lancer `demarrer.bat` une première fois, puis `partager.bat` (macOS ou Linux : `./partager.sh`). Tant que cette fenêtre est ouverte, https://litgds.hisfate.workers.dev montre l'application Laravel et la base MySQL de cet ordinateur. Tout le monde y travaille sur la même base.

`php artisan litgds:partager` lance le serveur et le tunnel, puis envoie l'adresse du tunnel au site toutes les 30 secondes. Le Worker (`enligne/src/relais.js`) transmet alors les pages et l'API à Laravel. La clé `storage/app/partage.cle` autorise cet envoi ; elle n'est pas dans le dépôt.

### Version de secours

Quand l'ordinateur est éteint, le site passe tout seul à cette version.

Cloudflare n'exécute ni PHP ni MySQL dans son offre gratuite. Le dossier `enligne/` contient donc la même interface et les mêmes règles, avec un serveur réécrit en JavaScript (Workers et Durable Object SQLite). Chaque visiteur a sa propre salle de démonstration ; « Copier le lien de la salle », dans le menu du compte, permet de la partager entre plusieurs ordinateurs. Une salle est effacée après 30 jours sans connexion.

```
node enligne/construire.mjs http://127.0.0.1:8000   # reprend l'interface de la version Laravel
cd enligne && npx wrangler dev                      # essai local
node enligne/essais.mjs http://localhost:8787       # les règles du parcours
```

## API

Même session que les pages. Les écritures demandent l'en-tête `X-CSRF-TOKEN`.

| Méthode | Adresse | Rôle |
|---|---|---|
| GET | `/api/etat?depuis={version}` | état complet, ou 204 si rien n'a changé |
| GET | `/api/lits/{id}` | un lit et son historique |
| POST | `/api/lits/{id}/installation` | installer le patient attendu |
| DELETE | `/api/lits/{id}/reservation` | annuler la réservation |
| POST | `/api/lits/{id}/sortie` | enregistrer la sortie |
| POST | `/api/lits/{id}/transfert` | demander un transfert |
| POST | `/api/lits/{id}/nettoyage/debut` et `/fin` | nettoyage |
| GET, POST | `/api/admissions` | lire ou créer les demandes |
| POST | `/api/admissions/{id}/recherche` et `/annulation` | relancer l'agent, annuler |
| POST | `/api/propositions/{id}/validation` et `/refus` | décider |
| GET | `/api/rapports`, `/api/journal` | indicateurs et traces |
| GET, POST | `/api/equipe` | comptes (administrateur) |
| GET | `/api/fhir/Location` | les lits au format HL7 FHIR R4 |

## Tests

```
mysql -u root -e "CREATE DATABASE litgds_test"
php artisan test
```

Police : Atkinson Hyperlegible, Braille Institute, licence SIL OFL 1.1.
