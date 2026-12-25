<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Foundation\Auth\User as Authenticatable;

class Utilisateur extends Authenticatable
{
    public $timestamps = false;

    protected $guarded = [];

    protected $hidden = ['mot_de_passe'];

    protected $with = ['role'];

    protected function casts(): array
    {
        return ['mot_de_passe' => 'hashed', 'actif' => 'boolean'];
    }

    public function getAuthPasswordName(): string
    {
        return 'mot_de_passe';
    }

    /** Pas de connexion persistante : un poste d'hôpital est souvent partagé. */
    public function getRememberTokenName(): string
    {
        return '';
    }

    public function role(): BelongsTo
    {
        return $this->belongsTo(Role::class);
    }

    public function service(): BelongsTo
    {
        return $this->belongsTo(Service::class);
    }

    public function nomComplet(): string
    {
        return "{$this->prenom} {$this->nom}";
    }

    public function peut(string $action): bool
    {
        return $this->role->code === 'ADMIN'
            || in_array($this->role->code, config('litgds.droits')[$action] ?? [], true);
    }

    /** @return list<string> */
    public function droits(): array
    {
        return array_values(array_filter(array_keys(config('litgds.droits')), fn ($a) => $this->peut($a)));
    }
}
