import { Head, router } from '@inertiajs/react';
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import InariHeader from '../../Components/MimamoriInari/InariHeader';
import { birthDateOptions, birthDateRange, canonicalBirthDate, clampBirthDate, type BirthDateSelection } from './birthDateOptions';
import type { MimamoriInariIndexProps } from './types';

const inputPath = '/mimamori-inari';
const birthDateParts = [
    { part: 'year', label: '年' },
    { part: 'month', label: '月' },
    { part: 'day', label: '日' },
] as const;

type IndexProps = MimamoriInariIndexProps & {
    readonly errors?: Record<string, string>;
};

export default function Index({ asOfDate, maxAgeYears, errors }: IndexProps) {
    const formRef = useRef<HTMLFormElement>(null);
    const yearRef = useRef<HTMLSelectElement>(null);
    const firstGenderRef = useRef<HTMLInputElement>(null);
    const secondGenderRef = useRef<HTMLInputElement>(null);
    const submitting = useRef(false);
    const restoring = useRef(false);
    const range = birthDateRange(asOfDate, maxAgeYears);
    const [birthDate, setBirthDate] = useState<BirthDateSelection>(range.latest);
    const [gender, setGender] = useState<'' | 'male' | 'female'>('female');
    const [pending, setPending] = useState(false);
    const [restoringInput, setRestoringInput] = useState(false);
    const [heroUnavailable, setHeroUnavailable] = useState(false);
    const dateOptions = birthDateOptions(range, birthDate);
    const dateError = errors?.birth_date;
    const dateErrorId = dateError ? 'inari-birth-date-error' : undefined;
    const genderError = errors?.gender;
    const disabled = pending || restoringInput;

    const clearInput = useCallback(() => {
        // A pagehide snapshot may precede React's next update.
        for (const select of formRef.current?.querySelectorAll('select') ?? []) {
            for (const option of select.options) {
                option.defaultSelected = option.value === '';
            }
            select.value = '';
        }
        for (const input of [firstGenderRef.current, secondGenderRef.current]) {
            if (input) {
                input.checked = false;
                input.defaultChecked = false;
            }
        }
        setBirthDate({});
        setGender('');
    }, []);

    useEffect(() => {
        const clearRestoredInput = (event: PageTransitionEvent) => {
            if (!event.persisted) {
                return;
            }
            clearInput();
            if (!restoring.current) {
                restoring.current = true;
                setRestoringInput(true);
                router.get(inputPath, {}, { replace: true, preserveState: false });
            }
        };
        window.addEventListener('pagehide', clearInput);
        window.addEventListener('pageshow', clearRestoredInput);
        return () => {
            window.removeEventListener('pagehide', clearInput);
            window.removeEventListener('pageshow', clearRestoredInput);
        };
    }, [clearInput]);

    useEffect(() => {
        if (dateError) {
            yearRef.current?.focus();
        } else if (genderError) {
            firstGenderRef.current?.focus();
        }
    }, [dateError, genderError]);

    function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        const form = formRef.current;
        if (submitting.current || restoring.current || !form?.reportValidity()) {
            return;
        }

        const input = new FormData(form);
        const dateValue = canonicalBirthDate(range, [input.get('birth_year'), input.get('birth_month'), input.get('birth_day')]);
        const genderValue = input.get('gender');
        if (dateValue === undefined || (genderValue !== 'male' && genderValue !== 'female')) {
            return;
        }

        router.post(inputPath, { birth_date: dateValue, gender: genderValue }, {
            preserveState: false,
            onStart: () => {
                submitting.current = true;
                setPending(true);
                clearInput();
            },
            onFinish: () => {
                submitting.current = false;
                setPending(false);
            },
        });
    }

    return (
        <main className="inari-page inari-input">
            <Head title="みまもりイナリ" />
            <InariHeader />
            <div className="inari-input-content">
                {!heroUnavailable && (
                    <div className="inari-input-hero">
                        <img
                            src="/images/mimamoriinari/links-launcher/selection.webp"
                            alt=""
                            width={1024}
                            height={1024}
                            loading="eager"
                            decoding="async"
                            onError={() => setHeroUnavailable(true)}
                        />
                    </div>
                )}
                <form ref={formRef} method="post" action={inputPath} className="inari-form" autoComplete="off" onSubmit={submit} aria-busy={disabled}>
                    <p className="inari-catchcopy">ちいさな成長に、おおきなお祝いを</p>
                    <p className="inari-intro">これからの記念日を見よう</p>
                    <fieldset className="inari-date-field" disabled={disabled} aria-invalid={dateError ? true : undefined} aria-describedby={dateErrorId}>
                        <legend>生年月日</legend>
                        <div className="inari-date-options">
                            {birthDateParts.map(({ part, label }) => {
                                const id = 'inari-birth-' + part;
                                const options = dateOptions[part];
                                return (
                                    <div className="inari-date-option" key={part}>
                                        <label htmlFor={id}>{label}</label>
                                        <select
                                            id={id}
                                            ref={part === 'year' ? yearRef : undefined}
                                            name={'birth_' + part}
                                            value={birthDate[part] ?? ''}
                                            onChange={(event) => {
                                                const value = event.currentTarget.value;
                                                setBirthDate((current) => clampBirthDate(range, {
                                                    ...current,
                                                    [part]: value === '' ? undefined : Number(value),
                                                }));
                                            }}
                                            autoComplete="off"
                                            required
                                            disabled={options.length === 0}
                                            aria-invalid={dateError ? true : undefined}
                                            aria-describedby={dateErrorId}
                                        >
                                            <option value="" hidden disabled />
                                            {options.map((number) => <option key={number} value={number}>{number}{label}</option>)}
                                        </select>
                                    </div>
                                );
                            })}
                        </div>
                        {dateError && <p id={dateErrorId} className="inari-error">{dateError}</p>}
                    </fieldset>
                    <fieldset className="inari-gender-field" disabled={disabled} aria-describedby={genderError ? 'inari-gender-error' : undefined}>
                        <legend>性別</legend>
                        <div className="inari-gender-options">
                            <label>
                                <input ref={firstGenderRef} name="gender" type="radio" value="male" checked={gender === 'male'} onChange={() => setGender('male')} autoComplete="off" required aria-invalid={genderError ? true : undefined} />
                                男の子
                            </label>
                            <label>
                                <input ref={secondGenderRef} name="gender" type="radio" value="female" checked={gender === 'female'} onChange={() => setGender('female')} autoComplete="off" required aria-invalid={genderError ? true : undefined} />
                                女の子
                            </label>
                        </div>
                        {genderError && <p id="inari-gender-error" className="inari-error">{genderError}</p>}
                    </fieldset>
                    <button className="inari-primary inari-submit" type="submit" disabled={disabled}>記念日を見つける</button>
                    {pending && (
                        <p className="inari-loading" role="status">
                            <img src="/images/mimamoriinari/loading/inari-loading.webp" alt="" width="256" height="256" />
                            記念日を探しています…
                        </p>
                    )}
                </form>
            </div>
        </main>
    );
}
