import { Head, router } from '@inertiajs/react';
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import InariHeader, { useDocumentHidden } from '../../Components/MimamoriInari/InariHeader';
import type { MimamoriInariIndexProps } from './types';

type IndexProps = MimamoriInariIndexProps & {
    readonly errors?: Record<string, string>;
};

export default function Index({ asOfDate, maxAgeYears, errors }: IndexProps) {
    const headerRef = useRef<HTMLElement>(null);
    const formRef = useRef<HTMLFormElement>(null);
    const dateRef = useRef<HTMLInputElement>(null);
    const firstGenderRef = useRef<HTMLInputElement>(null);
    const secondGenderRef = useRef<HTMLInputElement>(null);
    const submitting = useRef(false);
    const [birthDate, setBirthDate] = useState('');
    const [gender, setGender] = useState<'' | 'male' | 'female'>('');
    const [pending, setPending] = useState(false);
    const [manualPause, setManualPause] = useState(false);
    const [headerInView, setHeaderInView] = useState(() => typeof IntersectionObserver !== 'function');
    const documentHidden = useDocumentHidden();
    const dateError = errors?.birth_date;
    const genderError = errors?.gender;

    useEffect(() => {
        if (!headerRef.current || typeof IntersectionObserver !== 'function') {
            return;
        }
        const observer = new IntersectionObserver((entries) => {
            const latestEntry = entries[entries.length - 1];
            if (latestEntry) {
                setHeaderInView(latestEntry.isIntersecting);
            }
        });
        observer.observe(headerRef.current);
        return () => observer.disconnect();
    }, []);

    const clearInput = useCallback(() => {
        // A pagehide snapshot may precede React's next update.
        if (dateRef.current) {
            dateRef.current.value = '';
            dateRef.current.defaultValue = '';
        }
        for (const input of [firstGenderRef.current, secondGenderRef.current]) {
            if (input) {
                input.checked = false;
                input.defaultChecked = false;
            }
        }
        setBirthDate('');
        setGender('');
    }, []);

    useEffect(() => {
        const clearRestoredInput = (event: PageTransitionEvent) => {
            if (event.persisted) {
                clearInput();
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
            dateRef.current?.focus();
        } else if (genderError) {
            firstGenderRef.current?.focus();
        }
    }, [dateError, genderError]);

    function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        const form = formRef.current;
        if (submitting.current || !form?.reportValidity()) {
            return;
        }

        const input = new FormData(form);
        const dateValue = input.get('birth_date');
        const genderValue = input.get('gender');
        if (typeof dateValue !== 'string' || !dateValue || (genderValue !== 'male' && genderValue !== 'female')) {
            return;
        }

        router.post('/mimamori-inari', { birth_date: dateValue, gender: genderValue }, {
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
        <main
            className="inari-page inari-input"
            data-document-hidden={documentHidden}
            data-motion-paused={manualPause || documentHidden || !headerInView}
        >
            <Head title="みまもりイナリ" />
            <InariHeader headerRef={headerRef} />
            <div className="inari-input-controls">
                <button type="button" className="inari-secondary inari-motion-toggle" aria-pressed={manualPause} onClick={() => setManualPause((paused) => !paused)}>
                    絵の動きを止める
                </button>
            </div>
            <form ref={formRef} method="post" action="/mimamori-inari" className="inari-form" autoComplete="off" onSubmit={submit} aria-busy={pending}>
                <p className="inari-catchcopy">ちいさな成長に、おおきなお祝いを。</p>
                <p className="inari-intro">満{maxAgeYears}歳未満のお子さまの、これからの記念日を見つけよう。</p>
                <div className="inari-date-field">
                    <label htmlFor="inari-birth-date">生年月日</label>
                    <input
                        ref={dateRef}
                        id="inari-birth-date"
                        name="birth_date"
                        type="date"
                        value={birthDate}
                        onChange={(event) => setBirthDate(event.currentTarget.value)}
                        max={asOfDate}
                        autoComplete="off"
                        required
                        disabled={pending}
                        aria-invalid={dateError ? true : undefined}
                        aria-describedby={dateError ? 'inari-birth-date-error' : undefined}
                    />
                    {dateError && <p id="inari-birth-date-error" className="inari-error">{dateError}</p>}
                </div>
                <fieldset className="inari-gender-field" disabled={pending} aria-describedby={genderError ? 'inari-gender-error' : undefined}>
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
                <button className="inari-primary inari-submit" type="submit" disabled={pending}>記念日を見つける</button>
                {pending && (
                    <p className="inari-loading" role="status">
                        <img src="/images/mimamoriinari/loading/inari-loading.svg" alt="" />
                        記念日を探しています…
                    </p>
                )}
            </form>
        </main>
    );
}
