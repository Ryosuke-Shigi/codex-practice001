// @vitest-environment jsdom

import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, assert, beforeEach, describe, expect, it, vi } from 'vitest';

const { get, post } = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn<Post>() }));

type PostOptions = {
    preserveState?: boolean;
    onStart?: () => void;
    onFinish?: () => void;
};
type Post = (
    url: string,
    body: Record<string, unknown>,
    options?: PostOptions,
) => void;

vi.mock('@inertiajs/react', () => ({
    Head: () => null,
    router: { get, post },
}));

import Index from '../../../Pages/MimamoriInari/Index';

const asOfDate = '2026-02-03';
const sampleBirthDate = '2022-11-09';
const loadingArt = 'img[src="/images/mimamoriinari/loading/inari-loading.webp"]';
const arrival = '.inari-page-arrival';

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    get.mockReset();
    post.mockReset();
    post.mockImplementation((_url, _body, options) => options?.onStart?.());
    container = document.createElement('div');
    document.body.append(container);
    root = createRoot(container);
});

afterEach(() => {
    act(() => root.unmount());
    container.remove();
    vi.useRealTimers();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
});

function renderIndex({ date = asOfDate, maxAgeYears = 8, errors }: {
    date?: string;
    maxAgeYears?: number;
    errors?: Record<string, string>;
} = {}) {
    act(() => {
        root.render(<Index asOfDate={date} maxAgeYears={maxAgeYears} errors={errors} />);
    });
}

function inputForm() {
    const form = container.querySelector('form');
    const year = form?.querySelector<HTMLSelectElement>('select[name="birth_year"]');
    const month = form?.querySelector<HTMLSelectElement>('select[name="birth_month"]');
    const day = form?.querySelector<HTMLSelectElement>('select[name="birth_day"]');
    const gender = Array.from(
        form?.querySelectorAll<HTMLInputElement>('input[type="radio"][name="gender"]') ?? [],
    );
    const male = gender.find((input) => input.value === 'male');
    const female = gender.find((input) => input.value === 'female');
    const submit = form?.querySelector<HTMLButtonElement>('button[type="submit"]');

    assert(form && year && month && day && male && female && submit, 'The form has year, month and day selects, gender radios and a submit button');

    return { form, year, month, day, male, female, submit };
}

function optionValue(select: HTMLSelectElement, number: number) {
    const option = Array.from(select.options).find(({ value, disabled }) => value !== '' && !disabled && Number(value) === number);
    assert(option, `${select.name} has a selectable option for ${number}`);
    return option.value;
}

function selectNumber(select: HTMLSelectElement, number: number) {
    const value = optionValue(select, number);
    act(() => {
        select.value = value;
        select.dispatchEvent(new Event('change', { bubbles: true }));
    });
}

function selectableNumbers(select: HTMLSelectElement) {
    return Array.from(select.options)
        .filter(({ value, disabled }) => value !== '' && !disabled)
        .map(({ value }) => Number(value))
        .sort((first, second) => first - second);
}

function numbersBetween(first: number, last: number) {
    return Array.from({ length: last - first + 1 }, (_, index) => first + index);
}

function selectBirthDate(date: string) {
    const [year, month, day] = date.split('-').map(Number);
    selectNumber(inputForm().year, year);
    selectNumber(inputForm().month, month);
    selectNumber(inputForm().day, day);
}

function enterSampleInput() {
    selectBirthDate(sampleBirthDate);
    act(() => inputForm().male.click());
}

function submitEvent(form: HTMLFormElement) {
    form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
}

function expectBirthDate(date: string) {
    const { year, month, day } = inputForm();
    expect([year.value, month.value, day.value].map(Number)).toEqual(date.split('-').map(Number));
}

function expectDefaults(date: string) {
    expectBirthDate(date);
    const { male, female } = inputForm();
    expect(male.checked).toBe(false);
    expect(female.checked).toBe(true);
}

function expectBlankInputs() {
    const { year, month, day, male, female } = inputForm();
    for (const select of [year, month, day]) {
        expect(select.value).toBe('');
        expect(select.selectedOptions[0]).toMatchObject({ value: '', hidden: true, disabled: true });
        expect(Array.from(select.options).filter(({ value, defaultSelected }) => value !== '' && defaultSelected)).toEqual([]);
    }
    for (const radio of [male, female]) {
        expect(radio.checked).toBe(false);
        expect(radio.defaultChecked).toBe(false);
    }
}

function dispatchPageTransition(type: 'pagehide' | 'pageshow', persisted: boolean) {
    const event = new Event(type);
    Object.defineProperty(event, 'persisted', { value: persisted });
    window.dispatchEvent(event);
}

function linkedErrorText(field: Element): string {
    const descriptionIds = [
        field.getAttribute('aria-describedby'),
        field.getAttribute('aria-errormessage'),
    ].filter(Boolean).join(' ').split(/\s+/u);
    return descriptionIds.map((id) => document.getElementById(id)?.textContent ?? '').join(' ');
}

function labelText(label: HTMLLabelElement) {
    const copy = label.cloneNode(true) as HTMLLabelElement;
    copy.querySelector('select')?.remove();
    return copy.textContent?.trim();
}

function mockHeaderVisibility() {
    type VisibilityEntry = Pick<IntersectionObserverEntry, 'target' | 'isIntersecting' | 'intersectionRatio'>;
    let notify: ((entries: VisibilityEntry[]) => void) | undefined;
    const observe = vi.fn<(target: Element) => void>();
    vi.stubGlobal('IntersectionObserver', class {
        constructor(callback: (entries: VisibilityEntry[]) => void) {
            notify = callback;
        }

        observe = observe;
        disconnect = vi.fn();
    });

    return (...visibility: boolean[]) => {
        const target = observe.mock.calls[0]?.[0];
        if (!notify || !target?.closest('header')) {
            throw new Error('ヘッダーの表示範囲を監視していません');
        }
        const callback = notify;
        const records = visibility.map((isIntersecting) => ({
            target, isIntersecting, intersectionRatio: isIntersecting ? 1 : 0,
        }));
        act(() => callback(records));
    };
}

function mockMotionEnvironment(initiallyReduced = false) {
    let hidden = false;
    let reduced = initiallyReduced;
    let compact = false;
    let landscape = false;
    const reducedQuery = new EventTarget();
    const compactQuery = new EventTarget();
    const orientationQuery = new EventTarget();
    Object.defineProperty(reducedQuery, 'matches', { get: () => reduced });
    Object.defineProperty(compactQuery, 'matches', { get: () => compact });
    Object.defineProperty(orientationQuery, 'matches', { get: () => landscape });
    vi.stubGlobal('matchMedia', (query: string) => {
        if (query === '(orientation: landscape)') {
            return orientationQuery;
        }
        return query.includes('prefers-reduced-motion') ? reducedQuery : compactQuery;
    });
    vi.spyOn(document, 'hidden', 'get').mockImplementation(() => hidden);
    vi.spyOn(document, 'visibilityState', 'get').mockImplementation(() => hidden ? 'hidden' : 'visible');

    function dispatchChange(query: EventTarget, matches: boolean) {
        act(() => { query.dispatchEvent(Object.assign(new Event('change'), { matches })); });
    }

    return {
        setHeaderVisibility: mockHeaderVisibility(),
        setHidden(value: boolean) {
            hidden = value;
            act(() => { document.dispatchEvent(new Event('visibilitychange')); });
        },
        setReduced(value: boolean) {
            reduced = value;
            dispatchChange(reducedQuery, value);
        },
        setCompact(value: boolean) {
            compact = value;
            dispatchChange(compactQuery, value);
        },
        setLandscape(value: boolean) {
            landscape = value;
            dispatchChange(orientationQuery, value);
        },
    };
}

describe('MimamoriInari Index', () => {
    it('shows one app heading and labels the required inputs with server date and female defaults', () => {
        const date = '2026-12-02';
        renderIndex({ date });

        const title = 'みまもりイナリ';
        const headings = Array.from(container.querySelectorAll('h1, [role="heading"][aria-level="1"]'));
        expect(headings).toHaveLength(1);
        expect(headings[0].tagName).toBe('H1');
        expect(headings[0].textContent?.trim()).toBe(title);
        const headerArt = container.querySelector('img[src="/images/mimamoriinari/headers/input-header-art.webp"]');
        expect(headerArt?.getAttribute('alt')).toBe('');

        const { form, year, month, day, male, female, submit } = inputForm();
        expect(form.method).toBe('post');
        expect(form.getAttribute('action')).toBe('/mimamori-inari');
        expect(form.getAttribute('autocomplete')).toBe('off');
        expect(form.querySelector('[name="birth_date"]')).toBeNull();
        const dateGroup = year.closest('fieldset');
        expect(dateGroup?.querySelector('legend')?.textContent?.trim()).toBe('生年月日');
        for (const [select, expectedLabel, selectedLabel] of [
            [year, '年', '2026年'], [month, '月', '12月'], [day, '日', '2日'],
        ] as const) {
            expect(select.closest('fieldset')).toBe(dateGroup);
            expect(select.required).toBe(true);
            const label = Array.from(select.labels ?? []).find((candidate) => labelText(candidate) === expectedLabel);
            expect(label).toBeDefined();
            expect(label?.closest('[hidden], [aria-hidden="true"]')).toBeNull();
            expect(select.selectedOptions[0]?.textContent?.trim()).toBe(selectedLabel);
        }
        expect(male.closest('fieldset')).toBe(female.closest('fieldset'));
        expect(male.closest('fieldset')?.querySelector('legend')?.textContent).toContain('性別');
        expect(Array.from(male.labels ?? [], (label) => label.textContent).join('')).toContain('男の子');
        expect(Array.from(female.labels ?? [], (label) => label.textContent).join('')).toContain('女の子');
        expect(male.required || female.required).toBe(true);
        expect(submit.textContent).toContain('記念日を見つける');
        expectDefaults(date);
        expect(form.checkValidity()).toBe(true);
        expect(get).not.toHaveBeenCalled();
        expect(post).not.toHaveBeenCalled();
    });

    it('presents the two approved paragraphs once before the inputs', () => {
        renderIndex();

        const catchcopy = 'ちいさな成長に、おおきなお祝いを';
        const guidance = 'これからの記念日を見よう';
        const form = container.querySelector('form');
        assert(form, 'The input form is rendered');
        const paragraphs = Array.from(form.querySelectorAll('p'));
        expect(paragraphs.map((paragraph) => paragraph.textContent?.trim())).toEqual([catchcopy, guidance]);
        const [copyParagraph, guidanceParagraph] = paragraphs;
        expect(container.textContent?.split(catchcopy)).toHaveLength(2);
        expect(container.textContent?.split(guidance)).toHaveLength(2);
        expect(form.firstElementChild).toBe(copyParagraph);
        expect(copyParagraph.closest('[hidden], [aria-hidden="true"]')).toBeNull();
        expect(getComputedStyle(copyParagraph).display).not.toBe('none');
        expect(getComputedStyle(copyParagraph).visibility).toBe('visible');
        const { year, submit } = inputForm();
        expect(guidanceParagraph.compareDocumentPosition(year) & Node.DOCUMENT_POSITION_FOLLOWING).not.toBe(0);
        expect(submit.textContent?.trim()).toBe('記念日を見つける');
        expect(container.querySelectorAll('h1, [role="heading"][aria-level="1"]')).toHaveLength(1);
    });

    it('offers birth dates from the oldest eligible day through the current server date', () => {
        renderIndex({ date: '2026-12-02' });
        const { form, year, month, day } = inputForm();
        expectBirthDate('2026-12-02');
        expect(selectableNumbers(year)).toEqual(numbersBetween(2018, 2026));
        expect(selectableNumbers(month)).toEqual(numbersBetween(1, 12));
        expect(selectableNumbers(day)).toEqual([1, 2]);

        selectNumber(year, 2018);
        expectBirthDate('2018-12-03');
        expect(selectableNumbers(month)).toEqual([12]);
        expect(selectableNumbers(day)).toEqual(numbersBetween(3, 31));
        act(() => form.requestSubmit());
        expect(post).toHaveBeenCalledExactlyOnceWith(
            '/mimamori-inari',
            { birth_date: '2018-12-03', gender: 'female' },
            expect.objectContaining({ preserveState: false }),
        );
    });

    it.each([
        { today: '2024-02-28', oldest: '2016-02-29' },
        { today: '2024-02-29', oldest: '2016-03-01' },
        { today: '2100-02-27', oldest: '2092-02-28' },
        { today: '2100-02-28', oldest: '2092-03-01' },
    ])('offers $oldest as the oldest day on $today under the backend leap-day rule', ({ today, oldest }) => {
        renderIndex({ date: today });
        const { year, month, day } = inputForm();
        const [oldestYear, oldestMonth, oldestDay] = oldest.split('-').map(Number);
        const [todayYear, todayMonth, todayDay] = today.split('-').map(Number);
        expectDefaults(today);
        expect(selectableNumbers(year)).toEqual(numbersBetween(oldestYear, todayYear));
        expect(selectableNumbers(month)).toEqual(numbersBetween(1, todayMonth));
        expect(selectableNumbers(day)).toEqual(numbersBetween(1, todayDay));

        selectNumber(year, oldestYear);
        expect(selectableNumbers(month)).toEqual(numbersBetween(oldestMonth, 12));
        expect(selectableNumbers(day)).toEqual(numbersBetween(oldestDay, oldestMonth === 2 ? 29 : 31));
    });

    it('uses maxAgeYears from the page props to limit the available dates', () => {
        renderIndex({ date: '2026-01-01', maxAgeYears: 1 });
        const { year, month, day } = inputForm();
        expect(selectableNumbers(year)).toEqual([2025, 2026]);
        selectNumber(year, 2025);
        expectBirthDate('2025-01-02');
        expect(selectableNumbers(month)).toEqual(numbersBetween(1, 12));
        expect(selectableNumbers(day)).toEqual(numbersBetween(2, 31));
    });

    it('retains valid month and day selections and clamps both ends of an unavailable day range', () => {
        renderIndex();
        const { year, month, day } = inputForm();
        selectBirthDate('2026-01-31');
        selectNumber(year, 2018);
        expectBirthDate('2018-02-28');

        selectNumber(month, 3);
        expectBirthDate('2018-03-28');
        selectNumber(day, 1);
        selectNumber(month, 2);
        expectBirthDate('2018-02-04');
        selectNumber(year, 2026);
        expectBirthDate(asOfDate);
        selectNumber(month, 1);
        expectBirthDate('2026-01-03');
    });

    it('does not visit the server with missing required input', () => {
        renderIndex();
        const { form, day } = inputForm();
        day.value = '';

        act(() => form.requestSubmit());
        expect(form.checkValidity()).toBe(false);
        act(() => submitEvent(form));
        expect(post).not.toHaveBeenCalled();
    });

    it('builds the exact zero-padded body from current form options', () => {
        renderIndex({ date: '2026-12-02' });
        const { form, year, month, day } = inputForm();
        year.value = optionValue(year, 2025);
        month.value = optionValue(month, 11);
        day.value = optionValue(day, 1);
        expect(Array.from(new FormData(form).keys()).sort()).toEqual(['birth_day', 'birth_month', 'birth_year', 'gender']);

        act(() => form.requestSubmit());
        expect(post).toHaveBeenCalledExactlyOnceWith(
            '/mimamori-inari',
            { birth_date: '2025-11-01', gender: 'female' },
            expect.objectContaining({ preserveState: false }),
        );
    });

    it('preserves entered values, focus and submission when the input illustration fails', () => {
        renderIndex();
        const hero = container.querySelector<HTMLImageElement>('.inari-input-hero img');
        if (!hero) {
            throw new Error('Expected the input illustration');
        }
        expect(hero.getAttribute('src')).toBe('/images/mimamoriinari/links-launcher/selection.webp');
        expect(hero.getAttribute('alt')).toBe('');
        expect(hero.tabIndex).toBe(-1);

        enterSampleInput();
        act(() => inputForm().year.focus());
        act(() => { hero.dispatchEvent(new Event('error')); });

        expect(container.querySelector('.inari-input-hero')).toBeNull();
        const { form, year, male, submit } = inputForm();
        expectBirthDate(sampleBirthDate);
        expect(male.checked).toBe(true);
        expect(document.activeElement).toBe(year);
        expect(submit.disabled).toBe(false);
        expect(post).not.toHaveBeenCalled();

        act(() => form.requestSubmit());
        expect(post).toHaveBeenCalledExactlyOnceWith(
            '/mimamori-inari',
            { birth_date: sampleBirthDate, gender: 'male' },
            expect.objectContaining({ preserveState: false }),
        );
        expectBlankInputs();
    });

    it('finishes its single arrival within three seconds and keeps the form usable', () => {
        vi.useFakeTimers();
        const environment = mockMotionEnvironment();
        renderIndex();
        environment.setHeaderVisibility(false, true);
        expect(container.querySelector(arrival)).not.toBeNull();
        expect(Array.from(container.querySelectorAll('button'), (button) => button.textContent?.trim()))
            .not.toContain('絵の動きを止める');
        enterSampleInput();

        act(() => { vi.advanceTimersByTime(3000); });
        expect(container.querySelector(arrival)).toBeNull();
        environment.setHeaderVisibility(false);
        environment.setHeaderVisibility(true);
        environment.setHidden(true);
        environment.setHidden(false);
        environment.setCompact(true);
        expect(container.querySelector(arrival)).toBeNull();
        expectBirthDate(sampleBirthDate);
        expect(inputForm().male.checked).toBe(true);
        expect(post).not.toHaveBeenCalled();
    });

    it.each(['offscreen', 'hidden', 'reduced'] as const)('ends an active arrival when %s without replaying it', (reason) => {
        const environment = mockMotionEnvironment();
        renderIndex();
        environment.setHeaderVisibility(true);
        expect(container.querySelector(arrival)).not.toBeNull();

        const change = {
            offscreen: (value: boolean) => environment.setHeaderVisibility(!value),
            hidden: environment.setHidden,
            reduced: environment.setReduced,
        }[reason];
        change(true);
        expect(container.querySelector(arrival)).toBeNull();
        change(false);
        expect(container.querySelector(arrival)).toBeNull();
    });

    it('ends an active arrival on rotation without replay when the layout stays noncompact', () => {
        vi.useFakeTimers();
        const environment = mockMotionEnvironment();
        renderIndex();
        environment.setHeaderVisibility(true);
        expect(container.querySelector(arrival)).not.toBeNull();

        environment.setLandscape(true);
        expect(container.querySelector(arrival)).toBeNull();
        environment.setLandscape(false);
        expect(container.querySelector(arrival)).toBeNull();
    });

    it.each([false, true])('keeps arrival static when initially offscreen or reduced (reduced=%s)', (reduced) => {
        const environment = mockMotionEnvironment(reduced);
        renderIndex();
        environment.setHeaderVisibility(true, reduced);
        expect(container.querySelector(arrival)).toBeNull();
        environment.setHeaderVisibility(true);
        expect(container.querySelector(arrival)).toBeNull();
    });

    it('sends one exact body, clears submitted input and allows a new visit after finish', () => {
        renderIndex();
        expect(container.querySelector(loadingArt)).toBeNull();
        enterSampleInput();
        const { form, male } = inputForm();
        expectBirthDate(sampleBirthDate);
        expect(male.checked).toBe(true);
        post.mockImplementationOnce((_url, _body, options) => {
            options?.onStart?.();
            expectBlankInputs();
        });

        act(() => {
            submitEvent(form);
            submitEvent(form);
        });

        expect(post).toHaveBeenCalledExactlyOnceWith(
            '/mimamori-inari',
            { birth_date: sampleBirthDate, gender: 'male' },
            expect.objectContaining({ preserveState: false }),
        );
        expect(inputForm().submit.disabled).toBe(true);
        expectBlankInputs();
        const status = container.querySelector('[role="status"]');
        expect(status?.textContent).toContain('記念日を探しています…');
        expect(status?.querySelector(loadingArt)?.getAttribute('alt')).toBe('');

        const options = post.mock.calls[0][2];
        expect(options?.onFinish).toBeTypeOf('function');
        act(() => options?.onFinish?.());
        expectBlankInputs();
        expect(container.querySelector(loadingArt)).toBeNull();

        enterSampleInput();
        expect(inputForm().submit.disabled).toBe(false);
        act(() => submitEvent(inputForm().form));
        expect(post).toHaveBeenCalledTimes(2);
        expect(post).toHaveBeenLastCalledWith(
            '/mimamori-inari',
            { birth_date: sampleBirthDate, gender: 'male' },
            expect.objectContaining({ preserveState: false }),
        );
    });

    it('allows a new explicit submit when the visit is stopped before it starts', () => {
        renderIndex();
        enterSampleInput();
        post.mockImplementationOnce(() => {});

        act(() => submitEvent(inputForm().form));
        expect(inputForm().submit.disabled).toBe(false);
        expectBirthDate(sampleBirthDate);
        expect(inputForm().male.checked).toBe(true);

        act(() => submitEvent(inputForm().form));
        expect(post).toHaveBeenCalledTimes(2);
        expectBlankInputs();
    });

    it('associates both validation errors with their fields and focuses the first field', () => {
        const dateError = '対象年齢の生年月日を入力してください。';
        const genderError = '性別を選択してください。';
        const date = '2026-12-03';
        renderIndex({ date, errors: { birth_date: dateError, gender: genderError } });

        const { year, month, day, male, female } = inputForm();
        const dateGroup = year.closest('fieldset');
        const group = male.closest('fieldset');
        expect(container.textContent).toContain(dateError);
        expect(container.textContent).toContain(genderError);
        assert(dateGroup, 'The date selectors have a fieldset');
        for (const field of [dateGroup, year, month, day]) {
            expect(field.getAttribute('aria-invalid')).toBe('true');
            expect(field.getAttribute('aria-describedby')).toBeTruthy();
            expect(linkedErrorText(field)).toContain(dateError);
        }
        const radioErrors = [male, female].map(linkedErrorText);
        expect(
            (group !== null && linkedErrorText(group).includes(genderError))
                || radioErrors.every((message) => message.includes(genderError)),
        ).toBe(true);
        expect(document.activeElement).toBe(year);
        expectDefaults(date);
        expect(get).not.toHaveBeenCalled();
        expect(post).not.toHaveBeenCalled();
    });

    it('clears unsent values and browser defaults synchronously on pagehide', () => {
        renderIndex();
        enterSampleInput();
        const { year, month, day, male, form } = inputForm();
        for (const select of [year, month, day]) {
            select.selectedOptions[0].defaultSelected = true;
        }
        male.defaultChecked = true;
        expectBirthDate(sampleBirthDate);
        expect(male.checked).toBe(true);

        act(() => {
            dispatchPageTransition('pagehide', false);
            expectBlankInputs();
        });

        expectBlankInputs();
        expect(get).not.toHaveBeenCalled();
        expect(post).not.toHaveBeenCalled();
        act(() => submitEvent(form));
        expect(post).not.toHaveBeenCalled();
    });

    it('clears a restored form, waits for one fresh GET, and uses the updated server date on return', () => {
        renderIndex({ date: '2026-12-02' });
        enterSampleInput();

        act(() => {
            dispatchPageTransition('pageshow', true);
            expectBlankInputs();
        });
        expect(get).toHaveBeenCalledExactlyOnceWith('/mimamori-inari', {}, { replace: true, preserveState: false });
        expectBlankInputs();
        expect(inputForm().submit.disabled).toBe(true);
        expect(post).not.toHaveBeenCalled();

        const { form } = inputForm();
        act(() => {
            form.requestSubmit();
            submitEvent(form);
        });
        expect(post).not.toHaveBeenCalled();

        act(() => root.render(null));
        renderIndex({ date: '2026-12-03' });
        expectDefaults('2026-12-03');
        expect(inputForm().submit.disabled).toBe(false);
        expect(get).toHaveBeenCalledTimes(1);
        expect(post).not.toHaveBeenCalled();

        act(() => inputForm().form.requestSubmit());
        expect(post).toHaveBeenCalledExactlyOnceWith(
            '/mimamori-inari',
            { birth_date: '2026-12-03', gender: 'female' },
            expect.objectContaining({ preserveState: false }),
        );
    });

    it('keeps normal pageshow input and initializes a normal re-entry from the current page props', () => {
        renderIndex({ date: '2026-12-02' });
        expectDefaults('2026-12-02');
        enterSampleInput();
        act(() => { dispatchPageTransition('pageshow', false); });
        expectBirthDate(sampleBirthDate);
        expect(inputForm().male.checked).toBe(true);

        act(() => root.render(null));
        renderIndex({ date: '2026-12-03' });
        expectDefaults('2026-12-03');
        expect(get).not.toHaveBeenCalled();
        expect(post).not.toHaveBeenCalled();
    });
});
