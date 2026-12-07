import type { MimamoriInariSupportEvent } from '../../Pages/MimamoriInari/types';
import { categoryLabels } from './CategoryFilter';
import EventArtwork from './EventArtwork';

function SupportDate({ date, omitYear = false }: { readonly date: string; readonly omitYear?: boolean }) {
    const [year, month, day] = date.split('-');
    return <time dateTime={date}>{!omitYear && year + '年'}{Number(month)}月{Number(day)}日</time>;
}

function supportDate(event: MimamoriInariSupportEvent) {
    switch (event.dateKind) {
        case 'reference_date':
            return event.referenceDate && <><SupportDate date={event.referenceDate} />頃</>;
        case 'reference_period': {
            const { periodStart, periodEnd } = event;
            if (periodStart && periodEnd) {
                const sameYear = periodStart.slice(0, 4) === periodEnd.slice(0, 4);
                return <><SupportDate date={periodStart} />〜<SupportDate date={periodEnd} omitYear={sameYear} />頃</>;
            }
            if (periodStart) {
                return <><SupportDate date={periodStart} />頃から</>;
            }
            return periodEnd && <><SupportDate date={periodEnd} />頃まで</>;
        }
        case 'deadline':
            return event.deadlineDate && <><SupportDate date={event.deadlineDate} />：期限</>;
        case 'guidance_only':
            return null;
    }
}

function supportTiming(event: MimamoriInariSupportEvent) {
    const { daysUntil, status } = event;
    switch (event.dateKind) {
        case 'reference_date':
            if (!event.referenceDate || status !== 'upcoming' || daysUntil === null) {
                return null;
            }
            if (daysUntil === 0) {
                return '本日が目安です';
            }
            return daysUntil > 0 ? '目安まであと' + daysUntil + '日' : null;
        case 'reference_period':
            if (status === 'in_period') {
                return '対象期間です';
            }
            return event.periodStart && status === 'upcoming' && daysUntil !== null && daysUntil > 0
                ? '開始まであと' + daysUntil + '日'
                : null;
        case 'deadline':
            if (!event.deadlineDate || daysUntil === null) {
                return null;
            }
            if (daysUntil === 0) {
                return '本日が期限です';
            }
            return status === 'upcoming' && daysUntil > 0 ? '期限まであと' + daysUntil + '日' : null;
        case 'guidance_only':
            return null;
    }
}

export default function SupportCard({ event }: { readonly event: MimamoriInariSupportEvent }) {
    const date = supportDate(event);
    const timing = supportTiming(event);

    return (
        <article className="inari-card inari-support-card" data-category={event.category}>
            <div className="inari-card-copy">
                <p className="inari-support-category">{categoryLabels[event.category]}</p>
                <h3>{event.displayName}</h3>
                {(date || timing) && (
                    <p className="inari-occurrence">
                        {date && <span>{date}</span>}
                        {timing && <span className="inari-countdown">{timing}</span>}
                    </p>
                )}
                <p className="inari-support-guidance">{event.guidance}</p>
                <a
                    className="inari-support-link"
                    href={event.officialUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                >
                    公式情報を確認
                </a>
            </div>
            <EventArtwork imageKey={event.imageKey} />
        </article>
    );
}
