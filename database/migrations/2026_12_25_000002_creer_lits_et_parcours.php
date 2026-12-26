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
            $t->enum('etat', ['DISPONIBLE', 'RESERVE', 'OCCUPE', 'A_NETTOYER', 'EN_NETTOYAGE', 'HORS_SERVICE'])->default('DISPONIBLE')->index();
            $t->dateTime('derniere_maj');
        });

        Schema::create('patients', function (Blueprint $t) {
            $t->id();
            $t->string('ipp', 12)->unique();                               // identifiant permanent du patient
            $t->string('nom', 60);
            $t->string('prenom', 60);
            $t->enum('sexe', ['F', 'M']);
            $t->date('date_naissance')->nullable();                        // inconnue si le patient n'est pas identifié
            $t->string('cin', 12)->nullable()->index();
            $t->string('telephone', 20)->nullable();
            $t->string('assurance', 30)->nullable();
            $t->string('contact_nom', 80)->nullable();                     // personne à prévenir
            $t->string('contact_telephone', 20)->nullable();
            $t->string('allergies', 160)->nullable();
        });

        // Un séjour : tout ce qui se passe entre l'arrivée d'un patient et son départ.
        Schema::create('sejours', function (Blueprint $t) {
            $t->id();
            $t->string('numero', 10)->unique();
            $t->foreignId('patient_id')->constrained('patients');
            $t->enum('voie', ['URGENCES', 'PROGRAMMEE']);
            $t->enum('arrivee_par', ['MOYENS_PERSONNELS', 'AMBULANCE', 'AUTRE_HOPITAL'])->default('MOYENS_PERSONNELS');
            $t->string('motif', 160);
            $t->enum('etape', ['ARRIVE', 'TRIE', 'LIT_DEMANDE', 'HOSPITALISE', 'SORTIE_DECIDEE', 'SORTI'])->default('ARRIVE')->index();
            $t->unsignedTinyInteger('tri_niveau')->nullable();             // de 1 (vital) à 5 (non urgent)
            $t->string('diagnostic', 200)->nullable();
            $t->foreignId('medecin_id')->nullable()->constrained('utilisateurs');
            $t->dateTime('date_arrivee');
            $t->dateTime('date_tri')->nullable();
            $t->dateTime('date_decision')->nullable();                     // décision d'hospitaliser
            $t->dateTime('date_installation')->nullable();
            $t->dateTime('date_sortie_decidee')->nullable();
            $t->dateTime('date_sortie')->nullable()->index();
            $t->enum('sortie_mode', ['DOMICILE', 'AUTRE_HOPITAL', 'CONTRE_AVIS', 'DECES'])->nullable();
            $t->text('sortie_compte_rendu')->nullable();
            $t->text('sortie_ordonnance')->nullable();
            $t->text('sortie_consignes')->nullable();
            $t->dateTime('sortie_rendez_vous')->nullable();
            $t->char('code_famille', 8)->nullable()->unique();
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
            $t->foreignId('sejour_id')->constrained('sejours');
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

        Schema::create('constantes', function (Blueprint $t) {
            $t->id();
            $t->foreignId('sejour_id')->constrained('sejours');
            $t->foreignId('utilisateur_id')->constrained('utilisateurs');
            $t->dateTime('date');
            $t->decimal('temperature', 3, 1);
            $t->unsignedSmallInteger('pouls');
            $t->unsignedSmallInteger('tension_sys');
            $t->unsignedSmallInteger('tension_dia');
            $t->unsignedTinyInteger('spo2');
            $t->unsignedTinyInteger('frequence_resp');
            $t->boolean('oxygene')->default(false);
            $t->boolean('conscience_alteree')->default(false);
            $t->unsignedTinyInteger('douleur')->default(0);
            $t->unsignedTinyInteger('score');                              // NEWS2, de 0 à 20
        });

        Schema::create('prescriptions', function (Blueprint $t) {
            $t->id();
            $t->foreignId('sejour_id')->constrained('sejours');
            $t->foreignId('utilisateur_id')->constrained('utilisateurs');  // prescripteur
            $t->enum('type', ['MEDICAMENT', 'EXAMEN', 'SOIN']);
            $t->string('libelle', 120);
            $t->string('detail', 160)->nullable();
            $t->enum('statut', ['EN_COURS', 'TERMINEE', 'ARRETEE'])->default('EN_COURS')->index();
            $t->dateTime('date');
        });

        Schema::create('soins', function (Blueprint $t) {
            $t->id();
            $t->foreignId('prescription_id')->constrained('prescriptions');
            $t->foreignId('utilisateur_id')->constrained('utilisateurs');
            $t->dateTime('date');
            $t->string('resultat', 300)->nullable();
        });

        Schema::create('notes_suivi', function (Blueprint $t) {
            $t->id();
            $t->foreignId('sejour_id')->constrained('sejours');
            $t->foreignId('utilisateur_id')->constrained('utilisateurs');
            $t->dateTime('date');
            $t->string('texte', 1000);
        });

        Schema::create('transports', function (Blueprint $t) {
            $t->id();
            $t->foreignId('sejour_id')->constrained('sejours');
            $t->string('depart', 80);
            $t->string('destination', 80);
            $t->enum('moyen', ['FAUTEUIL', 'LIT', 'A_PIED'])->default('FAUTEUIL');
            $t->boolean('urgent')->default(false);
            $t->enum('statut', ['DEMANDE', 'EN_COURS', 'TERMINE', 'ANNULE'])->default('DEMANDE')->index();
            $t->foreignId('demandeur_id')->constrained('utilisateurs');
            $t->foreignId('brancardier_id')->nullable()->constrained('utilisateurs');
            $t->dateTime('date_demande');
            $t->dateTime('date_debut')->nullable();
            $t->dateTime('date_fin')->nullable();
        });

        Schema::create('pannes', function (Blueprint $t) {
            $t->id();
            $t->foreignId('lit_id')->constrained('lits');
            $t->foreignId('utilisateur_id')->constrained('utilisateurs');
            $t->string('motif', 160);
            $t->dateTime('date_debut');
            $t->dateTime('date_fin')->nullable();
        });

        Schema::create('journal_evenements', function (Blueprint $t) {
            $t->id();
            $t->dateTime('horodatage')->index();
            $t->string('type_action', 40);
            $t->string('entite', 20);
            $t->unsignedBigInteger('entite_id');
            $t->foreignId('sejour_id')->nullable()->constrained('sejours'); // pour relire le parcours d'un patient
            $t->string('description', 200);
            $t->foreignId('utilisateur_id')->nullable()->constrained('utilisateurs');
            $t->string('role', 20)->nullable();                            // rôle au moment de l'action
            $t->index(['entite', 'entite_id']);
        });
    }

    public function down(): void
    {
        foreach (['journal_evenements', 'pannes', 'transports', 'notes_suivi', 'soins', 'prescriptions', 'constantes',
            'taches_nettoyage', 'occupations', 'propositions', 'admissions', 'sejours', 'patients', 'lits'] as $table) {
            Schema::dropIfExists($table);
        }
    }
};
