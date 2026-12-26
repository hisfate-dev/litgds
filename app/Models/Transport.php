<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** Une course de brancardage. */
class Transport extends Model
{
    public $timestamps = false;

    protected $guarded = [];

    protected function casts(): array
    {
        return ['urgent' => 'boolean', 'date_demande' => 'datetime', 'date_debut' => 'datetime', 'date_fin' => 'datetime'];
    }

    public function sejour(): BelongsTo
    {
        return $this->belongsTo(Sejour::class);
    }

    public function demandeur(): BelongsTo
    {
        return $this->belongsTo(Utilisateur::class, 'demandeur_id');
    }

    public function brancardier(): BelongsTo
    {
        return $this->belongsTo(Utilisateur::class, 'brancardier_id');
    }
}
