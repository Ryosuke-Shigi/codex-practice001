import { expect, it } from 'vitest';

import { settingsForVisit } from './visitEffect';

it('applies a registered effect to both phases of one enabled visit only', () => {
    const page = Object.freeze({ enabled: true, color: '#123456', image: '/image.svg', in_pattern: 7, out_pattern: 8 });
    expect(settingsForVisit(page, 'fade')).toEqual({ ...page, in_pattern: 1, out_pattern: 1 });
    expect(settingsForVisit(page)).toBe(page);
    expect(settingsForVisit(page, 'unknown')).toBe(page);
    expect(settingsForVisit(page, 'constructor')).toBe(page);
    expect(settingsForVisit(null, 'fade')).toBeNull();
});
