@extends('gabarit')
@section('titre', 'Espace famille · LitGDS')
@section('page', 'connexion')
@section('styles')<link rel="stylesheet" href="{{ asset('css/connexion.css') }}">@endsection
@section('contenu')
<main class="chambre">
    <div class="grand-lit">
        <a class="logo oreiller-page" href="{{ route('accueil') }}">@include('logo')</a>
        <form class="drap" id="famille" data-infos="{{ url('/famille/infos') }}">
            <h1>Espace famille</h1>
            <p>Tapez le code remis par le service pour savoir où se trouve votre proche et quand le voir.</p>
            <label class="champ">Code
                <input class="num" name="code" maxlength="9" autocomplete="off" autocapitalize="characters" spellcheck="false" required autofocus></label>
            <button class="btn fort">Voir</button>
        </form>
        <div class="couverture-page" id="reponse" aria-live="polite" hidden></div>
    </div>
</main>
<script type="module" src="{{ asset('js/famille.js') }}"></script>
@endsection
