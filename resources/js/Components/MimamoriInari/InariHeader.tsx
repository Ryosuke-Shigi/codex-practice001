import { useEffect, useState, type Ref } from 'react';
import './mimamori-inari.css';

export const compactLayoutQuery = '(orientation: landscape) and (max-height: 500px)';

export function useDocumentHidden() {
    const [hidden, setHidden] = useState(() => typeof document !== 'undefined' && document.hidden);

    useEffect(() => {
        function update() {
            setHidden(document.hidden);
        }
        document.addEventListener('visibilitychange', update);
        update();
        return () => document.removeEventListener('visibilitychange', update);
    }, []);

    return hidden;
}

export default function InariHeader({ result = false, headerRef }: {
    readonly result?: boolean;
    readonly headerRef?: Ref<HTMLElement>;
}) {
    const [compact, setCompact] = useState(() => (
        typeof window !== 'undefined' && typeof window.matchMedia === 'function'
            && window.matchMedia(compactLayoutQuery).matches
    ));

    useEffect(() => {
        if (typeof window.matchMedia !== 'function') {
            return;
        }
        const query = window.matchMedia(compactLayoutQuery);
        function update() {
            setCompact(query.matches);
        }
        query.addEventListener('change', update);
        update();
        return () => query.removeEventListener('change', update);
    }, []);

    const art = compact ? 'story-header-compact' : 'story-header';
    const height = compact ? (result ? 160 : 130) : (result ? 420 : 360);
    return (
        <header ref={headerRef} className="inari-header">
            <h1 aria-label="みまもりイナリ">
                <svg viewBox={`0 0 900 ${height}`} aria-hidden="true">
                    <use className="inari-header-art" href={'/images/mimamoriinari/headers/' + art + '.svg#header-art'} />
                    <text x={compact ? 477 : 450} y={compact ? 84 : 306} textAnchor="middle" className="inari-header-title">
                        みまもりイナリ
                    </text>
                    {result && (
                        <text x={450} y={compact ? 151 : 402} textAnchor="middle" className="inari-header-subtitle">
                            これからの記念日
                        </text>
                    )}
                </svg>
            </h1>
        </header>
    );
}
