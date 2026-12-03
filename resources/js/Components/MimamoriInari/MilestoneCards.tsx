import { useEffect, useRef, useState, type RefObject } from 'react';
import type { MimamoriInariEvent, MimamoriInariUnavailableEvent } from '../../Pages/MimamoriInari/types';
import EventArtwork from './EventArtwork';
import { compactLayoutQuery, useInariDecoration } from './InariHeader';

function EventCard({ event }: { event: MimamoriInariEvent }) {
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

function scrollToCard(list: HTMLOListElement, index: number) {
    const item = list.children[index];
    if (!(item instanceof HTMLElement)) {
        return;
    }
    const left = list.scrollLeft + item.getBoundingClientRect().left - list.getBoundingClientRect().left;
    if (typeof list.scrollTo === 'function') {
        list.scrollTo({ left, behavior: 'instant' });
    } else {
        list.scrollLeft = left;
    }
}

function useCarousel(
    listRef: RefObject<HTMLOListElement | null>,
    regionRef: RefObject<HTMLElement | null>,
    length: number,
    playPageTurn: () => void,
) {
    const activeRef = useRef(0);
    const restoring = useRef(false);
    const [activeIndex, setActiveIndex] = useState(0);

    function setActive(index: number, horizontalChange: boolean) {
        if (index === activeRef.current) {
            return;
        }
        activeRef.current = index;
        setActiveIndex(index);
        if (horizontalChange) {
            playPageTurn();
        }
    }

    function move(direction: -1 | 1) {
        const list = listRef.current;
        const next = activeRef.current + direction;
        if (!list || next < 0 || next >= length) {
            return;
        }
        setActive(next, true);
        scrollToCard(list, next);
    }

    function onScroll() {
        const list = listRef.current;
        if (!list || restoring.current) {
            return;
        }
        const horizontal = window.matchMedia?.(compactLayoutQuery).matches ?? false;
        const target = horizontal ? list.getBoundingClientRect().left : regionRef.current?.getBoundingClientRect().top;
        if (target === undefined) {
            return;
        }
        let nearest = activeRef.current;
        let minDistance = Number.POSITIVE_INFINITY;
        for (const [index, item] of Array.from(list.children).entries()) {
            const rect = item.getBoundingClientRect();
            const distance = horizontal ? Math.abs(rect.left - target) : Math.max(rect.top - target, target - rect.bottom, 0);
            if (distance < minDistance) {
                nearest = index;
                minDistance = distance;
            }
        }
        setActive(nearest, horizontal);
    }

    useEffect(() => {
        if (typeof window.matchMedia !== 'function') {
            return;
        }
        const compact = window.matchMedia(compactLayoutQuery);
        let frame = 0;
        function restoreActive() {
            restoring.current = true;
            window.cancelAnimationFrame(frame);
            frame = window.requestAnimationFrame(() => {
                const list = listRef.current;
                if (list) {
                    if (compact.matches) {
                        scrollToCard(list, activeRef.current);
                    } else {
                        list.children[activeRef.current]?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
                    }
                }
                frame = window.requestAnimationFrame(() => { restoring.current = false; });
            });
        }
        compact.addEventListener('change', restoreActive);
        return () => {
            compact.removeEventListener('change', restoreActive);
            window.cancelAnimationFrame(frame);
        };
    }, [listRef]);

    return { activeIndex, move, onScroll };
}

export default function MilestoneCards({ events, unavailableEvents }: {
    events: readonly MimamoriInariEvent[];
    unavailableEvents: readonly MimamoriInariUnavailableEvent[];
}) {
    const listRef = useRef<HTMLOListElement>(null);
    const regionRef = useRef<HTMLElement>(null);
    const listContainerRef = useRef<HTMLDivElement>(null);
    const { decorationId, playDecoration, finishDecoration } = useInariDecoration(listContainerRef, 'card');
    const { activeIndex, move, onScroll } = useCarousel(listRef, regionRef, events.length, playDecoration);

    return (
        <section ref={regionRef} className="inari-card-region" aria-label="記念日の一覧" onScroll={onScroll}>
            {events.length > 1 && (
                <div className="inari-carousel-controls">
                    <button type="button" className="inari-secondary" onClick={() => move(-1)} disabled={activeIndex === 0}>前へ</button>
                    <button type="button" className="inari-secondary" onClick={() => move(1)} disabled={activeIndex >= events.length - 1}>次へ</button>
                </div>
            )}
            <div ref={listContainerRef} className="inari-card-list-container">
                {events.length > 0 ? (
                    <ol className="inari-card-list" ref={listRef} onScroll={onScroll}>
                        {events.map((event) => <li key={event.id}><EventCard event={event} /></li>)}
                    </ol>
                ) : (
                    <p className="inari-empty">表示できる記念日はありません。</p>
                )}
                {events.length > 1 && decorationId !== undefined && (
                    <span className="inari-card-page-turn" key={decorationId} aria-hidden="true" onAnimationEnd={finishDecoration} />
                )}
            </div>
            {unavailableEvents.length > 0 && (
                <aside className="inari-unavailable" aria-labelledby="inari-unavailable-heading">
                    <h3 id="inari-unavailable-heading">日付を確認できなかった記念日</h3>
                    <ul>
                        {unavailableEvents.map((event) => (
                            <li key={event.eventKey + ':' + event.year}>{event.year}年 {event.displayName}</li>
                        ))}
                    </ul>
                </aside>
            )}
        </section>
    );
}
