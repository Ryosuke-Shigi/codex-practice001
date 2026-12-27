// @vitest-environment jsdom

import { act, type ComponentProps } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

import type { LinksLauncherLink } from '@/Components/LinksLauncher/types';
import Launcher from '@/Pages/LumiLab/Launcher';

const inertia = vi.hoisted(() => ({ replace: vi.fn(), visit: vi.fn() }));
vi.mock('@inertiajs/react', () => ({
    Head: () => null,
    Link: ({ children, replace, ...props }: ComponentProps<'a'> & { replace?: boolean }) => <a {...props}>{children}</a>,
    router: { ...inertia, restore: () => undefined, on: () => () => undefined },
    usePage: () => ({ url: '/guide', props: {} }),
}));

function link(key: string): LinksLauncherLink {
    return {
        linkKey: key, destinationUrl: '/detail/' + key,
        displayValues: {
            title: key, description: null, selectionDisplayType: 'sphere',
            selectionImageSource: null, selectionImagePosterSource: null,
            sphereColor: '#abcd00', sphereShadowColor: null, iconImageSource: null, lucideIconName: null,
            backgroundColor: '#12201c', backgroundImageSource: null, backgroundImagePosterSource: null,
            backgroundImageEntranceAnimationName: null, backgroundEffectName: null, accentColor: '#ffffff', textColor: '#ffffff',
        },
    };
}

it('opens exactly the pressed item after its selection has been recorded and restores focus by key', () => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    const host = document.body.appendChild(document.createElement('div'));
    const root = createRoot(host);
    const render = (selected: string) => act(() => root.render(
        <Launcher
            linksLauncher={{
                linksLauncherKey: 'guide', title: '一覧', description: null,
                initialPresentation: 'carousel', fixedPresentation: 'ordered-list',
            }}
            navigation={{ topUrl: '/', parentUrl: '/business' }}
            selectedLinkKey={selected}
            linkList={{ links: ['Bravo', 'Alpha', 'Charlie'].map(link) }}
        />,
    ));
    try {
        render('Bravo');
        const buttons = () => Array.from(host.querySelectorAll<HTMLButtonElement>('ol button'));
        expect(buttons().map(b => b.getAttribute('aria-label'))).toEqual(['Bravo', 'Alpha', 'Charlie']);
        expect(host.querySelectorAll('.guide-services-mark:empty')).toHaveLength(3);
        expect(host.querySelector('.links-launcher-mode')).toBeNull();
        act(() => { buttons()[2].click(); buttons()[1].click(); });
        const topClick = new MouseEvent('click', { bubbles: true, cancelable: true });
        act(() => { host.querySelector('a')!.dispatchEvent(topClick); });
        expect(topClick.defaultPrevented).toBe(true);
        expect(inertia.replace).toHaveBeenCalledTimes(1);
        expect(inertia.visit).not.toHaveBeenCalled();
        const replace = inertia.replace.mock.calls[0][0];
        expect(replace.url).toBe('/guide?selectedLinkKey=Charlie');
        const props = replace.props({});
        expect(props.selectedLinkKey).toBe('Charlie');
        act(() => { replace.onSuccess({ url: replace.url, props }); replace.onFinish(); });
        expect(inertia.visit).toHaveBeenCalledTimes(1);
        expect(inertia.visit.mock.calls[0][0]).toBe('/detail/Charlie');
        act(() => inertia.visit.mock.calls[0][1].onFinish());
        render('Charlie');
        expect(document.activeElement).toBe(buttons()[2]);
        expect(buttons()[2].getAttribute('aria-current')).toBe('true');
    } finally {
        act(() => root.unmount());
        host.remove();
        vi.unstubAllGlobals();
    }
});
