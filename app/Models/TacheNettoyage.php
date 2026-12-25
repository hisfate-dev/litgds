<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class TacheNettoyage extends Model
{
    public $timestamps = false;

    protected $table = 'taches_nettoyage';

    protected $guarded = [];

    protected function casts(): array
    {
        return ['date_creation' => 'datetime', 'date_debut' => 'datetime', 'date_fin' => 'datetime'];
    }

    public function agent(): BelongsTo
    {
        return $this->belongsTo(Utilisateur::class, 'agent_id');
    }
}
