@extends('gabarit')
@section('titre', 'LitGDS · Hôpital')
@section('page', 'app')
@section('styles')<link rel="stylesheet" href="{{ asset('css/application.css') }}">@endsection
@section('contenu')
<a class="sr" href="#vue">Aller au contenu</a>
<header class="barre">
    <a class="logo" href="#/plan">@include('logo')</a>
    <nav id="onglets" aria-label="Pages"></nav>
    <p class="direct" id="direct"><span class="voyant"></span><span id="direct-texte">Connexion…</span></p>
    <details class="cloche" id="cloche">
        <summary aria-label="Notifications"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 17h14l-1.800-2.600V10a5.200 5.200 0 0 0-10.400 0v4.400zM9.800 20h4.400"/></svg><span class="num" hidden></span></summary>
        <div class="menu"></div>
    </details>
    <details class="compte">
        <summary><span class="initiales">{{ mb_substr(auth()->user()->prenom, 0, 1).mb_substr(auth()->user()->nom, 0, 1) }}</span><span class="qui"><b>{{ auth()->user()->nomComplet() }}</b><br>{{ auth()->user()->role->libelle }}</span></summary>
        <div class="menu">
            <p><b>{{ auth()->user()->nomComplet() }}</b><br>{{ auth()->user()->role->libelle }}</p>
            <div id="autres-pages"></div>
            <button type="button" id="nuit">Mode nuit</button>
            <form method="post" action="{{ route('deconnexion') }}">@csrf<button>Se déconnecter</button></form>
        </div>
    </details>
</header>
<p id="afflux-actif" class="afflux-actif" hidden></p>
<main id="vue" tabindex="-1"><p class="attente">Chargement…</p></main>
<div id="message" role="status" aria-live="polite"></div>
<div id="bandeaux" role="status" aria-live="polite"></div>
<dialog id="fiche" class="fiche" aria-label="Fiche du lit"></dialog>
<dialog id="formulaire" class="feuille" aria-label="Formulaire"></dialog>
<dialog id="document" class="document" aria-label="Document à imprimer"></dialog>
<script id="contexte" type="application/json">@json(['id' => auth()->id(), 'droits' => auth()->user()->droits(), 'role' => auth()->user()->role->code])</script>
<script type="module" src="{{ asset('js/application.js') }}"></script>
@endsection
