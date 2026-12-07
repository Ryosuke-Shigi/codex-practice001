<?php

namespace App\Responders\MimamoriInari;

use App\DTO\MimamoriInari\MilestoneDTO;
use App\DTO\MimamoriInari\MilestoneResultDTO;
use App\DTO\MimamoriInari\SupportMilestoneDTO;
use App\DTO\MimamoriInari\UnavailableEventDTO;
use App\Enums\MimamoriInari\SupportEventType;
use Carbon\CarbonImmutable;
use Illuminate\Config\Repository;
use Inertia\Response;
use Inertia\ResponseFactory;

/** 計算で導出したデータを、見守り稲荷のInertia propsに変換します。 */
final readonly class MimamoriInariResponder
{
    public function __construct(
        private ResponseFactory $inertia,
        private Repository $config,
    ) {}

    public function input(CarbonImmutable $asOfDate, int $maxAgeYears): Response
    {
        return $this->featureInertia()->render('MimamoriInari/Index', [
            'asOfDate' => $asOfDate->toDateString(),
            'maxAgeYears' => $maxAgeYears,
        ]);
    }

    public function result(MilestoneResultDTO $result): Response
    {
        return $this->featureInertia()->render('MimamoriInari/Result', [
            'asOfDate' => $result->asOfDate->toDateString(),
            'currentAge' => [
                'years' => $result->currentAge->years,
                'months' => $result->currentAge->months,
            ],
            'events' => array_map($this->card(...), $result->events->items),
            'unavailableEvents' => array_map(fn (UnavailableEventDTO $event): array => [
                'eventKey' => $event->eventKey->value,
                'displayName' => $this->config->string("mimamori_inari.events.{$event->eventKey->value}.display_name"),
                'year' => $event->year,
                'reason' => $event->reason,
            ], $result->unavailableEvents),
        ]);
    }

    /** @return array<string, bool|int|string|null> */
    private function card(MilestoneDTO|SupportMilestoneDTO $event): array
    {
        $card = [
            'id' => $event->id,
            'eventKey' => $event->eventKey->value,
            'category' => $event->category->value,
            'baseName' => $event->baseName,
            'displayName' => $event->displayName,
        ];

        if ($event instanceof MilestoneDTO) {
            return $card + [
                'date' => $event->date->toDateString(),
                'daysUntil' => $event->daysUntil,
                'isToday' => $event->isToday,
                'occurrence' => $event->occurrence,
                'imageKey' => $event->imageKey,
            ];
        }

        return $card + [
            'imageKey' => $event->imageKey->value,
            'dateKind' => $event->dateKind->value,
            'referenceDate' => $event->referenceDate?->toDateString(),
            // 赤ちゃん訪問は、開始日に当たる入力生年月日を再掲せずに目安を案内します。
            'periodStart' => $event->eventKey === SupportEventType::BabyVisit ? null : $event->periodStart?->toDateString(),
            'periodEnd' => $event->periodEnd?->toDateString(),
            'deadlineDate' => $event->deadlineDate?->toDateString(),
            'daysUntil' => $event->daysUntil,
            'status' => $event->status->value,
            'guidance' => $event->guidance,
            'officialUrl' => $event->officialUrl,
        ];
    }

    private function featureInertia(): ResponseFactory
    {
        $inertia = clone $this->inertia;
        $inertia->resolveUrlUsing(static fn (): string => '/mimamori-inari');

        return $inertia;
    }
}
