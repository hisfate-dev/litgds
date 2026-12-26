<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** Trace horodatée de chaque action. L'application n'y fait que des ajouts. */
class JournalEvenement extends Model
{
    public $timestamps = false;

    protected $table = 'journal_evenements';

    protected $guarded = [];

    protected function casts(): array
    {
        return ['horodatage' => 'datetime'];
    }

    public function utilisateur(): BelongsTo
    {
        return $this->belongsTo(Utilisateur::class);
    }

    public static function noter(string $type, Model $cible, string $description, ?Utilisateur $par, ?int $sejour = null): self
    {
        return self::create([
            'horodatage' => now(),
            'type_action' => $type,
            'entite' => class_basename($cible),
            'entite_id' => $cible->getKey(),
            'sejour_id' => $sejour ?? ($cible instanceof Sejour ? $cible->id : null),
            'description' => mb_substr($description, 0, 200),
            'utilisateur_id' => $par?->id,
            'role' => $par?->role->code,
        ]);
    }
}
