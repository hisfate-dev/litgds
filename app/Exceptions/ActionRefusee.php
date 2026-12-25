<?php

namespace App\Exceptions;

use RuntimeException;

/** Action impossible dans l'état actuel du lit ou de la demande (HTTP 409 par défaut). */
class ActionRefusee extends RuntimeException
{
    public function __construct(string $message, public readonly int $statut = 409)
    {
        parent::__construct($message);
    }
}
