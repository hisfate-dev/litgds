<?php

namespace Database\Seeders;

use App\Models\Lit;
use App\Models\Role;
use App\Models\Service;
use App\Models\Utilisateur;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

/** Rôles, comptes de départ, services et lits. */
class StructureSeeder extends Seeder
{
    public const MOT_DE_PASSE = 'litgds-2026';

    // Chambres d'une rangée : nombre de lits par chambre. Un seul lit = chambre d'isolement.
    private const SERVICES = [
        ['Urgences', 'A', 0, [2, 2, 2, 1]],
        ['Réanimation', 'R', 0, [1, 1, 1, 1, 1]],
        ['Médecine', 'B', 1, [1, 2, 2, 2, 2, 1]],
        ['Maternité', 'M', 1, [2, 2, 2]],
        ['Chirurgie', 'C', 2, [2, 2, 2, 2, 1]],
        ['Cardiologie', 'D', 2, [2, 2, 2, 1]],
        ["Zone d'afflux", 'X', 0, [6]],              // fermée ; ouverte par le plan d'afflux massif
    ];

    public function run(): void
    {
        foreach (config('litgds.roles') as $code => $libelle) {
            Role::create(compact('code', 'libelle'));
        }

        foreach (self::SERVICES as [$nom, $lettre, $etage, $chambres]) {
            $service = Service::create(compact('nom', 'lettre', 'etage') + ['capacite' => 2 * array_sum($chambres), 'ouvert' => $lettre !== 'X']);
            $debut = match ($lettre) { 'R', 'M', 'D' => 50, 'X' => 90, default => 0 };        // seconde aile de l'étage
            $numero = 0;
            foreach (['haut', 'bas'] as $i => $cote) {
                $rang = 0;
                foreach ($chambres as $c => $nombre) {
                    for ($k = 0; $k < $nombre; $k++) {
                        Lit::create([
                            'code' => sprintf('%s-%02d', $lettre, ++$numero), 'service_id' => $service->id,
                            'chambre' => $etage * 100 + $debut + $i * count($chambres) + $c + 1,
                            'cote' => $cote, 'rang' => ++$rang, 'isolement' => $nombre === 1,
                            'moniteur' => $nom === 'Réanimation' || (in_array($nom, ['Urgences', 'Cardiologie']) && $cote === 'haut'),
                            'derniere_maj' => now(),
                        ]);
                    }
                }
            }
        }

        $hash = Hash::make(self::MOT_DE_PASSE);
        $equipe = [
            ['Salma', 'Bennis', 'admission', 'ADMISSION', null],
            ['Youssef', 'Tazi', 'medecin', 'MEDECIN', 'Médecine'],
            ['Nadia', 'Chraibi', 'infirmier', 'INFIRMIER', 'Chirurgie'],
            ['Omar', 'Fassi', 'entretien', 'ENTRETIEN', null],
            ['Leila', 'Mansouri', 'admin', 'ADMIN', null],
            ['Karim', 'Alami', 'medecin2', 'MEDECIN', 'Cardiologie'],
            ['Hind', 'Ziani', 'infirmier2', 'INFIRMIER', 'Urgences'],
            ['Rachid', 'Naciri', 'entretien2', 'ENTRETIEN', null],
            ['Samir', 'Lazrak', 'brancardier', 'BRANCARDIER', null],
            ['Adil', 'Benkirane', 'brancardier2', 'BRANCARDIER', null],
        ];
        foreach ($equipe as [$prenom, $nom, $email, $role, $service]) {
            Utilisateur::create([
                'prenom' => $prenom, 'nom' => $nom, 'email' => "$email@litgds.local", 'mot_de_passe' => $hash,
                'role_id' => Role::where('code', $role)->value('id'),
                'service_id' => $service ? Service::where('nom', $service)->value('id') : null,
            ]);
        }
    }
}
