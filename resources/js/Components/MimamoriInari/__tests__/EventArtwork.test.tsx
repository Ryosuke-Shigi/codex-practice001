// @vitest-environment jsdom

import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, assert, beforeEach, describe, expect, it, vi } from 'vitest';
import type { MimamoriInariEvent, MimamoriInariEventKey } from '../../../Pages/MimamoriInari/types';
import MilestoneCards from '../MilestoneCards';

const birthday: MimamoriInariEvent = {
    id: 'birthday:2026-02-03',
    eventKey: 'birthday',
    baseName: 'お誕生日',
    displayName: '4さいのお誕生日',
    date: '2026-02-03',
    daysUntil: 0,
    isToday: true,
    occurrence: 4,
    imageKey: 'birthday',
};

const hinamatsuri: MimamoriInariEvent = {
    id: 'hinamatsuri:2026-03-03',
    eventKey: 'hinamatsuri',
    baseName: 'ひな祭り',
    displayName: '5かいめのひな祭り',
    date: '2026-03-03',
    daysUntil: 28,
    isToday: false,
    occurrence: 5,
    imageKey: 'hinamatsuri',
};

const artworkDirectory = '/images/mimamoriinari/events';
const mascotPath = '/images/mimamoriinari/mascot/inari-default.svg';
const motionLifetime = 'inari-art-lifetime';
const reducedMotionQuery = '(prefers-reduced-motion: reduce)';

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    container = document.createElement('div');
    document.body.append(container);
    root = createRoot(container);
});

afterEach(() => {
    act(() => root.unmount());
    container.remove();
    vi.useRealTimers();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
});

class MediaQuery extends EventTarget {
    constructor(public matches: boolean) {
        super();
    }

    set(matches: boolean) {
        this.matches = matches;
        act(() => {
            this.dispatchEvent(Object.assign(new Event('change'), { matches }));
        });
    }
}

function mockEnvironment({ hidden = false, reduced = false, observer = true } = {}) {
    type Entry = Pick<IntersectionObserverEntry, 'target' | 'isIntersecting' | 'intersectionRatio'>;
    type Notify = (entries: Entry[]) => void;
    const observations = new Map<Element, Notify>();

    class CardObserver {
        private readonly targets = new Set<Element>();

        constructor(private readonly notify: Notify) {}

        observe(target: Element) {
            this.targets.add(target);
            observations.set(target, this.notify);
        }

        unobserve(target: Element) {
            this.targets.delete(target);
            observations.delete(target);
        }

        disconnect() {
            for (const target of this.targets) {
                this.unobserve(target);
            }
        }
    }

    vi.stubGlobal('IntersectionObserver', observer ? CardObserver : undefined);
    const reducedQuery = new MediaQuery(reduced);
    const otherQuery = new MediaQuery(false);
    vi.stubGlobal('matchMedia', (query: string) => query === reducedMotionQuery ? reducedQuery : otherQuery);
    vi.spyOn(document, 'hidden', 'get').mockImplementation(() => hidden);
    vi.spyOn(document, 'visibilityState', 'get').mockImplementation(() => hidden ? 'hidden' : 'visible');

    return {
        observations,
        reducedQuery,
        show(card: Element, ...visibility: boolean[]) {
            const observation = Array.from(observations).find(([target]) => card.contains(target));
            assert(observation, 'The card artwork is observed');
            const [target, notify] = observation;
            act(() => notify(visibility.map((isIntersecting) => ({
                target, isIntersecting, intersectionRatio: isIntersecting ? 1 : 0,
            }))));
        },
        setHidden(value: boolean) {
            hidden = value;
            act(() => { document.dispatchEvent(new Event('visibilitychange')); });
        },
        setReduced: (value: boolean) => reducedQuery.set(value),
    };
}

function renderCards(events: readonly MimamoriInariEvent[] = [birthday]) {
    act(() => root.render(<MilestoneCards events={events} unavailableEvents={[]} />));
    return Array.from(container.querySelectorAll('article'));
}

function staticImage(card: Element) {
    const image = card.querySelector<HTMLImageElement>('img.inari-art-request');
    assert(image, 'The card requests its static WebP artwork');
    return image;
}

function motionImage(card: Element) {
    return card.querySelector<HTMLImageElement>('img.inari-art-motion');
}

function motionRequest(card: Element) {
    const image = motionImage(card);
    assert(image, 'The card requests motion artwork once its first visible WebP has loaded');
    expect(image.dataset.loaded).toBe('false');
    return image;
}

function imageEvent(image: HTMLImageElement, type: 'load' | 'error') {
    act(() => { image.dispatchEvent(new Event(type)); });
}

function playMotion(card: Element) {
    const image = motionRequest(card);
    imageEvent(image, 'load');
    expect(motionImage(card)).toBe(image);
    expect(image.dataset.loaded).toBe('true');
    return image;
}

function endAnimation(target: Element, animationName = motionLifetime) {
    act(() => {
        target.dispatchEvent(Object.assign(new Event('animationend', { bubbles: true }), { animationName }));
    });
}

function expectStaticOnly(card: Element, image: HTMLImageElement) {
    expect(staticImage(card)).toBe(image);
    expect(image.dataset.loaded).toBe('true');
    expect(motionImage(card)).toBeNull();
}

function expectMascotOnly(card: Element) {
    expect(Array.from(card.querySelectorAll('img'), (image) => image.getAttribute('src'))).toEqual([mascotPath]);
}

describe('milestone card artwork', () => {
    it('requests motion after the first visible WebP loads, then ends only on its own lifecycle event', () => {
        vi.useFakeTimers();
        const environment = mockEnvironment();
        const [card] = renderCards();
        environment.show(card, false);
        expectMascotOnly(card);

        environment.show(card, false, true);
        environment.show(card);
        expect(card.querySelector('[data-in-view]')?.getAttribute('data-in-view')).toBe('true');
        const still = staticImage(card);
        expect(still.dataset.loaded).toBe('false');
        expect(still.getAttribute('src')).toBe(`${artworkDirectory}/birthday.webp`);
        expect(still.srcset).toBe(`${artworkDirectory}/birthday-480.webp 480w, ${artworkDirectory}/birthday.webp 960w`);
        expect(still.sizes).toBe('(orientation: landscape) and (max-height: 500px) 240px, (orientation: landscape) and (min-width: 1120px) 285px, (orientation: landscape) and (min-width: 900px) 25vw, (min-width: 1120px) 570px, 52vw');
        expect(card.textContent).toContain('イラストを読み込んでいます…');
        expect(motionImage(card)).toBeNull();

        imageEvent(still, 'load');
        expect(still.dataset.loaded).toBe('true');
        expect(card.querySelector('.inari-card-mascot, .inari-art-loading')).toBeNull();
        const motion = motionRequest(card);
        expect(motion.getAttribute('src')).toBe(`${artworkDirectory}/motion/birthday.svg`);
        expect(motion.srcset).toBe(`${artworkDirectory}/motion/birthday-480.svg 480w, ${artworkDirectory}/motion/birthday.svg 960w`);
        expect(motion.sizes).toBe(still.sizes);
        expect([motion.width, motion.height]).toEqual([still.width, still.height]);
        expect(motion.closest('[aria-hidden="true"]')).not.toBeNull();
        expect(motion.alt).toBe('');
        playMotion(card);
        expect(staticImage(card)).toBe(still);

        endAnimation(motion, 'unrelated-animation');
        endAnimation(still);
        // Simulate an event reaching the overlay from a different target.
        const otherTarget = motion.appendChild(document.createElement('span'));
        endAnimation(otherTarget);
        otherTarget.remove();
        expect(motionImage(card)).toBe(motion);

        endAnimation(motion);
        expectStaticOnly(card, still);
        expect(vi.getTimerCount()).toBe(0);
        environment.show(card, false);
        environment.show(card, true);
        expectStaticOnly(card, still);
    });

    it('uses the 2700ms fallback from motion load when no lifecycle event arrives', () => {
        vi.useFakeTimers();
        const environment = mockEnvironment();
        const [card] = renderCards();
        environment.show(card, true);
        const still = staticImage(card);
        imageEvent(still, 'load');
        const motion = motionRequest(card);

        act(() => { vi.advanceTimersByTime(2700); });
        expect(motionImage(card)).toBe(motion);
        expect(motion.dataset.loaded).toBe('false');

        playMotion(card);
        act(() => { vi.advanceTimersByTime(2699); });
        expect(motionImage(card)).toBe(motion);
        act(() => { vi.advanceTimersByTime(1); });
        expectStaticOnly(card, still);
    });

    it.each(['loading', 'playing'] as const)('abandons %s motion on leaving the first visible interval', (phase) => {
        const environment = mockEnvironment();
        const [card] = renderCards();
        environment.show(card, true);
        const still = staticImage(card);
        imageEvent(still, 'load');
        const motion = phase === 'playing' ? playMotion(card) : motionRequest(card);

        environment.show(card, false);
        expectStaticOnly(card, still);
        environment.show(card, true);
        imageEvent(motion, 'load');
        expectStaticOnly(card, still);
    });

    it('does not request motion if the first visible interval ends before the WebP loads', () => {
        const environment = mockEnvironment();
        const [card] = renderCards();
        environment.show(card, true);
        const still = staticImage(card);
        environment.show(card, false);
        expect(staticImage(card)).toBe(still);
        environment.show(card, true);
        imageEvent(still, 'load');
        expectStaticOnly(card, still);
    });

    it.each([
        { records: [true, false], latest: 'false' },
        { records: [true, false, true], latest: 'true' },
    ])('keeps the WebP request and latest visibility for a batch ending $latest after an exit', ({ records, latest }) => {
        const environment = mockEnvironment();
        const [card] = renderCards();
        environment.show(card, ...records);
        const still = staticImage(card);

        environment.show(card);
        expect(card.querySelector('[data-in-view]')?.getAttribute('data-in-view')).toBe(latest);
        imageEvent(still, 'load');
        expectStaticOnly(card, still);
        environment.show(card, true);
        expectStaticOnly(card, still);
    });

    it.each(['hidden', 'reduced'] as const)('keeps static artwork when initially %s, even if the setting clears before first view', (setting) => {
        const environment = mockEnvironment({ [setting]: true });
        const [card] = renderCards();
        environment.setHidden(false);
        environment.setReduced(false);
        environment.show(card, true);
        const still = staticImage(card);
        imageEvent(still, 'load');
        expectStaticOnly(card, still);
    });

    it.each(['hidden', 'reduced'] as const)('abandons motion once %s while the static WebP is still loading', (setting) => {
        const environment = mockEnvironment();
        const [card] = renderCards();
        environment.show(card, true);
        const still = staticImage(card);
        const setPreference = setting === 'hidden' ? environment.setHidden : environment.setReduced;
        setPreference(true);
        setPreference(false);
        imageEvent(still, 'load');
        expectStaticOnly(card, still);
    });

    it.each([
        { setting: 'hidden', phase: 'loading' },
        { setting: 'hidden', phase: 'playing' },
        { setting: 'reduced', phase: 'loading' },
        { setting: 'reduced', phase: 'playing' },
    ])('stops $phase motion once $setting and does not restart when the setting clears', ({ setting, phase }) => {
        const environment = mockEnvironment();
        const [card] = renderCards();
        environment.show(card, true);
        const still = staticImage(card);
        imageEvent(still, 'load');
        const motion = phase === 'playing' ? playMotion(card) : motionRequest(card);
        const setPreference = setting === 'hidden' ? environment.setHidden : environment.setReduced;

        setPreference(true);
        expectStaticOnly(card, still);
        setPreference(false);
        imageEvent(motion, 'load');
        environment.show(card, false);
        environment.show(card, true);
        expectStaticOnly(card, still);
    });

    it('loads the static WebP without IntersectionObserver and never requests motion', () => {
        mockEnvironment({ observer: false });
        const [card] = renderCards();
        const still = staticImage(card);
        imageEvent(still, 'load');
        expectStaticOnly(card, still);
    });

    it('keeps the loaded WebP after a motion request fails and never retries the motion', () => {
        const environment = mockEnvironment();
        const [card] = renderCards();
        environment.show(card, true);
        const still = staticImage(card);
        imageEvent(still, 'load');
        imageEvent(motionRequest(card), 'error');
        expectStaticOnly(card, still);

        environment.show(card, false);
        environment.show(card, true);
        expectStaticOnly(card, still);
    });

    it('keeps the blue fox for a failed WebP and for an unknown image key', () => {
        const environment = mockEnvironment();
        const unknownArtwork = { ...hinamatsuri, imageKey: 'toString' as MimamoriInariEventKey };
        const [failed, unknown] = renderCards([birthday, unknownArtwork]);
        environment.show(failed, true);
        environment.show(unknown, true);

        imageEvent(staticImage(failed), 'error');
        environment.show(failed, false);
        environment.show(failed, true);
        expectMascotOnly(failed);
        expectMascotOnly(unknown);
        expect(failed.querySelector('.inari-art-loading')).toBeNull();
        expect(unknown.querySelector('.inari-art-loading')).toBeNull();
    });

    it('releases the observer, lifecycle listeners and fallback timer on unmount', () => {
        vi.useFakeTimers();
        const environment = mockEnvironment();
        const addVisibility = vi.spyOn(document, 'addEventListener');
        const removeVisibility = vi.spyOn(document, 'removeEventListener');
        const addPreference = vi.spyOn(environment.reducedQuery, 'addEventListener');
        const removePreference = vi.spyOn(environment.reducedQuery, 'removeEventListener');
        const [card] = renderCards();
        environment.show(card, true);
        imageEvent(staticImage(card), 'load');
        const motion = playMotion(card);
        const visibilityListeners = addVisibility.mock.calls.filter(([type]) => type === 'visibilitychange');
        const preferenceListeners = addPreference.mock.calls.filter(([type]) => type === 'change');
        expect(visibilityListeners.length).toBeGreaterThan(0);
        expect(preferenceListeners.length).toBeGreaterThan(0);
        expect(vi.getTimerCount()).toBeGreaterThan(0);

        act(() => root.render(null));
        expect(container.contains(motion)).toBe(false);
        expect(environment.observations.size).toBe(0);
        for (const [type, listener] of visibilityListeners) {
            expect(removeVisibility.mock.calls.some(([removedType, removedListener]) => removedType === type && removedListener === listener)).toBe(true);
        }
        for (const [type, listener] of preferenceListeners) {
            expect(removePreference.mock.calls.some(([removedType, removedListener]) => removedType === type && removedListener === listener)).toBe(true);
        }
        expect(vi.getTimerCount()).toBe(0);
    });

    it('plays each card independently and preserves card names, dates and order', () => {
        const environment = mockEnvironment();
        const [first, second] = renderCards([birthday, hinamatsuri]);
        environment.show(first, true);
        const firstStill = staticImage(first);
        imageEvent(firstStill, 'load');
        const firstMotion = playMotion(first);
        expectMascotOnly(second);

        environment.show(second, true);
        const secondStill = staticImage(second);
        imageEvent(secondStill, 'load');
        const secondMotion = playMotion(second);
        endAnimation(firstMotion);
        expectStaticOnly(first, firstStill);
        expect(motionImage(second)).toBe(secondMotion);
        expect(secondMotion.dataset.loaded).toBe('true');

        expect(Array.from(container.querySelectorAll('article h3'), (heading) => heading.textContent)).toEqual([
            birthday.displayName, hinamatsuri.displayName,
        ]);
        expect(Array.from(container.querySelectorAll<HTMLTimeElement>('article time'), (time) => [time.dateTime, time.textContent])).toEqual([
            [birthday.date, '2026年2月3日'], [hinamatsuri.date, '2026年3月3日'],
        ]);
        expect(Array.from(container.querySelectorAll('article .inari-countdown'), (countdown) => countdown.textContent)).toEqual([
            '今日', 'あと28日',
        ]);
    });

    it('requests the responsive SVG pair for each of the 15 supported image keys', () => {
        const environment = mockEnvironment();
        const keys = [
            'oshichiya', 'omiyamairi', 'okuizome', 'half_birthday', 'first_birthday', 'birthday',
            'new_year', 'setsubun', 'hinamatsuri', 'childrens_day', 'tanabata', 'tsukimi',
            'halloween', 'shichigosan', 'christmas',
        ] as const satisfies readonly MimamoriInariEventKey[];
        const cards = renderCards(keys.map((imageKey) => ({ ...birthday, id: imageKey, imageKey })));
        for (const card of cards) {
            environment.show(card, true);
            imageEvent(staticImage(card), 'load');
        }

        expect(cards.map((card) => {
            const image = motionImage(card);
            return [image?.getAttribute('src'), image?.srcset];
        })).toEqual(keys.map((key) => [
            `${artworkDirectory}/motion/${key}.svg`,
            `${artworkDirectory}/motion/${key}-480.svg 480w, ${artworkDirectory}/motion/${key}.svg 960w`,
        ]));
    });
});
