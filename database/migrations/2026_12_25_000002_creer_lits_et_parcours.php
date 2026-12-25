<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('lits', function (Blueprint $t) {
            $t->id();
            $t->string('code', 6)->unique();
            $t->foreignId('service_id')->constrained('services');
            $t->unsignedSmallInteger('chambre');
            $t->enum('cote', ['haut', 'bas']);           // côté du couloir, pour dessiner le plan
            $t->unsignedTinyInteger('rang');
            $t->boolean('isolement')->default(false);    // chambre individuelle
            $t->boolean('moniteur')->default(false);
            $t->enum('etat', ['DISPONIBLE', 'RESERVE', 'OCCUPE', 'A_NETTOYER', 'EN_NETTOYAGE'])->default('DISPONIBLE')->index();
            $t->dateTime('derniere_maj');
        });

        Schema::create('patients', function (Blueprint $t) {
            $t->id();
            $t->string('identifiant_fictif', 12)->unique();
            $t->string('nom', 80);
            $t->enum('sexe', ['F', 'M']);
            $t->date('date_naissance');
        });

        Schema::create('admissions', function (Blueprint $t) {
            $t->id();
            $t->enum('type', ['ENTREE', 'TRANSFERT'])->default('ENTREE');
            $t->enum('priorite', ['URGENTE', 'HAUTE', 'NORMALE'])->default('NORMALE');
            $t->enum('statut', ['EN_ATTENTE', 'VALIDEE', 'PLACEE', 'TERMINEE', 'ANNULEE'])->default('EN_ATTENTE')->index();
            $t->boolean('besoin_isolement')->default(false);
            $t->boolean('besoin_moniteur')->default(false);
            $t->string('motif', 160)->nullable();
            $t->dateTime('date_demande');
            $t->foreignId('patient_id')->constrained('patients');
            $t->foreignId('service_id')->constrained('services');          // service demandé
            $t->foreignId('utilisateur_id')->constrained('utilisateurs');  // auteur de la demande
        });

        Schema::create('propositions', function (Blueprint $t) {
            $t->id();
            $t->foreignId('admission_id')->constrained('admissions')->cascadeOnDelete();
            $t->foreignId('lit_id')->constrained('lits');
            $t->unsignedTinyInteger('score');
            $t->unsignedTinyInteger('rang');
            $t->json('criteres');                                          // détail du score, pour l'expliquer
            $t->enum('statut', ['PROPOSEE', 'VALIDEE', 'REFUSEE', 'EXPIREE'])->default('PROPOSEE');
            $t->dateTime('date_proposition');
            $t->foreignId('valideur_id')->nullable()->constrained('utilisateurs');
            $t->dateTime('date_decision')->nullable();
            $t->index(['admission_id', 'statut']);
        });

        Schema::create('occupations', function (Blueprint $t) {
            $t->id();
            $t->foreignId('admission_id')->constrained('admissions');
            $t->foreignId('lit_id')->constrained('lits');
            $t->foreignId('proposition_id')->nullable()->constrained('propositions');
            $t->dateTime('date_entree')->index();
            $t->dateTime('sortie_prevue')->nullable();
            $t->dateTime('date_sortie')->nullable()->index();
        });

        Schema::create('taches_nettoyage', function (Blueprint $t) {
            $t->id();
            $t->foreignId('lit_id')->constrained('lits');
            $t->foreignId('occupation_id')->nullable()->constrained('occupations');
            $t->foreignId('agent_id')->nullable()->constrained('utilisateurs');
            $t->enum('statut', ['A_FAIRE', 'EN_COURS', 'TERMINEE'])->default('A_FAIRE')->index();
            $t->dateTime('date_creation');
            $t->dateTime('date_debut')->nullable();
            $t->dateTime('date_fin')->nullable();
        });

        Schema::create('journal_evenements', function (Blueprint $t) {
            $t->id();
            $t->dateTime('horodatage')->index();
            $t->string('type_action', 40);
            $t->string('entite', 20);
            $t->unsignedBigInteger('entite_id');
            $t->string('description', 200);
            $t->foreignId('utilisateur_id')->nullable()->constrained('utilisateurs');
            $t->string('role', 20)->nullable();                            // rôle au moment de l'action
            $t->index(['entite', 'entite_id']);
        });
    }

    public function down(): void
    {
        foreach (['journal_evenements', 'taches_nettoyage', 'occupations', 'propositions', 'admissions', 'patients', 'lits'] as $table) {
            Schema::dropIfExists($table);
        }
    }
};
