import { useEffect, useState } from 'react';
import './mimamori-inari.css';

export const compactLayoutQuery = '(orientation: landscape) and (max-height: 500px)';

export default function InariHeader() {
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
    return (
        <header className="inari-header">
            <h1 aria-label="みまもりイナリ">
                <svg viewBox={compact ? '0 0 900 130' : '0 0 900 360'} aria-hidden="true">
                    <use href={'/images/mimamoriinari/headers/' + art + '.svg#header-art'} />
                    <text x={compact ? 477 : 450} y={compact ? 84 : 306} textAnchor="middle" className="inari-header-title">
                        みまもりイナリ
                    </text>
                </svg>
            </h1>
        </header>
    );
}
