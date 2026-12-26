<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasManyThrough;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Database\Eloquent\Relations\HasOneThrough;

/** Le séjour d'un patient, de son arrivée à son départ. */
class Sejour extends Model
{
    public $timestamps = false;

    protected $guarded = [];

    protected function casts(): array
    {
        return [
            'date_arrivee' => 'datetime', 'date_tri' => 'datetime', 'date_decision' => 'datetime', 'date_installation' => 'datetime',
            'date_sortie_decidee' => 'datetime', 'date_sortie' => 'datetime', 'sortie_rendez_vous' => 'datetime',
        ];
    }

    public function patient(): BelongsTo
    {
        return $this->belongsTo(Patient::class);
    }

    public function medecin(): BelongsTo
    {
        return $this->belongsTo(Utilisateur::class, 'medecin_id');
    }

    public function admissions(): HasMany
    {
        return $this->hasMany(Admission::class);
    }

    public function occupations(): HasManyThrough
    {
        return $this->hasManyThrough(Occupation::class, Admission::class);
    }

    public function occupationEnCours(): HasOneThrough
    {
        return $this->hasOneThrough(Occupation::class, Admission::class)->whereNull('date_sortie');
    }

    /** Demande de lit encore ouverte : première entrée ou transfert. */
    public function demandeOuverte(): HasOne
    {
        return $this->hasOne(Admission::class)->whereIn('statut', ['EN_ATTENTE', 'VALIDEE']);
    }

    public function constantes(): HasMany
    {
        return $this->hasMany(Constante::class)->orderBy('date')->orderBy('id');
    }

    public function derniereConstante(): HasOne
    {
        return $this->hasOne(Constante::class)->latestOfMany();
    }

    public function prescriptions(): HasMany
    {
        return $this->hasMany(Prescription::class)->orderByDesc('id');
    }

    public function notes(): HasMany
    {
        return $this->hasMany(NoteSuivi::class)->orderByDesc('id');
    }

    public function transports(): HasMany
    {
        return $this->hasMany(Transport::class)->orderByDesc('id');
    }

    /** Heure du début de l'étape en cours. */
    public function depuis(): \Carbon\CarbonInterface
    {
        return match ($this->etape) {
            'TRIE' => $this->date_tri, 'LIT_DEMANDE' => $this->date_decision, 'HOSPITALISE' => $this->date_installation,
            'SORTIE_DECIDEE' => $this->date_sortie_decidee, 'SORTI' => $this->date_sortie, default => null,
        } ?? $this->date_arrivee;
    }
}
