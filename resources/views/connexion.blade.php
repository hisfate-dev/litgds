@extends('gabarit')
@section('titre', 'Connexion · LitGDS')
@section('page', 'connexion')
@section('styles')<link rel="stylesheet" href="{{ asset('css/connexion.css') }}">@endsection
@section('contenu')
<main class="chambre">
    <div class="grand-lit">
        <a class="logo oreiller-page" href="{{ route('accueil') }}">@include('logo')</a>
        <form method="post" action="{{ route('connexion') }}" class="drap">
            @csrf
            <h1>Connexion</h1>
            @error('email')<p class="erreur" role="alert">{{ $message }}</p>@enderror
            @error('mot_de_passe')<p class="erreur" role="alert">{{ $message }}</p>@enderror
            <label class="champ">Adresse e-mail
                <input type="email" name="email" value="{{ old('email') }}" autocomplete="username" required autofocus></label>
            <label class="champ">Mot de passe
                <input type="password" name="mot_de_passe" autocomplete="current-password" required></label>
            <button class="btn fort">Se connecter</button>
        </form>
        @if ($comptes->isNotEmpty())
            <details class="couverture-page">
                <summary>Entrer avec un compte de présentation</summary>
                <div class="comptes">
                    @foreach ($comptes as $c)
                        <button type="button" data-email="{{ $c->email }}">{{ $c->role->libelle }}</button>
                    @endforeach
                </div>
            </details>
        @endif
    </div>
</main>
<script>
    const formulaire = document.querySelector('.drap');
    // Un QR code scanné sans être connecté : on garde la page demandée jusqu'après la connexion.
    if (location.hash.startsWith('#/')) formulaire.action += location.hash;
    document.querySelectorAll('[data-email]').forEach((b) => b.addEventListener('click', () => {
        formulaire.elements.email.value = b.dataset.email;
        formulaire.elements.mot_de_passe.value = @json(\Database\Seeders\StructureSeeder::MOT_DE_PASSE);
        formulaire.requestSubmit();
    }));
</script>
@endsection
