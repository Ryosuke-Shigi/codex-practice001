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
import Show from '@/Pages/LinksLauncher/Show';

import type { LinksLauncherLink, LinksLauncherPageProps } from './types';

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
    let root: Root | undefined;
    let stopVeto: (() => void) | undefined;

    const pages = {
        'LinksLauncher/Show': withPageTransitionCommitObserver(Show),
        Target: withPageTransitionCommitObserver(() => <main id="target">target</main>),
    };
    const responses = new Map([
        [genericUrl, launcher(genericUrl, false)],
        [topUrl, page('Target', topUrl)],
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
        matches: false,
        addEventListener: () => undefined,
        removeEventListener: () => undefined,
        addListener: () => undefined,
        removeListener: () => undefined,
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

        await click(host.querySelector<HTMLAnchorElement>('a.links-launcher-top'));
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
            expect(host.querySelector('#target')).not.toBeNull();
            expect(phase()).toBeNull();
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
    } finally {
        stopVeto?.();
        await act(async () => { root?.unmount(); });
        for (const [type, listener, options] of windowAdds.mock.calls) window.removeEventListener(type, listener, options);
        for (const [type, listener, options] of documentAdds.mock.calls) document.removeEventListener(type, listener, options);
        resolveTop?.();
        host.remove();
        axios.defaults.adapter = originalAdapter;
        vi.restoreAllMocks();
        vi.unstubAllGlobals();
        window.history.replaceState(null, '', '/');
    }
}, 30000);

