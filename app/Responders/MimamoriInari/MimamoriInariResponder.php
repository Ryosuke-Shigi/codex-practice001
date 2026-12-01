<?php

namespace App\Responders\MimamoriInari;

use App\DTO\MimamoriInari\MilestoneDTO;
use App\DTO\MimamoriInari\MilestoneResultDTO;
use App\DTO\MimamoriInari\UnavailableEventDTO;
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
            'events' => array_map(static fn (MilestoneDTO $event): array => [
                'id' => $event->id,
                'eventKey' => $event->eventKey->value,
                'baseName' => $event->baseName,
                'displayName' => $event->displayName,
                'date' => $event->date->toDateString(),
                'daysUntil' => $event->daysUntil,
                'isToday' => $event->isToday,
                'occurrence' => $event->occurrence,
                'imageKey' => $event->imageKey,
            ], $result->events->items),
            'unavailableEvents' => array_map(fn (UnavailableEventDTO $event): array => [
                'eventKey' => $event->eventKey->value,
                'displayName' => $this->config->string("mimamori_inari.events.{$event->eventKey->value}.display_name"),
                'year' => $event->year,
                'reason' => $event->reason,
            ], $result->unavailableEvents),
        ]);
    }

    private function featureInertia(): ResponseFactory
    {
        $inertia = clone $this->inertia;
        $inertia->resolveUrlUsing(static fn (): string => '/mimamori-inari');

        return $inertia;
    }
}
