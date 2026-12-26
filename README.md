# LitGDS

Plateforme de gestion dynamique des lits hospitaliers. **Le bon lit, au bon patient, au bon moment.**

Projet Développement Web – GDS, UM6SS, 2026–2027. SENHAJI Anas et BAYAD Abdalalim, filière Génie digital en santé. Encadrante : Pr. MAHDAOUI Mariam.
Tous les patients et toutes les données sont fictifs.

**Site : https://litgds.hisfate.workers.dev**

**Maquettes Figma (desktop, mobile et prototype) : https://www.figma.com/design/hI1OFMKwnqv7ieOedKrt0Y/LitGDS---Maquettes**

LitGDS suit chaque patient de son arrivée à son départ, et chaque lit entre deux patients.

![Plan des lits](docs/captures/plan.png)

## Lancer l'application

Il faut PHP 8.2 ou plus et MySQL (ou MariaDB). [XAMPP](https://www.apachefriends.org) contient les deux.

1. Démarrer **MySQL** dans le panneau de XAMPP.
2. Windows : double-cliquer sur `demarrer.bat`. macOS ou Linux : `./demarrer.sh`.
3. Ouvrir http://localhost:8000.

Le premier lancement crée la base `litgds` et y met dix jours d'activité fictive. Depuis un dépôt cloné, il faut aussi [Composer](https://getcomposer.org).

Si MySQL a un mot de passe, l'écrire dans `.env` (`DB_USERNAME`, `DB_PASSWORD`).

**Avant une soutenance**, lancer `demarrer.bat neuf` dans un terminal : les données sont recalculées à partir de l'heure actuelle.

## Le parcours du patient

| Étape | Qui agit | Ce qui se passe |
|---|---|---|
| 1. Arrivée | admissions | dossier ouvert, ou retrouvé ; bracelet avec QR code |
| 2. Tri | infirmier | constantes, score de gravité NEWS2, niveau de 1 à 5 |
| 3. Décision | médecin | le patient rentre chez lui, ou une demande de lit part |
| 4. Lit | médecin ou infirmier | l'agent propose trois lits et explique ses notes ; une personne valide |
| 5. Séjour | médecin et infirmier | surveillance, prescriptions avec alerte d'allergie, soins, examens, transports, transferts |
| 6. Sortie | médecin, puis infirmier | compte rendu, ordonnance et consignes à imprimer, vérifications du départ |
| 7. Nettoyage | entretien | le lit quitté est nettoyé ; les admissions sont prévenues quand il est prêt |

Et autour : notifications en direct selon le métier, prévision des lits libres sur 48 heures, brancardage, lits en panne, plan d'afflux massif (12 lits de plus) et espace famille avec un code.

## Comptes

Mot de passe de tous les comptes : `litgds-2026`. La page de connexion les remplit en un clic.

| Compte | Métier | Peut |
|---|---|---|
| admission@litgds.local | Agent des admissions | enregistrer une arrivée, installer, enregistrer le départ, donner un code à la famille |
| medecin@litgds.local | Médecin | hospitaliser, valider un lit, prescrire, décider la sortie |
| infirmier@litgds.local | Infirmier / cadre | trier, surveiller, soigner, installer, transférer, demander un transport |
| brancardier@litgds.local | Brancardier | prendre et terminer une course |
| entretien@litgds.local | Agent d'entretien | nettoyer un lit, signaler ou terminer une panne |
| admin@litgds.local | Administrateur | tout, plus le plan d'afflux, les comptes et le journal |

## Technique

Laravel 12, MySQL, JavaScript sans framework ni étape de compilation.

| Dossier | Contenu |
|---|---|
| `app/Services/ParcoursPatient.php` | les étapes du séjour, de l'arrivée au départ |
| `app/Services/Score.php` | le score de gravité NEWS2 |
| `app/Services/CycleDuLit.php` | toutes les actions sur un lit, en transaction avec verrou |
| `app/Services/AgentProposition.php` | agent orienté but : filtre et note les lits |
| `app/Services/AgentVeille.php` | agent fondé sur un modèle : alertes et prévision |
| `app/Enums/EtatLit.php` | les six états d'un lit et les passages permis |
| `app/Http/Controllers/Api` | l'API JSON |
| `config/litgds.php` | rôles, droits, notifications, seuils et poids |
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

Cloudflare n'exécute ni PHP ni MySQL dans son offre gratuite. Le dossier `enligne/` contient donc la même interface et les mêmes règles, avec un serveur réécrit en JavaScript (Workers et Durable Object SQLite). Chaque visiteur a sa propre salle, c'est-à-dire un hôpital complet ; « Copier le lien de la salle », dans le menu de l'administrateur, permet de la partager entre plusieurs ordinateurs. Une salle est effacée après 30 jours sans connexion.

```
php artisan litgds:exporter                         # données de départ et réglages, pour enligne/
node enligne/construire.mjs http://127.0.0.1:8000   # reprend l'interface de la version Laravel
cd enligne && npx wrangler dev                      # essai local
node enligne/essais.mjs http://localhost:8787       # les règles du parcours
```

## API

Même session que les pages. Les écritures demandent l'en-tête `X-CSRF-TOKEN`.

| Méthode | Adresse | Rôle |
|---|---|---|
| GET | `/api/etat?depuis={version}` | état complet et notifications, ou 204 si rien n'a changé |
| GET, POST | `/api/sejours` | séjours terminés, nouvelle arrivée |
| GET | `/api/sejours/{id}` | dossier du patient, selon le métier |
| POST | `/api/sejours/{id}/tri`, `/constantes`, `/notes`, `/identite` | tri, surveillance, observations |
| POST | `/api/sejours/{id}/hospitalisation` | décider l'hospitalisation : une demande de lit part |
| POST, DELETE | `/api/sejours/{id}/sortie` | décider ou annuler la sortie |
| POST | `/api/sejours/{id}/depart` | enregistrer le départ |
| POST | `/api/sejours/{id}/prescriptions`, `/api/prescriptions/{id}/realisation` et `/arret` | traitements et examens |
| POST | `/api/sejours/{id}/transports`, `/api/transports/{id}/prise`, `/arrivee` et `/annulation` | brancardage |
| POST, DELETE | `/api/sejours/{id}/famille` | code famille |
| POST | `/api/afflux` et `/api/afflux/fin` | plan d'afflux massif |
| GET | `/api/lits/{id}` | un lit et son historique |
| POST | `/api/lits/{id}/installation` | installer le patient attendu |
| DELETE | `/api/lits/{id}/reservation` | annuler la réservation |
| POST | `/api/lits/{id}/transfert` | demander un transfert |
| POST | `/api/lits/{id}/nettoyage/debut` et `/fin` | nettoyage |
| POST | `/api/lits/{id}/panne` et `/panne/fin` | lit hors service, puis réparé |
| GET | `/api/admissions` | les demandes de lit ouvertes |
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
