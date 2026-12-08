<?php

namespace Tests\Feature\MimamoriInari;

use App\DTO\MimamoriInari\CalendarYearDTO;
use App\Repositories\MimamoriInari\CalendarRepositoryInterface;
use Carbon\CarbonImmutable;
use Illuminate\Foundation\Http\Middleware\ValidateCsrfToken;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Route;
use Illuminate\Support\ViewErrorBag;
use Illuminate\Testing\TestResponse;
use Inertia\Testing\AssertableInertia as Assert;
use Monolog\Formatter\LineFormatter;
use Monolog\Handler\TestHandler;
use Monolog\Level;
use Monolog\Logger;
use PHPUnit\Framework\Attributes\DataProvider;
use Psr\Log\LoggerInterface;
use RuntimeException;
use Tests\TestCase;

class MimamoriInariHttpTest extends TestCase
{
    private const PATH = '/mimamori-inari';

    private const INERTIA_HEADERS = [
        'Accept' => 'text/html, application/xhtml+xml',
        'X-Inertia' => 'true',
        'X-Requested-With' => 'XMLHttpRequest',
    ];

    private const SESSION_MARKER = 'synthetic-existing-session';

    private const CSRF_TOKEN = 'synthetic-test-csrf-token';

    protected function setUp(): void
    {
        parent::setUp();

        $this->withoutVite();
        $this->travelTo(CarbonImmutable::parse('2026-11-30T12:00:00+09:00'));
        Http::preventStrayRequests();

        $calendar = $this->createStub(CalendarRepositoryInterface::class);
        $calendar->method('getYear')->willReturnCallback(static fn (int $year) => new CalendarYearDTO(
            year: $year,
            setsubunDate: CarbonImmutable::parse("{$year}-02-03", 'Asia/Tokyo'),
            tsukimiDate: $year === 2027 ? null : CarbonImmutable::parse("{$year}-09-25", 'Asia/Tokyo'),
            annualOccurrenceGuaranteed: false,
            unavailableReasons: $year === 2027 ? ['tsukimi' => 'ambiguous_date'] : [],
        ));
        $this->app->instance(CalendarRepositoryInterface::class, $calendar);
    }

    public function test_named_routes_resolve_the_feature_path_and_methods(): void
    {
        $routes = Route::getRoutes();
        $this->assertTrue($routes->hasNamedRoute('mimamori-inari.index'));
        $this->assertTrue($routes->hasNamedRoute('mimamori-inari.generate'));
        $this->assertSame(self::PATH, route('mimamori-inari.index', absolute: false));
        $this->assertSame(self::PATH, route('mimamori-inari.generate', absolute: false));
        $this->assertSame(['GET', 'HEAD'], $routes->getByName('mimamori-inari.index')->methods());
        $this->assertSame(['POST'], $routes->getByName('mimamori-inari.generate')->methods());
    }

    public function test_anonymous_get_returns_only_input_props_and_keeps_the_common_session(): void
    {
        $response = $this->withSession(['shared_marker' => self::SESSION_MARKER])->get(self::PATH);

        $this->assertInputPage($response, '2026-11-30');
        $this->assertGuest();
        $response->assertSessionHas('shared_marker', self::SESSION_MARKER)
            ->assertSessionHas('_previous.url', url(self::PATH))
            ->assertCookie(config('session.cookie'));
        $this->assertNoSavedSubmission($response);
    }

    #[DataProvider('queryRedirectMethods')]
    public function test_query_get_and_head_redirect_before_the_common_session_starts(string $method): void
    {
        $previous = 'https://existing.invalid/projects?stage=example';
        $this->withSession(['shared_marker' => self::SESSION_MARKER, '_previous' => ['url' => $previous]]);

        $response = $this->call($method, 'http://request.invalid'.self::PATH.'?birth_date=2023-06-13&gender=female', server: [
            'HTTP_REFERER' => 'https://referer.invalid/form?birth_date=2023-06-13&gender=female',
        ]);

        $this->assertFixedRedirect($response);
        $response->assertCookieMissing(config('session.cookie'))
            ->assertSessionHas('shared_marker', self::SESSION_MARKER)
            ->assertSessionHas('_previous.url', $previous);
        $this->assertNoSavedSubmission($response, ['2023-06-13', 'female']);
    }

    public static function queryRedirectMethods(): array
    {
        return [
            'GET' => ['GET'],
            'HEAD' => ['HEAD'],
        ];
    }

    public function test_post_rejects_values_supplied_only_in_the_query(): void
    {
        $response = $this->post(
            'http://request.invalid'.self::PATH.'?birth_date=2023-06-13&gender=female',
            [],
            [...self::INERTIA_HEADERS, 'Referer' => 'https://referer.invalid/form?birth_date=2023-06-13&gender=female'],
        );

        $this->assertValidationFailure($response, ['birth_date', 'gender'], ['2023-06-13', 'female']);
    }

    public function test_post_uses_body_values_and_returns_only_the_sanitized_result_packet(): void
    {
        $previous = 'https://existing.invalid/projects?stage=example';
        $response = $this->withSession(['shared_marker' => self::SESSION_MARKER, '_previous' => ['url' => $previous]])
            ->post(self::PATH.'?birth_date=2020-07-26&gender=male', [
                'birth_date' => '2026-11-24',
                'gender' => 'female',
            ], self::INERTIA_HEADERS);

        $props = $this->assertResultPage($response, '2026-11-30');
        $response->assertJsonPath('props.currentAge.years', 0)->assertJsonPath('props.currentAge.months', 0);
        $this->assertContains('hinamatsuri', array_column($props['events'], 'eventKey'));

        $this->assertEqualsCanonicalizing(
            ['id', 'eventKey', 'category', 'baseName', 'displayName', 'date', 'daysUntil', 'isToday', 'occurrence', 'imageKey'],
            array_keys($props['events'][0]),
        );
        $response->assertJsonPath('props.events.0.id', 'oshichiya@2026-11-30')
            ->assertJsonPath('props.events.0.eventKey', 'oshichiya')
            ->assertJsonPath('props.events.0.category', 'celebration')
            ->assertJsonPath('props.events.0.baseName', 'お七夜・命名式')
            ->assertJsonPath('props.events.0.displayName', 'おしちや・めいめいしき')
            ->assertJsonPath('props.events.0.date', '2026-11-30')
            ->assertJsonPath('props.events.0.daysUntil', 0)
            ->assertJsonPath('props.events.0.isToday', true)
            ->assertJsonPath('props.events.0.occurrence', null)
            ->assertJsonPath('props.events.0.imageKey', 'oshichiya');

        $eventsByKey = array_column($props['events'], null, 'eventKey');
        $this->assertArrayHasKey('baby_visit', $eventsByKey);
        $babyVisit = $eventsByKey['baby_visit'];
        $this->assertArrayHasKey('periodStart', $babyVisit);
        $this->assertNull($babyVisit['periodStart']);
        $this->assertSame('2027-03-23', $babyVisit['periodEnd']);
        $response->assertDontSee('2026-11-24');

        $this->assertCount(1, $props['unavailableEvents']);
        $this->assertEqualsCanonicalizing(
            ['eventKey', 'displayName', 'year', 'reason'],
            array_keys($props['unavailableEvents'][0]),
        );
        $response->assertJsonPath('props.unavailableEvents.0.eventKey', 'tsukimi')
            ->assertJsonPath('props.unavailableEvents.0.displayName', 'おつきみ')
            ->assertJsonPath('props.unavailableEvents.0.year', 2027)
            ->assertJsonPath('props.unavailableEvents.0.reason', 'ambiguous_date')
            ->assertSessionHas('shared_marker', self::SESSION_MARKER)
            ->assertSessionHas('_previous.url', $previous)
            ->assertSessionHasNoErrors();
        $this->assertNoSavedSubmission($response, ['2026-11-24', '2020-07-26', 'female']);
    }

    public function test_post_returns_support_card_props_and_fixed_official_links_without_echoing_raw_inputs(): void
    {
        $birthDate = '2026-01-31';
        $gender = 'female';
        $response = $this->post(self::PATH, ['birth_date' => $birthDate, 'gender' => $gender], self::INERTIA_HEADERS);
        $props = $this->assertResultPage($response, '2026-11-30');
        $events = array_column($props['events'], null, 'eventKey');

        $this->assertArrayHasKey('health_insurance', $events);
        $this->assertArrayHasKey('health_check_9_11m', $events);
        $this->assertSame('celebration', $events['first_birthday']['category']);
        $insurance = $events['health_insurance'];
        $this->assertEqualsCanonicalizing(
            ['id', 'eventKey', 'category', 'baseName', 'displayName', 'imageKey', 'dateKind', 'referenceDate',
                'periodStart', 'periodEnd', 'deadlineDate', 'daysUntil', 'status', 'guidance', 'officialUrl'],
            array_keys($insurance),
        );
        $this->assertSame('procedure', $insurance['category']);
        $this->assertSame('guidance_only', $insurance['dateKind']);
        $this->assertSame('needs_confirmation', $insurance['status']);
        $this->assertSame(
            [null, null, null, null, null],
            [$insurance['referenceDate'], $insurance['periodStart'], $insurance['periodEnd'], $insurance['deadlineDate'], $insurance['daysUntil']],
        );
        $this->assertNotSame('', trim($insurance['guidance']));

        $check = $events['health_check_9_11m'];
        $this->assertSame('reference_period', $check['dateKind']);
        $this->assertSame('2026-10-31', $check['periodStart']);
        $this->assertSame('2027-01-30', $check['periodEnd']);
        $this->assertNull($check['deadlineDate']);

        $response->assertDontSee($birthDate)->assertDontSee($gender);
        $this->assertNoSavedSubmission($response, [$birthDate, $gender]);

        $otherBirthDate = '2026-02-01';
        $otherGender = 'male';
        $other = $this->post(
            self::PATH,
            ['birth_date' => $otherBirthDate, 'gender' => $otherGender],
            self::INERTIA_HEADERS,
        );
        $otherEvents = array_column($this->assertResultPage($other, '2026-11-30')['events'], null, 'eventKey');
        foreach ($events as $key => $event) {
            if ($event['category'] === 'celebration') {
                continue;
            }

            $this->assertArrayHasKey($key, $otherEvents);
            $link = $event['officialUrl'];
            $this->assertSame($link, $otherEvents[$key]['officialUrl'], $key);
            $this->assertSame('https', parse_url($link, PHP_URL_SCHEME), $key);
            $this->assertNotEmpty(parse_url($link, PHP_URL_HOST), $key);
        }

        $other->assertDontSee($otherBirthDate)->assertDontSee($otherGender);
        $this->assertNoSavedSubmission($other, [$otherBirthDate, $otherGender]);
    }

    #[DataProvider('invalidSubmissions')]
    public function test_invalid_posts_flash_only_fixed_field_errors(array $body, array $fields, array $syntheticValues): void
    {
        $response = $this->withSession(['shared_marker' => self::SESSION_MARKER])->post(
            self::PATH,
            $body,
            [...self::INERTIA_HEADERS, 'Referer' => 'https://referer.invalid/original?keep=synthetic'],
        );

        $this->assertValidationFailure($response, $fields, $syntheticValues);
        $response->assertSessionHas('shared_marker', self::SESSION_MARKER);
    }

    public static function invalidSubmissions(): array
    {
        return [
            'missing values' => [[], ['birth_date', 'gender'], []],
            'non-padded date' => [
                ['birth_date' => '2026-2-03', 'gender' => 'male'], ['birth_date'], ['2026-2-03'],
            ],
            'nonexistent date' => [
                ['birth_date' => '2026-02-30', 'gender' => 'male'], ['birth_date'], ['2026-02-30'],
            ],
            'future date' => [
                ['birth_date' => '2026-12-01', 'gender' => 'female'], ['birth_date'], ['2026-12-01'],
            ],
            'eighth birthday' => [
                ['birth_date' => '2018-11-30', 'gender' => 'female'], ['birth_date'], ['2018-11-30'],
            ],
            'unapproved gender' => [
                ['birth_date' => '2025-08-19', 'gender' => 'synthetic-invalid-gender'], ['gender'],
                ['2025-08-19', 'synthetic-invalid-gender'],
            ],
        ];
    }

    public function test_validation_error_text_is_fixed_across_different_invalid_values(): void
    {
        $messages = [];
        foreach (['synthetic-invalid-one', 'synthetic-invalid-two'] as $value) {
            $response = $this->post(self::PATH, ['birth_date' => $value, 'gender' => $value], self::INERTIA_HEADERS);
            $messages[] = $this->assertValidationFailure($response, ['birth_date', 'gender'], [$value]);
        }

        $this->assertSame($messages[0], $messages[1]);

        $this->get(self::PATH)->assertOk()->assertInertia(fn (Assert $page) => $page
            ->component('MimamoriInari/Index', false)
            ->where('errors.birth_date', $messages[1]['birth_date'][0])
            ->where('errors.gender', $messages[1]['gender'][0])
            ->missing('birth_date')
            ->missing('gender')
            ->etc());
    }

    #[DataProvider('admittedBirthDates')]
    public function test_birth_date_limits_accept_the_day_of_birth_and_the_day_before_turning_eight(
        string $birthDate,
        int $years,
        int $months,
    ): void {
        $response = $this->post(self::PATH, ['birth_date' => $birthDate, 'gender' => 'female'], self::INERTIA_HEADERS);

        $this->assertResultPage($response, '2026-11-30');
        $response->assertJsonPath('props.currentAge.years', $years)
            ->assertJsonPath('props.currentAge.months', $months);
        $this->assertNoSavedSubmission($response, [$birthDate, 'female']);
    }

    public static function admittedBirthDates(): array
    {
        return [
            'born today' => ['2026-11-30', 0, 0],
            'turns eight tomorrow' => ['2018-12-01', 7, 11],
        ];
    }

    public function test_february_29_birth_reaches_the_age_limit_on_the_last_day_of_a_short_february(): void
    {
        $birthDate = '2092-02-29';
        $this->travelTo(CarbonImmutable::parse('2100-02-27T12:00:00+09:00'));
        $response = $this->post(self::PATH, ['birth_date' => $birthDate, 'gender' => 'female'], self::INERTIA_HEADERS);
        $this->assertResultPage($response, '2100-02-27');
        $response->assertJsonPath('props.currentAge.years', 7)->assertJsonPath('props.currentAge.months', 11);

        $this->travelTo(CarbonImmutable::parse('2100-02-28T12:00:00+09:00'));
        $response = $this->post(self::PATH, ['birth_date' => $birthDate, 'gender' => 'female'], self::INERTIA_HEADERS);
        $this->assertValidationFailure($response, ['birth_date'], [$birthDate]);
    }

    public function test_birth_date_becomes_eligible_at_jst_midnight(): void
    {
        $birthDate = '2026-11-30';
        $this->travelTo(CarbonImmutable::parse('2026-11-29T14:59:59Z'));
        $this->assertInputPage($this->get(self::PATH), '2026-11-29');
        $response = $this->post(self::PATH, ['birth_date' => $birthDate, 'gender' => 'female'], self::INERTIA_HEADERS);
        $this->assertValidationFailure($response, ['birth_date'], [$birthDate]);

        $this->travelTo(CarbonImmutable::parse('2026-11-29T15:00:00Z'));
        $response = $this->post(self::PATH, ['birth_date' => $birthDate, 'gender' => 'female'], self::INERTIA_HEADERS);
        $this->assertResultPage($response, $birthDate);
        $response->assertJsonPath('props.currentAge.years', 0)->assertJsonPath('props.currentAge.months', 0);
        $this->assertNoSavedSubmission($response, [$birthDate, 'female']);
    }

    #[DataProvider('rejectedCsrfTokens')]
    public function test_real_csrf_rejects_missing_mismatched_and_query_only_tokens(string $query, array $bodyToken): void
    {
        $this->useRealCsrfValidation();

        $response = $this->withSession(['_token' => self::CSRF_TOKEN])->post(
            self::PATH.$query,
            ['birth_date' => '2025-08-19', 'gender' => 'female', ...$bodyToken],
            self::INERTIA_HEADERS,
        );

        $response->assertStatus(419);
        $this->assertPrivacyHeaders($response);
        $this->assertNoSavedSubmission($response, ['2025-08-19', 'female']);
    }

    public static function rejectedCsrfTokens(): array
    {
        return [
            'missing token' => ['', []],
            'mismatched body token' => ['', ['_token' => 'synthetic-other-token']],
            'matching token only in query' => ['?_token='.self::CSRF_TOKEN, []],
        ];
    }

    public function test_real_csrf_accepts_the_matching_body_token(): void
    {
        $this->useRealCsrfValidation();

        $response = $this->withSession(['_token' => self::CSRF_TOKEN])->post(
            self::PATH.'?_token=synthetic-other-token',
            ['birth_date' => '2025-08-19', 'gender' => 'female', '_token' => self::CSRF_TOKEN],
            self::INERTIA_HEADERS,
        );

        $this->assertResultPage($response, '2026-11-30');
        $this->assertNoSavedSubmission($response, ['2025-08-19', 'female']);
    }

    public function test_json_post_uses_the_body_values_and_matching_csrf_token(): void
    {
        $this->useRealCsrfValidation();

        $response = $this->withSession(['_token' => self::CSRF_TOKEN])->postJson(
            self::PATH.'?birth_date=2020-07-26&gender=male&_token=synthetic-other-token',
            ['birth_date' => '2024-03-18', 'gender' => 'female', '_token' => self::CSRF_TOKEN],
            self::INERTIA_HEADERS,
        );

        $props = $this->assertResultPage($response, '2026-11-30');
        $response->assertJsonPath('props.currentAge.years', 2)
            ->assertJsonPath('props.currentAge.months', 8);
        $this->assertContains('hinamatsuri', array_column($props['events'], 'eventKey'));
        $this->assertNoSavedSubmission($response, ['2024-03-18', '2020-07-26', 'female', 'synthetic-other-token']);
    }

    public function test_get_after_result_returns_the_input_page_without_restoring_the_submission(): void
    {
        $result = $this->withSession(['shared_marker' => self::SESSION_MARKER])
            ->post(self::PATH, ['birth_date' => '2025-08-19', 'gender' => 'female'], self::INERTIA_HEADERS);
        $this->assertResultPage($result, '2026-11-30');
        $this->assertNoSavedSubmission($result, ['2025-08-19', 'female']);

        $sessionCookie = config('session.cookie');
        $result->assertCookie($sessionCookie);
        $response = $this->withCookie($sessionCookie, $result->getCookie($sessionCookie)->getValue())->get(self::PATH);

        $this->assertInputPage($response, '2026-11-30');
        $response->assertSessionHas('shared_marker', self::SESSION_MARKER);
        $this->assertNoSavedSubmission($response, ['2025-08-19', 'female']);
    }

    public function test_http_exception_keeps_failure_status_and_omits_the_submission_from_response_and_log(): void
    {
        config(['app.debug' => false]);

        $logs = new TestHandler;
        $logs->setFormatter(new LineFormatter(null, 'Y-m-d H:i:s', true, true, true));
        $this->app->instance(LoggerInterface::class, new Logger('mimamori-inari-test', [$logs]));

        $calendar = $this->createStub(CalendarRepositoryInterface::class);
        $calendar->method('getYear')->willReturnCallback(static function (int $year): CalendarYearDTO {
            throw new RuntimeException('synthetic calendar failure');
        });
        $this->app->instance(CalendarRepositoryInterface::class, $calendar);

        $birthDate = '2025-08-19';
        $gender = 'female';
        $response = $this->post(self::PATH, ['birth_date' => $birthDate, 'gender' => $gender], self::INERTIA_HEADERS);

        $response->assertStatus(500)
            ->assertDontSee($birthDate)
            ->assertDontSee($gender)
            ->assertDontSee('synthetic calendar failure');
        $this->assertPrivacyHeaders($response);
        $this->assertNoSavedSubmission($response, [$birthDate, $gender]);

        $records = $logs->getRecords();
        $this->assertCount(1, $records);
        $record = $records[0];
        $this->assertSame(Level::Error, $record->level);
        $this->assertTrue($record->message === 'synthetic calendar failure', 'Unexpected reported exception message.');

        $line = $record->formatted;
        $this->assertIsString($line);
        $this->assertTrue(str_contains($line, '[stacktrace]'), 'The formatted log did not include an exception stack trace.');
        $this->assertTrue(str_contains($line, 'MilestoneService->generate('), 'The exception trace did not include the milestone service.');
        $this->assertTrue(str_contains($line, 'GenerateMilestonesAction->__invoke('), 'The exception trace did not include the HTTP query action.');
        $this->assertFalse(
            str_contains($line, $birthDate) || str_contains($line, $gender),
            'The formatted exception log contains private submission values.',
        );
    }

    public function test_unrelated_get_retains_its_query_url_and_common_session(): void
    {
        $url = '/projects?stage=synthetic-list';
        $response = $this->withSession(['shared_marker' => self::SESSION_MARKER])->get($url);

        $response->assertOk()->assertInertia(fn (Assert $page) => $page
            ->component('Projects/Select', false)
            ->url($url)
            ->etc());
        $response->assertSessionHas('_previous.url', url($url))
            ->assertSessionHas('shared_marker', self::SESSION_MARKER)
            ->assertCookie(config('session.cookie'));
    }

    private function useRealCsrfValidation(): void
    {
        $this->app->bind(ValidateCsrfToken::class, static fn ($app) => new class($app, $app['encrypter']) extends ValidateCsrfToken
        {
            protected function runningUnitTests()
            {
                return false;
            }
        });
    }

    private function assertInputPage(TestResponse $response, string $asOfDate): void
    {
        $response->assertOk()->assertInertia(fn (Assert $page) => $page
            ->component('MimamoriInari/Index', false)
            ->url(self::PATH)
            ->has('errors')
            ->where('asOfDate', $asOfDate)
            ->where('maxAgeYears', 8));
        $this->assertPrivacyHeaders($response);
    }

    private function assertResultPage(TestResponse $response, string $asOfDate): array
    {
        $response->assertOk()
            ->assertHeader('X-Inertia', 'true')
            ->assertJsonPath('component', 'MimamoriInari/Result')
            ->assertJsonPath('url', self::PATH)
            ->assertJsonPath('props.asOfDate', $asOfDate);

        $props = $response->json('props');
        $this->assertEqualsCanonicalizing(
            ['errors', 'asOfDate', 'currentAge', 'events', 'unavailableEvents', 'pageTransition'],
            array_keys($props),
        );
        $this->assertNull($props['pageTransition']);
        $this->assertEqualsCanonicalizing(['years', 'months'], array_keys($props['currentAge']));
        $this->assertIsInt($props['currentAge']['years']);
        $this->assertIsInt($props['currentAge']['months']);
        $this->assertIsArray($props['events']);
        $this->assertIsArray($props['unavailableEvents']);
        $this->assertPrivacyHeaders($response);

        return $props;
    }

    private function assertPrivacyHeaders(TestResponse $response): void
    {
        $this->assertTrue($response->headers->hasCacheControlDirective('private'));
        $this->assertTrue($response->headers->hasCacheControlDirective('no-store'));
        $response->assertHeader('Referrer-Policy', 'no-referrer');
    }

    private function assertFixedRedirect(TestResponse $response): void
    {
        $response->assertStatus(303)->assertHeader('Location', self::PATH);
        $this->assertPrivacyHeaders($response);
    }

    private function assertValidationFailure(TestResponse $response, array $fields, array $syntheticValues): array
    {
        $this->assertFixedRedirect($response);
        $errors = $this->app['session']->get('errors');
        $this->assertInstanceOf(ViewErrorBag::class, $errors);
        $messages = $errors->getBag('default')->getMessages();
        $this->assertEqualsCanonicalizing($fields, array_keys($messages));
        foreach ($messages as $fieldMessages) {
            $this->assertNotEmpty($fieldMessages);
            foreach ($fieldMessages as $message) {
                $this->assertIsString($message);
                $this->assertNotSame('', trim($message));
            }
        }
        $this->assertNoSavedSubmission($response, $syntheticValues);

        return $messages;
    }

    private function assertNoSavedSubmission(TestResponse $response, array $syntheticValues = []): void
    {
        foreach (['_old_input', 'birth_date', 'gender', 'currentAge', 'events', 'unavailableEvents'] as $key) {
            $response->assertSessionMissing($key);
        }
        $session = serialize($this->app['session']->all());
        foreach ($syntheticValues as $value) {
            $this->assertStringNotContainsString($value, $session);
        }
    }
}
