<?php

namespace Tests\Unit\MimamoriInari;

use App\DTO\MimamoriInari\CalendarYearDTO;
use App\DTO\MimamoriInari\MilestoneDTO;
use App\DTO\MimamoriInari\MilestoneInputDTO;
use App\DTO\MimamoriInari\MilestoneResultDTO;
use App\Enums\MimamoriInari\Gender;
use App\Repositories\MimamoriInari\CalendarRepositoryInterface;
use App\Services\MimamoriInari\MilestoneService;
use BackedEnum;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\Http;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

class SupportMilestoneServiceTest extends TestCase
{
    protected function setUp(): void
    {
        parent::setUp();

        Http::preventStrayRequests();
        $calendar = $this->createStub(CalendarRepositoryInterface::class);
        $calendar->method('getYear')->willReturnCallback(static fn (int $year) => new CalendarYearDTO(
            year: $year,
            setsubunDate: CarbonImmutable::parse("{$year}-02-03", 'Asia/Tokyo'),
            tsukimiDate: CarbonImmutable::parse("{$year}-09-25", 'Asia/Tokyo'),
        ));
        $this->app->instance(CalendarRepositoryInterface::class, $calendar);
    }

    public function test_catalog_exposes_all_support_events_with_distinct_stable_ids_and_nine_image_keys(): void
    {
        $expected = [
            'procedure' => [
                'birth_registration' => 'procedure',
                'health_insurance' => 'procedure',
                'child_allowance' => 'procedure',
                'child_medical_subsidy' => 'procedure',
                'baby_visit' => 'procedure',
            ],
            'health_check' => [
                'health_check_1m' => 'health_check',
                'health_check_3_6m' => 'health_check',
                'health_check_9_11m' => 'health_check',
                'health_check_18m' => 'health_check',
                'health_check_3y' => 'health_check',
                'health_check_5y' => 'health_check',
            ],
            'vaccination' => [
                'vaccination_first' => 'vaccination',
                'vaccination_bcg' => 'vaccination',
                'vaccination_mr1' => 'vaccination',
                'vaccination_varicella' => 'vaccination',
                'vaccination_japanese_encephalitis' => 'vaccination',
                'vaccination_mr2' => 'vaccination',
            ],
            'preparation' => [
                'preparation_weaning' => 'weaning',
                'preparation_toothbrushing' => 'toothbrushing',
                'preparation_nursery' => 'nursery',
                'preparation_kindergarten' => 'kindergarten',
                'preparation_elementary_school' => 'elementary_school',
                'preparation_schoolbag' => 'schoolbag',
            ],
        ];

        $images = [];
        $ids = [];
        foreach (['2024-01-31', '2025-01-31', '2026-02-01', '2028-04-01', '2029-04-01'] as $asOfDate) {
            foreach ($this->supportEvents($this->generate('2024-01-31', $asOfDate)) as $key => $event) {
                $this->assertNull($event->deadlineDate, $key);
                if (isset($ids[$key])) {
                    $this->assertSame($ids[$key], $event->id, $key);
                }

                $images[$this->value($event->category)][$key] = $this->value($event->imageKey);
                $ids[$key] = $event->id;
            }
        }

        $this->assertEquals($expected, $images);
        $this->assertCount(23, array_unique($ids));
        $this->assertNotContains('', $ids);
    }

    #[DataProvider('referenceDates')]
    public function test_reference_days_count_down_and_keep_confirmation_after_the_reference(string $key, string $date): void
    {
        $reference = CarbonImmutable::parse($date, 'Asia/Tokyo');
        $upcoming = $this->supportEvent('2026-01-31', $reference->subDay()->toDateString(), $key);
        $this->assertSame('reference_date', $this->value($upcoming->dateKind));
        $this->assertSame($date, $upcoming->referenceDate?->toDateString());
        $this->assertSame('upcoming', $this->value($upcoming->status));
        $this->assertSame(1, $upcoming->daysUntil);

        $today = $this->supportEvent('2026-01-31', $date, $key);
        $this->assertSame('upcoming', $this->value($today->status));
        $this->assertSame(0, $today->daysUntil);
        $this->assertNull($today->deadlineDate);

        $past = $this->supportEvent('2026-01-31', $reference->addDay()->toDateString(), $key);
        $this->assertSame('needs_confirmation', $this->value($past->status));
        $this->assertNull($past->daysUntil);
        $this->assertNull($past->deadlineDate);
        $this->assertNull($past->periodEnd);
    }

    public static function referenceDates(): array
    {
        return [
            'birth registration counts birth as day one' => ['birth_registration', '2026-02-13'],
            'child allowance counts from the following day' => ['child_allowance', '2026-02-15'],
            'first vaccination is an open-ended reference' => ['vaccination_first', '2026-03-31'],
        ];
    }

    public function test_guidance_with_unknown_dates_remains_available_until_the_age_limit(): void
    {
        $events = $this->supportEvents($this->generate('2024-02-29', '2032-02-28'));
        foreach (['health_insurance', 'child_medical_subsidy', 'preparation_toothbrushing'] as $key) {
            $this->assertArrayHasKey($key, $events);
            $event = $events[$key];
            $this->assertSame('guidance_only', $this->value($event->dateKind));
            $this->assertSame('needs_confirmation', $this->value($event->status));
            $this->assertSame(
                [null, null, null, null, null],
                [$event->referenceDate, $event->periodStart, $event->periodEnd, $event->deadlineDate, $event->daysUntil],
                $key,
            );
        }

        foreach (['birth_registration', 'child_allowance'] as $key) {
            $this->assertArrayHasKey($key, $events);
            $this->assertSame('needs_confirmation', $this->value($events[$key]->status));
        }

        $this->assertSame([], $this->supportEvents($this->generate('2024-02-29', '2032-02-29')));
    }

    #[DataProvider('referencePeriods')]
    public function test_reference_period_has_an_inclusive_public_end(string $key, string $birthDate, string $start, string $lastDay): void
    {
        $first = CarbonImmutable::parse($start, 'Asia/Tokyo');
        $last = CarbonImmutable::parse($lastDay, 'Asia/Tokyo');
        $upcoming = $this->supportEvent($birthDate, $first->subDay()->toDateString(), $key);
        $this->assertSame('reference_period', $this->value($upcoming->dateKind));
        $this->assertSame($start, $upcoming->periodStart?->toDateString());
        $this->assertSame($lastDay, $upcoming->periodEnd?->toDateString());
        $this->assertSame('upcoming', $this->value($upcoming->status));
        $this->assertSame(1, $upcoming->daysUntil);

        foreach ([$start, $lastDay] as $asOfDate) {
            $active = $this->supportEvent($birthDate, $asOfDate, $key);
            $this->assertSame('in_period', $this->value($active->status));
            $this->assertNull($active->daysUntil);
            $this->assertNull($active->deadlineDate);
        }

        $after = $this->supportEvents($this->generate($birthDate, $last->addDay()->toDateString()));
        $this->assertArrayNotHasKey($key, $after);
    }

    public static function referencePeriods(): array
    {
        return [
            'one-month check uses days' => ['health_check_1m', '2026-01-31', '2026-02-28', '2026-03-13'],
            'three-to-six-month check clamps April start' => ['health_check_3_6m', '2026-01-31', '2026-04-30', '2026-08-30'],
            'nine-to-eleven-month check' => ['health_check_9_11m', '2026-01-31', '2026-10-31', '2027-01-30'],
            'eighteen-month check' => ['health_check_18m', '2026-01-31', '2027-07-31', '2028-01-30'],
            'three-year check' => ['health_check_3y', '2026-01-31', '2029-01-31', '2030-01-30'],
            'BCG clamps both offsets from birth' => ['vaccination_bcg', '2026-01-31', '2026-06-30', '2026-09-29'],
            'MR first dose clamps leap day' => ['vaccination_mr1', '2024-02-29', '2025-02-28', '2026-02-27'],
            'varicella has a shorter window than MR' => ['vaccination_varicella', '2024-02-29', '2025-02-28', '2025-05-28'],
            'Japanese encephalitis first dose' => ['vaccination_japanese_encephalitis', '2026-01-31', '2029-01-31', '2030-01-30'],
            'weaning' => ['preparation_weaning', '2026-01-31', '2026-06-30', '2026-08-30'],
        ];
    }

    public function test_baby_visit_starts_at_birth_and_ends_before_four_months(): void
    {
        $start = $this->supportEvent('2026-01-31', '2026-01-31', 'baby_visit');
        $this->assertSame('2026-01-31', $start->periodStart?->toDateString());
        $this->assertSame('2026-05-30', $start->periodEnd?->toDateString());
        $this->assertSame('in_period', $this->value($start->status));
        $this->assertArrayHasKey('baby_visit', $this->supportEvents($this->generate('2026-01-31', '2026-05-30')));
        $this->assertArrayNotHasKey('baby_visit', $this->supportEvents($this->generate('2026-01-31', '2026-05-31')));
    }

    public function test_period_start_at_the_twelve_month_window_end_is_excluded(): void
    {
        $this->assertArrayNotHasKey('vaccination_mr1', $this->supportEvents($this->generate('2026-01-31', '2026-01-31')));
        $included = $this->supportEvent('2026-01-31', '2026-02-01', 'vaccination_mr1');
        $this->assertSame('2027-01-31', $included->periodStart?->toDateString());
        $this->assertSame('upcoming', $this->value($included->status));
    }

    public function test_five_year_check_covers_the_union_of_standard_period_and_fiscal_year(): void
    {
        $standardEnd = $this->supportEvent('2022-04-02', '2027-10-01', 'health_check_5y');
        $this->assertSame('reference_period', $this->value($standardEnd->dateKind));
        $this->assertSame('2026-10-02', $standardEnd->periodStart?->toDateString());
        $this->assertSame('2027-10-01', $standardEnd->periodEnd?->toDateString());
        $this->assertSame('in_period', $this->value($standardEnd->status));

        $fiscalOnlyDates = [
            ['2022-04-02', '2027-10-02'],
            ['2022-04-02', '2028-03-31'],
            ['2022-04-01', '2026-04-01'],
        ];
        foreach ($fiscalOnlyDates as [$birthDate, $asOfDate]) {
            $fiscalOnly = $this->supportEvent($birthDate, $asOfDate, 'health_check_5y');
            $this->assertSame('needs_confirmation', $this->value($fiscalOnly->status));
            $this->assertNull($fiscalOnly->daysUntil);
            $this->assertNull($fiscalOnly->deadlineDate);
        }

        $standardOnly = $this->supportEvent('2022-04-01', '2027-04-01', 'health_check_5y');
        $this->assertSame('in_period', $this->value($standardOnly->status));
        $this->assertArrayNotHasKey('health_check_5y', $this->supportEvents($this->generate('2022-04-02', '2028-04-01')));
        $this->assertArrayNotHasKey('health_check_5y', $this->supportEvents($this->generate('2022-04-01', '2027-10-01')));
    }

    #[DataProvider('schoolYears')]
    public function test_school_preparation_and_mr_second_dose_follow_the_april_first_second_boundary(
        string $birthDate,
        string $start,
        string $lastDay,
        string $schoolStart,
    ): void {
        $before = $this->supportEvents($this->generate($birthDate, $lastDay));
        $after = $this->supportEvents($this->generate($birthDate, $schoolStart));
        foreach (['vaccination_mr2', 'preparation_elementary_school', 'preparation_schoolbag', 'preparation_nursery', 'preparation_kindergarten'] as $key) {
            $this->assertArrayHasKey($key, $before);
            $this->assertArrayNotHasKey($key, $after);
            $this->assertNull($before[$key]->deadlineDate);
        }

        $this->assertSame($start, $before['vaccination_mr2']->periodStart?->toDateString());
        $this->assertSame($lastDay, $before['vaccination_mr2']->periodEnd?->toDateString());
        $this->assertSame('in_period', $this->value($before['vaccination_mr2']->status));
        $this->assertSame($schoolStart, $before['preparation_elementary_school']->referenceDate?->toDateString());
        $this->assertNull($before['preparation_schoolbag']->referenceDate);
    }

    public static function schoolYears(): array
    {
        return [
            'April 1 birth' => ['2022-04-01', '2027-04-01', '2028-03-31', '2028-04-01'],
            'April 2 birth' => ['2022-04-02', '2028-04-01', '2029-03-31', '2029-04-01'],
        ];
    }

    public function test_merged_cards_sort_by_today_or_future_start_and_definition_order_for_ties(): void
    {
        $keys = array_map(
            fn (object $event) => $this->value($event->eventKey),
            $this->generate('2026-01-01', '2026-06-01')->events->items,
        );
        $expected = [
            'health_check_3_6m',
            'vaccination_bcg',
            'preparation_weaning',
            'tanabata',
            'health_check_9_11m',
            'vaccination_mr1',
            'vaccination_varicella',
        ];

        $this->assertSame($expected, array_values(array_intersect($keys, $expected)));
    }

    private function generate(string $birthDate, string $asOfDate): MilestoneResultDTO
    {
        return $this->app->make(MilestoneService::class)->generate(new MilestoneInputDTO(
            birthDate: CarbonImmutable::parse($birthDate, 'Asia/Tokyo'),
            gender: Gender::Female,
            asOfDate: CarbonImmutable::parse($asOfDate, 'Asia/Tokyo'),
        ));
    }

    /** @return array<string, object> */
    private function supportEvents(MilestoneResultDTO $result): array
    {
        $support = [];
        foreach ($result->events->items as $event) {
            if ($event instanceof MilestoneDTO) {
                continue;
            }

            $key = $this->value($event->eventKey);
            $this->assertArrayNotHasKey($key, $support, 'Each support event is listed at most once per result.');
            $support[$key] = $event;
        }

        return $support;
    }

    private function supportEvent(string $birthDate, string $asOfDate, string $key): object
    {
        $events = $this->supportEvents($this->generate($birthDate, $asOfDate));
        $this->assertArrayHasKey($key, $events);

        return $events[$key];
    }

    private function value(BackedEnum|string $value): string
    {
        return $value instanceof BackedEnum ? $value->value : $value;
    }
}
