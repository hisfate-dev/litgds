<?php

/*
| Réglages métier de LitGDS : rôles, droits et seuils des alertes.
*/

return [
    'etablissement' => 'Hôpital de démonstration',

    'roles' => [
        'ADMISSION' => 'Agent des admissions',
        'MEDECIN' => 'Médecin',
        'INFIRMIER' => 'Infirmier / cadre de santé',
        'ENTRETIEN' => "Agent d'entretien",
        'ADMIN' => 'Administrateur',
    ],

    // Qui a le droit de faire quoi. L'administrateur peut tout faire.
    'droits' => [
        'admission.creer' => ['ADMISSION', 'MEDECIN'],
        'admission.annuler' => ['ADMISSION', 'MEDECIN'],
        'admission.recalculer' => ['ADMISSION', 'MEDECIN', 'INFIRMIER'],
        'proposition.valider' => ['MEDECIN', 'INFIRMIER'],
        'proposition.refuser' => ['MEDECIN', 'INFIRMIER'],
        'lit.installer' => ['ADMISSION', 'INFIRMIER'],
        'lit.liberer' => ['ADMISSION', 'INFIRMIER'],
        'lit.sortie' => ['MEDECIN', 'INFIRMIER'],
        'lit.transfert' => ['MEDECIN', 'INFIRMIER'],
        'nettoyage.commencer' => ['ENTRETIEN'],
        'nettoyage.terminer' => ['ENTRETIEN'],
        'equipe.gerer' => [],
    ],

    // Seuils utilisés par l'agent de veille (minutes, sauf mention contraire).
    'seuils' => [
        'nettoyage_attente' => 30,
        'nettoyage_duree' => 45,
        'reservation' => 60,
        'admission' => ['URGENTE' => 10, 'HAUTE' => 30, 'NORMALE' => 90],
        'tension' => 85, // taux d'occupation d'un service, en %
        'horizon_prevision' => 6, // heures
    ],

    // Poids de l'agent de proposition. Leur somme vaut 100.
    'poids' => [
        'service' => 50,
        'equipement' => 20,
        'equilibre' => 15,
        'rotation' => 15,
    ],
];
