import { expect, it } from 'vitest';

import { settingsForTarget, settingsForVisit } from './visitEffect';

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
