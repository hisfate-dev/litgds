<?php

namespace App\Models;

use App\Enums\EtatLit;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

class Lit extends Model
{
    public $timestamps = false;

    protected $guarded = [];

    protected function casts(): array
    {
        return [
            'etat' => EtatLit::class,
            'derniere_maj' => 'datetime',
            'isolement' => 'boolean',
            'moniteur' => 'boolean',
        ];
    }

    public function service(): BelongsTo
    {
        return $this->belongsTo(Service::class);
    }

    public function occupations(): HasMany
    {
        return $this->hasMany(Occupation::class);
    }

    public function occupationEnCours(): HasOne
    {
        return $this->hasOne(Occupation::class)->whereNull('date_sortie');
    }

    /** Proposition validée pour un patient qui n'est pas encore installé. */
    public function reservation(): HasOne
    {
        return $this->hasOne(Proposition::class)->where('statut', 'VALIDEE')
            ->whereHas('admission', fn ($q) => $q->where('statut', 'VALIDEE'));
    }

    public function tacheEnCours(): HasOne
    {
        return $this->hasOne(TacheNettoyage::class)->where('statut', '!=', 'TERMINEE');
    }

    public function panneEnCours(): HasOne
    {
        return $this->hasOne(Panne::class)->whereNull('date_fin');
    }
}
