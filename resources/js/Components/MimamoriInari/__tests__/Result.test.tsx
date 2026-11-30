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
    vi.unstubAllGlobals();
});

function renderResult(props: Partial<MimamoriInariResultProps> = {}) {
    act(() => root.render(<Result {...initialProps} {...props} />));
}

function writtenText(element: Element): string {
    return element.textContent?.replace(/\s+/gu, '') ?? '';
}

function artworkReferences(scope: ParentNode = container) {
    return Array.from(scope.querySelectorAll('img, use'), (element) => (
        element.getAttribute('src')
        ?? element.getAttribute('href')
        ?? element.getAttribute('xlink:href')
        ?? ''
    ));
}

function sceneReferences(card: Element) {
    return Array.from(card.querySelectorAll('svg use'), (element) => (
        element.getAttribute('href') ?? element.getAttribute('xlink:href') ?? ''
    ));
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

    return (card: Element, ...visibility: boolean[]) => {
        const observation = Array.from(observations).find(([target]) => card.contains(target));
        if (!observation) {
            throw new Error('カードの表示範囲を監視していません');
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
        const heading = Array.from(container.querySelectorAll('h2, [role="heading"]'))
            .find((element) => writtenText(element) === 'これからの記念日');
        expect(heading).toBeDefined();
        expect(document.activeElement).toBe(heading);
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
            expect(
                artworkReferences().some(
                    (ref) => ref.split('#')[0] === `/images/mimamoriinari/events/${imageKey}.svg`,
                ),
            ).toBe(true);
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

    it('shows the result title in the app illustration and focuses the semantic heading', () => {
        renderResult();

        const title = 'これからの記念日';
        const svgLabels = Array.from(container.querySelectorAll('svg text'));
        const appLabel = svgLabels.find((label) => writtenText(label) === 'みまもりイナリ');
        const resultLabels = svgLabels.filter((label) => writtenText(label) === title);
        expect(resultLabels).toHaveLength(1);

        const titleSvg = resultLabels[0].closest('svg');
        expect(titleSvg).toBeTruthy();
        expect(titleSvg).toBe(appLabel?.closest('svg'));
        expect(titleSvg?.closest('[aria-hidden="true"]')).toBeTruthy();

        const headings = Array.from(container.querySelectorAll('h2'))
            .filter((heading) => writtenText(heading) === title);
        expect(headings).toHaveLength(1);
        expect(headings[0].closest('svg, [hidden], [aria-hidden="true"]')).toBeNull();
        expect(headings[0].tabIndex).toBe(-1);
        expect(document.activeElement).toBe(headings[0]);

        const age = Array.from(container.querySelectorAll('p'))
            .find((element) => writtenText(element) === '4歳0か月');
        if (!age || !titleSvg) {
            throw new Error('結果の見出しと年齢が揃っていません');
        }
        expect(age.closest('svg')).toBeNull();
        expect(titleSvg.compareDocumentPosition(age) & Node.DOCUMENT_POSITION_FOLLOWING).not.toBe(0);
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
        expect(artworkReferences().some((ref) => /\/events\/(?:setsubun|tsukimi)\.svg/u.test(ref))).toBe(false);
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
        finishArtworkLoads();

        const cards = Array.from(container.querySelectorAll('article'));
        expect(cards).toHaveLength(imageKeys.length);
        for (const [index, key] of imageKeys.entries()) {
            const card = cards[index];
            expect(writtenText(card)).toContain(key);
            const paths = new Set(sceneReferences(card)
                .filter((reference) => reference.includes('/events/'))
                .map((reference) => reference.split('#')[0]));
            expect([...paths]).toEqual([`/images/mimamoriinari/events/${key}.svg`]);
        }
    });

    it('starts event artwork requests on first view and keeps ordered card details on load and error', () => {
        const setCardVisibility = mockCardVisibility();
        const firstPath = '/images/mimamoriinari/events/birthday.svg';
        const secondPath = '/images/mimamoriinari/events/hinamatsuri.svg';
        const loading = 'イラストを読み込んでいます…';

        renderResult({ events: [birthday, hinamatsuri] });
        expectBirthdayAndHinamatsuriInOrder();
        const [first, second] = Array.from(container.querySelectorAll('article'));
        expect(artworkReferences(first).some((path) => path.includes('/events/'))).toBe(false);
        expect(artworkReferences(second).some((path) => path.includes('/events/'))).toBe(false);

        setCardVisibility(first, false);
        expect(artworkReferences(first).some((path) => path.includes('/events/'))).toBe(false);
        setCardVisibility(first, true);
        const firstImage = first.querySelector(`img[src="${firstPath}"]`);
        if (!firstImage) {
            throw new Error('表示されたカードのイラストが読み込みを開始しません');
        }
        const art = firstImage.closest('[aria-hidden="true"]');
        expect(art?.textContent).toContain(loading);
        expect(first.querySelector('[aria-live], [role="status"], [role="alert"]')).toBeNull();
        expect(sceneReferences(first).some((path) => path.startsWith(firstPath))).toBe(false);
        expect(artworkReferences(second).some((path) => path.includes('/events/'))).toBe(false);

        setCardVisibility(first, false);
        expect(first.querySelector(`img[src="${firstPath}"]`)).toBe(firstImage);
        setCardVisibility(first, true);
        expect(first.querySelector(`img[src="${firstPath}"]`)).toBe(firstImage);
        act(() => { firstImage.dispatchEvent(new Event('load')); });
        expect(sceneReferences(first)).toEqual([`${firstPath}#scene-base`, `${firstPath}#scene-motion`]);
        expect(writtenText(first)).not.toContain(loading);
        expectBirthdayAndHinamatsuriInOrder();

        setCardVisibility(second, true);
        const secondImage = second.querySelector(`img[src="${secondPath}"]`);
        if (!secondImage) {
            throw new Error('表示された二枚目のイラストが読み込みを開始しません');
        }
        act(() => { secondImage.dispatchEvent(new Event('error')); });
        expect(artworkReferences(second)).toEqual(['/images/mimamoriinari/mascot/inari-default.svg']);
        expect(writtenText(second)).not.toContain(loading);
        expectBirthdayAndHinamatsuriInOrder();
    });

    it('starts requests for any visible record and uses each card’s latest visibility after load', () => {
        const setCardVisibility = mockCardVisibility();
        renderResult({ events: [birthday, hinamatsuri] });
        expectBirthdayAndHinamatsuriInOrder();
        const [first, second] = Array.from(container.querySelectorAll('article'));
        const firstPath = '/images/mimamoriinari/events/birthday.svg';
        const secondPath = '/images/mimamoriinari/events/hinamatsuri.svg';

        setCardVisibility(first, false, true);
        setCardVisibility(second, true, false);
        expect(first.querySelector(`img[src="${firstPath}"]`)).not.toBeNull();
        expect(second.querySelector(`img[src="${secondPath}"]`)).not.toBeNull();

        function expectLatestVisibility() {
            expect(first.querySelector('[data-in-view]')?.getAttribute('data-in-view')).toBe('true');
            expect(second.querySelector('[data-in-view]')?.getAttribute('data-in-view')).toBe('false');
        }

        expectLatestVisibility();
        setCardVisibility(first);
        setCardVisibility(second);
        expectLatestVisibility();

        finishArtworkLoads();
        expect(sceneReferences(first)).toEqual([`${firstPath}#scene-base`, `${firstPath}#scene-motion`]);
        expect(sceneReferences(second)).toEqual([`${secondPath}#scene-base`, `${secondPath}#scene-motion`]);
        expectLatestVisibility();
        expectBirthdayAndHinamatsuriInOrder();
    });

    it('keeps the event details and default fox when the artwork key is unrecognized', () => {
        const garbledKey = 'https://example.invalid/unknown-inari.svg' as MimamoriInariEvent['imageKey'];
        renderResult({ events: [{ ...birthday, imageKey: garbledKey }] });
        const card = container.querySelector('article');
        if (!card) {
            throw new Error('記念日カードがありません');
        }

        expect(writtenText(card)).toContain(birthday.displayName);
        expect(writtenText(card)).toMatch(/2026(?:年|[-/])0?2(?:月|[-/])0?3日?/u);
        expect(artworkReferences(card)).toEqual(['/images/mimamoriinari/mascot/inari-default.svg']);
    });

    it('stops at both card boundaries and toggles motion without visiting another page', () => {
        renderResult({ events: [birthday, setsubun, hinamatsuri] });
        const previous = resultButton('前へ');
        const next = resultButton('次へ');
        const motion = resultButton('絵の動きを止める');
        const region = motion.closest('section');
        expect(region?.getAttribute('aria-label')).toBe('記念日の一覧');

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

        expect(motion.getAttribute('aria-pressed')).toBe('false');
        expect(region?.getAttribute('data-motion-paused')).toBe('false');
        act(() => motion.click());
        expect(motion.getAttribute('aria-pressed')).toBe('true');
        expect(region?.getAttribute('data-motion-paused')).toBe('true');
        act(() => motion.click());
        expect(motion.getAttribute('aria-pressed')).toBe('false');
        expect(region?.getAttribute('data-motion-paused')).toBe('false');

        expect(visit).not.toHaveBeenCalled();
        expect(get).not.toHaveBeenCalled();
        expect(post).not.toHaveBeenCalled();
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
