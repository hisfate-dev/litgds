<?php

use App\Exceptions\ActionRefusee;
use App\Http\Middleware\ActionAutorisee;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\Request;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware): void {
        // Le tunnel Cloudflare (partager.bat) tourne sur ce même ordinateur : ses en-têtes sont fiables.
        $middleware->trustProxies(at: ['127.0.0.1', '::1']);
        $middleware->alias(['action' => ActionAutorisee::class]);
        $middleware->redirectGuestsTo(fn () => route('connexion'));
        $middleware->redirectUsersTo(fn () => route('application'));
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        // L'API répond toujours en JSON, même en cas d'erreur.
        $exceptions->shouldRenderJsonWhen(fn (Request $r) => $r->is('api/*') || $r->expectsJson());
        $exceptions->render(fn (ActionRefusee $e) => response()->json(['message' => $e->getMessage()], $e->statut));
    })->create();
