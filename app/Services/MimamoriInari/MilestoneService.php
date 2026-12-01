<?php

namespace App\Services\MimamoriInari;

use App\DTO\MimamoriInari\CalendarYearDTO;
use App\DTO\MimamoriInari\CurrentAgeDTO;
use App\DTO\MimamoriInari\MilestoneDTO;
use App\DTO\MimamoriInari\MilestoneInputDTO;
use App\DTO\MimamoriInari\MilestoneListDTO;
use App\DTO\MimamoriInari\MilestoneResultDTO;
use App\DTO\MimamoriInari\UnavailableEventDTO;
use App\Enums\MimamoriInari\CalculationType;
use App\Enums\MimamoriInari\EventType;
use App\Enums\MimamoriInari\Gender;
use App\Factories\MimamoriInari\MilestoneDateStrategyFactory;
use App\Repositories\MimamoriInari\CalendarRepositoryInterface;
use App\Strategies\MimamoriInari\MilestoneDateStrategy;
use Carbon\CarbonImmutable;
use Closure;
use Illuminate\Contracts\Config\Repository;
use LogicException;

/** 表示期間・回数・行事の適格性を計算し、生年月日と性別を結果へ渡しません。 */
final readonly class MilestoneService
{
    private const TIMEZONE = 'Asia/Tokyo';

    public function __construct(
        private MilestoneDateStrategyFactory $strategies,
        private CalendarRepositoryInterface $calendarRepository,
        private Repository $config,
    ) {}

    public function generate(MilestoneInputDTO $input): MilestoneResultDTO
    {
        $input = new MilestoneInputDTO(
            birthDate: $input->birthDate->setTimezone(self::TIMEZONE)->startOfDay(),
            gender: $input->gender,
            asOfDate: $input->asOfDate->setTimezone(self::TIMEZONE)->startOfDay(),
        );
        $asOfDate = $input->asOfDate;
        $currentAge = $this->currentAge($input->birthDate, $asOfDate);
        $end = $this->windowEnd($input);

        if ($end <= $asOfDate) {
            return new MilestoneResultDTO($asOfDate, $currentAge, new MilestoneListDTO([]), []);
        }

        $calendarYears = [];
        $getCalendarYear = function (int $year) use (&$calendarYears): CalendarYearDTO {
            return $calendarYears[$year] ??= $this->calendarRepository->getYear($year);
        };

        $events = [];
        $unavailableEvents = [];
        $lastYear = $end->subDay()->year;

        foreach ($this->config->get('mimamori_inari.events') as $key => $definition) {
            $event = EventType::from($key);
            $calculation = CalculationType::from($definition['calculation']);
            $imageKey = EventType::from($definition['image_key'])->value;
            $target = isset($definition['gender']) ? Gender::from($definition['gender']) : null;

            if ($target !== null && $target !== $input->gender) {
                continue;
            }

            $strategy = $this->strategies->make($calculation);
            $rule = $definition['rule'];

            for ($year = $asOfDate->year; $year <= $lastYear; $year++) {
                $calendar = $calculation === CalculationType::ExternalCalendarDate ? $getCalendarYear($year) : null;
                $date = $strategy->dateForYear($event, $input, $year, $rule, $calendar);

                if ($date === null) {
                    if ($calendar !== null) {
                        $reason = $calendar->unavailableReasons[$event->value] ?? 'date_unavailable';
                        $unavailableEvents[] = new UnavailableEventDTO(
                            $event,
                            $year,
                            match ($reason) {
                                'date_unavailable', 'ambiguous_date', 'unsupported_year', 'invalid_response' => $reason,
                                default => 'invalid_response',
                            },
                        );
                    }

                    continue;
                }

                if ($date < $asOfDate || $date >= $end) {
                    continue;
                }

                $occurrence = $this->occurrence($event, $calculation, $strategy, $input, $date, $rule, $calendar, $getCalendarYear);
                $daysUntil = (int) $asOfDate->diffInDays($date);
                $displayName = $definition['display_name'];
                $events[] = new MilestoneDTO(
                    id: $event->value.'@'.$date->toDateString(),
                    eventKey: $event,
                    baseName: $definition['name'],
                    displayName: match ($occurrence) {
                        null => $displayName,
                        1 => "はじめての{$displayName}",
                        default => "{$occurrence}かいめの{$displayName}",
                    },
                    date: $date,
                    daysUntil: $daysUntil,
                    isToday: $daysUntil === 0,
                    occurrence: $occurrence,
                    imageKey: $imageKey,
                );
            }
        }

        // PHPの安定ソートにより同日なら設定の定義順が保たれます。
        usort($events, static fn (MilestoneDTO $left, MilestoneDTO $right): int => $left->date <=> $right->date);

        return new MilestoneResultDTO($asOfDate, $currentAge, new MilestoneListDTO($events), $unavailableEvents);
    }

    private function windowEnd(MilestoneInputDTO $input): CarbonImmutable
    {
        $horizonMonths = $this->config->get('mimamori_inari.horizon_months');
        $maxAgeYears = $this->config->get('mimamori_inari.max_age_years');

        if (! is_int($horizonMonths) || $horizonMonths <= 0 || ! is_int($maxAgeYears) || $maxAgeYears <= 0) {
            throw new LogicException('Invalid milestone window configuration.');
        }

        return min(
            $input->asOfDate->addMonthsNoOverflow($horizonMonths),
            $input->birthDate->addYearsNoOverflow($maxAgeYears),
        );
    }

    private function currentAge(CarbonImmutable $birthDate, CarbonImmutable $asOfDate): CurrentAgeDTO
    {
        $months = 12 * ($asOfDate->year - $birthDate->year) + $asOfDate->month - $birthDate->month;

        if ($birthDate->addMonthsNoOverflow($months) > $asOfDate) {
            $months--;
        }

        return new CurrentAgeDTO(intdiv($months, 12), $months % 12);
    }

    /**
     * @param  array<string, mixed>  $rule
     * @param  Closure(int): CalendarYearDTO  $getCalendarYear
     */
    private function occurrence(
        EventType $event,
        CalculationType $calculation,
        MilestoneDateStrategy $strategy,
        MilestoneInputDTO $input,
        CarbonImmutable $date,
        array $rule,
        ?CalendarYearDTO $calendar,
        Closure $getCalendarYear,
    ): ?int {
        $birthYear = $input->birthDate->year;
        $yearDifference = $date->year - $birthYear;

        if ($calculation === CalculationType::MonthYearAnniversary && isset($rule['minimum_years'])) {
            return $yearDifference;
        }

        if ($calculation !== CalculationType::FixedMonthDay && $calculation !== CalculationType::ExternalCalendarDate) {
            return null;
        }

        if ($calendar !== null && ! $calendar->annualOccurrenceGuaranteed) {
            return null;
        }

        if ($yearDifference === 0) {
            return 1;
        }

        // 年1回が保証されるため、中間年は取得せず生まれ年に迎えたかだけを確認します。
        $birthYearCalendar = $calendar === null ? null : $getCalendarYear($birthYear);
        if ($birthYearCalendar !== null && ! $birthYearCalendar->annualOccurrenceGuaranteed) {
            return null;
        }

        $birthYearDate = $strategy->dateForYear($event, $input, $birthYear, $rule, $birthYearCalendar);

        return $birthYearDate === null ? null : $yearDifference + (int) ($birthYearDate >= $input->birthDate);
    }
}
