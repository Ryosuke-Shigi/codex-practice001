// @vitest-environment jsdom

// @ts-expect-error Vitest runs in Node while the application tsconfig omits Node ambient types.
import { readFileSync } from 'node:fs';
import { act, type ComponentProps } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AxiosHeaders } from 'axios';

import LinksLauncherView from './LinksLauncherView';
import type { LinksLauncherPageProps } from './types';

type VisitOptionsFixture = {
    headers?: Record<string, string>;
    onStart?: (visit: { url: URL; method: 'get'; headers: Record<string, string> }) => void;
    onFinish?: () => void;
    onCancel?: () => void;
};

type InvalidResponseFixture = {
    config: { url: string; method: string; headers: AxiosHeaders };
    headers: AxiosHeaders;
    status: number;
};

type InvalidListener = (event: CustomEvent<{ response: InvalidResponseFixture }>) => boolean | void;

const inertia = vi.hoisted(() => ({
    visit: vi.fn<(url: string, options?: VisitOptionsFixture) => void>(),
    replace: vi.fn<(options: { url: string }) => void>(),
    remembered: new Map<string | undefined, unknown>(),
    invalidListeners: new Set<InvalidListener>(),
}));

vi.mock('@inertiajs/react', () => ({
    Head: () => null,
    Link: ({ children, replace, ...props }: ComponentProps<'a'> & { replace?: boolean }) =>
        <a {...props} data-replace={replace}>{children}</a>,
    router: {
        visit: inertia.visit,
        replace: inertia.replace,
        remember: (value: unknown, key?: string) => inertia.remembered.set(key, value),
        restore: (key?: string) => inertia.remembered.get(key),
        on: (event: string, listener: InvalidListener) => {
            if (event !== 'invalid') {
                return () => undefined;
            }
            inertia.invalidListeners.add(listener);
            return () => { inertia.invalidListeners.delete(listener); };
        },
    },
    usePage: () => ({ url: window.location.pathname + window.location.search }),
}));

type VisibleLink = LinksLauncherPageProps['linkList']['links'][number];

const firstKey = 'd65d315a-5898-4472-ab84-f110f1108138';
const secondKey = '167e7070-2ee9-4cb0-abb1-47e24ec65470';
const thirdKey = '723cda62-4e63-4403-8206-bfed1bee1a4d';
const launcherKey = '839ef2e9-2997-4cc8-8612-3a2f42005163';
const launcherUrl = '/links-launchers/' + launcherKey;
const linksLauncherStyles = readFileSync('resources/js/Components/LinksLauncher/linksLauncher.css', 'utf8');

let host: HTMLDivElement;
let root: Root;

function makeLink(
    linkKey: string,
    title: string,
    destinationUrl: string | null,
    displayOverrides: Partial<VisibleLink['displayValues']> = {},
): VisibleLink {
    return {
        linkKey,
        destinationUrl,
        displayValues: {
            title,
            description: null,
            selectionDisplayType: 'sphere',
            selectionImageSource: null,
            selectionImagePosterSource: null,
            sphereColor: '#4ade80',
            sphereShadowColor: 'rgba(74, 222, 128, 0.38)',
            iconImageSource: null,
            lucideIconName: 'Link',
            backgroundColor: '#12201c',
            backgroundImageSource: null,
            backgroundImagePosterSource: null,
            backgroundImageEntranceAnimationName: null,
            backgroundEffectName: null,
            accentColor: '#fbbf24',
            textColor: '#f7fee7',
            ...displayOverrides,
        },
    };
}

function render(
    links: readonly VisibleLink[],
    selectedLinkKey: string | null = null,
    topUrl = '/fixture-site/top',
    linksLauncherKey = launcherKey,
    initialPresentation?: string,
    parentUrl?: string,
) {
    act(() =>
        root.render(
            <LinksLauncherView
                linksLauncher={{
                    linksLauncherKey,
                    initialPresentation,
                    title: null,
                    description: null,
                }}
                selectedLinkKey={selectedLinkKey}
                linkList={{ links }}
                navigation={{ topUrl, parentUrl }}
            />,
        ),
    );
}

function findButton(name: string): HTMLButtonElement | null {
    return Array.from(host.querySelectorAll('button')).find((button) => {
        if (button.closest('[aria-hidden="true"]') !== null) {
            return false;
        }
        const labelId = button.getAttribute('aria-labelledby');
        const referencedLabel = labelId === null
            ? null
            : document.getElementById(labelId)?.textContent;
        const label = referencedLabel ?? button.getAttribute('aria-label') ?? button.textContent;
        return label?.trim() === name;
    }) ?? null;
}

function getButton(name: string): HTMLButtonElement {
    const button = findButton(name);
    if (button === null) {
        throw new Error('ボタンが見つかりません: ' + name);
    }
    return button;
}

function click(button: HTMLButtonElement) {
    act(() => button.click());
}

function modeSwitch(): HTMLButtonElement {
    return getButton('表示方式を切り替える');
}

function getSelectionStage(): HTMLElement {
    const stage = host.querySelector<HTMLElement>('[role="group"][aria-label="リンクの選択"]');
    if (stage === null) {
        throw new Error('リンクの選択領域が見つかりません。');
    }
    return stage;
}

function activateByKey(button: HTMLButtonElement, key: 'Enter' | ' ') {
    act(() => {
        button.focus();
        const keydown = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true });
        const keyup = new KeyboardEvent('keyup', { key, bubbles: true, cancelable: true });
        const canActivate = button.dispatchEvent(keydown);

        // jsdomはbuttonの既定clickを発行しないため、未キャンセルの既定動作だけを補う。
        if (key === 'Enter' && canActivate) {
            button.click();
        }
        const canActivateOnRelease = button.dispatchEvent(keyup);
        if (key === ' ' && canActivate && canActivateOnRelease) {
            button.click();
        }
    });
}

function lastSelectedUrl(): URL {
    const call = inertia.replace.mock.lastCall;
    if (call === undefined) {
        throw new Error('選択URLの置き換えが呼ばれていません。');
    }
    return new URL(call[0].url, window.location.origin);
}

function prefersReducedMotion(value: boolean) {
    const listeners = new Set<() => void>();
    vi.stubGlobal('matchMedia', vi.fn((query: string) => ({
        media: query,
        matches: query === '(prefers-reduced-motion: reduce)' && value,
        addEventListener: (_type: string, listener: () => void) => { listeners.add(listener); },
        removeEventListener: (_type: string, listener: () => void) => { listeners.delete(listener); },
        addListener: vi.fn(),
        removeListener: vi.fn(),
    })));

    return (reduced: boolean) => {
        value = reduced;
        act(() => listeners.forEach((listener) => listener()));
    };
}

function controlAnimationFrames() {
    const frames = new Map<number, FrameRequestCallback>();
    let nextFrame = 0;
    vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
        const frame = ++nextFrame;
        frames.set(frame, callback);
        return frame;
    });
    vi.stubGlobal('cancelAnimationFrame', (frame: number) => { frames.delete(frame); });

    return {
        step(time: number) {
            const pending = [...frames.values()];
            frames.clear();
            act(() => pending.forEach((callback) => callback(time)));
        },
        pending: () => frames.size,
    };
}

function orbitX(buttonName: string): number {
    return Number.parseFloat(getButton(buttonName).style.getPropertyValue('--links-launcher-orbit-x'));
}

function measuredOrbitX(buttonName: string): string {
    return getButton(buttonName).style.getPropertyValue('--links-launcher-orbit-offset-x');
}

function makeMeasuredCarouselLinks() {
    return Array.from({ length: 8 }, (_, index) => makeLink(
        '00000000-0000-4000-8000-' + String(index + 1).padStart(12, '0'),
        '計測対象' + (index + 1),
        '/works/' + (index + 1),
    ));
}

function controlCarouselMeasurements(initialWidth = 544) {
    let width = initialWidth;
    const height = 95.8125;
    const left = 12;
    const top = 48;
    const stageBounds = vi.fn(() => new DOMRect(left, top, width, width > 0 ? height : 0));
    const observers: TestResizeObserver[] = [];

    class TestResizeObserver implements ResizeObserver {
        readonly observe = vi.fn<ResizeObserver['observe']>();
        readonly unobserve = vi.fn<ResizeObserver['unobserve']>();
        readonly disconnect = vi.fn<ResizeObserver['disconnect']>();

        constructor(private readonly callback: ResizeObserverCallback) {
            observers.push(this);
        }

        notify() {
            act(() => this.callback([], this));
        }
    }

    vi.stubGlobal('ResizeObserver', TestResizeObserver);
    const getBounds = HTMLElement.prototype.getBoundingClientRect;
    const bounds = vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
        if (this.classList.contains('links-launcher-carousel')) {
            return stageBounds();
        }
        if (this.classList.contains('links-launcher-arrow')) {
            const offsetX = this.classList.contains('links-launcher-arrow--next') ? width - 44 : 0;
            return new DOMRect(left + offsetX, top + height - 51, 44, 44);
        }
        return getBounds.call(this);
    });
    const getStyle = window.getComputedStyle.bind(window);
    const computed = vi.spyOn(window, 'getComputedStyle').mockImplementation((element, pseudo) => {
        if (!element.classList.contains('links-launcher-orbit-measurement-values')) {
            return getStyle(element, pseudo);
        }
        return Object.assign(document.createElement('span').style, {
            width: `${width / 2 - 30}px`,
            height: '17.90625px',
            top: '43.90625px',
            paddingTop: '4px',
            paddingRight: '8px',
            paddingBottom: '44px',
            paddingLeft: '18.75px',
        });
    });

    return {
        observers,
        stageBounds,
        setWidth(nextWidth: number) { width = nextWidth; },
        restore() {
            computed.mockRestore();
            bounds.mockRestore();
        },
    };
}

function getDescriptionRegion(): HTMLElement {
    const region = Array.from(host.querySelectorAll<HTMLElement>('[role="region"], section:not([role])'))
        .find((element) => {
            const labelId = element.getAttribute('aria-labelledby');
            const label = labelId === null
                ? element.getAttribute('aria-label')
                : document.getElementById(labelId)?.textContent;
            return label === '選択中のリンクの説明';
        });
    if (region === undefined) {
        throw new Error('選択中のリンクの説明領域が見つかりません。');
    }
    return region;
}

function swipeAcross(target: Element) {
    const start = new Event('touchstart', { bubbles: true });
    Object.defineProperty(start, 'touches', { value: [{ clientX: 240, clientY: 100 }] });
    const end = new Event('touchend', { bubbles: true });
    Object.defineProperty(end, 'changedTouches', { value: [{ clientX: 115, clientY: 180 }] });
    act(() => {
        target.dispatchEvent(start);
        target.dispatchEvent(end);
    });
}

function hasRenderedAsset(url: string): boolean {
    const renderedImage = Array.from(host.querySelectorAll('img[src]'))
        .some((image) => image.getAttribute('src') === url);
    const styledBackground = Array.from(host.querySelectorAll<HTMLElement>('[style]'))
        .some((element) => element.style.cssText.includes(url));
    return renderedImage || styledBackground;
}

const htmlDestination = '/ordinary-document?tab=details#details';

type UnrelatedHtmlResponseFixture = {
    name: string;
    visitHeaders?: 'absent' | 'different';
    pathname?: string;
    method?: string;
    status?: number;
    contentType?: string;
};

const unrelatedHtmlResponses: UnrelatedHtmlResponseFixture[] = [
    { name: 'no visit identification', visitHeaders: 'absent' },
    { name: 'a different visit to the same URL', visitHeaders: 'different' },
    { name: 'a different request URL', pathname: '/another-document' },
    { name: 'a non-GET request', method: 'post' },
    { name: 'an HTTP error', status: 404 },
    { name: 'a JSON response', contentType: 'application/json' },
];

function startHtmlVisit() {
    // jsdomで実際のlocation.assignの結果を観測するため、同じ文書のフラグメントを使う。
    window.history.replaceState(null, '', '/ordinary-document?tab=details');
    render([makeLink(firstKey, '通常の文書へ進む', htmlDestination)]);
    click(getButton('通常の文書へ進む'));

    const visitCall = inertia.visit.mock.lastCall;
    if (visitCall === undefined) {
        throw new Error('保存URLへのInertia visitが呼ばれていません。');
    }
    const [destination, options] = visitCall;
    const url = new URL(destination, window.location.origin);
    const headers = options?.headers ?? {};
    act(() => options?.onStart?.({ url, method: 'get', headers }));

    const requestUrl = new URL(url);
    requestUrl.hash = '';
    return {
        destination,
        options,
        response: {
            config: { url: requestUrl.href, method: 'get', headers: new AxiosHeaders(headers) },
            headers: new AxiosHeaders({ 'content-type': 'text/html; charset=UTF-8' }),
            status: 200,
        },
    };
}

function dispatchInvalidResponse(response: InvalidResponseFixture) {
    const event = new CustomEvent('inertia:invalid', {
        cancelable: true,
        detail: { response },
    });
    act(() => {
        for (const listener of Array.from(inertia.invalidListeners)) {
            if (listener(event) === false) {
                event.preventDefault();
            }
        }
    });
    return event;
}

describe('LinksLauncherView', () => {
    beforeEach(() => {
        vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
        prefersReducedMotion(false);
        window.history.replaceState(null, '', launcherUrl);
        host = document.createElement('div');
        document.body.appendChild(host);
        root = createRoot(host);
        inertia.visit.mockReset();
        inertia.replace.mockReset();
        inertia.remembered.clear();
        inertia.invalidListeners.clear();
    });

    afterEach(() => {
        act(() => root.unmount());
        vi.useRealTimers();
        host.remove();
        window.history.replaceState(null, '', '/');
        vi.unstubAllGlobals();
    });

    it('keeps circular hit areas for mixed carousel faces used by the layout solver', () => {
        const style = document.createElement('style');
        style.textContent = linksLauncherStyles;
        document.head.append(style);
        try {
            const shapes = ['square', 'card', 'none'] as const;
            const links = [firstKey, secondKey, thirdKey].map((key, index) => makeLink(key, shapes[index], '/test', {
                button: { shape: shapes[index], content: 'text', label: shapes[index] },
            }));
            render(links, firstKey);
            for (const shape of shapes) {
                const button = getButton(shape);
                expect(window.getComputedStyle(button).borderRadius).toBe('50%');
                expect(window.getComputedStyle(button.querySelector('[data-shape]')!).pointerEvents).toBe('none');
            }
        } finally {
            style.remove();
        }
    });

    it.each(['carousel', 'single'])('renders mixed button shapes, labels and selection focus in %s', (mode) => {
        prefersReducedMotion(true);
        const links = [
            makeLink(firstKey, '作品の説明', '/enter', {
                button: { shape: 'none', content: 'text', label: 'ENTER' },
            }),
            makeLink(secondKey, '画像', null, {
                selectionDisplayType: 'image', selectionImageSource: '/main.gif', selectionImagePosterSource: '/still.png',
                button: { shape: 'square', content: null, label: '静止画像' },
            }),
            makeLink(thirdKey, '案内', '/guide', {
                iconImageSource: '/guide.svg', button: { shape: 'card', content: 'both', label: '案内を読む' },
            }),
        ];
        render(links, firstKey, undefined, undefined, mode);
        const enter = getButton('ENTER');
        expect(enter.textContent).toBe('ENTER');
        expect(enter.querySelector('img, svg, .links-launcher-sphere, .links-launcher-glass')).toBeNull();
        expect(enter.querySelector('[data-shape="none"]')).not.toBeNull();
        expect(document.activeElement).toBe(enter);
        expect(host.textContent).toContain('作品の説明');

        click(getButton(mode === 'carousel' ? '静止画像' : '次のリンク'));
        const image = getButton('静止画像');
        expect(document.activeElement).toBe(image);
        expect(image.querySelector('[data-shape="square"] img')?.getAttribute('src')).toBe('/still.png');
        expect(image.closest('.links-launcher-stage--image')).toBeNull();
        expect(image.getAttribute('aria-disabled')).toBe('true');
        activateByKey(image, 'Enter');
        expect(inertia.visit).not.toHaveBeenCalled();
        act(() => image.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true })));
        const card = getButton('案内を読む');
        expect(document.activeElement).toBe(card);
        expect(card.querySelector('[data-shape="card"] img')?.getAttribute('src')).toBe('/guide.svg');
        expect(card.textContent).toBe('案内を読む');
        expect(inertia.replace).toHaveBeenCalledTimes(2);
        activateByKey(card, ' ');
        expect(inertia.visit).toHaveBeenCalledTimes(1);
    });

    it.each(['carousel', 'single'])('keeps accessible icon names and image fallback in %s', (mode) => {
        prefersReducedMotion(true);
        render([makeLink(firstKey, '元の題名', '/icon', {
            button: { shape: 'sphere', content: 'icon', label: 'アイコンを開く' },
        })], firstKey, undefined, undefined, mode);
        const icon = getButton('アイコンを開く');
        expect(icon.querySelector('svg[aria-hidden="true"]')).not.toBeNull();
        expect(icon.textContent).toBe('');
        render([makeLink(firstKey, '画像の題名', '/image', {
            selectionDisplayType: 'image', selectionImageSource: '/animated.gif',
            button: { shape: 'card', content: null, label: '画像の題名' },
        })], firstKey, undefined, undefined, mode);
        expect(getButton('画像の題名').textContent).toBe('画像の題名');
        expect(host.querySelector('img')).toBeNull();
    });

    it('offers a configured parent on direct entry without requiring a previous history entry', () => {
        render([], null, '/', launcherKey, 'carousel', '/parent');

        expect(host.querySelector('.links-launcher-back')?.getAttribute('href')).toBe('/parent');
        expect(host.querySelector('.links-launcher-back')?.getAttribute('data-replace')).toBe('true');
        expect(host.querySelector('.links-launcher-top')?.getAttribute('href')).toBe('/');
    });

    it('offers the site-provided TOP on a direct empty untitled launcher without inventing history Back', () => {
        render([]);

        const top = host.querySelector<HTMLAnchorElement>('a');
        expect(top?.textContent).toBe('TOPへ');
        expect(top?.getAttribute('href')).toBe('/fixture-site/top');
        expect(findButton('戻る')).toBeNull();
    });

    it('keeps site TOP separate from the previous-history Back action', () => {
        inertia.remembered.set('LinksLauncher:arrival', { url: launcherUrl });
        render([makeLink(firstKey, '最初', '/projects/logs')], null, '/another-site/top');

        expect(host.querySelector('a')?.getAttribute('href')).toBe('/another-site/top');
        const back = vi.spyOn(window.history, 'back').mockImplementation(() => undefined);
        try {
            click(getButton('戻る'));
            expect(back).toHaveBeenCalledTimes(1);
            expect(inertia.visit).not.toHaveBeenCalled();
        } finally {
            back.mockRestore();
        }
    });

    it('omits Back only when the saved source matches the configured site TOP', () => {
        const topUrl = '/fixture-site/top';
        const links = [makeLink(firstKey, '最初', '/projects/logs')];
        inertia.remembered.set('LinksLauncher:arrival', { url: launcherUrl, sourceUrl: topUrl });

        render(links, null, topUrl);
        expect(host.querySelector('a')?.getAttribute('href')).toBe(topUrl);
        expect(findButton('戻る')).toBeNull();

        render(links, null, '/another-site/top');
        expect(host.querySelector('a')?.getAttribute('href')).toBe('/another-site/top');
        expect(findButton('戻る')).toBeInstanceOf(HTMLButtonElement);
    });

    it('shows the empty message when the launcher has no visible links', () => {
        render([]);

        expect(host.textContent).toContain('表示できるリンクはありません');
        expect(findButton('前のリンク')).toBeNull();
        expect(findButton('次のリンク')).toBeNull();
    });

    it('uses the configured view on entry without overriding the user during selection', () => {
        const links = [makeLink(firstKey, '最初', '/first'), makeLink(secondKey, '次', '/second')];
        const show = (key: string, mode: string, selected = firstKey) =>
            render(links, selected, '/fixture-site/top', key, mode);

        show(launcherKey, 'single');
        expect(host.textContent).toContain('シングルビュー');
        expect(host.querySelector('.links-launcher-carousel')).toBeNull();
        click(modeSwitch());
        click(getButton('次のリンク'));
        show(launcherKey, 'single', secondKey);
        expect(host.textContent).toContain('3Dカルーセル');
        expect(document.activeElement).toBe(getButton('次'));

        show('other', 'unknown');
        expect(host.textContent).toContain('3Dカルーセル');
        show(launcherKey, 'single');
        expect(host.textContent).toContain('シングルビュー');
        click(modeSwitch());
        act(() => root.unmount());
        root = createRoot(host);
        show(launcherKey, 'single');
        expect(host.textContent).toContain('シングルビュー');
    });

    it('starts in the carousel and switches views without changing the selected work or history', () => {
        prefersReducedMotion(true);
        const description = '選択中の作品の説明です。';
        const background = '/images/selected-backdrop-still.png';
        const destination = '/projects?project=api-discovery-hub&view=stages';
        const beforeUrl = window.location.href;
        const beforeHistoryLength = window.history.length;
        const beforeHistoryState = window.history.state;
        const store = vi.spyOn(Storage.prototype, 'setItem');
        try {
            render([
                makeLink(firstKey, '別の作品', '/other'),
                makeLink(secondKey, '選択中の作品', destination, {
                    description,
                    backgroundImagePosterSource: background,
                }),
            ], secondKey);

            expect(host.textContent).toContain('3Dカルーセル');
            const stage = getSelectionStage();
            expect(stage.querySelectorAll('button[aria-label="別の作品"]')).toHaveLength(1);
            expect(stage.querySelectorAll('button[aria-label="選択中の作品"]')).toHaveLength(1);
            expect(getButton('別の作品').tabIndex).toBe(-1);
            expect(getButton('選択中の作品').tabIndex).toBe(0);
            expect(getButton('選択中の作品').getAttribute('aria-current')).toBe('true');
            expect(document.activeElement).toBe(getButton('選択中の作品'));

            act(() => modeSwitch().focus());
            click(modeSwitch());
            expect(host.textContent).toContain('シングルビュー');
            expect(findButton('別の作品')).toBeNull();
            expect(document.activeElement).toBe(modeSwitch());
            expect(getDescriptionRegion().textContent).toContain(description);
            expect(hasRenderedAsset(background)).toBe(true);

            click(modeSwitch());
            expect(host.textContent).toContain('3Dカルーセル');
            expect(getButton('選択中の作品').getAttribute('aria-current')).toBe('true');
            expect(document.activeElement).toBe(modeSwitch());
            expect(getDescriptionRegion().textContent).toContain(description);
            expect(hasRenderedAsset(background)).toBe(true);
            expect(inertia.replace).not.toHaveBeenCalled();
            expect(inertia.visit).not.toHaveBeenCalled();
            expect(inertia.remembered.size).toBe(0);
            expect(store).not.toHaveBeenCalled();
            expect(window.location.href).toBe(beforeUrl);
            expect(window.history.length).toBe(beforeHistoryLength);
            expect(window.history.state).toEqual(beforeHistoryState);

            click(getButton('選択中の作品'));
            expect(inertia.visit).toHaveBeenCalledTimes(1);
            expect(inertia.visit.mock.lastCall?.[0]).toBe(destination);
        } finally {
            store.mockRestore();
        }
    });

    it('keeps the chosen mode through same-list selection and starts in the carousel for another list or a fresh mount', () => {
        const links = [
            makeLink(firstKey, '最初', '/first'),
            makeLink(secondKey, '次', '/second'),
        ];
        render(links, firstKey);
        click(modeSwitch());
        expect(findButton('次')).toBeNull();

        click(getButton('次のリンク'));
        expect(lastSelectedUrl().searchParams.get('selectedLinkKey')).toBe(secondKey);
        expect(host.textContent).toContain('シングルビュー');
        expect(findButton('最初')).toBeNull();

        render(links, secondKey);
        expect(host.textContent).toContain('シングルビュー');
        expect(document.activeElement).toBe(getButton('次'));

        render(links, firstKey, '/fixture-site/top', '77ed2837-a892-4c50-9622-4eb933ecf791');
        expect(host.textContent).toContain('3Dカルーセル');
        expect(document.activeElement).toBe(getButton('最初'));
        render(links, secondKey);
        expect(host.textContent).toContain('3Dカルーセル');
        expect(document.activeElement).toBe(getButton('次'));

        click(modeSwitch());
        expect(host.textContent).toContain('シングルビュー');
        act(() => root.unmount());
        root = createRoot(host);
        render(links, secondKey);
        expect(host.textContent).toContain('3Dカルーセル');
        expect(document.activeElement).toBe(getButton('次'));
        expect(inertia.replace).toHaveBeenCalledTimes(1);
        expect(inertia.visit).not.toHaveBeenCalled();
    });

    it('selects a distant ball once before activating its destination, and can select a work with no destination', () => {
        prefersReducedMotion(true);
        const fourthKey = '05e8ee59-d5fd-4a17-94c4-c8d88619d6e2';
        const destination = '/projects?project=api-discovery-hub&view=stages';
        const description = '行き先なしでも読める説明です。';
        window.history.replaceState(null, '', launcherUrl + '?view=portfolio');
        render([
            makeLink(firstKey, '最初', '/first'),
            makeLink(secondKey, '行き先なし', null, { description }),
            makeLink(thirdKey, '向かいの作品', destination),
            makeLink(fourthKey, '最後', '/fourth'),
        ], firstKey);

        const withoutDestination = getButton('行き先なし');
        expect(withoutDestination.getAttribute('aria-disabled')).not.toBe('true');
        click(withoutDestination);
        expect(inertia.replace).toHaveBeenCalledTimes(1);
        expect(lastSelectedUrl().searchParams.get('selectedLinkKey')).toBe(secondKey);
        expect(getDescriptionRegion().textContent).toContain(description);
        expect(document.activeElement).toBe(getButton('行き先なし'));
        click(getButton('行き先なし'));
        activateByKey(getButton('行き先なし'), 'Enter');
        activateByKey(getButton('行き先なし'), ' ');
        expect(inertia.visit).not.toHaveBeenCalled();
        expect(inertia.replace).toHaveBeenCalledTimes(1);

        click(getButton('最初'));
        inertia.replace.mockClear();
        click(getButton('向かいの作品'));
        expect(inertia.replace).toHaveBeenCalledTimes(1);
        expect(lastSelectedUrl().pathname).toBe(launcherUrl);
        expect(lastSelectedUrl().searchParams.get('view')).toBe('portfolio');
        expect(lastSelectedUrl().searchParams.get('selectedLinkKey')).toBe(thirdKey);
        expect(inertia.visit).not.toHaveBeenCalled();
        expect(document.activeElement).toBe(getButton('向かいの作品'));

        click(getButton('向かいの作品'));
        expect(inertia.replace).toHaveBeenCalledTimes(1);
        expect(inertia.visit).toHaveBeenCalledTimes(1);
        expect(inertia.visit.mock.lastCall?.[0]).toBe(destination);
    });

    it('opens a newly selected ball after it reaches the front and cancels motion when changing view', () => {
        const frames = controlAnimationFrames();
        const rotationState = () => host.querySelector('.links-launcher-carousel')?.getAttribute('data-rotation-state');
        render([makeLink(firstKey, '最初', '/first'), makeLink(secondKey, '次', '/second')]);

        click(getButton('次'));
        expect(rotationState()).toBe('moving');
        expect(inertia.replace).toHaveBeenCalledTimes(1);
        click(getButton('次'));
        expect(inertia.visit).not.toHaveBeenCalled();

        click(modeSwitch());
        expect(host.textContent).toContain('シングルビュー');
        expect(frames.pending()).toBe(0);
        click(modeSwitch());
        expect(rotationState()).toBe('settled');

        click(getButton('最初'));
        expect(rotationState()).toBe('moving');
        const time = performance.now();
        frames.step(time);
        frames.step(time + 2000);
        expect(rotationState()).toBe('settled');
        click(getButton('最初'));
        expect(inertia.visit).toHaveBeenCalledTimes(1);
        expect(inertia.visit.mock.lastCall?.[0]).toBe('/first');
    });

    it('moves the same second link along opposite sides for the two arrow controls', () => {
        const frames = controlAnimationFrames();
        const links = [makeLink(firstKey, '最初', '/first'), makeLink(secondKey, '次', '/second')];
        const selectWithArrow = (arrow: '前のリンク' | '次のリンク') => {
            render(links, firstKey);
            expect(orbitX('次')).toBeCloseTo(0);
            click(getButton(arrow));
            const time = performance.now();
            frames.step(time);
            frames.step(time + 60);
            expect(getSelectionStage().getAttribute('data-rotation-state')).toBe('moving');
            const intermediatePosition = orbitX('次');
            expect(Math.abs(intermediatePosition)).toBeGreaterThan(0.01);

            frames.step(time + 2000);
            expect(getSelectionStage().getAttribute('data-rotation-state')).toBe('settled');
            expect(orbitX('次')).toBeCloseTo(0);
            expect(getButton('次').getAttribute('aria-current')).toBe('true');
            expect(lastSelectedUrl().searchParams.get('selectedLinkKey')).toBe(secondKey);
            expect(inertia.replace).toHaveBeenCalledTimes(1);
            expect(inertia.visit).not.toHaveBeenCalled();
            return intermediatePosition;
        };

        const previousPosition = selectWithArrow('前のリンク');
        act(() => root.unmount());
        root = createRoot(host);
        inertia.replace.mockClear();
        const nextPosition = selectWithArrow('次のリンク');
        expect(Math.sign(previousPosition)).toBe(-Math.sign(nextPosition));
    });

    it('scales the front of an eight-link carousel continuously while preserving orbit opacity', () => {
        const frames = controlAnimationFrames();
        const links = Array.from({ length: 8 }, (_, index) => makeLink(
            '00000000-0000-4000-8000-' + String(index + 1).padStart(12, '0'),
            '作品' + (index + 1),
            null,
        ));
        render(links);

        const front = getButton('作品1');
        const next = getButton('作品2');
        const rear = getButton('作品5');
        const scaleOf = (button: HTMLButtonElement) => Number(button.style.getPropertyValue('--links-launcher-orbit-scale'));
        const opacityOf = (button: HTMLButtonElement) => Number(button.style.getPropertyValue('--links-launcher-orbit-opacity'));

        expect(getSelectionStage().querySelectorAll('button[aria-current], button[tabindex="-1"]')).toHaveLength(8);
        expect(opacityOf(front)).toBeCloseTo(1);
        expect(opacityOf(rear)).toBeCloseTo(0.59);
        expect(scaleOf(front)).toBeCloseTo(3.2);
        expect(scaleOf(next)).toBe(1);
        expect(scaleOf(rear)).toBe(1);

        click(getButton('次のリンク'));
        expect(next.getAttribute('aria-current')).toBe('true');
        expect(scaleOf(front)).toBeCloseTo(3.2);
        expect(scaleOf(next)).toBe(1);

        frames.step(0);
        frames.step(90);
        const firstApproachScale = scaleOf(next);
        expect(firstApproachScale).toBeGreaterThan(1);

        frames.step(180);
        expect(getSelectionStage().getAttribute('data-rotation-state')).toBe('moving');
        // Halfway through a turn between neighbors, both balls are π/8 from the front.
        const depth = Math.cos(Math.PI / 8);
        const nearFront = (depth - 0.72) / 0.28;
        const emphasis = nearFront ** 2 * (3 - 2 * nearFront);
        expect(scaleOf(next)).toBeGreaterThan(firstApproachScale);
        expect(scaleOf(next)).toBeCloseTo(1 + 2.2 * emphasis);
        expect(scaleOf(front)).toBeCloseTo(scaleOf(next));
        expect(opacityOf(next)).toBeCloseTo(0.65 + 0.06 * depth + 0.29 * emphasis);
        expect(opacityOf(front)).toBeCloseTo(opacityOf(next));

        frames.step(360);
        expect(getSelectionStage().getAttribute('data-rotation-state')).toBe('settled');
        expect(scaleOf(next)).toBeCloseTo(3.2);
        expect(opacityOf(next)).toBeCloseTo(1);
        expect(scaleOf(front)).toBe(1);
    });

    it('settles an active rotation and uses the poster when reduced motion is enabled', () => {
        const changeReducedMotion = prefersReducedMotion(false);
        const frames = controlAnimationFrames();
        const primary = '/images/work.gif';
        const poster = '/images/work-poster.png';
        render([
            makeLink(firstKey, '最初', '/first'),
            makeLink(secondKey, '画像で選択', '/second', {
                selectionDisplayType: 'image',
                selectionImageSource: primary,
                selectionImagePosterSource: poster,
            }),
        ], firstKey);

        click(getButton('画像で選択'));
        const time = performance.now();
        frames.step(time);
        frames.step(time + 60);
        expect(getSelectionStage().getAttribute('data-rotation-state')).toBe('moving');
        expect(Math.abs(orbitX('画像で選択'))).toBeGreaterThan(0.01);
        expect(frames.pending()).toBeGreaterThan(0);
        expect(getButton('画像で選択').querySelector('img')?.getAttribute('src')).toBe(primary);

        changeReducedMotion(true);
        expect(getSelectionStage().getAttribute('data-rotation-state')).toBe('settled');
        expect(orbitX('画像で選択')).toBeCloseTo(0);
        expect(frames.pending()).toBe(0);
        expect(getButton('画像で選択').querySelector('img')?.getAttribute('src')).toBe(poster);
        expect(inertia.replace).toHaveBeenCalledTimes(1);
        expect(inertia.visit).not.toHaveBeenCalled();

        click(getButton('画像で選択'));
        expect(inertia.replace).toHaveBeenCalledTimes(1);
        expect(inertia.visit).toHaveBeenCalledTimes(1);
        expect(inertia.visit.mock.lastCall?.[0]).toBe('/second');
    });

    it('uses the original orbit until the stage can be measured and keeps identical measurements stable', () => {
        const measurements = controlCarouselMeasurements(0);
        const frames = controlAnimationFrames();
        try {
            render(makeMeasuredCarouselLinks());
            const selected = getButton('計測対象1');
            const next = '計測対象2';
            const originalX = orbitX(next);
            const [observer] = measurements.observers;
            expect(measuredOrbitX(next)).toBe('');
            expect(originalX).toBeCloseTo(Math.sin(Math.PI / 4));

            measurements.setWidth(544);
            observer.notify();
            const measuredX = measuredOrbitX(next);
            expect(measuredX).toMatch(/^\d+(?:\.\d+)?px$/);
            expect(parseFloat(measuredX)).toBeGreaterThan(0);
            expect(orbitX(next)).toBe(originalX);

            observer.notify();
            expect(measuredOrbitX(next)).toBe(measuredX);
            expect(measurements.observers).toHaveLength(1);
            expect(frames.pending()).toBe(0);
            expect(selected.getAttribute('aria-current')).toBe('true');
            expect(document.activeElement).toBe(selected);
            expect(inertia.replace).not.toHaveBeenCalled();
        } finally {
            measurements.restore();
        }
    });

    it('applies a resized layout during rotation without resetting the angle or the selection', () => {
        const measurements = controlCarouselMeasurements();
        const frames = controlAnimationFrames();
        try {
            render(makeMeasuredCarouselLinks());
            const [observer] = measurements.observers;
            const selection = getButton('計測対象2');
            click(getButton('次のリンク'));
            frames.step(1000);
            frames.step(1180);

            const halfwayAngleX = orbitX('計測対象2');
            const halfwayDisplayX = measuredOrbitX('計測対象2');
            expect(halfwayAngleX).toBeCloseTo(Math.sin(Math.PI / 8));
            expect(halfwayDisplayX).not.toBe('');
            expect(getSelectionStage().getAttribute('data-rotation-state')).toBe('moving');

            measurements.setWidth(608);
            observer.notify();
            expect(measuredOrbitX('計測対象2')).not.toBe(halfwayDisplayX);
            expect(orbitX('計測対象2')).toBe(halfwayAngleX);
            expect(selection.getAttribute('aria-current')).toBe('true');
            expect(document.activeElement).toBe(selection);
            expect(getSelectionStage().getAttribute('data-rotation-state')).toBe('moving');

            frames.step(1350);
            expect(getSelectionStage().getAttribute('data-rotation-state')).toBe('moving');
            frames.step(1360);
            expect(getSelectionStage().getAttribute('data-rotation-state')).toBe('settled');
            expect(orbitX('計測対象2')).toBeCloseTo(0);
            expect(inertia.replace).toHaveBeenCalledTimes(1);
            expect(lastSelectedUrl().searchParams.get('selectedLinkKey')).toBe('00000000-0000-4000-8000-000000000002');
            expect(inertia.visit).not.toHaveBeenCalled();
        } finally {
            measurements.restore();
        }
    });

    it('disconnects carousel measurements in single view and ignores a late notification after remounting', () => {
        const measurements = controlCarouselMeasurements();
        try {
            render(makeMeasuredCarouselLinks());
            const [previousObserver] = measurements.observers;
            const switchButton = modeSwitch();
            act(() => switchButton.focus());
            click(switchButton);
            expect(previousObserver.disconnect).toHaveBeenCalledTimes(1);
            expect(findButton('計測対象2')).toBeNull();

            measurements.setWidth(608);
            click(switchButton);
            expect(measurements.observers).toHaveLength(2);
            expect(measuredOrbitX('計測対象2')).not.toBe('');
            const activeMeasurements = measurements.stageBounds.mock.calls.length;
            previousObserver.notify();
            expect(measurements.stageBounds.mock.calls).toHaveLength(activeMeasurements);
            expect(document.activeElement).toBe(switchButton);
            expect(getButton('計測対象1').getAttribute('aria-current')).toBe('true');
            expect(inertia.replace).not.toHaveBeenCalled();
            expect(inertia.visit).not.toHaveBeenCalled();
        } finally {
            measurements.restore();
        }
    });

    it('keeps a single link visible without arrows or navigation when its destination is unset', () => {
        render([makeLink(firstKey, '行き先なし', null)]);
        const button = getButton('行き先なし');

        expect(findButton('前のリンク')).toBeNull();
        expect(findButton('次のリンク')).toBeNull();

        click(button);
        activateByKey(button, 'Enter');
        activateByKey(button, ' ');

        expect(inertia.visit).not.toHaveBeenCalled();
        expect(inertia.replace).not.toHaveBeenCalled();
    });

    it.each([
        ['listed key', secondKey, '二番目'],
        ['unknown key', 'af3bbf77-61de-47b6-a175-939d490efe66', '最初'],
    ])('uses the expected initial selection for a %s', (_case, requestedKey, title) => {
        render([
            makeLink(firstKey, '最初', '/projects/logs'),
            makeLink(secondKey, '二番目', '/projects?project=dance-shorts-radar&view=stages'),
        ], requestedKey);

        expect(document.activeElement).toBe(getButton(title));
    });

    it('cycles the visible links by replacing the selection URL and retains selection focus', () => {
        render([
            makeLink(firstKey, '最初', '/projects/logs'),
            makeLink(secondKey, '二番目', '/projects?project=dance-shorts-radar&view=stages'),
        ], firstKey);
        const firstButton = getButton('最初');
        act(() => {
            firstButton.focus();
            firstButton.dispatchEvent(new KeyboardEvent('keydown', {
                key: 'ArrowRight',
                bubbles: true,
                cancelable: true,
            }));
        });

        expect(document.activeElement).toBe(getButton('二番目'));
        expect(lastSelectedUrl().pathname).toBe(launcherUrl);
        expect(lastSelectedUrl().searchParams.get('selectedLinkKey')).toBe(secondKey);
        expect(Array.from(host.querySelectorAll('[aria-live]'))
            .some((region) => region.textContent?.includes('二番目'))).toBe(true);

        click(getButton('次のリンク'));
        expect(findButton('最初')).not.toBeNull();
        expect(lastSelectedUrl().searchParams.get('selectedLinkKey')).toBe(firstKey);

        click(getButton('前のリンク'));
        expect(findButton('二番目')).not.toBeNull();
        expect(lastSelectedUrl().searchParams.get('selectedLinkKey')).toBe(secondKey);
        expect(inertia.visit).not.toHaveBeenCalled();
    });

    it.each(['前のリンク', '次のリンク'])('focuses the new selection after a pointer click on %s', (arrowName) => {
        render([
            makeLink(firstKey, '最初', '/projects/logs'),
            makeLink(secondKey, '二番目', '/projects?project=dance-shorts-radar&view=stages'),
        ], firstKey);
        const arrow = getButton(arrowName);

        act(() => {
            // ブラウザーのポインター操作と同様に、クリック前に矢印へフォーカスを移す。
            arrow.focus();
            arrow.click();
        });

        expect(lastSelectedUrl().searchParams.get('selectedLinkKey')).toBe(secondKey);
        expect(document.activeElement).toBe(getButton('二番目'));
    });

    it('keeps selection controls separate from the full, keyboard-reachable description as links change', () => {
        prefersReducedMotion(true);
        const short = '短い説明です。';
        const long = '一行目の説明です。\n二行目に続きます。\nここが説明の末尾です。';
        const destination = '/projects?project=api-discovery-hub&view=stages';
        render([
            makeLink(firstKey, '説明なしの作品', '/projects/logs'),
            makeLink(secondKey, '短文の作品', '/projects/logs', { description: short }),
            makeLink(thirdKey, '複数行の作品', destination, { description: long }),
        ]);

        expect(document.activeElement).toBe(getButton('説明なしの作品'));
        expect(host.textContent).not.toContain(short);
        expect(host.textContent).not.toContain(long);

        click(getButton('次のリンク'));
        expect(getDescriptionRegion().querySelector('p:not(.sr-only)')?.textContent).toBe(short);

        click(getButton('次のリンク'));
        const region = getDescriptionRegion();
        const button = getButton('複数行の作品');
        expect(region.querySelector('p:not(.sr-only)')?.textContent).toBe(long);
        expect(region.textContent).not.toContain(short);
        expect(region.tabIndex).toBe(0);
        expect([button, getButton('前のリンク'), getButton('次のリンク')]
            .some((control) => region.contains(control))).toBe(false);
        expect(document.activeElement).toBe(button);
        expect(inertia.replace).toHaveBeenCalledTimes(2);

        act(() => region.focus());
        expect(document.activeElement).toBe(region);
        activateByKey(button, 'Enter');
        expect(inertia.visit).toHaveBeenCalledTimes(1);
        expect(inertia.visit.mock.lastCall?.[0]).toBe(destination);
    });

    it('keeps descriptions out of the layout flow and allows vertical scrolling', () => {
        const style = document.createElement('style');
        style.textContent = linksLauncherStyles;
        document.head.append(style);

        try {
            prefersReducedMotion(true);
            const description = '説明の最初です。\n説明の続きです。\n説明の末尾です。';
            render([makeLink(firstKey, '説明のある作品', null, { description })]);

            const region = getDescriptionRegion();
            const layout = region.closest('main');
            const layer = Array.from(layout?.children ?? []).find((element) => element.contains(region));
            if (layer === undefined) {
                throw new Error('説明のレイヤーが見つかりません。');
            }

            expect(['absolute', 'fixed']).toContain(window.getComputedStyle(layer).position);
            expect(['auto', 'scroll']).toContain(window.getComputedStyle(region).overflowY);
        } finally {
            style.remove();
        }
    });

    it('reveals the whole multiline description when its typing animation finishes', () => {
        vi.useFakeTimers();
        const description = '説明の最初です。\n説明の末尾です。';
        render([makeLink(firstKey, '説明のある作品', null, { description })]);

        const visibleDescription = getDescriptionRegion().querySelector('p:not(.sr-only)');
        expect(visibleDescription).not.toBeNull();
        expect(visibleDescription?.textContent).not.toBe(description);

        act(() => vi.runAllTimers());
        expect(visibleDescription?.textContent).toBe(description);
    });

    it('does not switch during a diagonal touch gesture on the description, but still swipes on the stage', () => {
        prefersReducedMotion(true);
        const description = 'タッチで読める作品説明です。';
        render([
            makeLink(firstKey, '説明のある作品', '/projects/logs', { description }),
            makeLink(secondKey, '次の作品', '/projects/logs'),
        ]);

        const stage = host.querySelector('[role="group"][aria-label="リンクの選択"]');
        const visibleDescription = Array.from(host.querySelectorAll('p:not(.sr-only)'))
            .find((paragraph) => paragraph.textContent === description);
        if (stage === null || visibleDescription === undefined) {
            throw new Error('作品の選択グループまたは説明文が見つかりません。');
        }

        swipeAcross(visibleDescription);
        expect(inertia.replace).not.toHaveBeenCalled();
        expect(document.activeElement).toBe(getButton('説明のある作品'));

        swipeAcross(stage);
        expect(inertia.replace).toHaveBeenCalledTimes(1);
        expect(lastSelectedUrl().searchParams.get('selectedLinkKey')).toBe(secondKey);
        expect(document.activeElement).toBe(getButton('次の作品'));
    });

    it('visits the exact saved destination when clicked', () => {
        const destination = '/projects?project=api-discovery-hub&view=stages';
        render([makeLink(firstKey, '作品へ進む', destination)]);

        click(getButton('作品へ進む'));

        expect(inertia.visit).toHaveBeenCalledTimes(1);
        expect(inertia.visit.mock.lastCall?.[0]).toBe(destination);
    });

    it('opens the saved URL with its fragment when its Inertia visit receives ordinary HTML', () => {
        const visit = startHtmlVisit();
        expect(visit.destination).toBe(htmlDestination);

        const event = dispatchInvalidResponse(visit.response);

        expect(event.defaultPrevented).toBe(true);
        expect(window.location.hash).toBe('#details');
    });

    it.each(unrelatedHtmlResponses)('leaves an invalid response with $name to Inertia', ({
        visitHeaders,
        pathname,
        method,
        status,
        contentType,
    }) => {
        const { response } = startHtmlVisit();
        if (visitHeaders === 'absent') {
            response.config.headers.clear();
        }
        if (visitHeaders === 'different') {
            for (const name of Object.keys(response.config.headers.toJSON())) {
                response.config.headers.set(name, 'different-visit');
            }
        }
        if (pathname !== undefined) {
            const url = new URL(response.config.url);
            url.pathname = pathname;
            response.config.url = url.href;
        }
        if (method !== undefined) {
            response.config.method = method;
        }
        if (status !== undefined) {
            response.status = status;
        }
        if (contentType !== undefined) {
            response.headers.set('content-type', contentType);
        }

        const event = dispatchInvalidResponse(response);

        expect(event.defaultPrevented).toBe(false);
        expect(window.location.hash).toBe('');
    });

    it.each(['finish', 'cancel', 'unmount'] as const)('removes the document fallback on %s', (lifecycle) => {
        const { options, response } = startHtmlVisit();
        expect(inertia.invalidListeners.size).toBeGreaterThan(0);

        act(() => {
            switch (lifecycle) {
                case 'finish':
                    options?.onFinish?.();
                    break;
                case 'cancel':
                    options?.onCancel?.();
                    break;
                case 'unmount':
                    root.unmount();
                    break;
            }
        });
        const event = dispatchInvalidResponse(response);

        expect(inertia.invalidListeners.size).toBe(0);
        expect(event.defaultPrevented).toBe(false);
        expect(window.location.hash).toBe('');
    });

    it.each(['Enter', ' '] as const)('visits the focused link once on the %j key', (key) => {
        const destination = '/projects/logs';
        render([makeLink(firstKey, 'ログへ進む', destination)]);

        activateByKey(getButton('ログへ進む'), key);

        expect(inertia.visit).toHaveBeenCalledTimes(1);
        expect(inertia.visit.mock.lastCall?.[0]).toBe(destination);
    });

    it.each([false, true])('selects the supplied image variants when reduced motion is %s', (reduced) => {
        prefersReducedMotion(reduced);
        const selection = '/images/selection.gif';
        const selectionPoster = '/images/selection-still-v2.png';
        const background = '/images/background-v2.gif';
        const backgroundPoster = '/images/background-still-v1.png';
        render([makeLink(firstKey, '画像で選択', null, {
            selectionDisplayType: 'image',
            selectionImageSource: selection,
            selectionImagePosterSource: selectionPoster,
            sphereColor: null,
            sphereShadowColor: null,
            lucideIconName: null,
            backgroundImageSource: background,
            backgroundImagePosterSource: backgroundPoster,
        })]);

        const button = getButton('画像で選択');
        const image = button.querySelector('img');
        expect(image?.getAttribute('src')).toBe(reduced ? selectionPoster : selection);
        expect(button.querySelector('svg')).toBeNull();
        expect(hasRenderedAsset(reduced ? backgroundPoster : background)).toBe(true);
        expect(hasRenderedAsset(reduced ? background : backgroundPoster)).toBe(false);

        const carouselImage = button.querySelector('.links-launcher-glass--image img');
        click(modeSwitch());
        const singleButton = getButton('画像で選択');
        expect(singleButton.querySelector('img')?.getAttribute('src')).toBe(reduced ? selectionPoster : selection);
        expect(singleButton.querySelector('.links-launcher-sphere, .links-launcher-glass--image, svg')).toBeNull();
        expect(carouselImage).toBe(image);
    });

    it.each([false, true])('applies the carousel image treatment only to rendered selection images when reduced motion is %s', (reduced) => {
        prefersReducedMotion(reduced);
        const previewImage = '/images/preview.gif';
        const previewPoster = '/images/preview-poster.png';
        const noPoster = '/images/no-poster.gif';
        const icon = '/images/selected-icon.png';
        render([
            makeLink(firstKey, 'ロゴ付き', null, { iconImageSource: icon, lucideIconName: 'Star' }),
            makeLink(secondKey, '静止版あり', null, {
                selectionDisplayType: 'image',
                selectionImageSource: previewImage,
                selectionImagePosterSource: previewPoster,
            }),
            makeLink(thirdKey, '静止版なし', null, {
                selectionDisplayType: 'image',
                selectionImageSource: noPoster,
            }),
        ]);

        const iconButton = getButton('ロゴ付き');
        expect(iconButton.querySelector('img')?.getAttribute('src')).toBe(icon);
        expect(iconButton.querySelector('.links-launcher-glass--image')).toBeNull();
        const previewButton = getButton('静止版あり');
        expect(previewButton.querySelector('img')?.getAttribute('src')).toBe(previewPoster);
        const noPosterButton = getButton('静止版なし');
        if (reduced) {
            expect(noPosterButton.querySelector('img')).toBeNull();
            expect(noPosterButton.textContent).toContain('静止版なし');
            expect(noPosterButton.querySelector('.links-launcher-glass--image')).toBeNull();
        } else {
            expect(noPosterButton.querySelector('img')?.getAttribute('src')).toBe(noPoster);
            expect(noPosterButton.querySelector('.links-launcher-glass--image img')?.getAttribute('src')).toBe(noPoster);
        }
        expect(previewButton.querySelector('.links-launcher-glass--image img')?.getAttribute('src')).toBe(previewPoster);
    });

    it.each([
        { reduced: false, poster: null, expectedImage: '/images/neighbor.png', name: 'the primary PNG without a poster' },
        { reduced: false, poster: '/images/neighbor-poster.png', expectedImage: '/images/neighbor-poster.png', name: 'the poster when supplied' },
        { reduced: true, poster: null, expectedImage: null, name: 'a visible title when reduced motion has no poster' },
    ])('shows $name in the decorative neighbor preview', ({ reduced, poster, expectedImage }) => {
        const style = document.createElement('style');
        style.textContent = linksLauncherStyles;
        document.head.append(style);

        try {
            expect(style.sheet?.cssRules.length ?? 0).toBeGreaterThan(0);
            prefersReducedMotion(reduced);
            const neighborTitle = 'となりの作品のプレビューで名前が長い場合にも見分けられるタイトルです';
            render([
                makeLink(firstKey, '選択中の作品', '/projects/logs'),
                makeLink(secondKey, neighborTitle, '/projects?project=dance-shorts-radar&view=stages', {
                    selectionDisplayType: 'image',
                    selectionImageSource: '/images/neighbor.png',
                    selectionImagePosterSource: poster,
                    sphereColor: null,
                    sphereShadowColor: null,
                    lucideIconName: null,
                }),
            ]);
            click(modeSwitch());

            const preview = host.querySelector<HTMLElement>('.links-launcher-neighbor--next');
            if (preview === null) {
                throw new Error('右側のプレビューが見つかりません。');
            }
            expect(preview.getAttribute('aria-hidden')).toBe('true');
            const image = preview.querySelector('img');
            if (expectedImage !== null) {
                expect(image?.getAttribute('src')).toBe(expectedImage);
                return;
            }

            expect(image).toBeNull();
            expect(preview.querySelector('svg')).toBeNull();
            const label = Array.from(preview.querySelectorAll<HTMLElement>('*'))
                .find((element) => element.textContent === neighborTitle && element.childElementCount === 0);
            if (label === undefined) {
                throw new Error('動きを抑えたプレビューの作品名が見つかりません。');
            }
            expect(window.getComputedStyle(preview).display).not.toBe('none');
            expect(window.getComputedStyle(label).display).not.toBe('none');
            expect(window.getComputedStyle(label).visibility).not.toBe('hidden');
        } finally {
            style.remove();
        }
    });
});
