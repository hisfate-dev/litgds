@extends('gabarit')
@section('titre', 'LitGDS · Le bon lit, au bon patient, au bon moment')
@section('page', 'accueil')
@section('styles')<link rel="stylesheet" href="{{ asset('css/accueil.css') }}">@endsection
@php
    $n = fn ($e) => (int) ($comptes[$e] ?? 0);
    $salle = [
        ['DISPONIBLE', 'Disponible', 'Propre, fait, prêt à recevoir un patient.'],
        ['RESERVE', 'Réservé', 'Un soignant a validé ce lit pour une demande. Personne d\'autre ne peut le prendre.'],
        ['OCCUPE', 'Occupé', 'Le patient est installé. Sa sortie prévue alimente la prévision du service.'],
        ['A_NETTOYER', 'À nettoyer', 'Le patient est parti. L\'entretien est prévenu aussitôt.'],
        ['EN_NETTOYAGE', 'En nettoyage', 'Un agent s\'en occupe. Dès qu\'il termine, le lit redevient disponible.'],
    ];
@endphp
@section('contenu')
<header class="entete">
    <a class="logo" href="{{ route('accueil') }}">@include('logo')</a>
    <nav aria-label="Rubriques">
        <a href="#cycle">Le parcours</a><a href="#agents">Les agents</a><a href="#roles">Les métiers</a><a href="{{ route('famille') }}">Espace famille</a>
    </nav>
    <a class="btn fort" href="{{ route('connexion') }}">{{ auth()->check() ? 'Ouvrir le plan' : 'Se connecter' }}</a>
</header>

<main>
    <section class="ouverture">
        <div class="titre">
            <h1>Le bon lit,<br>au bon patient,<br>au bon moment.</h1>
            <div class="chapeau">
                <p>LitGDS suit chaque patient de son arrivée à son départ, et chaque lit entre deux patients. Admissions, soignants, brancardiers et entretien voient la même chose, au même instant.</p>
                <a class="btn fort" href="{{ route('connexion') }}">Voir les {{ $total }} lits</a>
            </div>
        </div>

        <ol class="salle" id="salle" aria-label="Les cinq états d'un lit">
            @foreach ($salle as $i => [$etat, $nom, $texte])
                <li style="--i: {{ $i }}">
                    <button type="button" class="poste" data-etat="{{ $etat }}" data-texte="{{ $texte }}" aria-pressed="{{ $i === 0 ? 'true' : 'false' }}">
                        <span class="plaque"><b class="num">{{ $n($etat) }}</b> <span>{{ $nom }}</span></span>
                        <span class="dessin"></span>
                    </button>
                </li>
            @endforeach
        </ol>
        <p class="legende" id="legende" aria-live="polite">{{ $salle[0][2] }}</p>
    </section>

    <section class="cycle" id="cycle">
        <h2>De la porte d'entrée au retour à la maison.</h2>
        <div class="deux">
            <p>Un patient change souvent d'équipe pendant son séjour, et c'est là que l'information se perd. LitGDS garde un seul dossier, une seule étape en cours et une seule équipe attendue. Quand le patient part, son lit n'est pas encore libre : il passe toujours par le nettoyage.</p>
            <ol class="chemin">
                <li><b>Arrivée</b> Les admissions ouvrent le dossier, ou retrouvent celui d'une visite passée.</li>
                <li><b>Tri</b> L'infirmier relève les constantes ; le score de gravité se calcule aussitôt.</li>
                <li><b>Médecin</b> Il laisse sortir le patient ou décide de l'hospitaliser.</li>
                <li><b>Lit</b> L'agent classe les lits prêts et explique ses notes. Un soignant choisit.</li>
                <li><b>Séjour</b> Constantes, traitements, examens, transports et transferts sont suivis au dossier.</li>
                <li><b>Sortie</b> Le compte rendu, l'ordonnance et les consignes s'impriment.</li>
                <li><b>Nettoyage</b> L'entretien est prévenu au départ. Les admissions le sont quand le lit est prêt.</li>
            </ol>
        </div>
    </section>

    <section class="agents" id="agents">
        <h2>Deux agents conseillent. Une personne décide.</h2>
        <div class="paire">
            <article>
                <h3>L'agent de proposition</h3>
                <p>Il écarte les lits qui ne conviennent pas, note les autres sur 100 et montre pourquoi.</p>
                <dl class="note">
                    <div><dt>Service demandé</dt><dd style="--p: 50"><span class="num">50</span></dd></div>
                    <div><dt>Équipement juste</dt><dd style="--p: 20"><span class="num">20</span></dd></div>
                    <div><dt>Équilibre du service</dt><dd style="--p: 15"><span class="num">15</span></dd></div>
                    <div><dt>Rotation des lits</dt><dd style="--p: 15"><span class="num">15</span></dd></div>
                </dl>
            </article>
            <article>
                <h3>L'agent de veille</h3>
                <p>Il compare en continu l'hôpital à des seuils et signale ce qui traîne.</p>
                <ul class="seuils">
                    <li><b class="num">10 min</b> une demande urgente sans lit</li>
                    <li><b class="num">score 7</b> un patient qui s'aggrave</li>
                    <li><b class="num">30 min</b> un lit qui attend le nettoyage</li>
                    <li><b class="num">60 min</b> un lit réservé, patient absent</li>
                    <li><b class="num">85 %</b> un service sous tension</li>
                </ul>
            </article>
        </div>
        <p class="regle">Les agents suivent des règles écrites et vérifiables. Aucune décision clinique n'est automatique.</p>
    </section>

    <section class="roles" id="roles">
        <h2>Six métiers, un seul plan.</h2>
        <ul>
            <li><b>Admissions</b><span>accueillent, enregistrent, préparent l'arrivée et le départ</span></li>
            <li><b>Médecin</b><span>hospitalise, prescrit, décide la sortie</span></li>
            <li><b>Infirmier, cadre</b><span>trie, surveille, soigne et installe le patient</span></li>
            <li><b>Brancardier</b><span>reçoit les courses, les plus urgentes d'abord</span></li>
            <li><b>Entretien</b><span>nettoie les lits quittés et signale les pannes</span></li>
            <li><b>Administrateur</b><span>déclenche le plan d'afflux, gère les comptes, relit le journal</span></li>
        </ul>
    </section>
</main>

<footer class="pied">
    <span class="logo">@include('logo')</span>
    <p>Projet académique, UM6SS. SENHAJI Anas et BAYAD Abdalalim. Patients et données fictifs.</p>
</footer>
<script type="module" src="{{ asset('js/accueil.js') }}"></script>
@endsection
