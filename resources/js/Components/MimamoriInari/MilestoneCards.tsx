import { useLayoutEffect, useMemo, useRef, useState, type RefObject, type UIEvent } from 'react';
import type { MimamoriInariCard, MimamoriInariUnavailableEvent } from '../../Pages/MimamoriInari/types';
import CardResponder from './CardResponder';
import CategoryFilter, { type CategorySelection } from './CategoryFilter';
import { compactLayoutQuery, useInariDecoration } from './InariHeader';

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

function cardIndex(events: readonly MimamoriInariCard[], activeId: string | undefined) {
    return Math.max(0, events.findIndex(({ id }) => id === activeId));
}

function useCarousel(
    listRef: RefObject<HTMLOListElement | null>,
    regionRef: RefObject<HTMLElement | null>,
    events: readonly MimamoriInariCard[],
    playPageTurn: () => void,
) {
    const activeRef = useRef(events[0]?.id);
    const previousEvents = useRef(events);
    const restoring = useRef(false);
    const [activeId, setActiveId] = useState(events[0]?.id);
    const activeIndex = cardIndex(events, activeId);

    const setActive = (index: number, horizontalChange: boolean) => {
        const id = events[index]?.id;
        if (id === activeRef.current) {
            return;
        }
        activeRef.current = id;
        setActiveId(id);
        if (horizontalChange) {
            playPageTurn();
        }
    };

    const move = (direction: -1 | 1) => {
        const list = listRef.current;
        const next = cardIndex(events, activeRef.current) + direction;
        if (!list || next < 0 || next >= events.length) {
            return;
        }
        setActive(next, true);
        scrollToCard(list, next);
    };

    const onScroll = (event: UIEvent<HTMLElement>) => {
        const list = listRef.current;
        const region = regionRef.current;
        if (!list || !region || restoring.current) {
            return;
        }
        const horizontal = window.matchMedia?.(compactLayoutQuery).matches ?? false;
        if (horizontal !== (event.currentTarget === list)) {
            return;
        }
        const target = horizontal ? list.getBoundingClientRect().left : region.getBoundingClientRect().top;
        let nearest = activeIndex;
        let minDistance = Number.POSITIVE_INFINITY;
        for (const [index, item] of Array.from(list.children).entries()) {
            const rect = item.getBoundingClientRect();
            const distance = horizontal ? Math.abs(rect.left - target) : Math.max(rect.top - target, target - rect.bottom, 0);
            if (distance < minDistance || (distance === minDistance && index === activeIndex)) {
                nearest = index;
                minDistance = distance;
            }
        }
        setActive(nearest, horizontal);
    };

    useLayoutEffect(() => {
        const compact = window.matchMedia?.(compactLayoutQuery);
        let frame = 0;
        const finishRestore = () => { restoring.current = false; };

        const restorePosition = () => {
            const index = cardIndex(events, activeRef.current);
            const id = events[index]?.id;
            activeRef.current = id;
            setActiveId(id);

            const list = listRef.current;
            const region = regionRef.current;
            if (!list || !region) {
                if (region) {
                    region.scrollTop = 0;
                }
                return;
            }
            if (compact?.matches) {
                region.scrollTop = 0;
                scrollToCard(list, index);
            } else {
                const item = list.children[index];
                region.scrollTop = index === 0 || !item
                    ? 0
                    : region.scrollTop + item.getBoundingClientRect().top - region.getBoundingClientRect().top;
            }
        };

        const restoreLayout = () => {
            restoring.current = true;
            window.cancelAnimationFrame(frame);
            frame = window.requestAnimationFrame(() => {
                restorePosition();
                frame = window.requestAnimationFrame(finishRestore);
            });
        };

        if (previousEvents.current !== events) {
            previousEvents.current = events;
            restoring.current = true;
            restorePosition();
            frame = window.requestAnimationFrame(finishRestore);
        }
        compact?.addEventListener('change', restoreLayout);
        return () => {
            compact?.removeEventListener('change', restoreLayout);
            window.cancelAnimationFrame(frame);
            restoring.current = false;
        };
    }, [events, listRef, regionRef]);

    return { activeIndex, move, onScroll };
}

export default function MilestoneCards({ events, unavailableEvents }: {
    readonly events: readonly MimamoriInariCard[];
    readonly unavailableEvents: readonly MimamoriInariUnavailableEvent[];
}) {
    const [selected, setSelected] = useState<CategorySelection>('all');
    const cards = useMemo(() => (
        selected === 'all' ? events : events.filter(({ category }) => category === selected)
    ), [events, selected]);
    const listRef = useRef<HTMLOListElement>(null);
    const regionRef = useRef<HTMLElement>(null);
    const listContainerRef = useRef<HTMLDivElement>(null);
    const { decorationId, playDecoration, finishDecoration } = useInariDecoration(listContainerRef, 'card');
    const { activeIndex, move, onScroll } = useCarousel(listRef, regionRef, cards, playDecoration);

    const selectCategory = (category: CategorySelection) => {
        if (category !== selected) {
            finishDecoration();
            setSelected(category);
        }
    };

    return (
        <>
            <CategoryFilter selected={selected} onSelect={selectCategory} />
            <section id="inari-card-results" ref={regionRef} className="inari-card-region" aria-label="記念日の一覧" onScroll={onScroll}>
                {cards.length > 1 && (
                    <div className="inari-carousel-controls">
                        <button type="button" className="inari-secondary" onClick={() => move(-1)} disabled={activeIndex === 0}>前へ</button>
                        <button type="button" className="inari-secondary" onClick={() => move(1)} disabled={activeIndex >= cards.length - 1}>次へ</button>
                    </div>
                )}
                <div ref={listContainerRef} className="inari-card-list-container">
                    {cards.length > 0 ? (
                        <ol className="inari-card-list" ref={listRef} onScroll={onScroll}>
                            {cards.map((event) => <li key={event.id}><CardResponder event={event} /></li>)}
                        </ol>
                    ) : (
                        <p className="inari-empty" role="status">これからの予定はありません</p>
                    )}
                    {cards.length > 1 && decorationId !== undefined && (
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
        </>
    );
}
