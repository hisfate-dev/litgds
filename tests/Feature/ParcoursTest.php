<?php

namespace Tests\Feature;

use App\Models\Admission;
use App\Models\JournalEvenement;
use App\Models\Lit;
use App\Models\Occupation;
use App\Models\Proposition;
use App\Models\Service;
use App\Models\TacheNettoyage;
use App\Models\Utilisateur;
use Database\Seeders\StructureSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/** Le parcours complet d'un lit, vu depuis l'API, avec une base MySQL réelle. */
class ParcoursTest extends TestCase
{
    use RefreshDatabase;

    protected $seeder = StructureSeeder::class;

    protected $seed = true;

    private function en(string $compte): static
    {
        return $this->actingAs(Utilisateur::where('email', "$compte@litgds.test")->first());
    }

    private function demande(array $plus = []): array
    {
        return $this->en('admission')->postJson('/api/admissions', $plus + [
            'nom' => 'T. Essai', 'sexe' => 'F', 'date_naissance' => '1980-05-02', 'priorite' => 'NORMALE',
            'service_id' => Service::where('nom', 'Médecine')->value('id'),
        ])->assertCreated()->json();
    }

    private function installer(array $plus = []): Lit
    {
        $d = $this->demande($plus);
        $this->en('medecin')->postJson("/api/propositions/{$d['propositions'][0]['id']}/validation")->assertOk();
        $lit = Lit::find($d['propositions'][0]['lit_id']);
        $this->en('infirmier')->postJson("/api/lits/{$lit->id}/installation")->assertOk();

        return $lit->refresh();
    }

    public function test_un_lit_parcourt_tout_son_cycle(): void
    {
        $lit = $this->installer();
        $this->assertSame('OCCUPE', $lit->etat->value);

        $this->en('medecin')->postJson("/api/lits/{$lit->id}/sortie")->assertOk()->assertJson(['etat' => 'A_NETTOYER']);
        $this->en('entretien')->postJson("/api/lits/{$lit->id}/nettoyage/debut")->assertOk()->assertJson(['etat' => 'EN_NETTOYAGE']);
        $this->en('entretien')->postJson("/api/lits/{$lit->id}/nettoyage/fin")->assertOk()->assertJson(['etat' => 'DISPONIBLE']);

        $this->assertNotNull(Occupation::first()->date_sortie);
        $this->assertSame('TERMINEE', TacheNettoyage::first()->statut);
        $this->assertSame(['DEMANDE', 'RESERVATION', 'INSTALLATION', 'SORTIE', 'NETTOYAGE_DEBUT', 'NETTOYAGE_FIN'],
            JournalEvenement::orderBy('id')->pluck('type_action')->all());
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
        $this->en('medecin')->postJson("/api/lits/{$ancien->id}/sortie")->assertStatus(409);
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
        $this->en('entretien')->postJson('/api/admissions', [])->assertForbidden();
        $this->en('admission')->postJson("/api/lits/{$lit->id}/sortie")->assertForbidden();
        $this->en('medecin')->postJson("/api/lits/{$lit->id}/nettoyage/debut")->assertForbidden();
        $this->en('infirmier')->getJson('/api/equipe')->assertForbidden();
        $this->en('admin')->getJson('/api/equipe')->assertOk()->assertJsonCount(8);
    }

    public function test_l_api_refuse_un_visiteur_non_connecte(): void
    {
        $this->getJson('/api/etat')->assertUnauthorized();
        $this->getJson('/api/fhir/Location')->assertUnauthorized();
        $this->get('/application')->assertRedirect('/connexion');
    }

    public function test_une_demande_incomplete_est_refusee(): void
    {
        $this->en('admission')->postJson('/api/admissions', ['nom' => ''])->assertStatus(422)
            ->assertJsonValidationErrors(['nom', 'sexe', 'date_naissance', 'service_id', 'priorite']);
    }

    public function test_un_compte_desactive_ne_se_connecte_plus(): void
    {
        $identifiants = ['email' => 'medecin@litgds.test', 'mot_de_passe' => StructureSeeder::MOT_DE_PASSE];
        $u = Utilisateur::where('email', 'medecin@litgds.test')->first();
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
