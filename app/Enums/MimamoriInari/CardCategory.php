<?php

namespace App\Enums\MimamoriInari;

enum CardCategory: string
{
    case Celebration = 'celebration';
    case Procedure = 'procedure';
    case HealthCheck = 'health_check';
    case Vaccination = 'vaccination';
    case Preparation = 'preparation';
}
