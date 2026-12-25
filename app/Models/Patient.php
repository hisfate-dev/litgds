<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/** Patient fictif : aucune donnée réelle dans ce prototype. */
class Patient extends Model
{
    public $timestamps = false;

    protected $guarded = [];

    protected function casts(): array
    {
        return ['date_naissance' => 'date'];
    }
}
