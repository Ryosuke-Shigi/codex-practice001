// @vitest-environment jsdom

import type { Page } from '@inertiajs/core';
import { createInertiaApp, router } from '@inertiajs/react';
import axios, { AxiosHeaders } from 'axios';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

import {
    PageTransitionProvider,
    withPageTransitionCommitObserver,
} from '@/Components/Common/PageTransition/PageTransition';
import * as visitEffects from '@/Components/Common/PageTransition/visitEffect';
import { observeLinksLauncherArrivals } from '@/Hooks/useLinksLauncherHistory';
import Show from '@/Pages/LinksLauncher/Show';
import Welcome from '@/Pages/Welcome';

import type { LinksLauncherLink, LinksLauncherPageProps } from './types';

vi.mock('@/Components/Effects/AquaParticlesBackground', () => ({ default: () => null }));
vi.mock('@/Components/Effects/EffectPatternSelector', () => ({ default: () => null }));
vi.mock('@/Components/Effects/EffectLayer', () => ({
    default: () => null,
    defaultEffectName: 'water',
    effectLabels: { water: 'Water' },
    readPreferredEffectName: () => 'water',
    resolveEffectName: () => 'water',
    storePreferredEffectName: () => undefined,
}));

const portfolioKey = 'a93e9333-f36b-4cb8-8b4d-9cbbb1a44973';
const portfolioUrl = '/portfolio/links-launcher';
const genericUrl = '/links-launchers/' + portfolioKey;
const topUrl = '/';
const firstKey = '00000000-0000-4000-8000-000000000001';
const secondKey = '00000000-0000-4000-8000-000000000002';
const firstUrl = '/first-target';
const secondUrl = '/second-target';
const settings = { enabled: true, in_pattern: 1, out_pattern: 1, color: '#172b3a', image: null };

function link(linkKey: string, title: string, destinationUrl: string): LinksLauncherLink {
    return {
        linkKey,
        destinationUrl,
        ...(linkKey === secondKey ? { forwardEffect: 'fade' as const } : {}),
        displayValues: {
            title,
            description: null,
            selectionDisplayType: 'sphere',
            selectionImageSource: null,
            selectionImagePosterSource: null,
            sphereColor: '#4ade80',
            sphereShadowColor: null,
            iconImageSource: null,
            lucideIconName: null,
            backgroundColor: '#12201c',
            backgroundImageSource: null,
            backgroundImagePosterSource: null,
            backgroundImageEntranceAnimationName: null,
            backgroundEffectName: null,
            accentColor: '#fbbf24',
            textColor: '#f7fee7',
        },
    };
}

function page(component: string, url: string, props: Page['props'] = { errors: {}, pageTransition: null }): Page {
    return {
        component, url, props, version: null,
        clearHistory: false, encryptHistory: false, flash: {}, rememberedState: {},
    };
}

function launcher(url: string, enabled: boolean) {
    const props: LinksLauncherPageProps = {
        linksLauncher: { linksLauncherKey: portfolioKey, title: '作品一覧', description: null },
        selectedLinkKey: firstKey,
        linkList: { links: [link(firstKey, '最初の作品', firstUrl), link(secondKey, '次の作品', secondUrl)] },
        navigation: { topUrl },
    };
    return page('LinksLauncher/Show', url, { ...props, errors: {}, pageTransition: enabled ? settings : null });
}

async function waitFor(assertion: () => void) {
    const deadline = Date.now() + 5000;
    while (true) {
        await act(async () => { await new Promise((resolve) => setTimeout(resolve, 10)); });
        try {
            assertion();
            return;
        } catch (error) {
            if (Date.now() >= deadline) throw error;
        }
    }
}

function phase() {
    return document.querySelector('[data-page-transition-phase]')?.getAttribute('data-page-transition-phase') ?? null;
}

it('blocks launcher selection while TOP is waiting and recovers an OFF launcher after a global visit veto', async () => {
    const host = document.createElement('div');
    host.id = 'app';
    document.body.append(host);
    const originalAdapter = axios.defaults.adapter;
    const requests: string[] = [];
    let resolveTop: (() => void) | undefined;
    let resolveSecond: (() => void) | undefined;
    let holdSecond = false;
    let reduced = false;
    const mediaListeners = new Set<() => void>();
    function setReduced(value: boolean) {
        reduced = value;
        for (const listener of mediaListeners) listener();
    }
    let root: Root | undefined;
    let stopVeto: (() => void) | undefined;
    let stopArrivals: (() => void) | undefined;

    const pages = {
        'LinksLauncher/Show': withPageTransitionCommitObserver(Show),
        Welcome: withPageTransitionCommitObserver(Welcome),
        Target: withPageTransitionCommitObserver(() => <main id="target">target</main>),
    };
    const responses = new Map([
        [portfolioUrl, launcher(portfolioUrl, true)],
        [genericUrl, launcher(genericUrl, false)],
        [topUrl, page('Welcome', topUrl)],
        [secondUrl, page('Target', secondUrl)],
    ]);

    axios.defaults.adapter = async (config) => {
        const url = new URL(String(config.url));
        const response = responses.get(url.pathname + url.search);
        if (!response || config.method !== 'get' || url.origin !== window.location.origin) {
            throw new Error('Unexpected request: ' + config.url);
        }
        requests.push(url.pathname);
        if (url.pathname === topUrl) {
            await new Promise<void>((resolve) => { resolveTop = resolve; });
        }
        if (url.pathname === secondUrl && holdSecond) {
            await new Promise<void>((resolve) => { resolveSecond = resolve; });
        }
        return {
            config,
            data: JSON.stringify(response),
            headers: new AxiosHeaders({ 'x-inertia': 'true' }),
            status: 200,
            statusText: 'OK',
            request: { responseURL: url.href },
        };
    };

    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    vi.stubGlobal('matchMedia', vi.fn(() => ({
        get matches() { return reduced; },
        addEventListener: (_type: string, listener: () => void) => mediaListeners.add(listener),
        removeEventListener: (_type: string, listener: () => void) => mediaListeners.delete(listener),
        addListener: (listener: () => void) => mediaListeners.add(listener),
        removeListener: (listener: () => void) => mediaListeners.delete(listener),
    })));
    vi.spyOn(window, 'scrollTo').mockImplementation(() => undefined);
    const nativePush = window.history.pushState.bind(window.history);
    const nativeReplace = window.history.replaceState.bind(window.history);
    vi.spyOn(window.history, 'pushState').mockImplementation((data, unused, url) => nativePush(structuredClone(data), unused, url));
    vi.spyOn(window.history, 'replaceState').mockImplementation((data, unused, url) => nativeReplace(structuredClone(data), unused, url));
    const windowAdds = vi.spyOn(window, 'addEventListener');
    const documentAdds = vi.spyOn(document, 'addEventListener');
    window.history.replaceState(null, '', portfolioUrl);

    function button(label: string) {
        return host.querySelector<HTMLButtonElement>('button[aria-label="' + label + '"]');
    }

    async function click(element: HTMLElement | null) {
        expect(element).not.toBeNull();
        await act(async () => { element!.click(); });
    }

    function startLink() {
        return Array.from(host.querySelectorAll<HTMLAnchorElement>('a')).find((anchor) => anchor.textContent?.trim() === 'START');
    }

    async function pressEnter(element: HTMLAnchorElement | null) {
        expect(element).not.toBeNull();
        await act(async () => {
            element!.focus();
            const activate = element!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
            // jsdomはanchorの既定clickを発行しないため、未キャンセルのEnterだけ補います。
            if (activate) element!.click();
            element!.dispatchEvent(new KeyboardEvent('keyup', { key: 'Enter', bubbles: true, cancelable: true }));
        });
    }

    async function selectSingleView() {
        await click(button('表示方式を切り替える'));
        await waitFor(() => expect(host.querySelector('.links-launcher-stage')).not.toBeNull());
    }

    try {
        await act(async () => {
            await createInertiaApp({
                id: host.id,
                page: launcher(portfolioUrl, true),
                resolve: (name) => pages[name as keyof typeof pages],
                progress: false,
                setup({ el, App, props }) {
                    root = createRoot(el);
                    root.render(<PageTransitionProvider root={el}><App {...props} /></PageTransitionProvider>);
                },
            });
        });
        await waitFor(() => expect(button('表示方式を切り替える')).not.toBeNull());
        await selectSingleView();
        const historyLength = window.history.length;
        const startingUrl = window.location.href;
        expect(button('最初の作品')).not.toBeNull();

        await pressEnter(host.querySelector<HTMLAnchorElement>('a.links-launcher-top'));
        await waitFor(() => {
            expect(phase()).toBe('waiting');
            expect(requests).toEqual([topUrl]);
            expect(resolveTop).toBeTypeOf('function');
        });

        const waitingHistory = structuredClone(window.history.state);
        function expectSelectionUnchanged() {
            expect(phase()).toBe('waiting');
            expect(button('最初の作品')).not.toBeNull();
            expect(button('次の作品')).toBeNull();
            expect(window.location.href).toBe(startingUrl);
            expect(window.history.length).toBe(historyLength);
            expect(window.history.state).toEqual(waitingHistory);
            expect(requests).toEqual([topUrl]);
        }
        await act(async () => {
            window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
        });
        expectSelectionUnchanged();

        await act(async () => {
            button('次のリンク')!.click();
            button('最初の作品')!.click();
        });
        expectSelectionUnchanged();

        await act(async () => { resolveTop?.(); resolveTop = undefined; });
        await waitFor(() => {
            expect(startLink()).toBeInstanceOf(HTMLAnchorElement);
            expect(phase()).toBe('out');
        });
        expect(document.activeElement).not.toBe(startLink());
        await waitFor(() => {
            expect(phase()).toBeNull();
            expect(document.activeElement).toBe(startLink());
        });

        await act(async () => { router.visit(genericUrl); });
        await waitFor(() => {
            expect(window.location.pathname).toBe(genericUrl);
            expect(button('表示方式を切り替える')).not.toBeNull();
        });
        await selectSingleView();
        const beforeVeto = window.history.length;
        stopVeto = router.on('before', ({ detail: { visit } }) => {
            if (visit.url.pathname === firstUrl) return false;
        });
        await click(button('最初の作品'));
        expect(phase()).toBeNull();
        expect(requests).toEqual([topUrl, genericUrl]);
        expect(window.history.length).toBe(beforeVeto);
        await waitFor(() => {
            expect(button('最初の作品')?.getAttribute('aria-disabled')).toBe('false');
            expect(button('次のリンク')?.disabled).toBe(false);
        });
        stopVeto();
        stopVeto = undefined;

        await click(button('次のリンク'));
        await waitFor(() => {
            expect(button('次の作品')).not.toBeNull();
            expect(window.location.search).toBe('?selectedLinkKey=' + secondKey);
            expect(window.history.length).toBe(beforeVeto);
        });
        await click(button('次の作品'));
        await waitFor(() => {
            expect(window.location.pathname).toBe(secondUrl);
            expect(host.querySelector('#target')).not.toBeNull();
        });
        expect(phase()).toBeNull();
        expect(requests).toEqual([topUrl, genericUrl, secondUrl]);

        // ONのPortfolioでも遷移前からreduceなら通常visit。Launcher自身の重複防止・拒否復帰は維持する。
        await act(async () => { setReduced(true); router.visit(portfolioUrl); });
        await waitFor(() => {
            expect(window.location.pathname).toBe(portfolioUrl);
            expect(button('表示方式を切り替える')).not.toBeNull();
        });
        await selectSingleView();
        stopVeto = router.on('before', ({ detail: { visit } }) => {
            if (visit.url.pathname === firstUrl) return false;
        });
        await click(button('最初の作品'));
        expect(phase()).toBeNull();
        expect(requests).toEqual([topUrl, genericUrl, secondUrl, portfolioUrl]);
        await waitFor(() => expect(button('最初の作品')?.getAttribute('aria-disabled')).toBe('false'));
        stopVeto();
        stopVeto = undefined;
        await click(button('次のリンク'));
        await waitFor(() => expect(button('次の作品')).not.toBeNull());
        holdSecond = true;
        await act(async () => {
            button('次の作品')!.click();
            button('次の作品')!.click();
        });
        await waitFor(() => expect(resolveSecond).toBeTypeOf('function'));
        expect(phase()).toBeNull();
        expect(requests).toEqual([topUrl, genericUrl, secondUrl, portfolioUrl, secondUrl]);
        await act(async () => { resolveSecond?.(); resolveSecond = undefined; });
        await waitFor(() => expect(host.querySelector('#target')).not.toBeNull());

        // 通常visitのTOPとその履歴復元には、演出完了専用のfocus移動を適用しない。
        await act(async () => { setReduced(false); router.visit(topUrl); });
        await waitFor(() => expect(resolveTop).toBeTypeOf('function'));
        await act(async () => { resolveTop?.(); resolveTop = undefined; });
        await waitFor(() => expect(startLink()).toBeInstanceOf(HTMLAnchorElement));
        expect(phase()).toBeNull();
        expect(document.activeElement).not.toBe(startLink());
        await act(async () => { window.history.back(); });
        await waitFor(() => expect(host.querySelector('#target')).not.toBeNull());
        await act(async () => { window.history.forward(); });
        await waitFor(() => expect(startLink()).toBeInstanceOf(HTMLAnchorElement));
        expect(phase()).toBeNull();
        expect(document.activeElement).not.toBe(startLink());
        expect(requests).toEqual([topUrl, genericUrl, secondUrl, portfolioUrl, secondUrl, topUrl]);

        // 明示した往路だけが開く操作で発火し、選択replaceと履歴復元には発火しない。
        await act(async () => { router.visit(portfolioUrl); });
        await waitFor(() => expect(button('次のリンク')).not.toBeNull());
        await selectSingleView();
        await click(button('次のリンク'));
        await waitFor(() => expect(button('次の作品')).not.toBeNull());
        expect(phase()).toBeNull();
        const resolveEffect = vi.spyOn(visitEffects, 'settingsForVisit');
        const beforeOpen = window.history.length;
        const beforeRequests = requests.length;
        await act(async () => {
            button('次の作品')!.click();
            button('次の作品')!.click();
        });
        expect(phase()).toBe('in');
        expect(requests).toHaveLength(beforeRequests);
        await waitFor(() => expect(phase()).toBe('waiting'));
        expect(resolveEffect).toHaveBeenCalledWith(settings, 'fade');
        await waitFor(() => expect(resolveSecond).toBeTypeOf('function'));
        expect(requests.slice(beforeRequests)).toEqual([secondUrl]);
        await act(async () => { resolveSecond?.(); resolveSecond = undefined; });
        await waitFor(() => expect(phase()).toBe('out'));
        await waitFor(() => expect(phase()).toBeNull());
        expect(window.history.length).toBe(beforeOpen + 1);
        await act(async () => { window.history.back(); });
        await waitFor(() => {
            expect(window.location.pathname).toBe(portfolioUrl);
            expect(window.location.search).toBe('?selectedLinkKey=' + secondKey);
            expect(button('次の作品')).not.toBeNull();
        });
        expect(phase()).toBeNull();
        expect(requests.slice(beforeRequests)).toEqual([secondUrl]);

        // 元一覧ON→汎用OFF。復路は到着項目の起点を使い、追加GETを発行しない。
        stopArrivals = observeLinksLauncherArrivals(({ component }) => component === 'LinksLauncher/Show');
        const originPage = launcher(portfolioUrl, true);
        originPage.props.linkList = { links: [
            link(firstKey, '設定なし', genericUrl),
            { ...link(secondKey, '復路あり', genericUrl), returnEffect: 'fade' },
        ] };
        responses.set(portfolioUrl, originPage);
        await act(async () => { router.visit(portfolioUrl); });
        await waitFor(() => expect(button('設定なし')).not.toBeNull());
        await selectSingleView();
        await click(button('次のリンク'));
        await waitFor(() => expect(button('復路あり')).not.toBeNull());
        const back = () => host.querySelector<HTMLButtonElement>('.links-launcher-back');
        const openChild = async () => {
            await click(button('復路あり'));
            await waitFor(() => {
                expect(window.location.pathname).toBe(genericUrl);
                expect(back()).not.toBeNull();
                expect(phase()).toBeNull();
            });
        };
        const grandchildKey = '00000000-0000-4000-8000-000000000009';
        const childPage = launcher(genericUrl, false);
        childPage.props.linkList = { links: [
            { ...link(firstKey, '汎用から孫へ', '/links-launchers/' + grandchildKey), returnEffect: 'fade' },
            link(secondKey, '別の作品', secondUrl),
        ] };
        const grandchild = launcher('/links-launchers/' + grandchildKey, false);
        grandchild.props.linksLauncher = { linksLauncherKey: grandchildKey, title: '孫一覧' };
        responses.set(grandchild.url, grandchild);
        responses.set(genericUrl, childPage);
        await openChild();
        await waitFor(() => expect(button('汎用から孫へ')).not.toBeNull());
        await click(button('汎用から孫へ'));
        await waitFor(() => { expect(window.location.pathname).toBe(grandchild.url); expect(back()).not.toBeNull(); });
        await click(back());
        expect(phase()).toBeNull();
        await waitFor(() => expect(button('汎用から孫へ')).not.toBeNull());
        const beforeBack = window.history.length;
        const requestCount = requests.length;
        const nativeBack = vi.spyOn(window.history, 'back');
        await act(async () => { back()!.click(); back()!.click(); });
        expect(phase()).toBe('in');
        expect(nativeBack).not.toHaveBeenCalled();
        expect(document.querySelector<HTMLElement>('[data-page-transition-phase]')?.style.backgroundColor).toBe('rgb(23, 43, 58)');
        await act(async () => {
            router.replace({ preserveState: true, preserveScroll: true, props: (props) => ({ ...props, refreshed: true }) });
        });
        expect(phase()).toBe('in');
        await waitFor(() => expect(phase()).toBe('out'));
        expect(nativeBack).toHaveBeenCalledTimes(1);
        expect(window.location.search).toBe('?selectedLinkKey=' + secondKey);
        await waitFor(() => expect(phase()).toBeNull());
        expect(document.activeElement).toBe(button('復路あり'));
        expect(window.history.length).toBe(beforeBack);
        expect(requests).toHaveLength(requestCount);

        const restoreChild = async () => {
            await act(async () => { window.history.forward(); });
            await waitFor(() => expect(back()).not.toBeNull());
            expect(phase()).toBeNull();
        };
        await restoreChild();
        const cancelled = nativeBack.mockImplementationOnce(() => { throw new Error('back rejected'); });
        await click(back());
        await waitFor(() => expect(phase()).toBeNull());
        expect(cancelled).toHaveBeenCalledTimes(2);
        expect(host.hasAttribute('aria-busy')).toBe(false);
        expect(window.location.pathname).toBe(genericUrl);
        await act(async () => { setReduced(true); });
        await click(back());
        expect(phase()).toBeNull();
        await waitFor(() => expect(button('復路あり')).not.toBeNull());
        await act(async () => { setReduced(false); });
        await restoreChild();
        await act(async () => { window.history.back(); });
        await waitFor(() => expect(button('復路あり')).not.toBeNull());
        expect(phase()).toBeNull();
        expect(requests).toHaveLength(requestCount);
        await restoreChild();
        await click(back());
        expect(phase()).toBe('in');
        await act(async () => { window.history.back(); });
        await waitFor(() => expect(button('復路あり')).not.toBeNull());
        expect(phase()).toBeNull();
        expect(nativeBack).toHaveBeenCalledTimes(5);
        await selectSingleView();
        await click(button('前のリンク'));
        await waitFor(() => expect(button('設定なし')).not.toBeNull());
        await click(button('設定なし'));
        await waitFor(() => { expect(back()).not.toBeNull(); expect(phase()).toBeNull(); });
        await click(back());
        expect(phase()).toBeNull();
        await waitFor(() => expect(button('設定なし')).not.toBeNull());
        expect(nativeBack).toHaveBeenCalledTimes(6);
    } finally {
        stopArrivals?.();
        stopVeto?.();
        await act(async () => {
            root?.unmount();
            // Inertiaが履歴復元後に予約したスクロールをモックの解除前に完了させる。
            await new Promise<number>((resolve) => window.requestAnimationFrame(resolve));
        });
        for (const [type, listener, options] of windowAdds.mock.calls) window.removeEventListener(type, listener, options);
        for (const [type, listener, options] of documentAdds.mock.calls) document.removeEventListener(type, listener, options);
        resolveTop?.();
        resolveSecond?.();
        host.remove();
        axios.defaults.adapter = originalAdapter;
        vi.restoreAllMocks();
        vi.unstubAllGlobals();
        window.history.replaceState(null, '', '/');
    }
}, 30000);
