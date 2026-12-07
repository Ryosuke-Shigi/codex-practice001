<?php

namespace Tests\Unit\MimamoriInari;

use App\DTO\MimamoriInari\CalendarYearDTO;
use App\DTO\MimamoriInari\MilestoneDTO;
use App\DTO\MimamoriInari\MilestoneInputDTO;
use App\DTO\MimamoriInari\MilestoneResultDTO;
use App\DTO\MimamoriInari\UnavailableEventDTO;
use App\Enums\MimamoriInari\Gender;
use App\Repositories\MimamoriInari\CalendarRepositoryInterface;
use App\Services\MimamoriInari\MilestoneService;
use Carbon\CarbonImmutable;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

class MilestoneServiceTest extends TestCase
{
    #[DataProvider('infantEvents')]
    public function test_infant_milestones_use_birth_offsets_and_gender(string $gender, string $shrineDate): void
    {
        $result = $this->generate('2026-01-01', '2026-01-01', $gender);

        $this->assertSame(['2026-01-07'], $this->eventDates($result, 'oshichiya'));
        $this->assertSame([$shrineDate], $this->eventDates($result, 'omiyamairi'));
        $this->assertSame(['2026-04-10'], $this->eventDates($result, 'okuizome'));
        $this->assertSame(['2026-07-01'], $this->eventDates($result, 'half_birthday'));

        $meal = $this->events($result, 'okuizome')[0];
        $this->assertSame('お食い初め', $meal->baseName);
        $this->assertSame('おくいぞめ', $meal->displayName);
        $this->assertNull($meal->occurrence);
        $this->assertSame('okuizome', $meal->imageKey);
    }

    public static function infantEvents(): array
    {
        return [
            'boy' => ['male', '2026-01-31'],
            'girl' => ['female', '2026-02-02'],
        ];
    }

    public function test_half_birthday_clamps_to_the_last_day_of_a_short_month(): void
    {
        $result = $this->generate('2026-08-31', '2027-02-28');

        $this->assertSame(['2027-02-28'], $this->eventDates($result, 'half_birthday'));
    }

    #[DataProvider('completedAges')]
    public function test_current_age_uses_completed_months_from_the_original_birth_date(
        string $birthDate,
        string $asOfDate,
        int $years,
        int $months,
    ): void {
        $result = $this->generate($birthDate, $asOfDate);

        $this->assertSame($asOfDate, $result->asOfDate->toDateString());
        $this->assertSame('Asia/Tokyo', $result->asOfDate->getTimezone()->getName());
        $this->assertSame($years, $result->currentAge->years);
        $this->assertSame($months, $result->currentAge->months);
    }

    public static function completedAges(): array
    {
        return [
            'last day of February' => ['2026-01-31', '2026-02-28', 0, 1],
            'before original day in March' => ['2026-01-31', '2026-03-30', 0, 1],
            'original day restored in March' => ['2026-01-31', '2026-03-31', 0, 2],
            'non-leap first anniversary' => ['2024-02-29', '2025-02-28', 1, 0],
        ];
    }

    public function test_first_birthday_is_one_combined_card_without_an_ordinary_birthday(): void
    {
        $result = $this->generate('2024-02-29', '2025-02-28');

        $this->assertSame(['2025-02-28'], $this->eventDates($result, 'first_birthday'));
        $this->assertSame([], $this->eventDates($result, 'birthday'));
        $birthday = $this->events($result, 'first_birthday')[0];
        $this->assertSame('初誕生・一升餅・選び取り', $birthday->baseName);
        $this->assertSame('はじめてのおたんじょうび', $birthday->displayName);
        $this->assertSame('first_birthday', $birthday->imageKey);
    }

    #[DataProvider('leapDayBirthdays')]
    public function test_later_birthdays_count_the_first_birthday_and_restore_the_leap_day(
        string $asOfDate,
        string $anniversary,
        int $occurrence,
    ): void {
        $result = $this->generate('2024-02-29', $asOfDate);

        $this->assertSame([], $this->eventDates($result, 'first_birthday'));
        $this->assertSame([$anniversary], $this->eventDates($result, 'birthday'));
        $this->assertSame($occurrence, $this->events($result, 'birthday')[0]->occurrence);
    }

    public static function leapDayBirthdays(): array
    {
        return [
            'second birthday in a non-leap year' => ['2026-02-28', '2026-02-28', 2],
            'fourth birthday in a leap year' => ['2028-02-28', '2028-02-29', 4],
        ];
    }

    #[DataProvider('fixedDateEligibility')]
    public function test_fixed_date_milestones_respect_gender_eligibility(string $gender, array $hinamatsuriDates): void
    {
        $result = $this->generate('2025-01-01', '2026-01-01', $gender);

        $this->assertSame(['2026-01-01'], $this->eventDates($result, 'new_year'));
        $this->assertSame($hinamatsuriDates, $this->eventDates($result, 'hinamatsuri'));
        $this->assertSame(['2026-05-05'], $this->eventDates($result, 'childrens_day'));
        $this->assertSame(['2026-07-07'], $this->eventDates($result, 'tanabata'));
        $this->assertSame(['2026-10-31'], $this->eventDates($result, 'halloween'));
        $this->assertSame(['2026-12-25'], $this->eventDates($result, 'christmas'));
    }

    public static function fixedDateEligibility(): array
    {
        return [
            'boy' => ['male', []],
            'girl' => ['female', ['2026-03-03']],
        ];
    }

    #[DataProvider('shichigosanEligibility')]
    public function test_shichigosan_uses_birth_year_and_gender_even_before_the_birthday(
        string $birthDate,
        string $gender,
        array $expectedDates,
    ): void {
        $result = $this->generate($birthDate, '2026-11-15', $gender);

        $this->assertSame($expectedDates, $this->eventDates($result, 'shichigosan'));
    }

    public static function shichigosanEligibility(): array
    {
        return [
            'boy turns three' => ['2023-12-20', 'male', ['2026-11-15']],
            'girl turns three' => ['2023-12-20', 'female', ['2026-11-15']],
            'boy turns five' => ['2021-12-20', 'male', ['2026-11-15']],
            'girl turns five' => ['2021-12-20', 'female', []],
            'boy turns seven' => ['2019-12-20', 'male', []],
            'girl turns seven' => ['2019-12-20', 'female', ['2026-11-15']],
        ];
    }

    public function test_window_includes_today_and_excludes_yesterday(): void
    {
        $today = $this->generate('2026-01-01', '2026-04-10');
        $tomorrow = $this->generate('2026-01-01', '2026-04-11');

        $this->assertSame(['2026-04-10'], $this->eventDates($today, 'okuizome'));
        $this->assertSame([], $this->eventDates($tomorrow, 'okuizome'));
        $meal = $this->events($today, 'okuizome')[0];
        $this->assertInstanceOf(CarbonImmutable::class, $meal->date);
        $this->assertSame(0, $meal->daysUntil);
        $this->assertTrue($meal->isToday);

        $childrensDay = $this->events($today, 'childrens_day')[0];
        $this->assertSame(25, $childrensDay->daysUntil);
        $this->assertFalse($childrensDay->isToday);
    }

    public function test_window_excludes_the_date_exactly_twelve_months_ahead(): void
    {
        $result = $this->generate('2020-01-01', '2026-02-03', calendarYears: [
            2026 => ['2026-02-03', '2026-09-25'],
            2027 => ['2027-02-03', '2027-09-15'],
        ]);

        $this->assertSame(['2026-02-03'], $this->eventDates($result, 'setsubun'));
    }

    public function test_window_excludes_the_eighth_birthday_but_includes_the_previous_day(): void
    {
        $result = $this->generate('2018-12-26', '2026-12-25');

        $this->assertSame(['2026-12-25'], $this->eventDates($result, 'christmas'));
        $this->assertSame([], $this->eventDates($result, 'birthday'));
    }

    public function test_window_uses_the_configured_maximum_age(): void
    {
        config(['mimamori_inari.max_age_years' => 6]);

        $result = $this->generate('2020-12-01', '2026-11-30');

        $this->assertSame([], $this->eventDates($result, 'birthday'));
    }

    public function test_window_uses_the_configured_horizon(): void
    {
        config(['mimamori_inari.horizon_months' => 6]);

        $result = $this->generate('2020-01-01', '2026-01-01');

        $this->assertSame(['2026-05-05'], $this->eventDates($result, 'childrens_day'));
        $this->assertSame([], $this->eventDates($result, 'tanabata'));
    }

    #[DataProvider('birthYearOccurrences')]
    public function test_annual_occurrence_counts_from_birth_before_filtering_past_cards(
        string $birthDate,
        int $occurrence,
    ): void {
        $result = $this->generate($birthDate, '2026-01-01');

        $this->assertSame(['2026-01-01'], $this->eventDates($result, 'new_year'));
        $this->assertSame($occurrence, $this->events($result, 'new_year')[0]->occurrence);
    }

    public static function birthYearOccurrences(): array
    {
        return [
            'includes the day of birth' => ['2025-01-01', 2],
            'excludes days before birth' => ['2025-01-02', 1],
        ];
    }

    public function test_annual_card_carries_the_counted_name_and_matching_image_key(): void
    {
        $result = $this->generate('2020-01-01', '2026-11-30');

        $this->assertSame(['2026-12-25'], $this->eventDates($result, 'christmas'));
        $christmas = $this->events($result, 'christmas')[0];
        $this->assertSame('クリスマス', $christmas->baseName);
        $this->assertSame('7かいめのクリスマス', $christmas->displayName);
        $this->assertSame(7, $christmas->occurrence);
        $this->assertSame('christmas', $christmas->imageKey);
    }

    #[DataProvider('firstSeasonalMilestones')]
    public function test_first_seasonal_card_uses_the_first_occurrence_prefix(
        string $eventKey,
        string $eventDate,
        string $displayName,
    ): void {
        $result = $this->generate('2026-01-01', '2026-01-01');

        $this->assertSame([$eventDate], $this->eventDates($result, $eventKey));
        $event = $this->events($result, $eventKey)[0];
        $this->assertSame(1, $event->occurrence);
        $this->assertSame($displayName, $event->displayName);
    }

    public static function firstSeasonalMilestones(): array
    {
        return [
            'Christmas' => ['christmas', '2026-12-25', 'はじめてのクリスマス'],
            'New Year on the birth date' => ['new_year', '2026-01-01', 'はじめてのおしょうがつ'],
        ];
    }

    public function test_results_sort_by_date_then_config_order_for_ties(): void
    {
        $result = $this->generate('2025-12-26', '2025-12-31');

        $celebrations = array_filter($result->events->items, static fn (object $event): bool => $event instanceof MilestoneDTO);
        $this->assertSame(
            ['oshichiya@2026-01-01', 'new_year@2026-01-01', 'omiyamairi@2026-01-25'],
            array_map(static fn (MilestoneDTO $event): string => $event->id, array_slice($celebrations, 0, 3)),
        );
    }

    public function test_calendar_guarantee_counts_two_visible_occurrences_without_intermediate_years(): void
    {
        $result = $this->generate('2020-01-01', '2026-02-03', calendarYears: [
            2020 => ['2020-02-03', '2020-10-01'],
            2026 => ['2026-02-03', '2026-09-25'],
            2027 => ['2027-02-02', '2027-09-15'],
        ], restrictCalendarYears: true);

        $this->assertSame(['2026-02-03', '2027-02-02'], $this->eventDates($result, 'setsubun'));
        $setsubun = $this->events($result, 'setsubun');
        $this->assertSame([7, 8], array_map(static fn (MilestoneDTO $event): ?int => $event->occurrence, $setsubun));
        $this->assertSame(
            ['setsubun@2026-02-03', 'setsubun@2027-02-02'],
            array_map(static fn (MilestoneDTO $event): string => $event->id, $setsubun),
        );
        $this->assertSame(['2026-09-25'], $this->eventDates($result, 'tsukimi'));
        $this->assertSame(7, $this->events($result, 'tsukimi')[0]->occurrence);
        $this->assertSame([], $result->unavailableEvents);
    }

    public function test_missing_birth_year_date_omits_only_the_count_and_prefix(): void
    {
        $result = $this->generate('2025-01-01', '2026-02-01', calendarYears: [
            2025 => [null, '2025-10-06'],
            2026 => ['2026-02-03', '2026-09-25'],
        ]);

        $this->assertSame(['2026-02-03'], $this->eventDates($result, 'setsubun'));
        $setsubun = $this->events($result, 'setsubun')[0];
        $this->assertNull($setsubun->occurrence);
        $this->assertSame('せつぶん', $setsubun->displayName);
        $this->assertSame(2, $this->events($result, 'tsukimi')[0]->occurrence);
        $this->assertSame([], $result->unavailableEvents);
    }

    public function test_missing_current_calendar_date_yields_a_notice_and_preserves_other_cards(): void
    {
        $result = $this->generate('2025-01-01', '2026-01-01', calendarYears: [
            2026 => [null, '2026-09-25'],
        ]);

        $this->assertSame([], $this->eventDates($result, 'setsubun'));
        $this->assertSame(['2026-09-25'], $this->eventDates($result, 'tsukimi'));
        $this->assertSame(['2026-12-25'], $this->eventDates($result, 'christmas'));
        $this->assertCount(1, $result->unavailableEvents);
        $notice = $result->unavailableEvents[0];
        $this->assertInstanceOf(UnavailableEventDTO::class, $notice);
        $this->assertSame('setsubun', $notice->eventKey->value);
        $this->assertSame(2026, $notice->year);
        $this->assertSame('date_unavailable', $notice->reason);
    }

    #[DataProvider('calendarUnavailabilityReasons')]
    public function test_unavailable_calendar_date_uses_a_public_reason_and_preserves_other_cards(
        string $repositoryReason,
        string $publicReason,
    ): void {
        $result = $this->generate('2025-01-01', '2026-01-01', calendarYears: [
            2026 => new CalendarYearDTO(
                year: 2026,
                setsubunDate: CarbonImmutable::parse('2026-02-03', 'Asia/Tokyo'),
                annualOccurrenceGuaranteed: true,
                unavailableReasons: ['tsukimi' => $repositoryReason],
            ),
        ]);

        $this->assertSame([], $this->eventDates($result, 'tsukimi'));
        $this->assertSame(['2026-02-03'], $this->eventDates($result, 'setsubun'));
        $this->assertSame(['2026-12-25'], $this->eventDates($result, 'christmas'));
        $this->assertCount(1, $result->unavailableEvents);
        $notice = $result->unavailableEvents[0];
        $this->assertSame('tsukimi', $notice->eventKey->value);
        $this->assertSame(2026, $notice->year);
        $this->assertSame($publicReason, $notice->reason);
    }

    public static function calendarUnavailabilityReasons(): array
    {
        return [
            'date unavailable' => ['date_unavailable', 'date_unavailable'],
            'ambiguous date' => ['ambiguous_date', 'ambiguous_date'],
            'unsupported year' => ['unsupported_year', 'unsupported_year'],
            'invalid response' => ['invalid_response', 'invalid_response'],
            'synthetic internal detail' => ['synthetic provider diagnostic marker', 'invalid_response'],
        ];
    }

    #[DataProvider('unprovenAnnualGuarantee')]
    public function test_unproven_annual_guarantee_keeps_dates_without_occurrence_or_prefix(array $calendarOptions): void
    {
        $result = $this->generate('2025-01-01', '2026-01-01', calendarYears: [
            2026 => new CalendarYearDTO(
                ...$calendarOptions,
                year: 2026,
                setsubunDate: CarbonImmutable::parse('2026-02-03', 'Asia/Tokyo'),
                tsukimiDate: CarbonImmutable::parse('2026-09-25', 'Asia/Tokyo'),
            ),
        ]);

        $this->assertSame(['2026-02-03'], $this->eventDates($result, 'setsubun'));
        $this->assertSame(['2026-09-25'], $this->eventDates($result, 'tsukimi'));
        $this->assertSame([], $result->unavailableEvents);

        $setsubun = $this->events($result, 'setsubun')[0];
        $this->assertNull($setsubun->occurrence);
        $this->assertSame('せつぶん', $setsubun->displayName);

        $tsukimi = $this->events($result, 'tsukimi')[0];
        $this->assertNull($tsukimi->occurrence);
        $this->assertSame('おつきみ', $tsukimi->displayName);
    }

    public static function unprovenAnnualGuarantee(): array
    {
        return [
            'guarantee omitted' => [[]],
            'guarantee explicitly false' => [['annualOccurrenceGuaranteed' => false]],
        ];
    }

    /**
     * @param  array<int, CalendarYearDTO|array{?string, ?string}>  $calendarYears
     */
    private function generate(
        string $birthDate,
        string $asOfDate,
        string $gender = 'male',
        array $calendarYears = [],
        bool $restrictCalendarYears = false,
    ): MilestoneResultDTO {
        $input = new MilestoneInputDTO(
            birthDate: CarbonImmutable::parse($birthDate, 'Asia/Tokyo'),
            gender: Gender::from($gender),
            asOfDate: CarbonImmutable::parse($asOfDate, 'Asia/Tokyo'),
        );

        $repository = $this->createStub(CalendarRepositoryInterface::class);
        $repository->method('getYear')->willReturnCallback(
            function (int $year) use ($calendarYears, $restrictCalendarYears): CalendarYearDTO {
                if ($restrictCalendarYears) {
                    $this->assertArrayHasKey($year, $calendarYears, "Unexpected calendar year: {$year}");
                }

                $fixture = $calendarYears[$year] ?? ["{$year}-02-03", "{$year}-09-25"];
                if ($fixture instanceof CalendarYearDTO) {
                    return $fixture;
                }

                [$setsubun, $tsukimi] = $fixture;

                return new CalendarYearDTO(
                    year: $year,
                    setsubunDate: $setsubun === null ? null : CarbonImmutable::parse($setsubun, 'Asia/Tokyo'),
                    tsukimiDate: $tsukimi === null ? null : CarbonImmutable::parse($tsukimi, 'Asia/Tokyo'),
                    annualOccurrenceGuaranteed: true,
                );
            },
        );
        $this->app->instance(CalendarRepositoryInterface::class, $repository);

        return $this->app->make(MilestoneService::class)->generate($input);
    }

    /** @return list<MilestoneDTO> */
    private function events(MilestoneResultDTO $result, string $eventKey): array
    {
        return array_values(array_filter(
            $result->events->items,
            static fn (object $event): bool => $event instanceof MilestoneDTO && $event->eventKey->value === $eventKey,
        ));
    }

    /** @return list<string> */
    private function eventDates(MilestoneResultDTO $result, string $eventKey): array
    {
        return array_map(
            static fn (MilestoneDTO $event): string => $event->date->toDateString(),
            $this->events($result, $eventKey),
        );
    }
}
