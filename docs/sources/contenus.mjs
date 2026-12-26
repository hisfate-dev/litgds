/* Textes des trois livrables. */
const histoires = [
  ['US1', 'agent des admissions', "enregistrer l'arrivée d'un patient ou retrouver son dossier", 'ouvrir son parcours sans ressaisir son identité', 'Élevée'],
  ['US2', 'infirmier', 'trier le patient avec ses constantes et un score de gravité', 'faire passer les plus graves en premier', 'Élevée'],
  ['US3', 'médecin', "décider le retour à domicile ou l'hospitalisation", 'lancer aussitôt la recherche du bon lit', 'Élevée'],
  ['US4', 'médecin ou infirmier', 'choisir parmi des lits classés, notés et expliqués', 'réserver le lit sans risque de double attribution', 'Élevée'],
  ['US5', 'utilisateur connecté', "voir sur un plan l'état de tous les lits", 'savoir tout de suite où il reste de la place', 'Élevée'],
  ['US6', 'utilisateur connecté', 'être prévenu en direct de ce qui concerne mon métier', "agir sans attendre un appel", 'Élevée'],
  ['US7', 'médecin ou infirmier', 'suivre le séjour : constantes, prescriptions, soins, examens et notes', 'soigner à partir des mêmes informations', 'Élevée'],
  ['US8', 'médecin', 'décider la sortie et imprimer les documents', "préparer le départ et annoncer le lit qui se libère", 'Élevée'],
  ['US9', "agent d'entretien", 'recevoir les lits à nettoyer, commencer et terminer une tâche', "rendre le lit disponible dès qu'il est prêt", 'Élevée'],
  ['US10', 'brancardier', 'recevoir les courses, les prendre et les terminer', 'transporter les urgences en premier', 'Moyenne'],
  ['US11', 'médecin ou infirmier', "demander le transfert d'un patient vers un autre service", "l'orienter sans perdre son lit actuel", 'Moyenne'],
  ['US12', 'cadre de santé', 'être alerté des retards et voir les lits attendus sur 48 heures', 'agir avant le blocage', 'Moyenne'],
  ['US13', "infirmier ou agent d'entretien", 'déclarer un lit en panne', "éviter qu'il soit proposé", 'Moyenne'],
  ['US14', 'administrateur', "déclencher un plan d'afflux massif", 'ouvrir douze lits de plus et prévenir tout le monde', 'Moyenne'],
  ['US15', "proche d'un patient", "savoir avec un code où il se trouve et quand le voir", 'venir sans téléphoner au service', 'Moyenne'],
  ['US16', 'administrateur', 'gérer les comptes et relire le journal de toutes les actions', 'savoir qui a fait quoi et quand', 'Moyenne'],
  ['US17', "logiciel de l'hôpital", "lire l'état des lits au format HL7 FHIR", "l'échanger avec un autre système", 'Faible'],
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
  <ul><li>suivre le patient de son arrivée à son départ, avec un seul dossier ;</li><li>montrer l'état de chaque lit sur le plan de l'hôpital ;</li><li>proposer les lits qui conviennent à une demande, avec une explication ;</li><li>suivre le lit de la demande au nettoyage, dans un ordre imposé ;</li><li>prévenir chaque métier, en direct, de ce qui le concerne ;</li><li>garder une trace de chaque action.</li></ul>
  <h3>Le parcours couvert</h3>${o.parcours()}
  <h3>Périmètre</h3>
  <table><tr><th>Dans le projet</th><th>Hors du projet</th></tr><tr><td>Un hôpital fictif : 6 services, 88 lits, plus 12 lits d'afflux</td><td>Connexion à un hôpital réel et données de patients réels</td></tr><tr><td>Arrivée, tri, admission, séjour, transfert, sortie, nettoyage</td><td>Facturation, gestion des stocks et de la pharmacie</td></tr><tr><td>Dossier du séjour : constantes, prescriptions, examens, notes, documents de sortie</td><td>Dossier médical complet, imagerie, résultats de laboratoire détaillés</td></tr><tr><td>Recommandation et alertes par des règles lisibles</td><td>Toute décision clinique automatique</td></tr></table>
  <h2>5. Utilisateurs ciblés</h2>
  <table><tr><th>Acteur</th><th>Besoin principal</th></tr><tr><td>Agent des admissions</td><td>Enregistrer le patient et l'installer dès que le lit est prêt</td></tr><tr><td>Médecin</td><td>Voir les patients les plus graves, hospitaliser, prescrire, décider la sortie</td></tr><tr><td>Infirmier ou cadre de santé</td><td>Trier, surveiller, soigner et suivre son service</td></tr><tr><td>Brancardier</td><td>Savoir qui transporter, où et avec quelle urgence</td></tr><tr><td>Agent d'entretien</td><td>Savoir quel lit nettoyer en premier</td></tr><tr><td>Administrateur</td><td>Gérer les comptes, le plan d'afflux et le journal</td></tr><tr><td>Famille</td><td>Savoir où se trouve son proche, sans information médicale</td></tr></table>
  <h2>6. User stories</h2>
  <table class="story"><tr><th>N°</th><th>En tant que</th><th>Je veux</th><th>Afin de</th><th>Priorité</th></tr>${histoires.map(([n, q, v, a, p]) => `<tr><td>${n}</td><td>${q}</td><td>${v}</td><td>${a}</td><td class="pri">${p}</td></tr>`).join('')}</table>
  <h2>7. API et échange de données</h2>
  <p>Le projet crée sa propre API REST en JSON. L'interface l'utilise pour lire l'état des lits et pour chaque action. L'API publie aussi les lits au format HL7 FHIR (ressource <code>Location</code>), pour qu'un autre logiciel de santé puisse les lire.</p>
  <h2>8. Option IA</h2>
  <p>Deux agents intelligents, fondés sur des règles et non sur un apprentissage :</p>
  <ul><li><b>agent de proposition</b> (<i>goal-based</i>) : son but est de trouver le lit prêt qui convient le mieux. Il écarte les lits inadaptés et note les autres sur 100 ;</li><li><b>agent de veille</b> (<i>model-based</i>) : il tient à jour une image de l'hôpital, la compare à des seuils signale les retards et prévoit les lits libres sur 48 heures.</li></ul>
  <p>Le tri utilise aussi le score NEWS2 du Royal College of Physicians, une grille publiée qui additionne des points selon les constantes.</p>
  <p>Les agents recommandent. Une personne autorisée décide.</p>
  <h2>9. Originalité et valeur ajoutée</h2>
  <ul><li><b>Un plan vu du dessus.</b> Chaque lit est dessiné selon son état : drap rabattu, étiquette posée, patient couché, literie défaite, matelas nu, lit barré. L'état se lit sans légende et sans dépendre de la couleur.</li><li><b>Le patient et le lit dans le même parcours.</b> La décision de sortie du médecin prépare déjà l'arrivée du patient suivant.</li><li><b>Chaque métier reçoit ses propres annonces.</b> Le médecin apprend qu'un patient s'aggrave, les admissions qu'un lit est prêt, le brancardier qu'une course l'attend.</li><li><b>L'entretien fait partie du parcours.</b> Un lit quitté n'est jamais « disponible » avant d'avoir été nettoyé.</li><li><b>Une recommandation expliquée.</b> Chaque note montre ses quatre raisons.</li><li><b>Une attribution unique garantie</b> par la base de données, même si deux personnes valident au même instant.</li></ul>`,
});

export const Livrable_2_Conception_legere = (o) => ({
  titre: 'Livrable 2 : conception légère',
  sous: 'Version restructurée, décembre 2026',
  corps: `
  <h2 class="saut">1. Binôme</h2>
  <table><tr><th>Nom</th><th>Prénom</th><th>Filière</th></tr><tr><td>SENHAJI</td><td>Anas</td><td>${o.filiere}</td></tr><tr><td>BAYAD</td><td>Abdalalim</td><td>${o.filiere}</td></tr></table>
  <h2>2. Titre et objectif</h2>
  <p><b>LitGDS, plateforme de gestion dynamique des lits hospitaliers.</b> Son objectif est de suivre chaque patient de son arrivée à son départ, et de donner à tous les métiers une vue commune des lits, pour attribuer le bon lit, au bon patient, au bon moment.</p>
  <h3>Le parcours du patient</h3>${o.parcours()}
  <h3>Le cycle du lit</h3>
  <p>Le lit suit son propre cycle, dans un seul sens. Seule marche arrière : une réservation peut être annulée.</p>
  ${o.cycle()}
  <h3 class="saut">Principe graphique</h3>
  <p>Le lit est à la fois le sujet et l'alphabet de l'interface. Il est vu du dessus, comme sur un plan d'architecte, et la literie change de forme avec l'état. La couleur confirme la forme, elle ne la remplace pas.</p>
  <div class="palette">${[['#043a38', 'Vert profond', 'texte, murs'], ['#11a084', 'Vert', 'disponible'], ['#4a86e8', 'Bleu', 'réservé'], ['#ee6c5f', 'Corail', 'occupé'], ['#e0a93b', 'Ambre', 'nettoyage'], ['#8fb9ae', 'Gris vert', 'hors service']].map(([c, n, u]) => `<div><i style="background:${c}"></i><b>${n}</b><br><code>${c}</code><br>${u}</div>`).join('')}</div>
  <p>Police : Atkinson Hyperlegible, dessinée par le Braille Institute pour rester lisible par les personnes malvoyantes. Elle distingue bien les caractères proches, ce qui compte pour des codes comme B-08.</p>
  <h2>3. Maquettes</h2>
  <p>Chaque interface existe en version desktop (1440 × 1024) et mobile (390 × 844).</p>
  <h3>Page d'accueil</h3>${o.duo('accueil', "Les états d'un lit accueillent le visiteur, avec le nombre réel de lits dans chacun.")}
  <h3 class="saut">Tableau de bord</h3>${o.duo('plan', "Le plan des trois étages. La barre du haut sert de légende, de compteur et de filtre. À droite, ce qui demande une action.")}
  <h3>Page principale de gestion</h3>${o.duo('gestion', 'La liste des lits, ceux à traiter en premier, et la demande la plus pressée avec les lits proposés.')}
  <h3 class="saut">Patients</h3>${o.duo('patients', "Le parcours en colonnes. Chaque métier voit en premier les patients qui attendent un geste de sa part.")}
  <h3>Dossier du patient</h3>${o.duo('dossier', "Les étapes du séjour, le prochain geste, la surveillance, les traitements et la chronologie sur une seule page.")}
  <h3 class="saut">Brancardage</h3>${o.duo('brancardage', "Les courses à prendre, les urgentes en premier.")}
  <h3>Prévision</h3>${o.duo('prevision', "Les lits prêts attendus sur 48 heures, par service.")}
  <h2>4. Lien Figma</h2>
  <p>${o.figma}</p>
  <p>Le fichier contient treize écrans, en desktop et en mobile : les trois demandés (accueil, tableau de bord, gestion des lits), puis les autres pages du parcours. Le prototype est cliquable.</p>
  <h2 class="saut">5. Modélisation des données</h2>
  <figure>${o.mcd()}<figcaption>Diagramme de classes métier : dix-sept classes. Le séjour relie le patient à tout ce qui lui arrive ; le lit garde sa propre histoire.</figcaption></figure>
  <h2>6. Remarques et ajustements</h2>
  <table><tr><th>Sujet</th><th>Changement</th><th>Raison</th></tr>
  <tr><td>Parcours</td><td>Ajout du séjour : arrivée, tri, décision, soins, sortie et départ</td><td>Un lit ne se comprend pas sans le patient ; le projet commence maintenant à la porte de l'hôpital</td></tr>
  <tr><td>Métiers</td><td>Ajout du brancardier, et d'un accès pour la famille</td><td>Ils attendent une information que l'application possède déjà</td></tr>
  <tr><td>Interface</td><td>Les pastilles de couleur deviennent un plan d'étage avec des lits dessinés</td><td>L'état se lit par la forme ; l'utilisateur retrouve la disposition réelle des chambres</td></tr>
  <tr><td>Chiffres</td><td>88 lits partout : 21 disponibles, 2 réservés, 56 occupés, 5 à nettoyer, 3 en nettoyage, 1 hors service</td><td>Les premières maquettes affichaient des totaux différents d'un écran à l'autre</td></tr>
  <tr><td>Services</td><td>Six services sur trois étages, avec la Réanimation et la Maternité</td><td>La proximité entre services compte dans la note de l'agent</td></tr>
  <tr><td>Lit</td><td>Ajout de la chambre, du côté du couloir, de l'isolement et du moniteur</td><td>Dessiner le plan et respecter les besoins du patient</td></tr>
  <tr><td>Transfert</td><td>Un transfert est une admission de type TRANSFERT</td><td>Il suit le même chemin qu'une entrée, sans table supplémentaire</td></tr>
  <tr><td>Proposition</td><td>Ajout du détail de la note et du statut EXPIREE</td><td>Expliquer la note et garder l'historique</td></tr>
  <tr><td>Technique</td><td>Laravel et MySQL ; clés nommées <code>id</code> et <code>lit_id</code></td><td>Choix du binôme et convention de Laravel</td></tr>
  <tr><td>Établissement</td><td>« Centre hospitalier LitGDS », nom inventé</td><td>Aucun accord n'a été signé avec un établissement réel</td></tr></table>`,
});

export const Livrable_3_Rapport_final = (o) => ({
  titre: 'Livrable 3 : rapport final',
  sous: 'Décembre 2026',
  corps: `
  <h2 class="saut">Sommaire</h2>
  <ol class="sommaire">${['Le sujet traité', 'Les objectifs', 'Le parcours du patient et les fonctionnalités', 'Les principales interfaces', "L'architecture", 'La base de données', "L'API", 'Les deux agents', 'La sécurité', 'Les tests', 'Les difficultés rencontrées', 'Les améliorations possibles', 'Conclusion'].map((t, i) => `<li>${i + 1}. ${t}</li>`).join('')}</ol>
  <p style="margin-top:6mm"><b>Dépôt GitHub :</b> ${o.github}<br><b>Application en ligne :</b> ${o.site}</p>
  <p><b>En bref.</b> LitGDS est une application web qui suit chaque patient de son arrivée à son départ, et les 88 lits d'un hôpital fictif. Elle recommande un lit pour chaque patient, empêche la double attribution et prévient chaque métier, en direct, de ce qui le concerne. Elle est développée avec Laravel, MySQL et JavaScript.</p>
  <p><b>Version en ligne.</b> Une commande (<code>partager.bat</code>) relie l'adresse publique à l'application Laravel et MySQL qui tourne sur notre ordinateur, par un tunnel Cloudflare. Quand l'ordinateur est éteint, le site garde la même interface et les mêmes règles avec un serveur réécrit en JavaScript (dossier <code>enligne/</code>), car l'offre gratuite de Cloudflare n'exécute ni PHP ni MySQL.</p>

  <h2 class="saut">1. Le sujet traité</h2>
  <p>Un lit d'hôpital passe entre plusieurs mains : les admissions le demandent, un soignant l'attribue, l'entretien le remet en état. Quand l'information circule par téléphone ou sur papier, un lit propre peut rester vide sans que personne ne le sache, et un même lit peut être promis à deux patients.</p>
  <p>Notre idée tient en une phrase : <b>un lit quitté n'est pas un lit libre.</b> Nous avons donc relié deux histoires : celle du patient, de la porte d'entrée au retour à la maison, et celle du lit, nettoyage compris.</p>
  ${o.cycle()}
  <p>Un lit ne peut avancer que dans ce sens. Le serveur refuse tout autre passage. Seule une réservation peut être annulée, et le lit redevient alors disponible.</p>
  <h2>2. Les objectifs</h2>
  <ul><li>Suivre un patient de son arrivée à son départ dans un seul dossier.</li><li>Donner à six métiers la même vue des lits, à jour en quelques secondes.</li><li>Prévenir la bonne personne au bon moment.</li><li>Proposer les lits qui conviennent à un patient et dire pourquoi.</li><li>Garantir qu'un lit n'est attribué qu'une fois.</li><li>Réduire le temps perdu entre une sortie et l'arrivée suivante.</li><li>Garder une trace de chaque action.</li></ul>
  <p>Le prototype utilise uniquement des patients et des données fictifs. Il n'est relié à aucun hôpital.</p>

  <h2 class="saut">3. Le parcours du patient et les fonctionnalités</h2>
  ${o.parcours()}
  <table><tr><th>Étape</th><th>Ce que l'application permet</th><th>User story</th></tr>
  <tr><td>Arrivée</td><td>Ouvrir un dossier, ou retrouver un patient déjà venu ; imprimer son bracelet avec un QR code. Un patient inconnu peut être enregistré et identifié plus tard</td><td>US1</td></tr>
  <tr><td>Tri</td><td>Saisir les constantes ; le score NEWS2 est calculé et l'infirmier choisit le niveau de 1 à 5</td><td>US2</td></tr>
  <tr><td>Décision et lit</td><td>Renvoyer à domicile ou hospitaliser ; valider ou refuser un des trois lits proposés, relancer la recherche</td><td>US3, US4</td></tr>
  <tr><td>Séjour</td><td>Relever les constantes, prescrire, donner un traitement, saisir le résultat d'un examen, écrire une note, transférer</td><td>US7, US11</td></tr>
  <tr><td>Sortie</td><td>Rédiger le compte rendu, l'ordonnance et les consignes ; les imprimer ; vérifier les documents, les effets et les dispositifs au départ</td><td>US8</td></tr>
  <tr><td>Nettoyage</td><td>Voir les lits à nettoyer, du plus ancien au plus récent ; commencer et terminer</td><td>US9</td></tr></table>
  <h3>Autour du parcours</h3>
  <table><tr><th>Fonctionnalité</th><th>Ce que l'utilisateur peut faire</th><th>User story</th></tr>
  <tr><td>Plan des lits</td><td>Voir les 88 lits par étage, service et chambre ; filtrer par état ; ouvrir la fiche d'un lit</td><td>US5</td></tr>
  <tr><td>Notifications</td><td>Recevoir en direct les annonces de son métier et ouvrir le bon dossier en un clic</td><td>US6</td></tr>
  <tr><td>Brancardage</td><td>Demander un transport ; prendre une course, puis la terminer</td><td>US10</td></tr>
  <tr><td>Alertes et prévision</td><td>Voir les retards, les scores élevés, les services sous tension et les lits prêts attendus sur 48 heures</td><td>US12</td></tr>
  <tr><td>Lits en panne</td><td>Retirer un lit avec un motif, puis le remettre en service après nettoyage</td><td>US13</td></tr>
  <tr><td>Afflux massif</td><td>Ouvrir une zone de douze lits, prévenir tous les métiers, puis la refermer une fois vide</td><td>US14</td></tr>
  <tr><td>Espace famille</td><td>Avec un code, savoir où se trouve un proche et les heures de visite ; rien de médical</td><td>US15</td></tr>
  <tr><td>Équipe, journal, rapports</td><td>Gérer les comptes ; rechercher qui a fait quoi ; lire l'occupation et les délais sur sept jours</td><td>US16</td></tr>
  <tr><td>Échange FHIR</td><td>Lire l'état des lits au format HL7 FHIR R4</td><td>US17</td></tr></table>
  <h3>Qui est prévenu, et de quoi</h3>
  <table><tr><th>Métier</th><th>Annonces reçues en direct</th></tr>
  <tr><td>Admissions</td><td>lit prêt, lit réservé, hospitalisation décidée, sortie décidée</td></tr>
  <tr><td>Médecin</td><td>patient trié, patient qui s'aggrave, résultat d'examen, demande sans lit, lit prêt</td></tr>
  <tr><td>Infirmier</td><td>nouvelle arrivée, nouvelle prescription, lit réservé, patient qui s'aggrave, sortie décidée, transport terminé</td></tr>
  <tr><td>Entretien</td><td>lit à nettoyer, lit en panne, lit réparé</td></tr>
  <tr><td>Brancardier</td><td>transport demandé ou annulé</td></tr>
  <tr><td>Administrateur</td><td>demande sans lit, patient qui s'aggrave, panne, double attribution évitée</td></tr></table>
  <p>Tous les métiers sont prévenus quand le plan d'afflux est déclenché. Personne ne reçoit l'annonce de sa propre action.</p>
  <h3>Qui peut faire quoi</h3>
  <table><tr><th>Action</th><th>Admis.</th><th>Médecin</th><th>Infirmier</th><th>Entretien</th><th>Brancard.</th></tr>
  ${[['Enregistrer une arrivée ou un départ', 1, 0, 1, 0, 0], ['Trier, donner un traitement', 0, 0, 1, 0, 0], ['Hospitaliser, prescrire, décider la sortie', 0, 1, 0, 0, 0], ['Relever les constantes, écrire une note', 0, 1, 1, 0, 0], ['Valider ou refuser un lit, demander un transfert', 0, 1, 1, 0, 0], ['Installer le patient, ouvrir l’accès famille', 1, 0, 1, 0, 0], ['Demander un transport', 1, 1, 1, 0, 0], ['Faire un transport', 0, 0, 0, 0, 1], ['Nettoyer un lit', 0, 0, 0, 1, 0], ['Déclarer un lit en panne', 0, 0, 1, 1, 0], ['Lire les rapports', 0, 1, 1, 0, 0]].map(([a, ...d]) => `<tr><td>${a}</td>${d.map((x) => `<td>${x ? '<b>oui</b>' : 'non'}</td>`).join('')}</tr>`).join('')}</table>
  <p>L'administrateur peut tout faire ; lui seul gère les comptes, le plan d'afflux et le journal. Tous les utilisateurs connectés voient le plan. L'entretien n'y voit aucun nom de patient, et les admissions ne lisent pas la partie médicale du dossier. Un brancardier voit seulement le nom des patients qu'il transporte.</p>

  <h2 class="saut">4. Les principales interfaces</h2>
  <p>Chaque état a son dessin de lit, vu du dessus. On le reconnaît à sa forme, même sans distinguer les couleurs.</p>
  <h3>Page d'accueil</h3>${o.duo('accueil', "Les chiffres viennent de la base de données. Toucher un lit explique son état.")}
  <h3>Tableau de bord : le plan</h3>${o.duo('plan', 'Trois étages, des chambres avec leur porte, et le nom du service dans le couloir. « +4 d’ici 6 h » est le nombre de lits que l’agent de veille attend.')}
  <h3 class="saut">Patients</h3>${o.duo('patients', 'La page du médecin : les patients rangés par étape. Le carré de couleur est le niveau de tri.')}
  <h3>Dossier du patient</h3>${o.duo('dossier', 'Les étapes du séjour, le prochain geste à faire, la surveillance et les traitements.')}
  <h3 class="saut">Une notification en direct</h3>${o.image('notification', "L'entretien vient de terminer C-15. L'agent des admissions l'apprend aussitôt, en haut à droite.")}
  <h3 class="proche">Plan d'afflux massif</h3>${o.image('afflux', "Douze lits de plus, un bandeau sur tous les écrans et tous les métiers prévenus.")}
  <h3 class="saut">Gestion des lits</h3>${o.duo('gestion', 'La page principale de gestion : les lits qui demandent une action passent en premier.')}
  <h3>Admissions et propositions</h3>${o.duo('admissions', 'Chaque lit proposé montre sa note et les raisons de cette note.')}
  <h3 class="saut">Brancardage</h3>${o.duo('brancardage', "Les courses urgentes passent en premier. Le brancardier touche « Prendre », puis « Arrivé ».")}
  <h3>Entretien</h3>${o.duo('entretien', "La tournée d'entretien. Un lit qui attend depuis plus de 30 minutes s'affiche en rouge.")}
  <h3 class="saut">Fiche d'un lit</h3>${o.duo('fiche', "Un lit réservé : son patient attendu, l'action possible et son historique.")}
  <h3>Prévision sur 48 heures</h3>${o.duo('prevision', "Les lits prêts attendus si les sorties prévues ont lieu. Les arrivées futures ne sont pas comptées, et la page le dit.")}
  <h3 class="saut">Rapports</h3>${o.duo('rapports', 'Les indicateurs sont calculés à partir des séjours fictifs enregistrés dans la base.')}

  <h2>5. L'architecture</h2>
  <figure>${o.architecture()}<figcaption>Une action part du navigateur, passe par l'API et ne touche la base qu'à travers les règles métier. ParcoursPatient fait avancer le séjour, CycleDuLit fait avancer le lit.</figcaption></figure>
  <table><tr><th>Partie</th><th>Technologie</th><th>Rôle</th></tr><tr><td>Serveur</td><td>PHP 8.2 et Laravel 12</td><td>Pages, API, droits, règles métier</td></tr><tr><td>Base</td><td>MySQL (ou MariaDB, fourni avec XAMPP)</td><td>Données, clés étrangères, transactions</td></tr><tr><td>Interface</td><td>HTML, CSS et JavaScript, sans framework</td><td>Plan, formulaires, mise à jour automatique</td></tr><tr><td>Dessins</td><td>SVG</td><td>Un seul fichier, <code>lit.js</code>, dessine tous les lits</td></tr></table>

  <h2 class="saut">6. La base de données</h2>
  <figure>${o.mcd()}<figcaption>Les dix-sept tables métier de la base <code>litgds</code>.</figcaption></figure>
  <h3>Un lit, une seule attribution</h3>
  <p>C'est la règle la plus importante du projet. La validation se fait dans une transaction :</p>
  <ol><li>la ligne du lit est verrouillée avec <code>SELECT … FOR UPDATE</code> ; une seconde validation attend ;</li><li>le serveur vérifie que le lit est encore « disponible » ;</li><li>il passe le lit à « réservé », enregistre la décision et écrit dans le journal ;</li><li>la seconde validation reprend, trouve le lit réservé et reçoit un refus (code HTTP 409).</li></ol>
  <p>Le refus est écrit dans le journal, et l'agent propose aussitôt d'autres lits à la demande perdante.</p>
  <h3>Les données fictives</h3>
  <p>L'installation crée 88 lits, 12 lits d'afflux fermés, 10 comptes et dix jours d'activité inventée, soit environ 330 séjours. Les dates partent de l'heure de l'installation.</p>

  <h2 class="saut">7. L'API</h2>
  <p>Nous avons créé une API REST. Elle répond en JSON et demande une session ouverte. L'interface n'a aucun autre accès aux données.</p>
  <table><tr><th>Méthode</th><th>Adresse</th><th>Rôle</th></tr>${[['GET', '/api/etat', "État de l'hôpital et notifications du métier connecté"], ['GET, POST', '/api/sejours', 'Patients présents ; nouvelle arrivée'], ['GET', '/api/sejours/{id}', 'Dossier complet et chronologie'], ['POST', '/api/sejours/{id}/tri, /constantes, /notes', 'Tri et surveillance'], ['POST', '/api/sejours/{id}/hospitalisation, /sortie, /depart', 'Décisions du médecin et départ'], ['POST', '/api/sejours/{id}/prescriptions', 'Prescrire, avec contrôle des allergies'], ['POST', '/api/prescriptions/{id}/realisation, /arret', 'Traitement donné, résultat, arrêt'], ['POST', '/api/propositions/{id}/validation, /refus', 'Décider pour un lit proposé'], ['POST', '/api/admissions/{id}/recherche, /annulation', "Relancer l'agent ou annuler"], ['POST', '/api/lits/{id}/installation, /transfert', 'Installer ou transférer le patient'], ['POST', '/api/lits/{id}/nettoyage/debut, /fin', 'Suivre le nettoyage'], ['POST', '/api/lits/{id}/panne, /panne/fin', 'Retirer ou remettre un lit'], ['POST', '/api/sejours/{id}/transports', 'Demander un transport'], ['POST', '/api/transports/{id}/prise, /arrivee', 'Prendre et terminer la course'], ['POST', '/api/afflux, /api/afflux/fin', "Ouvrir et fermer le plan d'afflux"], ['POST', '/api/sejours/{id}/famille', 'Créer le code de la famille'], ['GET', '/api/rapports, /api/journal', 'Indicateurs et traces'], ['GET, POST', '/api/equipe', 'Comptes (administrateur)'], ['GET', '/api/fhir/Location', 'Lits au format HL7 FHIR R4']].map((l) => `<tr><td>${l[0]}</td><td><code>${l[1]}</code></td><td>${l[2]}</td></tr>`).join('')}</table>
  <p>Les codes de réponse ont un sens précis : 201 pour une création, 403 si le rôle ne permet pas l'action, 409 si l'état du lit ne la permet pas, 422 si la saisie est incomplète ou si le médicament prescrit correspond à une allergie notée au dossier.</p>
  <p><b>Mise à jour automatique.</b> Le navigateur relit l'état toutes les quatre secondes en envoyant le numéro du dernier événement connu. Si rien n'a changé, le serveur répond « 204, aucun contenu ». Une action faite sur un poste apparaît donc sur les autres sans recharger la page.</p>
  <p><b>Notifications.</b> Chaque action écrit une ligne dans le journal. Une table de <code>config/litgds.php</code> dit quels événements concernent chaque métier. L'état renvoie au navigateur les lignes récentes qui le concernent, et l'interface annonce les nouvelles.</p>
  <h3>L'échange HL7 FHIR</h3>
  <p>FHIR est la norme d'échange de HL7 pour les données de santé. Chaque lit y devient une ressource <code>Location</code> de type « lit », et son état suit la table HL7 v2-0116 : U pour inoccupé, O pour occupé, K pour contaminé (à nettoyer), H pour en nettoyage, C pour fermé (hors service).</p>

  <h2>8. Les deux agents</h2>
  <h3>L'agent de proposition (goal-based)</h3>
  <p>Il écarte d'abord les lits qui ne sont pas prêts, qui n'ont pas l'isolement ou le moniteur demandé, ou qui sont réservés à la Réanimation ou à la Maternité. Il note ensuite les autres :</p>
  <table><tr><th>Critère</th><th>Points</th><th>Règle</th></tr><tr><td>Service</td><td>50</td><td>50 pour le service demandé, 25 pour le même étage, 10 ailleurs</td></tr><tr><td>Équipement</td><td>20</td><td>10 points de moins par équipement inutile, pour garder l'isolement et les moniteurs à ceux qui en ont besoin</td></tr><tr><td>Équilibre</td><td>15</td><td>Plus le service a de lits libres, plus la note monte ; le maximum est atteint à 40 %</td></tr><tr><td>Rotation</td><td>15</td><td>Le lit prêt depuis le plus longtemps passe devant ; maximum après 12 heures</td></tr></table>
  <h3>L'agent de veille (model-based)</h3>
  <p>Il connaît l'état des lits, le temps passé dans chaque état et les sorties prévues. Il signale une demande urgente sans lit après 10 minutes, un lit non nettoyé après 30 minutes, un patient attendu mais absent après 60 minutes et un service occupé à 85 % ou plus. Il suit aussi les patients : tri non fait après 10 minutes, attente du médecin trop longue pour le niveau de tri, score NEWS2 de 7 ou plus. Enfin, il prévoit les lits prêts sur 48 heures à partir des sorties prévues et du temps de nettoyage moyen observé.</p>
  <h3>Le score de gravité</h3>
  <p>NEWS2 donne des points à sept mesures : respiration, saturation, oxygène, tension, pouls, conscience et température. Plus le total est élevé, plus la surveillance doit être étroite. L'application calcule le score et prévient le médecin à partir de 7. Elle aide à repérer un patient qui s'aggrave et ne pose aucun diagnostic.</p>
  <p>Ces agents suivent des règles que l'on peut lire et modifier dans <code>config/litgds.php</code>. Ils n'apprennent pas à partir de données et ne prennent aucune décision clinique.</p>

  <h2>9. La sécurité</h2>
  <ul><li>Les mots de passe sont hachés (bcrypt) et le nombre d'essais de connexion est limité.</li><li>Chaque action est contrôlée côté serveur selon le rôle, même si le bouton est absent de l'écran.</li><li>Les écritures exigent un jeton CSRF.</li><li>Les requêtes SQL sont préparées et tout texte saisi est échappé avant l'affichage.</li><li>Le serveur n'envoie à chaque métier que ce qu'il a le droit de lire.</li><li>Le code de la famille ne donne aucune information médicale, et un soignant peut le fermer.</li><li>Un compte désactivé ne peut plus se connecter.</li><li>L'application n'offre aucun moyen de modifier ou d'effacer le journal.</li></ul>
  <h2>10. Les tests</h2>
  <p>Vingt et un tests automatiques vérifient l'API avec une vraie base MySQL : parcours complet de l'arrivée au départ, retour à domicile, aggravation annoncée au médecin, allergie bloquée, transport, panne, afflux, espace famille, double attribution, transfert, droits de chaque métier et format FHIR. Tous réussissent.</p>
  <p>Nous avons aussi suivi un patient dans un navigateur, de l'arrivée au nettoyage du lit, avec six métiers connectés en même temps, en local et sur le site public. Seize essais supplémentaires vérifient le serveur JavaScript du site. Enfin, nous avons lancé huit fois deux validations simultanées du même lit : à chaque fois, une seule a été acceptée.</p>
  <h2>11. Les difficultés rencontrées</h2>
  <table><tr><th>Difficulté</th><th>Solution</th></tr>
  <tr><td>Deux validations au même instant pour un même lit</td><td>Transaction et verrou sur la ligne du lit, puis vérification de l'état</td></tr>
  <tr><td>Prévenir sans noyer : trop d'annonces, et plus personne ne les lit</td><td>Une liste d'événements par métier, et jamais d'annonce pour ses propres actions</td></tr>
  <tr><td>Partager un dossier sans tout montrer à tous</td><td>Le serveur retire les parties médicales ou les noms avant l'envoi, selon le métier</td></tr>
  <tr><td>Un transfert touche deux lits, avec un risque de blocage mutuel</td><td>Les verrous sont pris dans l'ordre des identifiants, et la transaction est rejouée jusqu'à trois fois</td></tr>
  <tr><td>Garder tous les écrans à jour sans serveur de messagerie</td><td>Lecture toutes les quatre secondes, avec un numéro de version et une réponse vide si rien n'a changé</td></tr>
  <tr><td>Faire tenir 88 lits sur un écran de téléphone</td><td>Les services s'empilent, et les chambres gardent leur disposition</td></tr>
  <tr><td>Des totaux différents d'une maquette à l'autre</td><td>Tous les chiffres sont maintenant calculés à partir de la base</td></tr>
  <tr><td>Des données fictives qui vieillissent</td><td>L'historique est recalculé à partir de l'heure de l'installation</td></tr></table>
  <h2>12. Les améliorations possibles</h2>
  <ul><li>Limiter les actions d'un soignant aux lits de son service.</li><li>Remplacer la lecture régulière par une connexion permanente (WebSocket).</li><li>Prévoir les sorties à partir de l'historique, avec un modèle entraîné et évalué.</li><li>Recevoir les entrées et les sorties du système d'information de l'hôpital (messages HL7 ADT).</li><li>Envoyer les notifications même quand l'application est fermée.</li><li>Vérifier les interactions entre médicaments avec une base officielle, en plus des allergies.</li><li>Tester l'application avec de vrais soignants, après accord d'un établissement.</li></ul>
  <h2>13. Conclusion</h2>
  <p>LitGDS montre qu'en suivant le patient et le lit dans un même parcours, on peut relier six métiers sans un seul appel téléphonique. Le prototype va de l'arrivée au retour à la maison, garantit une attribution unique et explique ses recommandations. La prochaine étape serait de l'essayer avec un service hospitalier volontaire.</p>
  <h3>Références</h3>
  <ul><li>Laravel, documentation : laravel.com/docs/12.x</li><li>HL7 FHIR R4, ressource Location : hl7.org/fhir/R4/location.html</li><li>HL7, table 0116 Bed Status : terminology.hl7.org/CodeSystem-v2-0116.html</li><li>Royal College of Physicians, National Early Warning Score (NEWS) 2, 2017</li><li>MySQL, lectures verrouillantes : dev.mysql.com/doc/refman/8.0/en/innodb-locking-reads.html</li><li>Atkinson Hyperlegible, Braille Institute, licence SIL OFL 1.1</li></ul>`,
});
