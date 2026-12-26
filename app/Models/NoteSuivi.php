<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** Observation écrite pendant le séjour. */
class NoteSuivi extends Model
{
    public $timestamps = false;

    protected $table = 'notes_suivi';

    protected $guarded = [];

    protected function casts(): array
    {
        return ['date' => 'datetime'];
    }

    public function auteur(): BelongsTo
    {
        return $this->belongsTo(Utilisateur::class, 'utilisateur_id');
    }
}
