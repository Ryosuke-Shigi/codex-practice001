<?php

namespace App\Http\Requests\MimamoriInari;

use App\DTO\MimamoriInari\MilestoneInputDTO;
use App\Enums\MimamoriInari\Gender;
use Carbon\CarbonImmutable;
use Illuminate\Config\Repository;
use Illuminate\Contracts\Validation\Validator;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Http\Exceptions\HttpResponseException;
use Illuminate\Http\RedirectResponse;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator as LaravelValidator;

/** POST本文の生年月日・性別を検証し、計算で共用するJSTの日付を確定します。 */
final class GenerateMilestonesRequest extends FormRequest
{
    private const TIMEZONE = 'Asia/Tokyo';

    private const FIELD_ERRORS = [
        'birth_date' => '対象年齢の生年月日を入力してください。',
        'gender' => '性別を選択してください。',
    ];

    private CarbonImmutable $asOfDate;

    private CarbonImmutable $birthDate;

    protected function prepareForValidation(): void
    {
        $this->asOfDate = CarbonImmutable::today(self::TIMEZONE);
    }

    /** @return array<string, mixed> */
    public function validationData(): array
    {
        $body = $this->isJson() ? $this->json()->all() : $this->request->all();

        return array_intersect_key($body, self::FIELD_ERRORS);
    }

    /** @return array<string, array<int, mixed>> */
    public function rules(): array
    {
        return [
            'birth_date' => ['bail', 'required', 'string', 'date_format:Y-m-d'],
            'gender' => ['bail', 'required', 'string', Rule::enum(Gender::class)],
        ];
    }

    /** @return list<\Closure(LaravelValidator): void> */
    public function after(Repository $config): array
    {
        $maxAgeYears = $config->integer('mimamori_inari.max_age_years');

        return [function (LaravelValidator $validator) use ($maxAgeYears): void {
            if ($validator->errors()->has('birth_date')) {
                return;
            }

            [$year, $month, $day] = explode('-', $validator->getData()['birth_date']);
            $birthDate = CarbonImmutable::createMidnightDate((int) $year, (int) $month, (int) $day, self::TIMEZONE);

            if ($birthDate > $this->asOfDate || $birthDate->addYearsNoOverflow($maxAgeYears) <= $this->asOfDate) {
                $validator->errors()->add('birth_date', self::FIELD_ERRORS['birth_date']);

                return;
            }

            $this->birthDate = $birthDate;
        }];
    }

    public function toInputDTO(): MilestoneInputDTO
    {
        return new MilestoneInputDTO(
            birthDate: $this->birthDate,
            gender: Gender::from($this->validated('gender')),
            asOfDate: $this->asOfDate,
        );
    }

    protected function failedValidation(Validator $validator): never
    {
        $errors = array_intersect_key(self::FIELD_ERRORS, $validator->errors()->getMessages());

        $response = new RedirectResponse('/mimamori-inari', 303);
        $response->setSession($this->session());
        $response->withErrors($errors);

        throw new HttpResponseException($response);
    }
}
