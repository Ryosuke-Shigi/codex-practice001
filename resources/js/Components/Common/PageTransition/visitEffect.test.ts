import { expect, it } from 'vitest';

import { fade, slide, zoomFrame } from './pageEffects';
import { settingsForTarget, settingsForVisit, type TransitionTargets } from './visitEffect';

it('applies a registered effect to both phases of one enabled visit only', () => {
    const page = Object.freeze({ enabled: true, color: '#123456', image: '/image.svg', in_pattern: 7, out_pattern: 8 });
    expect(settingsForVisit(page, 'fade')).toEqual({ ...page, in_pattern: 1, out_pattern: 1 });
    expect(settingsForVisit(page)).toBe(page);
    expect(settingsForVisit(page, 'unknown')).toBe(page);
    expect(settingsForVisit(page, 'constructor')).toBe(page);
    expect(settingsForVisit(null, 'fade')).toBeNull();
});

it('limits zoom to configured local destinations and keeps ordinary fade visits untouched', () => {
    const page = { enabled: true, color: '#123456', image: null, in_pattern: 1, out_pattern: 1 } as const;
    const door = { effect: 'zoom-fade', x: 50, y: 45, scale: 1.2 } as const;
    const targets = { '/door': door, '/': { ...door, reverse: true } };
    const resolve = (url: string) => settingsForTarget(page, targets, url, 'https://guide.test');
    expect(resolve('/door?selectedLinkKey=example')?.zoom).toEqual(door);
    expect(resolve('/')?.zoom?.reverse).toBe(true);
    expect(resolve('/other')).toBeNull();
    expect(resolve('//other.test/door')).toBeNull();
    expect(settingsForTarget(null, targets, '/door', 'https://guide.test')).toBeNull();
    expect(settingsForTarget(page, undefined, '/door', 'https://guide.test')).toBe(page);
});

it('selects fade by the actual same-origin page path without enabling other visits', () => {
    const page = { enabled: true, color: '#183c32', image: null, in_pattern: 7, out_pattern: 8 } as const;
    const targets = { '/detail': { effect: 'fade' } } as const;
    const origin = 'https://guide.test';
    const resolve = (url: string) => settingsForTarget(page, targets, url, origin);

    expect(resolve('/detail?from=list')).toEqual({ ...page, in_pattern: 1, out_pattern: 1 });
    expect(resolve('/other')).toBeNull();
    expect(resolve('//other.test/detail')).toBeNull();
    expect(settingsForTarget(null, targets, '/detail', origin)).toBeNull();
    expect(settingsForTarget(page, {}, '/detail', origin)).toBeNull();
    expect(settingsForTarget(page, undefined, '/detail', origin)).toBe(page);
});

it('keeps the route return flag separate from the effect direction and rejects invalid options', () => {
    const page = { enabled: true, color: '#183c32', image: null, in_pattern: 1, out_pattern: 1 } as const;
    const resolve = (target: unknown) => settingsForTarget(page, { '/page': target } as TransitionTargets, '/page', 'https://guide.test');
    const pivot = { x: 20, y: 80, scale: 1.4 };
    for (const effect of ['fade', 'slide', 'pickup-zoom-in', 'pickup-zoom-out']) {
        const target = { ...pivot, effect, duration: 420 };
        expect(resolve(target)?.duration).toBe(420);
        expect(resolve(target)?.reverse).toBeUndefined();
        expect(resolve({ ...target, reverse: true })?.reverse).toBe(true);
    }
    for (const duration of [0, -1, 10001, NaN, Infinity, '420', null]) {
        expect(resolve({ effect: 'slide', duration })).toBeNull();
    }
    for (const invalid of [{ x: -1 }, { y: 101 }, { scale: 1 }, { x: '30' }, { scale: 2.1 }]) {
        expect(resolve({ effect: 'pickup-zoom-in', ...pivot, ...invalid })).toBeNull();
    }
    expect(resolve({ effect: 'unknown' })).toBeNull();
    expect(resolve({ effect: 'fade', reverse: 'yes' })).toBeNull();
    expect(resolve({ effect: 'slide' })?.slide).toBe(true);
});

it('keeps slide, fade and pickup direction independent of history and covers all four edges', () => {
    expect([fade.cover, slide.cover]).toEqual(['fade', 'slide']);
    for (const reverse of [false, true]) {
        for (const [x, y] of [[0, 0], [50, 73], [20, 80], [100, 100]]) {
            const options = { x, y, scale: 1.4, reverse };
            for (const departing of [true, false]) {
                const up = zoomFrame({ ...options, effect: 'pickup-zoom-in' }, departing);
                const down = zoomFrame({ ...options, effect: 'pickup-zoom-out' }, departing);
                expect(up.transformOrigin).toBe(`${x}% ${y}%`);
                expect(up.scale * down.scale).toBeCloseTo(1);
                const smaller = departing ? down : up;
                expect(smaller.scale).toBeLessThan(1);
                for (const side of [x, 100 - x, y, 100 - y]) {
                    expect((smaller.bleed + side / 100) * smaller.scale + 1e-10).toBeGreaterThanOrEqual(side / 100);
                }
                expect((departing ? up : down).bleed).toBe(0);
            }
        }
    }
});
