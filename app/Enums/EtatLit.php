<?php

namespace App\Enums;

/** Les cinq états d'un lit et les seuls passages autorisés de l'un à l'autre. */
enum EtatLit: string
{
    case Disponible = 'DISPONIBLE';
    case Reserve = 'RESERVE';
    case Occupe = 'OCCUPE';
    case ANettoyer = 'A_NETTOYER';
    case EnNettoyage = 'EN_NETTOYAGE';

    public function libelle(): string
    {
        return match ($this) {
            self::Disponible => 'Disponible',
            self::Reserve => 'Réservé',
            self::Occupe => 'Occupé',
            self::ANettoyer => 'À nettoyer',
            self::EnNettoyage => 'En nettoyage',
        };
    }

    /** @return list<self> */
    public function suivants(): array
    {
        return match ($this) {
            self::Disponible => [self::Reserve],
            self::Reserve => [self::Occupe, self::Disponible],
            self::Occupe => [self::ANettoyer],          // jamais directement disponible
            self::ANettoyer => [self::EnNettoyage],
            self::EnNettoyage => [self::Disponible],
        };
    }

    public function peutDevenir(self $cible): bool
    {
        return in_array($cible, $this->suivants(), true);
    }

    /** Code HL7 v2 (table 0116, Bed Status) repris par FHIR dans Location.operationalStatus. */
    public function codeHl7(): string
    {
        return match ($this) {
            self::Disponible, self::Reserve => 'U',     // Unoccupied
            self::Occupe => 'O',                        // Occupied
            self::ANettoyer => 'K',                     // Contaminated
            self::EnNettoyage => 'H',                   // Housekeeping
        };
    }
}
