// @vitest-environment jsdom

import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, assert, beforeEach, describe, expect, it, vi } from 'vitest';
import type { MimamoriInariEvent, MimamoriInariEventKey, MimamoriInariSupportEvent } from '../../../Pages/MimamoriInari/types';
import EventArtwork from '../EventArtwork';
import MilestoneCards from '../MilestoneCards';

const birthday: MimamoriInariEvent = {
    id: 'birthday:2026-02-03',
    eventKey: 'birthday',
    category: 'celebration',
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
    category: 'celebration',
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

function expectStaticOnly(card: Element, image: HTMLImageElement) {
    expect(staticImage(card)).toBe(image);
    expect(image.dataset.loaded).toBe('true');
    expect(motionImage(card)).toBeNull();
}

function expectMascotOnly(card: Element) {
    expect(Array.from(card.querySelectorAll('img'), (image) => image.getAttribute('src'))).toEqual([mascotPath]);
}

describe('milestone card artwork', () => {
    it('keeps the responsive motion layer playing across multiple cycles', () => {
        vi.useFakeTimers();
        const environment = mockEnvironment();
        const [card] = renderCards();
        expectMascotOnly(card);
        environment.show(card, true);
        const still = staticImage(card);
        expect(motionImage(card)).toBeNull();
        imageEvent(still, 'load');
        const motion = playMotion(card);
        expect(motion.srcset).toBe(artworkDirectory + '/motion/birthday-480.svg?v=16 480w, '
            + artworkDirectory + '/motion/birthday.svg?v=16 960w');
        expect(motion.sizes).toBe(still.sizes);
        expect(motion.alt).toBe('');
        expect(motion.closest('[aria-hidden="true"]')).not.toBeNull();
        act(() => {
            vi.advanceTimersByTime(8000);
            motion.dispatchEvent(Object.assign(new Event('animationend', { bubbles: true }),
                { animationName: 'inari-art-lifetime' }));
        });
        expect(motionImage(card)).toBe(motion);
        expect(motion.dataset.loaded).toBe('true');
        expect(still.dataset.loaded).toBe('true');
    });

    it.each(['loading', 'playing'] as const)('stops %s offscreen and can play again on return', (phase) => {
        const environment = mockEnvironment();
        const [card] = renderCards();
        environment.show(card, true);
        const still = staticImage(card);
        imageEvent(still, 'load');
        const first = phase === 'loading' ? motionRequest(card) : playMotion(card);
        environment.show(card, false);
        expectStaticOnly(card, still);
        environment.show(card, true);
        const next = playMotion(card);
        expect(next).not.toBe(first);
    });

    it('waits for visibility even if the still image loads after leaving the viewport', () => {
        const environment = mockEnvironment();
        const [card] = renderCards();
        environment.show(card, true, false);
        const still = staticImage(card);
        imageEvent(still, 'load');
        expectStaticOnly(card, still);
        environment.show(card, false, true);
        expect(playMotion(card).dataset.loaded).toBe('true');
    });

    it.each(['hidden', 'reduced'] as const)('keeps the still artwork while initially %s', (setting) => {
        const environment = mockEnvironment({ [setting]: true });
        const [card] = renderCards();
        environment.show(card, true);
        const still = staticImage(card);
        imageEvent(still, 'load');
        expectStaticOnly(card, still);
        if (setting === 'hidden') environment.setHidden(false);
        else environment.setReduced(false);
        expect(playMotion(card).dataset.loaded).toBe('true');
    });

    it.each(['hidden', 'reduced'] as const)('returns to still artwork when %s and resumes when allowed', (setting) => {
        const environment = mockEnvironment();
        const [card] = renderCards();
        environment.show(card, true);
        const still = staticImage(card);
        imageEvent(still, 'load');
        const first = playMotion(card);
        const change = setting === 'hidden' ? environment.setHidden : environment.setReduced;
        change(true);
        expectStaticOnly(card, still);
        change(false);
        expect(playMotion(card)).not.toBe(first);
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

    it('releases the observer and lifecycle listeners on unmount', () => {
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
        expect(vi.getTimerCount()).toBe(0);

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
        playMotion(first);
        expectMascotOnly(second);

        environment.show(second, true);
        const secondStill = staticImage(second);
        imageEvent(secondStill, 'load');
        const secondMotion = playMotion(second);
        environment.show(first, false);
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


    it('requests the responsive WebP and SVG pairs for the nine support artwork keys when visible', () => {
        const environment = mockEnvironment();
        const keys = [
            'procedure', 'health_check', 'vaccination', 'weaning', 'toothbrushing',
            'nursery', 'kindergarten', 'elementary_school', 'schoolbag',
        ] as const satisfies readonly MimamoriInariSupportEvent['imageKey'][];
        act(() => root.render(keys.map((key) => (
            <article key={key}><EventArtwork imageKey={key} /></article>
        ))));
        const cards = Array.from(container.querySelectorAll('article'));
        expect(cards).toHaveLength(keys.length);

        for (const [index, key] of keys.entries()) {
            const card = cards[index];
            expectMascotOnly(card);
            environment.show(card, true);
            const still = staticImage(card);
            expect(still.getAttribute('src')).toBe(artworkDirectory + '/' + key + '.webp');
            expect(still.srcset).toBe(artworkDirectory + '/' + key + '-480.webp 480w, '
                + artworkDirectory + '/' + key + '.webp 960w');

            imageEvent(still, 'load');
            const motion = motionRequest(card);
            const responsiveSources = motion.srcset.split(',').map((source) => {
                const [url, width] = source.trim().split(/\s+/u);
                return [new URL(url, document.baseURI).pathname, width];
            });
            expect(new URL(motion.src).pathname).toBe(artworkDirectory + '/motion/' + key + '.svg');
            expect(responsiveSources).toEqual([
                [artworkDirectory + '/motion/' + key + '-480.svg', '480w'],
                [artworkDirectory + '/motion/' + key + '.svg', '960w'],
            ]);

            environment.show(card, false);
            expectStaticOnly(card, still);
        }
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
        })).toEqual(keys.map((key) => {
            const version = key === 'tanabata' ? '14' : '16';
            return [
                `${artworkDirectory}/motion/${key}.svg?v=${version}`,
                `${artworkDirectory}/motion/${key}-480.svg?v=${version} 480w, ${artworkDirectory}/motion/${key}.svg?v=${version} 960w`,
            ];
        }));
    });
});
