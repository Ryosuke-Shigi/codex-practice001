<?php

namespace App\Enums\MimamoriInari;

enum SupportDateKind: string
{
    case ReferenceDate = 'reference_date';
    case ReferencePeriod = 'reference_period';
    case Deadline = 'deadline';
    case GuidanceOnly = 'guidance_only';
}
