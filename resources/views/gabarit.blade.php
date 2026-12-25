<!doctype html>
<html lang="fr">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>@yield('titre', 'LitGDS')</title>
    <meta name="description" content="LitGDS : l'état de chaque lit de l'hôpital, partagé entre admissions, soignants et entretien.">
    <meta name="csrf-token" content="{{ csrf_token() }}">
    <meta name="racine" content="{{ url('/') }}">
    <link rel="icon" type="image/svg+xml" href="{{ asset('favicon.svg') }}">
    <link rel="stylesheet" href="{{ asset('css/base.css') }}">
    @yield('styles')
    <script>if (localStorage.getItem('litgds.nuit')) document.documentElement.dataset.nuit = '';</script>
</head>
<body class="@yield('page')">
@yield('contenu')
</body>
</html>
