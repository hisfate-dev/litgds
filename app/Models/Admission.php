<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/** Demande de lit : une entrée à l'hôpital ou un transfert entre services. */
class Admission extends Model
{
    public $timestamps = false;

    protected $guarded = [];

    protected function casts(): array
    {
        return [
            'date_demande' => 'datetime',
            'besoin_isolement' => 'boolean',
            'besoin_moniteur' => 'boolean',
        ];
    }

    public function patient(): BelongsTo
    {
        return $this->belongsTo(Patient::class);
    }

    public function sejour(): BelongsTo
    {
        return $this->belongsTo(Sejour::class);
    }

    public function service(): BelongsTo
    {
        return $this->belongsTo(Service::class);
    }

    public function auteur(): BelongsTo
    {
        return $this->belongsTo(Utilisateur::class, 'utilisateur_id');
    }

    public function propositions(): HasMany
    {
        return $this->hasMany(Proposition::class);
    }

    /** Celles qui comptent encore : à décider, ou validée. */
    public function propositionsUtiles(): HasMany
    {
        return $this->propositions()->whereIn('statut', ['PROPOSEE', 'VALIDEE'])->orderBy('rang');
    }
}
