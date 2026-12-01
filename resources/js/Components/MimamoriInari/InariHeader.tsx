import { useEffect, useRef, useState, type Ref, type RefObject } from 'react';
import './mimamori-inari.css';

export const compactLayoutQuery = '(orientation: landscape) and (max-height: 500px)';
const orientationQuery = '(orientation: landscape)';
const reducedMotionQuery = '(prefers-reduced-motion: reduce)';

export function useInariDecoration(targetRef: RefObject<HTMLElement | null>, kind: 'arrival' | 'card') {
    const [decorationId, setDecorationId] = useState<number>();
    const sequence = useRef(0);
    const controls = useRef<{ play: () => void; finish: () => void } | null>(null);

    useEffect(() => {
        const target = targetRef.current;
        if (!target || typeof IntersectionObserver !== 'function') {
            return;
        }
        const reducedMotion = window.matchMedia?.(reducedMotionQuery);
        const compactLayout = window.matchMedia?.(compactLayoutQuery);
        const orientation = window.matchMedia?.(orientationQuery);
        let visible = false;
        let arrivalPending = kind === 'arrival' && !document.hidden && !reducedMotion?.matches;
        let timeout: number | undefined;

        function finish() {
            window.clearTimeout(timeout);
            timeout = undefined;
            setDecorationId(undefined);
        }

        function cancel() {
            arrivalPending = false;
            finish();
        }

        function play() {
            if (!visible || document.hidden || reducedMotion?.matches || (kind === 'card' && !compactLayout?.matches)) {
                return;
            }
            window.clearTimeout(timeout);
            setDecorationId(++sequence.current);
            // The CSS turn lasts 400ms; remove it even if animationend is not delivered.
            timeout = window.setTimeout(finish, 450);
        }

        function onDocumentVisibility() {
            if (document.hidden) {
                cancel();
            }
        }

        function onMotionPreference() {
            if (reducedMotion?.matches) {
                cancel();
            }
        }

        const observer = new IntersectionObserver((entries) => {
            const latest = entries[entries.length - 1];
            if (!latest) {
                return;
            }
            visible = latest.isIntersecting;
            if (!visible) {
                cancel();
            } else if (arrivalPending) {
                arrivalPending = false;
                play();
            }
        });

        controls.current = { play, finish };
        observer.observe(target);
        document.addEventListener('visibilitychange', onDocumentVisibility);
        reducedMotion?.addEventListener('change', onMotionPreference);
        compactLayout?.addEventListener('change', cancel);
        orientation?.addEventListener('change', cancel);
        return () => {
            controls.current = null;
            window.clearTimeout(timeout);
            observer.disconnect();
            document.removeEventListener('visibilitychange', onDocumentVisibility);
            reducedMotion?.removeEventListener('change', onMotionPreference);
            compactLayout?.removeEventListener('change', cancel);
            orientation?.removeEventListener('change', cancel);
        };
    }, [kind, targetRef]);

    return {
        decorationId,
        playDecoration: () => controls.current?.play(),
        finishDecoration: () => {
            if (decorationId === sequence.current) {
                controls.current?.finish();
            }
        },
    };
}

export default function InariHeader({ result = false, headingRef }: {
    readonly result?: boolean;
    readonly headingRef?: Ref<HTMLHeadingElement>;
}) {
    const headerRef = useRef<HTMLElement>(null);
    const { decorationId, finishDecoration } = useInariDecoration(headerRef, 'arrival');
    const artwork = '/images/mimamoriinari/headers/' + (result ? 'result-header-art' : 'input-header-art');

    return (
        <>
            <header ref={headerRef} className="inari-header">
                <picture className="inari-header-art" aria-hidden="true">
                    <source media={compactLayoutQuery} srcSet={artwork + '-compact.webp'} />
                    <img src={artwork + '.webp'} alt="" width="1800" height={result ? 840 : 720} />
                </picture>
                <h1 className="inari-header-title">みまもりイナリ</h1>
                {result && (
                    <h2 ref={headingRef} id="inari-result-heading" className="inari-header-subtitle" tabIndex={-1}>
                        これからの記念日
                    </h2>
                )}
            </header>
            {decorationId !== undefined && (
                <span key={decorationId} className="inari-page-arrival" aria-hidden="true" onAnimationEnd={finishDecoration} />
            )}
        </>
    );
}
