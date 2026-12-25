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
        <a href="#cycle">Le cycle</a><a href="#agents">Les agents</a><a href="#roles">Les métiers</a>
    </nav>
    <a class="btn fort" href="{{ route('connexion') }}">{{ auth()->check() ? 'Ouvrir le plan' : 'Se connecter' }}</a>
</header>

<main>
    <section class="ouverture">
        <div class="titre">
            <h1>Le bon lit,<br>au bon patient,<br>au bon moment.</h1>
            <div class="chapeau">
                <p>LitGDS montre l'état de chaque lit de l'hôpital aux admissions, aux soignants et à l'entretien. Tous voient la même chose, au même instant.</p>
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
        <h2>Un lit quitté n'est pas un lit libre.</h2>
        <div class="deux">
            <p>Entre le départ d'un patient et l'arrivée du suivant, il reste à prévenir l'entretien, nettoyer, puis prévenir les admissions. C'est là que l'information se perd. LitGDS impose un seul chemin, dans un seul sens.</p>
            <ol class="chemin">
                <li><b>Demande</b> Les admissions décrivent le besoin : service, priorité, isolement, moniteur.</li>
                <li><b>Proposition</b> L'agent classe les lits prêts et explique chaque note.</li>
                <li><b>Validation</b> Un soignant choisit. Le lit est réservé dans la même seconde.</li>
                <li><b>Occupation</b> Le patient est installé, sa sortie est estimée.</li>
                <li><b>Sortie</b> Le lit passe « à nettoyer », jamais directement « disponible ».</li>
                <li><b>Nettoyage</b> L'entretien prend la tâche, la termine, et le lit rejoint les lits prêts.</li>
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
                    <li><b class="num">30 min</b> un lit qui attend le nettoyage</li>
                    <li><b class="num">60 min</b> un lit réservé, patient absent</li>
                    <li><b class="num">85 %</b> un service sous tension</li>
                </ul>
            </article>
        </div>
        <p class="regle">Les agents suivent des règles écrites et vérifiables. Aucune décision clinique n'est automatique.</p>
    </section>

    <section class="roles" id="roles">
        <h2>Cinq métiers, un seul plan.</h2>
        <ul>
            <li><b>Admissions</b><span>créent la demande et accueillent le patient</span></li>
            <li><b>Médecin</b><span>valide un lit, demande un transfert, signe la sortie</span></li>
            <li><b>Infirmier, cadre</b><span>installe le patient et suit son service</span></li>
            <li><b>Entretien</b><span>reçoit la tâche dès que le lit se vide</span></li>
            <li><b>Administrateur</b><span>gère les comptes et relit le journal</span></li>
        </ul>
    </section>
</main>

<footer class="pied">
    <span class="logo">@include('logo')</span>
    <p>Projet académique, UM6SS. SENHAJI Anas et BAYAD Abdalalim. Patients et données fictifs.</p>
</footer>
<script type="module" src="{{ asset('js/accueil.js') }}"></script>
@endsection
