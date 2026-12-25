/* Textes des trois livrables. */
const histoires = [
  ['US1', 'agent des admissions', 'créer une demande de lit avec le service, la priorité et les besoins', 'lancer la recherche sans téléphoner à chaque service', 'Élevée'],
  ['US2', 'médecin ou infirmier', 'voir les lits proposés, classés et notés avec leurs raisons', 'choisir en connaissance de cause', 'Élevée'],
  ['US3', 'médecin ou infirmier', 'valider ou refuser une proposition', 'réserver le lit sans risque de double attribution', 'Élevée'],
  ['US4', 'utilisateur connecté', "voir sur un plan l'état de tous les lits", 'savoir tout de suite où il reste de la place', 'Élevée'],
  ['US5', 'infirmier', "installer le patient attendu puis enregistrer sa sortie", "garder l'état du lit exact", 'Élevée'],
  ['US6', "agent d'entretien", 'recevoir les lits à nettoyer, commencer et terminer une tâche', 'rendre le lit disponible dès qu\'il est prêt', 'Élevée'],
  ['US7', 'médecin ou infirmier', 'demander le transfert d\'un patient vers un autre service', "l'orienter sans perdre son lit actuel", 'Moyenne'],
  ['US8', 'cadre de santé', 'être alerté des retards et des services sous tension', 'agir avant le blocage', 'Moyenne'],
  ['US9', 'administrateur', 'relire le journal de toutes les actions', "savoir qui a fait quoi et quand", 'Moyenne'],
  ['US10', 'cadre de santé', "consulter l'occupation et les délais des sept derniers jours", 'repérer ce qui ralentit le service', 'Moyenne'],
  ['US11', 'administrateur', 'créer et désactiver des comptes', "limiter l'accès aux personnes autorisées", 'Moyenne'],
  ['US12', "logiciel de l'hôpital", "lire l'état des lits au format HL7 FHIR", "l'échanger avec un autre système", 'Faible'],
];

export const Livrable_1_Sujet_et_perimetre = (o) => ({
  titre: 'Livrable 1 : validation du sujet et du périmètre',
  sous: 'Version restructurée, décembre 2026',
  corps: `
  <h2 class="saut">1. Binôme</h2>
  <table><tr><th>Nom</th><th>Prénom</th><th>Filière</th></tr><tr><td>SENHAJI</td><td>Anas</td><td>${o.filiere}</td></tr><tr><td>BAYAD</td><td>Abdalalim</td><td>${o.filiere}</td></tr></table>
  <h2>2. Titre du projet</h2>
  <p><b>LitGDS, plateforme de gestion dynamique des lits hospitaliers.</b> C'est un sujet proposé par le binôme, lié à la santé digitale. Il ne figure pas dans la liste.</p>
  <h2>3. Contexte et problématique</h2>
  <p>Un lit d'hôpital passe entre plusieurs mains : les admissions le demandent, un soignant l'attribue, l'entretien le remet en état. Chacun détient une partie de l'information. Quand elle circule par téléphone ou sur papier, trois problèmes apparaissent :</p>
  <ul><li>un lit est quitté, mais personne ne sait s'il est propre ;</li><li>deux services promettent le même lit à deux patients ;</li><li>un patient attend alors qu'un lit convenable est libre ailleurs.</li></ul>
  <p><b>Question :</b> comment donner à tous les métiers la même vue des lits, à jour, et attribuer chaque lit une seule fois au patient à qui il convient ?</p>
  <h2>4. Objectif du projet</h2>
  <p>L'application doit permettre de :</p>
  <ul><li>montrer l'état de chaque lit sur le plan de l'hôpital ;</li><li>proposer les lits qui conviennent à une demande, avec une explication ;</li><li>suivre le lit de la demande au nettoyage, dans un ordre imposé ;</li><li>garder une trace de chaque action.</li></ul>
  <h3>Périmètre</h3>
  <table><tr><th>Dans le projet</th><th>Hors du projet</th></tr><tr><td>Un hôpital de démonstration : 6 services, 88 lits, données fictives</td><td>Connexion à un hôpital réel et données de patients réels</td></tr><tr><td>Admissions, transferts, sorties, nettoyage, alertes, rapports</td><td>Dossier médical, prescription, facturation</td></tr><tr><td>Recommandation par des règles lisibles</td><td>Toute décision clinique automatique</td></tr></table>
  <h2>5. Utilisateurs ciblés</h2>
  <table><tr><th>Acteur</th><th>Besoin principal</th></tr><tr><td>Agent des admissions</td><td>Trouver un lit et accueillir le patient</td></tr><tr><td>Médecin</td><td>Valider le lit, demander un transfert, enregistrer la sortie</td></tr><tr><td>Infirmier ou cadre de santé</td><td>Installer le patient et suivre son service</td></tr><tr><td>Agent d'entretien</td><td>Savoir quel lit nettoyer en premier</td></tr><tr><td>Administrateur</td><td>Gérer les comptes et contrôler le journal</td></tr></table>
  <h2>6. User stories</h2>
  <table class="story"><tr><th>N°</th><th>En tant que</th><th>Je veux</th><th>Afin de</th><th>Priorité</th></tr>${histoires.map(([n, q, v, a, p]) => `<tr><td>${n}</td><td>${q}</td><td>${v}</td><td>${a}</td><td class="pri">${p}</td></tr>`).join('')}</table>
  <h2>7. API et échange de données</h2>
  <p>Le projet crée sa propre API REST en JSON. L'interface l'utilise pour lire l'état des lits et pour chaque action. L'API publie aussi les lits au format HL7 FHIR (ressource <code>Location</code>), pour qu'un autre logiciel de santé puisse les lire.</p>
  <h2>8. Option IA</h2>
  <p>Deux agents intelligents, fondés sur des règles et non sur un apprentissage :</p>
  <ul><li><b>agent de proposition</b> (<i>goal-based</i>) : son but est de trouver le lit prêt qui convient le mieux. Il écarte les lits inadaptés et note les autres sur 100 ;</li><li><b>agent de veille</b> (<i>model-based</i>) : il tient à jour une image de l'hôpital, la compare à des seuils et signale les retards.</li></ul>
  <p>Les agents recommandent. Une personne autorisée décide.</p>
  <h2>9. Originalité et valeur ajoutée</h2>
  <ul><li><b>Un plan vu du dessus.</b> Chaque lit est dessiné selon son état : drap rabattu, étiquette posée, patient couché, literie défaite, matelas nu. L'état se lit sans légende et sans dépendre de la couleur.</li><li><b>L'entretien fait partie du parcours.</b> Un lit quitté n'est jamais « disponible » avant d'avoir été nettoyé.</li><li><b>Une recommandation expliquée.</b> Chaque note montre ses quatre raisons.</li><li><b>Une attribution unique garantie</b> par la base de données, même si deux personnes valident au même instant.</li></ul>`,
});

export const Livrable_2_Conception_legere = (o) => ({
  titre: 'Livrable 2 : conception légère',
  sous: 'Version restructurée, décembre 2026',
  corps: `
  <h2 class="saut">1. Binôme</h2>
  <table><tr><th>Nom</th><th>Prénom</th><th>Filière</th></tr><tr><td>SENHAJI</td><td>Anas</td><td>${o.filiere}</td></tr><tr><td>BAYAD</td><td>Abdalalim</td><td>${o.filiere}</td></tr></table>
  <h2>2. Titre et objectif</h2>
  <p><b>LitGDS, plateforme de gestion dynamique des lits hospitaliers.</b> Son objectif est de donner aux admissions, aux soignants et à l'entretien une vue commune et à jour des lits, pour attribuer le bon lit, au bon patient, au bon moment.</p>
  <h3>Le cycle du lit</h3>
  <p>Toute la conception part de ce cycle. Un lit a cinq états et ne peut avancer que dans un sens. Seule exception : une réservation peut être annulée.</p>
  ${o.cycle()}
  <h3>Principe graphique</h3>
  <p>Le lit est à la fois le sujet et l'alphabet de l'interface. Il est vu du dessus, comme sur un plan d'architecte, et la literie change de forme avec l'état. La couleur confirme la forme, elle ne la remplace pas.</p>
  <div class="palette">${[['#043a38', 'Vert profond', 'texte, murs'], ['#11a084', 'Vert', 'disponible'], ['#4a86e8', 'Bleu', 'réservé'], ['#ee6c5f', 'Corail', 'occupé'], ['#e0a93b', 'Ambre', 'nettoyage']].map(([c, n, u]) => `<div><i style="background:${c}"></i><b>${n}</b><br><code>${c}</code><br>${u}</div>`).join('')}</div>
  <p>Police : Atkinson Hyperlegible, dessinée par le Braille Institute pour rester lisible par les personnes malvoyantes. Elle distingue bien les caractères proches, ce qui compte pour des codes comme B-08.</p>
  <h2 class="saut">3. Maquettes</h2>
  <p>Chaque interface existe en version desktop (1440 × 1024) et mobile (390 × 844).</p>
  <h3>Page d'accueil</h3>${o.duo('accueil', "Les cinq états d'un lit accueillent le visiteur, avec le nombre réel de lits dans chaque état.")}
  <h3>Tableau de bord</h3>${o.duo('plan', "Le plan des trois étages. La barre du haut sert de légende, de compteur et de filtre. À droite, ce qui demande une action.")}
  <h3 class="saut">Page principale de gestion</h3>${o.duo('gestion', 'La liste des lits, ceux à traiter en premier, et la demande la plus pressée avec les lits proposés.')}
  <h2>4. Lien Figma</h2>
  <p>${o.figma}</p>
  <table><tr><th>Page Figma</th><th>Desktop</th><th>Mobile</th></tr><tr><td>Accueil</td><td>1440 × 1024</td><td>390 × 844</td></tr><tr><td>Tableau de bord</td><td>1440 × 1024</td><td>390 × 844</td></tr><tr><td>Gestion des lits</td><td>1440 × 1024</td><td>390 × 844</td></tr></table>
  <h2 class="saut">5. Modélisation des données</h2>
  <figure>${o.mcd()}<figcaption>Diagramme de classes métier : dix classes, les données manipulées par LitGDS.</figcaption></figure>
  <h2>6. Remarques et ajustements</h2>
  <table><tr><th>Sujet</th><th>Changement</th><th>Raison</th></tr>
  <tr><td>Interface</td><td>Les pastilles de couleur deviennent un plan d'étage avec des lits dessinés</td><td>L'état se lit par la forme ; l'utilisateur retrouve la disposition réelle des chambres</td></tr>
  <tr><td>Chiffres</td><td>88 lits partout : 22 disponibles, 2 réservés, 56 occupés, 5 à nettoyer, 3 en nettoyage</td><td>Les premières maquettes affichaient des totaux différents d'un écran à l'autre</td></tr>
  <tr><td>Services</td><td>Six services sur trois étages, avec la Réanimation et la Maternité</td><td>La proximité entre services compte dans la note de l'agent</td></tr>
  <tr><td>Lit</td><td>Ajout de la chambre, du côté du couloir, de l'isolement et du moniteur</td><td>Dessiner le plan et respecter les besoins du patient</td></tr>
  <tr><td>Transfert</td><td>Un transfert est une admission de type TRANSFERT</td><td>Il suit le même chemin qu'une entrée, sans table supplémentaire</td></tr>
  <tr><td>Proposition</td><td>Ajout du détail de la note et du statut EXPIREE</td><td>Expliquer la note et garder l'historique</td></tr>
  <tr><td>Technique</td><td>Laravel et MySQL ; clés nommées <code>id</code> et <code>lit_id</code></td><td>Choix du binôme et convention de Laravel</td></tr>
  <tr><td>Établissement</td><td>« Hôpital de démonstration »</td><td>Aucun accord n'a été signé avec un établissement réel</td></tr></table>`,
});

export const Livrable_3_Rapport_final = (o) => ({
  titre: 'Livrable 3 : rapport final',
  sous: 'Décembre 2026',
  corps: `
  <h2 class="saut">Sommaire</h2>
  <ol class="sommaire">${['Le sujet traité', 'Les objectifs', 'Les fonctionnalités développées', 'Les principales interfaces', "L'architecture", 'La base de données', "L'API", 'Les deux agents', 'La sécurité', 'Les tests', 'Les difficultés rencontrées', 'Les améliorations possibles', 'Conclusion'].map((t, i) => `<li>${i + 1}. ${t}</li>`).join('')}</ol>
  <p style="margin-top:6mm"><b>Dépôt GitHub :</b> ${o.github}<br><b>Démonstration en ligne :</b> ${o.site}</p>
  <p><b>En bref.</b> LitGDS est une application web qui suit les 88 lits d'un hôpital de démonstration. Elle recommande un lit pour chaque patient, empêche la double attribution et prévient l'entretien dès qu'un lit se vide. Elle est développée avec Laravel, MySQL et JavaScript.</p>
  <p><b>Version en ligne.</b> L'hébergement gratuit de Cloudflare n'exécute ni PHP ni MySQL. Le site public garde donc la même interface et les mêmes règles, avec un serveur réécrit en JavaScript (dossier <code>enligne/</code>). La version Laravel et MySQL reste celle du livrable.</p>

  <h2 class="saut">1. Le sujet traité</h2>
  <p>Un lit d'hôpital passe entre plusieurs mains : les admissions le demandent, un soignant l'attribue, l'entretien le remet en état. Quand l'information circule par téléphone ou sur papier, un lit propre peut rester vide sans que personne ne le sache, et un même lit peut être promis à deux patients.</p>
  <p>Notre idée tient en une phrase : <b>un lit quitté n'est pas un lit libre.</b> Nous avons donc construit l'application autour du cycle complet du lit, nettoyage compris.</p>
  ${o.cycle()}
  <p>Un lit ne peut avancer que dans ce sens. Le serveur refuse tout autre passage. Seule une réservation peut être annulée, et le lit redevient alors disponible.</p>
  <h2>2. Les objectifs</h2>
  <ul><li>Donner à cinq métiers la même vue des lits, à jour en quelques secondes.</li><li>Proposer les lits qui conviennent à un patient et dire pourquoi.</li><li>Garantir qu'un lit n'est attribué qu'une fois.</li><li>Réduire le temps perdu entre une sortie et l'arrivée suivante.</li><li>Garder une trace de chaque action.</li></ul>
  <p>Le prototype utilise uniquement des patients et des données fictifs. Il n'est relié à aucun hôpital.</p>

  <h2 class="saut">3. Les fonctionnalités développées</h2>
  <table><tr><th>Fonctionnalité</th><th>Ce que l'utilisateur peut faire</th><th>User story</th></tr>
  <tr><td>Plan des lits</td><td>Voir les 88 lits par étage, service et chambre ; filtrer par état ; ouvrir la fiche d'un lit</td><td>US4</td></tr>
  <tr><td>Admission</td><td>Décrire le besoin d'un patient et obtenir jusqu'à trois lits</td><td>US1, US2</td></tr>
  <tr><td>Décision</td><td>Valider ou refuser un lit, relancer la recherche, annuler une demande</td><td>US3</td></tr>
  <tr><td>Séjour</td><td>Installer le patient, estimer sa sortie, enregistrer la sortie</td><td>US5</td></tr>
  <tr><td>Transfert</td><td>Demander un lit dans un autre service ; l'ancien lit part au nettoyage à l'arrivée</td><td>US7</td></tr>
  <tr><td>Entretien</td><td>Voir les lits à nettoyer, du plus ancien au plus récent ; commencer et terminer</td><td>US6</td></tr>
  <tr><td>Alertes</td><td>Voir les retards, les services sous tension et les sorties à confirmer</td><td>US8</td></tr>
  <tr><td>Rapports</td><td>Lire l'occupation et les délais calculés sur sept jours</td><td>US10</td></tr>
  <tr><td>Journal</td><td>Rechercher qui a fait quoi, quand et avec quel rôle</td><td>US9</td></tr>
  <tr><td>Équipe</td><td>Créer un compte, le désactiver, le réactiver</td><td>US11</td></tr>
  <tr><td>Échange FHIR</td><td>Lire l'état des lits au format HL7 FHIR R4</td><td>US12</td></tr></table>
  <h3>Qui peut faire quoi</h3>
  <table><tr><th>Action</th><th>Admissions</th><th>Médecin</th><th>Infirmier</th><th>Entretien</th></tr>
  ${[['Créer ou annuler une demande', 1, 1, 0, 0], ['Valider ou refuser un lit', 0, 1, 1, 0], ['Installer, annuler une réservation', 1, 0, 1, 0], ['Enregistrer une sortie, demander un transfert', 0, 1, 1, 0], ['Commencer et terminer un nettoyage', 0, 0, 0, 1]].map(([a, ...d]) => `<tr><td>${a}</td>${d.map((x) => `<td>${x ? '<b>oui</b>' : 'non'}</td>`).join('')}</tr>`).join('')}</table>
  <p>L'administrateur peut tout faire et gère seul les comptes. Tous les utilisateurs connectés voient le plan, les rapports et le journal.</p>

  <h2 class="saut">4. Les principales interfaces</h2>
  <p>Chaque état a son dessin de lit, vu du dessus. On le reconnaît à sa forme, même sans distinguer les couleurs.</p>
  <h3>Page d'accueil</h3>${o.duo('accueil', "Les chiffres viennent de la base de données. Toucher un lit explique son état.")}
  <h3>Tableau de bord : le plan</h3>${o.duo('plan', 'Trois étages, des chambres avec leur porte, et le nom du service dans le couloir. « +4 d’ici 6 h » est la prévision de l’agent de veille.')}
  <h3 class="saut">Gestion des lits</h3>${o.duo('gestion', 'La page principale de gestion : les lits qui demandent une action passent en premier.')}
  <h3>Admissions et propositions</h3>${o.duo('admissions', 'Chaque lit proposé montre sa note et les raisons de cette note.')}
  <h3 class="saut">Entretien</h3>${o.duo('entretien', "La tournée d'entretien. Un lit qui attend depuis plus de 30 minutes s'affiche en rouge.")}
  <h3>Fiche d'un lit</h3>${o.duo('fiche', "Un lit réservé : son patient attendu, l'action possible et son historique.")}
  <h3 class="saut">Rapports</h3>${o.duo('rapports', 'Les indicateurs sont calculés à partir des séjours fictifs enregistrés dans la base.')}

  <h2>5. L'architecture</h2>
  <figure>${o.architecture()}<figcaption>Une action part du navigateur, passe par l'API et ne touche la base qu'à travers la classe CycleDuLit.</figcaption></figure>
  <table><tr><th>Partie</th><th>Technologie</th><th>Rôle</th></tr><tr><td>Serveur</td><td>PHP 8.2 et Laravel 12</td><td>Pages, API, droits, règles métier</td></tr><tr><td>Base</td><td>MySQL (ou MariaDB, fourni avec XAMPP)</td><td>Données, clés étrangères, transactions</td></tr><tr><td>Interface</td><td>HTML, CSS et JavaScript, sans framework</td><td>Plan, formulaires, mise à jour automatique</td></tr><tr><td>Dessins</td><td>SVG</td><td>Un seul fichier, <code>lit.js</code>, dessine tous les lits</td></tr></table>

  <h2 class="saut">6. La base de données</h2>
  <figure>${o.mcd()}<figcaption>Les dix tables métier de la base <code>litgds</code>.</figcaption></figure>
  <h3>Un lit, une seule attribution</h3>
  <p>C'est la règle la plus importante du projet. La validation se fait dans une transaction :</p>
  <ol><li>la ligne du lit est verrouillée avec <code>SELECT … FOR UPDATE</code> ; une seconde validation attend ;</li><li>le serveur vérifie que le lit est encore « disponible » ;</li><li>il passe le lit à « réservé », enregistre la décision et écrit dans le journal ;</li><li>la seconde validation reprend, trouve le lit réservé et reçoit un refus (code HTTP 409).</li></ol>
  <p>Le refus est écrit dans le journal, et l'agent propose aussitôt d'autres lits à la demande perdante.</p>
  <h3>Les données de démonstration</h3>
  <p>L'installation crée 88 lits, 8 comptes et dix jours d'activité fictive. Les dates sont calculées à partir de l'heure de l'installation, pour que la démonstration paraisse toujours actuelle.</p>

  <h2 class="saut">7. L'API</h2>
  <p>Nous avons créé une API REST. Elle répond en JSON et demande une session ouverte. L'interface n'a aucun autre accès aux données.</p>
  <table><tr><th>Méthode</th><th>Adresse</th><th>Rôle</th></tr>${[['GET', '/api/etat', "État complet de l'hôpital"], ['GET', '/api/lits/{id}', 'Un lit et son historique'], ['POST', '/api/lits/{id}/installation', 'Installer le patient attendu'], ['DELETE', '/api/lits/{id}/reservation', 'Annuler la réservation'], ['POST', '/api/lits/{id}/sortie', 'Enregistrer la sortie'], ['POST', '/api/lits/{id}/transfert', 'Demander un transfert'], ['POST', '/api/lits/{id}/nettoyage/debut, /fin', 'Suivre le nettoyage'], ['GET, POST', '/api/admissions', 'Lire ou créer les demandes'], ['POST', '/api/admissions/{id}/recherche, /annulation', "Relancer l'agent ou annuler"], ['POST', '/api/propositions/{id}/validation, /refus', 'Décider'], ['GET', '/api/rapports, /api/journal', 'Indicateurs et traces'], ['GET, POST', '/api/equipe', 'Comptes (administrateur)'], ['GET', '/api/fhir/Location', 'Lits au format HL7 FHIR R4']].map((l) => `<tr><td>${l[0]}</td><td><code>${l[1]}</code></td><td>${l[2]}</td></tr>`).join('')}</table>
  <p>Les codes de réponse ont un sens précis : 201 pour une création, 403 si le rôle ne permet pas l'action, 409 si l'état du lit ne la permet pas, 422 si la saisie est incomplète.</p>
  <p><b>Mise à jour automatique.</b> Le navigateur relit l'état toutes les quatre secondes en envoyant le numéro du dernier événement connu. Si rien n'a changé, le serveur répond « 204, aucun contenu ». Une action faite sur un poste apparaît donc sur les autres sans recharger la page.</p>
  <h3>L'échange HL7 FHIR</h3>
  <p>FHIR est la norme d'échange de HL7 pour les données de santé. Chaque lit y devient une ressource <code>Location</code> de type « lit », et son état suit la table HL7 v2-0116 : U pour inoccupé, O pour occupé, K pour contaminé (à nettoyer), H pour en nettoyage.</p>

  <h2 class="saut">8. Les deux agents</h2>
  <h3>L'agent de proposition (goal-based)</h3>
  <p>Il écarte d'abord les lits qui ne sont pas prêts, qui n'ont pas l'isolement ou le moniteur demandé, ou qui sont réservés à la Réanimation ou à la Maternité. Il note ensuite les autres :</p>
  <table><tr><th>Critère</th><th>Points</th><th>Règle</th></tr><tr><td>Service</td><td>50</td><td>50 pour le service demandé, 25 pour le même étage, 10 ailleurs</td></tr><tr><td>Équipement</td><td>20</td><td>10 points de moins par équipement inutile, pour garder l'isolement et les moniteurs à ceux qui en ont besoin</td></tr><tr><td>Équilibre</td><td>15</td><td>Plus le service a de lits libres, plus la note monte ; le maximum est atteint à 40 %</td></tr><tr><td>Rotation</td><td>15</td><td>Le lit prêt depuis le plus longtemps passe devant ; maximum après 12 heures</td></tr></table>
  <h3>L'agent de veille (model-based)</h3>
  <p>Il connaît l'état des lits, le temps passé dans chaque état et les sorties prévues. Il signale une demande urgente sans lit après 10 minutes, un lit non nettoyé après 30 minutes, un patient attendu mais absent après 60 minutes et un service occupé à 85 % ou plus. Il estime aussi le nombre de lits qui se libéreront dans les six heures, nettoyage compris.</p>
  <p>Ces agents suivent des règles que l'on peut lire et modifier dans <code>config/litgds.php</code>. Ils n'apprennent pas à partir de données et ne prennent aucune décision clinique.</p>

  <h2>9. La sécurité</h2>
  <ul><li>Les mots de passe sont hachés (bcrypt) et la connexion est limitée à dix essais par minute.</li><li>Chaque action est contrôlée côté serveur selon le rôle, même si le bouton est absent de l'écran.</li><li>Les écritures exigent un jeton CSRF.</li><li>Les requêtes SQL sont préparées et tout texte saisi est échappé avant l'affichage.</li><li>Un compte désactivé ne peut plus se connecter.</li><li>L'application n'offre aucun moyen de modifier ou d'effacer le journal.</li></ul>
  <h2>10. Les tests</h2>
  <p>Treize tests automatiques vérifient l'API avec une base MySQL réelle : cycle complet, double attribution, besoins du patient, refus, transfert, annulation, droits, saisie incomplète, compte désactivé et format FHIR. Tous réussissent.</p>
  <p>Nous avons aussi suivi le parcours dans un navigateur avec quatre métiers connectés en même temps. Enfin, nous avons lancé huit fois deux validations simultanées du même lit : à chaque fois, une seule a été acceptée.</p>
  <h2>11. Les difficultés rencontrées</h2>
  <table><tr><th>Difficulté</th><th>Solution</th></tr>
  <tr><td>Deux validations au même instant pour un même lit</td><td>Transaction et verrou sur la ligne du lit, puis vérification de l'état</td></tr>
  <tr><td>Un transfert touche deux lits, avec un risque de blocage mutuel</td><td>Les verrous sont pris dans l'ordre des identifiants, et la transaction est rejouée jusqu'à trois fois</td></tr>
  <tr><td>Garder tous les écrans à jour sans serveur de messagerie</td><td>Lecture toutes les quatre secondes, avec un numéro de version et une réponse vide si rien n'a changé</td></tr>
  <tr><td>Faire tenir 88 lits sur un écran de téléphone</td><td>Les services s'empilent, et les chambres gardent leur disposition</td></tr>
  <tr><td>Des totaux différents d'une maquette à l'autre</td><td>Tous les chiffres sont maintenant calculés à partir de la base</td></tr>
  <tr><td>Des données de démonstration qui vieillissent</td><td>L'historique est recalculé à partir de l'heure de l'installation</td></tr></table>
  <h2>12. Les améliorations possibles</h2>
  <ul><li>Limiter les actions d'un soignant aux lits de son service.</li><li>Remplacer la lecture régulière par une connexion permanente (WebSocket).</li><li>Prévoir les sorties à partir de l'historique, avec un modèle entraîné et évalué.</li><li>Recevoir les entrées et les sorties du système d'information de l'hôpital (messages HL7 ADT).</li><li>Envoyer une notification sur le téléphone de l'agent d'entretien.</li><li>Tester l'application avec de vrais soignants, après accord d'un établissement.</li></ul>
  <h2>13. Conclusion</h2>
  <p>LitGDS montre qu'une règle simple, suivre le lit jusqu'à la fin du nettoyage, suffit à organiser le travail de cinq métiers. Le prototype couvre tout le parcours, garantit une attribution unique et explique ses recommandations. La prochaine étape serait de l'essayer avec un service hospitalier volontaire.</p>
  <h3>Références</h3>
  <ul><li>Laravel, documentation : laravel.com/docs/12.x</li><li>HL7 FHIR R4, ressource Location : hl7.org/fhir/R4/location.html</li><li>HL7, table 0116 Bed Status : terminology.hl7.org/CodeSystem-v2-0116.html</li><li>MySQL, lectures verrouillantes : dev.mysql.com/doc/refman/8.0/en/innodb-locking-reads.html</li><li>Atkinson Hyperlegible, Braille Institute, licence SIL OFL 1.1</li></ul>`,
});
