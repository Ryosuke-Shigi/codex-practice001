<?php

namespace Tests\Unit\MimamoriInari;

use App\DTO\MimamoriInari\CalendarYearDTO;
use App\Repositories\MimamoriInari\CalendarRepositoryInterface;
use App\Repositories\MimamoriInari\ShirugearCalendarRepository;
use Carbon\CarbonImmutable;
use Illuminate\Cache\ArrayStore;
use Illuminate\Cache\Repository as CacheRepository;
use Illuminate\Contracts\Cache\Repository as CacheContract;
use Illuminate\Http\Client\Factory;
use Illuminate\Http\Client\Request;
use PHPUnit\Framework\Attributes\DataProvider;
use RuntimeException;
use Tests\TestCase;

class ShirugearCalendarRepositoryTest extends TestCase
{
    private const URL = 'https://api.shirugear.com/koyomi/v1';

    private const CACHE_PREFIX = 'mimamori_inari:calendar:shirugear:v1:2026';

    private const VERSION = '2026-11-01';

    private Factory $http;

    private CacheRepository $cache;

    protected function setUp(): void
    {
        parent::setUp();

        $this->http = new Factory;
        $this->http->preventStrayRequests();
        $this->cache = new CacheRepository(new ArrayStore);
    }

    #[DataProvider('observedCalendarDates')]
    public function test_extracts_direct_setsubun_and_ordinary_lunar_date(int $year, string $setsubun, string $tsukimi): void
    {
        $this->http->fake([
            self::URL."/{$year}.json" => Factory::response($this->calendarPayload($year, $setsubun, $tsukimi)),
        ]);

        $result = $this->repository()->getYear($year);

        $this->assertCalendar($result, $year, $setsubun, $tsukimi, self::VERSION);
        $this->assertSame([], $result->unavailableReasons);
        $this->http->assertSentCount(1);
    }

    public static function observedCalendarDates(): array
    {
        return [
            '2025' => [2025, '2025-02-02', '2025-10-06'],
            '2026' => [2026, '2026-02-03', '2026-09-25'],
            '2033' => [2033, '2033-02-02', '2033-09-08'],
        ];
    }

    #[DataProvider('syntheticSupportedYearBoundaries')]
    public function test_supported_year_boundaries_accept_a_synthetic_response(int $year): void
    {
        $setsubun = "{$year}-02-03";
        $tsukimi = "{$year}-09-25";
        $this->http->fake([
            self::URL."/{$year}.json" => Factory::response($this->calendarPayload($year, $setsubun, $tsukimi)),
        ]);

        $result = $this->repository()->getYear($year);

        $this->assertCalendar($result, $year, $setsubun, $tsukimi, self::VERSION);
        $this->assertSame([], $result->unavailableReasons);
        $this->http->assertSentCount(1);
    }

    public static function syntheticSupportedYearBoundaries(): array
    {
        return [
            'synthetic lower boundary' => [1900],
            'synthetic upper boundary' => [2100],
        ];
    }

    #[DataProvider('unsupportedYears')]
    public function test_unsupported_year_returns_closed_reasons_without_a_request(int $year): void
    {
        $result = $this->repository()->getYear($year);

        $this->assertNoCalendar($result, $year, 'unsupported_year');
        $this->http->assertNothingSent();
    }

    public static function unsupportedYears(): array
    {
        return [
            'before 1900' => [1899],
            'after 2100' => [2101],
        ];
    }

    public function test_request_uses_only_the_public_year_and_disables_redirects_and_retries(): void
    {
        $calls = 0;
        $this->http->fake(function (Request $request, array $options) use (&$calls) {
            $calls++;
            $this->assertSame('GET', $request->method());
            $this->assertSame(self::URL.'/2026.json', $request->url());
            $this->assertSame('', $request->body());
            $this->assertFalse($options['allow_redirects']);
            $this->assertEquals(2, $options['connect_timeout']);
            $this->assertEquals(3, $options['timeout']);

            return Factory::response('', 302, ['Location' => 'https://redirect.invalid/public-calendar.json']);
        });

        $result = $this->repository()->getYear(2026);

        $this->assertNull($result->setsubunDate);
        $this->assertNull($result->tsukimiDate);
        $this->assertSame(1, $calls);
    }

    #[DataProvider('invalidPayloads')]
    public function test_invalid_data_is_rejected_at_the_smallest_known_event_scope(
        array $changedFields,
        ?string $setsubun,
        ?string $tsukimi,
        array $reasons,
    ): void {
        $this->http->fake([
            self::URL.'/2026.json' => Factory::response(array_replace($this->calendarPayload(), $changedFields)),
        ]);

        $result = $this->repository()->getYear(2026);

        $this->assertCalendar($result, 2026, $setsubun, $tsukimi);
        $this->assertEquals($reasons, $result->unavailableReasons);
        $this->assertNull($this->cache->get(self::CACHE_PREFIX.':version'));
        $this->assertNull($this->cache->get(self::CACHE_PREFIX.':'.self::VERSION.':snapshot'));
    }

    public static function invalidPayloads(): array
    {
        $bothInvalid = ['setsubun' => 'invalid_response', 'tsukimi' => 'invalid_response'];
        $ordinaryMoon = ['date' => '2026-09-25', 'lunar' => ['month' => 8, 'day' => 15, 'leap' => false]];

        return [
            'wrong year' => [['year' => 2025], null, null, $bothInvalid],
            'non-integer year' => [['year' => '2026'], null, null, $bothInvalid],
            'unsafe version' => [['data_version' => '../synthetic'], null, null, $bothInvalid],
            'non-list days retains Setsubun' => [
                ['days' => ['2026-09-25' => $ordinaryMoon]],
                '2026-02-03', null, ['tsukimi' => 'invalid_response'],
            ],
            'no named Setsubun record' => [
                ['zassetsu' => [['name' => '立春', 'date' => '2026-02-04']]],
                null, '2026-09-25', ['setsubun' => 'date_unavailable'],
            ],
            'duplicate ordinary lunar dates' => [
                ['days' => [$ordinaryMoon, ['date' => '2026-09-26', 'lunar' => $ordinaryMoon['lunar']]]],
                '2026-02-03', null, ['tsukimi' => 'ambiguous_date'],
            ],
            'invalid Setsubun calendar day beside a valid candidate' => [
                ['zassetsu' => [
                    ['name' => '節分', 'date' => '2026-02-03'],
                    ['name' => '節分', 'date' => '2026-02-30'],
                ]],
                null, '2026-09-25', ['setsubun' => 'invalid_response'],
            ],
            'valid lunar calendar day from a different year' => [
                ['days' => [['date' => '2025-09-25', 'lunar' => $ordinaryMoon['lunar']]]],
                '2026-02-03', null, ['tsukimi' => 'invalid_response'],
            ],
            'lunar month below range beside a valid candidate' => [
                ['days' => [$ordinaryMoon, ['date' => '2026-09-26', 'lunar' => ['month' => 0, 'day' => 15, 'leap' => false]]]],
                '2026-02-03', null, ['tsukimi' => 'invalid_response'],
            ],
            'lunar month above range beside a valid candidate' => [
                ['days' => [$ordinaryMoon, ['date' => '2026-09-26', 'lunar' => ['month' => 13, 'day' => 15, 'leap' => false]]]],
                '2026-02-03', null, ['tsukimi' => 'invalid_response'],
            ],
            'lunar day below range beside a valid candidate' => [
                ['days' => [$ordinaryMoon, ['date' => '2026-09-26', 'lunar' => ['month' => 8, 'day' => 0, 'leap' => false]]]],
                '2026-02-03', null, ['tsukimi' => 'invalid_response'],
            ],
            'lunar day above range beside a valid candidate' => [
                ['days' => [$ordinaryMoon, ['date' => '2026-09-26', 'lunar' => ['month' => 8, 'day' => 31, 'leap' => false]]]],
                '2026-02-03', null, ['tsukimi' => 'invalid_response'],
            ],
            'uncertain leap flag beside a valid candidate' => [
                ['days' => [
                    $ordinaryMoon,
                    ['date' => '2026-09-26', 'lunar' => ['month' => 8, 'day' => 15, 'leap' => 'false']],
                ]],
                '2026-02-03', null, ['tsukimi' => 'invalid_response'],
            ],
        ];
    }

    public function test_fresh_snapshot_is_reused_until_configured_expiry_then_version_advances(): void
    {
        config(['mimamori_inari.calendar_cache_ttl_seconds' => 120]);
        $this->travelTo(CarbonImmutable::parse('2026-11-30 12:00:00', 'Asia/Tokyo'));
        $this->http->fakeSequence(self::URL.'/2026.json')
            ->push($this->calendarPayload())
            ->push($this->calendarPayload(tsukimi: '2026-09-26', version: 'calendar-v2.1_2026'));

        $this->assertCalendar($this->repository()->getYear(2026), 2026, '2026-02-03', '2026-09-25', self::VERSION);
        $this->assertSame(self::VERSION, $this->cache->get(self::CACHE_PREFIX.':version'));
        $snapshotKey = self::CACHE_PREFIX.':'.self::VERSION.':snapshot';
        $this->assertEquals([
            'schema' => 1,
            'provider' => 'shirugear',
            'year' => 2026,
            'data_version' => self::VERSION,
            'setsubun_date' => '2026-02-03',
            'tsukimi_date' => '2026-09-25',
        ], $this->cache->get($snapshotKey));

        $this->travel(119)->seconds();
        $this->assertCalendar($this->repository()->getYear(2026), 2026, '2026-02-03', '2026-09-25', self::VERSION);
        $this->http->assertSentCount(1);

        $this->travel(2)->seconds();
        $this->assertCalendar($this->repository()->getYear(2026), 2026, '2026-02-03', '2026-09-26', 'calendar-v2.1_2026');
        $this->http->assertSentCount(2);
        $this->assertSame('calendar-v2.1_2026', $this->cache->get(self::CACHE_PREFIX.':version'));
        $this->assertSame('2026-09-26', $this->cache->get(self::CACHE_PREFIX.':calendar-v2.1_2026:snapshot')['tsukimi_date']);
        $this->assertSame('2026-09-25', $this->cache->get($snapshotKey)['tsukimi_date']);
    }

    #[DataProvider('upstreamFailures')]
    public function test_upstream_failure_without_a_snapshot_returns_no_guessed_dates(string $failure): void
    {
        $calls = 0;
        $this->http->fake(function () use ($failure, &$calls) {
            $calls++;

            return $this->failureResponse($failure);
        });

        $result = $this->repository()->getYear(2026);

        $this->assertCalendar($result, 2026, null, null);
        $this->assertCount(2, $result->unavailableReasons);
        foreach (['setsubun', 'tsukimi'] as $event) {
            $this->assertContains(
                $result->unavailableReasons[$event],
                ['date_unavailable', 'invalid_response'],
            );
        }
        $this->assertMatchesRegularExpression('/\A[A-Za-z0-9._-]{1,64}\z/', $result->dataVersion);
        $this->assertNotContains($result->dataVersion, ['fixture-v1', self::VERSION]);
        $this->assertSame(1, $calls);
        $this->assertNull($this->cache->get(self::CACHE_PREFIX.':version'));
    }

    public static function upstreamFailures(): array
    {
        return [
            'connection failure' => ['connection'],
            'HTTP failure' => ['http'],
            'invalid JSON' => ['json'],
        ];
    }

    #[DataProvider('fallbackFailures')]
    public function test_failed_refresh_keeps_the_complete_snapshot_as_one_version(string $failure): void
    {
        $calls = 0;
        $this->http->fake(function () use ($failure, &$calls) {
            $calls++;

            return $calls === 1 ? Factory::response($this->calendarPayload()) : $this->failureResponse($failure);
        });
        $this->repository()->getYear(2026);
        $snapshotKey = self::CACHE_PREFIX.':'.self::VERSION.':snapshot';
        $snapshot = $this->cache->get($snapshotKey);
        $this->cache->forget(self::CACHE_PREFIX.':'.self::VERSION.':fresh');

        $result = $this->repository()->getYear(2026);

        $this->assertCalendar($result, 2026, '2026-02-03', '2026-09-25', self::VERSION);
        $this->assertSame([], $result->unavailableReasons);
        $this->assertSame(2, $calls);
        $this->assertSame(self::VERSION, $this->cache->get(self::CACHE_PREFIX.':version'));
        $this->assertSame($snapshot, $this->cache->get($snapshotKey));
        $this->assertNull($this->cache->get(self::CACHE_PREFIX.':uncommitted-v2:snapshot'));
    }

    public static function fallbackFailures(): array
    {
        return [
            'connection failure' => ['connection'],
            'invalid JSON' => ['json'],
            'partial response with a new version' => ['partial'],
        ];
    }

    public function test_fresh_marker_read_failure_preserves_snapshot_when_upstream_is_unavailable(): void
    {
        $freshKey = self::CACHE_PREFIX.':'.self::VERSION.':fresh';
        $store = new class($freshKey) extends ArrayStore
        {
            public bool $failFreshRead = false;

            public int $failedFreshReads = 0;

            public function __construct(private string $freshKey)
            {
                parent::__construct();
            }

            public function get($key)
            {
                if ($this->failFreshRead && $key === $this->freshKey) {
                    $this->failedFreshReads++;

                    throw new RuntimeException('synthetic fresh marker read failure');
                }

                return parent::get($key);
            }
        };
        $cache = new CacheRepository($store);
        $calls = 0;
        $this->http->fake(function () use ($store, &$calls) {
            $calls++;
            if ($calls === 1) {
                return Factory::response($this->calendarPayload());
            }

            $this->assertSame(1, $store->failedFreshReads);

            return $this->failureResponse('connection');
        });

        $this->assertCalendar($this->repository($cache)->getYear(2026), 2026, '2026-02-03', '2026-09-25', self::VERSION);
        $this->assertTrue($cache->has($freshKey));
        $store->failFreshRead = true;

        $result = $this->repository($cache)->getYear(2026);

        $this->assertSame(2, $calls);
        $this->assertSame(1, $store->failedFreshReads);
        $this->assertCalendar($result, 2026, '2026-02-03', '2026-09-25', self::VERSION);
        $this->assertSame([], $result->unavailableReasons);
    }

    #[DataProvider('unusableCacheEntries')]
    public function test_fresh_marker_does_not_make_an_invalid_snapshot_usable(string $target, mixed $replacement): void
    {
        $this->http->fakeSequence(self::URL.'/2026.json')
            ->push($this->calendarPayload())
            ->push('{synthetic invalid json', 200, ['Content-Type' => 'application/json']);
        $this->repository()->getYear(2026);

        $snapshotKey = self::CACHE_PREFIX.':'.self::VERSION.':snapshot';
        $this->assertTrue($this->cache->has(self::CACHE_PREFIX.':'.self::VERSION.':fresh'));
        if ($target === 'pointer') {
            $this->cache->forever(self::CACHE_PREFIX.':version', $replacement);
        } elseif ($target === 'snapshot_missing') {
            $this->cache->forget($snapshotKey);
        } else {
            $this->cache->forever($snapshotKey, array_replace($this->cache->get($snapshotKey), [$target => $replacement]));
        }

        $result = $this->repository()->getYear(2026);

        $this->assertNoCalendar($result, 2026, 'invalid_response');
        $this->http->assertSentCount(2);
    }

    public static function unusableCacheEntries(): array
    {
        return [
            'snapshot missing' => ['snapshot_missing', null],
            'wrong year' => ['year', 2025],
            'wrong version' => ['data_version', 'other-v1'],
            'wrong provider' => ['provider', 'synthetic-provider'],
            'wrong schema' => ['schema', 2],
            'invalid cached date' => ['tsukimi_date', '2026-09-31'],
            'malformed pointer' => ['pointer', '../synthetic-pointer'],
        ];
    }

    #[DataProvider('cacheWriteFailures')]
    public function test_failed_snapshot_write_returns_valid_dates_without_advancing_index(bool $throws): void
    {
        $store = new class($throws) extends ArrayStore
        {
            public array $writes = [];

            public function __construct(private bool $throws)
            {
                parent::__construct();
            }

            public function put($key, $value, $seconds)
            {
                $this->writes[] = $key;
                if ($key === 'mimamori_inari:calendar:shirugear:v1:2026:new-version:snapshot') {
                    if ($this->throws) {
                        throw new RuntimeException('synthetic cache write failure');
                    }

                    return false;
                }

                return parent::put($key, $value, $seconds);
            }
        };
        $cache = new CacheRepository($store);
        $this->http->fakeSequence(self::URL.'/2026.json')
            ->push($this->calendarPayload())
            ->push($this->calendarPayload(tsukimi: '2026-09-26', version: 'new-version'));

        $this->repository($cache)->getYear(2026);
        $cache->forget(self::CACHE_PREFIX.':'.self::VERSION.':fresh');
        $store->writes = [];

        $result = $this->repository($cache)->getYear(2026);

        $this->assertCalendar($result, 2026, '2026-02-03', '2026-09-26', 'new-version');
        $this->http->assertSentCount(2);
        $this->assertSame(self::VERSION, $cache->get(self::CACHE_PREFIX.':version'));
        $this->assertSame('2026-09-25', $cache->get(self::CACHE_PREFIX.':'.self::VERSION.':snapshot')['tsukimi_date']);
        $this->assertNull($cache->get(self::CACHE_PREFIX.':new-version:snapshot'));
        $this->assertNull($cache->get(self::CACHE_PREFIX.':new-version:fresh'));
        $this->assertSame([self::CACHE_PREFIX.':new-version:snapshot'], $store->writes);
    }

    public static function cacheWriteFailures(): array
    {
        return [
            'write returns false' => [false],
            'write throws' => [true],
        ];
    }

    public function test_container_resolves_the_interface_to_the_shirugear_adapter(): void
    {
        $this->assertInstanceOf(ShirugearCalendarRepository::class, $this->app->make(CalendarRepositoryInterface::class));
    }

    private function repository(?CacheContract $cache = null): ShirugearCalendarRepository
    {
        return new ShirugearCalendarRepository(
            http: $this->http,
            cache: $cache ?? $this->cache,
            config: $this->app['config'],
        );
    }

    private function failureResponse(string $failure): mixed
    {
        return match ($failure) {
            'connection' => Factory::failedConnection('synthetic name resolution failure'),
            'http' => Factory::response('synthetic upstream error', 503),
            'json' => Factory::response('{synthetic invalid json', 200, ['Content-Type' => 'application/json']),
            'partial' => Factory::response(array_replace(
                $this->calendarPayload(setsubun: '2026-02-02', version: 'uncommitted-v2'),
                ['days' => []],
            )),
        };
    }

    private function assertNoCalendar(CalendarYearDTO $result, int $year, string $reason): void
    {
        $this->assertCalendar($result, $year, null, null);
        $this->assertEquals(['setsubun' => $reason, 'tsukimi' => $reason], $result->unavailableReasons);
    }

    private function assertCalendar(
        CalendarYearDTO $result,
        int $year,
        ?string $setsubun,
        ?string $tsukimi,
        ?string $version = null,
    ): void {
        $this->assertSame($year, $result->year);
        $this->assertSame('shirugear', $result->provider);
        $this->assertFalse($result->annualOccurrenceGuaranteed);
        $this->assertSame($setsubun === null ? null : $setsubun.' 00:00:00 Asia/Tokyo', $result->setsubunDate?->format('Y-m-d H:i:s e'));
        $this->assertSame($tsukimi === null ? null : $tsukimi.' 00:00:00 Asia/Tokyo', $result->tsukimiDate?->format('Y-m-d H:i:s e'));
        if ($version !== null) {
            $this->assertSame($version, $result->dataVersion);
        }
    }

    /** 実測値と境界テスト用の架空日付を使う、テスト専用の合成レスポンスです。 */
    private function calendarPayload(
        int $year = 2026,
        string $setsubun = '2026-02-03',
        string $tsukimi = '2026-09-25',
        string $version = self::VERSION,
    ): array {
        return [
            'year' => $year,
            'data_version' => $version,
            'zassetsu' => [
                ['name' => '節分', 'label' => '節分', 'date' => $setsubun],
            ],
            'days' => [
                ['date' => $tsukimi, 'lunar' => ['year' => $year, 'month' => 8, 'day' => 15, 'leap' => false]],
                ['date' => "{$year}-10-27", 'lunar' => ['year' => $year, 'month' => 8, 'day' => 15, 'leap' => true]],
            ],
        ];
    }
}
