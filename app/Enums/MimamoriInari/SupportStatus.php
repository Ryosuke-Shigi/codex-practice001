<?php

namespace App\Enums\MimamoriInari;

enum SupportStatus: string
{
    case Upcoming = 'upcoming';
    case InPeriod = 'in_period';
    case NeedsConfirmation = 'needs_confirmation';
}
