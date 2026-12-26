<?php

namespace Tests\Feature;

use App\Models\Admission;
use App\Models\JournalEvenement;
use App\Models\Lit;
use App\Models\Occupation;
use App\Models\Proposition;
use App\Models\Sejour;
use App\Models\Service;
use App\Models\TacheNettoyage;
use App\Models\Utilisateur;
use App\Services\Score;
use Database\Seeders\StructureSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/** Le parcours du patient et le cycle du lit, vu depuis l'API, avec une base MySQL réelle. */
class ParcoursTest extends TestCase
{
    use RefreshDatabase;

    protected $seeder = StructureSeeder::class;

    protected $seed = true;

    private const PATIENT = ['nom' => 'Essai', 'prenom' => 'Test', 'sexe' => 'F', 'date_naissance' => '1980-05-02',
        'arrivee_par' => 'MOYENS_PERSONNELS', 'motif' => 'Fièvre'];

    private const CONSTANTES = ['temperature' => 37.2, 'pouls' => 80, 'tension_sys' => 120, 'tension_dia' => 75, 'spo2' => 98, 'frequence_resp' => 16, 'douleur' => 2];

    private const SORTIE = ['sortie_mode' => 'DOMICILE', 'diagnostic' => 'Guéri', 'sortie_compte_rendu' => 'Tout va bien.'];

    private const DEPART = ['documents' => true, 'effets' => true, 'dispositifs' => true];

    private function en(string $compte): static
    {
        return $this->actingAs(Utilisateur::where('email', "$compte@litgds.local")->first());
    }

    /** Une arrivée programmée : la demande de lit part aussitôt. */
    private function demande(array $plus = []): array
    {
        return $this->en('admission')->postJson('/api/sejours', $plus + self::PATIENT + [
            'voie' => 'PROGRAMMEE', 'priorite' => 'NORMALE', 'service_id' => $this->service('Médecine'),
        ])->assertCreated()->json('demande');
    }

    private function service(string $nom): int
    {
        return Service::where('nom', $nom)->value('id');
    }

    private function arrivee(array $plus = []): int
    {
        return $this->en('admission')->postJson('/api/sejours', $plus + self::PATIENT + ['voie' => 'URGENCES'])->assertCreated()->json('id');
    }

    private function trier(int $sejour, array $plus = []): void
    {
        $this->en('infirmier')->postJson("/api/sejours/$sejour/tri", $plus + ['tri_niveau' => 3] + self::CONSTANTES)->assertOk();
    }

    private function installer(array $plus = []): Lit
    {
        $d = $this->demande($plus);
        $this->en('medecin')->postJson("/api/propositions/{$d['propositions'][0]['id']}/validation")->assertOk();
        $lit = Lit::find($d['propositions'][0]['lit_id']);
        $this->en('infirmier')->postJson("/api/lits/{$lit->id}/installation")->assertOk();

        return $lit->refresh();
    }

    public function test_un_patient_va_de_l_arrivee_au_depart(): void
    {
        $id = $this->arrivee(['allergies' => 'Pénicilline']);
        $this->en('medecin')->postJson("/api/sejours/$id/hospitalisation", ['diagnostic' => 'X', 'service_id' => 3, 'priorite' => 'HAUTE'])->assertStatus(409);   // pas avant le tri
        $this->trier($id);

        $d = $this->en('medecin')->postJson("/api/sejours/$id/hospitalisation", ['diagnostic' => 'Pneumonie', 'service_id' => $this->service('Médecine'), 'priorite' => 'HAUTE'])
            ->assertOk()->assertJson(['etape' => 'LIT_DEMANDE'])->json('demande');
        $this->en('infirmier')->postJson("/api/propositions/{$d['propositions'][0]['id']}/validation")->assertOk();
        $lit = Lit::find($d['propositions'][0]['lit_id']);
        $this->en('infirmier')->postJson("/api/lits/{$lit->id}/installation")->assertOk();

        $dangereux = ['type' => 'MEDICAMENT', 'libelle' => 'Amoxicilline 1 g'];
        $this->en('medecin')->postJson("/api/sejours/$id/prescriptions", $dangereux)->assertStatus(422)->assertJsonFragment(['message' => 'Allergie notée au dossier : Pénicilline. Vérifiez la prescription.']);
        $p = $this->en('medecin')->postJson("/api/sejours/$id/prescriptions", ['type' => 'EXAMEN', 'libelle' => 'Radiographie du thorax'])->assertOk()->json('prescriptions.0.id');
        $this->en('infirmier')->postJson("/api/prescriptions/$p/realisation")->assertStatus(422);             // un examen a un résultat
        $this->en('infirmier')->postJson("/api/prescriptions/$p/realisation", ['resultat' => 'Normal'])->assertOk()->assertJsonPath('prescriptions.0.statut', 'TERMINEE');
        $this->en('infirmier')->postJson("/api/sejours/$id/notes", ['texte' => 'Va mieux.'])->assertOk()->assertJsonPath('notes.0.texte', 'Va mieux.');

        $this->en('infirmier')->postJson("/api/sejours/$id/depart", self::DEPART)->assertStatus(409);           // pas sans le médecin
        $this->en('medecin')->postJson("/api/sejours/$id/sortie", self::SORTIE)->assertOk()->assertJson(['etape' => 'SORTIE_DECIDEE']);
        $this->en('infirmier')->postJson("/api/sejours/$id/depart", ['documents' => true])->assertStatus(422);
        $this->en('infirmier')->postJson("/api/sejours/$id/depart", self::DEPART)->assertOk()->assertJson(['etape' => 'SORTI']);
        $this->assertSame('A_NETTOYER', $lit->refresh()->etat->value);

        $this->en('entretien')->postJson("/api/lits/{$lit->id}/nettoyage/debut")->assertOk()->assertJson(['etat' => 'EN_NETTOYAGE']);
        $this->en('entretien')->postJson("/api/lits/{$lit->id}/nettoyage/fin")->assertOk()->assertJson(['etat' => 'DISPONIBLE']);
        $this->assertNotNull(Occupation::first()->date_sortie);
        $this->assertSame('TERMINEE', TacheNettoyage::first()->statut);
        $this->assertSame(['ARRIVEE', 'TRI', 'HOSPITALISATION', 'DEMANDE', 'RESERVATION', 'INSTALLATION', 'PRESCRIPTION', 'RESULTAT', 'NOTE', 'SORTIE_DECIDEE', 'SORTIE', 'DEPART'],
            JournalEvenement::where('sejour_id', $id)->orderBy('id')->pluck('type_action')->all());

        // Le même patient peut revenir, mais pas avoir deux séjours en même temps.
        $patient = Sejour::find($id)->patient_id;
        $retour = ['patient_id' => $patient, 'voie' => 'URGENCES', 'arrivee_par' => 'AMBULANCE', 'motif' => 'Rechute'];
        $this->en('admission')->getJson('/api/patients?q=test essai')->assertOk()->assertJsonPath('0.en_cours', false);
        $this->postJson('/api/sejours', $retour)->assertCreated()->assertJsonCount(1, 'anterieurs');
        $this->postJson('/api/sejours', $retour)->assertStatus(409);
    }

    public function test_un_patient_des_urgences_peut_rentrer_chez_lui(): void
    {
        $id = $this->arrivee();
        $this->trier($id, ['tri_niveau' => 5]);
        $this->en('medecin')->postJson("/api/sejours/$id/sortie", self::SORTIE)->assertOk();
        $this->en('medecin')->deleteJson("/api/sejours/$id/sortie")->assertOk()->assertJson(['etape' => 'TRIE']);
        $this->en('medecin')->postJson("/api/sejours/$id/sortie", self::SORTIE)->assertOk();
        $this->en('admission')->postJson("/api/sejours/$id/depart", self::DEPART)->assertOk()->assertJson(['etape' => 'SORTI']);
        $this->assertSame(0, Occupation::count());
    }

    public function test_le_score_de_gravite_previent_le_medecin(): void
    {
        $this->assertSame(0, Score::news2(self::CONSTANTES));
        // Exemple calculé à la main : 3 (respiration) + 2 (saturation) + 2 (oxygène) + 2 (tension) + 2 (pouls) + 1 (température).
        $grave = ['temperature' => 38.5, 'pouls' => 115, 'tension_sys' => 98, 'tension_dia' => 60, 'spo2' => 93, 'frequence_resp' => 26, 'oxygene' => true, 'douleur' => 4];
        $this->assertSame(12, Score::news2($grave));

        $id = $this->arrivee();
        $this->trier($id);
        $this->en('infirmier')->postJson("/api/sejours/$id/constantes", $grave)->assertOk()->assertJsonPath('constantes.1.score', 12);
        $types = array_column($this->en('medecin')->getJson('/api/etat')->json('notifications'), 'type');
        $this->assertSame(['AGGRAVATION', 'TRI'], $types);
    }

    public function test_chacun_ne_lit_que_ce_qui_concerne_son_metier(): void
    {
        $id = $this->arrivee(['allergies' => 'Latex']);
        $this->trier($id);
        $this->en('admission')->getJson("/api/sejours/$id")->assertOk()->assertJsonMissingPath('constantes')->assertJsonMissingPath('patient.allergies')->assertJsonMissingPath('tri_niveau');
        $this->en('infirmier')->getJson("/api/sejours/$id")->assertOk()->assertJsonPath('patient.allergies', 'Latex');
        $this->en('entretien')->getJson("/api/sejours/$id")->assertForbidden();
        $lit = $this->installer();
        $e = $this->en('entretien')->getJson('/api/etat')->assertOk()->assertJsonCount(0, 'sejours')->assertJsonCount(0, 'admissions')->assertJsonCount(0, 'transports')->json();
        $this->assertNull(collect($e['lits'])->firstWhere('id', $lit->id)['patient']);
        $this->assertNotContains('Sejour', array_column($e['activite'], 'entite'));
    }

    public function test_un_lit_pret_est_annonce_aux_admissions(): void
    {
        Lit::whereRelation('service', 'nom', 'Médecine')->update(['etat' => 'OCCUPE']);
        $lit = Lit::where('code', 'B-02')->first();
        $lit->update(['etat' => 'EN_NETTOYAGE']);
        TacheNettoyage::create(['lit_id' => $lit->id, 'statut' => 'EN_COURS', 'date_creation' => now()]);
        $d = $this->demande();
        $this->en('entretien')->postJson("/api/lits/{$lit->id}/nettoyage/fin")->assertOk();
        $n = $this->en('admission')->getJson('/api/etat')->json('notifications.0');
        $this->assertSame(['LIT_PRET', $d['id'], "B-02 est prêt pour la demande n° {$d['id']}"], [$n['type'], $n['entite_id'], $n['description']]);
        $this->assertSame([], $this->en('brancardier')->getJson('/api/etat')->json('notifications'));
    }

    public function test_un_transport_est_demande_puis_fait(): void
    {
        $id = $this->arrivee();
        $t = $this->en('infirmier')->postJson("/api/sejours/$id/transports", ['destination' => 'Radiologie', 'moyen' => 'FAUTEUIL'])->assertCreated()->json('id');
        $this->postJson("/api/sejours/$id/transports", ['destination' => 'Scanner', 'moyen' => 'LIT'])->assertStatus(409);
        $this->postJson("/api/transports/$t/prise")->assertForbidden();
        $this->en('brancardier')->postJson("/api/transports/$t/arrivee")->assertStatus(409);
        $this->postJson("/api/transports/$t/prise")->assertOk()->assertJson(['statut' => 'EN_COURS', 'brancardier' => 'Samir Lazrak']);
        $this->postJson("/api/transports/$t/arrivee")->assertOk()->assertJson(['statut' => 'TERMINE']);
    }

    public function test_un_lit_en_panne_n_est_plus_propose(): void
    {
        $d = $this->demande();
        $panne = $d['propositions'][0]['lit_id'];
        $this->en('entretien')->postJson("/api/lits/$panne/panne", ['motif' => 'Moteur bloqué'])->assertOk()->assertJson(['etat' => 'HORS_SERVICE', 'panne' => 'Moteur bloqué']);
        $this->assertNotContains($panne, Proposition::where('admission_id', $d['id'])->where('statut', 'PROPOSEE')->pluck('lit_id'));
        $this->en('entretien')->postJson("/api/lits/$panne/panne/fin")->assertOk()->assertJson(['etat' => 'A_NETTOYER', 'panne' => null]);
        $this->postJson("/api/lits/$panne/nettoyage/debut")->assertOk();
        $this->en('medecin')->postJson("/api/lits/$panne/panne", ['motif' => 'X'])->assertForbidden();
    }

    public function test_le_plan_d_afflux_ouvre_puis_ferme_douze_lits(): void
    {
        Lit::whereRelation('service', 'ouvert', true)->update(['etat' => 'OCCUPE']);
        $d = $this->demande();
        $this->assertSame([], $d['propositions']);
        $this->en('medecin')->postJson('/api/afflux', ['motif' => 'X'])->assertForbidden();
        $this->en('admin')->postJson('/api/afflux', ['motif' => 'Accident de car'])->assertOk();
        $this->postJson('/api/afflux', ['motif' => 'Bis'])->assertStatus(409);
        $e = $this->getJson('/api/etat')->assertJsonCount(100, 'lits')->assertJsonPath('afflux.motif', 'Accident de car')->json();
        $this->assertSame("Zone d'afflux", $e['admissions'][0]['propositions'][0]['service']);     // les demandes sans lit en profitent aussitôt
        $p = $e['admissions'][0]['propositions'][0];
        $this->en('medecin')->postJson("/api/propositions/{$p['id']}/validation")->assertOk();
        $this->en('admin')->postJson('/api/afflux/fin')->assertStatus(409);
        $this->deleteJson("/api/lits/{$p['lit_id']}/reservation")->assertOk();
        $this->postJson('/api/afflux/fin')->assertOk();
        $this->getJson('/api/etat')->assertJsonCount(88, 'lits')->assertJsonCount(0, 'admissions.0.propositions');
    }

    public function test_la_famille_voit_ou_est_son_proche_et_rien_de_medical(): void
    {
        $lit = $this->installer();
        $id = Occupation::first()->admission->sejour_id;
        $this->en('medecin')->postJson("/api/sejours/$id/famille")->assertForbidden();
        $code = $this->en('infirmier')->postJson("/api/sejours/$id/famille")->assertOk()->json('code_famille');
        $this->app['auth']->forgetGuards();
        $this->get('/famille')->assertOk();
        $r = $this->getJson('/famille/infos?code='.strtolower($code))->assertOk()->assertJson(['prenom' => 'Test', 'chambre' => $lit->chambre])->json();
        $this->assertSame(['prenom', 'situation', 'service', 'etage', 'chambre', 'visites'], array_keys($r));
        $this->en('infirmier')->deleteJson("/api/sejours/$id/famille")->assertOk();
        $this->getJson("/famille/infos?code=$code")->assertNotFound();
    }

    public function test_un_lit_occupe_ne_redevient_pas_disponible_sans_nettoyage(): void
    {
        $lit = $this->installer();
        $this->en('entretien')->postJson("/api/lits/{$lit->id}/nettoyage/fin")->assertStatus(409);
        $this->assertSame('OCCUPE', $lit->refresh()->etat->value);
    }

    public function test_le_meme_lit_ne_peut_pas_etre_attribue_deux_fois(): void
    {
        $a = $this->demande();
        $b = $this->demande();
        // Les deux demandes reçoivent d'abord le même lit en premier choix.
        $this->assertSame($a['propositions'][0]['lit_id'], $b['propositions'][0]['lit_id']);

        $lit = Lit::find($a['propositions'][0]['lit_id']);
        $this->en('medecin')->postJson("/api/propositions/{$a['propositions'][0]['id']}/validation")->assertOk();
        $this->en('infirmier')->postJson("/api/propositions/{$b['propositions'][0]['id']}/validation")->assertStatus(409);

        $this->assertSame(1, Proposition::where('lit_id', $lit->id)->where('statut', 'VALIDEE')->count());
        $this->assertDatabaseHas('journal_evenements', ['type_action' => 'REFUS_DOUBLE', 'entite_id' => $lit->id]);
        // L'autre demande a reçu un autre lit.
        $nouveau = Proposition::where('admission_id', $b['id'])->where('statut', 'PROPOSEE')->orderBy('rang')->first();
        $this->assertNotSame($lit->id, $nouveau->lit_id);
    }

    public function test_l_agent_respecte_les_besoins_et_le_service(): void
    {
        $d = $this->demande(['besoin_isolement' => true]);
        $this->assertCount(3, $d['propositions']);
        foreach ($d['propositions'] as $p) {
            $lit = Lit::find($p['lit_id']);
            $this->assertTrue($lit->isolement);
            $this->assertNotContains($lit->service->nom, ['Réanimation', 'Maternité']);
            $this->assertSame($p['score'], array_sum(array_column($p['criteres'], 'points')));
        }
        $this->assertSame('Médecine', $d['propositions'][0]['service']);
    }

    public function test_un_refus_fait_proposer_un_autre_lit(): void
    {
        $d = $this->demande();
        $refuse = $d['propositions'][0];
        $r = $this->en('medecin')->postJson("/api/propositions/{$refuse['id']}/refus")->assertOk()->json();
        $this->assertCount(3, $r['propositions']);
        $this->assertNotContains($refuse['lit_id'], array_column($r['propositions'], 'lit_id'));
    }

    public function test_un_transfert_libere_l_ancien_lit(): void
    {
        $ancien = $this->installer();
        $id = $this->en('medecin')->postJson("/api/lits/{$ancien->id}/transfert", [
            'service_id' => Service::where('nom', 'Cardiologie')->value('id'), 'priorite' => 'HAUTE', 'besoin_moniteur' => true,
        ])->assertCreated()->json('admission_id');
        $p = Proposition::where('admission_id', $id)->where('rang', 1)->first();
        $this->en('medecin')->postJson("/api/propositions/{$p->id}/validation")->assertOk();
        $sejour = Admission::find($id)->sejour_id;
        $this->en('medecin')->postJson("/api/sejours/$sejour/sortie", self::SORTIE)->assertStatus(409);   // transfert en cours
        $this->en('infirmier')->postJson("/api/lits/{$p->lit_id}/installation")->assertOk();

        $this->assertSame('A_NETTOYER', $ancien->refresh()->etat->value);
        $this->assertSame('OCCUPE', $p->lit->refresh()->etat->value);
        $this->assertSame(1, Occupation::whereNull('date_sortie')->count());
    }

    public function test_une_reservation_annulee_remet_la_demande_en_attente(): void
    {
        $d = $this->demande();
        $this->en('medecin')->postJson("/api/propositions/{$d['propositions'][0]['id']}/validation")->assertOk();
        $this->en('admission')->deleteJson("/api/lits/{$d['propositions'][0]['lit_id']}/reservation")->assertOk()
            ->assertJson(['etat' => 'DISPONIBLE', 'patient' => null]);
        $this->assertSame('EN_ATTENTE', Admission::find($d['id'])->statut);
    }

    public function test_chaque_role_ne_fait_que_son_metier(): void
    {
        $lit = Lit::first();
        $this->en('entretien')->postJson('/api/sejours', [])->assertForbidden();
        $this->en('admission')->postJson("/api/lits/{$lit->id}/transfert")->assertForbidden();
        $this->en('admission')->getJson('/api/journal')->assertForbidden();
        $this->en('medecin')->postJson("/api/lits/{$lit->id}/nettoyage/debut")->assertForbidden();
        $this->en('infirmier')->getJson('/api/equipe')->assertForbidden();
        $this->en('admin')->getJson('/api/equipe')->assertOk()->assertJsonCount(10);
    }

    public function test_l_api_refuse_un_visiteur_non_connecte(): void
    {
        $this->getJson('/api/etat')->assertUnauthorized();
        $this->getJson('/api/fhir/Location')->assertUnauthorized();
        $this->get('/application')->assertRedirect('/connexion');
    }

    public function test_une_demande_incomplete_est_refusee(): void
    {
        $this->en('admission')->postJson('/api/sejours', ['nom' => '', 'voie' => 'PROGRAMMEE'])->assertStatus(422)
            ->assertJsonValidationErrors(['nom', 'prenom', 'sexe', 'motif', 'arrivee_par', 'service_id', 'priorite']);
    }

    public function test_un_compte_desactive_ne_se_connecte_plus(): void
    {
        $identifiants = ['email' => 'medecin@litgds.local', 'mot_de_passe' => StructureSeeder::MOT_DE_PASSE];
        $u = Utilisateur::where('email', 'medecin@litgds.local')->first();
        $this->en('admin')->postJson("/api/equipe/{$u->id}/bascule")->assertOk()->assertJson(['actif' => false]);
        $this->post('/deconnexion');
        $this->post('/connexion', $identifiants)->assertSessionHasErrors('email');
        $this->assertGuest();
    }

    public function test_l_etat_n_est_renvoye_que_s_il_a_change(): void
    {
        $this->demande();
        $v = $this->en('medecin')->getJson('/api/etat')->assertOk()->assertJsonCount(88, 'lits')->json('version');
        $this->getJson("/api/etat?depuis=$v")->assertNoContent();
    }

    public function test_les_lits_sont_publies_au_format_fhir(): void
    {
        $r = $this->en('admin')->getJson('/api/fhir/Location')->assertOk()->json();
        $this->assertSame('Bundle', $r['resourceType']);
        $this->assertSame(88, $r['total']);
        $this->assertSame('U', $r['entry'][0]['resource']['operationalStatus']['code']);
    }
}
