@extends('gabarit')
@section('titre', 'LitGDS · Plan des lits')
@section('page', 'app')
@section('styles')<link rel="stylesheet" href="{{ asset('css/application.css') }}">@endsection
@section('contenu')
<a class="sr" href="#vue">Aller au contenu</a>
<header class="barre">
    <a class="logo" href="#/plan">@include('logo')</a>
    <nav id="onglets" aria-label="Pages"></nav>
    <p class="direct" id="direct"><span class="voyant"></span><span id="direct-texte">Connexion…</span></p>
    <details class="compte">
        <summary><span class="initiales">{{ mb_substr(auth()->user()->prenom, 0, 1).mb_substr(auth()->user()->nom, 0, 1) }}</span><span class="qui"><b>{{ auth()->user()->nomComplet() }}</b><br>{{ auth()->user()->role->libelle }}</span></summary>
        <div class="menu">
            <p><b>{{ auth()->user()->nomComplet() }}</b><br>{{ auth()->user()->role->libelle }}</p>
            <a class="seul-mobile" href="#/rapports">Rapports</a>
            <a class="seul-mobile" href="#/journal">Journal</a>
            @if (auth()->user()->peut('equipe.gerer'))<a class="seul-mobile" href="#/equipe">Équipe</a>@endif
            <button type="button" id="nuit">Mode nuit</button>
            <form method="post" action="{{ route('deconnexion') }}">@csrf<button>Se déconnecter</button></form>
        </div>
    </details>
</header>
<main id="vue" tabindex="-1"><p class="attente">Chargement du plan…</p></main>
<div id="message" role="status" aria-live="polite"></div>
<dialog id="fiche" class="fiche" aria-label="Fiche du lit"></dialog>
<dialog id="formulaire" class="feuille" aria-label="Formulaire"></dialog>
<script id="contexte" type="application/json">@json(['droits' => auth()->user()->droits(), 'role' => auth()->user()->role->code])</script>
<script type="module" src="{{ asset('js/application.js') }}"></script>
@endsection
