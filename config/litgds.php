<?php

/*
| Réglages métier de LitGDS : rôles, droits, seuils des alertes et notifications.
*/

return [
    'etablissement' => 'Centre hospitalier LitGDS',

    'roles' => [
        'ADMISSION' => 'Agent des admissions',
        'MEDECIN' => 'Médecin',
        'INFIRMIER' => 'Infirmier / cadre de santé',
        'ENTRETIEN' => "Agent d'entretien",
        'BRANCARDIER' => 'Brancardier',
        'ADMIN' => 'Administrateur',
    ],

    // Qui a le droit de faire quoi. L'administrateur peut tout faire.
    'droits' => [
        // Le parcours du patient
        'dossier.lire' => ['ADMISSION', 'MEDECIN', 'INFIRMIER'],     // identité, étapes, lit
        'dossier.soins' => ['MEDECIN', 'INFIRMIER'],                 // tout ce qui est médical
        'sejour.creer' => ['ADMISSION', 'INFIRMIER'],
        'patient.modifier' => ['ADMISSION', 'INFIRMIER'],
        'sejour.trier' => ['INFIRMIER'],
        'sejour.decider' => ['MEDECIN'],                             // hospitaliser, décider la sortie
        'sejour.surveiller' => ['MEDECIN', 'INFIRMIER'],             // constantes et notes
        'soin.prescrire' => ['MEDECIN'],
        'soin.realiser' => ['INFIRMIER'],
        'sejour.depart' => ['ADMISSION', 'INFIRMIER'],
        'famille.gerer' => ['ADMISSION', 'INFIRMIER'],
        // Les lits
        'admission.annuler' => ['ADMISSION', 'MEDECIN'],
        'admission.recalculer' => ['ADMISSION', 'MEDECIN', 'INFIRMIER'],
        'proposition.valider' => ['MEDECIN', 'INFIRMIER'],
        'proposition.refuser' => ['MEDECIN', 'INFIRMIER'],
        'lit.installer' => ['ADMISSION', 'INFIRMIER'],
        'lit.liberer' => ['ADMISSION', 'INFIRMIER'],
        'lit.transfert' => ['MEDECIN', 'INFIRMIER'],
        'lit.panne' => ['INFIRMIER', 'ENTRETIEN'],
        'nettoyage.commencer' => ['ENTRETIEN'],
        'nettoyage.terminer' => ['ENTRETIEN'],
        // Le reste de l'hôpital
        'transport.demander' => ['ADMISSION', 'MEDECIN', 'INFIRMIER'],
        'transport.faire' => ['BRANCARDIER'],
        'afflux.gerer' => [],
        'rapport.lire' => ['MEDECIN', 'INFIRMIER'],
        'journal.lire' => [],
        'equipe.gerer' => [],
    ],

    // Événements annoncés à chaque métier, en direct. On ne reçoit jamais ses propres actions.
    'notifications' => [
        'ADMISSION' => ['LIT_PRET', 'NETTOYAGE_FIN', 'RESERVATION', 'SORTIE_DECIDEE', 'HOSPITALISATION', 'AFFLUX_OUVERT', 'AFFLUX_FERME'],
        'MEDECIN' => ['LIT_PRET', 'TRI', 'AGGRAVATION', 'RESULTAT', 'SANS_LIT', 'AFFLUX_OUVERT', 'AFFLUX_FERME'],
        'INFIRMIER' => ['ARRIVEE', 'PRESCRIPTION', 'RESERVATION', 'DEMANDE', 'LIT_PRET', 'AGGRAVATION', 'SORTIE_DECIDEE', 'TRANSPORT_FIN', 'AFFLUX_OUVERT', 'AFFLUX_FERME'],
        'ENTRETIEN' => ['SORTIE', 'PANNE', 'PANNE_FIN', 'AFFLUX_OUVERT'],
        'BRANCARDIER' => ['TRANSPORT_DEMANDE', 'TRANSPORT_ANNULE', 'AFFLUX_OUVERT'],
        'ADMIN' => ['SANS_LIT', 'AGGRAVATION', 'PANNE', 'PANNE_FIN', 'REFUS_DOUBLE', 'AFFLUX_OUVERT', 'AFFLUX_FERME'],
    ],

    // Seuils utilisés par l'agent de veille (minutes, sauf mention contraire).
    'seuils' => [
        'nettoyage_attente' => 30,
        'nettoyage_duree' => 45,
        'reservation' => 60,
        'admission' => ['URGENTE' => 10, 'HAUTE' => 30, 'NORMALE' => 90],
        'arrivee' => 10,            // un patient arrivé attend le tri
        'tri' => [1 => 0, 2 => 15, 3 => 60, 4 => 120, 5 => 240], // un patient trié attend le médecin, selon son niveau
        'transport' => 20,
        'score' => 7,               // score NEWS2 qui déclenche l'alerte
        'tension' => 85,            // taux d'occupation d'un service, en %
        'horizon_prevision' => 6,   // heures
    ],

    // Poids de l'agent de proposition. Leur somme vaut 100.
    'poids' => [
        'service' => 50,
        'equipement' => 20,
        'equilibre' => 15,
        'rotation' => 15,
    ],

    // Allergie notée au dossier => mots qui déclenchent l'alerte dans une prescription.
    'allergies' => [
        'penicilline' => ['penicilline', 'amoxicilline', 'ampicilline', 'oxacilline', 'piperacilline'],
        'aspirine' => ['aspirine', 'acetylsalicylique'],
        'ains' => ['ketoprofene', 'ibuprofene', 'diclofenac', 'aspirine'],
        'iode' => ['iode', 'injecte'],
    ],

    'visites' => ['defaut' => 'tous les jours de 14 h à 19 h', 'Réanimation' => 'tous les jours de 13 h à 14 h et de 18 h à 19 h, deux personnes à la fois'],
];
