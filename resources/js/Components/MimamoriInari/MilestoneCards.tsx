import { useEffect, useRef, useState, type RefObject } from 'react';
import type { MimamoriInariEvent, MimamoriInariEventKey, MimamoriInariUnavailableEvent } from '../../Pages/MimamoriInari/types';
import { compactLayoutQuery } from './InariHeader';

const eventArtwork = {
    oshichiya: '/images/mimamoriinari/events/oshichiya.svg',
    omiyamairi: '/images/mimamoriinari/events/omiyamairi.svg',
    okuizome: '/images/mimamoriinari/events/okuizome.svg',
    half_birthday: '/images/mimamoriinari/events/half_birthday.svg',
    first_birthday: '/images/mimamoriinari/events/first_birthday.svg',
    birthday: '/images/mimamoriinari/events/birthday.svg',
    new_year: '/images/mimamoriinari/events/new_year.svg',
    setsubun: '/images/mimamoriinari/events/setsubun.svg',
    hinamatsuri: '/images/mimamoriinari/events/hinamatsuri.svg',
    childrens_day: '/images/mimamoriinari/events/childrens_day.svg',
    tanabata: '/images/mimamoriinari/events/tanabata.svg',
    tsukimi: '/images/mimamoriinari/events/tsukimi.svg',
    halloween: '/images/mimamoriinari/events/halloween.svg',
    shichigosan: '/images/mimamoriinari/events/shichigosan.svg',
    christmas: '/images/mimamoriinari/events/christmas.svg',
} satisfies Record<MimamoriInariEventKey, string>;

function EventCard({ event }: { event: MimamoriInariEvent }) {
    const artRef = useRef<HTMLDivElement>(null);
    const [visible, setVisible] = useState(false);
    const [hasRequestedArtwork, setHasRequestedArtwork] = useState(() => typeof IntersectionObserver !== 'function');
    const [artworkResult, setArtworkResult] = useState<{ src: string; status: 'loaded' | 'error' }>();

    useEffect(() => {
        if (!artRef.current || typeof IntersectionObserver !== 'function') {
            return;
        }
        const observer = new IntersectionObserver((entries) => {
            const latestEntry = entries[entries.length - 1];
            if (!latestEntry) {
                return;
            }
            setVisible(latestEntry.isIntersecting);
            if (entries.some((entry) => entry.isIntersecting)) {
                setHasRequestedArtwork(true);
            }
        }, { threshold: 0.05 });
        observer.observe(artRef.current);
        return () => observer.disconnect();
    }, []);

    const art = Object.prototype.hasOwnProperty.call(eventArtwork, event.imageKey) ? eventArtwork[event.imageKey] : undefined;
    const status = artworkResult?.src === art ? artworkResult?.status : undefined;
    const [year, month, day] = event.date.split('-');

    return (
        <article className="inari-card">
            <div ref={artRef} className="inari-card-art" data-in-view={visible} aria-hidden="true">
                {status !== 'loaded' && (
                    <img className="inari-card-mascot" src="/images/mimamoriinari/mascot/inari-default.svg" alt="" width="640" height="540" />
                )}
                {art && hasRequestedArtwork && !status && (
                    <>
                        <img
                            key={art}
                            className="inari-art-request"
                            src={art}
                            alt=""
                            onLoad={() => setArtworkResult({ src: art, status: 'loaded' })}
                            onError={() => setArtworkResult({ src: art, status: 'error' })}
                        />
                        <span className="inari-art-loading">イラストを読み込んでいます…</span>
                    </>
                )}
                {art && status === 'loaded' && (
                    <svg viewBox="0 0 720 480" aria-hidden="true">
                        <use href={art + '#scene-base'} />
                        <use className="inari-scene-detail" href={art + '#scene-motion'} />
                    </svg>
                )}
            </div>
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

function useCarousel(listRef: RefObject<HTMLOListElement | null>, regionRef: RefObject<HTMLElement | null>, length: number) {
    const activeRef = useRef(0);
    const restoring = useRef(false);
    const [activeIndex, setActiveIndex] = useState(0);
    const [pageTurn, setPageTurn] = useState(0);

    function setActive(index: number, horizontalChange: boolean) {
        if (index === activeRef.current) {
            return;
        }
        activeRef.current = index;
        setActiveIndex(index);
        if (horizontalChange) {
            setPageTurn((turn) => turn + 1);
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

    return { activeIndex, move, onScroll, pageTurn };
}

export default function MilestoneCards({ events, unavailableEvents }: {
    events: readonly MimamoriInariEvent[];
    unavailableEvents: readonly MimamoriInariUnavailableEvent[];
}) {
    const listRef = useRef<HTMLOListElement>(null);
    const regionRef = useRef<HTMLElement>(null);
    const [paused, setPaused] = useState(false);
    const { activeIndex, move, onScroll, pageTurn } = useCarousel(listRef, regionRef, events.length);

    return (
        <section ref={regionRef} className="inari-card-region" aria-label="記念日の一覧" data-motion-paused={paused} onScroll={onScroll}>
            {events.length > 0 && (
                <div className="inari-card-controls">
                    <button type="button" className="inari-secondary inari-motion-toggle" aria-pressed={paused} onClick={() => setPaused((value) => !value)}>
                        絵の動きを止める
                    </button>
                    {events.length > 1 && (
                        <div className="inari-carousel-controls">
                            <button type="button" className="inari-secondary" onClick={() => move(-1)} disabled={activeIndex === 0}>前へ</button>
                            <button type="button" className="inari-secondary" onClick={() => move(1)} disabled={activeIndex >= events.length - 1}>次へ</button>
                        </div>
                    )}
                </div>
            )}
            {events.length > 0 ? (
                <div className="inari-card-list-container">
                    <ol className="inari-card-list" ref={listRef} onScroll={onScroll}>
                        {events.map((event) => <li key={event.id}><EventCard event={event} /></li>)}
                    </ol>
                    {pageTurn > 0 && <span className="inari-card-page-turn" key={pageTurn} aria-hidden="true" />}
                </div>
            ) : (
                <p className="inari-empty">表示できる記念日はありません。</p>
            )}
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
