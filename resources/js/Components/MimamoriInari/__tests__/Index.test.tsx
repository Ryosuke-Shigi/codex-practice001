// @vitest-environment jsdom

import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { post } = vi.hoisted(() => ({ post: vi.fn<Post>() }));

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
    router: { post },
}));

import Index from '../../../Pages/MimamoriInari/Index';

const asOfDate = '2026-02-03';
const sampleBirthDate = '2022-02-03';

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    post.mockReset();
    post.mockImplementation((_url, _body, options) => options?.onStart?.());
    container = document.createElement('div');
    document.body.append(container);
    root = createRoot(container);
});

afterEach(() => {
    act(() => root.unmount());
    container.remove();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
});

function renderIndex(errors?: Record<string, string>) {
    act(() => {
        root.render(<Index asOfDate={asOfDate} maxAgeYears={8} errors={errors} />);
    });
}

function inputForm() {
    const form = container.querySelector('form');
    const date = form?.querySelector<HTMLInputElement>('input[name="birth_date"]');
    const gender = Array.from(
        form?.querySelectorAll<HTMLInputElement>('input[type="radio"][name="gender"]') ?? [],
    );
    const male = gender.find((input) => input.value === 'male');
    const female = gender.find((input) => input.value === 'female');
    const submit = form?.querySelector<HTMLButtonElement>('button[type="submit"]');

    if (!form || !date || !male || !female || !submit) {
        throw new Error('入力フォームに生年月日・性別・送信ボタンが揃っていません');
    }

    return { form, date, male, female, submit };
}

function typeSampleInput() {
    const { date, female } = inputForm();
    act(() => {
        const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
        if (!setter) {
            throw new Error('HTMLInputElement.value のセッターがありません');
        }
        setter.call(date, sampleBirthDate);
        date.dispatchEvent(new Event('input', { bubbles: true }));
        female.click();
    });
}

function submitEvent(form: HTMLFormElement) {
    form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
}

function expectBlankInputs() {
    const { date, male, female } = inputForm();
    expect(date.value).toBe('');
    expect(male.checked).toBe(false);
    expect(female.checked).toBe(false);
}

function linkedErrorText(field: Element): string {
    const descriptionIds = [
        field.getAttribute('aria-describedby'),
        field.getAttribute('aria-errormessage'),
    ].filter(Boolean).join(' ').split(/\s+/u);
    return descriptionIds.map((id) => document.getElementById(id)?.textContent ?? '').join(' ');
}

function motionButton(): HTMLButtonElement {
    const button = Array.from(container.querySelectorAll('button'))
        .find((element) => element.textContent?.trim() === '絵の動きを止める');
    if (!button) {
        throw new Error('入力画面の「絵の動きを止める」ボタンがありません');
    }
    return button;
}

function expectMotionPaused(paused: boolean) {
    expect(container.querySelector('main')?.getAttribute('data-motion-paused')).toBe(String(paused));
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

describe('MimamoriInari Index', () => {
    it('shows one app heading and labels the required empty inputs', () => {
        renderIndex();

        const title = 'みまもりイナリ';
        const headings = Array.from(container.querySelectorAll('h1, [role="heading"][aria-level="1"]'));
        expect(headings).toHaveLength(1);
        const labelledBy = headings[0].getAttribute('aria-labelledby');
        const headingLabel = labelledBy
            ?.split(/\s+/u)
            .map((id) => document.getElementById(id)?.textContent ?? '')
            .join(' ');
        expect(headings[0].getAttribute('aria-label') ?? headingLabel ?? headings[0].textContent)
            .toContain(title);
        const svgTitles = Array.from(container.querySelectorAll('svg text'))
            .filter((element) => element.textContent?.replace(/\s+/gu, '') === title);
        expect(svgTitles).toHaveLength(1);

        const { form, date, male, female, submit } = inputForm();
        expect(form.method).toBe('post');
        expect(form.getAttribute('action')).toBe('/mimamori-inari');
        expect(form.getAttribute('autocomplete')).toBe('off');
        expect(date.type).toBe('date');
        expect(date.required).toBe(true);
        expect(date.max).toBe(asOfDate);
        expect(Array.from(date.labels ?? [], (label) => label.textContent).join('')).toContain('生年月日');
        expect(male.closest('fieldset')).toBe(female.closest('fieldset'));
        expect(male.closest('fieldset')?.querySelector('legend')?.textContent).toContain('性別');
        expect(Array.from(male.labels ?? [], (label) => label.textContent).join('')).toContain('男の子');
        expect(Array.from(female.labels ?? [], (label) => label.textContent).join('')).toContain('女の子');
        expect(male.required || female.required).toBe(true);
        expect(submit.textContent).toContain('記念日を見つける');
        expectBlankInputs();
    });

    it('presents the catchcopy once before the age guidance and inputs', () => {
        renderIndex();

        const catchcopy = 'ちいさな成長に、おおきなお祝いを。';
        const { form, date, submit } = inputForm();
        const paragraphs = Array.from(form.querySelectorAll('p'));
        const copyParagraphs = paragraphs.filter((paragraph) => paragraph.textContent?.trim() === catchcopy);

        expect(copyParagraphs).toHaveLength(1);
        const [copyParagraph] = copyParagraphs;
        expect(container.textContent?.split(catchcopy)).toHaveLength(2);
        expect(form.firstElementChild).toBe(copyParagraph);
        expect(copyParagraph.closest('[hidden], [aria-hidden="true"]')).toBeNull();
        expect(getComputedStyle(copyParagraph).display).not.toBe('none');
        expect(getComputedStyle(copyParagraph).visibility).toBe('visible');

        const ageGuidance = paragraphs[1];
        expect(ageGuidance.textContent).toMatch(/満\s*8\s*歳未満/u);
        expect(ageGuidance.compareDocumentPosition(date) & Node.DOCUMENT_POSITION_FOLLOWING).not.toBe(0);
        expect(submit.textContent?.trim()).toBe('記念日を見つける');
        expect(container.querySelectorAll('h1, [role="heading"][aria-level="1"]')).toHaveLength(1);
    });

    it('does not visit the server with missing required input', () => {
        renderIndex();
        const { form } = inputForm();

        act(() => form.requestSubmit());
        expect(form.checkValidity()).toBe(false);
        expect(post).not.toHaveBeenCalled();
    });

    it('pauses and resumes the artwork without losing valid input or submitting it', () => {
        renderIndex();
        typeSampleInput();

        const button = motionButton();
        expect(button.type).toBe('button');
        expect(button.getAttribute('aria-pressed')).toBe('false');

        for (const paused of [true, false]) {
            act(() => button.click());
            expect(button.getAttribute('aria-pressed')).toBe(String(paused));
            expectMotionPaused(paused);

            const { date, male, female } = inputForm();
            expect(date.value).toBe(sampleBirthDate);
            expect(male.checked).toBe(false);
            expect(female.checked).toBe(true);
            expect(post).not.toHaveBeenCalled();
        }
    });

    it('automatically pauses for tab and header visibility without clearing a manual pause', () => {
        let visibility: DocumentVisibilityState = 'visible';
        vi.spyOn(document, 'visibilityState', 'get').mockImplementation(() => visibility);
        vi.spyOn(document, 'hidden', 'get').mockImplementation(() => visibility === 'hidden');
        const setHeaderVisibility = mockHeaderVisibility();

        function setTabVisibility(value: DocumentVisibilityState) {
            visibility = value;
            act(() => { document.dispatchEvent(new Event('visibilitychange')); });
        }

        renderIndex();
        setHeaderVisibility(true);
        expectMotionPaused(false);
        const button = motionButton();
        setTabVisibility('hidden');
        expectMotionPaused(true);
        expect(button.getAttribute('aria-pressed')).toBe('false');
        setTabVisibility('visible');
        expectMotionPaused(false);

        setHeaderVisibility(false);
        expectMotionPaused(true);
        expect(button.getAttribute('aria-pressed')).toBe('false');
        setTabVisibility('hidden');
        setHeaderVisibility(true);
        expectMotionPaused(true);
        setTabVisibility('visible');
        expectMotionPaused(false);

        act(() => button.click());
        setTabVisibility('hidden');
        setHeaderVisibility(false);
        setTabVisibility('visible');
        setHeaderVisibility(true);
        expectMotionPaused(true);
        expect(button.getAttribute('aria-pressed')).toBe('true');
    });

    it('uses the latest header visibility in a batch and preserves manual pause', () => {
        vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('visible');
        vi.spyOn(document, 'hidden', 'get').mockReturnValue(false);
        const setHeaderVisibility = mockHeaderVisibility();
        renderIndex();
        const button = motionButton();

        setHeaderVisibility(false, true);
        expectMotionPaused(false);
        setHeaderVisibility();
        expectMotionPaused(false);

        setHeaderVisibility(true, false);
        expectMotionPaused(true);
        setHeaderVisibility();
        expectMotionPaused(true);
        expect(button.getAttribute('aria-pressed')).toBe('false');

        act(() => button.click());
        setHeaderVisibility(false, true);
        expectMotionPaused(true);
        expect(button.getAttribute('aria-pressed')).toBe('true');
        act(() => button.click());
        expectMotionPaused(false);
    });

    it('sends one exact body, clears submitted input and allows a new visit after finish', () => {
        renderIndex();
        typeSampleInput();
        const { form, date, female } = inputForm();
        expect(date.value).toBe(sampleBirthDate);
        expect(female.checked).toBe(true);

        act(() => {
            submitEvent(form);
            submitEvent(form);
        });

        expect(post).toHaveBeenCalledExactlyOnceWith(
            '/mimamori-inari',
            { birth_date: sampleBirthDate, gender: 'female' },
            expect.objectContaining({ preserveState: false }),
        );
        expect(inputForm().submit.disabled).toBe(true);
        expectBlankInputs();

        const options = post.mock.calls[0][2];
        expect(options?.onFinish).toBeTypeOf('function');
        act(() => options?.onFinish?.());
        expectBlankInputs();

        typeSampleInput();
        expect(inputForm().submit.disabled).toBe(false);
        act(() => submitEvent(inputForm().form));
        expect(post).toHaveBeenCalledTimes(2);
    });

    it('allows a new explicit submit when the visit is stopped before it starts', () => {
        renderIndex();
        typeSampleInput();
        post.mockImplementationOnce(() => {});

        act(() => submitEvent(inputForm().form));
        expect(inputForm().submit.disabled).toBe(false);
        expect(inputForm().date.value).toBe(sampleBirthDate);
        expect(inputForm().female.checked).toBe(true);

        act(() => submitEvent(inputForm().form));
        expect(post).toHaveBeenCalledTimes(2);
        expectBlankInputs();
    });

    it('associates both validation errors with their fields and focuses the first field', () => {
        const dateError = '対象年齢の生年月日を入力してください。';
        const genderError = '性別を選択してください。';
        renderIndex({ birth_date: dateError, gender: genderError });

        const { date, male, female } = inputForm();
        const group = male.closest('fieldset');
        expect(container.textContent).toContain(dateError);
        expect(container.textContent).toContain(genderError);
        expect(linkedErrorText(date)).toContain(dateError);
        const radioErrors = [male, female].map(linkedErrorText);
        expect(
            (group !== null && linkedErrorText(group).includes(genderError))
                || radioErrors.every((message) => message.includes(genderError)),
        ).toBe(true);
        expect(document.activeElement).toBe(date);
        expectBlankInputs();
    });

    it.each([
        ['pagehide', false],
        ['pageshow', true],
    ] as const)('clears unsent input on %s', (type, persisted) => {
        renderIndex();
        typeSampleInput();

        const event = new Event(type);
        Object.defineProperty(event, 'persisted', { value: persisted });
        act(() => { window.dispatchEvent(event); });

        expectBlankInputs();
        expect(post).not.toHaveBeenCalled();

        act(() => submitEvent(inputForm().form));
        expect(post).not.toHaveBeenCalled();
    });
});
