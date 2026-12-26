<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Service extends Model
{
    public $timestamps = false;

    protected $guarded = [];

    protected function casts(): array
    {
        return ['ouvert' => 'boolean', 'ouvert_depuis' => 'datetime'];
    }

    public function lits(): HasMany
    {
        return $this->hasMany(Lit::class);
    }
}
