<?php

namespace App\Services\MimamoriInari;

use App\DTO\MimamoriInari\MilestoneInputDTO;
use App\DTO\MimamoriInari\SupportMilestoneDTO;
use App\Enums\MimamoriInari\ArtworkKey;
use App\Enums\MimamoriInari\CardCategory;
use App\Enums\MimamoriInari\SupportDateKind;
use App\Enums\MimamoriInari\SupportEventType;
use App\Enums\MimamoriInari\SupportStatus;
use Carbon\CarbonImmutable;
use LogicException;

/** 子育て支援カードの目安と掲載対象期を計算します。 */
final class SupportScheduleCalculator
{
    /**
     * @param  array{name: string, display_name: string, image_key: string}  $definition
     * @param  array{
     *     date_kind: string,
     *     reference?: array<string, int>,
     *     period?: array{array<string, int>, array<string, int>},
     *     listing_period?: array{array<string, int>, array<string, int>},
     *     additional_listing_period?: array{array<string, int>, array<string, int>},
     *     guidance: string,
     *     confirmation_guidance?: string,
     *     official_url: string
     * }  $rule
     */
    public function calculate(
        SupportEventType $event,
        CardCategory $category,
        array $definition,
        array $rule,
        MilestoneInputDTO $input,
        CarbonImmutable $windowEnd,
    ): ?SupportMilestoneDTO {
        $birthDate = $input->birthDate;
        $today = $input->asOfDate;
        $dateKind = SupportDateKind::from($rule['date_kind']);
        $referenceDate = isset($rule['reference']) ? $this->date($birthDate, $rule['reference']) : null;
        [$periodStart, $periodEnd] = $this->period($birthDate, $rule['period'] ?? null);
        [$listingStart, $listingEnd] = $this->period($birthDate, $rule['listing_period'] ?? null);
        [$additionalStart, $additionalEnd] = $this->period($birthDate, $rule['additional_listing_period'] ?? null);

        $sortDate = $this->visibleStart(
            $listingStart ?? $periodStart ?? $referenceDate ?? $birthDate,
            $listingEnd ?? $periodEnd,
            $today,
            $windowEnd,
        );

        if ($additionalStart !== null) {
            $additionalSortDate = $this->visibleStart($additionalStart, $additionalEnd, $today, $windowEnd);
            if ($additionalSortDate !== null) {
                $sortDate = $sortDate === null ? $additionalSortDate : min($sortDate, $additionalSortDate);
            }
        }

        if ($sortDate === null) {
            return null;
        }

        $status = match ($dateKind) {
            SupportDateKind::ReferenceDate => $referenceDate >= $today
                ? SupportStatus::Upcoming
                : SupportStatus::NeedsConfirmation,
            SupportDateKind::ReferencePeriod => match (true) {
                $periodStart <= $today && $today < $periodEnd => SupportStatus::InPeriod,
                $additionalStart !== null && $additionalStart <= $today && $today < $additionalEnd => SupportStatus::NeedsConfirmation,
                $today < $periodStart => SupportStatus::Upcoming,
                default => SupportStatus::NeedsConfirmation,
            },
            SupportDateKind::GuidanceOnly => SupportStatus::NeedsConfirmation,
            SupportDateKind::Deadline => throw new LogicException('Individual support deadlines are not configured.'),
        };
        $countdownDate = $referenceDate ?? $periodStart;

        return new SupportMilestoneDTO(
            id: $event->value,
            eventKey: $event,
            category: $category,
            baseName: $definition['name'],
            displayName: $definition['display_name'],
            imageKey: ArtworkKey::from($definition['image_key']),
            dateKind: $dateKind,
            referenceDate: $referenceDate,
            periodStart: $periodStart,
            periodEnd: $periodEnd?->subDay(),
            deadlineDate: null,
            daysUntil: $status === SupportStatus::Upcoming && $countdownDate !== null
                ? (int) $today->diffInDays($countdownDate)
                : null,
            status: $status,
            guidance: $status === SupportStatus::NeedsConfirmation
                ? ($rule['confirmation_guidance'] ?? $rule['guidance'])
                : $rule['guidance'],
            officialUrl: $rule['official_url'],
            sortDate: $sortDate,
        );
    }

    /**
     * @param  array{array<string, int>, array<string, int>}|null  $offsets
     * @return array{?CarbonImmutable, ?CarbonImmutable}
     */
    private function period(CarbonImmutable $birthDate, ?array $offsets): array
    {
        if ($offsets === null) {
            return [null, null];
        }

        return [$this->date($birthDate, $offsets[0]), $this->date($birthDate, $offsets[1])];
    }

    /** @param  array<string, int>  $offset */
    private function date(CarbonImmutable $birthDate, array $offset): CarbonImmutable
    {
        return match (array_key_first($offset)) {
            'days' => $birthDate->addDays($offset['days']),
            'months' => $birthDate->addMonthsNoOverflow($offset['months']),
            'school_years' => $this->schoolStart($birthDate)->addYears($offset['school_years']),
            default => throw new LogicException('Invalid support schedule offset.'),
        };
    }

    private function schoolStart(CarbonImmutable $birthDate): CarbonImmutable
    {
        // 4月1日生まれと4月2日以降では通常の就学年度が異なります。
        $year = $birthDate->year + ($birthDate > $birthDate->setDate($birthDate->year, 4, 1) ? 7 : 6);

        return $birthDate->setDate($year, 4, 1);
    }

    private function visibleStart(
        CarbonImmutable $start,
        ?CarbonImmutable $end,
        CarbonImmutable $today,
        CarbonImmutable $windowEnd,
    ): ?CarbonImmutable {
        if ($start >= $windowEnd || ($end !== null && $end <= $today)) {
            return null;
        }

        return max($start, $today);
    }
}
