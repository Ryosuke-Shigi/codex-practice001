// @vitest-environment jsdom

import { act, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { MimamoriInariEvent, MimamoriInariResultProps, MimamoriInariSupportEvent } from '../../../Pages/MimamoriInari/types';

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
    router: { get, post, visit },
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
    category: 'celebration',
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
    category: 'celebration',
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
    category: 'celebration',
    baseName: 'ひな祭り',
    displayName: '5かいめのひな祭り',
    date: '2026-03-03',
    daysUntil: 28,
    isToday: false,
    occurrence: 5,
    imageKey: 'hinamatsuri',
};

const birthRegistration: MimamoriInariSupportEvent = {
    id: 'birth_registration',
    eventKey: 'birth_registration',
    category: 'procedure',
    baseName: '出生届',
    displayName: '出生届',
    imageKey: 'procedure',
    dateKind: 'reference_date',
    referenceDate: '2026-02-13',
    periodStart: null,
    periodEnd: null,
    deadlineDate: null,
    daysUntil: 10,
    status: 'upcoming',
    guidance: '国内で生まれた場合の届出の目安です。',
    officialUrl: 'https://www.moj.go.jp/ONLINE/FAMILYREGISTER/5-1.html',
};

const healthInsurance: MimamoriInariSupportEvent = {
    ...birthRegistration,
    id: 'health_insurance',
    eventKey: 'health_insurance',
    baseName: '健康保険の加入',
    displayName: '健康保険の加入',
    dateKind: 'guidance_only',
    referenceDate: null,
    daysUntil: null,
    status: 'needs_confirmation',
    guidance: '加入先に手続き方法を確認してください。',
    officialUrl: 'https://www.mhlw.go.jp/stf/newpage_21539.html',
};

const healthCheck: MimamoriInariSupportEvent = {
    ...birthRegistration,
    id: 'health_check_1m',
    eventKey: 'health_check_1m',
    category: 'health_check',
    baseName: '1か月健診',
    displayName: '1か月健診',
    imageKey: 'health_check',
    dateKind: 'reference_period',
    referenceDate: null,
    periodStart: '2026-02-09',
    periodEnd: '2026-02-22',
    daysUntil: 6,
    guidance: '受診日や予約方法を市区町村や出産した医療機関で確認してください。',
    officialUrl: 'https://www.cfa.go.jp/policies/boshihoken/nyuyojikenshin',
};

const vaccination: MimamoriInariSupportEvent = {
    ...healthCheck,
    id: 'vaccination_bcg',
    eventKey: 'vaccination_bcg',
    category: 'vaccination',
    baseName: 'BCG予防接種',
    displayName: 'BCG予防接種',
    imageKey: 'vaccination',
    officialUrl: 'https://id-info.jihs.go.jp/immunization/schedule/currently/index.html',
};

const weaning: MimamoriInariSupportEvent = {
    ...healthCheck,
    id: 'preparation_weaning',
    eventKey: 'preparation_weaning',
    category: 'preparation',
    baseName: '離乳食の準備',
    displayName: '離乳食の準備',
    imageKey: 'weaning',
    officialUrl: 'https://www.cfa.go.jp/policies/boshihoken/junyuu',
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
            '/images/mimamoriinari/events/motion/birthday.svg?v=16',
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
        expect(text).toContain('これからの予定はありません');
        expect(text).not.toMatch(/(?:1年|一年)/u);
        expect(writtenText(container)).not.toContain(birthday.displayName);
        expect(artworkReferences().some((ref) => ref.includes('/events/'))).toBe(false);
    });
});

function cardHeadings() {
    return Array.from(container.querySelectorAll('article h3'), (heading) => writtenText(heading));
}

function cardNamed(name: string) {
    const card = Array.from(container.querySelectorAll('article'))
        .find((article) => article.querySelector('h3')?.textContent === name);
    if (!card) {
        throw new Error('指定したカードがありません: ' + name);
    }
    return card;
}

function selectCategory(label: string) {
    const filter = resultButton(label);
    act(() => {
        filter.focus();
        filter.click();
    });
    expect(filter.getAttribute('aria-pressed')).toBe('true');
    expect(document.activeElement).toBe(filter);
}

describe('MimamoriInari Result support cards and category filters', () => {
    it('starts with all six filters after the current age and before the cards', () => {
        renderResult({ events: [birthday] });
        const labels = ['すべて', 'お祝い', '手続き', '健診', '予防接種', '生活準備'];
        const filters = Array.from(container.querySelectorAll('button'))
            .filter((button) => labels.includes(writtenText(button)));

        expect(filters.map(writtenText)).toEqual(labels);
        expect(filters.map((button) => button.getAttribute('aria-pressed')))
            .toEqual(['true', 'false', 'false', 'false', 'false', 'false']);
        const heading = container.querySelector('h2');
        const age = Array.from(container.querySelectorAll('p')).find((p) => writtenText(p) === '4歳0か月');
        if (!heading || !age) {
            throw new Error('結果の見出しと年齢が揃っていません');
        }
        expect(heading.compareDocumentPosition(filters[0]) & Node.DOCUMENT_POSITION_FOLLOWING).not.toBe(0);
        expect(age.compareDocumentPosition(filters[0]) & Node.DOCUMENT_POSITION_FOLLOWING).not.toBe(0);
        expect(filters[5].compareDocumentPosition(cardNamed(birthday.displayName)) & Node.DOCUMENT_POSITION_FOLLOWING).not.toBe(0);
    });

    it('filters in server order without a data request and omits controls for one card', () => {
        const fetch = vi.fn<typeof window.fetch>();
        vi.stubGlobal('fetch', fetch);
        const events = [healthInsurance, birthday, healthCheck, birthRegistration, vaccination, hinamatsuri, weaning];
        renderResult({ events });
        expect(cardHeadings()).toEqual(events.map(({ displayName }) => displayName));

        const selections = [
            ['お祝い', [birthday, hinamatsuri]],
            ['手続き', [healthInsurance, birthRegistration]],
            ['健診', [healthCheck]],
            ['予防接種', [vaccination]],
            ['生活準備', [weaning]],
            ['すべて', events],
        ] as const;

        for (const [label, expectedCards] of selections) {
            selectCategory(label);
            expect(cardHeadings()).toEqual(expectedCards.map(({ displayName }) => displayName));
            if (expectedCards.length === 1) {
                const controls = Array.from(carouselRegion().querySelectorAll('button'), writtenText);
                expect(controls).not.toContain('前へ');
                expect(controls).not.toContain('次へ');
            }
        }

        expect(visit).not.toHaveBeenCalled();
        expect(get).not.toHaveBeenCalled();
        expect(post).not.toHaveBeenCalled();
        expect(fetch).not.toHaveBeenCalled();
    });

    it('keeps the current card ID when its position changes and resets a different category of equal size', () => {
        mockCarouselEnvironment(true);
        const laterCheck: MimamoriInariSupportEvent = {
            ...healthCheck,
            id: 'health_check_3_6m',
            eventKey: 'health_check_3_6m',
            baseName: '3〜6か月健診',
            displayName: '3〜6か月健診',
        };
        const events = [birthRegistration, birthday, healthCheck, healthInsurance, laterCheck];
        renderResult({ events });

        const list = carouselRegion().querySelector('ol');
        if (!list) {
            throw new Error('記念日カードの順序付きリストがありません');
        }
        const currentIndex = events.findIndex(({ id }) => id === healthInsurance.id);
        vi.spyOn(list, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 200, 100));
        Array.from(list.children).forEach((item, index) => {
            vi.spyOn(item, 'getBoundingClientRect').mockReturnValue(new DOMRect((index - currentIndex) * 200, 0, 200, 100));
        });
        act(() => { list.dispatchEvent(new Event('scroll')); });
        expect(resultButton('前へ').disabled).toBe(false);
        expect(resultButton('次へ').disabled).toBe(false);

        selectCategory('手続き');
        expect(cardHeadings()).toEqual([birthRegistration.displayName, healthInsurance.displayName]);
        expect(resultButton('前へ').disabled).toBe(false);
        expect(resultButton('次へ').disabled).toBe(true);

        selectCategory('健診');
        expect(cardHeadings()).toEqual([healthCheck.displayName, laterCheck.displayName]);
        expect(resultButton('前へ').disabled).toBe(true);
        expect(resultButton('次へ').disabled).toBe(false);
    });

    it('shows the empty message and no carousel controls in a category with no cards', () => {
        renderResult({ events: [birthday, hinamatsuri] });
        selectCategory('予防接種');

        const region = carouselRegion();
        expect(cardHeadings()).toEqual([]);
        expect(writtenText(region)).toContain('これからの予定はありません');
        const controls = Array.from(region.querySelectorAll('button'), writtenText);
        expect(controls).not.toContain('前へ');
        expect(controls).not.toContain('次へ');

        selectCategory('すべて');
        expect(cardHeadings()).toEqual([birthday.displayName, hinamatsuri.displayName]);
        expect(resultButton('前へ').disabled).toBe(true);
    });

    it('keeps both procedure cards with shared artwork and renders a reference date and undated guidance', () => {
        renderResult({ events: [healthInsurance, birthRegistration] });
        expect(cardHeadings()).toEqual([healthInsurance.displayName, birthRegistration.displayName]);

        const reference = cardNamed(birthRegistration.displayName);
        expect(writtenText(reference)).toContain('2026年2月13日頃');
        expect(writtenText(reference)).toMatch(/目安まで(?:あと)?10日/u);
        expect(writtenText(reference)).not.toContain('期限');
        expect(reference.querySelector('a')?.getAttribute('href')).toBe(birthRegistration.officialUrl);

        const guidance = cardNamed(healthInsurance.displayName);
        expect(writtenText(guidance)).toContain(healthInsurance.guidance);
        expect(writtenText(guidance)).not.toMatch(/(?:null|undefined|NaN|あと[0-9]+日|[0-9]{4}年)/u);
        expect(guidance.querySelector('a')?.getAttribute('href')).toBe(healthInsurance.officialUrl);
        for (const card of [reference, guidance]) {
            const link = card.querySelector('a');
            expect(link?.target).toBe('_blank');
            expect(link?.relList.contains('noopener')).toBe(true);
            expect(link?.relList.contains('noreferrer')).toBe(true);
        }
        expect(eventImage(reference, 'procedure')).not.toBeNull();
        expect(eventImage(guidance, 'procedure')).not.toBeNull();
    });

    it('shows the reference-day message only on the reference day', () => {
        renderResult({
            asOfDate: '2026-02-13',
            events: [{ ...birthRegistration, daysUntil: 0, status: 'upcoming' }],
        });
        const onReferenceDay = writtenText(cardNamed(birthRegistration.displayName));

        const guidance = 'まだ届け出ていない場合は、市区町村の戸籍窓口へ確認してください。';
        renderResult({
            asOfDate: '2026-02-14',
            events: [{ ...birthRegistration, daysUntil: null, status: 'needs_confirmation', guidance }],
        });
        const afterReferenceDay = writtenText(cardNamed(birthRegistration.displayName));

        expect(afterReferenceDay).toContain(guidance);
        expect(afterReferenceDay).not.toMatch(/本日が目安です|目安まであと[0-9]+日/u);
        expect(onReferenceDay).toContain('2026年2月13日頃');
        expect(onReferenceDay).not.toContain('本日が期限です');
        expect(onReferenceDay).toContain('本日が目安です');
    });

    it('shows an upcoming period and switches to the in-period message from the server', () => {
        renderResult({ events: [healthCheck] });
        const upcoming = writtenText(cardNamed(healthCheck.displayName));
        expect(upcoming).toMatch(/2026年2月9日[〜～–－-](?:2026年)?2月22日頃/u);
        expect(upcoming).toMatch(/開始まで(?:あと)?6日/u);
        expect(upcoming).not.toContain('対象期間です');

        renderResult({
            asOfDate: '2026-02-22',
            events: [{ ...healthCheck, status: 'in_period', daysUntil: null }],
        });
        const active = writtenText(cardNamed(healthCheck.displayName));
        expect(active).toContain('対象期間です');
        expect(active).not.toMatch(/(?:開始まで|あと[0-9]+日|null|undefined|NaN)/u);
    });

    it('shows the baby visit period end and guidance when no period start is published', () => {
        const babyVisit: MimamoriInariSupportEvent = {
            ...healthCheck,
            id: 'baby_visit',
            eventKey: 'baby_visit',
            category: 'procedure',
            baseName: '赤ちゃん訪問',
            displayName: '赤ちゃん訪問',
            imageKey: 'procedure',
            periodStart: null,
            periodEnd: '2027-03-23',
            daysUntil: null,
            status: 'in_period',
            guidance: '生後4か月頃までが訪問の目安です。日程は市区町村で確認してください。',
            officialUrl: 'https://www.cfa.go.jp/policies/kokoseido/sukusuku',
        };
        renderResult({ asOfDate: '2026-11-30', events: [babyVisit] });

        const text = writtenText(cardNamed(babyVisit.displayName));
        expect(text).toContain('2027年3月23日頃');
        expect(text).toContain(babyVisit.guidance);
        expect(text).not.toMatch(/(?:null|undefined|NaN|2026年|期限)/u);
    });

    it('labels a supplied deadline as a deadline without making it a reference date', () => {
        const notice: MimamoriInariSupportEvent = {
            ...birthRegistration,
            id: 'synthetic_deadline',
            baseName: '期限のある案内',
            displayName: '期限のある案内',
            dateKind: 'deadline',
            referenceDate: null,
            deadlineDate: '2026-02-15',
            daysUntil: 12,
            guidance: '案内を確認してください。',
        };
        renderResult({ events: [notice] });

        const text = writtenText(cardNamed(notice.displayName));
        expect(text).toContain('2026年2月15日');
        expect(text).toMatch(/期限まで(?:あと)?12日/u);
        expect(text).not.toContain('頃');
    });
});
