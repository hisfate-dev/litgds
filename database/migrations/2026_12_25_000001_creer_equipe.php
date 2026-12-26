<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('roles', function (Blueprint $t) {
            $t->id();
            $t->string('code', 20)->unique();
            $t->string('libelle', 60);
        });

        Schema::create('services', function (Blueprint $t) {
            $t->id();
            $t->string('nom', 60)->unique();
            $t->char('lettre', 1)->unique();
            $t->unsignedTinyInteger('etage');
            $t->unsignedSmallInteger('capacite');
            // La zone d'afflux reste fermée ; le plan d'afflux massif l'ouvre.
            $t->boolean('ouvert')->default(true);
            $t->dateTime('ouvert_depuis')->nullable();
            $t->string('ouvert_motif', 160)->nullable();
        });

        Schema::create('utilisateurs', function (Blueprint $t) {
            $t->id();
            $t->string('nom', 60);
            $t->string('prenom', 60);
            $t->string('email', 120)->unique();
            $t->string('mot_de_passe');
            $t->boolean('actif')->default(true);
            $t->foreignId('role_id')->constrained('roles');
            $t->foreignId('service_id')->nullable()->constrained('services');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('utilisateurs');
        Schema::dropIfExists('services');
        Schema::dropIfExists('roles');
    }
};
