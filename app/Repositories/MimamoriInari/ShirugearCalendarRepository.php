<?php

namespace App\Repositories\MimamoriInari;

use App\DTO\MimamoriInari\CalendarYearDTO;
use App\Enums\MimamoriInari\EventType;
use Carbon\CarbonImmutable;
use Closure;
use GuzzleHttp\Exception\GuzzleException;
use Illuminate\Contracts\Cache\Repository as CacheRepository;
use Illuminate\Contracts\Config\Repository as ConfigRepository;
use Illuminate\Http\Client\Factory;
use Illuminate\Http\Client\HttpClientException;
use JsonException;
use stdClass;
use Throwable;

/** 公開の年別暦を取得し、検証済みの節分・十五夜だけを内部暦データへ変換します。 */
final readonly class ShirugearCalendarRepository implements CalendarRepositoryInterface
{
    private const URL = 'https://api.shirugear.com/koyomi/v1';

    private const PROVIDER = 'shirugear';

    private const CACHE_PREFIX = 'mimamori_inari:calendar:shirugear:v1';

    private const CACHE_SCHEMA = 1;

    public function __construct(
        private Factory $http,
        private CacheRepository $cache,
        private ConfigRepository $config,
    ) {}

    public function getYear(int $year): CalendarYearDTO
    {
        if ($year < 1900 || $year > 2100) {
            return $this->unavailableYear($year, 'unsupported_year');
        }

        $key = self::CACHE_PREFIX.":{$year}";
        try {
            [$snapshot, $fresh] = $this->readSnapshot($year, $key);
        } catch (Throwable) {
            return $this->fetchYear($year);
        }

        if ($snapshot !== null && $fresh) {
            return $snapshot;
        }

        $latest = $this->fetchYear($year);
        if ($latest->setsubunDate === null || $latest->tsukimiDate === null) {
            // 取得世代が異なる日付を混ぜず、前回揃った年のデータを一組として使います。
            return $snapshot ?? $latest;
        }

        $this->storeSnapshot($key, $latest);

        return $latest;
    }

    private function fetchYear(int $year): CalendarYearDTO
    {
        try {
            $response = $this->http
                ->withoutRedirecting()
                ->connectTimeout(2)
                ->timeout(3)
                ->get(self::URL."/{$year}.json");
        } catch (HttpClientException|GuzzleException) {
            return $this->unavailableYear($year, 'date_unavailable');
        }

        if (! $response->ok()) {
            return $this->unavailableYear($year, 'date_unavailable');
        }

        try {
            // JSONオブジェクトと配列を区別し、数値キーのオブジェクトをリストとして扱いません。
            $payload = json_decode($response->body(), flags: JSON_THROW_ON_ERROR);
        } catch (JsonException) {
            return $this->unavailableYear($year, 'invalid_response');
        }

        if (! $payload instanceof stdClass || ($payload->year ?? null) !== $year) {
            return $this->unavailableYear($year, 'invalid_response');
        }

        $version = $payload->data_version ?? null;
        if (! $this->isValidVersion($version)) {
            return $this->unavailableYear($year, 'invalid_response');
        }

        [$setsubunDate, $setsubunReason] = $this->extractDate($payload->zassetsu ?? null, $year, $this->isSetsubun(...));
        [$tsukimiDate, $tsukimiReason] = $this->extractDate($payload->days ?? null, $year, $this->isTsukimi(...));

        return new CalendarYearDTO(
            year: $year,
            setsubunDate: $setsubunDate,
            tsukimiDate: $tsukimiDate,
            provider: self::PROVIDER,
            dataVersion: $version,
            annualOccurrenceGuaranteed: false,
            unavailableReasons: array_filter([
                EventType::Setsubun->value => $setsubunReason,
                EventType::Tsukimi->value => $tsukimiReason,
            ], static fn (?string $reason): bool => $reason !== null),
        );
    }

    /**
     * @param  Closure(stdClass): ?bool  $isCandidate  null は候補に該当するか判定できないレコードです。
     * @return array{?CarbonImmutable, ?string}
     */
    private function extractDate(mixed $entries, int $year, Closure $isCandidate): array
    {
        if (! is_array($entries) || ! array_is_list($entries)) {
            return [null, 'invalid_response'];
        }

        $dates = [];
        foreach ($entries as $entry) {
            $candidate = $entry instanceof stdClass ? $isCandidate($entry) : null;
            if ($candidate === null) {
                return [null, 'invalid_response'];
            }

            if (! $candidate) {
                continue;
            }

            $date = $this->parseDate($entry->date ?? null, $year);
            if ($date === null) {
                return [null, 'invalid_response'];
            }

            $dates[] = $date;
        }

        return match (count($dates)) {
            0 => [null, 'date_unavailable'],
            1 => [$dates[0], null],
            default => [null, 'ambiguous_date'],
        };
    }

    private function isSetsubun(stdClass $entry): ?bool
    {
        $name = $entry->name ?? null;

        return is_string($name) ? $name === '節分' : null;
    }

    private function isTsukimi(stdClass $entry): ?bool
    {
        $lunar = $entry->lunar ?? null;
        if (! $lunar instanceof stdClass) {
            return null;
        }

        $month = $lunar->month ?? null;
        $day = $lunar->day ?? null;
        $leap = $lunar->leap ?? null;
        if (! is_int($month) || $month < 1 || $month > 12
            || ! is_int($day) || $day < 1 || $day > 30
            || ! is_bool($leap)) {
            return null;
        }

        return $month === 8 && $day === 15 && $leap === false;
    }

    private function parseDate(mixed $date, int $year): ?CarbonImmutable
    {
        if (! is_string($date) || preg_match('/\A([0-9]{4})-([0-9]{2})-([0-9]{2})\z/', $date, $parts) !== 1) {
            return null;
        }

        [, $dateYear, $month, $day] = $parts;
        if ((int) $dateYear !== $year || ! checkdate((int) $month, (int) $day, $year)) {
            return null;
        }

        return CarbonImmutable::createMidnightDate($year, (int) $month, (int) $day, 'Asia/Tokyo');
    }

    private function isValidVersion(mixed $version): bool
    {
        return is_string($version) && preg_match('/\A[A-Za-z0-9._-]{1,64}\z/', $version) === 1;
    }

    /** @return array{?CalendarYearDTO, bool} */
    private function readSnapshot(int $year, string $key): array
    {
        $version = $this->cache->get($key.':version');
        if (! $this->isValidVersion($version)) {
            return [null, false];
        }

        $versionKey = "{$key}:{$version}";
        $snapshot = $this->cache->get($versionKey.':snapshot');
        if (! is_array($snapshot) || count($snapshot) !== 6
            || ($snapshot['schema'] ?? null) !== self::CACHE_SCHEMA
            || ($snapshot['provider'] ?? null) !== self::PROVIDER
            || ($snapshot['year'] ?? null) !== $year
            || ($snapshot['data_version'] ?? null) !== $version) {
            return [null, false];
        }

        $setsubunDate = $this->parseDate($snapshot['setsubun_date'] ?? null, $year);
        $tsukimiDate = $this->parseDate($snapshot['tsukimi_date'] ?? null, $year);
        if ($setsubunDate === null || $tsukimiDate === null) {
            return [null, false];
        }

        try {
            $fresh = $this->cache->get($versionKey.':fresh') === true;
        } catch (Throwable) {
            // 鮮度を判定できない場合も、検証済みの本体は再取得失敗時に使えます。
            $fresh = false;
        }

        return [
            new CalendarYearDTO(
                year: $year,
                setsubunDate: $setsubunDate,
                tsukimiDate: $tsukimiDate,
                provider: self::PROVIDER,
                dataVersion: $version,
                annualOccurrenceGuaranteed: false,
            ),
            $fresh,
        ];
    }

    private function storeSnapshot(string $key, CalendarYearDTO $yearData): void
    {
        $ttl = $this->config->get('mimamori_inari.calendar_cache_ttl_seconds');
        if (! is_int($ttl) || $ttl <= 0) {
            return;
        }

        $versionKey = "{$key}:{$yearData->dataVersion}";
        try {
            // 本体の保存が成功してから参照先と有効期限を更新します。
            if (! $this->cache->forever($versionKey.':snapshot', [
                'schema' => self::CACHE_SCHEMA,
                'provider' => self::PROVIDER,
                'year' => $yearData->year,
                'data_version' => $yearData->dataVersion,
                'setsubun_date' => $yearData->setsubunDate?->toDateString(),
                'tsukimi_date' => $yearData->tsukimiDate?->toDateString(),
            ])) {
                return;
            }

            if ($this->cache->forever($key.':version', $yearData->dataVersion)) {
                $this->cache->put($versionKey.':fresh', true, $ttl);
            }
        } catch (Throwable) {
            // キャッシュ書き込みに失敗しても取得・検証済みの日付は利用できます。
        }
    }

    private function unavailableYear(int $year, string $reason): CalendarYearDTO
    {
        return new CalendarYearDTO(
            year: $year,
            provider: self::PROVIDER,
            dataVersion: 'unavailable',
            annualOccurrenceGuaranteed: false,
            unavailableReasons: [
                EventType::Setsubun->value => $reason,
                EventType::Tsukimi->value => $reason,
            ],
        );
    }
}
