<?php

namespace App\Enums\MimamoriInari;

enum CalculationType: string
{
    case DayOffset = 'day_offset';
    case MonthYearAnniversary = 'month_year_anniversary';
    case FixedMonthDay = 'fixed_month_day';
    case AgeYearFixedDate = 'age_year_fixed_date';
    case ExternalCalendarDate = 'external_calendar_date';
}
