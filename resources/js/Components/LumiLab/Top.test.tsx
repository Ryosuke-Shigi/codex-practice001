// @vitest-environment jsdom

import { act, type ComponentProps } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

import Top from '@/Pages/LumiLab/Top';

vi.mock('@inertiajs/react', () => ({
    Head: () => null,
    usePage: () => ({ props: {} }),
    Link: ({ children, ...props }: ComponentProps<'a'>) => <a {...props}>{children}</a>,
}));

it('returns keyboard focus to ENTER with the server-provided destination when TOP mounts', () => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    const host = document.body.appendChild(document.createElement('div'));
    const root = createRoot(host);
    try {
        act(() => root.render(<Top enterUrl="/entry" tagline="すべての人に最幸の選択肢を" />));
        expect(host.querySelector('h1 img[alt=""]')?.getAttribute('src')).toBe('/images/lumilab/top/brand-mark.png');
        expect(host.querySelector('h1 img[alt="Lumilab"]')?.getAttribute('alt')).toBe('Lumilab');
        expect(host.querySelector('.guide-tagline')?.getAttribute('alt')).toBe('すべての人に最幸の選択肢を');
        expect(host.textContent).not.toContain('サービス案内');
        const enter = host.querySelector('a');
        expect(enter?.getAttribute('href')).toBe('/entry');
        expect(document.activeElement).toBe(enter);
        act(() => root.render(<Top enterUrl="/entry" scene={{ sky: '/sky.png', meadow: '/meadow.png' }} />));
        const scene = host.querySelector('.guide-scene');
        expect(scene?.getAttribute('aria-hidden')).toBe('true');
        expect(scene?.querySelector('.guide-meadow')?.getAttribute('style')).toContain('/meadow.png');
        expect(scene?.querySelector('a, button, h1, p')).toBeNull();
        expect(host.querySelector('a')).toBe(enter);
    } finally {
        act(() => root.unmount());
        host.remove();
        vi.unstubAllGlobals();
    }
});
