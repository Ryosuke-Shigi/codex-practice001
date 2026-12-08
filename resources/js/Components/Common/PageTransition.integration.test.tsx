// @vitest-environment jsdom

import type { Page } from '@inertiajs/core';
import { createInertiaApp, router, usePage } from '@inertiajs/react';
import axios, { AxiosHeaders } from 'axios';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

import {
    PageTransitionProvider,
    usePageTransition,
    withPageTransitionCommitObserver,
} from './PageTransition/PageTransition';

const sourceUrl = '/portfolio/links-launcher';
const destinationUrl = '/destination';
const cachedUrl = '/cached';
const transition = { enabled: true, in_pattern: 1, out_pattern: 1, color: '#172b3a', image: null };

function page(component: string, url: string, settings: typeof transition | null): Page {
    return {
        component, url, props: { errors: {}, pageTransition: settings }, version: null,
        clearHistory: false, encryptHistory: false, flash: {}, rememberedState: {},
    };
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

it('recovers from a rejected visit, dispatches once on reduced motion, and waits for the target commit before OUT', async () => {
    const originalAdapter = axios.defaults.adapter;
    const host = document.createElement('div');
    host.id = 'app';
    document.body.append(host);
    const requests: string[] = [];
    const release = vi.fn();
    let root: Root | undefined;
    let reduced = true;
    let backgroundRevision = 0;
    let resolveDestination: (() => void) | undefined;
    const mediaListeners = new Set<() => void>();
    const cleanups: Array<() => void> = [];

    function setReduced(value: boolean) {
        reduced = value;
        for (const listener of mediaListeners) listener();
    }

    function Source() {
        const transition = usePageTransition();
        const { backgroundRevision } = usePage().props;
        return <>
            <button id="open-destination" onClick={() => transition.visit(destinationUrl, {}, release)}>open</button>
            <button id="open-cached" onClick={() => transition.visit(cachedUrl)}>other</button>
            <output id="background-revision">{String(backgroundRevision ?? 0)}</output>
        </>;
    }

    function Destination() {
        const transition = usePageTransition();
        return <main id="destination" data-enabled={String(transition.enabled)}>destination</main>;
    }

    const source = page('Source', sourceUrl, transition);
    const destination = page('Destination', destinationUrl, null);
    const pages = {
        Source: withPageTransitionCommitObserver(Source),
        Destination: withPageTransitionCommitObserver(Destination),
        Cached: withPageTransitionCommitObserver(() => <main id="cached">cached</main>),
    };

    axios.defaults.adapter = async (config) => {
        const url = new URL(String(config.url));
        const responsePage = url.pathname === destinationUrl ? destination
            : url.pathname === sourceUrl ? { ...source, props: { ...source.props, backgroundRevision } }
                : url.pathname === cachedUrl ? page('Cached', cachedUrl, null) : undefined;
        if (!responsePage || config.method !== 'get' || url.origin !== window.location.origin) {
            throw new Error('Unexpected request: ' + config.url);
        }
        requests.push(url.pathname);
        if (url.pathname === destinationUrl) {
            await new Promise<void>((resolve) => { resolveDestination = resolve; });
        }
        return {
            config,
            data: JSON.stringify(responsePage),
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
    window.history.replaceState(null, '', sourceUrl);

    function clickOpen() {
        const button = host.querySelector<HTMLButtonElement>('#open-destination');
        expect(button).not.toBeNull();
        button!.click();
    }

    async function finishDestination() {
        expect(resolveDestination).toBeTypeOf('function');
        await act(async () => { resolveDestination?.(); resolveDestination = undefined; });
        await waitFor(() => {
            expect(host.querySelector('#destination')?.getAttribute('data-enabled')).toBe('false');
        });
    }

    try {
        let initialized = false;
        const stopInitial = router.on('navigate', ({ detail: { page } }) => { if (page.url === sourceUrl) initialized = true; });
        cleanups.push(stopInitial);
        await act(async () => {
            await createInertiaApp({
                page: source,
                resolve: (name) => pages[name as keyof typeof pages],
                progress: false,
                setup({ el, App, props }) {
                    root = createRoot(el);
                    root.render(<PageTransitionProvider><App {...props} /></PageTransitionProvider>);
                },
            });
        });
        await waitFor(() => expect(initialized).toBe(true));

        // 起動時からreduceがONなら、Providerの演出用予約を獲得せず通常visitを実行する。
        await act(async () => { clickOpen(); });
        await waitFor(() => expect(requests).toEqual([destinationUrl]));
        expect(phase()).toBeNull();
        await act(async () => { host.querySelector<HTMLButtonElement>('#open-cached')!.click(); });
        await waitFor(() => expect(host.querySelector('#cached')).not.toBeNull());
        expect(requests).toEqual([destinationUrl, cachedUrl]);
        expect(phase()).toBeNull();
        await act(async () => { resolveDestination?.(); resolveDestination = undefined; });
        await waitFor(() => expect(release).toHaveBeenCalledTimes(1));
        await act(async () => { setReduced(false); router.visit(sourceUrl); });
        await waitFor(() => expect(host.querySelector('#open-destination')).not.toBeNull());

        // 実prefetch済みの別visitはstartを再発行せずにcommitされる。
        requests.length = 0;
        release.mockClear();
        await act(async () => { router.prefetch(cachedUrl); });
        await waitFor(() => expect(router.getCached(cachedUrl)).toBeTruthy());
        expect(requests).toEqual([cachedUrl]);
        const observedPhases: Array<string | null> = [];
        const observer = new MutationObserver((records) => {
            for (const record of records) {
                if (record.type === 'attributes' && record.target instanceof HTMLElement) {
                    observedPhases.push(record.oldValue, record.target.getAttribute('data-page-transition-phase'));
                }
                for (const node of record.addedNodes) {
                    if (node instanceof HTMLElement && node.hasAttribute('data-page-transition-phase')) {
                        observedPhases.push(node.getAttribute('data-page-transition-phase'));
                    }
                }
            }
        });
        observer.observe(document.body, {
            subtree: true, childList: true, attributes: true, attributeFilter: ['data-page-transition-phase'], attributeOldValue: true,
        });
        cleanups.push(() => observer.disconnect());

        await act(async () => { clickOpen(); });
        expect(phase()).toBe('in');
        await act(async () => { router.visit(cachedUrl); });
        await waitFor(() => expect(host.querySelector('#cached')).not.toBeNull());
        await waitFor(() => expect(phase()).toBeNull());
        await act(async () => { await new Promise((resolve) => setTimeout(resolve, 500)); });
        expect(requests).toEqual([cachedUrl]);
        expect(observedPhases).not.toContain('out');
        expect(release).toHaveBeenCalledTimes(1);
        // 別画面からAをprefetchし、通常visitでAへ到着しても複数回利用できるcacheを保持する。
        await act(async () => { router.prefetch(sourceUrl, {}, { cacheFor: 30000 }); });
        await waitFor(() => {
            expect(router.getPrefetching(sourceUrl)).toBeNull();
            expect(router.getCached(sourceUrl)).toBeTruthy();
        });
        expect(requests).toEqual([cachedUrl, sourceUrl]);
        const enterSource = vi.fn();
        await act(async () => { router.visit(sourceUrl, { onSuccess: enterSource }); });
        await waitFor(() => {
            expect(host.querySelector('#open-destination')).not.toBeNull();
            expect(enterSource).toHaveBeenCalledTimes(1);
        });
        expect(router.getCached(sourceUrl)).toBeTruthy();
        expect(requests).toEqual([cachedUrl, sourceUrl]);

        // 同一URL・Componentでも、cacheを使うforeground再訪は背景partial reloadと異なる。
        observedPhases.length = 0;
        const sourceButton = host.querySelector('#open-destination');
        const revisitSource = vi.fn();
        const beforeRevisit = vi.fn();
        await act(async () => { clickOpen(); });
        expect(phase()).toBe('in');
        const cachedSource = router.getCached(sourceUrl);
        expect(cachedSource).toBeTruthy();

        // Providerより後に登録したglobal beforeで再訪が拒否された場合は、元のB予約を維持する。
        const rejectedRevisit = vi.fn();
        const stopLateVeto = router.on('before', ({ detail: { visit } }) => {
            if (visit.url.pathname === sourceUrl) return false;
        });
        try {
            await act(async () => { router.visit(sourceUrl, { onSuccess: rejectedRevisit }); });
            expect(phase()).toBe('in');
            expect(release).toHaveBeenCalledTimes(1);
            expect(rejectedRevisit).not.toHaveBeenCalled();
            expect(router.getCached(sourceUrl)).toBe(cachedSource);
            expect(host.querySelector('#open-destination')).toBe(sourceButton);
            expect(requests).toEqual([cachedUrl, sourceUrl]);
        } finally {
            stopLateVeto();
        }

        await act(async () => {
            router.visit(sourceUrl, { onBeforeUpdate: beforeRevisit, onSuccess: revisitSource });
        });
        await waitFor(() => {
            expect(revisitSource).toHaveBeenCalledTimes(1);
            expect(beforeRevisit).toHaveBeenCalledTimes(1);
            expect(host.querySelector('#open-destination')).not.toBeNull();
            expect(host.querySelector('#open-destination')).not.toBe(sourceButton);
            expect(phase()).toBeNull();
        });
        expect(revisitSource.mock.calls[0][0]).toMatchObject({ component: 'Source', url: sourceUrl });
        await act(async () => { await new Promise((resolve) => setTimeout(resolve, 500)); });
        expect(requests).toEqual([cachedUrl, sourceUrl]);
        expect(observedPhases).not.toContain('out');
        expect(release).toHaveBeenCalledTimes(2);

        observer.disconnect();
        router.flush(sourceUrl);
        requests.length = 0;
        release.mockClear();

        const stopVeto = router.on('before', ({ detail: { visit } }) => {
            if (visit.url.pathname === destinationUrl) return false;
        });
        cleanups.push(stopVeto);
        await act(async () => { clickOpen(); });
        await waitFor(() => expect(release).toHaveBeenCalledTimes(1));
        expect(requests).toEqual([]);
        expect(phase()).toBeNull();
        stopVeto();

        await act(async () => { clickOpen(); });
        expect(phase()).toBe('in');
        expect(requests).toEqual([]);
        await act(async () => { setReduced(true); });
        await waitFor(() => expect(requests).toEqual([destinationUrl]));
        expect(phase()).toBeNull();
        await finishDestination();
        await waitFor(() => expect(release).toHaveBeenCalledTimes(2));
        expect(phase()).toBeNull();

        await act(async () => {
            setReduced(false);
            router.visit(sourceUrl);
        });
        await waitFor(() => expect(host.querySelector('#open-destination')).not.toBeNull());
        expect(requests).toEqual([destinationUrl, sourceUrl]);

        await act(async () => { clickOpen(); clickOpen(); });
        expect(phase()).toBe('in');
        expect(requests).toEqual([destinationUrl, sourceUrl]);
        await waitFor(() => {
            expect(phase()).toBe('waiting');
            expect(requests).toEqual([destinationUrl, sourceUrl, destinationUrl]);
        });
        expect(host.querySelector('#destination')).toBeNull();
        expect(release).toHaveBeenCalledTimes(2);

        // 元画面の同一URL/Componentへの背景更新は、対象操作の待機と元設定を維持する。
        backgroundRevision = 1;
        await act(async () => { router.reload({ only: ['backgroundRevision'] }); });
        await waitFor(() => expect(host.querySelector('#background-revision')?.textContent).toBe('1'));
        expect(phase()).toBe('waiting');
        expect(release).toHaveBeenCalledTimes(2);
        expect(requests).toEqual([destinationUrl, sourceUrl, destinationUrl, sourceUrl]);

        await finishDestination();
        await waitFor(() => expect(phase()).toBe('out'));
        expect(host.querySelector('#destination')).not.toBeNull();
        expect(release).toHaveBeenCalledTimes(2);
        await waitFor(() => {
            expect(phase()).toBeNull();
            expect(release).toHaveBeenCalledTimes(3);
        });
        expect(requests).toEqual([destinationUrl, sourceUrl, destinationUrl, sourceUrl]);
    } finally {
        await act(async () => { root?.unmount(); });
        cleanups.reverse().forEach((cleanup) => cleanup());
        for (const [type, listener, options] of windowAdds.mock.calls) window.removeEventListener(type, listener, options);
        for (const [type, listener, options] of documentAdds.mock.calls) document.removeEventListener(type, listener, options);
        resolveDestination?.();
        host.remove();
        axios.defaults.adapter = originalAdapter;
        vi.restoreAllMocks();
        vi.unstubAllGlobals();
        window.history.replaceState(null, '', '/');
    }
}, 30000);
