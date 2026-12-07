import type { MimamoriInariEvent } from '../../Pages/MimamoriInari/types';
import EventArtwork from './EventArtwork';

export default function CelebrationCard({ event }: { readonly event: MimamoriInariEvent }) {
    const [year, month, day] = event.date.split('-');

    return (
        <article className="inari-card">
            <EventArtwork imageKey={event.imageKey} />
            <div className="inari-card-copy">
                <h3>{event.displayName}</h3>
                <p className="inari-occurrence">
                    <time dateTime={event.date}>{year}年{Number(month)}月{Number(day)}日</time>
                    <span className="inari-countdown">{event.isToday ? '今日' : 'あと' + event.daysUntil + '日'}</span>
                </p>
            </div>
        </article>
    );
}
