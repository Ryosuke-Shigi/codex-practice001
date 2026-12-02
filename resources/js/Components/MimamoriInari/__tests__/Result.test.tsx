// @vitest-environment jsdom

import { act, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { MimamoriInariEvent, MimamoriInariResultProps } from '../../../Pages/MimamoriInari/types';

type LinkVisit = {
    href: string;
    method?: string;
    preserveState?: boolean;
    prefetch?: boolean;
};

const { visit, get, post } = vi.hoisted(() => ({
    visit: vi.fn<(options: LinkVisit) => void>(),
    get: vi.fn(),
    post: vi.fn(),
}));

vi.mock('@inertiajs/react', () => ({
    Head: () => null,
    router: { get, post },
    Link: ({ href, method, preserveState, prefetch, children }: LinkVisit & { children?: ReactNode }) => (
        <a
            href={href}
            onClick={(event) => {
                event.preventDefault();
                visit({ href, method, preserveState, prefetch });
            }}
        >
            {children}
        </a>
    ),
}));

import Result from '../../../Pages/MimamoriInari/Result';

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

const setsubun: MimamoriInariEvent = {
    id: 'setsubun:2026-02-03',
    eventKey: 'setsubun',
    baseName: '節分',
    displayName: '節分',
    date: '2026-02-03',
    daysUntil: 0,
    isToday: true,
    occurrence: null,
    imageKey: 'setsubun',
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

const initialProps: MimamoriInariResultProps = {
    asOfDate: '2026-02-03',
    currentAge: { years: 4, months: 0 },
    events: [],
    unavailableEvents: [],
};

const defaultArt = '/images/mimamoriinari/mascot/inari-default.svg';
const pageTurn = '.inari-card-page-turn';

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    vi.stubGlobal('IntersectionObserver', undefined);
    visit.mockReset();
    get.mockReset();
    post.mockReset();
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

function renderResult(props: Partial<MimamoriInariResultProps> = {}) {
    act(() => root.render(<Result {...initialProps} {...props} />));
}

function writtenText(element: Element): string {
    return element.textContent?.replace(/\s+/gu, '') ?? '';
}

function artworkReferences(scope: ParentNode = container) {
    return Array.from(scope.querySelectorAll('img[src]'), (image) => image.getAttribute('src') ?? '');
}

function eventImage(card: Element, key: string) {
    return card.querySelector<HTMLImageElement>(
        'img[src="/images/mimamoriinari/events/' + key + '.webp"]',
    );
}

function finishArtworkLoads() {
    const images = container.querySelectorAll('img[src^="/images/mimamoriinari/events/"]');
    act(() => {
        for (const image of images) {
            image.dispatchEvent(new Event('load'));
        }
    });
}

function mockCardVisibility() {
    type VisibilityEntry = Pick<IntersectionObserverEntry, 'target' | 'isIntersecting' | 'intersectionRatio'>;
    type Notify = (entries: VisibilityEntry[]) => void;
    const observations = new Map<Element, Notify>();
    vi.stubGlobal('IntersectionObserver', class {
        constructor(private readonly notify: Notify) {}

        observe(target: Element) {
            observations.set(target, this.notify);
        }

        disconnect() {}
    });

    return (scope: Element, ...visibility: boolean[]) => {
        const observation = Array.from(observations).find(([target]) => (
            scope.contains(target) && (scope.matches('article') || !target.closest('article'))
        ));
        if (!observation) {
            throw new Error('指定した要素の表示範囲を監視していません');
        }
        const [target, notify] = observation;
        const records = visibility.map((isIntersecting) => ({
            target, isIntersecting, intersectionRatio: isIntersecting ? 1 : 0,
        }));
        act(() => notify(records));
    };
}

function expectBirthdayAndHinamatsuriInOrder() {
    const cards = Array.from(container.querySelectorAll('article'));
    expect(cards.map((card) => card.querySelector('h3')?.textContent)).toEqual([
        birthday.displayName, hinamatsuri.displayName,
    ]);
    expect(cards.map((card) => card.querySelector('time')?.dateTime)).toEqual([
        birthday.date, hinamatsuri.date,
    ]);
    expect(writtenText(cards[0])).toContain('2026年2月3日');
    expect(writtenText(cards[0])).toContain('今日');
    expect(writtenText(cards[1])).toContain('2026年3月3日');
    expect(writtenText(cards[1])).toContain('あと28日');
}

function mockCarouselEnvironment(initiallyReduced = false) {
    class MediaQuery extends EventTarget {
        constructor(public matches: boolean) { super(); }

        set(matches: boolean) {
            this.matches = matches;
            act(() => { this.dispatchEvent(Object.assign(new Event('change'), { matches })); });
        }
    }

    let hidden = false;
    const reduced = new MediaQuery(initiallyReduced);
    const compact = new MediaQuery(true);
    vi.stubGlobal('matchMedia', (query: string) => (
        query.includes('prefers-reduced-motion') ? reduced : compact
    ));
    vi.spyOn(document, 'hidden', 'get').mockImplementation(() => hidden);
    vi.spyOn(document, 'visibilityState', 'get').mockImplementation(() => hidden ? 'hidden' : 'visible');

    return {
        setVisibility: mockCardVisibility(),
        setHidden(value: boolean) {
            hidden = value;
            act(() => { document.dispatchEvent(new Event('visibilitychange')); });
        },
        setReduced: (value: boolean) => reduced.set(value),
        setCompact: (value: boolean) => compact.set(value),
    };
}

function carouselRegion() {
    const region = container.querySelector('section[aria-label="記念日の一覧"]');
    if (!region) {
        throw new Error('記念日の一覧がありません');
    }
    return region;
}

function resultButton(label: string): HTMLButtonElement {
    const button = Array.from(container.querySelectorAll('button'))
        .find((element) => writtenText(element) === label);
    if (!button) {
        throw new Error(`操作ボタンがありません: ${label}`);
    }
    return button;
}

describe('MimamoriInari Result', () => {
    it('renders the server order, display values and event art, and offers one GET to start again', () => {
        const events = [birthday, setsubun, hinamatsuri];
        renderResult({ events });
        const text = writtenText(container);
        expect(text).toContain('4歳0か月');

        let previous = -1;
        for (const { displayName } of events) {
            const position = text.indexOf(displayName, previous + 1);
            expect(position).toBeGreaterThan(previous);
            previous = position;
        }
        expect(text).toMatch(/2026(?:年|[-/])0?3(?:月|[-/])0?3日?/u);
        expect(text).toContain('今日');
        expect(text).toContain('あと28日');
        expect(text).not.toMatch(/(?:null|undefined|0回目|0かいめの節分)/u);
        finishArtworkLoads();
        for (const { imageKey } of events) {
            expect(eventImage(container, imageKey)).not.toBeNull();
        }

        const reinput = Array.from(container.querySelectorAll('a'))
            .find((element) => writtenText(element) === 'もう一度入力する');
        expect(reinput?.getAttribute('href')).toBe('/mimamori-inari');
        act(() => reinput?.click());
        expect(visit).toHaveBeenCalledTimes(1);
        const { href, method, preserveState, prefetch } = visit.mock.calls[0][0];
        expect(href).toBe('/mimamori-inari');
        expect((method ?? 'get').toLowerCase()).toBe('get');
        expect(preserveState).toBe(false);
        expect(prefetch ?? false).toBe(false);
    });

    it('focuses the single visible result heading and shows the static header illustration', () => {
        renderResult();

        const appHeadings = Array.from(container.querySelectorAll('h1, [role="heading"][aria-level="1"]'));
        expect(appHeadings.map((heading) => [heading.tagName, writtenText(heading)]))
            .toEqual([['H1', 'みまもりイナリ']]);
        const headerArt = container.querySelector('img[src="/images/mimamoriinari/headers/result-header-art.webp"]');
        expect(headerArt?.getAttribute('alt')).toBe('');

        const title = 'これからの記念日';
        const headings = Array.from(container.querySelectorAll<HTMLHeadingElement>('h2, [role="heading"][aria-level="2"]'))
            .filter((heading) => writtenText(heading) === title);
        expect(headings).toHaveLength(1);
        const [heading] = headings;
        expect(heading.tagName).toBe('H2');
        expect(heading.closest('[hidden], [aria-hidden="true"], .sr-only')).toBeNull();
        expect(getComputedStyle(heading).display).not.toBe('none');
        expect(getComputedStyle(heading).visibility).toBe('visible');
        expect(heading.tabIndex).toBe(-1);
        expect(document.activeElement).toBe(heading);

        const age = Array.from(container.querySelectorAll('p'))
            .find((element) => writtenText(element) === '4歳0か月');
        if (!age) {
            throw new Error('結果の見出しと年齢が揃っていません');
        }
        expect(heading.compareDocumentPosition(age) & Node.DOCUMENT_POSITION_FOLLOWING).not.toBe(0);
    });

    it('keeps available cards visible alongside partial calendar notices', () => {
        renderResult({
            events: [birthday],
            unavailableEvents: [
                {
                    eventKey: 'setsubun',
                    displayName: '節分',
                    year: 2026,
                    reason: 'invalid_response',
                },
                {
                    eventKey: 'tsukimi',
                    displayName: '十五夜',
                    year: 2026,
                    reason: 'date_unavailable',
                },
            ],
        });

        const text = writtenText(container);
        expect(text).toContain(birthday.displayName);
        expect(text).toContain('節分');
        expect(text).toContain('十五夜');
        expect(text).toContain('2026年');
        expect(text).not.toContain('invalid_response');
        expect(text).not.toContain('date_unavailable');
        expect(artworkReferences().some((ref) => /\/events\/(?:setsubun|tsukimi)[.-]/u.test(ref))).toBe(false);
    });

    it('renders each supported artwork path in the corresponding event card', () => {
        const imageKeys = [
            'oshichiya',
            'omiyamairi',
            'okuizome',
            'half_birthday',
            'first_birthday',
            'birthday',
            'new_year',
            'setsubun',
            'hinamatsuri',
            'childrens_day',
            'tanabata',
            'tsukimi',
            'halloween',
            'shichigosan',
            'christmas',
        ] as const satisfies readonly MimamoriInariEvent['imageKey'][];
        const events = imageKeys.map((key) => ({
            ...birthday,
            id: key,
            eventKey: key,
            imageKey: key,
            displayName: key,
        }));
        renderResult({ events });

        const cards = Array.from(container.querySelectorAll('article'));
        expect(cards).toHaveLength(imageKeys.length);
        for (const [index, key] of imageKeys.entries()) {
            const card = cards[index];
            expect(writtenText(card)).toContain(key);
            const image = eventImage(card, key);
            expect(image?.width).toBe(960);
            expect(image?.height).toBe(640);
            expect(image?.srcset.split(',').map((candidate) => candidate.trim()).sort()).toEqual([
                '/images/mimamoriinari/events/' + key + '-480.webp 480w',
                '/images/mimamoriinari/events/' + key + '.webp 960w',
            ]);
        }
    });

    it('starts event artwork requests on first view and keeps ordered card details on load and error', () => {
        const setCardVisibility = mockCardVisibility();
        const loading = 'イラストを読み込んでいます…';

        renderResult({ events: [birthday, hinamatsuri] });
        expectBirthdayAndHinamatsuriInOrder();
        const [first, second] = Array.from(container.querySelectorAll('article'));
        expect(artworkReferences(first)).toEqual([defaultArt]);
        expect(artworkReferences(second)).toEqual([defaultArt]);

        setCardVisibility(first, false);
        expect(artworkReferences(first)).toEqual([defaultArt]);
        setCardVisibility(first, true);
        const firstImage = eventImage(first, 'birthday');
        if (!firstImage) {
            throw new Error('表示されたカードのイラストが読み込みを開始しません');
        }
        const art = firstImage.closest('[aria-hidden="true"]');
        expect(art?.textContent).toContain(loading);
        expect(first.querySelector('[aria-live], [role="status"], [role="alert"]')).toBeNull();
        expect(artworkReferences(first)).toContain(defaultArt);
        expect(artworkReferences(second)).toEqual([defaultArt]);

        setCardVisibility(first, false);
        expect(eventImage(first, 'birthday')).toBe(firstImage);
        setCardVisibility(first, true);
        expect(eventImage(first, 'birthday')).toBe(firstImage);
        act(() => { firstImage.dispatchEvent(new Event('load')); });
        expect(eventImage(first, 'birthday')).toBe(firstImage);
        expect(artworkReferences(first)).toEqual([
            '/images/mimamoriinari/events/birthday.webp',
            '/images/mimamoriinari/events/motion/birthday.svg?v=15',
        ]);
        expect(writtenText(first)).not.toContain(loading);
        expectBirthdayAndHinamatsuriInOrder();

        setCardVisibility(second, true);
        const secondImage = eventImage(second, 'hinamatsuri');
        if (!secondImage) {
            throw new Error('表示された二枚目のイラストが読み込みを開始しません');
        }
        act(() => { secondImage.dispatchEvent(new Event('error')); });
        expect(artworkReferences(second)).toEqual([defaultArt]);
        expect(writtenText(second)).not.toContain(loading);
        expectBirthdayAndHinamatsuriInOrder();
    });

    it('starts requests for any visible record and uses each card’s latest visibility after load', () => {
        const setCardVisibility = mockCardVisibility();
        renderResult({ events: [birthday, hinamatsuri] });
        expectBirthdayAndHinamatsuriInOrder();
        const [first, second] = Array.from(container.querySelectorAll('article'));
        setCardVisibility(first, false, true);
        setCardVisibility(second, true, false);
        const firstImage = eventImage(first, 'birthday');
        const secondImage = eventImage(second, 'hinamatsuri');
        expect(firstImage).not.toBeNull();
        expect(secondImage).not.toBeNull();

        function expectLatestVisibility() {
            expect(first.querySelector('[data-in-view]')?.getAttribute('data-in-view')).toBe('true');
            expect(second.querySelector('[data-in-view]')?.getAttribute('data-in-view')).toBe('false');
        }

        expectLatestVisibility();
        setCardVisibility(first);
        setCardVisibility(second);
        expectLatestVisibility();

        finishArtworkLoads();
        expect(eventImage(first, 'birthday')).toBe(firstImage);
        expect(eventImage(second, 'hinamatsuri')).toBe(secondImage);
        expectLatestVisibility();
        expectBirthdayAndHinamatsuriInOrder();
    });

    it.each(['https://example.invalid/unknown-inari.webp', 'constructor'])('keeps the event details and default fox for unrecognized artwork key %s', (key) => {
        renderResult({ events: [{ ...birthday, imageKey: key as MimamoriInariEvent['imageKey'] }] });
        const card = container.querySelector('article');
        if (!card) {
            throw new Error('記念日カードがありません');
        }

        expect(writtenText(card)).toContain(birthday.displayName);
        expect(writtenText(card)).toMatch(/2026(?:年|[-/])0?2(?:月|[-/])0?3日?/u);
        expect(artworkReferences(card)).toEqual([defaultArt]);
    });

    it('stops at both card boundaries and navigates cards without visiting another page', () => {
        renderResult({ events: [birthday, setsubun, hinamatsuri] });
        const previous = resultButton('前へ');
        const next = resultButton('次へ');
        const region = carouselRegion();
        expect(region.contains(previous)).toBe(true);
        expect(region.contains(next)).toBe(true);
        expect(Array.from(container.querySelectorAll('button'), writtenText)).not.toContain('絵の動きを止める');

        expect(previous.disabled).toBe(true);
        expect(next.disabled).toBe(false);
        act(() => previous.click());
        expect(previous.disabled).toBe(true);
        expect(next.disabled).toBe(false);

        act(() => next.click());
        expect(previous.disabled).toBe(false);
        expect(next.disabled).toBe(false);
        act(() => next.click());
        expect(previous.disabled).toBe(false);
        expect(next.disabled).toBe(true);
        act(() => next.click());
        expect(previous.disabled).toBe(false);
        expect(next.disabled).toBe(true);
        act(() => previous.click());
        expect(next.disabled).toBe(false);
        act(() => previous.click());
        expect(previous.disabled).toBe(true);

        expect(visit).not.toHaveBeenCalled();
        expect(get).not.toHaveBeenCalled();
        expect(post).not.toHaveBeenCalled();
    });

    it('finishes a card turn within three seconds and still follows subsequent scrolling', () => {
        vi.useFakeTimers();
        const environment = mockCarouselEnvironment();
        renderResult({ events: [birthday, setsubun, hinamatsuri] });
        const region = carouselRegion();
        const next = resultButton('次へ');
        environment.setVisibility(region, true);
        expect(region.querySelector(pageTurn)).toBeNull();

        act(() => next.click());
        expect(region.querySelector(pageTurn)).not.toBeNull();
        act(() => { vi.advanceTimersByTime(3000); });
        expect(region.querySelector(pageTurn)).toBeNull();
        environment.setVisibility(region, false);
        environment.setVisibility(region, true);
        expect(region.querySelector(pageTurn)).toBeNull();

        const list = region.querySelector('ol');
        if (!list) {
            throw new Error('記念日カードの順序付きリストがありません');
        }
        vi.spyOn(list, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 200, 100));
        Array.from(list.children).forEach((card, index) => {
            vi.spyOn(card, 'getBoundingClientRect').mockReturnValue(new DOMRect((index - 2) * 200, 0, 200, 100));
        });
        act(() => { list.dispatchEvent(new Event('scroll')); });
        expect(next.disabled).toBe(true);
        expect(resultButton('前へ').disabled).toBe(false);
        expect(Array.from(list.querySelectorAll('h3'), (heading) => heading.textContent))
            .toEqual([birthday.displayName, setsubun.displayName, hinamatsuri.displayName]);
    });

    it.each(['offscreen', 'hidden', 'reduced', 'orientation'] as const)('ends an active turn on %s without replay', (reason) => {
        const environment = mockCarouselEnvironment();
        renderResult({ events: [birthday, hinamatsuri] });
        const region = carouselRegion();
        environment.setVisibility(region, true);
        act(() => resultButton('次へ').click());
        expect(region.querySelector(pageTurn)).not.toBeNull();

        const change = {
            offscreen: (value: boolean) => environment.setVisibility(region, true, !value),
            hidden: environment.setHidden,
            reduced: environment.setReduced,
            orientation: (value: boolean) => environment.setCompact(!value),
        }[reason];
        change(true);
        expect(region.querySelector(pageTurn)).toBeNull();
        change(false);
        expect(region.querySelector(pageTurn)).toBeNull();
        expect(resultButton('次へ').disabled).toBe(true);
        expectBirthdayAndHinamatsuriInOrder();
    });

    it('keeps card navigation available without animation when reduced motion is enabled', () => {
        const environment = mockCarouselEnvironment(true);
        renderResult({ events: [birthday, hinamatsuri] });
        const region = carouselRegion();
        environment.setVisibility(region, true);
        act(() => resultButton('次へ').click());
        expect(resultButton('次へ').disabled).toBe(true);
        expect(region.querySelector(pageTurn)).toBeNull();
        environment.setReduced(false);
        expect(region.querySelector(pageTurn)).toBeNull();
    });

    it('renders an empty state without synthetic event art or cards', () => {
        renderResult();

        const text = writtenText(container);
        expect(text).toContain('表示できる記念日はありません。');
        expect(text).not.toMatch(/(?:1年|一年)/u);
        expect(writtenText(container)).not.toContain(birthday.displayName);
        expect(artworkReferences().some((ref) => ref.includes('/events/'))).toBe(false);
    });
});
