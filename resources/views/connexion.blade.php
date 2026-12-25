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
            <div class="couverture-page">
                <h2>Comptes de démonstration</h2>
                <p>Choisissez un métier : l'adresse et le mot de passe se remplissent.</p>
                <div class="comptes">
                    @foreach ($comptes as $c)
                        <button type="button" data-email="{{ $c->email }}">{{ $c->role->libelle }}</button>
                    @endforeach
                </div>
            </div>
        @endif
    </div>
</main>
<script>
    document.querySelectorAll('[data-email]').forEach((b) => b.addEventListener('click', () => {
        document.querySelector('[name=email]').value = b.dataset.email;
        document.querySelector('[name=mot_de_passe]').value = @json(\Database\Seeders\StructureSeeder::MOT_DE_PASSE);
        document.querySelector('.drap .btn').focus();
    }));
</script>
@endsection
