<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;

/** Vérifie côté serveur que le rôle de l'utilisateur permet l'action. */
class ActionAutorisee
{
    public function handle(Request $request, Closure $next, string $action)
    {
        abort_unless($request->user()?->peut($action), 403, "Votre rôle ne permet pas cette action.");

        return $next($request);
    }
}
