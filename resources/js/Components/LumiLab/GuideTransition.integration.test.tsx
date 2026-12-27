// @vitest-environment jsdom

import type { Page } from '@inertiajs/core';
import { createInertiaApp, router } from '@inertiajs/react';
import axios, { AxiosHeaders } from 'axios';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

import { PageTransitionProvider, withPageTransitionCommitObserver } from '@/Components/Common/PageTransition/PageTransition';
import { observeLinksLauncherArrivals } from '@/Hooks/useLinksLauncherHistory';
import Launcher from '@/Pages/LumiLab/Launcher';
import Top from '@/Pages/LumiLab/Top';

it('expands only the forward arrival and releases guide input on veto, return and reduced motion', async () => {
    const alias = '/materials/service-guides/first';
    const entry = '/launchers/00000000-0000-4000-8000-000000000001';
    const pageTransition = { enabled: true, in_pattern: 1, out_pattern: 1, color: '#183c32', image: null };
    const road = { effect: 'zoom-fade', x: 50, y: 73, scale: 1.18, arrival: 'expand' };
    const top: Page = {
        component: 'LumiLab/Top', url: alias, version: null, clearHistory: false, encryptHistory: false,
        props: { errors: {}, enterUrl: entry, pageTransition, transitionTargets: { [entry]: road } },
        flash: {}, rememberedState: {},
    };
    const business = {
        ...top, component: 'LumiLab/Launcher', url: entry,
        props: {
            errors: {}, pageTransition, transitionTargets: { [alias]: { ...road, reverse: true } },
            linksLauncher: { linksLauncherKey: 'fixture', title: '事業を選ぶ', showPresentationSwitch: false, description: null },
            navigation: { topUrl: '/', topAliases: [alias] }, linkList: { links: [] }, selectedLinkKey: null,
        },
    };
    const host = document.body.appendChild(document.createElement('div'));
    host.id = 'guide-test';
    const cancel = vi.fn();
    host.animate = vi.fn(() => ({ cancel }) as unknown as Animation);
    const adapter = axios.defaults.adapter;
    const request = vi.fn(async (config: Parameters<import('axios').AxiosAdapter>[0]) => ({
        config, data: JSON.stringify(business), status: 200, statusText: 'OK',
        headers: new AxiosHeaders({ 'x-inertia': 'true' }), request: { responseURL: config.url },
    }));
    axios.defaults.adapter = request;
    const push = window.history.pushState.bind(window.history);
    const replace = window.history.replaceState.bind(window.history);
    vi.spyOn(window.history, 'pushState').mockImplementation((s, u, url) => push(structuredClone(s), u, url));
    vi.spyOn(window.history, 'replaceState').mockImplementation((s, u, url) => replace(structuredClone(s), u, url));
    vi.spyOn(window, 'scrollTo').mockImplementation(() => undefined);
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    let reduced = false;
    const subscribers = new Set<() => void>();
    vi.stubGlobal('matchMedia', () => ({
        get matches() { return reduced; },
        addEventListener: (_event: string, callback: () => void) => subscribers.add(callback),
        removeEventListener: (_event: string, callback: () => void) => subscribers.delete(callback),
    }));
    const windows = vi.spyOn(window, 'addEventListener');
    const documents = vi.spyOn(document, 'addEventListener');
    const stop = observeLinksLauncherArrivals(({ component }) => component === business.component, 'afterVisit');
    let root: Root | undefined;
    const layer = () => document.querySelector<HTMLElement>('[data-page-transition-phase]');
    const wait = async (check: () => void) => {
        const deadline = Date.now() + 3000;
        for (;;) {
            await act(async () => { await new Promise((resolve) => setTimeout(resolve, 15)); });
            try { check(); return; }
            catch (error) { if (Date.now() >= deadline) throw error; }
        }
    };
    const click = async () => act(async () => { host.querySelector('a')!.click(); });
    try {
        await act(async () => {
            window.history.replaceState(null, '', alias);
            await createInertiaApp({
                id: host.id, page: top, progress: false,
                resolve: name => withPageTransitionCommitObserver(name === top.component ? Top : Launcher),
                setup({ el, App, props }) {
                    root = createRoot(el);
                    root.render(<PageTransitionProvider root={el}><App {...props} /></PageTransitionProvider>);
                },
            });
        });
        const veto = router.on('before', event => event.preventDefault());
        await click();
        expect(host.inert).toBe(true);
        expect(layer()?.dataset.pageTransitionZoom).toBe('forward');
        await wait(() => expect(layer()).toBeNull());
        veto();
        expect(request).not.toHaveBeenCalled();
        expect(cancel).toHaveBeenCalled();
        await click();
        await click();
        await wait(() => {
            expect(host.querySelector('h1')?.textContent).toBe('事業を選ぶ');
            expect(host.querySelector('.links-launcher-mode')).toBeNull();
            expect(layer()).toBeNull();
        });
        const factor = Math.sqrt(road.scale);
        const zoom = (scale: number) => ({ transform: `scale(${scale})`, transformOrigin: '50% 73%' });
        const timings = { duration: 360, easing: 'ease-out', fill: 'both' };
        expect(host.animate).toHaveBeenNthCalledWith(2, [zoom(1), zoom(road.scale)], { ...timings, easing: 'ease-in' });
        expect(host.animate).toHaveBeenLastCalledWith([zoom(1 / factor), zoom(1)], timings);
        expect(request).toHaveBeenCalledTimes(1);
        expect(host.querySelector('.links-launcher-back')).toBeNull();
        await click();
        expect(layer()?.dataset.pageTransitionZoom).toBe('back');
        await wait(() => {
            expect(host.querySelector('a')?.textContent).toBe('ENTER');
            expect(layer()).toBeNull();
        });
        expect(document.activeElement).toBe(host.querySelector('a'));
        expect(host.animate).toHaveBeenNthCalledWith(4, [zoom(1), zoom(1 / road.scale)], { ...timings, easing: 'ease-in' });
        expect(host.animate).toHaveBeenLastCalledWith([zoom(1 / factor), zoom(1)], timings);
        expect(window.location.pathname).toBe(alias);
        expect(host.hasAttribute('aria-busy')).toBe(false);
        expect(cancel).toHaveBeenCalledTimes(5);
        await act(async () => {
            reduced = true;
            for (const callback of subscribers) callback();
        });
        expect(document.activeElement).toBe(host.querySelector('a'));
        await click();
        expect(layer()).toBeNull();
        await wait(() => expect(host.querySelector('h1')?.textContent).toBe('事業を選ぶ'));
        await click();
        expect(layer()).toBeNull();
        await wait(() => expect(host.querySelector('a')?.textContent).toBe('ENTER'));
        expect(request).toHaveBeenCalledTimes(2);
        expect(cancel).toHaveBeenCalledTimes(5);
    } finally {
        stop();
        await act(async () => { root?.unmount(); await new Promise(resolve => window.requestAnimationFrame(resolve)); });
        for (const [type, listener, options] of windows.mock.calls) window.removeEventListener(type, listener, options);
        for (const [type, listener, options] of documents.mock.calls) document.removeEventListener(type, listener, options);
        host.remove();
        axios.defaults.adapter = adapter;
        vi.restoreAllMocks();
        vi.unstubAllGlobals();
        window.history.replaceState(null, '', '/');
    }
}, 12000);
